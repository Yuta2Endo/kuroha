-- Stage 09: platform administration, support access, audit chain, and feature flags.

create extension if not exists pgcrypto;

create table if not exists platform_staff (
  user_id uuid primary key references "user" (id) on delete restrict,
  role text not null check (role in ('platform_admin', 'support', 'auditor')),
  status text not null default 'active' check (status in ('active', 'suspended', 'revoked')),
  granted_by_user_id uuid references "user" (id) on delete restrict,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists platform_staff_status_idx
  on platform_staff (status, role);
create index if not exists platform_staff_role_idx
  on platform_staff (role);

drop trigger if exists platform_staff_set_updated_at on platform_staff;
create trigger platform_staff_set_updated_at
before update on platform_staff
for each row execute function set_updated_at();

create table if not exists support_access_grants (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete restrict,
  granted_to_user_id uuid not null references "user" (id) on delete restrict,
  granted_by_user_id uuid not null references "user" (id) on delete restrict,
  kind text not null check (kind in ('standard', 'break_glass')),
  reason_code text not null
    check (reason_code in ('incident', 'security', 'data_request', 'migration', 'billing', 'other')),
  reason_text text not null check (char_length(reason_text) between 10 and 1000),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  revoked_by_user_id uuid references "user" (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint support_access_grants_expiry_check check (expires_at > created_at)
);

create index if not exists support_access_grants_wiki_idx
  on support_access_grants (wiki_id, expires_at desc);
create index if not exists support_access_grants_user_idx
  on support_access_grants (granted_to_user_id, created_at desc);
create unique index if not exists support_access_grants_one_active_idx
  on support_access_grants (wiki_id, granted_to_user_id)
  where revoked_at is null;

create table if not exists platform_access_reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_user_id uuid not null references "user" (id) on delete restrict,
  notes text not null check (char_length(notes) between 10 and 2000),
  findings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists platform_access_reviews_created_idx
  on platform_access_reviews (created_at desc);

create table if not exists feature_flags (
  key text primary key check (key ~ '^[a-z0-9_.-]{2,64}$'),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  enabled boolean not null default false,
  rollout_percentage smallint not null default 100
    check (rollout_percentage between 0 and 100),
  is_public boolean not null default false,
  created_by_user_id uuid references "user" (id) on delete set null,
  updated_by_user_id uuid references "user" (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists feature_flags_set_updated_at on feature_flags;
create trigger feature_flags_set_updated_at
before update on feature_flags
for each row execute function set_updated_at();

create table if not exists feature_flag_overrides (
  flag_key text not null references feature_flags (key) on delete cascade,
  wiki_id uuid not null references wikis (id) on delete cascade,
  enabled boolean not null,
  updated_by_user_id uuid references "user" (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (flag_key, wiki_id)
);

create index if not exists feature_flag_overrides_wiki_idx
  on feature_flag_overrides (wiki_id);

insert into feature_flags (key, name, description, enabled, rollout_percentage, is_public)
values (
  'community.talk_pages',
  'Community talk pages',
  'Kill switch for public talk pages and discussion write APIs.',
  true,
  100,
  true
)
on conflict (key) do nothing;

alter table notifications drop constraint if exists notifications_type_check;
alter table notifications add constraint notifications_type_check
  check (type in (
    'discussion.reply',
    'moderation.action',
    'report.created',
    'platform.break_glass',
    'platform.support_access'
  ));

-- Tamper-evident audit trail. Every audit event is chained to the previous one
-- with a SHA-256 hash over its canonical fields.
lock table audit_events in exclusive mode;

alter table audit_events add column if not exists chain_sequence bigint;
alter table audit_events add column if not exists prev_hash text;
alter table audit_events add column if not exists event_hash text;

create unique index if not exists audit_events_chain_sequence_idx
  on audit_events (chain_sequence)
  where chain_sequence is not null;

create table if not exists audit_chain_state (
  id boolean primary key default true check (id),
  last_sequence bigint not null default 0,
  last_hash text not null default repeat('0', 64),
  updated_at timestamptz not null default now()
);

insert into audit_chain_state (id)
values (true)
on conflict (id) do nothing;

create or replace function audit_event_canonical(
  p_id uuid,
  p_sequence bigint,
  p_actor uuid,
  p_wiki uuid,
  p_action text,
  p_target_type text,
  p_target_id text,
  p_reason text,
  p_metadata jsonb,
  p_created_at timestamptz
)
returns text
language sql
immutable
as $$
  select concat_ws(
    '|',
    p_id::text,
    p_sequence::text,
    coalesce(p_actor::text, ''),
    coalesce(p_wiki::text, ''),
    p_action,
    p_target_type,
    coalesce(p_target_id, ''),
    coalesce(p_reason, ''),
    p_metadata::text,
    to_char(p_created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
  );
$$;

drop trigger if exists audit_events_append_only on audit_events;

do $$
declare
  event_row record;
  next_sequence bigint := 0;
  previous_hash text := repeat('0', 64);
  next_hash text;
begin
  for event_row in
    select id, actor_user_id, wiki_id, action, target_type, target_id, reason,
           metadata_redacted, created_at
      from audit_events
     order by created_at asc, id asc
  loop
    next_sequence := next_sequence + 1;
    next_hash := encode(
      digest(
        audit_event_canonical(
          event_row.id,
          next_sequence,
          event_row.actor_user_id,
          event_row.wiki_id,
          event_row.action,
          event_row.target_type,
          event_row.target_id,
          event_row.reason,
          event_row.metadata_redacted,
          event_row.created_at
        ),
        'sha256'
      ),
      'hex'
    );

    update audit_events
       set chain_sequence = next_sequence,
           prev_hash = previous_hash,
           event_hash = next_hash
     where id = event_row.id;

    previous_hash := next_hash;
  end loop;

  update audit_chain_state
     set last_sequence = next_sequence,
         last_hash = previous_hash,
         updated_at = now()
   where id = true;
end;
$$;

create trigger audit_events_append_only
  before update or delete on audit_events
  for each row execute function prevent_audit_mutation();

create or replace function audit_events_chain()
returns trigger
language plpgsql
as $$
declare
  chain record;
  next_hash text;
begin
  select last_sequence, last_hash
    into chain
    from audit_chain_state
   where id = true
   for update;

  if not found then
    raise exception 'audit chain state is missing';
  end if;

  new.chain_sequence := chain.last_sequence + 1;
  new.prev_hash := chain.last_hash;
  new.event_hash := encode(
    digest(
      audit_event_canonical(
        new.id,
        new.chain_sequence,
        new.actor_user_id,
        new.wiki_id,
        new.action,
        new.target_type,
        new.target_id,
        new.reason,
        new.metadata_redacted,
        new.created_at
      ),
      'sha256'
    ),
    'hex'
  );

  update audit_chain_state
     set last_sequence = new.chain_sequence,
         last_hash = new.event_hash,
         updated_at = now()
   where id = true;

  return new;
end;
$$;

drop trigger if exists audit_events_chain on audit_events;
create trigger audit_events_chain
before insert on audit_events
for each row execute function audit_events_chain();

create or replace function audit_verify_chain()
returns table (
  valid boolean,
  events bigint,
  broken_at_sequence bigint,
  last_hash text
)
language plpgsql
stable
as $$
declare
  event_row record;
  expected_sequence bigint := 1;
  previous_hash text := repeat('0', 64);
  computed_hash text;
  event_count bigint := 0;
  state_row record;
begin
  for event_row in
    select *
      from audit_events
     order by chain_sequence asc, created_at asc, id asc
  loop
    event_count := event_count + 1;

    if event_row.chain_sequence is null or event_row.chain_sequence <> expected_sequence then
      return query select false, event_count, expected_sequence, previous_hash;
      return;
    end if;

    if event_row.prev_hash is distinct from previous_hash then
      return query select false, event_count, event_row.chain_sequence, previous_hash;
      return;
    end if;

    computed_hash := encode(
      digest(
        audit_event_canonical(
          event_row.id,
          event_row.chain_sequence,
          event_row.actor_user_id,
          event_row.wiki_id,
          event_row.action,
          event_row.target_type,
          event_row.target_id,
          event_row.reason,
          event_row.metadata_redacted,
          event_row.created_at
        ),
        'sha256'
      ),
      'hex'
    );

    if event_row.event_hash is distinct from computed_hash then
      return query select false, event_count, event_row.chain_sequence, previous_hash;
      return;
    end if;

    previous_hash := event_row.event_hash;
    expected_sequence := expected_sequence + 1;
  end loop;

  select s.last_sequence, s.last_hash
    into state_row
    from audit_chain_state s
   where s.id = true;

  if state_row.last_sequence is distinct from expected_sequence - 1
     or state_row.last_hash is distinct from previous_hash then
    return query select false, event_count, expected_sequence, previous_hash;
    return;
  end if;

  return query select true, event_count, null::bigint, previous_hash;
end;
$$;
