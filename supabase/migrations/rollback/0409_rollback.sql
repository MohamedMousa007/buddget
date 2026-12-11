-- Rollback for 0409. Drops the per-owner queue counts and the background result; the admin queue falls back to the total.
alter table public.user_devices
  drop column if exists sms_queue_own_count,
  drop column if exists sms_queue_other_count,
  drop column if exists sms_queue_unowned_count,
  drop column if exists sms_bg_result,
  drop column if exists sms_bg_at;
