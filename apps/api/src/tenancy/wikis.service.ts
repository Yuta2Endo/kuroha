import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit.service';
import {
  WIKI_STATUSES,
  WIKI_VISIBILITIES,
  type WikiStatus,
  type WikiSummary,
  type WikiVisibility,
} from './tenancy.types';

export const RESERVED_SLUGS = new Set([
  'www',
  'api',
  'admin',
  'auth',
  'static',
  'assets',
  'mail',
  'support',
  'status',
  'app',
  'dashboard',
  'docs',
  'help',
  'blog',
  'cdn',
  'media',
]);

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

export type WikiRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  visibility: WikiVisibility;
  status: WikiStatus;
  owner_user_id: string;
  default_locale: string;
  created_at: Date;
  updated_at: Date;
};

export function normalizeHostname(hostHeader: string | undefined): string {
  if (!hostHeader) {
    throw new BadRequestException({ code: 'HOST_REQUIRED', message: 'A Host header is required.' });
  }

  const trimmed = hostHeader.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    throw new BadRequestException({ code: 'HOST_INVALID', message: 'The Host header is invalid.' });
  }

  try {
    const hostname = new URL(`http://${trimmed}`).hostname.toLowerCase();
    return hostname.endsWith('.') ? hostname.slice(0, -1) : hostname;
  } catch {
    throw new BadRequestException({ code: 'HOST_INVALID', message: 'The Host header is invalid.' });
  }
}

export function assertValidSlug(slug: string): void {
  if (!SLUG_PATTERN.test(slug) || RESERVED_SLUGS.has(slug)) {
    throw new BadRequestException({
      code: 'SLUG_INVALID',
      message:
        'Choose a slug of 3–63 lowercase letters, numbers, or hyphens that is not a reserved host.',
    });
  }
}

export function mapWikiRow(row: WikiRow): WikiSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    visibility: row.visibility,
    status: row.status,
    ownerUserId: row.owner_user_id,
    defaultLocale: row.default_locale,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

