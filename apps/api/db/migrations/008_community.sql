create table if not exists wiki_community_settings (
  wiki_id uuid primary key references wikis (id) on delete cascade,
  discussions_enabled boolean not null default true,
  reports_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists wiki_community_settings_set_updated_at on wiki_community_settings;
create trigger wiki_community_settings_set_updated_at
before update on wiki_community_settings
for each row execute function set_updated_at();

create table if not exists discussion_threads (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  page_id uuid,
  created_by uuid not null references "user" (id) on delete restrict,
  title text not null check (char_length(title) between 1 and 200),
  body_source text not null check (char_length(body_source) between 1 and 20000),
  body_html text not null,
  status text not null default 'visible'
    check (status in ('visible', 'hidden', 'locked', 'deleted')),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  constraint discussion_threads_id_wiki_unique unique (id, wiki_id),
  constraint discussion_threads_page_wiki_fk
    foreign key (page_id, wiki_id) references pages (id, wiki_id) on delete cascade
);

create index if not exists discussion_threads_wiki_page_idx
  on discussion_threads (wiki_id, page_id, last_activity_at desc);
create index if not exists discussion_threads_wiki_status_idx
  on discussion_threads (wiki_id, status, last_activity_at desc);

drop trigger if exists discussion_threads_set_updated_at on discussion_threads;
create trigger discussion_threads_set_updated_at
before update on discussion_threads
for each row execute function set_updated_at();

create table if not exists discussion_posts (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  thread_id uuid not null,
  author_id uuid not null references "user" (id) on delete restrict,
  body_source text not null check (char_length(body_source) between 1 and 20000),
  body_html text not null,
  status text not null default 'visible'
    check (status in ('visible', 'hidden', 'deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint discussion_posts_thread_wiki_fk
    foreign key (thread_id, wiki_id) references discussion_threads (id, wiki_id) on delete cascade
);

create index if not exists discussion_posts_thread_idx
  on discussion_posts (thread_id, created_at asc);
create index if not exists discussion_posts_wiki_status_idx
  on discussion_posts (wiki_id, status, created_at desc);

drop trigger if exists discussion_posts_set_updated_at on discussion_posts;
create trigger discussion_posts_set_updated_at
before update on discussion_posts
for each row execute function set_updated_at();

create table if not exists content_reports (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  reporter_id uuid not null references "user" (id) on delete restrict,
  target_type text not null check (target_type in ('thread', 'post', 'page')),
  target_id uuid not null,
  reason_code text not null
    check (reason_code in ('spam', 'abuse', 'harassment', 'misinformation', 'off_topic', 'other')),
  reason_text text not null default '' check (char_length(reason_text) <= 1000),
  status text not null default 'open'
    check (status in ('open', 'escalated', 'resolved', 'dismissed')),
  resolved_by uuid references "user" (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists content_reports_wiki_status_idx
  on content_reports (wiki_id, status, created_at asc);
create unique index if not exists content_reports_one_open_per_reporter_idx
  on content_reports (reporter_id, target_type, target_id)
  where status in ('open', 'escalated');

create table if not exists moderation_actions (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references wikis (id) on delete cascade,
  actor_id uuid not null references "user" (id) on delete restrict,
  report_id uuid references content_reports (id) on delete set null,
  target_type text not null check (target_type in ('thread', 'post', 'report')),
  target_id uuid not null,
  action text not null
    check (action in (
      'hide_thread', 'restore_thread', 'lock_thread', 'unlock_thread',
      'hide_post', 'restore_post', 'resolve_report', 'dismiss_report', 'escalate_report'
    )),
  reason_code text not null
    check (reason_code in ('spam', 'abuse', 'harassment', 'misinformation', 'off_topic', 'policy', 'other')),
  reason_text text not null default '' check (char_length(reason_text) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists moderation_actions_wiki_idx
  on moderation_actions (wiki_id, created_at desc);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references "user" (id) on delete cascade,
  wiki_id uuid references wikis (id) on delete cascade,
  type text not null
    check (type in ('discussion.reply', 'moderation.action', 'report.created')),
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_recipient_idx
  on notifications (recipient_user_id, read_at, created_at desc);
