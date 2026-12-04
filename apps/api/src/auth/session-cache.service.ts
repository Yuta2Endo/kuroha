import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import type { AuthContext } from './auth.types';

export type SessionCacheEntry = {
  auth: AuthContext;
  validatedAt: number;
  sessionExpiresAt: number;
};

/**
 * Bounded, per-process session cache.
 *
 * Keys are SHA-256 hashes of the raw session cookie, so the cache never stores
 * a credential that could be replayed. Entries are kept only for the shorter of
 * the configured TTL plus stale grace and the session's own expiry.
 */
@Injectable()
export class SessionCacheService {
  private readonly entries = new Map<string, SessionCacheEntry>();
  private readonly ttlMs: number;
  private readonly staleGraceMs: number;
  private readonly maxEntries: number;

  constructor(@Inject(API_ENV) env: ApiEnv) {
    this.ttlMs = env.AUTH_SESSION_CACHE_TTL_SECONDS * 1000;
    this.staleGraceMs = env.AUTH_SESSION_STALE_GRACE_SECONDS * 1000;
    this.maxEntries = env.AUTH_SESSION_CACHE_MAX_ENTRIES;
  }

  keyFor(cookie: string): string {
    return createHash('sha256').update(cookie).digest('hex');
  }

  isFresh(entry: SessionCacheEntry, now = Date.now()): boolean {
    return now - entry.validatedAt < this.ttlMs;
  }

  isWithinGrace(entry: SessionCacheEntry, now = Date.now()): boolean {
    return now - entry.validatedAt < this.ttlMs + this.staleGraceMs;
  }

  get(key: string, now = Date.now()): SessionCacheEntry | undefined {
    const entry = this.entries.get(key);
    if (!entry) {
      return undefined;
    }
    if (entry.sessionExpiresAt <= now || !this.isWithinGrace(entry, now)) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  set(key: string, auth: AuthContext, sessionExpiresAt: number, now = Date.now()): void {
    if (this.entries.size >= this.maxEntries) {
      this.prune(now);
      while (this.entries.size >= this.maxEntries) {
        const oldest = this.entries.keys().next().value;
        if (oldest === undefined) {
          break;
        }
        this.entries.delete(oldest);
      }
    }
    this.entries.set(key, { auth, validatedAt: now, sessionExpiresAt });
  }

  remove(key: string): void {
    this.entries.delete(key);
  }

  get size(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }

  private prune(now: number): void {
    for (const [key, entry] of this.entries) {
      if (entry.sessionExpiresAt <= now || !this.isWithinGrace(entry, now)) {
        this.entries.delete(key);
      }
    }
  }
}
