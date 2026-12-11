-- 0390_admin_notify_todos.sql  (admin notifications, to-dos and roles; docs/product/admin-notifications-roles, PR #216)
-- Tables: admin_todos (one open to-do per source), admin_notification_deliveries (one row per staff/channel/step,
-- idempotent), admin_notify_routes (role x event, push/email; seeded on for every role and event, and a missing row
-- also means "on", so new roles and future events never go silent).
-- admin_staff gains notify_email (owner-only write, enforced in the API) and denied_permissions (per-member denies,
-- blocked on the owner row by admin_guard_owner). admin_roles gains color. No quiet hours (DECISIONS Q2).
-- admin_notify_tick() runs every 5 minutes: it does nothing at all unless platform_settings.admin_notify_enabled is
-- true; then it raises to-dos from the source tables (bounded by recency, LIMIT 500 each, deduped), auto-closes
-- resolved ones, wakes snoozed ones, unassigns suspended assignees, and calls /api/cron/admin-notify only when a
-- reminder is due (or, in the first 5 minutes of an hour, when digest email is queued). Titles are fixed text plus a
-- ticket number: no subject, crash title, lead name or amount is copied (PII-free by construction).
-- The event keys, severities and due times mirror src/lib/admin/notifyEvents.ts.
--
-- Grants (0315/0316): RLS on, no policies, nothing for anon/authenticated, service_role only. Functions: EXECUTE for
-- service_role only.
-- PRE-CHECK (read only): select to_regclass('public.admin_todos');  -- null before this runs
-- AFTER APPLY: splice database.types.ts, get_advisors, EXPLAIN the scans (notes in the PR).
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0390_rollback.sql

-- 1. Tables -------------------------------------------------------------------------------------------------------
create table if not exists public.admin_todos (
  id                uuid primary key default gen_random_uuid(),
  number            bigint generated always as identity unique,
  event_key         text not null check (char_length(event_key) <= 64),
  dedupe_key        text not null check (char_length(dedupe_key) <= 200),
  source_gen        text not null default '' check (char_length(source_gen) <= 40),
  source_type       text check (char_length(source_type) <= 40),
  source_id         text check (char_length(source_id) <= 100),
  source_uuid       uuid generated always as (case when source_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then source_id::uuid end) stored,
  source_num        bigint generated always as (case when source_id ~ '^[0-9]{1,18}$' then source_id::bigint end) stored,
  ref_number        bigint,
  title             text not null check (char_length(title) <= 160),
  body              text check (char_length(body) <= 500),
  severity          text not null check (severity in ('urgent','high','normal','low')),
  status            text not null default 'open' check (status in ('open','snoozed','done','auto_closed','dismissed')),
  assignee_staff_id uuid references public.admin_staff(id) on delete set null,
  created_by        uuid references public.admin_staff(id) on delete set null,
  due_at            timestamptz not null,
  next_remind_at    timestamptz,
  last_notified_at  timestamptz,
  remind_count      smallint not null default 0,
  escalated_at      timestamptz,
  escalated_count   smallint,
  backup_escalated_at timestamptz,
  snoozed_until     timestamptz,
  snooze_reason     text check (char_length(snooze_reason) <= 300),
  closed_at         timestamptz,
  closed_by         uuid references public.admin_staff(id) on delete set null,
  close_reason      text check (char_length(close_reason) <= 500),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create unique index if not exists admin_todos_open_dedupe on public.admin_todos (dedupe_key) where status in ('open','snoozed');
create index if not exists admin_todos_dedupe_gen on public.admin_todos (dedupe_key, source_gen);
create index if not exists admin_todos_due_remind on public.admin_todos (next_remind_at) where status = 'open';
create index if not exists admin_todos_snoozed on public.admin_todos (snoozed_until) where status = 'snoozed';
create index if not exists admin_todos_open_source on public.admin_todos (source_type, event_key) where status in ('open','snoozed');
create index if not exists admin_todos_assignee on public.admin_todos (assignee_staff_id, created_at desc) where status in ('open','snoozed');
create index if not exists admin_todos_list on public.admin_todos (status, created_at desc, id);
create index if not exists admin_todos_created_by on public.admin_todos (created_by);
create index if not exists admin_todos_closed_by on public.admin_todos (closed_by);
create index if not exists admin_todos_closed_at on public.admin_todos (closed_at) where status in ('done','auto_closed','dismissed');

create table if not exists public.admin_notification_deliveries (
  id         bigint generated always as identity primary key,
  todo_id    uuid not null references public.admin_todos(id) on delete cascade,
  staff_id   uuid not null references public.admin_staff(id) on delete cascade,
  channel    text not null check (channel in ('push','email')),
  step       smallint not null,  -- 0 raised, n reminder n, -1 escalation to the owner, -2 escalation to the backup role
  status     text not null default 'queued' check (status in ('queued','sent','failed','skipped','digested')),
  detail     text check (char_length(detail) <= 120),  -- error code, skip reason or digest batch id; never content
  created_at timestamptz not null default now(),
  sent_at    timestamptz,
  unique (todo_id, staff_id, channel, step)
);
create index if not exists admin_notif_deliv_staff on public.admin_notification_deliveries (staff_id, created_at desc);
create index if not exists admin_notif_deliv_queued on public.admin_notification_deliveries (created_at) where status = 'queued';
create index if not exists admin_notif_deliv_created on public.admin_notification_deliveries (created_at);

create table if not exists public.admin_notify_routes (
  event_key  text not null check (char_length(event_key) <= 64),
  role_key   text not null references public.admin_roles(key) on update cascade on delete cascade,
  push       boolean not null default true,
  email      boolean not null default true,
  updated_by uuid references public.admin_staff(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (event_key, role_key)
);
create index if not exists admin_notify_routes_role on public.admin_notify_routes (role_key);
create index if not exists admin_notify_routes_updated_by on public.admin_notify_routes (updated_by);

alter table public.admin_todos enable row level security;
alter table public.admin_notification_deliveries enable row level security;
alter table public.admin_notify_routes enable row level security;
revoke all on public.admin_todos, public.admin_notification_deliveries, public.admin_notify_routes from public, anon, authenticated;
grant select, insert, update, delete on public.admin_todos, public.admin_notification_deliveries, public.admin_notify_routes to service_role;

-- 2. Staff and role columns -------------------------------------------------------------------------------------
alter table public.admin_staff
  add column if not exists notify_email boolean not null default true,
  add column if not exists denied_permissions text[] not null default '{}';
alter table public.admin_roles add column if not exists color text check (color is null or color ~ '^cat-[1-6]$');

-- The owner row stays immutable; denied_permissions joins the guarded columns (notify_email stays writable).
create or replace function public.admin_guard_owner() returns trigger
language plpgsql set search_path to 'public', 'pg_temp' as $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.role_key = 'owner' THEN RAISE EXCEPTION 'The owner account cannot be removed'; END IF;
    RETURN OLD;
  END IF;
  IF NEW.role_key = 'owner' AND lower(NEW.email) <> 'm.mousaofficial@gmail.com' THEN
    RAISE EXCEPTION 'Only m.mousaofficial@gmail.com can hold the owner role';
  END IF;
  IF TG_OP = 'INSERT' AND NEW.role_key = 'owner' AND NEW.denied_permissions <> '{}' THEN
    RAISE EXCEPTION 'The owner account is immutable';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.role_key = 'owner' THEN
    IF NEW.role_key <> 'owner' OR NEW.status <> 'active' OR lower(NEW.email) <> lower(OLD.email)
       OR NEW.extra_permissions <> OLD.extra_permissions
       OR NEW.denied_permissions <> OLD.denied_permissions
       OR (OLD.user_id IS NOT NULL AND NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
      RAISE EXCEPTION 'The owner account is immutable';
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- todos.create for every system role (the owner holds '*'). notify.routing and roles.manage are seeded into no role.
update public.admin_roles set permissions = array_append(permissions, 'todos.create')
where is_system and key <> 'owner' and not ('todos.create' = any(permissions));

-- 3. Settings and route seed (DECISIONS Q1: every role gets every event) -------------------------------------------
insert into public.platform_settings (key, value) values
  ('admin_notify_enabled', 'false'::jsonb),
  ('admin_notify_escalation_backup_role', '"admin"'::jsonb)
on conflict (key) do nothing;

insert into public.admin_notify_routes (event_key, role_key)
select e, r.key
from public.admin_roles r
cross join unnest(array['support.ticket_new','support.unassigned','support.awaiting_reply','feedback.new','crash.new',
  'ai.model_alert','ops.cron_stale','ops.pg_cron_failed','billing.webhook_stuck','sms.template_quarantined',
  'sms.pattern_review','access.financial_request','leads.contact','staff.access_review','manual']) e
on conflict do nothing;

-- 4. Source-side partial indexes for the scans ------------------------------------------------------------------
create index if not exists support_tickets_new_unanswered on public.support_tickets (created_at) where first_response_at is null and status in ('open','pending');
create index if not exists support_tickets_unassigned_open on public.support_tickets (created_at) where assignee_id is null and status in ('open','pending');
create index if not exists support_tickets_feedback_hidden on public.support_tickets (created_at) where category = 'feature' and board_state = 'hidden' and status in ('open','pending');
create index if not exists client_crashes_new_idx on public.client_crashes (last_seen) where status = 'new';
create index if not exists billing_events_received on public.billing_events (received_at) where outcome = 'received';
create index if not exists sms_templates_quarantined_idx on public.sms_tracking_templates_ai (quarantined_at) where status = 'quarantined';
create index if not exists sms_pattern_reviews_pending_idx on public.sms_pattern_reviews (created_at) where status = 'pending';

-- 5. The tick ---------------------------------------------------------------------------------------------------
create or replace function public.admin_notify_tick() returns boolean
language plpgsql security definer set search_path to 'public', 'extensions', 'pg_temp' as $$
DECLARE
  v_last timestamptz;
  v_quarter text := to_char(now() at time zone 'Africa/Cairo', 'YYYY"Q"Q');
BEGIN
  IF (SELECT value FROM platform_settings WHERE key = 'admin_notify_enabled') IS DISTINCT FROM 'true'::jsonb THEN RETURN false; END IF;
  PERFORM set_config('statement_timeout', '10s', true);
  IF NOT pg_try_advisory_xact_lock(hashtext('admin_notify_tick')) THEN RETURN false; END IF;

  -- Raise. Each scan reads a partial index or a recency window, skips sources that already had a to-do in this
  -- generation (so a to-do closed by hand is not raised again), and ignores a source that already has an open one.
  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, ref_number, title, severity, due_at, next_remind_at)
  SELECT 'support.ticket_new', 'support.ticket_new:' || s.id, '', 'support_ticket', s.id::text, s.number, 'New support ticket #' || s.number,
         CASE s.priority WHEN 'urgent' THEN 'urgent' WHEN 'high' THEN 'high' ELSE 'normal' END, now() + interval '4 hours', now()
  FROM support_tickets s
  WHERE s.first_response_at IS NULL AND s.status IN ('open','pending') AND s.created_at > now() - interval '14 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'support.ticket_new:' || s.id AND t.source_gen = '')
  ORDER BY s.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, ref_number, title, severity, due_at, next_remind_at)
  SELECT 'support.unassigned', 'support.unassigned:' || s.id, '', 'support_ticket', s.id::text, s.number, 'Ticket #' || s.number || ' has no owner',
         'high', now() + interval '2 hours', now()
  FROM support_tickets s
  WHERE s.assignee_id IS NULL AND s.status IN ('open','pending') AND s.created_at < now() - interval '4 hours' AND s.created_at > now() - interval '14 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'support.unassigned:' || s.id AND t.source_gen = '')
  ORDER BY s.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, ref_number, title, severity, due_at, next_remind_at)
  SELECT 'support.awaiting_reply', 'support.awaiting_reply:' || s.id, extract(epoch FROM s.last_message_at)::bigint::text, 'support_ticket', s.id::text, s.number,
         'Ticket #' || s.number || ' waiting for a reply', 'high', now() + interval '4 hours', now()
  FROM support_tickets s
  WHERE s.status IN ('open','pending') AND s.last_message_from = 'user'
    AND s.last_message_at < now() - interval '8 hours' AND s.last_message_at > now() - interval '14 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'support.awaiting_reply:' || s.id AND t.source_gen = extract(epoch FROM s.last_message_at)::bigint::text)
  ORDER BY s.last_message_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, ref_number, title, severity, due_at, next_remind_at)
  SELECT 'feedback.new', 'feedback.new:' || s.id, '', 'support_ticket', s.id::text, s.number, 'New feature request #' || s.number,
         'low', now() + interval '72 hours', now()
  FROM support_tickets s
  WHERE s.category = 'feature' AND s.board_state = 'hidden' AND s.status IN ('open','pending') AND s.created_at > now() - interval '14 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'feedback.new:' || s.id AND t.source_gen = '')
  ORDER BY s.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'crash.new', 'crash.new:' || c.id, coalesce(extract(epoch FROM c.resolved_at)::bigint::text, ''), 'client_crash', c.id::text,
         'New app crash', 'high', now() + interval '24 hours', now()
  FROM client_crashes c
  WHERE c.status = 'new' AND c.last_seen > now() - interval '7 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'crash.new:' || c.id AND t.source_gen = coalesce(extract(epoch FROM c.resolved_at)::bigint::text, ''))
  ORDER BY c.last_seen LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'ai.model_alert', 'ai.model_alert:' || a.id, 'ai_model_alert', a.id::text, 'AI model alert', 'urgent', now() + interval '4 hours', now()
  FROM ai_model_alerts a
  WHERE a.alert_date >= current_date - 2
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'ai.model_alert:' || a.id AND t.source_gen = '')
  ORDER BY a.alert_date LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  -- The notification cron writes its last run here; past 36h it has stopped (cronHealth.ts CRON_STALE_SECONDS).
  v_last := (SELECT (value ->> 'at')::timestamptz FROM platform_settings WHERE key = 'notification_cron_last_run');
  IF v_last IS NULL OR v_last < now() - interval '36 hours' THEN
    INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
    VALUES ('ops.cron_stale', 'ops.cron_stale', 'cron', 'notifications', 'Notification cron is stale', 'urgent', now() + interval '2 hours', now())
    ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;
  ELSE
    UPDATE admin_todos SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
    WHERE status IN ('open','snoozed') AND source_type = 'cron' AND event_key = 'ops.cron_stale';
  END IF;

  -- cron.job_run_details is trimmed to 3 days (cron-log-trim) and has no time index, so it is read once an hour.
  IF extract(minute FROM now()) < 5 THEN
    INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, title, severity, due_at, next_remind_at)
    SELECT DISTINCT ON (j.jobname) 'ops.pg_cron_failed', 'ops.pg_cron_failed:' || j.jobname, to_char(current_date, 'YYYY-MM-DD'), 'pg_cron', left(j.jobname, 100),
           'A scheduled job failed', 'high', now() + interval '4 hours', now()
    FROM cron.job_run_details d JOIN cron.job j ON j.jobid = d.jobid
    WHERE d.status = 'failed' AND d.end_time > now() - interval '65 minutes'
      AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'ops.pg_cron_failed:' || j.jobname AND t.source_gen = to_char(current_date, 'YYYY-MM-DD'))
    ORDER BY j.jobname
    ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;
  END IF;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'billing.webhook_stuck', 'billing.webhook_stuck:' || b.id, 'billing_event', b.id::text, 'Payment webhook stuck', 'urgent', now() + interval '2 hours', now()
  FROM billing_events b
  WHERE b.outcome = 'received' AND b.received_at < now() - interval '1 hour' AND b.received_at > now() - interval '7 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'billing.webhook_stuck:' || b.id AND t.source_gen = '')
  ORDER BY b.received_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'sms.template_quarantined', 'sms.template_quarantined:' || m.id, extract(epoch FROM m.quarantined_at)::bigint::text, 'sms_template', m.id::text,
         'SMS template quarantined', 'normal', now() + interval '48 hours', now()
  FROM sms_tracking_templates_ai m
  WHERE m.status = 'quarantined' AND m.quarantined_at > now() - interval '30 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'sms.template_quarantined:' || m.id AND t.source_gen = extract(epoch FROM m.quarantined_at)::bigint::text)
  ORDER BY m.quarantined_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'sms.pattern_review', 'sms.pattern_review:' || r.id, 'sms_pattern_review', r.id::text, 'SMS pattern review due', 'normal', now() + interval '72 hours', now()
  FROM sms_pattern_reviews r
  WHERE r.status = 'pending' AND r.created_at > now() - interval '30 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'sms.pattern_review:' || r.id AND t.source_gen = '')
  ORDER BY r.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  -- Never auto-denied or expired (DECISIONS Q6): it stays open and reminds the owner until he decides.
  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'access.financial_request', 'access.financial_request:' || g.id, 'access_grant', g.id::text, 'Financial access request', 'urgent', now() + interval '1 hour', now()
  FROM admin_access_grants g
  WHERE g.approved_at IS NULL AND g.denied_at IS NULL AND g.revoked_at IS NULL AND g.requested_at > now() - interval '30 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'access.financial_request:' || g.id AND t.source_gen = '')
  ORDER BY g.requested_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'leads.contact', 'leads.contact:' || l.id, 'site_lead', l.id::text, 'New website contact message', 'low', now() + interval '72 hours', now()
  FROM site_leads l
  WHERE l.created_at > now() - interval '7 days' AND l.kind = 'contact'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'leads.contact:' || l.id AND t.source_gen = '')
  ORDER BY l.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'staff.access_review', 'staff.access_review', v_quarter, 'access_review', v_quarter, 'Quarterly access review due', 'normal', now() + interval '7 days', now()
  WHERE NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'staff.access_review' AND t.source_gen = v_quarter)
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  -- Auto-close: one set-based UPDATE per source type, driven by the open to-dos (partial index).
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM support_tickets s
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'support_ticket' AND s.id = t.source_uuid
    AND (s.status IN ('resolved','closed')
      OR (t.event_key = 'support.ticket_new' AND s.first_response_at IS NOT NULL)
      OR (t.event_key = 'support.unassigned' AND s.assignee_id IS NOT NULL)
      OR (t.event_key = 'support.awaiting_reply' AND s.last_message_from = 'staff')
      OR (t.event_key = 'feedback.new' AND s.board_state <> 'hidden'));
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM client_crashes c
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'client_crash' AND c.id = t.source_uuid AND c.status <> 'new';
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM billing_events b
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'billing_event' AND b.id = t.source_num AND b.outcome <> 'received';
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM sms_tracking_templates_ai m
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'sms_template' AND m.id = t.source_uuid AND m.status <> 'quarantined';
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM sms_pattern_reviews r
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'sms_pattern_review' AND r.id = t.source_uuid AND r.status <> 'pending';
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM admin_access_grants g
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'access_grant' AND g.id = t.source_uuid
    AND (g.approved_at IS NOT NULL OR g.denied_at IS NOT NULL OR g.revoked_at IS NOT NULL);

  -- Wake snoozed items; return items held by a suspended teammate to Unclaimed (anti-limbo rule 3).
  UPDATE admin_todos SET status = 'open', snoozed_until = NULL, next_remind_at = now(), updated_at = now()
  WHERE status = 'snoozed' AND snoozed_until <= now();
  UPDATE admin_todos t SET assignee_staff_id = NULL, next_remind_at = now(), updated_at = now()
  FROM admin_staff s
  WHERE t.status IN ('open','snoozed') AND t.assignee_staff_id = s.id AND s.status <> 'active';

  -- Dispatch only when there is something to send.
  IF EXISTS (SELECT 1 FROM admin_todos WHERE status = 'open' AND next_remind_at <= now())
     OR (extract(minute FROM now()) < 5 AND EXISTS (SELECT 1 FROM admin_notification_deliveries WHERE status = 'queued')) THEN
    PERFORM net.http_post(
      url := 'https://my.buddget.app/api/cron/admin-notify',
      headers := jsonb_build_object('Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')),
      timeout_milliseconds := 55000
    );
    RETURN true;
  END IF;
  RETURN false;
