import { createHash, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';

import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Inject, Injectable } from '@nestjs/common';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';

@Injectable()
export class MediaStorageService {
  private readonly driver: 'local' | 's3';
  private readonly root: string;
  private readonly s3: S3Client | null;
  private readonly bucket: string | null;

  constructor(@Inject(API_ENV) env: ApiEnv) {
    this.driver = env.STORAGE_DRIVER;
    this.root = resolve(env.MEDIA_STORAGE_DIR);
    if (this.driver === 's3') {
      this.bucket = env.S3_BUCKET ?? null;
      this.s3 = new S3Client({
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT,
        forcePathStyle: env.S3_FORCE_PATH_STYLE,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID ?? '',
          secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? '',
        },
      });
    } else {
      this.s3 = null;
      this.bucket = null;
    }
  }

  async write(key: string, data: Buffer): Promise<void> {
    this.assertKey(key);
    if (this.driver === 's3') {
      await this.s3Client().send(
        new PutObjectCommand({
          Bucket: this.bucketName(),
          Key: key,
          Body: data,
          ContentType: this.contentTypeForKey(key),
        }),
      );
      return;
    }
    const target = this.resolveKey(key);
    await mkdir(dirname(target), { recursive: true });
    const temporary = `${target}.${randomBytes(6).toString('hex')}.tmp`;
    await writeFile(temporary, data, { mode: 0o600 });
    await rename(temporary, target);
  }

  async createReadStream(key: string): Promise<Readable> {
    this.assertKey(key);
    if (this.driver === 's3') {
      const out = await this.s3Client().send(
        new GetObjectCommand({ Bucket: this.bucketName(), Key: key }),
      );
      const body = out.Body;
      if (!body) {
        throw new Error('Empty S3 object body.');
      }
      if (body instanceof Readable) {
        return body;
      }
      // AWS SDK v3 may return a web stream in some runtimes.
      const anyBody = body as unknown as { transformToWebStream?: () => ReadableStream };
      if (typeof anyBody.transformToWebStream === 'function') {
        return Readable.fromWeb(anyBody.transformToWebStream() as unknown as import('stream/web').ReadableStream);
      }
      throw new Error('Unsupported S3 body stream type.');
    }
    return createReadStream(this.resolveKey(key));
  }

  async remove(key: string | null): Promise<void> {
    if (!key) {
      return;
    }
    this.assertKey(key);
    if (this.driver === 's3') {
      await this.s3Client().send(
        new DeleteObjectCommand({ Bucket: this.bucketName(), Key: key }),
      );
      return;
    }
    await rm(this.resolveKey(key), { force: true });
  }

  checksum(data: Buffer): string {
    return createHash('sha256').update(data).digest('hex');
  }

  private s3Client(): S3Client {
    if (!this.s3) {
      throw new Error('S3 storage is not configured.');
    }
    return this.s3;
  }

  private bucketName(): string {
    if (!this.bucket) {
      throw new Error('S3 bucket is not configured.');
    }
    return this.bucket;
  }

  private assertKey(key: string): void {
    if (!key || key.includes('..') || key.startsWith('/') || key.startsWith('\\')) {
      throw new Error('Invalid media storage key.');
    }
  }

  private resolveKey(key: string): string {
    this.assertKey(key);
    const target = resolve(this.root, key);
    if (!target.startsWith(`${this.root}${sep}`) && target !== this.root) {
      throw new Error('Invalid media storage key.');
    }
    return target;
  }

  private contentTypeForKey(key: string): string {
    if (key.endsWith('.webp')) return 'image/webp';
    if (key.endsWith('.png')) return 'image/png';
    if (key.endsWith('.jpg') || key.endsWith('.jpeg')) return 'image/jpeg';
    return 'application/octet-stream';
  }
}
