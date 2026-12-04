-- Stage 11: controlled beta feedback intake and triage.

create table if not exists beta_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references "user" (id) on delete cascade,
  category text not null
    check (category in ('bug', 'usability', 'accessibility', 'performance', 'content', 'other')),
  message text not null check (char_length(message) between 10 and 4000),
  page_path text check (
    page_path is null
    or (char_length(page_path) between 1 and 500 and page_path like '/%')
  ),
  status text not null default 'open'
    check (status in ('open', 'triaged', 'resolved', 'dismissed')),
  triage_notes text check (triage_notes is null or char_length(triage_notes) <= 2000),
  triaged_by_user_id uuid references "user" (id) on delete set null,
  triaged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists beta_feedback_status_created_idx
  on beta_feedback (status, created_at desc);
create index if not exists beta_feedback_created_idx
  on beta_feedback (created_at desc);
create index if not exists beta_feedback_user_idx
  on beta_feedback (user_id, created_at desc);

drop trigger if exists beta_feedback_set_updated_at on beta_feedback;
create trigger beta_feedback_set_updated_at
before update on beta_feedback
for each row execute function set_updated_at();
