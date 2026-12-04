'use client';

import { passkeyClient } from '@better-auth/passkey/client';
import { inferAdditionalFields, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL,
  plugins: [
    passkeyClient(),
    twoFactorClient(),
    inferAdditionalFields({
      user: {
        locale: { type: 'string', required: false, defaultValue: 'en', input: true },
        theme: { type: 'string', required: false, defaultValue: 'dark', input: true },
        reduceMotion: { type: 'boolean', required: false, defaultValue: false, input: true },
      },
    }),
  ],
});
