create table if not exists media_assets (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  uploaded_by uuid not null references "user" (id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'ready', 'rejected', 'deleted')),
  original_filename text not null check (char_length(original_filename) between 1 and 255),
  declared_content_type text not null,
  detected_content_type text,
  byte_size integer not null check (byte_size > 0),
  width integer check (width > 0),
  height integer check (height > 0),
  storage_key text,
  thumbnail_key text,
  checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  upload_token_hash text not null unique,
  upload_expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists media_assets_wiki_status_idx
  on media_assets (wiki_id, status, created_at desc);
create index if not exists media_assets_upload_expiry_idx
  on media_assets (upload_expires_at)
  where status = 'pending';

drop trigger if exists media_assets_set_updated_at on media_assets;
create trigger media_assets_set_updated_at
before update on media_assets
for each row execute function set_updated_at();

create table if not exists search_documents (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  resource_type text not null check (resource_type in ('page')),
  resource_id uuid not null,
  slug text not null,
  title text not null,
  summary text not null default '',
  body text not null default '',
  visibility text not null check (visibility in ('public', 'unlisted', 'private')),
  status text not null,
  locale text not null default 'en',
  canonical_path text not null,
  updated_at timestamptz not null default now(),
  index_version integer not null default 1,
  search_vector tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(body, '')
    )
  ) stored,
  unique (resource_type, resource_id)
);

create index if not exists search_documents_vector_idx
  on search_documents using gin (search_vector);
create index if not exists search_documents_wiki_idx
  on search_documents (wiki_id, status, visibility);

drop trigger if exists search_documents_set_updated_at on search_documents;
create trigger search_documents_set_updated_at
before update on search_documents
for each row execute function set_updated_at();
