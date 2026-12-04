import { createHash, randomBytes } from 'node:crypto';

import { hash, hashSync, verify, type Algorithm } from '@node-rs/argon2';
import type { Request } from 'express';

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;

const ARGON_OPTIONS = {
  // 2 is Algorithm.Argon2id; the enum is ambient and incompatible with isolatedModules.
  algorithm: 2 as Algorithm,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

export const DUMMY_PASSWORD_HASH = hashSync('kuroha-dummy-password-value', ARGON_OPTIONS);

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON_OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function createOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function hashValue(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function requestMetadata(request: Request): { ipHash: string; userAgent: string | null } {
  return {
    ipHash: hashValue(request.ip || 'unknown'),
    userAgent: request.header('user-agent')?.slice(0, 512) ?? null,
  };
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}
