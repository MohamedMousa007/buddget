-- 0395_support_tickets_v1.sql  (feedback & tickets v1, docs/product/feedback-tickets/DECISIONS.md)
-- Number 0395 is taken on purpose: dev ends at 0389 and claude/admin-notify-roles adds migrations in parallel (0390-0394).
--
-- ADDITIVE ONLY. The live database still serves main's code and installed native builds, so nothing existing changes shape:
-- support_submit keeps its signature, no trigger blocks direct status writes, `pending` keeps its name.
--   * status gains `in_progress`; columns for reopen count, who closed, SLA clock (started, paused), triage suggestion.
--   * support_ticket_events (history) and support_ticket_assignees (collaborators).
--   * support_transition: the one place a status changes (mirrors src/lib/support/transitions.ts).
--   * support_assign: owner / collaborator / remove. Permissions are checked by the route (src/lib/support/assignment.ts);
--     the function checks the target is active staff and keeps the event trail.
--   * support_set_priority, support_submit_v2 (created at `normal` with a suggestion), support_attachment_usage (quota).
--   * bucket support-attachments: 25 MB backstop and short videos (SPEC 3.8).
--
-- Grants (0315/0316): RLS on, no policies, nothing for anon/authenticated on the new tables; every new function is
-- SECURITY DEFINER with search_path pinned and EXECUTE for service_role only.
--
-- PRE-CHECK (read only): select status, count(*) from public.support_tickets group by 1;   -- 2026-12-10: resolved 3, closed 1
-- AFTER APPLY: regenerate database.types.ts, get_advisors, EXPLAIN (no ANALYZE) the queries listed at the end.
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0395_rollback.sql

-- 1. Tickets ----------------------------------------------------------------------------------------------------------
alter table public.support_tickets drop constraint if exists support_tickets_status_check;
alter table public.support_tickets add constraint support_tickets_status_check
  check (status in ('open', 'in_progress', 'pending', 'resolved', 'closed'));

alter table public.support_tickets
  add column if not exists reopen_count smallint not null default 0,
  add column if not exists closed_by text check (closed_by in ('user', 'staff', 'system')),
  add column if not exists sla_started_at timestamptz,
  add column if not exists sla_paused_at timestamptz,
  add column if not exists sla_paused_seconds integer not null default 0,
  add column if not exists priority_suggested text check (priority_suggested in ('low', 'normal', 'high', 'urgent')),
  add column if not exists priority_reasons text[] not null default '{}';

update public.support_tickets set sla_started_at = created_at where sla_started_at is null;

-- The needs-reply queue now includes in_progress (a user can speak while the team works on it).
drop index if exists public.support_tickets_needs_reply_idx;
create index if not exists support_tickets_needs_reply_idx on public.support_tickets (last_message_at)
  where status in ('open', 'in_progress', 'pending') and last_message_from = 'user';
-- "Needs triage": a suggestion nobody accepted yet.
create index if not exists support_tickets_suggested_idx on public.support_tickets (created_at desc)
  where priority_suggested is not null;
-- "Stale": waiting on the user or resolved for a week, until the follow-up crons ship. Two partial indexes so the desk's
-- or(and(status=pending, last_message_at<x), and(status=resolved, resolved_at<x)) is a BitmapOr, never a scan.
create index if not exists support_tickets_stale_pending_idx on public.support_tickets (last_message_at) where status = 'pending';
create index if not exists support_tickets_stale_resolved_idx on public.support_tickets (resolved_at) where status = 'resolved';
-- The Linear webhook and "Link existing" look tickets up by issue identifier.
create index if not exists support_tickets_linear_idx on public.support_tickets (linear_issue_id)
  where linear_issue_id is not null;