@Injectable()
export class WikisService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async findById(wikiId: string): Promise<WikiSummary | null> {
    const result = await this.database.query<WikiRow>(
      `select id, slug, name, description, visibility, status, owner_user_id,
              default_locale, created_at, updated_at
         from wikis
        where id = $1 and status <> 'deleted'`,
      [wikiId],
    );
    return result.rows[0] ? mapWikiRow(result.rows[0]) : null;
  }

  async findBySlug(slug: string): Promise<WikiSummary | null> {
    const result = await this.database.query<WikiRow>(
      `select id, slug, name, description, visibility, status, owner_user_id,
              default_locale, created_at, updated_at
         from wikis
        where slug = $1 and status <> 'deleted'`,
      [slug],
    );
    return result.rows[0] ? mapWikiRow(result.rows[0]) : null;
  }

  async findActiveBySlug(slug: string): Promise<WikiSummary | null> {
    const result = await this.database.query<WikiRow>(
      `select id, slug, name, description, visibility, status, owner_user_id,
              default_locale, created_at, updated_at
         from wikis
        where slug = $1 and status = 'active'`,
      [slug],
    );
    return result.rows[0] ? mapWikiRow(result.rows[0]) : null;
  }

  async findActiveByCustomHostname(hostname: string): Promise<WikiSummary | null> {
    const result = await this.database.query<WikiRow>(
      `select w.id, w.slug, w.name, w.description, w.visibility, w.status,
              w.owner_user_id, w.default_locale, w.created_at, w.updated_at
         from wiki_domains d
         join wikis w on w.id = d.wiki_id
        where d.hostname = $1
          and d.verification_status = 'verified'
          and d.tls_status = 'active'
          and w.status = 'active'`,
      [hostname],
    );
    return result.rows[0] ? mapWikiRow(result.rows[0]) : null;
  }

  async listForUser(userId: string): Promise<WikiSummary[]> {
    const result = await this.database.query<WikiRow>(
      `select w.id, w.slug, w.name, w.description, w.visibility, w.status,
              w.owner_user_id, w.default_locale, w.created_at, w.updated_at
         from wikis w
         join wiki_memberships m on m.wiki_id = w.id
        where m.user_id = $1 and m.status = 'active' and w.status <> 'deleted'
        order by w.updated_at desc`,
      [userId],
    );
    return result.rows.map(mapWikiRow);
  }

  async create(
    userId: string,
    input: {
      slug: string;
      name: string;
      description?: string;
      visibility?: WikiVisibility;
      defaultLocale?: string;
    },
  ): Promise<WikiSummary> {
    assertValidSlug(input.slug);

    try {
      return await this.database.withTransaction(async (client) => {
        const inserted = await client.query<WikiRow>(
          `insert into wikis
            (slug, name, description, visibility, status, owner_user_id, default_locale)
           values ($1, $2, $3, $4, 'draft', $5, $6)
           returning id, slug, name, description, visibility, status, owner_user_id,
                     default_locale, created_at, updated_at`,
          [
            input.slug,
            input.name,
            input.description ?? '',
            input.visibility ?? 'private',
            userId,
            input.defaultLocale ?? 'en',
          ],
        );
        const wiki = inserted.rows[0];
        if (!wiki) {
          throw new Error('Wiki insert returned no row.');
        }

        // The new Wiki becomes this transaction's tenant scope so the owner
        // bootstrap rows satisfy the same tenant policies as normal writes.
        await client.query(`select set_config('app.wiki_id', $1, true)`, [wiki.id]);

        await client.query(
          `insert into wiki_memberships (wiki_id, user_id, status)
           values ($1, $2, 'active')`,
          [wiki.id, userId],
        );
        await client.query(
          `insert into wiki_role_assignments (wiki_id, user_id, role)
           values ($1, $2, 'owner')`,
          [wiki.id, userId],
        );
        await this.audit.record(
          {
            actorUserId: userId,
            wikiId: wiki.id,
            action: 'wiki.created',
            targetType: 'wiki',
            targetId: wiki.id,
            metadataRedacted: { slug: wiki.slug },
          },
          client,
        );

        return mapWikiRow(wiki);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'SLUG_TAKEN',
          message: 'That wiki slug is already in use.',
        });
      }
      throw error;
    }
  }

  async update(
    wikiId: string,
    userId: string,
    input: {
      name?: string;
      description?: string;
      visibility?: WikiVisibility;
      defaultLocale?: string;
    },
  ): Promise<WikiSummary> {
    const result = await this.database.query<WikiRow>(
      `update wikis
          set name = coalesce($2, name),
              description = coalesce($3, description),
              visibility = coalesce($4, visibility),
              default_locale = coalesce($5, default_locale)
        where id = $1 and status <> 'deleted'
        returning id, slug, name, description, visibility, status, owner_user_id,
                  default_locale, created_at, updated_at`,
      [
        wikiId,
        input.name ?? null,
        input.description ?? null,
        input.visibility ?? null,
        input.defaultLocale ?? null,
      ],
    );
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }

    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'wiki.updated',
      targetType: 'wiki',
      targetId: wikiId,
      metadataRedacted: {
        fields: Object.keys(input).filter((key) => input[key as keyof typeof input] !== undefined),
      },
    });

    return mapWikiRow(row);
  }

  async transition(
    wikiId: string,
    userId: string,
    action: 'activate' | 'suspend' | 'archive',
  ): Promise<WikiSummary> {
    const allowed: Record<typeof action, WikiStatus[]> = {
      activate: ['draft', 'archived'],
      suspend: ['active'],
      archive: ['draft', 'active', 'suspended'],
    };
    const nextStatus: Record<typeof action, WikiStatus> = {
      activate: 'active',
      suspend: 'suspended',
      archive: 'archived',
    };

    const current = await this.findById(wikiId);
    if (!current) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    if (!allowed[action].includes(current.status)) {
      throw new ConflictException({
        code: 'INVALID_WIKI_TRANSITION',
        message: `Cannot ${action} a wiki in ${current.status} state.`,
      });
    }

    const result = await this.database.query<WikiRow>(
      `update wikis set status = $2 where id = $1
       returning id, slug, name, description, visibility, status, owner_user_id,
                 default_locale, created_at, updated_at`,
      [wikiId, nextStatus[action]],
    );
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }

    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: `wiki.${action}`,
      targetType: 'wiki',
      targetId: wikiId,
      metadataRedacted: { from: current.status, to: nextStatus[action] },
    });

    return mapWikiRow(row);
  }

  isVisibility(value: string): value is WikiVisibility {
    return (WIKI_VISIBILITIES as readonly string[]).includes(value);
  }

  isStatus(value: string): value is WikiStatus {
    return (WIKI_STATUSES as readonly string[]).includes(value);
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}
