import { Inject, Injectable } from '@nestjs/common';

import type {
  AccessReviewFinding,
  PlatformAccessReview,
  PlatformOverview,
  PlatformReview,
  PlatformStaff,
  PlatformAuditVerification,
  PlatformTenant,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { AuditService } from '../tenancy/audit.service';
import { PlatformAccessService } from './platform-access.service';
import { PlatformAuditService } from './platform-audit.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { SupportAccessService } from './support-access.service';

type ReviewRow = {
  id: string;
  reviewer_user_id: string;
  reviewer_name: string;
  notes: string;
  findings: AccessReviewFinding[];
  created_at: Date;
};

@Injectable()
export class PlatformReviewService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PlatformAccessService) private readonly access: PlatformAccessService,
    @Inject(PlatformAuditService) private readonly platformAudit: PlatformAuditService,
    @Inject(PlatformTenantsService) private readonly tenants: PlatformTenantsService,
    @Inject(SupportAccessService) private readonly support: SupportAccessService,
  ) {}

  async overview(): Promise<PlatformOverview> {
    const counts = await this.database.query<{
      total: string;
      active: string;
      suspended: string;
      archived: string;
      draft: string;
    }>(
      `select count(*)::text as total,
              count(*) filter (where status = 'active')::text as active,
              count(*) filter (where status = 'suspended')::text as suspended,
              count(*) filter (where status = 'archived')::text as archived,
              count(*) filter (where status = 'draft')::text as draft
         from wikis where status <> 'deleted'`,
    );
    const staff = await this.database.query<{ count: string }>(
      `select count(*)::text as count from platform_staff where status = 'active'`,
    );
    const grants = await this.database.query<{ count: string }>(
      `select count(*)::text as count from support_access_grants
        where revoked_at is null and expires_at > now()`,
    );
    const review = await this.database.query<{ created_at: Date | null }>(
      `select max(created_at) as created_at from platform_access_reviews`,
    );
    const verification = await this.platformAudit.verify();
    const row = counts.rows[0];
    return {
      tenants: {
        total: Number(row?.total ?? 0),
        active: Number(row?.active ?? 0),
        suspended: Number(row?.suspended ?? 0),
        archived: Number(row?.archived ?? 0),
        draft: Number(row?.draft ?? 0),
      },
      staffCount: Number(staff.rows[0]?.count ?? 0),
      activeSupportGrants: Number(grants.rows[0]?.count ?? 0),
      lastReviewAt: review.rows[0]?.created_at ? review.rows[0].created_at.toISOString() : null,
      auditVerification: verification,
      generatedAt: new Date().toISOString(),
    };
  }

  async review(): Promise<PlatformReview> {
    const staff = await this.access.listStaff();
    const tenants = await this.tenants.list({});
    const totalTenants = await this.database.query<{ count: string }>(
      `select count(*)::text as count from wikis where status <> 'deleted'`,
    );
    const grants = await this.support.listActive();
    const recentReviews = await this.listReviews();
    const verification = await this.platformAudit.verify();
    const findings = await this.computeFindings(
      staff,
      tenants,
      Number(totalTenants.rows[0]?.count ?? 0),
      verification,
    );

    return {
      staff,
      tenants,
      activeGrants: grants,
      recentReviews,
      findings,
      auditVerification: verification,
      generatedAt: new Date().toISOString(),
    };
  }

  async record(reviewerUserId: string, notes: string): Promise<PlatformAccessReview> {
    const staff = await this.access.listStaff();
    const tenants = await this.tenants.list({});
    const totalTenants = await this.database.query<{ count: string }>(
      `select count(*)::text as count from wikis where status <> 'deleted'`,
    );
    const verification = await this.platformAudit.verify();
    const findings = await this.computeFindings(
      staff,
      tenants,
      Number(totalTenants.rows[0]?.count ?? 0),
      verification,
    );

    const inserted = await this.database.query<{
      id: string;
      reviewer_user_id: string;
      notes: string;
      findings: AccessReviewFinding[];
      created_at: Date;
    }>(
      `insert into platform_access_reviews (reviewer_user_id, notes, findings)
       values ($1, $2, $3::jsonb)
       returning id, reviewer_user_id, notes, findings, created_at`,
      [reviewerUserId, notes, JSON.stringify(findings)],
    );
    const row = inserted.rows[0];
    if (!row) {
      throw new Error('Access review insert returned no row.');
    }

    await this.audit.record({
      actorUserId: reviewerUserId,
      wikiId: null,
      action: 'platform.access_reviewed',
      targetType: 'platform_access_review',
      targetId: row.id,
      metadataRedacted: {
        findingCount: findings.length,
        codes: findings.map((finding) => finding.code),
      },
    });

    return {
      id: row.id,
      reviewerUserId: row.reviewer_user_id,
      reviewerName:
        staff.find((member) => member.userId === reviewerUserId)?.displayName ?? 'Platform staff',
      notes: row.notes,
      findings: Array.isArray(row.findings) ? row.findings : [],
      createdAt: row.created_at.toISOString(),
    };
  }

  private async listReviews(): Promise<PlatformAccessReview[]> {
    const result = await this.database.query<ReviewRow>(
      `select r.id, r.reviewer_user_id, u.name as reviewer_name, r.notes, r.findings, r.created_at
         from platform_access_reviews r
         join "user" u on u.id = r.reviewer_user_id
        order by r.created_at desc
        limit 10`,
    );
    return result.rows.map((row) => this.mapReview(row));
  }

  private async computeFindings(
    staff: PlatformStaff[],
    tenants: PlatformTenant[],
    totalTenants: number,
    verification: PlatformAuditVerification,
  ): Promise<AccessReviewFinding[]> {
    const findings: AccessReviewFinding[] = [];

    const activeAdmins = staff.filter(
      (member) => member.role === 'platform_admin' && member.status === 'active',
    );
    if (activeAdmins.length === 0) {
      findings.push({
        code: 'no_platform_admin',
        severity: 'critical',
        message: 'No active platform administrator remains.',
        wikiSlug: null,
        userEmail: null,
      });
    }

    if (!verification.valid) {
      findings.push({
        code: 'audit_chain_invalid',
        severity: 'critical',
        message: `The audit hash chain is broken at sequence ${verification.brokenAtSequence ?? 'unknown'}.`,
        wikiSlug: null,
        userEmail: null,
      });
    }

    if (totalTenants > tenants.length) {
      findings.push({
        code: 'tenant_list_truncated',
        severity: 'warning',
        message: `Tenant checks cover ${tenants.length} of ${totalTenants} tenants.`,
        wikiSlug: null,
        userEmail: null,
      });
    }

    const owners = await this.database.query<{
      slug: string;
      email: string;
      membership_status: string | null;
      has_owner_role: boolean;
    }>(
      `select w.slug, u.email, m.status as membership_status,
              exists(
                select 1 from wiki_role_assignments ra
                 where ra.wiki_id = w.id and ra.user_id = w.owner_user_id and ra.role = 'owner'
              ) as has_owner_role
         from wikis w
         join "user" u on u.id = w.owner_user_id
         left join wiki_memberships m
           on m.wiki_id = w.id and m.user_id = w.owner_user_id
        where w.status in ('draft', 'active', 'suspended')
        order by w.slug asc
        limit 200`,
    );
    for (const owner of owners.rows) {
      if (owner.membership_status !== 'active') {
        findings.push({
          code: 'owner_not_active_member',
          severity: 'warning',
          message: `The owner of ${owner.slug} does not have an active membership.`,
          wikiSlug: owner.slug,
          userEmail: owner.email,
        });
      }
      if (!owner.has_owner_role) {
        findings.push({
          code: 'owner_role_missing',
          severity: 'warning',
          message: `The owner of ${owner.slug} has no owner role assignment.`,
          wikiSlug: owner.slug,
          userEmail: owner.email,
        });
      }
    }

    const withoutAdmin = await this.database.query<{ slug: string }>(
      `select w.slug
         from wikis w
        where w.status = 'active'
          and not exists (
            select 1
              from wiki_memberships m
              join wiki_role_assignments ra
                on ra.wiki_id = m.wiki_id and ra.user_id = m.user_id
             where m.wiki_id = w.id and m.status = 'active'
               and ra.role in ('owner', 'admin')
          )
        order by w.slug asc
        limit 200`,
    );
    for (const tenant of withoutAdmin.rows) {
      findings.push({
        code: 'tenant_without_admin',
        severity: 'critical',
        message: `${tenant.slug} has no active owner or administrator role.`,
        wikiSlug: tenant.slug,
        userEmail: null,
      });
    }

    const breakGlass = await this.database.query<{ count: string }>(
      `select count(*)::text as count from support_access_grants
        where kind = 'break_glass' and created_at > now() - interval '30 days'`,
    );
    const breakGlassCount = Number(breakGlass.rows[0]?.count ?? 0);
    if (breakGlassCount > 0) {
      findings.push({
        code: 'recent_break_glass',
        severity: 'warning',
        message: `${breakGlassCount} break-glass grant(s) were created in the last 30 days.`,
        wikiSlug: null,
        userEmail: null,
      });
    }

    const expired = await this.database.query<{ count: string }>(
      `select count(*)::text as count from support_access_grants
        where revoked_at is null and expires_at <= now()`,
    );
    const expiredCount = Number(expired.rows[0]?.count ?? 0);
    if (expiredCount > 0) {
      findings.push({
        code: 'expired_support_grants',
        severity: 'warning',
        message: `${expiredCount} support access grant(s) expired without being revoked.`,
        wikiSlug: null,
        userEmail: null,
      });
    }

    const activeGrants = await this.database.query<{ count: string }>(
      `select count(*)::text as count from support_access_grants
        where revoked_at is null and expires_at > now()`,
    );
    const activeGrantCount = Number(activeGrants.rows[0]?.count ?? 0);
    if (activeGrantCount > 0) {
      findings.push({
        code: 'active_support_grants',
        severity: 'info',
        message: `${activeGrantCount} support access grant(s) are active.`,
        wikiSlug: null,
        userEmail: null,
      });
    }

    return findings;
  }

  private mapReview(row: ReviewRow): PlatformAccessReview {
    return {
      id: row.id,
      reviewerUserId: row.reviewer_user_id,
      reviewerName: row.reviewer_name,
      notes: row.notes,
      findings: Array.isArray(row.findings) ? row.findings : [],
      createdAt: row.created_at.toISOString(),
    };
  }
}
