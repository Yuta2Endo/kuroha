import { createHash } from 'node:crypto';

import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type {
  FeatureFlag,
  FeatureFlagList,
  FeatureFlagOverride,
  PublicFeatures,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { AuditService } from '../tenancy/audit.service';
import { isUniqueViolation } from '../tenancy/wikis.service';
import type {
  FeatureFlagCreateDto,
  FeatureFlagOverrideDto,
  FeatureFlagUpdateDto,
} from './feature-flags.dto';

type FlagRow = {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  rollout_percentage: number;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
};

type OverrideRow = {
  flag_key: string;
  wiki_id: string;
  wiki_slug: string;
  wiki_name: string;
  enabled: boolean;
  updated_at: Date;
};

function rolloutBucket(key: string, wikiId: string): number {
  const digest = createHash('sha256').update(`${key}:${wikiId}`).digest();
  return digest.readUInt32BE(0) % 100;
}

@Injectable()
export class FeatureFlagsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async isEnabled(key: string, wikiId?: string, fallback = false): Promise<boolean> {
    const result = await this.database.query<{
      enabled: boolean;
      rollout_percentage: number;
      override_enabled: boolean | null;
    }>(
      `select f.enabled, f.rollout_percentage, o.enabled as override_enabled
         from feature_flags f
         left join feature_flag_overrides o
           on o.flag_key = f.key and o.wiki_id = $2
        where f.key = $1`,
      [key, wikiId ?? null],
    );
    const row = result.rows[0];
    if (!row) {
      return fallback;
    }
    if (row.override_enabled !== null) {
      return row.override_enabled;
    }
    if (!row.enabled) {
      return false;
    }
    if (!wikiId) {
      return true;
    }
    return rolloutBucket(key, wikiId) < row.rollout_percentage;
  }

  async listPublic(wikiSlug?: string): Promise<PublicFeatures> {
    let wikiId: string | null = null;
    if (wikiSlug) {
      const wiki = await this.database.query<{ id: string }>(
        `select id from wikis
          where slug = $1 and status = 'active' and visibility in ('public', 'unlisted')`,
        [wikiSlug],
      );
      wikiId = wiki.rows[0]?.id ?? null;
      if (!wikiId) {
        throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
      }
    }

    const result = await this.database.query<{
      key: string;
      enabled: boolean;
      rollout_percentage: number;
      override_enabled: boolean | null;
    }>(
      `select f.key, f.enabled, f.rollout_percentage, o.enabled as override_enabled
         from feature_flags f
         left join feature_flag_overrides o
           on o.flag_key = f.key and o.wiki_id = $1
        where f.is_public = true
        order by f.key asc`,
      [wikiId],
    );

    const features: Record<string, boolean> = {};
    for (const row of result.rows) {
      if (row.override_enabled !== null) {
        features[row.key] = row.override_enabled;
      } else if (!row.enabled) {
        features[row.key] = false;
      } else if (!wikiId) {
        features[row.key] = true;
      } else {
        features[row.key] = rolloutBucket(row.key, wikiId) < row.rollout_percentage;
      }
    }
    return { features };
  }

  async list(): Promise<FeatureFlagList> {
    const flags = await this.database.query<FlagRow>(
      `select key, name, description, enabled, rollout_percentage, is_public, created_at, updated_at
         from feature_flags
        order by key asc`,
    );
    const overrides = await this.database.query<OverrideRow>(
      `select o.flag_key, o.wiki_id, w.slug as wiki_slug, w.name as wiki_name,
              o.enabled, o.updated_at
         from feature_flag_overrides o
         join wikis w on w.id = o.wiki_id
        where w.status <> 'deleted'
        order by w.slug asc`,
    );

    const overridesByFlag = new Map<string, FeatureFlagOverride[]>();
    for (const row of overrides.rows) {
      const list = overridesByFlag.get(row.flag_key) ?? [];
      list.push({
        wikiId: row.wiki_id,
        wikiSlug: row.wiki_slug,
        wikiName: row.wiki_name,
        enabled: row.enabled,
        updatedAt: row.updated_at.toISOString(),
      });
      overridesByFlag.set(row.flag_key, list);
    }

    return {
      flags: flags.rows.map((row) => ({
        key: row.key,
        name: row.name,
        description: row.description,
        enabled: row.enabled,
        rolloutPercentage: row.rollout_percentage,
        isPublic: row.is_public,
        overrides: overridesByFlag.get(row.key) ?? [],
        createdAt: row.created_at.toISOString(),
        updatedAt: row.updated_at.toISOString(),
      })),
    };
  }

  async create(userId: string, input: FeatureFlagCreateDto): Promise<FeatureFlag> {
    try {
      await this.database.query(
        `insert into feature_flags
           (key, name, description, enabled, rollout_percentage, is_public, created_by_user_id,
            updated_by_user_id)
         values ($1, $2, $3, $4, $5, $6, $7, $7)`,
        [
          input.key,
          input.name,
          input.description ?? '',
          input.enabled ?? false,
          input.rolloutPercentage ?? 100,
          input.isPublic ?? false,
          userId,
        ],
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'FEATURE_FLAG_EXISTS',
          message: 'A feature flag with that key already exists.',
        });
      }
      throw error;
    }

    await this.audit.record({
      actorUserId: userId,
      wikiId: null,
      action: 'platform.flag_created',
      targetType: 'feature_flag',
      targetId: input.key,
      metadataRedacted: { key: input.key, enabled: input.enabled ?? false },
    });
    return this.get(input.key);
  }

  async update(userId: string, key: string, input: FeatureFlagUpdateDto): Promise<FeatureFlag> {
    const result = await this.database.query<FlagRow>(
      `update feature_flags
          set name = coalesce($2, name),
              description = coalesce($3, description),
              enabled = coalesce($4, enabled),
              rollout_percentage = coalesce($5, rollout_percentage),
              is_public = coalesce($6, is_public),
              updated_by_user_id = $7
        where key = $1
        returning key, name, description, enabled, rollout_percentage, is_public,
                  created_at, updated_at`,
      [
        key,
        input.name ?? null,
        input.description ?? null,
        input.enabled ?? null,
        input.rolloutPercentage ?? null,
        input.isPublic ?? null,
        userId,
      ],
    );
    if (!result.rows[0]) {
      throw new NotFoundException({
        code: 'FEATURE_FLAG_NOT_FOUND',
        message: 'Feature flag not found.',
      });
    }

    await this.audit.record({
      actorUserId: userId,
      wikiId: null,
      action: 'platform.flag_updated',
      targetType: 'feature_flag',
      targetId: key,
      metadataRedacted: {
        fields: Object.keys(input).filter(
          (field) => input[field as keyof FeatureFlagUpdateDto] !== undefined,
        ),
      },
    });
    return this.get(key);
  }

  async setOverride(
    userId: string,
    key: string,
    wikiId: string,
    input: FeatureFlagOverrideDto,
  ): Promise<FeatureFlag> {
    await this.assertFlag(key);
    const wiki = await this.database.query(
      `select 1 from wikis where id = $1 and status <> 'deleted'`,
      [wikiId],
    );
    if (wiki.rowCount === 0) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }

    await this.database.query(
      `insert into feature_flag_overrides (flag_key, wiki_id, enabled, updated_by_user_id)
       values ($1, $2, $3, $4)
       on conflict (flag_key, wiki_id)
       do update set enabled = excluded.enabled, updated_by_user_id = excluded.updated_by_user_id`,
      [key, wikiId, input.enabled, userId],
    );
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'platform.flag_override_set',
      targetType: 'feature_flag',
      targetId: key,
      metadataRedacted: { enabled: input.enabled },
    });
    return this.get(key);
  }

  async removeOverride(userId: string, key: string, wikiId: string): Promise<void> {
    const result = await this.database.query(
      `delete from feature_flag_overrides where flag_key = $1 and wiki_id = $2`,
      [key, wikiId],
    );
    if ((result.rowCount ?? 0) > 0) {
      await this.audit.record({
        actorUserId: userId,
        wikiId,
        action: 'platform.flag_override_removed',
        targetType: 'feature_flag',
        targetId: key,
      });
    }
  }

  private async get(key: string): Promise<FeatureFlag> {
    const list = await this.list();
    const flag = list.flags.find((entry) => entry.key === key);
    if (!flag) {
      throw new NotFoundException({
        code: 'FEATURE_FLAG_NOT_FOUND',
        message: 'Feature flag not found.',
      });
    }
    return flag;
  }

  private async assertFlag(key: string): Promise<void> {
    const result = await this.database.query(`select 1 from feature_flags where key = $1`, [key]);
    if (result.rowCount === 0) {
      throw new NotFoundException({
        code: 'FEATURE_FLAG_NOT_FOUND',
        message: 'Feature flag not found.',
      });
    }
  }
}
