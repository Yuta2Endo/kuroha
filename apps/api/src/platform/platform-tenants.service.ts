import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  PlatformTenant,
  PlatformTenantDetail,
  TenantLifecycleAction,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { AuditService } from '../tenancy/audit.service';
import { WikisService } from '../tenancy/wikis.service';
import type { WikiStatus, WikiVisibility } from '../tenancy/tenancy.types';
import { PlatformAuditService } from './platform-audit.service';
import type { TenantLifecycleDto } from './platform.dto';
import { mapSupportGrantRow, type SupportGrantRow } from './platform.types';

type TenantRow = {
  id: string;
  slug: string;
  name: string;
  visibility: WikiVisibility;
  status: WikiStatus;
  owner_user_id: string;
  owner_email: string;
  owner_name: string;
  default_locale: string;
  member_count: string;
  page_count: string;
  open_report_count: string;
  last_audit_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type TenantFilters = {
  status?: string;
  visibility?: string;
  q?: string;
};

const TENANT_SELECT = `select w.id, w.slug, w.name, w.visibility, w.status, w.owner_user_id,
       u.email as owner_email, u.name as owner_name, w.default_locale,
       (select count(*)::text from wiki_memberships m
         where m.wiki_id = w.id and m.status = 'active') as member_count,
       (select count(*)::text from pages p
         where p.wiki_id = w.id and p.deleted_at is null) as page_count,
       (select count(*)::text from content_reports r
         where r.wiki_id = w.id and r.status in ('open', 'escalated')) as open_report_count,
       (select max(a.created_at) from audit_events a where a.wiki_id = w.id) as last_audit_at,
       w.created_at, w.updated_at
  from wikis w
  join "user" u on u.id = w.owner_user_id`;

@Injectable()
export class PlatformTenantsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(WikisService) private readonly wikis: WikisService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PlatformAuditService) private readonly platformAudit: PlatformAuditService,
  ) {}

  async list(filters: TenantFilters): Promise<PlatformTenant[]> {
    const clauses = [`w.status <> 'deleted'`];
    const values: unknown[] = [];
    const parameter = (value: unknown): string => {
      values.push(value);
      return `$${values.length}`;
    };

    if (filters.status) {
      if (!this.wikis.isStatus(filters.status) || filters.status === 'deleted') {
        throw new BadRequestException({
          code: 'TENANT_FILTER_INVALID',
          message: 'The tenant status filter is invalid.',
        });
      }
      clauses.push(`w.status = ${parameter(filters.status)}`);
    }
    if (filters.visibility) {
      if (!this.wikis.isVisibility(filters.visibility)) {
        throw new BadRequestException({
          code: 'TENANT_FILTER_INVALID',
          message: 'The tenant visibility filter is invalid.',
        });
      }
      clauses.push(`w.visibility = ${parameter(filters.visibility)}`);
    }
    const q = filters.q?.trim();
    if (q) {
      if (q.length > 120) {
        throw new BadRequestException({
          code: 'TENANT_FILTER_INVALID',
          message: 'Tenant search is limited to 120 characters.',
        });
      }
      const pattern = `%${q.toLowerCase()}%`;
      clauses.push(
        `(lower(w.slug) like ${parameter(pattern)} or lower(w.name) like ${parameter(
          pattern,
        )} or lower(u.email) like ${parameter(pattern)})`,
      );
    }

    const result = await this.database.query<TenantRow>(
      `${TENANT_SELECT}
       where ${clauses.join(' and ')}
       order by w.updated_at desc
       limit 100`,
      values,
    );
    return result.rows.map((row) => this.mapTenant(row));
  }

  async get(wikiId: string): Promise<PlatformTenant> {
    const result = await this.database.query<TenantRow>(
      `${TENANT_SELECT} where w.id = $1 and w.status <> 'deleted'`,
      [wikiId],
    );
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'TENANT_NOT_FOUND', message: 'Tenant not found.' });
    }
    return this.mapTenant(row);
  }

  async detail(wikiId: string): Promise<PlatformTenantDetail> {
    const tenant = await this.get(wikiId);

    const domains = await this.database.query<{
      id: string;
      hostname: string;
      verification_status: 'pending' | 'verified' | 'failed';
      tls_status: 'pending' | 'active' | 'failed';
      is_primary: boolean;
    }>(
      `select id, hostname, verification_status, tls_status, is_primary
         from wiki_domains where wiki_id = $1 order by is_primary desc, hostname asc`,
      [wikiId],
    );

    const grants = await this.database.query<SupportGrantRow>(
      `select g.id, g.wiki_id, w.slug as wiki_slug, w.name as wiki_name,
              g.granted_to_user_id, target.email as granted_to_email,
              target.name as granted_to_name, g.granted_by_user_id,
              actor.email as granted_by_email, g.kind, g.reason_code, g.reason_text,
              g.expires_at, g.revoked_at, g.created_at
         from support_access_grants g
         join wikis w on w.id = g.wiki_id
         join "user" target on target.id = g.granted_to_user_id
         join "user" actor on actor.id = g.granted_by_user_id
        where g.wiki_id = $1 and g.revoked_at is null and g.expires_at > now()
        order by g.created_at desc`,
      [wikiId],
    );

    const overrides = await this.database.query<{
      flag_key: string;
      enabled: boolean;
      updated_at: Date;
    }>(
      `select flag_key, enabled, updated_at
         from feature_flag_overrides where wiki_id = $1 order by flag_key asc`,
      [wikiId],
    );

    const recentAudit = await this.platformAudit.list({ wikiId, limit: 20 });

    return {
      tenant,
      domains: domains.rows.map((row) => ({
        id: row.id,
        hostname: row.hostname,
        verificationStatus: row.verification_status,
        tlsStatus: row.tls_status,
        isPrimary: row.is_primary,
      })),
      supportGrants: grants.rows.map(mapSupportGrantRow),
      recentAudit: recentAudit.events,
      flagOverrides: overrides.rows.map((row) => ({
        key: row.flag_key,
        enabled: row.enabled,
        updatedAt: row.updated_at.toISOString(),
      })),
    };
  }

  async transition(
    actorUserId: string,
    wikiId: string,
    input: TenantLifecycleDto,
  ): Promise<PlatformTenant> {
    const current = await this.wikis.findById(wikiId);
    if (!current) {
      throw new NotFoundException({ code: 'TENANT_NOT_FOUND', message: 'Tenant not found.' });
    }

    const allowed: Record<TenantLifecycleAction, WikiStatus[]> = {
      activate: ['draft', 'suspended', 'archived'],
      suspend: ['active'],
      archive: ['draft', 'active', 'suspended'],
    };
    const nextStatus: Record<TenantLifecycleAction, WikiStatus> = {
      activate: 'active',
      suspend: 'suspended',
      archive: 'archived',
    };
    if (!allowed[input.action].includes(current.status)) {
      throw new ConflictException({
        code: 'INVALID_TENANT_TRANSITION',
        message: `Cannot ${input.action} a tenant in ${current.status} state.`,
      });
    }

    const auditAction: Record<TenantLifecycleAction, string> = {
      activate: 'platform.tenant_activated',
      suspend: 'platform.tenant_suspended',
      archive: 'platform.tenant_archived',
    };

    await this.database.withTransaction(async (client) => {
      await client.query(`update wikis set status = $2 where id = $1`, [
        wikiId,
        nextStatus[input.action],
      ]);
      await this.audit.record(
        {
          actorUserId,
          wikiId,
          action: auditAction[input.action],
          targetType: 'wiki',
          targetId: wikiId,
          reason: input.reasonText,
          metadataRedacted: {
            reasonCode: input.reasonCode,
            from: current.status,
            to: nextStatus[input.action],
          },
        },
        client,
      );
    });

    return this.get(wikiId);
  }

  private mapTenant(row: TenantRow): PlatformTenant {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      visibility: row.visibility,
      status: row.status,
      ownerUserId: row.owner_user_id,
      ownerEmail: row.owner_email,
      ownerName: row.owner_name,
      defaultLocale: row.default_locale,
      memberCount: Number(row.member_count),
      pageCount: Number(row.page_count),
      openReportCount: Number(row.open_report_count),
      lastAuditAt: row.last_audit_at ? row.last_audit_at.toISOString() : null,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    };
  }
}