-- 2. History ----------------------------------------------------------------------------------------------------------
create table if not exists public.support_ticket_events (
  id             bigint generated always as identity primary key,
  ticket_id      uuid not null references public.support_tickets (id) on delete cascade,
  kind           text not null check (kind in ('created', 'status', 'reopened', 'assigned', 'priority', 'linked')),
  from_value     text check (char_length(from_value) <= 80),
  to_value       text check (char_length(to_value) <= 80),
  actor_type     text not null check (actor_type in ('user', 'staff', 'system')),
  actor_staff_id uuid references public.admin_staff (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index if not exists support_ticket_events_ticket_idx on public.support_ticket_events (ticket_id, created_at);
create index if not exists support_ticket_events_staff_idx on public.support_ticket_events (actor_staff_id) where actor_staff_id is not null;
alter table public.support_ticket_events enable row level security;
revoke all on public.support_ticket_events from public, anon, authenticated;
grant select, insert on public.support_ticket_events to service_role;

-- 3. Collaborators (the owner stays in support_tickets.assignee_id) -----------------------------------------------------
create table if not exists public.support_ticket_assignees (
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  staff_id  uuid not null references public.admin_staff (id) on delete cascade,
  added_by  uuid references public.admin_staff (id) on delete set null,
  added_at  timestamptz not null default now(),
  primary key (ticket_id, staff_id)
);
create index if not exists support_ticket_assignees_staff_idx on public.support_ticket_assignees (staff_id);
create index if not exists support_ticket_assignees_added_by_idx on public.support_ticket_assignees (added_by) where added_by is not null;
alter table public.support_ticket_assignees enable row level security;
revoke all on public.support_ticket_assignees from public, anon, authenticated;
grant select, insert, delete on public.support_ticket_assignees to service_role;

-- 4. SLA hours (mirrors SLA_HOURS in src/lib/support/sla.ts) -----------------------------------------------------------
create or replace function public.support_sla_hours(p_priority text, p_which text)
returns integer language sql immutable set search_path = public, pg_temp as $$
  select case p_which
    when 'first' then case p_priority when 'urgent' then 4 when 'high' then 8 when 'low' then 48 else 24 end
    else case p_priority when 'urgent' then 24 when 'high' then 72 when 'low' then 240 else 120 end
  end
$$;

-- 5. Transition -------------------------------------------------------------------------------------------------------
-- Allowed moves (same table as TRANSITIONS in src/lib/support/transitions.ts):
--   staff/system: open->in_progress|pending|resolved|closed, in_progress->open|pending|resolved|closed,
--                 pending->open|in_progress|resolved|closed, resolved->open|in_progress|closed, closed->open
--   user:         pending->open, resolved->open (reopen, at most 3 times), open|in_progress|pending|resolved->closed
-- Moving to the current status is a no-op that returns the row. A user acting on someone else's ticket gets not_found.
-- Leaving `pending` adds the time spent waiting on the user to the resolution clock; a reopen restarts the clock.
create or replace function public.support_transition(p_ticket uuid, p_to text, p_actor_type text, p_actor_user uuid, p_staff uuid)
returns setof public.support_tickets
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  t public.support_tickets;
  old_status text;
  ok boolean;
  reopening boolean;
  paused int := 0;
begin
  if p_actor_type not in ('user', 'staff', 'system') then raise exception 'invalid_actor'; end if;
  select * into t from public.support_tickets where id = p_ticket for update;
  if not found or (p_actor_type = 'user' and (p_actor_user is null or t.user_id is distinct from p_actor_user)) then
    raise exception 'not_found';
  end if;
  if t.status = p_to then return next t; return; end if;
  old_status := t.status;

  ok := case
    when p_actor_type = 'user' then
      (old_status = 'pending' and p_to = 'open') or (old_status = 'resolved' and p_to = 'open')
      or (old_status in ('open', 'in_progress', 'pending', 'resolved') and p_to = 'closed')
    else
      (old_status = 'open' and p_to in ('in_progress', 'pending', 'resolved', 'closed'))
      or (old_status = 'in_progress' and p_to in ('open', 'pending', 'resolved', 'closed'))
      or (old_status = 'pending' and p_to in ('open', 'in_progress', 'resolved', 'closed'))
      or (old_status = 'resolved' and p_to in ('open', 'in_progress', 'closed'))
      or (old_status = 'closed' and p_to = 'open')
  end;
  if not ok then raise exception 'invalid_transition'; end if;

  reopening := old_status in ('resolved', 'closed') and p_to in ('open', 'in_progress');
  if reopening and p_actor_type = 'user' and t.reopen_count >= 3 then raise exception 'reopen_limit'; end if;
  if old_status = 'pending' and t.sla_paused_at is not null then
    paused := greatest(0, extract(epoch from now() - t.sla_paused_at))::int;
  end if;

  update public.support_tickets s set
    status = p_to,
    resolved_at = case when p_to = 'resolved' then now() when p_to = 'closed' then coalesce(s.resolved_at, now()) else null end,
    closed_by = case when p_to = 'closed' then p_actor_type else null end,
    reopen_count = s.reopen_count + case when reopening then 1 else 0 end,
    sla_started_at = case when reopening then now() else coalesce(s.sla_started_at, s.created_at) end,
    sla_paused_seconds = case when reopening then 0 else s.sla_paused_seconds + paused end,
    sla_paused_at = case when p_to = 'pending' then now() else null end,
    sla_resolution_due = case
      when reopening then now() + make_interval(hours => public.support_sla_hours(s.priority, 'resolution'))
      else s.sla_resolution_due + make_interval(secs => paused) end
  where s.id = p_ticket
  returning * into t;

  insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
  values (p_ticket, case when reopening then 'reopened' else 'status' end, old_status, p_to, p_actor_type, p_staff);
  return next t;
end $$;

-- 6. Priority ---------------------------------------------------------------------------------------------------------
-- Recomputes both due times from the clock start (+ time spent waiting on the user). p_accept clears the suggestion.
create or replace function public.support_set_priority(p_ticket uuid, p_priority text, p_staff uuid, p_accept boolean)
returns setof public.support_tickets
language plpgsql security definer set search_path = public, pg_temp as $$
declare t public.support_tickets; old text;
begin
  if p_priority not in ('low', 'normal', 'high', 'urgent') then raise exception 'invalid_priority'; end if;
  select priority into old from public.support_tickets where id = p_ticket for update;
  if not found then raise exception 'not_found'; end if;
  update public.support_tickets s set
    priority = p_priority,
    priority_suggested = case when p_accept or s.priority_suggested = p_priority then null else s.priority_suggested end,
    sla_first_response_due = coalesce(s.sla_started_at, s.created_at) + make_interval(hours => public.support_sla_hours(p_priority, 'first')),
    sla_resolution_due = coalesce(s.sla_started_at, s.created_at) + make_interval(hours => public.support_sla_hours(p_priority, 'resolution'))
                         + make_interval(secs => s.sla_paused_seconds)
  where s.id = p_ticket
  returning * into t;
  if old is distinct from p_priority then
    insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
    values (p_ticket, 'priority', old, p_priority, 'staff', p_staff);
  end if;
  return next t;
end $$;

-- 7. Assignment -------------------------------------------------------------------------------------------------------
-- p_role: 'owner' (null target = unassign; the previous owner stays on as a collaborator), 'collaborator', 'remove'.
-- Returns the staff id that was newly added (to notify), or null.
create or replace function public.support_assign(p_ticket uuid, p_target uuid, p_role text, p_actor uuid)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare prev uuid; added uuid := null; n int;
begin
  if p_role not in ('owner', 'collaborator', 'remove') then raise exception 'invalid_role'; end if;
  if p_role <> 'remove' and p_target is not null
     and not exists (select 1 from public.admin_staff where id = p_target and status = 'active') then
    raise exception 'inactive_staff';
  end if;
  select assignee_id into prev from public.support_tickets where id = p_ticket for update;
  if not found then raise exception 'not_found'; end if;

  if p_role = 'owner' then
    if prev is not distinct from p_target then return null; end if;
    update public.support_tickets set assignee_id = p_target where id = p_ticket;
    if p_target is not null then
      delete from public.support_ticket_assignees where ticket_id = p_ticket and staff_id = p_target;
      added := p_target;
    end if;
    if prev is not null then
      insert into public.support_ticket_assignees (ticket_id, staff_id, added_by) values (p_ticket, prev, p_actor) on conflict do nothing;
    end if;
    insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
    values (p_ticket, 'assigned', 'owner:' || coalesce(prev::text, 'none'), 'owner:' || coalesce(p_target::text, 'none'), 'staff', p_actor);
  elsif p_role = 'collaborator' then
    if p_target is null or p_target is not distinct from prev then return null; end if;
    insert into public.support_ticket_assignees (ticket_id, staff_id, added_by) values (p_ticket, p_target, p_actor) on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then
      added := p_target;
      insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
      values (p_ticket, 'assigned', null, 'collaborator:' || p_target::text, 'staff', p_actor);
    end if;
  else
    delete from public.support_ticket_assignees where ticket_id = p_ticket and staff_id = p_target;
    get diagnostics n = row_count;
    if n > 0 then
      insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
      values (p_ticket, 'assigned', 'collaborator:' || p_target::text, 'none', 'staff', p_actor);
    end if;
  end if;
  return added;
end $$;

-- 8. Submit v2: created at `normal`, the rules' suggestion kept beside it (never applied silently) ------------------------
create or replace function public.support_submit_v2(
  p_user uuid, p_email text, p_kind text, p_subject text, p_body text, p_area text, p_severity text, p_state text,
  p_confidence real, p_platform text, p_version text, p_context jsonb, p_suggested text, p_reasons text[])
returns table (ticket_id uuid, ticket_number bigint)
language plpgsql security definer set search_path = public, pg_temp as $$
declare t_id uuid; t_no bigint; cat text;
begin
  cat := case p_kind when 'bug' then 'bug' when 'feature' then 'feature' when 'billing' then 'billing' when 'account' then 'account'
                     when 'support' then 'general' else 'other' end;
  insert into public.support_tickets (user_id, requester_email, subject, category, priority, source, kind, area, severity, triage_state,
                               triage_confidence, app_version, platform, context, sla_started_at, sla_first_response_due, sla_resolution_due,
                               priority_suggested, priority_reasons)
  values (p_user, nullif(p_email, ''), left(p_subject, 200), cat, 'normal', 'in_app', p_kind, nullif(p_area, ''), p_severity, p_state,
          p_confidence, nullif(p_version, ''), nullif(p_platform, ''), coalesce(p_context, '{}'::jsonb), now(),
          now() + make_interval(hours => public.support_sla_hours('normal', 'first')),
          now() + make_interval(hours => public.support_sla_hours('normal', 'resolution')),
          case when p_suggested in ('low', 'high', 'urgent') then p_suggested end, coalesce(p_reasons[1:5], '{}'))
  returning support_tickets.id, support_tickets.number into t_id, t_no;
  insert into public.support_ticket_messages (ticket_id, author_type, author_label, body) values (t_id, 'user', 'Customer', left(p_body, 10000));
  insert into public.support_ticket_events (ticket_id, kind, to_value, actor_type) values (t_id, 'created', 'open', 'user');
  return query select t_id, t_no;
end $$;

-- 9. Upload quota: bytes a user stored in the bucket over the last 30 days (index: bucket_id, name COLLATE "C") ---------
create or replace function public.support_attachment_usage(p_uid uuid)
returns bigint language sql stable security definer set search_path = public, storage, pg_temp as $$
  select coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id = 'support-attachments'
    and o.name collate "C" >= p_uid::text || '/' and o.name collate "C" < p_uid::text || '0'
    and o.created_at > now() - interval '30 days'
$$;

revoke all on function public.support_sla_hours(text, text) from public, anon, authenticated;
revoke all on function public.support_transition(uuid, text, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.support_set_priority(uuid, text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.support_assign(uuid, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.support_submit_v2(uuid, text, text, text, text, text, text, text, real, text, text, jsonb, text, text[]) from public, anon, authenticated;
revoke all on function public.support_attachment_usage(uuid) from public, anon, authenticated;
grant execute on function public.support_sla_hours(text, text) to service_role;
grant execute on function public.support_transition(uuid, text, text, uuid, uuid) to service_role;
grant execute on function public.support_set_priority(uuid, text, uuid, boolean) to service_role;
grant execute on function public.support_assign(uuid, uuid, text, uuid) to service_role;
grant execute on function public.support_submit_v2(uuid, text, text, text, text, text, text, text, real, text, text, jsonb, text, text[]) to service_role;
grant execute on function public.support_attachment_usage(uuid) to service_role;

-- 10. Bucket: images (5 MB enforced per type by the route) and short videos up to 25 MB --------------------------------
update storage.buckets
   set file_size_limit = 26214400,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime', 'video/webm']
 where id = 'support-attachments';

-- EXPLAIN on live (no ANALYZE):
--   select id from public.support_tickets where priority_suggested is not null order by created_at desc limit 200;
--   select id from public.support_tickets where (status = 'pending' and last_message_at < now() - interval '7 days') or (status = 'resolved' and resolved_at < now() - interval '7 days') limit 200;
--   select id from public.support_tickets where linear_issue_id = 'BUD-1';
--   select id, kind from public.support_ticket_events where ticket_id = '<uuid>' order by created_at limit 200;
--   select ticket_id from public.support_ticket_assignees where staff_id = '<uuid>';
--   select public.support_attachment_usage('<uuid>');
