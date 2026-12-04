-- Stage 11 follow-up: staged row-level security, Stage E.
--
-- Forces row-level security on every table that already has policies. The API
-- runtime connects as `kuroha_app`, a non-owner role, so policies apply to it
-- directly. FORCE additionally removes the table-owner bypass for any future
-- non-superuser owner; superusers and roles with BYPASSRLS always bypass RLS
-- and must never be used as the runtime role.
--
-- This migration does not move table ownership. The migration/restore path
-- keeps using the owner role. See docs/security/RLS_DESIGN.md.

do $$
declare
  target text;
begin
  for target in
    select tablename
      from pg_tables
     where schemaname = 'public'
       and rowsecurity
     order by tablename
  loop
    execute format('alter table %I force row level security', target);
  end loop;
end
$$;

-- Verification helper: returns the tables that are still missing enforcement.
create or replace view rls_enforcement_status as
select
  klass.relname as table_name,
  klass.relrowsecurity as enabled,
  klass.relforcerowsecurity as forced
from pg_class klass
join pg_namespace namespace on namespace.oid = klass.relnamespace
where namespace.nspname = 'public'
  and klass.relkind = 'r'
  and klass.relrowsecurity
  and not klass.relforcerowsecurity
order by klass.relname;
