import { randomUUID } from 'node:crypto';

import {
  UnauthorizedException,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { SessionGuard } from '../src/auth/session.guard';
import type { DatabaseService } from '../src/database/database.service';
import { ownerQuery, trustedTestDatabase } from './test-database';
import { loadApiEnv } from '../src/env';

type TestUser = { id: string; email: string; name: string };
type PlatformRole = 'platform_admin' | 'support' | 'auditor';

describe('Platform administration (e2e)', () => {
  let app: INestApplication;
  let database: DatabaseService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(SessionGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          const userId = req.headers['x-test-user'];
          if (!userId || typeof userId !== 'string') {
            throw new UnauthorizedException({
              code: 'UNAUTHENTICATED',
              message: 'Test user header is required.',
            });
          }
          req.auth = {
            user: {
              id: userId,
              email: `${userId}@example.test`,
              displayName: 'Test User',
              locale: 'en',
              preferences: {},
              emailVerified: true,
              createdAt: new Date().toISOString(),
            },
            sessionId: randomUUID(),
            sessionToken: 'test-session-token',
            sessionCreatedAt:
              (req.headers['x-test-session-created-at'] as string | undefined) ??
              new Date().toISOString(),
          };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app, loadApiEnv());
    await app.init();
    database = trustedTestDatabase(app);
  });

  beforeEach(async () => {
    await database.query(
      `truncate table platform_access_reviews, support_access_grants, platform_staff,
       feature_flag_overrides, feature_flags, notifications, notification_preferences,
       moderation_actions, content_reports, discussion_posts, discussion_threads,
       wiki_community_settings, search_documents, media_assets, page_tags, page_categories,
       wiki_tags, wiki_categories, page_revisions, pages, wiki_themes, audit_events,
       wiki_role_assignments, wiki_memberships, wiki_domains, wikis, "user"
       restart identity cascade`,
    );
    await database.query(
      `insert into feature_flags (key, name, description, enabled, rollout_percentage, is_public)
       values (
         'community.talk_pages',
         'Community talk pages',
         'Kill switch for public talk pages and discussion write APIs.',
         true, 100, true
       )`,
    );
    await database.query(
      `update audit_chain_state set last_sequence = 0, last_hash = repeat('0', 64) where id = true`,
    );
  });

  afterAll(async () => {
    await app.close();
  });

  async function createUser(): Promise<TestUser> {
    const id = randomUUID();
    const email = `${id}@example.test`;
    const name = `User ${id.slice(0, 8)}`;
    await database.query(
      `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
       values ($1, $2, $3, true, now(), now())`,
      [id, name, email],
    );
    return { id, email, name };
  }

  function as(user: TestUser) {
    return { 'x-test-user': user.id };
  }

  function asAt(user: TestUser, sessionCreatedAt: string) {
    return { 'x-test-user': user.id, 'x-test-session-created-at': sessionCreatedAt };
  }

  async function createPlatformStaff(user: TestUser, role: PlatformRole) {
    await database.query(
      `insert into platform_staff (user_id, role, status)
       values ($1, $2, 'active')`,
      [user.id, role],
    );
  }

  async function createWiki(owner: TestUser, slug: string) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(owner))
      .send({ slug, name: slug })
      .expect(201);
    const wiki = response.body as { id: string; slug: string };
    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(owner))
      .send({ visibility: 'public' })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/activate`)
      .set(as(owner))
      .expect(201);
    return wiki;
  }

  it('rejects platform access from a stale session', async () => {
    const admin = await createUser();
    await createPlatformStaff(admin, 'platform_admin');
    const stale = new Date(Date.now() - 13 * 60 * 60 * 1000).toISOString();

    const response = await request(app.getHttpServer())
      .get('/api/v1/platform/tenants')
      .set(asAt(admin, stale))
      .expect(401);

    expect(response.body.error.code).toBe('PLATFORM_SESSION_EXPIRED');

    await request(app.getHttpServer()).get('/api/v1/platform/tenants').set(as(admin)).expect(200);
  });

  it('enforces the platform role matrix and protects the last administrator', async () => {
    const admin = await createUser();
    const support = await createUser();
    const auditor = await createUser();
    const outsider = await createUser();
    await createPlatformStaff(admin, 'platform_admin');

    await request(app.getHttpServer())
      .get('/api/v1/platform/session')
      .set(as(outsider))
      .expect(200)
      .expect({ access: null });

    await request(app.getHttpServer())
      .get('/api/v1/platform/tenants')
      .set(as(outsider))
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/platform/staff')
      .set(as(admin))
      .send({ email: support.email, role: 'support' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/platform/staff')
      .set(as(admin))
      .send({ email: auditor.email, role: 'auditor' })
      .expect(201);

    await request(app.getHttpServer()).get('/api/v1/platform/tenants').set(as(support)).expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/platform/tenants/${randomUUID()}/lifecycle`)
      .set(as(support))
      .send({ action: 'suspend', reasonCode: 'policy', reasonText: 'A policy decision.' })
      .expect(403);

    await request(app.getHttpServer()).get('/api/v1/platform/tenants').set(as(auditor)).expect(403);
    await request(app.getHttpServer()).get('/api/v1/platform/audit').set(as(auditor)).expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/platform/access-review')
      .set(as(auditor))
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/platform/staff/${admin.id}`)
      .set(as(admin))
      .send({ status: 'revoked' })
      .expect(409)
      .expect((response) => {
        expect(response.body.error.code).toBe('LAST_PLATFORM_ADMIN');
      });

    await request(app.getHttpServer())
      .post('/api/v1/platform/staff')
      .set(as(admin))
      .send({ email: 'missing@example.test', role: 'support' })
      .expect(404);
  });

  it('operates tenant lifecycle and the audit explorer with a valid chain', async () => {
    const admin = await createUser();
    const owner = await createUser();
    const wiki = await createWiki(owner, 'tenant-audit');
    await createPlatformStaff(admin, 'platform_admin');

    const tenants = await request(app.getHttpServer())
      .get('/api/v1/platform/tenants?q=tenant-audit')
      .set(as(admin))
      .expect(200);
    expect(tenants.body).toHaveLength(1);
    expect(tenants.body[0].ownerEmail).toBe(owner.email);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/platform/tenants/${wiki.id}`)
      .set(as(admin))
      .expect(200);
    expect(detail.body.tenant.slug).toBe('tenant-audit');
    expect(detail.body.recentAudit.length).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .post(`/api/v1/platform/tenants/${wiki.id}/lifecycle`)
      .set(as(admin))
      .send({
        action: 'suspend',
        reasonCode: 'security',
        reasonText: 'Suspending for a security review.',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/platform/tenants/${wiki.id}/lifecycle`)
      .set(as(admin))
      .send({
        action: 'suspend',
        reasonCode: 'security',
        reasonText: 'Suspending for a security review.',
      })
      .expect(409);

    const audit = await request(app.getHttpServer())
      .get(`/api/v1/platform/audit?wikiId=${wiki.id}&action=platform.tenant_suspended`)
      .set(as(admin))
      .expect(200);
    expect(audit.body.events).toHaveLength(1);
    expect(audit.body.total).toBe(1);
    expect(audit.body.events[0].reason).toBe('Suspending for a security review.');
    expect(audit.body.events[0].sequence).toBeGreaterThan(0);

    const firstPage = await request(app.getHttpServer())
      .get('/api/v1/platform/audit?limit=1')
      .set(as(admin))
      .expect(200);
    expect(firstPage.body.events).toHaveLength(1);
    expect(firstPage.body.nextCursor).toBeTruthy();
    expect(firstPage.body.total).toBeGreaterThan(1);
    const secondPage = await request(app.getHttpServer())
      .get(`/api/v1/platform/audit?limit=1&cursor=${firstPage.body.nextCursor}`)
      .set(as(admin))
      .expect(200);
    expect(secondPage.body.events[0].id).not.toBe(firstPage.body.events[0].id);
    expect(secondPage.body.total).toBe(firstPage.body.total);

    const changedFilter = await request(app.getHttpServer())
      .get(
        `/api/v1/platform/audit?limit=1&action=platform.tenant_suspended&cursor=${firstPage.body.nextCursor}`,
      )
      .set(as(admin))
      .expect(400);
    expect(changedFilter.body.error.code).toBe('AUDIT_CURSOR_MISMATCH');

    const changedActor = await request(app.getHttpServer())
      .get(
        `/api/v1/platform/audit?limit=1&actorUserId=${owner.id}&cursor=${firstPage.body.nextCursor}`,
      )
      .set(as(admin))
      .expect(400);
    expect(changedActor.body.error.code).toBe('AUDIT_CURSOR_MISMATCH');

    await request(app.getHttpServer())
      .get(`/api/v1/platform/audit?limit=2&cursor=${firstPage.body.nextCursor}`)
      .set(as(admin))
      .expect(200);

    const invalidRange = await request(app.getHttpServer())
      .get(
        '/api/v1/platform/audit?from=2026-01-02T00%3A00%3A00.000Z&to=2026-01-01T00%3A00%3A00.000Z',
      )
      .set(as(admin))
      .expect(400);
    expect(invalidRange.body.error.code).toBe('AUDIT_FILTER_INVALID');

    const invalidCursor = await request(app.getHttpServer())
      .get('/api/v1/platform/audit?cursor=not-a-cursor')
      .set(as(admin))
      .expect(400);
    expect(invalidCursor.body.error.code).toBe('AUDIT_CURSOR_INVALID');

    const tamperedParts = Buffer.from(firstPage.body.nextCursor as string, 'base64url')
      .toString('utf8')
      .split('|');
    const tamperedId = tamperedParts[2] ?? '';
    tamperedParts[2] = `${tamperedId.slice(0, -1)}${tamperedId.endsWith('0') ? '1' : '0'}`;
    const tamperedCursor = Buffer.from(tamperedParts.join('|'), 'utf8').toString('base64url');

    const tamperedCursorResponse = await request(app.getHttpServer())
      .get(`/api/v1/platform/audit?cursor=${tamperedCursor}`)
      .set(as(admin))
      .expect(400);
    expect(tamperedCursorResponse.body.error.code).toBe('AUDIT_CURSOR_INVALID');

    const actions = await request(app.getHttpServer())
      .get('/api/v1/platform/audit/actions')
      .set(as(admin))
      .expect(200);
    expect(
      actions.body.actions.some(
        (row: { action: string }) => row.action === 'platform.tenant_suspended',
      ),
    ).toBe(true);

    const verification = await request(app.getHttpServer())
      .get('/api/v1/platform/audit/verification')
      .set(as(admin))
      .expect(200);
    expect(verification.body.valid).toBe(true);
    expect(verification.body.events).toBeGreaterThan(0);
  });

  it('time-boxes support access, writes an audit trail, and keeps support view read-only', async () => {
    const admin = await createUser();
    const support = await createUser();
    const auditor = await createUser();
    const owner = await createUser();
    const wiki = await createWiki(owner, 'support-tenant');
    await createPlatformStaff(admin, 'platform_admin');
    await createPlatformStaff(support, 'support');
    await createPlatformStaff(auditor, 'auditor');

    await request(app.getHttpServer())
      .post(`/api/v1/platform/wikis/${wiki.id}/support-access`)
      .set(as(admin))
      .send({
        kind: 'break_glass',
        reasonCode: 'incident',
        reasonText: 'Investigating a reported outage.',
        durationMinutes: 120,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/platform/wikis/${wiki.id}/support-access`)
      .set(as(admin))
      .send({
        kind: 'standard',
        reasonCode: 'incident',
        reasonText: 'Investigating a reported outage.',
        durationMinutes: 30,
        userId: auditor.id,
      })
      .expect(400);

    const grant = await request(app.getHttpServer())
      .post(`/api/v1/platform/wikis/${wiki.id}/support-access`)
      .set(as(support))
      .send({
        kind: 'standard',
        reasonCode: 'incident',
        reasonText: 'Investigating a reported outage.',
        durationMinutes: 30,
      })
      .expect(201);
    expect(grant.body.active).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/v1/platform/wikis/${wiki.id}/support-access`)
      .set(as(support))
      .send({
        kind: 'standard',
        reasonCode: 'incident',
        reasonText: 'Investigating a reported outage.',
        durationMinutes: 30,
      })
      .expect(409);

    const view = await request(app.getHttpServer())
      .get(`/api/v1/platform/wikis/${wiki.id}/support-view`)
      .set(as(support))
      .expect(200);
    expect(view.body.tenant.slug).toBe('support-tenant');
    expect(
      view.body.members.some((member: { email: string }) => member.email === owner.email),
    ).toBe(true);
    expect(
      view.body.recentAudit.some(
        (event: { action: string }) => event.action === 'support_access.granted',
      ),
    ).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/v1/platform/support-access/${grant.body.id}/revoke`)
      .set(as(support))
      .send({ reasonText: 'Issue resolved.' })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/v1/platform/wikis/${wiki.id}/support-view`)
      .set(as(support))
      .expect(403);

    const expiring = await request(app.getHttpServer())
      .post(`/api/v1/platform/wikis/${wiki.id}/support-access`)
      .set(as(support))
      .send({
        kind: 'standard',
        reasonCode: 'incident',
        reasonText: 'Verifying that expired grants stop working.',
        durationMinutes: 30,
      })
      .expect(201);
    await database.query(
      `update support_access_grants
          set created_at = now() - interval '2 hours',
              expires_at = now() - interval '1 hour'
        where id = $1`,
      [expiring.body.id],
    );
    await request(app.getHttpServer())
      .get(`/api/v1/platform/wikis/${wiki.id}/support-view`)
      .set(as(support))
      .expect(403);

    const secondAdmin = await createUser();
    await createPlatformStaff(secondAdmin, 'platform_admin');
    await request(app.getHttpServer())
      .post(`/api/v1/platform/wikis/${wiki.id}/support-access`)
      .set(as(admin))
      .send({
        kind: 'break_glass',
        reasonCode: 'security',
        reasonText: 'Containing an active security incident.',
        durationMinutes: 30,
      })
      .expect(201);

    const notification = await database.query<{ type: string }>(
      `select type from notifications where recipient_user_id = $1`,
      [secondAdmin.id],
    );
    expect(notification.rows[0]?.type).toBe('platform.break_glass');
  });

  it('evaluates feature flags and uses the talk-page kill switch', async () => {
    const admin = await createUser();
    const owner = await createUser();
    const wiki = await createWiki(owner, 'flag-tenant');
    await createPlatformStaff(admin, 'platform_admin');

    const created = await request(app.getHttpServer())
      .post('/api/v1/platform/feature-flags')
      .set(as(admin))
      .send({
        key: 'test.banner',
        name: 'Test banner',
        description: 'A test flag.',
        enabled: true,
        rolloutPercentage: 100,
        isPublic: true,
      })
      .expect(201);
    expect(created.body.enabled).toBe(true);

    const publicFlags = await request(app.getHttpServer())
      .get('/api/v1/public/features')
      .expect(200);
    expect(publicFlags.body.features['test.banner']).toBe(true);

    await request(app.getHttpServer())
      .put(`/api/v1/platform/feature-flags/test.banner/overrides/${wiki.id}`)
      .set(as(admin))
      .send({ enabled: false })
      .expect(200);
    const overridden = await request(app.getHttpServer())
      .get('/api/v1/public/features?wiki=flag-tenant')
      .expect(200);
    expect(overridden.body.features['test.banner']).toBe(false);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions`)
      .set(as(owner))
      .send({ title: 'A live thread', body: 'Before the kill switch.' })
      .expect(201);

    await request(app.getHttpServer())
      .patch('/api/v1/platform/feature-flags/community.talk_pages')
      .set(as(admin))
      .send({ enabled: false })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/public/wikis/flag-tenant/discussions')
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions`)
      .set(as(owner))
      .send({ title: 'A blocked thread', body: 'After the kill switch.' })
      .expect(409);

    await request(app.getHttpServer())
      .put(`/api/v1/platform/feature-flags/community.talk_pages/overrides/${wiki.id}`)
      .set(as(admin))
      .send({ enabled: true })
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/public/wikis/flag-tenant/discussions')
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/platform/feature-flags/community.talk_pages/overrides/${wiki.id}`)
      .set(as(admin))
      .expect(204);
  });

  it('records access reviews, reports findings, and detects audit tampering', async () => {
    const admin = await createUser();
    const auditor = await createUser();
    const owner = await createUser();
    const wiki = await createWiki(owner, 'review-tenant');
    await createPlatformStaff(admin, 'platform_admin');
    await createPlatformStaff(auditor, 'auditor');

    await database.query(
      `delete from wiki_role_assignments where wiki_id = $1 and role = 'owner'`,
      [wiki.id],
    );

    const review = await request(app.getHttpServer())
      .get('/api/v1/platform/access-review')
      .set(as(admin))
      .expect(200);
    expect(
      review.body.findings.some(
        (finding: { code: string }) => finding.code === 'owner_role_missing',
      ),
    ).toBe(true);
    expect(review.body.auditVerification.valid).toBe(true);

    const recorded = await request(app.getHttpServer())
      .post('/api/v1/platform/access-review')
      .set(as(admin))
      .send({ notes: 'Quarterly privileged access review.' })
      .expect(201);
    expect(recorded.body.reviewerName).toBe(admin.name);
    expect(recorded.body.findings.length).toBeGreaterThan(0);

    const afterRecord = await request(app.getHttpServer())
      .get('/api/v1/platform/access-review')
      .set(as(admin))
      .expect(200);
    expect(afterRecord.body.recentReviews[0].id).toBe(recorded.body.id);

    const audit = await request(app.getHttpServer())
      .get('/api/v1/platform/audit?limit=1')
      .set(as(admin))
      .expect(200);
    const eventId = audit.body.events[0].id as string;
    await ownerQuery(`alter table audit_events disable trigger audit_events_append_only`);
    try {
      await ownerQuery(`update audit_events set action = 'tampered.action' where id = $1`, [
        eventId,
      ]);
    } finally {
      await ownerQuery(`alter table audit_events enable trigger audit_events_append_only`);
    }

    const tampered = await request(app.getHttpServer())
      .get('/api/v1/platform/audit/verification')
      .set(as(admin))
      .expect(200);
    expect(tampered.body.valid).toBe(false);
    expect(tampered.body.brokenAtSequence).toBeGreaterThan(0);

    await database.query(`delete from platform_staff where user_id = $1`, [admin.id]);
    const noAdmin = await request(app.getHttpServer())
      .get('/api/v1/platform/access-review')
      .set(as(auditor))
      .expect(200);
    expect(
      noAdmin.body.findings.some(
        (finding: { code: string }) => finding.code === 'no_platform_admin',
      ),
    ).toBe(true);
  });
});
