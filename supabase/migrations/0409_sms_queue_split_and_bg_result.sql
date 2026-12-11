-- 0409: split the reported SMS queue by owner, and keep the iPhone background run's own result (BUD-129, BUD-128).
--
-- Before: user_devices.sms_queue_pending counted every queued SMS on the phone, including SMS saved for another
-- account or for no account, which the signed-in account can never send. The admin queue could not tell a phone with
-- sendable SMS from one holding SMS that only a different sign-in will send. The background task's result was only
-- kept on the phone.
-- Now: the device report carries three counts (this account, another account, no account) and the last background
-- run's result and time. sms_queue_pending stays as the total so older builds keep working.
--
-- Additive, nullable, no default: no rewrite and no backfill. Older builds simply leave these null.
-- PRE-CHECK (read only): select count(*) from public.user_devices where sms_queue_reported_at is not null;
-- APPLIED to the live project on 2026-12-11 (owner approved). AFTER APPLY: regenerate database.types.ts, get_advisors.
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0409_rollback.sql

alter table public.user_devices
  add column if not exists sms_queue_own_count integer,
  add column if not exists sms_queue_other_count integer,
  add column if not exists sms_queue_unowned_count integer,
  add column if not exists sms_bg_result text,
  add column if not exists sms_bg_at timestamptz;

comment on column public.user_devices.sms_queue_own_count is 'Queued SMS stamped with the signed-in account (sendable now).';
comment on column public.user_devices.sms_queue_other_count is 'Queued SMS stamped with another account (sent only after that account signs in).';
comment on column public.user_devices.sms_queue_unowned_count is 'Queued SMS saved with no account (no sign-in at capture).';
comment on column public.user_devices.sms_bg_result is 'Last iPhone background SMS run result, e.g. bg_delivered, bg_upload_network.';
comment on column public.user_devices.sms_bg_at is 'When the last iPhone background SMS run recorded its result.';
