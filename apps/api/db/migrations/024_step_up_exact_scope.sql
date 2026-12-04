-- Step-up grants must now be bound to an exact permission.
-- Wildcard grants only existed for the compatibility phase and are removed.

delete from step_up_grants where scope = '*';
delete from step_up_passkey_challenges where scope = '*';

alter table step_up_grants alter column scope drop default;
alter table step_up_passkey_challenges alter column scope drop default;

alter table step_up_grants
  add constraint step_up_grants_scope_exact check (scope <> '*');

alter table step_up_passkey_challenges
  add constraint step_up_passkey_challenges_scope_exact check (scope <> '*');
