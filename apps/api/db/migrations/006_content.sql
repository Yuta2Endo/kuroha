-- Stage 06: pages, immutable revisions, taxonomy, and publishing workflow.

create table pages (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  slug text not null,
  title text not null,
  summary text not null default '',
  status text not null default 'draft',
  language text not null default 'en',
  revision_seq integer not null default 0,
  current_revision_id uuid,
  published_revision_id uuid,
  created_by uuid not null references "user" (id) on delete restrict,
  updated_by uuid not null references "user" (id) on delete restrict,
  published_at timestamptz,
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pages_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$'),
  constraint pages_title_length check (char_length(title) between 1 and 200),
  constraint pages_summary_length check (char_length(summary) <= 500),
  constraint pages_language_length check (char_length(language) between 2 and 35),
  constraint pages_status_check check (
    status in ('draft', 'review_pending', 'changes_requested', 'published', 'archived')
  ),
  constraint pages_wiki_slug_unique unique (wiki_id, slug),
  constraint pages_id_wiki_unique unique (id, wiki_id)
);

create index pages_wiki_status_updated_idx on pages (wiki_id, status, updated_at desc);
create index pages_wiki_published_idx
  on pages (wiki_id, published_at desc)
  where published_revision_id is not null and deleted_at is null;

create table page_revisions (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null,
  page_id uuid not null,
  revision_number integer not null,
  parent_revision_id uuid references page_revisions (id) on delete set null,
  content_source text not null,
  rendered_content text not null,
  content_hash text not null,
  renderer_version text not null,
  summary text not null default '',
  author_id uuid not null references "user" (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint page_revisions_number_positive check (revision_number > 0),
  constraint page_revisions_source_length check (char_length(content_source) <= 200000),
  constraint page_revisions_summary_length check (char_length(summary) <= 500),
  constraint page_revisions_hash_format check (content_hash ~ '^[0-9a-f]{64}$'),
  constraint page_revisions_page_number_unique unique (page_id, revision_number),
  constraint page_revisions_id_page_wiki_unique unique (id, page_id, wiki_id),
  constraint page_revisions_page_wiki_fk
    foreign key (page_id, wiki_id)
    references pages (id, wiki_id)
    on delete cascade
);

create index page_revisions_page_created_idx on page_revisions (page_id, created_at desc);

alter table pages
  add constraint pages_current_revision_fk
    foreign key (current_revision_id, id, wiki_id)
    references page_revisions (id, page_id, wiki_id)
    on delete set null
    deferrable initially deferred;

alter table pages
  add constraint pages_published_revision_fk
    foreign key (published_revision_id, id, wiki_id)
    references page_revisions (id, page_id, wiki_id)
    on delete set null
    deferrable initially deferred;

create table wiki_categories (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  slug text not null,
  name text not null,
  created_at timestamptz not null default now(),
  constraint wiki_categories_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$'),
  constraint wiki_categories_name_length check (char_length(name) between 1 and 80),
  constraint wiki_categories_wiki_slug_unique unique (wiki_id, slug),
  constraint wiki_categories_id_wiki_unique unique (id, wiki_id)
);

create table page_categories (
  wiki_id uuid not null,
  page_id uuid not null,
  category_id uuid not null,
  primary key (page_id, category_id),
  constraint page_categories_page_fk
    foreign key (page_id, wiki_id)
    references pages (id, wiki_id)
    on delete cascade,
  constraint page_categories_category_fk
    foreign key (category_id, wiki_id)
    references wiki_categories (id, wiki_id)
    on delete restrict
);

create index page_categories_wiki_idx on page_categories (wiki_id, category_id);

create table wiki_tags (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  slug text not null,
  name text not null,
  created_at timestamptz not null default now(),
  constraint wiki_tags_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$'),
  constraint wiki_tags_name_length check (char_length(name) between 1 and 60),
  constraint wiki_tags_wiki_slug_unique unique (wiki_id, slug),
  constraint wiki_tags_id_wiki_unique unique (id, wiki_id)
);

create table page_tags (
  wiki_id uuid not null,
  page_id uuid not null,
  tag_id uuid not null,
  primary key (page_id, tag_id),
  constraint page_tags_page_fk
    foreign key (page_id, wiki_id)
    references pages (id, wiki_id)
    on delete cascade,
  constraint page_tags_tag_fk
    foreign key (tag_id, wiki_id)
    references wiki_tags (id, wiki_id)
    on delete restrict
);

create index page_tags_wiki_idx on page_tags (wiki_id, tag_id);

create trigger pages_set_updated_at
  before update on pages
  for each row execute function set_updated_at();

create or replace function prevent_page_revision_update()
returns trigger
language plpgsql
as $$
begin
  raise exception 'page revisions are immutable';
end;
$$;

create trigger page_revisions_immutable
  before update on page_revisions
  for each row execute function prevent_page_revision_update();
