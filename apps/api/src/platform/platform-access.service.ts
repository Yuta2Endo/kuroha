import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  ApiEnv,
  PlatformAccess,
  PlatformPermission,
  PlatformRole,
  PlatformStaff,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { AuditService } from '../tenancy/audit.service';
import { API_ENV } from '../config/config.module';
import type { CreateStaffDto, UpdateStaffDto } from './platform.dto';
import { PLATFORM_ROLE_PERMISSIONS } from './platform.types';

type StaffRow = {
  user_id: string;
  email: string;
  name: string;
  role: PlatformRole;
  status: 'active' | 'suspended' | 'revoked';
  granted_at: Date;
  revoked_at: Date | null;
  last_audit_at: Date | null;
};

@Injectable()
export class PlatformAccessService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async getAccess(userId: string): Promise<PlatformAccess | null> {
    const result = await this.database.query<{ user_id: string; role: PlatformRole }>(
      `select user_id, role from platform_staff
        where user_id = $1 and status = 'active'`,
      [userId],
    );
    const row = result.rows[0];
    if (!row) {
      return null;
    }
    return {
      userId: row.user_id,
      role: row.role,
      permissions: PLATFORM_ROLE_PERMISSIONS[row.role],
    };
  }

  async assertStaffAccess(userId: string): Promise<PlatformAccess> {
    const access = await this.getAccess(userId);
    if (!access) {
      throw new ForbiddenException({
        code: 'PLATFORM_ACCESS_DENIED',
        message: 'Platform staff access is required.',
      });
    }
    await this.assertMfa(userId);
    return access;
  }

  async assertPermission(userId: string, permission: PlatformPermission): Promise<PlatformAccess> {
    const access = await this.getAccess(userId);
    if (!access) {
      throw new ForbiddenException({
        code: 'PLATFORM_ACCESS_DENIED',
        message: 'Platform staff access is required.',
      });
    }
    if (!access.permissions.includes(permission)) {
      throw new ForbiddenException({
        code: 'PLATFORM_PERMISSION_DENIED',
        message: 'You do not have permission to perform this action.',
      });
    }
    await this.assertMfa(userId);
    return access;
  }

  private async assertMfa(userId: string): Promise<void> {
    if (this.env.REQUIRE_PLATFORM_MFA && !(await this.isMfaEnabled(userId))) {
      throw new ForbiddenException({
        code: 'PLATFORM_MFA_REQUIRED',
        message: 'Enable two-factor authentication before using platform administration.',
      });
    }
  }

  private async isMfaEnabled(userId: string): Promise<boolean> {
    const result = await this.database.query<{ two_factor_enabled: boolean }>(
      `select coalesce("twoFactorEnabled", false) as two_factor_enabled
         from "user" where id = $1`,
      [userId],
    );
    return result.rows[0]?.two_factor_enabled === true;
  }

  async listStaff(): Promise<PlatformStaff[]> {
    const result = await this.database.query<StaffRow>(
      `select s.user_id, u.email, u.name, s.role, s.status, s.granted_at, s.revoked_at,
              (select max(a.created_at) from audit_events a
                where a.actor_user_id = s.user_id) as last_audit_at
         from platform_staff s
         join "user" u on u.id = s.user_id
        order by case s.status when 'active' then 0 else 1 end,
                 s.role asc, u.email asc`,
    );
    return result.rows.map((row) => this.mapStaff(row));
  }

  async grantStaff(actorUserId: string, input: CreateStaffDto): Promise<PlatformStaff> {
    const user = await this.findUserByEmail(input.email);
    const existing = await this.database.query<{ role: PlatformRole; status: string }>(
      `select role, status from platform_staff where user_id = $1`,
      [user.id],
    );
    const current = existing.rows[0];
    if (current?.status === 'active') {
      throw new ConflictException({
        code: 'PLATFORM_STAFF_EXISTS',
        message: 'That user already has active platform access.',
      });
    }

    if (current) {
      await this.database.query(
        `update platform_staff
            set role = $2, status = 'active', granted_by_user_id = $3,
                granted_at = now(), revoked_at = null
          where user_id = $1`,
        [user.id, input.role, actorUserId],
      );
    } else {
      await this.database.query(
        `insert into platform_staff (user_id, role, granted_by_user_id)
         values ($1, $2, $3)`,
        [user.id, input.role, actorUserId],
      );
    }

    await this.audit.record({
      actorUserId,
      wikiId: null,
      action: 'platform.staff_granted',
      targetType: 'platform_staff',
      targetId: user.id,
      metadataRedacted: { role: input.role, email: user.email },
    });
    return this.getStaff(user.id);
  }

  async updateStaff(
    actorUserId: string,
    userId: string,
    input: UpdateStaffDto,
  ): Promise<PlatformStaff> {
    const current = await this.database.query<{ role: PlatformRole; status: string }>(
      `select role, status from platform_staff where user_id = $1`,
      [userId],
    );
    const row = current.rows[0];
    if (!row) {
      throw new NotFoundException({
        code: 'PLATFORM_STAFF_NOT_FOUND',
        message: 'Platform staff member not found.',
      });
    }

    const nextRole = input.role ?? row.role;
    const nextStatus = input.status ?? row.status;
    const removesActiveAdmin =
      row.role === 'platform_admin' &&
      row.status === 'active' &&
      (nextRole !== 'platform_admin' || nextStatus !== 'active');

    if (removesActiveAdmin) {
      const otherAdmins = await this.database.query<{ count: string }>(
        `select count(*)::text as count from platform_staff
          where role = 'platform_admin' and status = 'active' and user_id <> $1`,
        [userId],
      );
      if (Number(otherAdmins.rows[0]?.count ?? 0) === 0) {
        throw new ConflictException({
          code: 'LAST_PLATFORM_ADMIN',
          message: 'At least one active platform administrator must remain.',
        });
      }
    }

    await this.database.query(
      `update platform_staff
          set role = $2,
              status = $3,
              revoked_at = case when $3 = 'revoked' then coalesce(revoked_at, now()) else null end
        where user_id = $1`,
      [userId, nextRole, nextStatus],
    );
    await this.audit.record({
      actorUserId,
      wikiId: null,
      action: 'platform.staff_updated',
      targetType: 'platform_staff',
      targetId: userId,
      metadataRedacted: {
        role: nextRole,
        status: nextStatus,
        previousRole: row.role,
        previousStatus: row.status,
      },
    });
    return this.getStaff(userId);
  }

  async getStaff(userId: string): Promise<PlatformStaff> {
    const result = await this.database.query<StaffRow>(
      `select s.user_id, u.email, u.name, s.role, s.status, s.granted_at, s.revoked_at,
              (select max(a.created_at) from audit_events a
                where a.actor_user_id = s.user_id) as last_audit_at
         from platform_staff s
         join "user" u on u.id = s.user_id
        where s.user_id = $1`,
      [userId],
    );
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({
        code: 'PLATFORM_STAFF_NOT_FOUND',
        message: 'Platform staff member not found.',
      });
    }
    return this.mapStaff(row);
  }

  private async findUserByEmail(
    email: string,
  ): Promise<{ id: string; email: string; name: string }> {
    const result = await this.database.query<{ id: string; email: string; name: string }>(
      `select id, email, name from "user" where lower(email) = lower($1)`,
      [email],
    );
    const user = result.rows[0];
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    }
    return user;
  }

  private mapStaff(row: StaffRow): PlatformStaff {
    return {
      userId: row.user_id,
      email: row.email,
      displayName: row.name,
      role: row.role,
      status: row.status,
      grantedAt: row.granted_at.toISOString(),
      revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
      lastAuditAt: row.last_audit_at ? row.last_audit_at.toISOString() : null,
    };
  }
}
