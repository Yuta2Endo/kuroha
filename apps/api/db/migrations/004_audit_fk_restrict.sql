-- Audit events are append-only. Prevent parent deletes from rewriting them
-- through ON DELETE SET NULL; account/wiki deletion must be handled explicitly.

alter table audit_events
  drop constraint audit_events_actor_user_id_fkey,
  add constraint audit_events_actor_user_id_fkey
    foreign key (actor_user_id) references "user" (id) on delete restrict;

alter table audit_events
  drop constraint audit_events_wiki_id_fkey,
  add constraint audit_events_wiki_id_fkey
    foreign key (wiki_id) references wikis (id) on delete restrict;