END $$;
revoke all on function public.admin_notify_tick() from public, anon, authenticated;
grant execute on function public.admin_notify_tick() to service_role;

-- 6. Set-based writes for the dispatch route (one round trip each) ------------------------------------------------
-- p: [{id, remind_count, next_remind_at, escalated: bool, backup: bool}]
create or replace function public.admin_todos_mark_notified(p jsonb) returns integer
language sql security definer set search_path to 'public', 'pg_temp' as $$
  WITH v AS (
    SELECT (e ->> 'id')::uuid AS id, (e ->> 'remind_count')::smallint AS remind_count, (e ->> 'next_remind_at')::timestamptz AS next_at,
           coalesce((e ->> 'escalated')::boolean, false) AS escalated, coalesce((e ->> 'backup')::boolean, false) AS backup
    FROM jsonb_array_elements(p) e
  ), u AS (
    UPDATE admin_todos t SET
      remind_count = v.remind_count,
      next_remind_at = v.next_at,
      last_notified_at = now(),
      escalated_at = CASE WHEN v.escalated AND t.escalated_at IS NULL THEN now() ELSE t.escalated_at END,
      escalated_count = CASE WHEN v.escalated AND t.escalated_at IS NULL THEN v.remind_count ELSE t.escalated_count END,
      backup_escalated_at = CASE WHEN v.backup AND t.backup_escalated_at IS NULL THEN now() ELSE t.backup_escalated_at END,
      updated_at = now()
    FROM v WHERE t.id = v.id AND t.status = 'open'
    RETURNING 1
  ) SELECT count(*)::int FROM u
