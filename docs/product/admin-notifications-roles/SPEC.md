# Admin notifications, to-dos and roles: spec

Status: design, no app code. Owner request 2026-12-10 (`docs/qa/prelaunch/PLAN.md`, "Added 2026-12-10", items A and B; item C consumes the interface in section 9).
Mockups: `mockups.html` in this folder.
Tier: deep technical (DB, RLS, crons, push, permissions). Tests are mandatory (section 10). The UI waits for the owner to approve the mockups.

## 0. What exists today (verified on `origin/dev` 05f3b829)

| Area | What is there | Where |
|---|---|---|
| Staff identity | `admin_staff` (id, email, `user_id` → `auth.users`, role_key, `extra_permissions[]`, status, department). Portal sign-in is separate but uses the same Buddgy account, so `user_id` is set when an invite is claimed. One owner row, made immutable by a trigger | `supabase/migrations/0123_admin_portal_core.sql`, `src/lib/server/admin/staff.ts`, `src/app/(app)/admin/accept/page.tsx`, `docs/ADMIN_PORTAL.md` |
| Roles | `admin_roles` (key, name, description, rank, `permissions[]`, is_system). System roles: owner, admin, compliance, engineer, growth, finance, data_ai, product, support_lead, support_agent, viewer. Custom roles can be created. Only the owner can change what a role holds (`editable = canManage && actorIsOwner`) | 0123, 0168, 0206, 0313, `StaffView.tsx` `RolesTab` |
| Permission catalogue | 43 keys in code, `OWNER_ONLY = users.delete, financial.approve`, `resolvePermissions(role, rolePerms, extra)`, rank via `outranks` | `src/lib/admin/permissions.ts` |
| Guards and audit | `guardAdmin`, step-up for dangerous ops, append-only `admin_audit_log` (indexed by target_type/target_id) | `src/lib/server/admin/guard.ts`, `stepUp.ts`, `audit.ts` |
| Team & roles UI | Tabs: Team, Roles & permissions (one wide matrix with roles as columns), Access review, Financial access (owner) | `src/components/features/admin/views/StaffView.tsx` |
| Push | FCM via `firebase-admin`; `push_tokens` (user_id, device_id, token); `user_devices` (is_main, notify, push_permission, revoked_at); `sendNativePush` sends only to the main phone plus phones switched on (`pushTargets`) and masks the content by the user's privacy settings (`maskPush`); dead tokens are cleaned | `src/lib/server/sendNativePush.ts`, `src/lib/devices/policy.ts`, `src/lib/privacy/pushMask.ts`, 0043, 0183, 0213 |
| Push tap routing | A native listener queues taps; `AppShell` routes by `data.kind` (SMS kinds, support ticket, `notification` + `notifType`) | `src/lib/native/pushActionQueue.ts`, `src/components/layout/AppShell.tsx` `SmsPushActionHandler`, `src/lib/notifications/pushRoute.ts` |
| User notifications | `notifications` table + `emitNotification` (dedupe_key, then push) | `src/lib/server/emitNotification.ts`, 0066 |
| Email | Resend via `sendEmail` (templates by scenario, `email_log`, suppression after bounce or complaint, undeliverable-domain guard). The Resend daily quota is shared with sign-in and admin codes | `src/lib/server/email/send.ts`, `suppression.ts`, `src/lib/email/scenarios.ts`, `src/app/api/webhooks/resend/route.ts` |
| Scheduler pattern | pg_cron → a SQL `*_tick()` that checks for due work first, then `net.http_post` to a Next route with the vault `cron_secret` | `0300_db_load_phase_a.sql` (`notifications_tick`) |
| Event sources | `support_tickets` (status, priority, assignee_id, last_message_from/at, board_state); `client_crashes` (status new/acknowledged/resolved, reopen); `ai_model_alerts` (daily per model); `sms_tracking_templates_ai.status = 'quarantined'`; `sms_pattern_reviews`; `admin_access_grants` (pending = approved_at null); `site_leads`; `billing_events.outcome` (stays `received` when apply failed); `integration_outbox` dead rows and the notification-cron age (`cronHealth.ts`); `cron.job_run_details` (kept 3 days) | 0124, 0346, 0174, 0184, 0223, 0342, 0097, 0211, 0164, 0293, 0165, `src/lib/server/cronHealth.ts` |

