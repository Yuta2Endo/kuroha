import { createHash, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

import { Inject, Injectable } from '@nestjs/common';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';

@Injectable()
export class MediaStorageService {
  private readonly root: string;

  constructor(@Inject(API_ENV) env: ApiEnv) {
    this.root = resolve(env.MEDIA_STORAGE_DIR);
  }

  async write(key: string, data: Buffer): Promise<void> {
    const target = this.resolveKey(key);
    await mkdir(dirname(target), { recursive: true });
    const temporary = `${target}.${randomBytes(6).toString('hex')}.tmp`;
    await writeFile(temporary, data, { mode: 0o600 });
    await rename(temporary, target);
  }

  createReadStream(key: string) {
    return createReadStream(this.resolveKey(key));
  }

  async remove(key: string | null): Promise<void> {
    if (!key) {
      return;
    }
    await rm(this.resolveKey(key), { force: true });
  }

  checksum(data: Buffer): string {
    return createHash('sha256').update(data).digest('hex');
  }

  private resolveKey(key: string): string {
    const target = resolve(this.root, key);
    if (!target.startsWith(`${this.root}${sep}`) && target !== this.root) {
      throw new Error('Invalid media storage key.');
    }
    return target;
  }
}
