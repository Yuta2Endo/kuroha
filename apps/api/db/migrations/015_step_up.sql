-- Short-lived re-authentication grants for sensitive actions.
-- A grant is bound to one session and expires quickly; it is not a login and
-- does not replace the session itself.

create table if not exists step_up_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references "user" (id) on delete cascade,
  session_id text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create unique index if not exists step_up_grants_session_idx
  on step_up_grants (session_id);

create index if not exists step_up_grants_expires_idx
  on step_up_grants (expires_at);
