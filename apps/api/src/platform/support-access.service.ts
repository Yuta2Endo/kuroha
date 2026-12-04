import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  PlatformAccess,
  SupportAccessGrant,
  SupportAccessList,
  SupportView,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { RequestContextService } from '../database/request-context.service';
import { NotificationService } from '../community/notification.service';
import { AuditService } from '../tenancy/audit.service';
import { PlatformAccessService } from './platform-access.service';
import { PlatformAuditService } from './platform-audit.service';
import { PlatformTenantsService } from './platform-tenants.service';
import type { SupportAccessDto, RevokeSupportDto } from './platform.dto';
import { mapSupportGrantRow, type SupportGrantRow } from './platform.types';

const SUPPORT_GRANT_SELECT = `select g.id, g.wiki_id, w.slug as wiki_slug, w.name as wiki_name,
       g.granted_to_user_id, target.email as granted_to_email,
       target.name as granted_to_name, g.granted_by_user_id,
       actor.email as granted_by_email, g.kind, g.reason_code, g.reason_text,
       g.expires_at, g.revoked_at, g.created_at
  from support_access_grants g
  join wikis w on w.id = g.wiki_id
  join "user" target on target.id = g.granted_to_user_id
  join "user" actor on actor.id = g.granted_by_user_id`;

