-- Stage E follow-up: public-shape corrections found by running the full suite
-- as the non-owner runtime role.

-- A page can have an unpublished draft while its published revision stays
-- public. The public helper must match the public page queries, which select
-- `published_revision_id is not null and status <> 'archived'`.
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
       and p.published_revision_id is not null
       and p.deleted_at is null
       and p.status <> 'archived'
       and w.status = 'active'
       and w.visibility in ('public', 'unlisted')
  )
$$;

-- Public feature evaluation resolves a Wiki by slug and then reads its
-- overrides. Only overrides for a publicly visible Wiki are exposed, and only
-- when the request carries the public read context.
drop policy if exists feature_flag_overrides_public_select on feature_flag_overrides;
create policy feature_flag_overrides_public_select on feature_flag_overrides
  for select
  using (
    app_tenant_is_public()
    and app_tenant_public_wiki(wiki_id)
  );
