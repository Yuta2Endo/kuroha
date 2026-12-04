import { createHash, randomBytes } from 'node:crypto';
import { resolveTxt as nodeResolveTxt } from 'node:dns/promises';

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit.service';
import { isUniqueViolation, normalizeHostname } from './wikis.service';
import type { WikiDomainSummary } from './tenancy.types';

export const DOMAIN_DNS_RESOLVER = Symbol('DOMAIN_DNS_RESOLVER');

export type DomainDnsResolver = {
  resolveTxt(name: string): Promise<string[][]>;
};

export const nodeDomainDnsResolver: DomainDnsResolver = {
  resolveTxt: (name) => nodeResolveTxt(name),
};

type DomainRow = {
  id: string;
  wiki_id: string;
  hostname: string;
  verification_status: 'pending' | 'verified' | 'failed';
  tls_status: 'pending' | 'active' | 'failed';
  is_primary: boolean;
  verified_at: Date | null;
  created_at: Date;
};

function mapDomain(row: DomainRow): WikiDomainSummary {
  return {
    id: row.id,
    wikiId: row.wiki_id,
    hostname: row.hostname,
    verificationStatus: row.verification_status,
    tlsStatus: row.tls_status,
    isPrimary: row.is_primary,
    verifiedAt: row.verified_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
  };
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class WikiDomainsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(DOMAIN_DNS_RESOLVER) private readonly dns: DomainDnsResolver,
  ) {}

  async list(wikiId: string): Promise<WikiDomainSummary[]> {
    const result = await this.database.query<DomainRow>(
      `select id, wiki_id, hostname, verification_status, tls_status, is_primary,
              verified_at, created_at
         from wiki_domains
        where wiki_id = $1
        order by is_primary desc, created_at asc`,
      [wikiId],
    );
    return result.rows.map(mapDomain);
  }

  async create(
    wikiId: string,
    actorUserId: string,
    rawHostname: string,
  ): Promise<{
    domain: WikiDomainSummary;
    challenge: { recordName: string; value: string };
  }> {
    let hostname: string;
    try {
      hostname = normalizeHostname(rawHostname);
    } catch {
      throw new BadRequestException({ code: 'DOMAIN_INVALID', message: 'Enter a valid hostname.' });
    }

    if (
      hostname === 'kuroha.org' ||
      hostname.endsWith('.kuroha.org') ||
      hostname === 'localhost' ||
      !hostname.includes('.')
    ) {
      throw new BadRequestException({
        code: 'DOMAIN_INVALID',
        message: 'Use a custom domain, not a KUROHA platform host.',
      });
    }

    const token = randomBytes(32).toString('base64url');
    const recordName = `_kuroha-challenge.${hostname}`;

    try {
      const result = await this.database.query<DomainRow>(
        `insert into wiki_domains
          (wiki_id, hostname, verification_status, tls_status, verification_token_hash)
         values ($1, $2, 'pending', 'pending', $3)
         returning id, wiki_id, hostname, verification_status, tls_status, is_primary,
                   verified_at, created_at`,
        [wikiId, hostname, hashToken(token)],
      );
      const row = result.rows[0];
      if (!row) {
        throw new Error('Domain insert returned no row.');
      }

      await this.audit.record({
        actorUserId,
        wikiId,
        action: 'wiki.domain.added',
        targetType: 'domain',
        targetId: row.id,
        metadataRedacted: { hostname },
      });

      return {
        domain: mapDomain(row),
        challenge: { recordName, value: token },
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'DOMAIN_TAKEN',
          message: 'That hostname is already bound to a wiki.',
        });
      }
      throw error;
    }
  }

  async verify(wikiId: string, actorUserId: string, domainId: string): Promise<WikiDomainSummary> {
    const found = await this.database.query<DomainRow & { verification_token_hash: string }>(
      `select id, wiki_id, hostname, verification_status, tls_status, is_primary,
              verified_at, created_at, verification_token_hash
         from wiki_domains
        where id = $1 and wiki_id = $2`,
      [domainId, wikiId],
    );
    const row = found.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'DOMAIN_NOT_FOUND', message: 'Domain not found.' });
    }
    if (row.verification_status === 'verified') {
      return mapDomain(row);
    }

    const recordName = `_kuroha-challenge.${row.hostname}`;
    let values: string[] = [];
    try {
      const records = await this.dns.resolveTxt(recordName);
      values = records.map((parts) => parts.join(''));
    } catch {
      values = [];
    }

    const expectedHash = row.verification_token_hash;
    const matched = values.some((value) => hashToken(value.trim()) === expectedHash);

    if (!matched) {
      await this.database.query(
        `update wiki_domains set verification_status = 'failed' where id = $1 and wiki_id = $2`,
        [domainId, wikiId],
      );
      throw new BadRequestException({
        code: 'DOMAIN_VERIFICATION_FAILED',
        message: `Add a TXT record at ${recordName} with the verification value, then retry.`,
      });
    }

    const updated = await this.database.query<DomainRow>(
      `update wiki_domains
          set verification_status = 'verified', verified_at = now()
        where id = $1 and wiki_id = $2
        returning id, wiki_id, hostname, verification_status, tls_status, is_primary,
                  verified_at, created_at`,
      [domainId, wikiId],
    );
    const domain = updated.rows[0];
    if (!domain) {
      throw new NotFoundException({ code: 'DOMAIN_NOT_FOUND', message: 'Domain not found.' });
    }

    await this.audit.record({
      actorUserId,
      wikiId,
      action: 'wiki.domain.verified',
      targetType: 'domain',
      targetId: domainId,
      metadataRedacted: { hostname: domain.hostname, tlsStatus: domain.tls_status },
    });

    return mapDomain(domain);
  }

  async remove(wikiId: string, actorUserId: string, domainId: string): Promise<void> {
    const result = await this.database.query<{ hostname: string }>(
      `delete from wiki_domains where id = $1 and wiki_id = $2 returning hostname`,
      [domainId, wikiId],
    );
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'DOMAIN_NOT_FOUND', message: 'Domain not found.' });
    }

    await this.audit.record({
      actorUserId,
      wikiId,
      action: 'wiki.domain.removed',
      targetType: 'domain',
      targetId: domainId,
      metadataRedacted: { hostname: row.hostname },
    });
  }
}
