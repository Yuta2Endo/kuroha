import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  UnauthorizedException,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { SessionGuard } from '../src/auth/session.guard';
import type { DatabaseService } from '../src/database/database.service';
import { trustedTestDatabase } from './test-database';
import { loadApiEnv } from '../src/env';

type TestUser = { id: string; email: string; name: string };

describe('Media and search (e2e)', () => {
  let app: INestApplication;
  let database: DatabaseService;
  const storageDir = join(tmpdir(), `kuroha-media-${randomUUID()}`);

  beforeAll(async () => {
    process.env.MEDIA_STORAGE_DIR = storageDir;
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
      `truncate table search_documents, media_assets, page_tags, page_categories,
       wiki_tags, wiki_categories, page_revisions, pages, wiki_themes, audit_events,
       wiki_role_assignments, wiki_memberships, wiki_domains, wikis, "user"
       restart identity cascade`,
    );
    await database.query(
      `update audit_chain_state set last_sequence = 0, last_hash = repeat('0', 64) where id = true`,
    );
  });

  afterAll(async () => {
    await app.close();
    await rm(storageDir, { recursive: true, force: true });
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

  async function createWiki(
    user: TestUser,
    slug: string,
    visibility: 'public' | 'unlisted' | 'private' = 'public',
  ) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(user))
      .send({ slug, name: slug })
      .expect(201);
    const wiki = response.body as { id: string; slug: string };
    if (visibility !== 'private') {
      await request(app.getHttpServer())
        .patch(`/api/v1/wikis/${wiki.id}`)
        .set(as(user))
        .send({ visibility })
        .expect(200);
    }
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/activate`)
      .set(as(user))
      .expect(201);
    return wiki;
  }

  async function createPublishedPage(
    user: TestUser,
    wikiId: string,
    slug: string,
    title: string,
    content: string,
  ) {
    const page = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/pages`)
      .set(as(user))
      .send({ title, slug, summary: `${title} summary`, content })
      .expect(201);
    const pageId = (page.body as { id: string }).id;
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/pages/${pageId}/publish`)
      .set(as(user))
      .expect(201);
    return pageId;
  }

  async function createPng(): Promise<Buffer> {
    return sharp({
      create: {
        width: 1200,
        height: 800,
        channels: 4,
        background: { r: 40, g: 90, b: 140, alpha: 1 },
      },
    })
      .png()
      .toBuffer();
  }

  async function uploadImage(user: TestUser, wikiId: string, buffer: Buffer) {
    const intent = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/media/intents`)
      .set(as(user))
      .send({ filename: 'sample.png', contentType: 'image/png', byteSize: buffer.length })
      .expect(201);
    const uploadPath = (intent.body as { uploadPath: string }).uploadPath;
    const uploaded = await request(app.getHttpServer())
      .put(`/api/v1${uploadPath}`)
      .set('Content-Type', 'application/octet-stream')
      .send(buffer)
      .expect(200);
    return uploaded.body as {
      id: string;
      url: string;
      thumbnailUrl: string;
      width: number;
      height: number;
    };
  }

  it('indexes published pages, hides drafts and private tenants, and reindexes on demand', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'searchable-wiki');
    await createPublishedPage(
      owner,
      wiki.id,
      'lantern-guide',
      'Indexable Lantern',
      'A practical guide to lantern maintenance and safe fuel storage.',
    );
    const privateWiki = await createWiki(owner, 'private-search-wiki', 'private');
    await createPublishedPage(
      owner,
      privateWiki.id,
      'secret-page',
      'Secret Lantern',
      'Hidden lantern material that must never appear publicly.',
    );

    const global = await request(app.getHttpServer())
      .get('/api/v1/public/search?q=lantern')
      .expect(200);
    expect(global.body.total).toBe(1);
    expect(global.body.articles[0].wikiSlug).toBe('searchable-wiki');
    expect(global.body.articles[0].canonicalPath).toBe('/w/searchable-wiki/wiki/lantern-guide');

    const privateResult = await request(app.getHttpServer())
      .get('/api/v1/public/search?q=hidden')
      .expect(200);
    expect(privateResult.body.total).toBe(0);

    const scoped = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/searchable-wiki/search?q=lantern')
      .expect(200);
    expect(scoped.body.total).toBe(1);

    await request(app.getHttpServer())
      .get('/api/v1/public/wikis/private-search-wiki/search?q=lantern')
      .expect(404);

    await database.query(`delete from search_documents where wiki_id = $1`, [wiki.id]);
    const reindex = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/search/reindex`)
      .set(as(owner))
      .expect(201);
    expect(reindex.body.indexed).toBe(1);
    const afterReindex = await request(app.getHttpServer())
      .get('/api/v1/public/search?q=lantern')
      .expect(200);
    expect(afterReindex.body.total).toBe(1);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/suspend`)
      .set(as(owner))
      .expect(201);
    const suspended = await request(app.getHttpServer())
      .get('/api/v1/public/search?q=lantern')
      .expect(200);
    expect(suspended.body.total).toBe(0);
  });

  it('does not index draft pages', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'draft-search-wiki');
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages`)
      .set(as(owner))
      .send({
        title: 'Unpublished Lantern',
        slug: 'unpublished-lantern',
        content: 'Unpublished lantern notes.',
      })
      .expect(201);

    const result = await request(app.getHttpServer())
      .get('/api/v1/public/search?q=unpublished')
      .expect(200);
    expect(result.body.total).toBe(0);
  });

  it('normalizes uploads, serves public media, and denies private or cross-tenant access', async () => {
    const owner = await createUser();
    const other = await createUser();
    const wiki = await createWiki(owner, 'media-wiki');
    const png = await createPng();
    const asset = await uploadImage(owner, wiki.id, png);

    expect(asset.width).toBe(1200);
    expect(asset.height).toBe(800);
    expect(asset.url).toMatch(/^\/api\/media\/media-wiki\//);

    const publicFile = await request(app.getHttpServer())
      .get(`/api/v1/public/wikis/media-wiki/media/${asset.id}`)
      .expect(200);
    expect(publicFile.headers['content-type']).toContain('image/webp');
    expect(publicFile.headers['x-content-type-options']).toBe('nosniff');
    expect(publicFile.headers['x-robots-tag']).toBe('noindex');

    await request(app.getHttpServer())
      .get(`/api/v1/public/wikis/media-wiki/media/${asset.id}?size=thumb`)
      .expect(200);

    const list = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/media`)
      .set(as(owner))
      .expect(200);
    expect(list.body).toHaveLength(1);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/media`)
      .set(as(other))
      .expect(404);

    const privateWiki = await createWiki(owner, 'private-media-wiki', 'private');
    const privateAsset = await uploadImage(owner, privateWiki.id, png);
    await request(app.getHttpServer())
      .get(`/api/v1/public/wikis/private-media-wiki/media/${privateAsset.id}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/wikis/${wiki.id}/media/${asset.id}`)
      .set(as(owner))
      .expect(204);
    await request(app.getHttpServer())
      .get(`/api/v1/public/wikis/media-wiki/media/${asset.id}`)
      .expect(404);
  });

  it('rejects non-images, replayed upload tokens, and malware signatures', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'upload-safety-wiki');

    const badIntent = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/media/intents`)
      .set(as(owner))
      .send({ filename: 'note.png', contentType: 'image/png', byteSize: 100 })
      .expect(201);
    const badPath = (badIntent.body as { uploadPath: string }).uploadPath;
    await request(app.getHttpServer())
      .put(`/api/v1${badPath}`)
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from('this is not an image'))
      .expect(400);

    await request(app.getHttpServer())
      .put(`/api/v1${badPath}`)
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from('replay'))
      .expect(404);

    const png = await createPng();
    const virusIntent = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/media/intents`)
      .set(as(owner))
      .send({ filename: 'virus.png', contentType: 'image/png', byteSize: png.length + 60 })
      .expect(201);
    const virusPath = (virusIntent.body as { uploadPath: string }).uploadPath;
    const infected = Buffer.concat([png, Buffer.from('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')]);
    await request(app.getHttpServer())
      .put(`/api/v1${virusPath}`)
      .set('Content-Type', 'application/octet-stream')
      .send(infected)
      .expect(400);
  });
});