@Injectable()
export class SupportAccessService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PlatformAuditService) private readonly platformAudit: PlatformAuditService,
    @Inject(PlatformAccessService) private readonly platformAccess: PlatformAccessService,
    @Inject(PlatformTenantsService) private readonly tenants: PlatformTenantsService,
    @Inject(NotificationService) private readonly notifications: NotificationService,
    @Inject(RequestContextService) private readonly requestContext: RequestContextService,
  ) {}

  async list(access: PlatformAccess): Promise<SupportAccessList> {
    const admin = access.role === 'platform_admin';
    const result = await this.database.query<SupportGrantRow>(
      `${SUPPORT_GRANT_SELECT}
        ${admin ? '' : 'where g.granted_to_user_id = $1'}
        order by g.created_at desc
        limit 100`,
      admin ? [] : [access.userId],
    );
    return { grants: result.rows.map(mapSupportGrantRow) };
  }

  async listActive(): Promise<SupportAccessGrant[]> {
    const result = await this.database.query<SupportGrantRow>(
      `${SUPPORT_GRANT_SELECT}
        where g.revoked_at is null and g.expires_at > now()
        order by g.created_at desc
        limit 200`,
    );
    return result.rows.map(mapSupportGrantRow);
  }

  async grant(
    access: PlatformAccess,
    wikiId: string,
    input: SupportAccessDto,
  ): Promise<SupportAccessGrant> {
    const tenant = await this.tenants.get(wikiId);
    const targetUserId = input.userId ?? access.userId;

    if (targetUserId !== access.userId && access.role !== 'platform_admin') {
      throw new ForbiddenException({
        code: 'PLATFORM_PERMISSION_DENIED',
        message: 'Only platform administrators can grant access to another user.',
      });
    }

    const targetAccess = await this.platformAccess.getAccess(targetUserId);
    if (!targetAccess || !targetAccess.permissions.includes('platform:support_access')) {
      throw new BadRequestException({
        code: 'SUPPORT_ACCESS_TARGET_INVALID',
        message: 'Support access can only be granted to active support staff.',
      });
    }

    const maximum = input.kind === 'break_glass' ? 60 : 480;
    if (input.durationMinutes < 5 || input.durationMinutes > maximum) {
      throw new BadRequestException({
        code: 'SUPPORT_ACCESS_DURATION_INVALID',
        message: `Support access must last between 5 and ${maximum} minutes.`,
      });
    }
    const expiresAt = new Date(Date.now() + input.durationMinutes * 60_000);

    const grantId = await this.database.withTransaction(async (client) => {
      await client.query(
        `update support_access_grants
            set revoked_at = now(), revoked_by_user_id = $3
          where wiki_id = $1 and granted_to_user_id = $2
            and revoked_at is null and expires_at <= now()`,
        [wikiId, targetUserId, access.userId],
      );
      const existing = await client.query(
        `select 1 from support_access_grants
          where wiki_id = $1 and granted_to_user_id = $2
            and revoked_at is null and expires_at > now()`,
        [wikiId, targetUserId],
      );
      if ((existing.rowCount ?? 0) > 0) {
        throw new ConflictException({
          code: 'SUPPORT_ACCESS_ACTIVE',
          message: 'An active support access grant already exists for this tenant and user.',
        });
      }

      const inserted = await client.query<{ id: string }>(
        `insert into support_access_grants
           (wiki_id, granted_to_user_id, granted_by_user_id, kind, reason_code, reason_text,
            expires_at)
         values ($1, $2, $3, $4, $5, $6, $7)
         returning id`,
        [
          wikiId,
          targetUserId,
          access.userId,
          input.kind,
          input.reasonCode,
          input.reasonText,
          expiresAt,
        ],
      );
      const id = inserted.rows[0]?.id;
      if (!id) {
        throw new Error('Support access grant insert returned no row.');
      }

      await this.audit.record(
        {
          actorUserId: access.userId,
          wikiId,
          action: 'support_access.granted',
          targetType: 'support_grant',
          targetId: id,
          reason: input.reasonText,
          metadataRedacted: {
            kind: input.kind,
            reasonCode: input.reasonCode,
            grantedToUserId: targetUserId,
            expiresAt: expiresAt.toISOString(),
          },
        },
        client,
      );
      return id;
    });

    if (input.kind === 'break_glass') {
      // The support route is Wiki-scoped, so platform_staff is not readable
      // through the request tenant context. Resolving the other admins and
      // notifying them is a trusted platform side effect, not caller data.
      await this.requestContext.run({ system: true }, async () => {
        const admins = await this.database.query<{ user_id: string }>(
          `select user_id from platform_staff
            where role = 'platform_admin' and status = 'active' and user_id <> $1`,
          [access.userId],
        );
        for (const admin of admins.rows) {
          await this.notifications.notify({
            recipientUserId: admin.user_id,
            wikiId,
            type: 'platform.break_glass',
            title: 'Break-glass access granted',
            message: `Break-glass access to ${tenant.slug} was granted for ${input.reasonCode}.`,
            href: '/platform/support',
          });
        }
      });
    }

    return this.get(grantId);
  }

  async revoke(
    access: PlatformAccess,
    grantId: string,
    input: RevokeSupportDto,
  ): Promise<SupportAccessGrant> {
    const current = await this.get(grantId);
    if (current.grantedToUserId !== access.userId && access.role !== 'platform_admin') {
      throw new ForbiddenException({
        code: 'PLATFORM_PERMISSION_DENIED',
        message: 'You cannot revoke this support access grant.',
      });
    }
    if (current.revokedAt) {
      return current;
    }

    await this.database.query(
      `update support_access_grants
          set revoked_at = now(), revoked_by_user_id = $2
        where id = $1 and revoked_at is null`,
      [grantId, access.userId],
    );
    await this.audit.record({
      actorUserId: access.userId,
      wikiId: current.wikiId,
      action: 'support_access.revoked',
      targetType: 'support_grant',
      targetId: grantId,
      reason: input.reasonText || current.reasonText,
      metadataRedacted: { grantedToUserId: current.grantedToUserId },
    });
    return this.get(grantId);
  }

  async view(access: PlatformAccess, wikiId: string): Promise<SupportView> {
    const grantResult = await this.database.query<SupportGrantRow>(
      `${SUPPORT_GRANT_SELECT}
        where g.wiki_id = $1 and g.granted_to_user_id = $2
          and g.revoked_at is null and g.expires_at > now()
        order by g.created_at desc
        limit 1`,
      [wikiId, access.userId],
    );
    const grantRow = grantResult.rows[0];
    if (!grantRow) {
      throw new ForbiddenException({
        code: 'SUPPORT_ACCESS_REQUIRED',
        message: 'An active support access grant is required for this tenant.',
      });
    }

    const tenant = await this.tenants.get(wikiId);

    const members = await this.database.query<{
      user_id: string;
      email: string;
      name: string;
      status: 'invited' | 'active' | 'suspended';
      roles: string[];
    }>(
      `select m.user_id, u.email, u.name, m.status,
              coalesce(array_agg(ra.role) filter (where ra.role is not null), '{}') as roles
         from wiki_memberships m
         join "user" u on u.id = m.user_id
         left join wiki_role_assignments ra
           on ra.wiki_id = m.wiki_id and ra.user_id = m.user_id
        where m.wiki_id = $1
        group by m.user_id, u.email, u.name, m.status
        order by case m.status when 'active' then 0 else 1 end, u.email asc
        limit 200`,
      [wikiId],
    );

    const pages = await this.database.query<{
      id: string;
      slug: string;
      title: string;
      status: string;
      updated_at: Date;
    }>(
      `select id, slug, title, status, updated_at
         from pages where wiki_id = $1 and deleted_at is null
        order by updated_at desc limit 100`,
      [wikiId],
    );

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

    const settings = await this.database.query<{
      discussions_enabled: boolean;
      reports_enabled: boolean;
    }>(
      `select discussions_enabled, reports_enabled
         from wiki_community_settings where wiki_id = $1`,
      [wikiId],
    );

    const recentAudit = await this.platformAudit.list({ wikiId, limit: 50 });

    await this.audit.record({
      actorUserId: access.userId,
      wikiId,
      action: 'support_access.used',
      targetType: 'support_grant',
      targetId: grantRow.id,
      metadataRedacted: { kind: grantRow.kind, reasonCode: grantRow.reason_code },
    });

    return {
      tenant,
      grant: mapSupportGrantRow(grantRow),
      members: members.rows.map((row) => ({
        userId: row.user_id,
        email: row.email,
        displayName: row.name,
        status: row.status,
        roles: row.roles.filter(
          (role): role is 'owner' | 'admin' | 'editor' | 'moderator' | 'member' =>
            ['owner', 'admin', 'editor', 'moderator', 'member'].includes(role),
        ),
      })),
      pages: pages.rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        status: row.status,
        updatedAt: row.updated_at.toISOString(),
      })),
      domains: domains.rows.map((row) => ({
        id: row.id,
        hostname: row.hostname,
        verificationStatus: row.verification_status,
        tlsStatus: row.tls_status,
        isPrimary: row.is_primary,
      })),
      communitySettings: {
        discussionsEnabled: settings.rows[0]?.discussions_enabled ?? true,
        reportsEnabled: settings.rows[0]?.reports_enabled ?? true,
      },
      recentAudit: recentAudit.events,
    };
  }

  private async get(grantId: string): Promise<SupportAccessGrant> {
    const result = await this.database.query<SupportGrantRow>(
      `${SUPPORT_GRANT_SELECT} where g.id = $1`,
      [grantId],
    );
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({
        code: 'SUPPORT_ACCESS_NOT_FOUND',
        message: 'Support access grant not found.',
      });
    }
    return mapSupportGrantRow(row);
  }
}