$$;
revoke all on function public.admin_todos_mark_notified(jsonb) from public, anon, authenticated;
grant execute on function public.admin_todos_mark_notified(jsonb) to service_role;

-- p: [{id, status, detail}]
create or replace function public.admin_deliveries_mark(p jsonb) returns integer
language sql security definer set search_path to 'public', 'pg_temp' as $$
  WITH v AS (
    SELECT (e ->> 'id')::bigint AS id, e ->> 'status' AS status, left(e ->> 'detail', 120) AS detail FROM jsonb_array_elements(p) e
  ), u AS (
    UPDATE admin_notification_deliveries d SET status = v.status, detail = v.detail,
      sent_at = CASE WHEN v.status IN ('sent','digested') THEN now() ELSE d.sent_at END
    FROM v WHERE d.id = v.id
    RETURNING 1
  ) SELECT count(*)::int FROM u
$$;
revoke all on function public.admin_deliveries_mark(jsonb) from public, anon, authenticated;
grant execute on function public.admin_deliveries_mark(jsonb) to service_role;

-- 7. Retention: closed to-dos after 180 days, deliveries after 90 days, in bounded batches ---------------------------
create or replace function public.admin_notify_retention() returns void
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
BEGIN
  PERFORM set_config('statement_timeout', '20s', true);
  DELETE FROM admin_notification_deliveries WHERE id IN (
    SELECT id FROM admin_notification_deliveries WHERE created_at < now() - interval '90 days' ORDER BY created_at LIMIT 5000);
  DELETE FROM admin_todos WHERE id IN (
    SELECT id FROM admin_todos WHERE status IN ('done','auto_closed','dismissed') AND closed_at < now() - interval '180 days' ORDER BY closed_at LIMIT 5000);
END $$;
revoke all on function public.admin_notify_retention() from public, anon, authenticated;
grant execute on function public.admin_notify_retention() to service_role;

-- 8. Schedules ---------------------------------------------------------------------------------------------------
select cron.unschedule('admin-notify-tick') where exists (select 1 from cron.job where jobname = 'admin-notify-tick');
-- cron-frequency-reason: urgent to-dos have a 1h SLA and an hourly cadence; a 5-minute tick keeps alerts close to
-- real time. When admin_notify_enabled is off it returns at the first statement; an idle tick is a few index probes.
select cron.schedule('admin-notify-tick', '*/5 * * * *', 'SELECT public.admin_notify_tick()');
select cron.unschedule('admin-notify-retention') where exists (select 1 from cron.job where jobname = 'admin-notify-retention');
select cron.schedule('admin-notify-retention', '25 2 * * *', 'SELECT public.admin_notify_retention()');
