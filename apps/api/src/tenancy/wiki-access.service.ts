import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import { DatabaseService } from '../database/database.service';
import { WikisService } from './wikis.service';
import {
  type WikiAccess,
  type WikiPermission,
  type WikiRole,
  type WikiSummary,
} from './tenancy.types';

const ROLE_PERMISSIONS: Record<WikiRole, WikiPermission[]> = {
  owner: [
    'wiki:read',
    'wiki:update',
    'wiki:manage_members',
    'wiki:manage_domains',
    'wiki:manage_lifecycle',
    'wiki:audit_read',
    'wiki:export',
    'page:read',
    'page:create',
    'page:update',
    'page:submit',
    'page:review',
    'page:publish',
    'page:archive',
    'media:read',
    'media:upload',
    'media:manage',
    'search:reindex',
    'community:read',
    'community:post',
    'community:moderate',
    'community:settings',
  ],
  admin: [
    'wiki:read',
    'wiki:update',
    'wiki:manage_members',
    'wiki:manage_domains',
    'wiki:audit_read',
    'wiki:export',
    'page:read',
    'page:create',
    'page:update',
    'page:submit',
    'page:review',
    'page:publish',
    'page:archive',
    'media:read',
    'media:upload',
    'media:manage',
    'search:reindex',
    'community:read',
    'community:post',
    'community:moderate',
    'community:settings',
  ],
  editor: [
    'wiki:read',
    'wiki:update',
    'page:read',
    'page:create',
    'page:update',
    'page:submit',
    'page:publish',
    'media:read',
    'media:upload',
    'community:read',
    'community:post',
  ],
  moderator: [
    'wiki:read',
    'wiki:audit_read',
    'page:read',
    'page:review',
    'page:publish',
    'community:read',
    'community:post',
    'community:moderate',
  ],
  member: ['wiki:read', 'page:read', 'community:read', 'community:post'],
};

const STEP_UP_PERMISSIONS = new Set<WikiPermission>([
  'wiki:update',
  'wiki:manage_members',
  'wiki:manage_domains',
  'wiki:manage_lifecycle',
  'wiki:export',
  'page:review',
  'page:publish',
  'media:manage',
  'search:reindex',
  'community:moderate',
  'community:settings',
]);

@Injectable()
export class WikiAccessService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(WikisService) private readonly wikis: WikisService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async resolve(wikiId: string, userId: string): Promise<WikiAccess | null> {
    const wiki = await this.wikis.findById(wikiId);
    if (!wiki) {
      return null;
    }

    if (wiki.ownerUserId === userId) {
      return {
        wiki,
        roles: ['owner'],
        permissions: ROLE_PERMISSIONS.owner,
      };
    }

    const result = await this.database.query<{
      role: WikiRole;
      membership_status: 'invited' | 'active' | 'suspended';
    }>(
      `select ra.role, m.status as membership_status
         from wiki_memberships m
         left join wiki_role_assignments ra
           on ra.wiki_id = m.wiki_id and ra.user_id = m.user_id
        where m.wiki_id = $1 and m.user_id = $2`,
      [wikiId, userId],
    );

    if (!result.rows[0] || result.rows[0].membership_status !== 'active') {
      return null;
    }

    const roles = Array.from(
      new Set(result.rows.map((row) => row.role).filter((role): role is WikiRole => Boolean(role))),
    );
    const permissions = Array.from(new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role] ?? [])));

    return { wiki, roles, permissions };
  }

  async getOrThrow(wikiId: string, userId: string): Promise<WikiSummary> {
    const access = await this.resolve(wikiId, userId);
    if (!access) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    return access.wiki;
  }

  async assertPermission(
    wikiId: string,
    userId: string,
    permission: WikiPermission,
  ): Promise<WikiAccess> {
    const access = await this.resolve(wikiId, userId);
    if (!access) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    if (!access.permissions.includes(permission)) {
      throw new ForbiddenException({
        code: 'WIKI_PERMISSION_DENIED',
        message: 'You do not have permission to perform this action.',
      });
    }
    if (
      this.env.REQUIRE_WIKI_OWNER_MFA &&
      STEP_UP_PERMISSIONS.has(permission) &&
      access.roles.some((role) => role === 'owner' || role === 'admin') &&
      !(await this.isMfaEnabled(userId))
    ) {
      throw new ForbiddenException({
        code: 'WIKI_MFA_REQUIRED',
        message: 'Enable two-factor authentication before managing this Wiki.',
      });
    }
    return access;
  }

  private async isMfaEnabled(userId: string): Promise<boolean> {
    const result = await this.database.query<{ two_factor_enabled: boolean }>(
      `select coalesce("twoFactorEnabled", false) as two_factor_enabled
         from "user" where id = $1`,
      [userId],
    );
    return result.rows[0]?.two_factor_enabled === true;
  }

  permissionsForRoles(roles: WikiRole[]): WikiPermission[] {
    return Array.from(new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role] ?? [])));
  }
}
