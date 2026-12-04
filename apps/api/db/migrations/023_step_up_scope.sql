-- Step-up grants may be bound to a specific permission scope.
-- Existing and unscoped grants use '*' until guards require exact scopes.

alter table step_up_grants
  add column if not exists scope text not null default '*';

drop index if exists step_up_grants_session_idx;

create unique index if not exists step_up_grants_session_scope_idx
  on step_up_grants (session_id, scope);

alter table step_up_passkey_challenges
  add column if not exists scope text not null default '*';
