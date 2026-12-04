import type { PublicUser } from '@kuroha/contracts';

export type AuthContext = {
  user: PublicUser;
  sessionId: string;
  sessionToken: string;
  cookie?: string;
  sessionCreatedAt?: string;
};

export type AuthRequest = {
  auth?: AuthContext;
  requestId: string;
};