**What is missing.** No admin is told about anything. Every queue above is pull-only: someone has to open the portal and look. Nothing owns an item, nothing sends a reminder, and nothing escalates.

## 1. Principles

1. **One open to-do per source.** A source (ticket #812, crash X, template Y) has at most one open to-do. Re-raising it is a no-op (a unique partial index on `dedupe_key`).
2. **Closed by the source where possible.** When the source resolves (ticket answered or closed, crash resolved, grant decided), the tick closes the to-do automatically with `close_reason = 'auto'`. A person closes only manual or judgment items.
3. **Nothing waits silently.** Every open to-do has a `next_remind_at`. Reminders continue until it is done, snoozed or auto-closed. After N reminders it escalates to the owner.
4. **PII-free payloads.** Push and email carry no user name, email, amount or message text: only the event title, ticket number, counts and the to-do id. Details open in the portal behind the usual permissions. A unit test enforces this for every catalogue entry.
5. **The catalogues stay in code.** Permissions and event types are typed constants, so a typo fails typecheck. The DB stores only who holds what and where things go.
6. **Reuse first.** `sendNativePush`, `sendEmail`, `admin_audit_log`, `guardAdmin`/step-up, the pg_cron tick pattern, and the admin UI primitives (`Panel`, `DataTable`, `Pill`, `AdminSheet`, `Field`, `SegmentedControl`, `Switch`, `OptionChip`, `Button`, `SelectField`, `Kpi`).

## 2. Event catalogue (`src/lib/admin/notifyEvents.ts`)

Each entry has: `key`, `area` (the permission group it belongs to), `title(vars)` (PII-free), `severity` (urgent | high | normal | low), `dueIn` (the SLA), `viewPermission` (what is needed to open the details), `resolve` (the auto-close rule) and `producer` (how it is raised).

| Key | Raised when | Sev | Due | Auto-closes when | Producer |
|---|---|---|---|---|---|
| `support.ticket_new` | A new ticket (any source) | normal (high if priority high, urgent if urgent) | 4h | First staff reply, or status resolved/closed | tick scan on `support_tickets.created_at` (index exists) |
| `support.unassigned` | Ticket open and unassigned for more than 4h | high | 2h | `assignee_id` set, or closed | tick scan (new partial index `WHERE assignee_id IS NULL AND status IN ('open','pending')`) |
| `support.awaiting_reply` | `last_message_from = 'user'` and no staff reply for more than 8h | high | 4h | Staff reply, or closed | tick scan (partial index on `last_message_at WHERE last_message_from='user'`) |
| `feedback.new` | A ticket with category `feature`, still `board_state = 'hidden'` | low | 72h | Published, or closed | tick scan |
| `crash.new` | `client_crashes` row new or reopened | high | 24h | Status acknowledged/resolved | tick scan on `status='new'` |
| `ai.model_alert` | `ai_model_alerts` row inserted | urgent | 4h | Manual (needs judgement) | tick scan on `alert_date` |
| `ops.cron_stale` | `evaluateCronHealth` reports stale cron, dead outbox rows or a backlog | urgent | 2h | Health becomes ok | the cron route evaluates and raises |
| `ops.pg_cron_failed` | `cron.job_run_details.status = 'failed'` in the last 15 min (deduped per job per day) | high | 4h | Manual | tick scan, bounded by `end_time` |
| `billing.webhook_stuck` | `billing_events.outcome = 'received'` older than 1h | urgent | 2h | outcome becomes applied/stale/ignored | tick scan (partial index `WHERE outcome='received'`) |
| `sms.template_quarantined` | Template status changes to `quarantined` | normal | 48h | Status leaves `quarantined` | tick scan on `quarantined_at` |
| `sms.pattern_review` | A pending `sms_pattern_reviews` row | normal | 72h | Signed off | tick scan |
| `access.financial_request` | `admin_access_grants` pending (`approved_at` null and not revoked) | urgent | 1h | Approved, denied or revoked | tick scan. Routing is forced to holders of `financial.approve` (the owner), whatever the mode |
| `leads.contact` | New `site_leads` row of kind contact | low | 72h | Manual | tick scan |
| `staff.access_review` | Quarterly access review is due (`accessReview.ts`) | normal | 7d | Review confirmed | tick, once a quarter |
| `manual` | An admin creates a to-do (title, assignee, due) | chosen | chosen | Manual | `POST /api/admin/inbox` |

New sources later (webhook failure counters, payment disputes and so on) are one catalogue entry plus one scan. **Needs a producer** (no record today): Resend webhook failures and Sentry webhook errors are only logged to the console. Add a row to `integration_outbox` or a counter first if the owner wants them.

## 3. To-do model

```
open ──assign/claim──▶ open (assignee set)
  │ snooze(until)            │ done / auto-close
  ▼                          ▼
snoozed ──until passes──▶ open        done | auto_closed | dismissed (terminal; reopen → open)
```

- **Owner of a to-do.** It has an `assignee_staff_id` or it is *unclaimed*. Unclaimed items remind everyone routed to that event. Claimed items remind the assignee, and escalations go to the owner and the routed roles.
- **Due.** `due_at = created_at + dueIn`. Past due shows *Overdue* (red Pill) and moves the reminder cadence to the next severity up.
- **Reminders.** Cadence by severity: urgent 1h, high 4h, normal 24h, low 72h. Each reminder sets `remind_count += 1` and `next_remind_at = now() + cadence`.
- **Escalation.** At `remind_count >= 3` (or 2× past due), the to-do is marked `escalated_at` and the owner gets it even when routing would not send it to him. The escalation is sent once, then reminders continue.
- **Snooze.** 1h, 4h, tomorrow 09:00 (Cairo), next week, or a custom time. It needs a reason when the item is urgent. The maximum is 7 days, after which it reopens.
- **Done.** It takes an optional note. It is refused when the source rule says the item is still unresolved (for example, an unanswered ticket): the UI says what is still open.
- **Timeline.** Human actions write `admin_audit_log` rows (`target_type = 'admin_todo'`, actions `todo.assign|claim|snooze|done|reopen|dismiss|comment|create`). System actions (raised, reminded, escalated, auto-closed) are read from `admin_notification_deliveries` plus the to-do's own timestamps. No new timeline table.

## 4. Delivery

**Inbox (portal).** A new top nav item, *Inbox*, visible to every staff member (no permission needed: each person sees only items routed to them, or items whose `viewPermission` they hold). It has a badge count and tabs: Mine, Unclaimed, All open (needs `todos.manage`), Done.

**Push.**
- Mapping: `admin_staff.user_id` → `push_tokens.user_id`. Every staff member has a Buddgy account (`docs/ADMIN_PORTAL.md`: "the portal sign-in *is* the Buddgy sign-in"), so push reaches every phone where they are signed in to the app. A staff row with `user_id` still null (invite not claimed) gets email only, and the settings page shows "No phone linked".
- Decision: admin pushes go to **every non-revoked phone with OS permission granted**, not only the main phone. The owner asked for "phones where they have the app". This is an additive option `audience: 'all_devices'` on `sendNativePush`. The default stays `pushTargets`, so app users are unaffected.
- Masking: admin payloads are PII-free by construction (principle 4), so they bypass `maskPush` through a second additive option, `kind: 'admin'`. Without that, an admin with lock-screen privacy on would see "New notification" for every alert. This is an open question for the owner (Q3).
- Payload: `data = { kind: 'admin_todo', todoId }`, `collapseKey = 'admin:' + todoId` (reminders replace the earlier one). Title: the event title. Body: the severity, the due time and the item number.
- Tap: a new branch in `SmsPushActionHandler` opens `/admin?todo=<id>` inside the app. The portal then asks for its own unlock (biometric or password + code) and opens the to-do. **This needs a native build to take effect**; until then a tap opens the app's last screen.

**Email.**
- A new built-in scenario `admin_alert`, not a security scenario (vars: `title`, `severity`, `due`, `link`, `count`), sent through `sendEmail` with `source: 'system'` and `idempotencyKey = delivery id`. Suppression and the undeliverable-domain guard apply.
- Quota protection: urgent and high go out immediately, at most 1 email per to-do per reminder step. Normal and low are batched into one **hourly digest** per admin. There is a hard cap of 30 admin emails per admin per day; past it, the alerts roll into the next digest, and a counter is shown on the settings page.
- **Opt-out is owner-only.** `admin_staff.notify_email` (default true) can be changed only by the owner (a hard owner check, not a grantable permission). Each change is audited (`staff.notify_email`) with a reason. The staff member's own settings show "Email: on. Ask the owner to turn it off." The owner cannot turn off email for escalations sent to himself (the immediate urgent path always mails the owner).

**Quiet hours (proposed, default off).** Per staff: a start and end hour in their own time zone. During quiet hours, pushes for normal and low items wait until the window ends; urgent items always go through. Email is unaffected (it is already batched). This is an open question (Q2).

## 5. Routing

```
recipients(todo) =
  if event forces routing (access.financial_request)  → holders of the forced permission
  elif routing_mode = 'all'                            → every active staff member          (now)
  else                                                 → staff whose role has a route for todo.event_key
                                                          ∪ staff with a personal route for that event        (later)
  ∪ owner when escalated
  ∩ staff who can open it (holds viewPermission), except when mode = 'all' (see Q1)
channels(staff, todo) = route.push / route.email, then AND notify_email for email, then quiet hours for push
```

- `platform_settings['admin_notify_routing'] = { mode: 'all' | 'by_role' }`, starting as `'all'`. Switching to `by_role` needs `notify.routing` plus step-up and is audited.
- Per-role routes: a matrix of event × role with Push and Email toggles. It is editable in `all` mode too (the routes are saved but inactive), so the owner can prepare them before switching.
- A pure function `resolveRecipients(todo, staff[], routes, mode)` in `src/lib/admin/notifyRouting.ts` is the only place this logic lives, so it is unit-tested in isolation.

## 6. Roles and permissions rework

Goal: full flexibility with a simple UI. The current model already has most of the parts. The rework adds the missing levers and replaces the hard-to-read matrix.

**Model changes (additive):**
1. **Permission groups.** `PERMISSION_GROUPS` in `permissions.ts` sets each group's label, icon, order and every key's `level` (`view` | `act` | `danger`). Today the grouping is derived from the key prefix only. Danger keys (`users.delete`, `users.reset`, `staff.manage`, `billing.grant`...) show a red marker and need step-up to grant.
2. **New permission keys:** `notify.routing` (edit routes and the routing mode), `todos.manage` (see all open to-dos, assign anyone, dismiss), `todos.create` (create manual to-dos; seeded into every system role), `roles.manage` (edit what roles can do). The last one is new: today that is owner-only. It is still bounded by "you can grant only permissions you hold" and by rank. `notify.email_optout` is added to `OWNER_ONLY`, so it can never be granted.
3. **Per-member denies.** `admin_staff.denied_permissions text[]`. Effective permissions = role ∪ extras − denies (the owner's `*` is unaffected). This gives exceptions such as "Support lead, but no CSV export" without cloning a role.
4. **Duplicate role.** "Start from an existing role" copies its permissions and routes, so making a custom role takes one step.
5. **Role meta.** `admin_roles.color text` (a category token name, `cat-1..6`), shown as a dot in lists.
6. **Audit diffs.** Every role, permission, deny and route change writes `{added, removed}` in `metadata`. The existing *Audit log* view filters by `target_type in ('admin_role','admin_staff','admin_notify_route')`.

**Kept as they are:** rank (lower = more power; you manage only what ranks below you), system roles cannot be deleted, owner immutability (the trigger), step-up on role and permission change, and signing everyone in a changed role out of the portal.

**UI (replaces the Roles & permissions tab; see mockups):**
- **Roles list:** one card row per role with its colour dot, name, member count, permission count by level (e.g. "12 view · 6 act · 1 danger"), rank and a "System" pill. Actions: open, duplicate, delete (custom roles only).
- **Role editor** (a full-page view, not a sheet, so it has room): a header (name, description, colour, rank), then tabs *Permissions*, *Notifications*, *Members*.
  - Permissions: groups in collapsible `Panel`s, one row per permission (label, plain-language description, level Pill, Switch), a group master switch ("All in Support desk"), a search box, and "Show only granted". A sticky footer shows the pending diff ("+3 −1"), Discard, and Save (step-up).
  - Notifications: this role's routes. A row per event (grouped by area) with Push and Email Switches and a severity Pill.
  - Members: who holds the role, with per-member extras and denies (chips).
- **Compare** (the old matrix, kept as a read-only secondary view for audits).

## 7. Database (next free migration number at build time; today the latest file is 0388)

All new tables: RLS on, no policies, `REVOKE ALL FROM anon, authenticated`, `GRANT ALL TO service_role` (portal and crons use the service role, as with every other `admin_*` table). New functions: `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role` (per 0315). Every FK is indexed. Run EXPLAIN on every scan before it ships.

```sql
CREATE TABLE public.admin_todos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number           bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  event_key        text NOT NULL,                       -- catalogue key (checked in code)
  dedupe_key       text NOT NULL,                       -- e.g. 'support.ticket_new:812'
  source_type      text,                                -- 'support_ticket' | 'client_crash' | ...
  source_id        text,
  title            text NOT NULL CHECK (char_length(title) <= 160),
  body             text CHECK (char_length(body) <= 500),        -- PII-free
  severity         text NOT NULL CHECK (severity IN ('urgent','high','normal','low')),
  status           text NOT NULL DEFAULT 'open' CHECK (status IN ('open','snoozed','done','auto_closed','dismissed')),
  assignee_staff_id uuid REFERENCES public.admin_staff(id) ON DELETE SET NULL,
  created_by       uuid REFERENCES public.admin_staff(id) ON DELETE SET NULL,  -- null = system
  due_at           timestamptz NOT NULL,
  next_remind_at   timestamptz,
  remind_count     smallint NOT NULL DEFAULT 0,
  escalated_at     timestamptz,
  snoozed_until    timestamptz,
  snooze_reason    text,
  closed_at        timestamptz,
  closed_by        uuid REFERENCES public.admin_staff(id) ON DELETE SET NULL,
  close_reason     text,                                 -- 'auto' | note
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX admin_todos_open_dedupe ON admin_todos (dedupe_key) WHERE status IN ('open','snoozed');
CREATE INDEX admin_todos_due_remind ON admin_todos (next_remind_at) WHERE status IN ('open','snoozed');
CREATE INDEX admin_todos_assignee ON admin_todos (assignee_staff_id, created_at DESC) WHERE status IN ('open','snoozed');
CREATE INDEX admin_todos_list ON admin_todos (status, created_at DESC, id);               -- keyset inbox
CREATE INDEX admin_todos_created_by ON admin_todos (created_by);
CREATE INDEX admin_todos_closed_by ON admin_todos (closed_by);
-- retention: done/auto_closed/dismissed older than 180 days are deleted by housekeeping()

CREATE TABLE public.admin_notification_deliveries (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  todo_id     uuid NOT NULL REFERENCES public.admin_todos(id) ON DELETE CASCADE,
  staff_id    uuid NOT NULL REFERENCES public.admin_staff(id) ON DELETE CASCADE,
  channel     text NOT NULL CHECK (channel IN ('push','email')),
  step        smallint NOT NULL,                         -- 0 = raised, n = reminder n, -1 = escalation
  status      text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed','skipped','digested')),
  detail      text,                                      -- error code or skip reason, never content
  created_at  timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz,
  UNIQUE (todo_id, staff_id, channel, step)              -- idempotent re-runs
);
CREATE INDEX admin_notif_deliv_staff ON admin_notification_deliveries (staff_id, created_at DESC);
CREATE INDEX admin_notif_deliv_queued ON admin_notification_deliveries (created_at) WHERE status = 'queued';
-- retention: 90 days

CREATE TABLE public.admin_notify_routes (
  event_key  text NOT NULL,
  role_key   text NOT NULL REFERENCES public.admin_roles(key) ON UPDATE CASCADE ON DELETE CASCADE,
  push       boolean NOT NULL DEFAULT true,
  email      boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.admin_staff(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_key, role_key)
);
CREATE INDEX admin_notify_routes_role ON admin_notify_routes (role_key);
CREATE INDEX admin_notify_routes_updated_by ON admin_notify_routes (updated_by);

ALTER TABLE public.admin_staff
  ADD COLUMN notify_email        boolean NOT NULL DEFAULT true,     -- owner-only write
  ADD COLUMN denied_permissions  text[]  NOT NULL DEFAULT '{}',
  ADD COLUMN quiet_hours         jsonb;                             -- {start:22,end:8,tz:'Africa/Cairo'} or null
ALTER TABLE public.admin_roles ADD COLUMN color text;

-- source-side partial indexes the scans need (each checked with EXPLAIN first)
CREATE INDEX support_tickets_unassigned_open ON support_tickets (created_at) WHERE assignee_id IS NULL AND status IN ('open','pending');
CREATE INDEX support_tickets_awaiting_staff  ON support_tickets (last_message_at) WHERE last_message_from = 'user' AND status IN ('open','pending');
CREATE INDEX billing_events_received ON billing_events (event_at) WHERE outcome = 'received';
```

On the owner row, `admin_guard_owner` blocks changes only to role, status, email, extras and user_id, so `notify_email` and `quiet_hours` already pass. This migration adds `denied_permissions` to that list.

**`admin_notify_tick()`** (pg_cron every 5 min, `SECURITY DEFINER`, `statement_timeout` 10s):
1. *Raise:* one `INSERT ... SELECT ... ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING` per producer. Each one reads only rows newer than a watermark (`platform_settings['admin_notify_watermarks']`) or a partial index, with `LIMIT 500`.
2. *Auto-close:* one `UPDATE admin_todos t SET status='auto_closed' ... FROM <source> s WHERE ...` per source type, only on open rows (partial index).
3. *Wake:* `UPDATE ... SET status='open' WHERE status='snoozed' AND snoozed_until <= now()`.
4. *Dispatch only when needed:* `IF EXISTS (open todos with next_remind_at <= now() or no step-0 delivery)` then `net.http_post('/api/cron/admin-notify')`. An idle tick costs a few index probes and no HTTP call.

**`/api/cron/admin-notify`** (cron secret auth, 50s budget): reads due to-dos in one query (`LIMIT 200`), active staff, routes and settings in one query each, computes recipients with `resolveRecipients`, inserts delivery rows in one batch (`ON CONFLICT DO NOTHING` = idempotent), sends push per staff (one `sendNativePush` per staff covers all their devices) and email (immediate or digest), then updates the delivery status and `next_remind_at` / `remind_count` / `escalated_at` in one set-based `UPDATE ... FROM (VALUES ...)`. The hourly digest is the same route with `?digest=1`.

## 8. API (all behind `guardAdmin`; writes need `X-Requested-With`)

| Route | Method / op | Permission |
|---|---|---|
| `/api/admin/inbox` | GET `?tab=mine|unclaimed|all|done&cursor=` (keyset on created_at,id; 50 per page) | any staff; `all` needs `todos.manage` |
| `/api/admin/inbox` | POST `op: create` (manual to-do) | `todos.create` |
| `/api/admin/inbox/[id]` | GET (to-do, source link, timeline) | routed to them or holds `viewPermission` |
| `/api/admin/inbox/[id]` | POST `op: claim|assign|snooze|done|reopen|dismiss|comment` | claim/snooze/done/comment: routed staff; assign/dismiss: `todos.manage` |
| `/api/admin/inbox/count` | GET (badge count; cached 20s like other admin reads) | any staff |
| `/api/admin/notify` | GET settings (mode, routes, per-staff channel state, phone linked yes/no) | `notify.routing` or `staff.view` (read) |
| `/api/admin/notify` | POST `op: set_mode` (step-up) / `set_routes` (diff) / `set_quiet_hours` (self) | `notify.routing`; quiet hours: self |
| `/api/admin/notify` | POST `op: set_email` `{staffId, enabled, reason}` | **owner only** (hard check) |
| `/api/admin/staff` | new ops `duplicate_role`, `set_member_denies`; `set_role_permissions` opened to `roles.manage` (bounded) | `roles.manage` / `staff.manage` |
| `/api/cron/admin-notify` | GET/POST | cron secret |

Server helpers: `raiseAdminTodo(service, {eventKey, sourceType, sourceId, vars, assigneeStaffId?})` and `resolveAdminTodos(service, sourceType, sourceId)` in `src/lib/server/admin/todos.ts`. The tick does the bulk work in SQL; these are for in-request producers (manual create, ticket assignment from item C, the health route).

## 9. Interface for item C (tickets and feedback)

C does not need to know about delivery. It calls:
- `raiseAdminTodo` when it creates a ticket in a way the scan would miss (optional; the scan catches everything within 5 minutes).
- `resolveAdminTodos('support_ticket', id)` when it closes or answers a ticket, so the inbox updates at once instead of at the next tick.
- When a ticket is assigned, it sets `admin_todos.assignee_staff_id` for that ticket's open to-dos (inside `raiseAdminTodo`'s sibling `assignAdminTodos`).
The ticket analytics (response and resolution times) read `support_tickets` as they do today. The to-do data is not needed for that.

## 10. Test plan (deep technical: written and run when the owner says to test)

**Unit (Vitest, Cairo + New York):**
- `resolveRecipients`: mode all/by_role, forced routing, escalation adds the owner, a suspended staff member is excluded, the `notify_email` false path, the quiet-hours window including midnight wrap and DST, a staff member with no `user_id` getting email only.
- Reminder schedule: cadence by severity, the overdue bump, the escalation threshold, the snooze cap, the wake.
- `resolvePermissions` with denies: deny beats an extra, deny beats the role, the owner is unaffected, an `OWNER_ONLY` key is never granted, `roles.manage` cannot grant a key the actor lacks or touch a role at or above their rank.
- Catalogue lint: every event's `title()` with sample vars contains no email, phone or digit run longer than 6 (amounts); every `viewPermission` is a real permission.
- `sendNativePush` options: the default audience is unchanged (regression), `all_devices` skips the main-phone filter but still skips revoked and denied phones; `kind: 'admin'` skips masking only for admin.

**DB (pg tests against the QA DB, `supabase/migrations/_checks`):**
- Grants: anon and authenticated cannot select or insert into the 3 new tables or execute `admin_notify_tick`.
- Dedupe: two raises → one open row; raising after done → a new row.
- Auto-close for each source type; snoozed rows wake; the tick is idempotent (run twice → same state); a tick with no work makes no HTTP call (`net.http_request_queue` count unchanged).
- The owner-row trigger lets the owner change `notify_email` and blocks `denied_permissions` on the owner.
- EXPLAIN on every scan: no seq scan on `support_tickets`, `client_crashes`, `billing_events`, `admin_todos`.

**API (`e2e/api/admin-notify.spec.ts`, against dev.buddget.app, `qa-e2e-*` staff, deleted in `finally`, 0 left):**
- Only the owner can call `set_email` (a non-owner with every other permission gets 403); the change is audited.
- `roles.manage` holder: can toggle permissions they hold on lower roles; is refused on a key they lack or a role at or above their rank.
- Inbox: claim, snooze, done-refused-while-source-open, done, reopen; keyset pagination is stable.
- Cron route: rejects without the secret; with a fake FCM and a captured email it writes exactly one delivery per staff, channel and step on a double run.

**Native verification required:** push arrives on every linked phone (iOS and Android), a tap opens `/admin?todo=` and asks for the portal unlock, and the collapse key replaces earlier reminders.
**Manual verification required:** the Inbox, Notification settings and Roles UI after mockup approval.

## 11. Rollout

1. Migration + catalogue + tick + cron route + push/email (mode `all`), behind `platform_settings['admin_notify_enabled']`, off until the owner tests on dev.
2. Inbox UI (portal), then Notification settings.
3. Roles rework UI (list, editor, compare), `roles.manage`, denies.
4. Native build for the push-tap route (only on the owner's word).
5. Routing by role when the owner switches the mode.

Rollback: turn off `admin_notify_enabled` and `cron.unschedule('admin-notify-tick')`. The tables are additive and can stay.

## 12. Open questions for the owner

- **Q1. "All admins get all" vs least privilege.** Some roles say "no personal data" (product, data_ai). Payloads are PII-free, but should a viewer get a push for a financial access request? Proposal: in `all` mode everyone gets the push, and opening the details still needs the permission; `access.financial_request` always goes only to the approvers.
- **Q2. Quiet hours.** Ship them (per admin, urgent bypasses) or not yet?
- **Q3. Lock-screen privacy.** Admin pushes would bypass the user's own "hide amounts on lock screen" masking because they carry no user data. OK?
- **Q4. SLA defaults.** Are the due times and cadences in section 2/3 right (e.g. a new ticket due in 4h, reminders every 4h for high)?
- **Q5. `roles.manage`.** Should anyone besides the owner be able to change what roles can do (bounded by their own permissions and rank), or keep that owner-only and only open `notify.routing`?
- **Q6. Escalation target.** Only the owner, or also a chosen role (e.g. admin)?
