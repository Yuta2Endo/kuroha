-- Stage 11 follow-up: staged row-level security, Stage C.
--
-- Adds tenant policies for Wiki content, community, media, search, and tenant
-- feature overrides. RLS is enabled but not forced, and the API still connects
-- as the table owner, so runtime behaviour is unchanged.
--
-- Content policies are Wiki-scoped: `wiki_id` must match `app.wiki_id`, or the
-- transaction must carry the platform/system context. Public read paths need an
-- explicit public context in Stage D; they must not reuse a user context.

-- Generic Wiki-scoped tables. Every table here has a non-null wiki_id.
do $$
declare
  target text;
  policy_name text;
begin
  foreach target in array array[
    'wiki_domains',
    'wiki_themes',
    'wiki_categories',
    'page_categories',
    'wiki_tags',
    'page_tags',
    'pages',
    'page_revisions',
    'media_assets',
    'search_documents',
    'wiki_community_settings',
    'discussion_threads',
    'discussion_posts',
    'content_reports',
    'moderation_actions',
    'support_access_grants',
    'feature_flag_overrides'
  ]
  loop
    policy_name := target || '_tenant_isolation';
    execute format('alter table %I enable row level security', target);
    execute format('drop policy if exists %I on %I', policy_name, target);
    execute format(
      'create policy %I on %I for all using (
         app_tenant_is_platform()
         or app_tenant_is_system()
         or wiki_id = app_tenant_wiki_id()
       ) with check (
         app_tenant_is_platform()
         or app_tenant_is_system()
         or wiki_id = app_tenant_wiki_id()
       )',
      policy_name,
      target
    );
  end loop;
end
$$;

-- Wikis are visible to their owner and members even without a Wiki context, so
-- a signed-in user can list their own Wikis. Writes stay tenant-scoped.
alter table wikis enable row level security;

drop policy if exists wikis_tenant_select on wikis;
create policy wikis_tenant_select on wikis
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or id = app_tenant_wiki_id()
    or owner_user_id = app_tenant_user_id()
    or exists (
      select 1
        from wiki_memberships membership
       where membership.wiki_id = wikis.id
         and membership.user_id = app_tenant_user_id()
    )
  );

drop policy if exists wikis_tenant_insert on wikis;
create policy wikis_tenant_insert on wikis
  for insert
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or owner_user_id = app_tenant_user_id()
  );

drop policy if exists wikis_tenant_update on wikis;
create policy wikis_tenant_update on wikis
  for update
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or id = app_tenant_wiki_id()
    or owner_user_id = app_tenant_user_id()
  )
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or id = app_tenant_wiki_id()
    or owner_user_id = app_tenant_user_id()
  );

drop policy if exists wikis_tenant_delete on wikis;
create policy wikis_tenant_delete on wikis
  for delete
  using (app_tenant_is_platform() or app_tenant_is_system());

-- Memberships and role assignments let a user read their own rows across
-- Wikis, and otherwise follow the Wiki context.
alter table wiki_memberships enable row level security;

drop policy if exists wiki_memberships_tenant_select on wiki_memberships;
create policy wiki_memberships_tenant_select on wiki_memberships
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or wiki_id = app_tenant_wiki_id()
    or user_id = app_tenant_user_id()
  );

drop policy if exists wiki_memberships_tenant_write on wiki_memberships;
create policy wiki_memberships_tenant_write on wiki_memberships
  for all
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or wiki_id = app_tenant_wiki_id()
  )
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or wiki_id = app_tenant_wiki_id()
  );

alter table wiki_role_assignments enable row level security;

drop policy if exists wiki_role_assignments_tenant_select on wiki_role_assignments;
create policy wiki_role_assignments_tenant_select on wiki_role_assignments
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or wiki_id = app_tenant_wiki_id()
    or user_id = app_tenant_user_id()
  );

drop policy if exists wiki_role_assignments_tenant_write on wiki_role_assignments;
create policy wiki_role_assignments_tenant_write on wiki_role_assignments
  for all
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or wiki_id = app_tenant_wiki_id()
  )
  with check (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or wiki_id = app_tenant_wiki_id()
  );

-- Public feature flags are readable without a tenant. Per-Wiki overrides stay
-- scoped to the current Wiki.
alter table feature_flags enable row level security;

drop policy if exists feature_flags_tenant_select on feature_flags;
create policy feature_flags_tenant_select on feature_flags
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or is_public
    or exists (
      select 1
        from feature_flag_overrides override
       where override.flag_key = feature_flags.key
         and override.wiki_id = app_tenant_wiki_id()
    )
  );

drop policy if exists feature_flags_tenant_write on feature_flags;
create policy feature_flags_tenant_write on feature_flags
  for all
  using (app_tenant_is_platform() or app_tenant_is_system())
  with check (app_tenant_is_platform() or app_tenant_is_system());

-- Platform bookkeeping is only visible to the platform context. Step-up grants
-- belong to the signed-in user.
alter table platform_staff enable row level security;

drop policy if exists platform_staff_tenant_select on platform_staff;
create policy platform_staff_tenant_select on platform_staff
  for select
  using (
    app_tenant_is_platform()
    or app_tenant_is_system()
    or user_id = app_tenant_user_id()
  );

drop policy if exists platform_staff_tenant_write on platform_staff;
create policy platform_staff_tenant_write on platform_staff
  for all
  using (app_tenant_is_platform() or app_tenant_is_system())
  with check (app_tenant_is_platform() or app_tenant_is_system());

alter table platform_access_reviews enable row level security;

drop policy if exists platform_access_reviews_tenant_isolation on platform_access_reviews;
create policy platform_access_reviews_tenant_isolation on platform_access_reviews
  for all
  using (app_tenant_is_platform() or app_tenant_is_system())
  with check (app_tenant_is_platform() or app_tenant_is_system());

alter table step_up_grants enable row level security;

drop policy if exists step_up_grants_tenant_isolation on step_up_grants;
create policy step_up_grants_tenant_isolation on step_up_grants
  for all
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
