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
import { DOMAIN_DNS_RESOLVER, type DomainDnsResolver } from '../src/tenancy/wiki-domains.service';

type TestUser = { id: string; email: string; name: string };

describe('Tenancy (e2e)', () => {
  let app: INestApplication;
  let database: DatabaseService;
  let dnsRecords = new Map<string, string[][]>();

  const dnsResolver: DomainDnsResolver = {
    resolveTxt: async (name) => dnsRecords.get(name) ?? [],
  };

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
          };
          return true;
        },
      })
      .overrideProvider(DOMAIN_DNS_RESOLVER)
      .useValue(dnsResolver)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app, loadApiEnv());
    await app.init();
    database = trustedTestDatabase(app);
  });

  beforeEach(async () => {
    dnsRecords = new Map();
    await database.query(
      `truncate table wiki_themes, audit_events, wiki_role_assignments, wiki_memberships,
       wiki_domains, wikis, "user" restart identity cascade`,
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

  async function createWiki(user: TestUser, slug: string, name = slug) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(user))
      .send({ slug, name })
      .expect(201);
    return response.body as { id: string; slug: string; status: string };
  }

  it('isolates cross-tenant reads, writes, members, domains, and audit', async () => {
    const ownerA = await createUser();
    const ownerB = await createUser();
    const wikiA = await createWiki(ownerA, 'tenant-a');
    const wikiB = await createWiki(ownerB, 'tenant-b');

    await request(app.getHttpServer()).get(`/api/v1/wikis/${wikiA.id}`).set(as(ownerA)).expect(200);

    for (const path of [
      `/api/v1/wikis/${wikiB.id}`,
      `/api/v1/wikis/${wikiB.id}/members`,
      `/api/v1/wikis/${wikiB.id}/domains`,
      `/api/v1/wikis/${wikiB.id}/audit`,
      `/api/v1/wikis/${wikiB.id}/theme`,
    ]) {
      await request(app.getHttpServer()).get(path).set(as(ownerA)).expect(404);
    }

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wikiB.id}`)
      .set(as(ownerA))
      .send({ name: 'Stolen' })
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiB.id}/members`)
      .set(as(ownerA))
      .send({ email: ownerA.email, role: 'admin' })
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiB.id}/domains`)
      .set(as(ownerA))
      .send({ hostname: 'stolen.example.com' })
      .expect(404);

    const list = await request(app.getHttpServer())
      .get('/api/v1/wikis')
      .set(as(ownerA))
      .expect(200);
    expect(list.body.map((wiki: { id: string }) => wiki.id)).toEqual([wikiA.id]);
  });

  it('enforces role permissions within one tenant', async () => {
    const owner = await createUser();
    const editor = await createUser();
    const wiki = await createWiki(owner, 'role-test');

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/members`)
      .set(as(owner))
      .send({ email: editor.email, role: 'editor' })
      .expect(201);

    await request(app.getHttpServer()).get(`/api/v1/wikis/${wiki.id}`).set(as(editor)).expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(editor))
      .send({ description: 'Editor note' })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/members`)
      .set(as(editor))
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/domains`)
      .set(as(editor))
      .send({ hostname: 'editor.example.com' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/activate`)
      .set(as(editor))
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/wikis/${wiki.id}/members/${owner.id}`)
      .set(as(owner))
      .expect(409);
  });

  it('fails closed on draft, suspended, unknown, and portal hosts', async () => {
    const owner = await createUser();
    await createWiki(owner, 'alpha');

    await request(app.getHttpServer())
      .get('/api/v1/tenant/context')
      .set('Host', 'alpha.kuroha.org')
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/v1/wikis/' + (await wikiIdBySlug('alpha')) + '/activate')
      .set(as(owner))
      .expect(201);

    const active = await request(app.getHttpServer())
      .get('/api/v1/tenant/context')
      .set('Host', 'alpha.kuroha.org')
      .expect(200);
    expect(active.body.kind).toBe('wiki');
    expect(active.body.wiki.slug).toBe('alpha');

    const portal = await request(app.getHttpServer())
      .get('/api/v1/tenant/context')
      .set('Host', 'kuroha.org')
      .expect(200);
    expect(portal.body.kind).toBe('portal');

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${active.body.wiki.id}/suspend`)
      .set(as(owner))
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/tenant/context')
      .set('Host', 'alpha.kuroha.org')
      .expect(404);

    await request(app.getHttpServer())
      .get('/api/v1/tenant/context')
      .set('Host', 'missing.kuroha.org')
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(owner))
      .send({ slug: 'www', name: 'Reserved' })
      .expect(400);
  });

  it('verifies a custom domain challenge and only resolves it after TLS activation', async () => {
    const owner = await createUser();
    const other = await createUser();
    const wiki = await createWiki(owner, 'domain-test');
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/activate`)
      .set(as(owner))
      .expect(201);

    const created = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/domains`)
      .set(as(owner))
      .send({ hostname: 'Wiki.Example.com' })
      .expect(201);

    expect(created.body.domain.hostname).toBe('wiki.example.com');
    expect(created.body.domain.verificationStatus).toBe('pending');
    expect(created.body.challenge.recordName).toBe('_kuroha-challenge.wiki.example.com');
    const token = created.body.challenge.value as string;

    await request(app.getHttpServer())
      .get('/api/v1/tenant/context')
      .set('Host', 'wiki.example.com')
      .expect(404);

    dnsRecords.set('_kuroha-challenge.wiki.example.com', [[token]]);
    const verified = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/domains/${created.body.domain.id}/verify`)
      .set(as(owner))
      .expect(200);
    expect(verified.body.verificationStatus).toBe('verified');
    expect(verified.body.tlsStatus).toBe('pending');

    await request(app.getHttpServer())
      .get('/api/v1/tenant/context')
      .set('Host', 'wiki.example.com')
      .expect(404);

    await database.query(`update wiki_domains set tls_status = 'active' where id = $1`, [
      created.body.domain.id,
    ]);

    const context = await request(app.getHttpServer())
      .get('/api/v1/tenant/context')
      .set('Host', 'wiki.example.com')
      .expect(200);
    expect(context.body.wiki.id).toBe(wiki.id);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/domains`)
      .set(as(other))
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/domains`)
      .set(as(owner))
      .send({ hostname: 'wiki.example.com' })
      .expect(409);
  });

  it('stores a constrained theme and exposes it only for active visible Wikis', async () => {
    const owner = await createUser();
    const other = await createUser();
    const wiki = await createWiki(owner, 'theme-test');

    const defaults = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/theme`)
      .set(as(owner))
      .expect(200);
    expect(defaults.body.theme).toEqual({
      accent: 'crimson',
      colorMode: 'dark',
      typography: 'editorial',
      layout: 'standard',
    });

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}/theme`)
      .set(as(owner))
      .send({ accent: 'teal', colorMode: 'light', typography: 'compact', layout: 'wide' })
      .expect(200);
    expect(updated.body.theme.accent).toBe('teal');

    await request(app.getHttpServer()).get('/api/v1/public/wikis/theme-test').expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/activate`)
      .set(as(owner))
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(owner))
      .send({ visibility: 'public' })
      .expect(200);

    const publicWiki = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/theme-test')
      .expect(200);
    expect(publicWiki.body.name).toBe('theme-test');
    expect(publicWiki.body.theme.accent).toBe('teal');

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}/theme`)
      .set(as(other))
      .send({ accent: 'amber' })
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}/theme`)
      .set(as(owner))
      .send({ accent: 'not-a-color' })
      .expect(400);

    const privateWiki = await createWiki(other, 'private-theme');
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${privateWiki.id}/activate`)
      .set(as(other))
      .expect(201);
    await request(app.getHttpServer()).get('/api/v1/public/wikis/private-theme').expect(404);
  });

  it('keeps audit events append-only and tenant-scoped', async () => {
    const owner = await createUser();
    const other = await createUser();
    const wiki = await createWiki(owner, 'audit-test');

    const audit = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/audit`)
      .set(as(owner))
      .expect(200);
    expect(audit.body.some((event: { action: string }) => event.action === 'wiki.created')).toBe(
      true,
    );

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/audit`)
      .set(as(other))
      .expect(404);

    await expect(
      ownerQuery(`update audit_events set action = 'tampered' where wiki_id = $1`, [wiki.id]),
    ).rejects.toThrow(/append-only/);
  });

  async function wikiIdBySlug(slug: string): Promise<string> {
    const result = await database.query<{ id: string }>(`select id from wikis where slug = $1`, [
      slug,
    ]);
    const row = result.rows[0];
    if (!row) {
      throw new Error(`Wiki ${slug} was not created.`);
    }
    return row.id;
  }
});
