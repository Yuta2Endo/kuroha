-- Allow several in-flight passkey step-up challenges per session. Each challenge
-- is still one-time: confirmation deletes only the row named by clientDataJSON.
drop index if exists step_up_passkey_challenges_session_idx;

create index if not exists step_up_passkey_challenges_session_idx
  on step_up_passkey_challenges (session_id);

create unique index if not exists step_up_passkey_challenges_session_challenge_idx
  on step_up_passkey_challenges (session_id, challenge);
