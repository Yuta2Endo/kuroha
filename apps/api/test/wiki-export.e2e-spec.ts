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
import { loadApiEnv } from '../src/env';
import { trustedTestDatabase } from './test-database';

type TestUser = { id: string; email: string; name: string };

describe('Wiki export (e2e)', () => {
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
      `truncate table page_tags, page_categories, wiki_tags, wiki_categories,
       page_revisions, pages, wiki_themes, audit_events, wiki_role_assignments,
       wiki_memberships, wiki_domains, wikis, "user" restart identity cascade`,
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

  async function createWiki(user: TestUser, slug: string) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(user))
      .send({ slug, name: slug })
      .expect(201);
    const wiki = response.body as { id: string; slug: string };

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/activate`)
      .set(as(user))
      .expect(201);

    return wiki;
  }

  async function createPage(user: TestUser, wikiId: string, slug: string, content: string) {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/pages`)
      .set(as(user))
      .send({
        title: `Page ${slug}`,
        slug,
        summary: `Summary for ${slug}.`,
        content,
        categorySlugs: ['reference'],
        tags: ['open-source', 'Notes'],
      })
      .expect(201);

    return response.body as { id: string; slug: string };
  }

  async function publishPage(user: TestUser, wikiId: string, pageId: string) {
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/pages/${pageId}/submit`)
      .set(as(user))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/pages/${pageId}/publish`)
      .set(as(user))
      .expect(201);
  }

  async function addMember(owner: TestUser, wikiId: string, email: string, role: string) {
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/members`)
      .set(as(owner))
      .send({ email, role })
      .expect(201);
  }

  it('exports every non-deleted page as a versioned archive and audits it', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'export-owner');

    await createPage(owner, wiki.id, 'draft-page', '# Draft\n\nDraft body.');
    const published = await createPage(
      owner,
      wiki.id,
      'published-page',
      '# Published\n\nPublished body.',
    );
    await publishPage(owner, wiki.id, published.id);

    const response = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/export`)
      .set(as(owner))
      .expect(200);

    expect(response.headers['content-type']).toContain('application/json');
    expect(response.headers['content-disposition']).toMatch(
      /^attachment; filename="export-owner-export-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(response.headers['cache-control']).toContain('no-store');

    const archive = response.body as {
      format: string;
      formatVersion: number;
      pageCount: number;
      wiki: { slug: string; id?: string };
      categories: Array<{ slug: string; name: string }>;
      tags: Array<{ slug: string; name: string }>;
      pages: Array<{
        id?: string;
        slug: string;
        status: string;
        categories: string[];
        tags: string[];
        currentRevision: { contentSource: string; contentHtml: string; authorName: string };
        publishedRevision: { contentSource: string } | null;
      }>;
    };

    expect(archive.format).toBe('kuroha.wiki-archive');
    expect(archive.formatVersion).toBe(1);
    expect(archive.pageCount).toBe(2);
    expect(archive.wiki.slug).toBe('export-owner');
    expect(archive.wiki.id).toBeUndefined();
    expect(archive.categories.map((category) => category.slug)).toEqual(['reference']);
    expect(archive.tags.map((tag) => tag.slug)).toEqual(['notes', 'open-source']);

    const draft = archive.pages.find((page) => page.slug === 'draft-page');
    expect(draft).toMatchObject({
      status: 'draft',
      categories: ['reference'],
      tags: ['notes', 'open-source'],
      publishedRevision: null,
    });
    expect(draft?.id).toBeUndefined();
    expect(draft?.currentRevision.contentSource).toContain('Draft body');
    expect(draft?.currentRevision.contentHtml).toContain('Draft body');
    expect(draft?.currentRevision.authorName).toBe(owner.name);

    const publishedPage = archive.pages.find((page) => page.slug === 'published-page');
    expect(publishedPage?.status).toBe('published');
    expect(publishedPage?.publishedRevision?.contentSource).toContain('Published body');

    const audit = await database.query<{ metadata_redacted: unknown }>(
      `select metadata_redacted
         from audit_events
        where wiki_id = $1 and action = 'wiki.exported'
        order by created_at desc
        limit 1`,
      [wiki.id],
    );
    expect(audit.rows[0]?.metadata_redacted).toEqual({
      formatVersion: 1,
      pageCount: 2,
      includesDrafts: true,
    });
  });

  it('rejects an archive above the byte limit without recording a successful export', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'export-too-large');

    await database.query(
      `insert into pages (wiki_id, slug, title, created_by, updated_by)
       select $1, 'large-' || n, 'Large ' || n, $2, $2
         from generate_series(1, 53) as n`,
      [wiki.id, owner.id],
    );
    await database.query(
      `insert into page_revisions
         (wiki_id, page_id, revision_number, content_source, rendered_content,
          content_hash, renderer_version, summary, author_id)
       select p.wiki_id, p.id, 1, repeat('x', 200000), '<p>large</p>',
              repeat('a', 64), 'test', '', $2
         from pages p
        where p.wiki_id = $1`,
      [wiki.id, owner.id],
    );
    await database.query(
      `update pages p
          set current_revision_id = r.id,
              revision_seq = 1
         from page_revisions r
        where r.page_id = p.id and p.wiki_id = $1`,
      [wiki.id],
    );

    const response = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/export`)
      .set(as(owner))
      .expect(413);
    expect(response.body.error.code).toBe('WIKI_EXPORT_TOO_LARGE');

    const audit = await database.query<{ count: string }>(
      `select count(*)::text as count
         from audit_events
        where wiki_id = $1 and action = 'wiki.exported'`,
      [wiki.id],
    );
    expect(Number(audit.rows[0]?.count ?? 0)).toBe(0);
  });

  it('allows admins and denies editors and members', async () => {
    const owner = await createUser();
    const admin = await createUser();
    const editor = await createUser();
    const member = await createUser();
    const wiki = await createWiki(owner, 'export-roles');

    await addMember(owner, wiki.id, admin.email, 'admin');
    await addMember(owner, wiki.id, editor.email, 'editor');
    await addMember(owner, wiki.id, member.email, 'member');

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/export`)
      .set(as(admin))
      .expect(200);

    for (const user of [editor, member]) {
      const denied = await request(app.getHttpServer())
        .get(`/api/v1/wikis/${wiki.id}/export`)
        .set(as(user))
        .expect(403);
      expect(denied.body.error.code).toBe('WIKI_PERMISSION_DENIED');
    }
  });

  it('returns not found for another tenant and excludes deleted pages', async () => {
    const ownerA = await createUser();
    const ownerB = await createUser();
    const wikiA = await createWiki(ownerA, 'export-a');
    const wikiB = await createWiki(ownerB, 'export-b');

    await createPage(ownerA, wikiA.id, 'visible-page', 'Visible body.');
    const deleted = await createPage(ownerA, wikiA.id, 'deleted-page', 'Deleted body.');
    await database.query(`update pages set deleted_at = now() where id = $1`, [deleted.id]);

    const missing = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wikiA.id}/export`)
      .set(as(ownerB))
      .expect(404);
    expect(missing.body.error.code).toBe('WIKI_NOT_FOUND');

    const archive = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wikiA.id}/export`)
      .set(as(ownerA))
      .expect(200);
    expect(archive.body.pageCount).toBe(1);
    expect(archive.body.pages.map((page: { slug: string }) => page.slug)).toEqual(['visible-page']);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wikiB.id}/export`)
      .set(as(ownerA))
      .expect(404);
  });
});
