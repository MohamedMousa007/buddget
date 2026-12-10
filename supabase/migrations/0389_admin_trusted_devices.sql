-- 0389_admin_trusted_devices.sql  (admin portal "remember this device for 30 days", owner request 2026-12-10)
-- After the password and the emailed code, a staff member can tick "Remember this device". The server mints a random
-- 256-bit token, keeps only its SHA-256 here, and sets it as an HttpOnly __Host- cookie. On a later sign-in the password
-- is still required; a matching, unexpired row for the SAME admin skips the emailed code. Rows are revoked on a password
-- change or reset, on "sign out everywhere else", per device from My security, and when staff security is reset or the
-- member is removed or suspended. Expired rows are purged per admin on the sign-in path (bounded by user_id).
--
-- Grants (0315/0316): RLS on with no policies; nothing for anon or authenticated; service_role only (server routes).
-- token_hash UNIQUE is the lookup index; admin_trusted_devices_user_idx serves the per-admin list, purge and revoke-all.
-- No functions, so no EXECUTE grants are involved.
--
-- PRE-CHECK (read only):   select to_regclass('public.admin_trusted_devices');   -- null before this runs
-- AFTER APPLY: regenerate database.types.ts, run get_advisors, EXPLAIN (no ANALYZE) on live:
--   select id from public.admin_trusted_devices where token_hash = 'x' and user_id = '<uuid>' and expires_at > now();
--   delete from public.admin_trusted_devices where user_id = '<uuid>' and expires_at < now();
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0389_rollback.sql

create table if not exists public.admin_trusted_devices (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  token_hash   text not null unique check (char_length(token_hash) = 64),
  label        text check (label is null or char_length(label) <= 300),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  last_used_at timestamptz
);
create index if not exists admin_trusted_devices_user_idx on public.admin_trusted_devices (user_id, expires_at);

alter table public.admin_trusted_devices enable row level security;
revoke all on public.admin_trusted_devices from public, anon, authenticated;
grant select, insert, update, delete on public.admin_trusted_devices to service_role;
