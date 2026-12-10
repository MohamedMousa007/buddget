-- Rolled-back test of migration 0402 (support_reserve_upload / support_release_upload).
-- Run on a database that has 0402 applied: the block always ends in an exception, so nothing it writes is kept.
-- 'ALL PASS' as the error message means every assertion held. Proves the arithmetic, expiry, ownership and grants;
-- the per-user advisory lock (parallel calls) is not exercised by a single session.
do $$
declare
  u uuid := (select id from auth.users order by created_at limit 1);
  other uuid := (select id from auth.users order by created_at offset 1 limit 1);
  base bigint;
  q bigint;
begin
  base := (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o
           where o.bucket_id = 'support-attachments' and o.name like u::text || '/%' and o.created_at > now() - interval '30 days');
  q := base + 100;
  assert public.support_reserve_upload(u, u || '/a.jpg', 60, q), 'first reservation fits';
  assert not public.support_reserve_upload(u, u || '/b.jpg', 60, q), 'second one would pass the quota';
  assert public.support_reserve_upload(u, u || '/c.jpg', 40, q), 'exactly at the quota fits';
  perform public.support_release_upload(other, u || '/a.jpg');
  assert (select count(*) from public.support_upload_reservations where user_id = u) = 2, 'another user cannot release it';
  perform public.support_release_upload(u, u || '/a.jpg');
  assert public.support_reserve_upload(u, u || '/b.jpg', 60, q), 'released bytes are free again';
  update public.support_upload_reservations set expires_at = now() - interval '1 second' where path = u || '/c.jpg';
  assert public.support_reserve_upload(u, u || '/d.jpg', 40, q), 'expired reservation no longer counts';
  assert not exists (select 1 from public.support_upload_reservations where path = u || '/c.jpg'), 'expired row purged';
  begin
    perform public.support_reserve_upload(u, other || '/x.jpg', 1, q);
    raise exception 'foreign path accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.support_reserve_upload(u, u || '/z.jpg', 0, q);
    raise exception 'zero bytes accepted';
  exception when sqlstate '22023' then null;
  end;
  assert not has_function_privilege('authenticated', 'public.support_reserve_upload(uuid, text, bigint, bigint)', 'execute'), 'authenticated cannot reserve';
  assert not has_function_privilege('anon', 'public.support_release_upload(uuid, text)', 'execute'), 'anon cannot release';
  assert has_function_privilege('service_role', 'public.support_reserve_upload(uuid, text, bigint, bigint)', 'execute'), 'service_role can reserve';
  assert not has_table_privilege('authenticated', 'public.support_upload_reservations', 'select'), 'table closed to clients';
  raise exception 'ALL PASS';
end $$;
