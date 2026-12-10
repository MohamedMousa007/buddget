-- 0402: support attachment quota reservations (SPEC 3.8, DECISIONS.md item 10).
--
-- Before: the upload route read support_attachment_usage and then signed an upload link, so parallel requests all saw
-- the same usage and together could pass the 100 MB / 30 days quota. Now the route reserves the bytes first, in one
-- function call that locks the user's quota (advisory transaction lock), so concurrent reservations queue per user.
--
--   * support_upload_reservations: one row per issued upload path, alive for the life of the signed upload link
--     (2 h in Supabase Storage, plus 5 min slack). Usage = stored objects of the last 30 days + live reservations whose
--     object does not exist yet, so an uploaded file is never counted twice and an unfinished one is counted until it
--     expires.
--   * support_reserve_upload: true and a row when the bytes fit, false otherwise. Purges the caller's expired rows.
--   * support_release_upload: drops a reservation whose upload failed (only the caller's own, only while no object).
--   * support_attachment_usage (0395) is kept for clients of the previous build.
--
-- Grants (0315/0316): RLS on, no policies, nothing for anon/authenticated; both functions SECURITY DEFINER with
-- search_path pinned and EXECUTE for service_role only.
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0402_rollback.sql

create table if not exists public.support_upload_reservations (
  path text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  bytes bigint not null check (bytes > 0),
  expires_at timestamptz not null
);

create index if not exists support_upload_reservations_user_expires_idx
  on public.support_upload_reservations (user_id, expires_at);

alter table public.support_upload_reservations enable row level security;
revoke all on table public.support_upload_reservations from public, anon, authenticated;

create or replace function public.support_reserve_upload(p_uid uuid, p_path text, p_bytes bigint, p_quota bigint)
returns boolean language plpgsql volatile security definer set search_path = public, storage, pg_temp as $$
declare
  v_used bigint;
begin
  if p_uid is null or p_bytes is null or p_bytes <= 0 or p_quota is null or p_path is null
     or left(p_path, 37) <> p_uid::text || '/' then
    raise exception 'invalid reservation' using errcode = '22023';
  end if;
  -- One quota check at a time per user: a parallel call waits here, then sees the first one's row.
  perform pg_advisory_xact_lock(hashtextextended('support-upload:' || p_uid::text, 0));

  delete from public.support_upload_reservations where user_id = p_uid and expires_at <= now();

  select
    coalesce((
      select sum((o.metadata->>'size')::bigint)
      from storage.objects o
      where o.bucket_id = 'support-attachments'
        and o.name collate "C" >= p_uid::text || '/' and o.name collate "C" < p_uid::text || '0'
        and o.created_at > now() - interval '30 days'
    ), 0)
    + coalesce((
      select sum(r.bytes)
      from public.support_upload_reservations r
      where r.user_id = p_uid
        and r.expires_at > now()
        and not exists (select 1 from storage.objects o where o.bucket_id = 'support-attachments' and o.name = r.path)
    ), 0)
  into v_used;

  if v_used + p_bytes > p_quota then
    return false;
  end if;

  insert into public.support_upload_reservations (path, user_id, bytes, expires_at)
  values (p_path, p_uid, p_bytes, now() + interval '2 hours 5 minutes');
  return true;
end;
$$;

create or replace function public.support_release_upload(p_uid uuid, p_path text)
returns void language sql volatile security definer set search_path = public, storage, pg_temp as $$
  delete from public.support_upload_reservations r
  where r.path = p_path and r.user_id = p_uid
    and not exists (select 1 from storage.objects o where o.bucket_id = 'support-attachments' and o.name = r.path)
$$;

revoke all on function public.support_reserve_upload(uuid, text, bigint, bigint) from public, anon, authenticated;
revoke all on function public.support_release_upload(uuid, text) from public, anon, authenticated;
grant execute on function public.support_reserve_upload(uuid, text, bigint, bigint) to service_role;
grant execute on function public.support_release_upload(uuid, text) to service_role;

-- EXPLAIN on live (no ANALYZE), checked 2026-12-10:
--   reservations by user: support_upload_reservations_user_expires_idx
--   objects by path and by user prefix: storage.objects (bucket_id, name) index
