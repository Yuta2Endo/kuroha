-- Stage E follow-up: public visibility alignment found after running the API
-- suite as the non-owner runtime role.

-- A page can have an unpublished draft while its published revision stays
-- public. Match the public page queries: a published revision exists and the
-- page is not archived or deleted.
drop policy if exists pages_public_select on pages;
create policy pages_public_select on pages
  for select
  using (
    app_tenant_is_public()
    and published_revision_id is not null
    and deleted_at is null
    and status <> 'archived'
    and app_tenant_public_wiki(wiki_id)
  );

-- A Wiki without a community-settings row uses the application default of
-- discussions enabled. Requiring the row hid public threads on default Wikis.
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
      join wikis w on w.id = t.wiki_id
     where t.id = p_thread_id
       and t.status = 'visible'
       and coalesce(
         (
           select s.discussions_enabled
             from wiki_community_settings s
            where s.wiki_id = t.wiki_id
         ),
         true
       )
       and w.status = 'active'
       and w.visibility in ('public', 'unlisted')
  )
$$;

drop policy if exists discussion_threads_public_select on discussion_threads;
create policy discussion_threads_public_select on discussion_threads
  for select
  using (
    app_tenant_is_public()
    and status = 'visible'
    and app_tenant_public_wiki(wiki_id)
    and coalesce(
      (
        select s.discussions_enabled
          from wiki_community_settings s
         where s.wiki_id = discussion_threads.wiki_id
      ),
      true
    )
  );
