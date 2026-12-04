-- Stage 05: constrained Wiki theme settings.
-- Theme values are validated by the API and rendered through a fixed palette.

create table wiki_themes (
  wiki_id uuid primary key references wikis (id) on delete cascade,
  theme_config jsonb not null default
    '{"accent":"crimson","colorMode":"dark","typography":"editorial","layout":"standard"}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint wiki_themes_config_object check (jsonb_typeof(theme_config) = 'object')
);

create trigger wiki_themes_set_updated_at
before update on wiki_themes
for each row execute function set_updated_at();
