-- Stage 11 follow-up: RLS Stage D.
--
-- Adds a public-read context for the unauthenticated public API and moves the
-- audit-chain trigger/verification functions to SECURITY DEFINER so a
-- non-owner runtime role can append audit events without direct access to
-- audit_chain_state.
--
-- RLS is still not FORCEd and the API still connects as the table owner.

create or replace function app_tenant_is_public()
returns boolean
language sql
stable
as $$
  select lower(coalesce(current_setting('app.public', true), '')) in ('on', 'true', '1')
$$;

-- SECURITY DEFINER helpers let public policies check published state without
-- depending on the caller's row visibility. They return only booleans.
create or replace function app_tenant_public_wiki(p_wiki_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from wikis
     where id = p_wiki_id
       and status = 'active'
       and visibility in ('public', 'unlisted')
  )
$$;

create or replace function app_tenant_public_page(p_page_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from pages p
      join wikis w on w.id = p.wiki_id
     where p.id = p_page_id
       and p.status = 'published'
       and p.deleted_at is null
       and w.status = 'active'
       and w.visibility in ('public', 'unlisted')
  )
$$;

create or replace function app_tenant_public_thread(p_thread_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from discussion_threads t
      join wiki_community_settings s on s.wiki_id = t.wiki_id
      join wikis w on w.id = t.wiki_id
     where t.id = p_thread_id
       and t.status = 'visible'
       and s.discussions_enabled
       and w.status = 'active'
       and w.visibility in ('public', 'unlisted')
  )
$$;

-- Public read policies are permissive and OR with the existing Stage C
-- policies. They apply only when the request explicitly sets app.public.

drop policy if exists wikis_public_select on wikis;
create policy wikis_public_select on wikis
  for select
  using (
    app_tenant_is_public()
    and status = 'active'
    and visibility in ('public', 'unlisted')
  );

drop policy if exists pages_public_select on pages;
create policy pages_public_select on pages
  for select
  using (
    app_tenant_is_public()
    and status = 'published'
    and deleted_at is null
    and app_tenant_public_wiki(wiki_id)
  );

drop policy if exists page_revisions_public_select on page_revisions;
create policy page_revisions_public_select on page_revisions
  for select
  using (app_tenant_is_public() and app_tenant_public_page(page_id));

drop policy if exists page_categories_public_select on page_categories;
create policy page_categories_public_select on page_categories
  for select
  using (app_tenant_is_public() and app_tenant_public_page(page_id));

drop policy if exists page_tags_public_select on page_tags;
create policy page_tags_public_select on page_tags
  for select
  using (app_tenant_is_public() and app_tenant_public_page(page_id));

drop policy if exists wiki_categories_public_select on wiki_categories;
create policy wiki_categories_public_select on wiki_categories
  for select
  using (app_tenant_is_public() and app_tenant_public_wiki(wiki_id));

drop policy if exists wiki_tags_public_select on wiki_tags;
create policy wiki_tags_public_select on wiki_tags
  for select
  using (app_tenant_is_public() and app_tenant_public_wiki(wiki_id));

drop policy if exists wiki_themes_public_select on wiki_themes;
create policy wiki_themes_public_select on wiki_themes
  for select
  using (app_tenant_is_public() and app_tenant_public_wiki(wiki_id));

drop policy if exists wiki_community_settings_public_select on wiki_community_settings;
create policy wiki_community_settings_public_select on wiki_community_settings
  for select
  using (app_tenant_is_public() and app_tenant_public_wiki(wiki_id));

drop policy if exists media_assets_public_select on media_assets;
create policy media_assets_public_select on media_assets
  for select
  using (
    app_tenant_is_public()
    and status = 'ready'
    and deleted_at is null
    and app_tenant_public_wiki(wiki_id)
  );

drop policy if exists search_documents_public_select on search_documents;
create policy search_documents_public_select on search_documents
  for select
  using (
    app_tenant_is_public()
    and visibility in ('public', 'unlisted')
    and status = 'published'
    and app_tenant_public_wiki(wiki_id)
  );

drop policy if exists discussion_threads_public_select on discussion_threads;
create policy discussion_threads_public_select on discussion_threads
  for select
  using (
    app_tenant_is_public()
    and status = 'visible'
    and app_tenant_public_wiki(wiki_id)
    and exists (
      select 1
        from wiki_community_settings s
       where s.wiki_id = discussion_threads.wiki_id
         and s.discussions_enabled
    )
  );

drop policy if exists discussion_posts_public_select on discussion_posts;
create policy discussion_posts_public_select on discussion_posts
  for select
  using (
    app_tenant_is_public()
    and status = 'visible'
    and app_tenant_public_thread(thread_id)
  );

-- Audit chain: the trigger and verification routine need owner-level access to
-- audit_chain_state. SECURITY DEFINER keeps that privilege out of the runtime
-- role. A fixed search_path prevents function hijacking.
alter function audit_events_chain() security definer;
alter function audit_events_chain() set search_path = public, pg_temp;
alter function audit_verify_chain() security definer;
alter function audit_verify_chain() set search_path = public, pg_temp;

revoke execute on function audit_events_chain() from public;
revoke execute on function audit_verify_chain() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'kuroha_app') then
    grant execute on function audit_events_chain() to kuroha_app;
    grant execute on function audit_verify_chain() to kuroha_app;
  end if;
end
$$;
