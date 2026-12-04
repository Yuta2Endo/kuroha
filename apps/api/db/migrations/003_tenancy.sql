-- Stage 04: tenant, domain, membership, role, and audit foundation.

create table wikis (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  visibility text not null default 'private',
  status text not null default 'draft',
  owner_user_id uuid not null references "user" (id) on delete restrict,
  default_locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wikis_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$'),
  constraint wikis_slug_reserved check (
    slug not in (
      'www', 'api', 'admin', 'auth', 'static', 'assets', 'mail', 'support',
      'status', 'app', 'dashboard', 'docs', 'help', 'blog', 'cdn', 'media'
    )
  ),
  constraint wikis_name_length check (char_length(name) between 1 and 120),
  constraint wikis_description_length check (char_length(description) <= 2000),
  constraint wikis_visibility_check check (visibility in ('public', 'unlisted', 'private')),
  constraint wikis_status_check check (
    status in ('draft', 'active', 'suspended', 'archived', 'deletion_pending', 'deleted')
  ),
  constraint wikis_locale_length check (char_length(default_locale) between 2 and 35)
);

create index wikis_status_updated_idx on wikis (status, updated_at desc);
create index wikis_owner_idx on wikis (owner_user_id);

create table wiki_domains (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  hostname text not null unique,
  verification_status text not null default 'pending',
  tls_status text not null default 'pending',
  is_primary boolean not null default false,
  verification_token_hash text not null,
  verification_requested_at timestamptz not null default now(),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wiki_domains_hostname_check check (
    hostname = lower(hostname) and hostname ~ '^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$'
  ),
  constraint wiki_domains_verification_check check (
    verification_status in ('pending', 'verified', 'failed')
  ),
  constraint wiki_domains_tls_check check (tls_status in ('pending', 'active', 'failed')),
  constraint wiki_domains_wiki_hostname_unique unique (wiki_id, hostname)
);

create unique index wiki_domains_one_primary_idx
  on wiki_domains (wiki_id) where is_primary;

create table wiki_memberships (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  user_id uuid not null references "user" (id) on delete cascade,
  status text not null default 'active',
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wiki_memberships_status_check check (status in ('invited', 'active', 'suspended')),
  constraint wiki_memberships_wiki_user_unique unique (wiki_id, user_id)
);

create index wiki_memberships_user_idx on wiki_memberships (user_id, status);

create table wiki_role_assignments (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null,
  user_id uuid not null,
  role text not null,
  created_at timestamptz not null default now(),
  constraint wiki_role_assignments_role_check check (
    role in ('owner', 'admin', 'editor', 'moderator', 'member')
  ),
  constraint wiki_role_assignments_unique unique (wiki_id, user_id, role),
  constraint wiki_role_assignments_membership_fk
    foreign key (wiki_id, user_id)
    references wiki_memberships (wiki_id, user_id)
    on delete cascade
);

create index wiki_role_assignments_wiki_idx on wiki_role_assignments (wiki_id, role);

create table audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references "user" (id) on delete set null,
  wiki_id uuid references wikis (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  reason text,
  metadata_redacted jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_events_wiki_created_idx on audit_events (wiki_id, created_at desc);
create index audit_events_actor_created_idx on audit_events (actor_user_id, created_at desc);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger wikis_set_updated_at
  before update on wikis
  for each row execute function set_updated_at();

create trigger wiki_domains_set_updated_at
  before update on wiki_domains
  for each row execute function set_updated_at();

create trigger wiki_memberships_set_updated_at
  before update on wiki_memberships
  for each row execute function set_updated_at();

create or replace function prevent_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_events are append-only';
end;
$$;

create trigger audit_events_append_only
  before update or delete on audit_events
  for each row execute function prevent_audit_mutation();
