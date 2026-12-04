-- Stage 11 follow-up: staged row-level security.
--
-- This is Stage B of docs/security/RLS_DESIGN.md. It installs the context
-- helpers and policies for the isolated tables, but deliberately does NOT use
-- FORCE ROW LEVEL SECURITY. The API still connects as the table owner, so
-- runtime behaviour is unchanged. Policies only take effect after the API is
-- moved to a non-owner role (kuroha_app) and every request sets the transaction
-- local context below.
--
-- Context variables:
--   app.user_id  - authenticated user id for the current transaction
--   app.wiki_id  - Wiki id for the current transaction
--   app.platform - 'on' only after platform access has been authorized
--   app.system   - 'on' only for trusted background work
--
-- A missing context must fail closed: helpers return null/false and policies
-- return no rows.

create or replace function app_tenant_user_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

create or replace function app_tenant_wiki_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('app.wiki_id', true), '')::uuid
$$;

create or replace function app_tenant_is_platform()
returns boolean
language sql
stable
as $$
  select lower(coalesce(current_setting('app.platform', true), '')) in ('on', 'true', '1')
$$;

create or replace function app_tenant_is_system()
returns boolean
language sql
stable
as $$
  select lower(coalesce(current_setting('app.system', true), '')) in ('on', 'true', '1')
$$;

-- Stage B: isolated tables -------------------------------------------------

alter table beta_feedback enable row level security;

drop policy if exists beta_feedback_tenant_select on beta_feedback;
create policy beta_feedback_tenant_select on beta_feedback
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or user_id = app_tenant_user_id()
  );

drop policy if exists beta_feedback_tenant_insert on beta_feedback;
create policy beta_feedback_tenant_insert on beta_feedback
  for insert
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or user_id = app_tenant_user_id()
  );

drop policy if exists beta_feedback_tenant_update on beta_feedback;
create policy beta_feedback_tenant_update on beta_feedback
  for update
  using (app_tenant_is_platform() or app_tenant_is_system())
  with check (app_tenant_is_platform() or app_tenant_is_system());

drop policy if exists beta_feedback_tenant_delete on beta_feedback;
create policy beta_feedback_tenant_delete on beta_feedback
  for delete
  using (app_tenant_is_platform() or app_tenant_is_system());

alter table notifications enable row level security;

drop policy if exists notifications_tenant_select on notifications;
create policy notifications_tenant_select on notifications
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or recipient_user_id = app_tenant_user_id()
  );

drop policy if exists notifications_tenant_insert on notifications;
create policy notifications_tenant_insert on notifications
  for insert
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or recipient_user_id = app_tenant_user_id()
  );

drop policy if exists notifications_tenant_update on notifications;
create policy notifications_tenant_update on notifications
  for update
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or recipient_user_id = app_tenant_user_id()
  )
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or recipient_user_id = app_tenant_user_id()
  );

drop policy if exists notifications_tenant_delete on notifications;
create policy notifications_tenant_delete on notifications
  for delete
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or recipient_user_id = app_tenant_user_id()
  );

alter table notification_preferences enable row level security;

drop policy if exists notification_preferences_tenant_select on notification_preferences;
create policy notification_preferences_tenant_select on notification_preferences
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or user_id = app_tenant_user_id()
  );

drop policy if exists notification_preferences_tenant_insert on notification_preferences;
create policy notification_preferences_tenant_insert on notification_preferences
  for insert
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or user_id = app_tenant_user_id()
  );

drop policy if exists notification_preferences_tenant_update on notification_preferences;
create policy notification_preferences_tenant_update on notification_preferences
  for update
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or user_id = app_tenant_user_id()
  )
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or user_id = app_tenant_user_id()
  );

drop policy if exists notification_preferences_tenant_delete on notification_preferences;
create policy notification_preferences_tenant_delete on notification_preferences
  for delete
  using (app_tenant_is_platform() or app_tenant_is_system());

alter table audit_events enable row level security;

drop policy if exists audit_events_tenant_select on audit_events;
create policy audit_events_tenant_select on audit_events
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or actor_user_id = app_tenant_user_id()
    or (wiki_id is not null and wiki_id = app_tenant_wiki_id())
  );

drop policy if exists audit_events_tenant_insert on audit_events;
create policy audit_events_tenant_insert on audit_events
  for insert
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or (
      actor_user_id = app_tenant_user_id()
      and (wiki_id is null or wiki_id = app_tenant_wiki_id())
    )
  );

-- Deliberately no update/delete policies: audit_events is append-only and the
-- trigger already rejects both operations.

-- Visibility helper for the verification script and release evidence. It is
-- not used by the application.
create or replace view rls_status as
select
  klass.relname as table_name,
  klass.relrowsecurity as enabled,
  klass.relforcerowsecurity as forced,
  count(policy.oid)::integer as policy_count
from pg_class klass
join pg_namespace namespace on namespace.oid = klass.relnamespace
left join pg_policy policy on policy.polrelid = klass.oid
where namespace.nspname = 'public'
  and klass.relkind = 'r'
  and klass.relrowsecurity
group by klass.relname, klass.relrowsecurity, klass.relforcerowsecurity
order by klass.relname;
