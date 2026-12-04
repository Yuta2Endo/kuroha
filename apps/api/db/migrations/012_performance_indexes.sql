-- Stage 11: indexes for administrative and workspace reads that were still
-- sequential scans. The public read paths already use the Stage 06/07 indexes.

-- Platform audit explorer lists the newest events without a tenant filter.
create index if not exists audit_events_created_id_idx
  on audit_events (created_at desc, id desc);

-- Audit action summary groups the whole table by action.
create index if not exists audit_events_action_idx
  on audit_events (action);

-- Wiki member lists and active-member counts filter by Wiki and status.
create index if not exists wiki_memberships_wiki_status_idx
  on wiki_memberships (wiki_id, status);

-- Notification unread counts scan one recipient for unread rows.
create index if not exists notifications_unread_idx
  on notifications (recipient_user_id)
  where read_at is null;

-- Page history reads one page ordered by revision number.
create index if not exists page_revisions_page_number_idx
  on page_revisions (page_id, revision_number desc);
