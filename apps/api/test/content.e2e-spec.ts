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
import { trustedTestDatabase } from './test-database';
import { loadApiEnv } from '../src/env';

type TestUser = { id: string; email: string; name: string };

describe('Content engine (e2e)', () => {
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
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(user))
      .send({ visibility: 'public' })
      .expect(200);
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
        title: 'A sample article',
        slug,
        summary: 'A short sample summary.',
        content,
        categorySlugs: ['reference'],
        tags: ['open-source', 'Notes'],
      })
      .expect(201);
    return response.body as {
      id: string;
      status: string;
      revisionNumber: number;
      currentRevisionId: string;
      currentRevision: { contentHtml: string };
      categories: Array<{ slug: string }>;
      tags: Array<{ slug: string }>;
    };
  }

  it('runs draft, review, changes, publish, diff, and restore without rewriting history', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'content-lifecycle');
    const page = await createPage(owner, wiki.id, 'first-article', '# First\n\nOriginal body.');

    expect(page.status).toBe('draft');
    expect(page.revisionNumber).toBe(1);
    expect(page.currentRevision.contentHtml).toContain('<h1 id="first">First</h1>');
    expect(page.categories.map((category) => category.slug)).toEqual(['reference']);
    expect(page.tags.map((tag) => tag.slug)).toEqual(['notes', 'open-source']);

    const submitted = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages/${page.id}/submit`)
      .set(as(owner))
      .expect(201);
    expect(submitted.body.status).toBe('review_pending');

    const changes = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages/${page.id}/changes`)
      .set(as(owner))
      .send({ reason: 'Add a citation.' })
      .expect(201);
    expect(changes.body.status).toBe('changes_requested');

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}/pages/${page.id}`)
      .set(as(owner))
      .send({
        content: '# First\n\nRevised body with [a link](https://example.com).',
        editSummary: 'Add a citation',
        tags: ['notes'],
      })
      .expect(200);
    expect(updated.body.status).toBe('draft');
    expect(updated.body.revisionNumber).toBe(2);
    expect(updated.body.publishedRevisionId).toBeNull();
    expect(updated.body.currentRevision.contentHtml).toContain('https://example.com');

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages/${page.id}/submit`)
      .set(as(owner))
      .expect(201);
    const published = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages/${page.id}/publish`)
      .set(as(owner))
      .expect(201);
    expect(published.body.status).toBe('published');
    expect(published.body.publishedRevisionId).toBe(published.body.currentRevisionId);

    const publicPage = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/content-lifecycle/pages/first-article')
      .expect(200);
    expect(publicPage.body.title).toBe('A sample article');
    expect(publicPage.body.contentHtml).toContain('Revised body');
    expect(publicPage.body.authorName).toBe(owner.name);

    const revisions = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/pages/${page.id}/revisions`)
      .set(as(owner))
      .expect(200);
    expect(revisions.body).toHaveLength(2);
    const firstRevisionId = revisions.body.find(
      (revision: { revisionNumber: number }) => revision.revisionNumber === 1,
    ).id as string;

    const diff = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/pages/${page.id}/revisions/${firstRevisionId}/diff`)
      .set(as(owner))
      .expect(200);
    expect(diff.body.fromRevision).toBe(1);
    expect(diff.body.toRevision).toBe(2);
    expect(diff.body.lines.some((line: { type: string }) => line.type === 'removed')).toBe(true);
    expect(diff.body.lines.some((line: { type: string }) => line.type === 'added')).toBe(true);

    const restored = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages/${page.id}/restore/${firstRevisionId}`)
      .set(as(owner))
      .expect(201);
    expect(restored.body.status).toBe('draft');
    expect(restored.body.revisionNumber).toBe(3);
    expect(restored.body.publishedRevision.revisionNumber).toBe(2);
    expect(restored.body.currentRevision.revisionNumber).toBe(3);
    expect(restored.body.currentRevision.contentSource).toContain('Original body.');

    const stillPublic = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/content-lifecycle/pages/first-article')
      .expect(200);
    expect(stillPublic.body.revisionNumber).toBe(2);
    expect(stillPublic.body.contentHtml).toContain('Revised body');

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages/${page.id}/publish`)
      .set(as(owner))
      .expect(201);
    const republished = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/content-lifecycle/pages/first-article')
      .expect(200);
    expect(republished.body.revisionNumber).toBe(3);
    expect(republished.body.contentHtml).toContain('Original body.');
  });

  it('sanitizes executable HTML and unsafe URLs', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'content-sanitize');
    const page = await createPage(
      owner,
      wiki.id,
      'xss-check',
      [
        '# Safety',
        '<script>alert(1)</script>',
        '<img src="x" onerror="alert(1)">',
        '[bad](javascript:alert(1))',
        '![bad](javascript:alert(1))',
        '`<script>alert(1)</script>`',
      ].join('\n\n'),
    );

    const html = page.currentRevision.contentHtml;
    expect(html).not.toMatch(/<(script|img)[\s>]/);
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('<code>&lt;script&gt;');
  });

  it('hides drafts and private Wikis from anonymous readers', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'content-private');
    const page = await createPage(owner, wiki.id, 'draft-page', 'Draft body.');

    const publicList = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/content-private/pages')
      .expect(200);
    expect(publicList.body).toHaveLength(0);

    await request(app.getHttpServer())
      .get('/api/v1/public/wikis/content-private/pages/draft-page')
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(owner))
      .send({ visibility: 'private' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/public/wikis/content-private/pages')
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/pages/${page.id}`)
      .set(as(owner))
      .expect(200);
  });

  it('isolates page reads, writes, revisions, and restore across tenants', async () => {
    const ownerA = await createUser();
    const ownerB = await createUser();
    const wikiA = await createWiki(ownerA, 'content-tenant-a');
    const wikiB = await createWiki(ownerB, 'content-tenant-b');
    const pageA = await createPage(ownerA, wikiA.id, 'tenant-a-page', 'Tenant A.');
    const pageB = await createPage(ownerB, wikiB.id, 'tenant-b-page', 'Tenant B.');

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wikiB.id}/pages/${pageB.id}`)
      .set(as(ownerA))
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wikiB.id}/pages/${pageB.id}`)
      .set(as(ownerA))
      .send({ content: 'stolen' })
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wikiB.id}/pages/${pageB.id}/revisions`)
      .set(as(ownerA))
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiB.id}/pages/${pageB.id}/restore/${pageB.currentRevisionId}`)
      .set(as(ownerA))
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wikiA.id}/pages/${pageA.id}`)
      .set(as(ownerA))
      .expect(200);
  });

  it('enforces editor and member page permissions', async () => {
    const owner = await createUser();
    const editor = await createUser();
    const member = await createUser();
    const wiki = await createWiki(owner, 'content-roles');

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/members`)
      .set(as(owner))
      .send({ email: editor.email, role: 'editor' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/members`)
      .set(as(owner))
      .send({ email: member.email, role: 'member' })
      .expect(201);

    const page = await createPage(editor, wiki.id, 'editor-page', 'Editor draft.');
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages/${page.id}/publish`)
      .set(as(editor))
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages`)
      .set(as(member))
      .send({ title: 'Denied', slug: 'denied', content: 'No.' })
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/pages/${page.id}`)
      .set(as(member))
      .expect(200);
  });

  it('rejects duplicate page slugs, empty publication, and revision mutation', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'content-integrity');

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages`)
      .set(as(owner))
      .send({ title: 'Empty', slug: 'empty-page', content: '' })
      .expect(201);

    const pages = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/pages`)
      .set(as(owner))
      .expect(200);
    const emptyPage = pages.body[0] as { id: string; currentRevisionId: string };

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages/${emptyPage.id}/publish`)
      .set(as(owner))
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages`)
      .set(as(owner))
      .send({ title: 'Duplicate', slug: 'empty-page', content: 'Body' })
      .expect(409);

    await expect(
      database.query(`update page_revisions set summary = 'changed' where id = $1`, [
        emptyPage.currentRevisionId,
      ]),
    ).rejects.toThrow(/immutable/i);
  });
});
