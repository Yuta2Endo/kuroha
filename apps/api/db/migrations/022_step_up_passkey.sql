-- One in-flight passkey step-up challenge per session.
create table if not exists step_up_passkey_challenges (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references "user" ("id") on delete cascade,
  session_id text not null,
  challenge text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create unique index if not exists step_up_passkey_challenges_session_idx
  on step_up_passkey_challenges (session_id);
create index if not exists step_up_passkey_challenges_expiry_idx
  on step_up_passkey_challenges (expires_at);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'kuroha_app') then
    grant select, insert, update, delete on step_up_passkey_challenges to kuroha_app;
  end if;
end
$$;
