create table if not exists notification_preferences (
  user_id uuid primary key references "user" (id) on delete cascade,
  in_app_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists notification_preferences_set_updated_at on notification_preferences;
create trigger notification_preferences_set_updated_at
before update on notification_preferences
for each row execute function set_updated_at();
