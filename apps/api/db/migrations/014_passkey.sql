-- Better Auth passkey plugin storage.
create table if not exists "passkey" (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "name" text,
  "publicKey" text not null,
  "userId" uuid not null references "user" ("id") on delete cascade,
  "credentialID" text not null,
  "counter" integer not null default 0,
  "deviceType" text not null,
  "backedUp" boolean not null default false,
  "transports" text,
  "createdAt" timestamptz default now(),
  "aaguid" text
);

create index if not exists "passkey_userId_idx" on "passkey" ("userId");
create index if not exists "passkey_credentialID_idx" on "passkey" ("credentialID");
