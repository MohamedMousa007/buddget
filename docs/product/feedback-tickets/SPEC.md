# Feedback and support tickets: user + admin spec

Status: review and design, no app code. Branch `claude/feedback-tickets-spec` (cut from `dev` 05f3b829). Mockups: [`mockups.html`](./mockups.html).

**How this was reviewed:** from code only. Rendering dev.buddget.app in the built-in browser was tried with a synthetic `qa-e2e-fb-*` user. The pane could not fetch the session from a localhost helper, and the only other route was pasting the raw session token into the transcript, which was refused. The user and its seeded ticket were deleted, and a check confirmed 0 `qa-e2e-fb-*` users left. The "before" screens in the mockups are reconstructed from the components, not screenshots.

---

## 1. Current state (inventory)

Most of the system already exists and works. This spec is a **delta**.

### 1.1 User side

| Piece | Where |
|---|---|
| Entry: Settings → **Help & feedback** row with an unread badge | `src/app/(app)/settings/page.tsx:64`, `SupportUnreadTrailing.tsx` |
| Help page: **Messages** row (unread count) + **Ideas board** row | `src/app/(app)/settings/help/page.tsx`, `src/components/features/settings/hub/HelpCard.tsx` |
| Settings search "Send feedback / bug / support" → opens a new message | `SettingsSearch.tsx:214`, `lib/settings/registry.ts:83`, `hooks/useOpenSetting.ts` |
| Messages sheet: list → new → thread in one `ModalShell` (88dvh) | `support/SupportMessagesSheet.tsx` |
| List: `SettingsRow` per conversation, relative time, unread dot, status `Badge xs` | `support/SupportConversationList.tsx` |
| New message: Bug / Idea / Question `SegmentedControl`, subject, details, up to 4 screenshots; device context collected automatically | `support/SupportNewConversation.tsx`, `lib/support/clientContext.ts`, `useImageAttachments.ts`, `AttachmentStrip.tsx` |
| Thread: chat bubbles, day separators, sending/failed/closed states, retry, carry a draft to a new conversation, 15s foreground poll | `support/SupportThread.tsx`, `SupportComposer.tsx` |
| CSAT: thumbs up/down + optional comment, once, after resolve | `support/SupportCsat.tsx`, `api/support/tickets/[number]/csat` |
| Push + in-app notification on staff reply (localized, staff first name, deep link) and on resolve | `lib/support/pushCopy.ts`, `api/admin/support/tickets/[id]/route.ts:346-399`, `AppShell.tsx:425`, `NotificationInbox.tsx:123`, `notifications/page.tsx:148` |
| Ideas board (vote on staff-written titles) | `SupportBoardSheet.tsx`, `api/support/board/**` |
| User APIs | `api/support/submit` (10/h), `api/support/tickets` (list + unread), `api/support/tickets/[number]` (GET marks read, POST reply 20/h, reopens resolved, 409 on closed), `api/support/attachments` |
| Copy, EN + AR | `lib/support/supportCopy.ts` |
| **Orphan:** `api/feedback` posts straight to Linear; no client calls it | `src/app/api/feedback/route.ts` |

### 1.2 Admin portal

| Piece | Where |
|---|---|
| Nav "Support desk" (`support.view`), sidebar badge polls every 60s | `lib/admin/nav.ts:31`, `SupportDeskBadge.tsx` |
| Inbox: KPI tiles (Needs reply, Active, Mine, Unassigned, Urgent), view tabs (Needs reply, Active, Mine, Unassigned, Needs triage, Resolved, Closed), search on subject/email, `DataTable` with waiting band (24h warn / 48h breach), status, priority, owner, source, opened | `admin/views/SupportView.tsx` `TicketList` |
| Detail: thread with internal notes tinted amber, reply / internal note toggle, macros (`platform_settings`), "Save as reply" via `window.prompt`, side panels (status, priority, category, owner, context, CSAT, requester, board, delete) | `SupportView.tsx` `TicketDetail` |
| Permissions: `support.view`, `support.reply` (self-assign only), `support.manage` (assign anyone, board, delete) | `lib/admin/permissions.ts:44-46` |
| Overview attention items: urgent, unassigned | `OverviewView.tsx:51-52,92` |
| Admin APIs | `api/admin/support/tickets` (list, counts via `admin_ticket_counts()`, create), `tickets/[id]` (GET marks staff-read; POST `reply`/`update`/`board`/`delete`, all audited), `summary`, `macros` |

### 1.3 Database (live, checked 2026-12-10)

- `support_tickets` (0124, extended 0165, 0174, 0346): `number`, `user_id`, `subject`, `category` (8), `kind` (7), `priority` (4), `status` `open|pending|resolved|closed`, `assignee_id → admin_staff`, `source`, `tags`, `severity`, `triage_state`, `context` jsonb, `sla_first_response_due`, `sla_resolution_due`, `first_response_at`, `resolved_at`, `last_message_*`, `user_last_read_at`, `staff_last_read_at`, `csat_*`, board fields, `votes`.
- `support_ticket_messages`: `author_type user|staff|system`, `internal`, `attachments` jsonb (≤ 4), trigger `support_message_bump` keeps `last_message_*`.
- `feedback_votes`, `integration_outbox`; private bucket `support-attachments` (5 MB, images).
- **Access:** RLS on, **0 policies**, no `SELECT` for `anon` or `authenticated` on `support_tickets`, `support_ticket_messages`, `feedback_votes`, `integration_outbox`, `admin_staff`. Everything goes through service-role routes that filter on `user_id`. Live sizes: 6 tickets, 15 messages.
- **No history:** there is no event log. Status changes, assignments and reopens overwrite columns, so a timeline, reopen counts and time-in-status cannot be computed today.

### 1.4 Tests that exist

- Unit (Vitest): `lib/support/conversation.test.ts` (unread, needsReply, status mapping, read mark, SLA tone, first name, macros, attachments, push copy), `triage.test.ts`, `clientContext.test.ts`; routes `api/support/submit/route.test.ts`, `api/support/tickets/[number]/route.test.ts` (ownership 404, read mark, reopen, closed 409, attachments, rate limit), `.../csat/route.test.ts`, `api/admin/support/tickets/[id]/route.test.ts` (no-account reply refused, delete audit, localized push, `{{first_name}}`, resolve notifies once), `api/feedback/route.test.ts`.
- API journey: `e2e/api/round2/support/support-loop.spec.ts` S1-S6 (submit → desk needs reply → staff reply → user unread → other user 404 → user answers → resolve, CSAT once, reopen). Listed in `e2e/README.md`.
- **Missing:** any UI journey (Playwright in a browser) of the loop; assignment permission tests; status-transition matrix; staff notifications (none exist); SLA; analytics.

---

## 2. Critique

Framework: first impression, usability, hierarchy, design-system consistency, accessibility (contrast, 44px, text size, Arabic). From code.

### 2.1 What is already good (keep)

- One place for everything ("Messages"): a chat, not a form-and-forget. Bubbles, day separators, optimistic sending, retry and "closed, move to a new conversation with your photos" are thoughtful.
- Staff show by first name only, never an email. Internal notes never reach the user route.
- Push is localized, deep-links to the thread, and collapses per ticket.
- Primitives are reused correctly: `ModalShell` + `V3SheetHeader`, `SettingsRow`, `EmptyState`, `SegmentedControl`, `OptionChip`, `Button cta-block`, `IconButton` (32px visual / 44px hit). Tokens only.

### 2.2 Top 5 UX problems (user side)

1. **The user cannot tell what happens next or where it stands.** After sending, the thread shows only their own bubble. There is no "we usually reply within a day", no ticket number shown until the header loads, and no status history. Status is a 9.5px uppercase `Badge xs` (`badge.tsx:62`). In Arabic, uppercase does nothing and 9.5px Plex Arabic is hard to read.
2. **"Waiting for you" is misleading.** Any staff message flips the user status to *Waiting for you* (`conversation.ts:userFacingStatus`) and drops the ticket out of the desk's *Needs reply*. "Thanks, we're looking into it" therefore tells the user the ball is in their court, and the ticket quietly leaves the team's queue. There is no in-progress state.
3. **The form classifies people wrongly and asks for too much up front.** It defaults to **Bug**, so a question or a billing problem is filed as a bug unless the user notices the segmented control. There is no Billing or Account choice, though the backend has both. A required subject plus details reads like a support form, not "tell us". Context is always `/settings/help` because no entry passes `fromRoute`, so staff never learn which screen the problem was on.
4. **It is hard to find and buried three levels deep:** Settings → Help & feedback → Messages → New. There is no entry from where problems happen: error toasts, an SMS that was not added, a failed sync, the paywall, or a shake/long-press "Report a problem". Two rows (Messages, Ideas board) with similar wording sit side by side on a page with nothing else.
5. **The user cannot close or confirm a fix, and the rating is thin.** There is no "This solved it" or "Close", and a resolved ticket only reopens by typing. CSAT is thumbs only, asked inline at the bottom of a long thread where it is easy to miss. Thread screenshots open with `target="_blank"`, which leaves the native app.

Smaller issues: timestamps are 11px muted. The list subtitle prefix "buddget team:" eats the preview width. The empty state does not set expectations (hours, language). Arabic is reached via `dir="auto"` per field, but the sheet title falls back to `#123` when the subject is loading.

### 2.3 Admin side problems

1. **No staff notifications.** A user reply, an assignment, an SLA breach or a reopen notifies nobody. The only signal is the 60s badge poll.
2. **Assignment is weak.**
   - Non-managers see only themselves in the owner select.
   - `assigneeId: null` (unassign) is allowed without `support.manage` (`tickets/[id]/route.ts:381` checks non-null only).
   - The assignee is not checked against *active* staff.
   - There are no bulk actions, no assignee or priority filters in the UI (the API supports both), and no "assign to me" shortcut.
3. **Two sources of SLA truth.** `sla_first_response_due` and `sla_resolution_due` are written by `support_submit`, but the inbox colours by a fixed 24h/48h since the last user message. Tickets created by staff have no SLA at all.
4. **No analytics:** no volume, first-response time, resolution time, backlog age, per-staff load or CSAT trend. The overview shows only open, urgent and unassigned counts.
5. **Reliability and polish gaps.**
   - The reply insert's error is not checked (`route.ts:340`), so a failed insert is still audited, notifies the user and returns ok.
   - The detail page loads `?view=active` (up to 200 tickets) just for the staff list.
   - Saving a macro uses `window.prompt` / `window.alert`.
   - Delete is a hard delete.
   - Search runs `ilike '%q%'` on subject and email with no trigram index. That is fine at 6 rows; it becomes a sequential scan at scale.
   - Vocabulary differs between sides: admin `pending` vs user "Waiting for you", and `category` (8 values) vs `kind` (7 values) on the same row.

---

## 3. Target design

### 3.1 Status model (one vocabulary, both sides)

| Stored `status` | Meaning | User label (EN / AR) | Desk queue |
|---|---|---|---|
| `open` | New or user spoke last, team's turn | Received / تم الاستلام (new) · Open / مفتوحة | Needs reply |
| `in_progress` **new** | Team acknowledged, working on it (no user action needed) | We're on it / نعمل عليها | Active (not Needs reply), SLA resolution clock runs |
| `waiting_user` (rename of `pending`) | Team asked the user something | Needs your reply / بانتظار ردّك | Waiting on user; follow-up reminder |
| `resolved` | Team believes it is fixed | Resolved / تم الحل | Resolved; auto-closes after 7 days with no reply |
| `closed` | Final. User or auto-close | Closed / مغلقة | Closed |

**Transitions** (enforced in one SQL function, `support_transition`, so the routes cannot drift):

| From → To | Who | Side effects |
|---|---|---|
| open → in_progress | staff (reply with "Keep as in progress", or status change) | event; first_response_at if first public reply |
| open/in_progress → waiting_user | staff public reply (default for replies) | event; push to user; reminder schedule starts |
| waiting_user → open | user reply | event; staff notification to assignee, or the unassigned pool |
| any non-closed → resolved | staff | event; push to user; CSAT asked; auto-close timer |
| resolved → open (reopen) | user reply or "Still need help" | event `reopened`; `reopen_count++`; notify assignee |
| resolved → closed | user "This solved it", or auto-close after 7 days | event; CSAT asked if not given |
| open/in_progress/waiting_user → closed | user "Close" (confirm) or staff | event |
| closed → open | **staff only** | event `reopened` |
| waiting_user → resolved (auto) | follow-up job after 2 reminders and 7 days silent | event `auto_resolved`; push "We marked this resolved" |

A user reply never reopens a `closed` ticket; that stays as today (409 → "Start a new conversation" with the draft carried).

### 3.2 User flow

1. **Entry points** (all open the same Messages sheet, passing `fromRoute`):
   - Settings → Help & feedback: one hero row "Contact support" with the unread count, plus "Your conversations", the Ideas board and the FAQ.
   - **"Report a problem"** in error toasts and error states (sync failed, SMS not added, payment failed) prefills the category and route.
   - Shake to report on native (opt-in in Settings; off by default).
   - Buddgy: "talk to a human" hands off with the chat summary as a draft (later).
2. **New message (one screen):**
   - "What's it about?": a 2×3 grid of `SelectableCard` chips with **no default**: Something's broken, Question, Idea, Billing & Pro, Account & sign-in, SMS & bank messages. They map to `kind` + `area`.
   - One required field, "Tell us what happened" (min 10 chars). An optional subject is auto-derived from the first line if left empty.
   - "Add screenshot". For bugs, a toggle "Attach a screenshot of the screen I was on" (default on).
   - A visible context chip row: "iOS 18.2 · v1.0 · Flow screen · English" with an ⓘ that explains it and lets the user remove it.
   - Expectation line: "A person on the team replies, usually within 24 hours. We'll notify you."
3. **After sending:** the thread opens straight away with a **status card pinned at the top**: number, category and a 4-step timeline (Received → We're on it → Resolved → Closed) with timestamps. A system bubble says "Got it. Ticket #124. Usually a reply within 24h."
4. **List:** grouped into *Needs your reply* (top, amber), *Open*, *Resolved & closed* (collapsed). Each row shows the subject, a one-line preview without the speaker prefix, time and a status pill at `Badge sm` (11px, sentence case, not uppercase).
5. **Thread:**
   - Staff bubbles carry an avatar initial and the first name.
   - Status changes appear inline as centred system lines ("Sara marked this resolved · 14:02").
   - Images open in the in-app `ImageViewer` (no `_blank`).
   - The composer stays as it is.
   - A header ⋯ menu offers: Close conversation, Copy ticket number.
6. **Resolved:** a pinned bottom card replaces the composer: "Did this solve it?" with **Yes, close it** and **No, I still need help**. Yes opens the rating: 5-face scale (1-5, stored as `csat_score`; thumbs remain readable as ≥4 good) plus an optional comment. No reopens and focuses the composer.
7. **Notifications:**
   - Push and an in-app row on a staff public reply (exists), on status → `resolved` (exists), on `waiting_user` reminders (new: day 2, day 5), and on auto-resolve (new).
   - The Settings "Help & feedback" badge and the tab avatar dot reflect unread replies (exists).
   - Notification preference: "Support replies" is always on (transactional), so no toggle.

### 3.3 Admin flow

1. **Inbox:**
   - Left rail of saved views with counts: Needs reply, Mine, Unassigned, Waiting on user, Breaching SLA, Needs triage, Resolved, All.
   - Filter bar: status, priority, category, assignee (incl. "me", "unassigned"), source, platform, CSAT, created range, and search by `#number` or keyword.
   - Rows show an unread dot, #number, subject + preview, requester (masked as today), category pill, priority, **SLA timer** (time to first-response due, or time to resolution due; red when breached), assignee avatar, last activity.
   - **Bulk select:** assign, change status, set priority, add tag (needs `support.manage` for anyone except self).
   - Keyboard: `j/k` move, `a` assign to me, `r` reply, `e` resolve.
2. **Ticket detail (3 columns on desktop):**
   - Thread with internal notes tinted amber and the status/assignment events inline.
   - The composer has tabs **Reply** / **Internal note** (different colours; the note tab carries a lock icon and the line "Only staff see this").
   - Reply options: macro picker (searchable, `{{first_name}}`), attach image, and a send button with a split choice: "Send & wait for user" (default), "Send & keep in progress", "Send & resolve".
   - Right rail: Assignee (any active staff for `support.manage`, otherwise me or unassigned is blocked), status, priority, category, tags, **follow-up reminder** ("Remind me in 1d / 3d / custom", creates a staff to-do), SLA due times, requester card (plan, platform, app version, other tickets), context, CSAT, board, and delete (soft delete; hard purge after 30 days).
3. **Analytics** (`support.view`; new tab "Support analytics" under the desk):
   - KPI row: open backlog, median first response, median resolution, SLA met %, CSAT % (share of 4-5) and reopen rate. Each shows the change against the previous period.
   - Charts: volume per day (created vs resolved), by category (bar), backlog age buckets (<1d, 1-3d, 3-7d, >7d), first-response distribution, and a per-staff table (assigned open, replied, median first response, resolved, CSAT).
   - Range: 7/30/90 days; the timezone is Africa/Cairo for buckets.
   - Data comes from one RPC `admin_support_analytics(p_from, p_to)` over the event table and tickets, bounded by date with indexed columns. No per-row loops.

### 3.4 SLA and follow-ups

- Policy lives in `platform_settings.support_sla` (cached server-side with a TTL):

  ```json
  {
    "first_response_hours": { "urgent": 4, "high": 8, "normal": 24, "low": 48 },
    "resolution_hours": { "urgent": 24, "high": 72, "normal": 120, "low": 240 },
    "waiting_user_reminders_days": [2, 5],
    "auto_resolve_after_days": 7,
    "auto_close_resolved_after_days": 7
  }
  ```
- `sla_first_response_due` and `sla_resolution_due` are set on create, on a priority change and on reopen, by `support_transition` and `support_submit`. Waiting-on-user time pauses the resolution clock: it is stored as `sla_paused_at`, and the due date shifts on resume.
- The inbox colour comes from the due columns (drop the 24/48h constants in `conversation.ts`, or keep them only as the fallback when due is null).
- **Cron `support-sla-sweep` every 10 min:** set-based SQL over partial indexes. It returns only tickets that crossed a threshold since the last run (a cursor in `platform_settings`), emits events, and enqueues notifications. Hard 20s budget, `LIMIT 500`.

### 3.5 Notification events (staff side, for the admin notifications / to-dos system)

The parallel spec branch `claude/admin-notify-roles-spec` did not exist on `origin` at the time of writing, so this is a self-contained catalogue. **Contract pending alignment:** rename keys or payload shapes to match that spec when it lands. All events carry `{ ticketId, ticketNumber, subject (≤80), priority, category }`, and no user email or message body beyond a 140-char preview.

| Event key | Trigger | Recipients | Extra payload | Dedupe key | Channel |
|---|---|---|---|---|---|
| `support.ticket_created` | user submits | unassigned pool (staff with `support.reply` on duty) | `kind`, `platform` | `ticket:{id}:created` | in-portal list + badge; push for urgent |
| `support.user_replied` | user message on a ticket | assignee, else the pool | `preview` | `ticket:{id}:user_msg:{msgId}` | in-portal; collapse per ticket |
| `support.assigned` | assignee set or changed | new assignee (not when self-assigned) | `byStaffId` | `ticket:{id}:assigned:{assigneeId}:{ts}` | in-portal + email digest |
| `support.unassigned_aging` | unassigned > 2h (urgent 30 min) | `support.manage` | `ageMinutes` | `ticket:{id}:unassigned_aging` | in-portal |
| `support.sla_warning` | 75% of a first-response or resolution window used | assignee, else the pool | `which`, `dueAt` | `ticket:{id}:sla_warn:{which}:{dueAt}` | in-portal |
| `support.sla_breached` | due passed | assignee + `support.manage` | `which`, `dueAt` | `ticket:{id}:sla_breach:{which}:{dueAt}` | in-portal + push |
| `support.reopened` | resolved/closed → open | assignee | `reopenCount` | `ticket:{id}:reopen:{n}` | in-portal |
| `support.csat_negative` | rating ≤ 2 | assignee + `support.manage` | `score`, `comment?` (≤140) | `ticket:{id}:csat` | in-portal |
| `support.followup_due` | staff reminder time reached | the staff who set it | `note` | `reminder:{id}` | to-do item |
| `support.mentioned` | `@name` in an internal note | the mentioned staff | `preview` | `ticket:{id}:mention:{msgId}:{staffId}` | in-portal |

User-side events (existing `emitNotification` with `contentDedupeKey`): `support_reply` (exists), `support_resolved` (exists), `support_waiting_reminder` (new: `ticket:{id}:remind:{n}`), `support_auto_resolved` (new: `ticket:{id}:auto_resolved`).

### 3.6 Database changes

Migration numbers are not fixed here: 0388 is the latest and parallel branches are claiming numbers. Take the next free number at build time. Everything below is additive.

1. **`support_ticket_events`** (history; drives the timeline, analytics and the audit view):
   ```sql
   create table public.support_ticket_events (
     id bigint generated always as identity primary key,
     ticket_id uuid not null references public.support_tickets(id) on delete cascade,
     kind text not null check (kind in ('created','status','assigned','priority','category','reopened','first_response','csat','reminder_sent','sla_breached','auto_resolved','auto_closed','merged')),
     from_value text, to_value text,
     actor_type text not null check (actor_type in ('user','staff','system')),
     actor_staff_id uuid references public.admin_staff(id) on delete set null,
     created_at timestamptz not null default now()
   );
   create index on public.support_ticket_events (ticket_id, created_at);
   create index on public.support_ticket_events (created_at) include (kind, to_value);  -- analytics by range
   create index on public.support_ticket_events (actor_staff_id) where actor_staff_id is not null;  -- FK
   ```
   **Retention:** keep the history while the ticket exists; analytics older than 13 months are read from the monthly rollup (item 6), and older events are purged by the monthly job.
2. **`support_tickets` columns:** `reopen_count int not null default 0`, `closed_by text check (closed_by in ('user','staff','system'))`, `sla_paused_at timestamptz`, `csat_score smallint check (csat_score between 1 and 5)` (keep `csat_rating` and backfill ±1 → 5/1), `deleted_at timestamptz` (soft delete), `next_reminder_at timestamptz`, `reminders_sent smallint not null default 0`.
   Status check becomes `open|in_progress|waiting_user|resolved|closed`, with a backfill of `pending → waiting_user`. Run a `SELECT count(*) GROUP BY status` first: 6 rows today.
3. **Partial indexes for the sweeps:**
   ```sql
   create index on support_tickets (sla_first_response_due) where first_response_at is null and status in ('open','in_progress');
   create index on support_tickets (sla_resolution_due) where status in ('open','in_progress') and sla_paused_at is null;
   create index on support_tickets (next_reminder_at) where status = 'waiting_user';
   create index on support_tickets (resolved_at) where status = 'resolved';
   create index on support_tickets (assignee_id, last_message_at desc) where status in ('open','in_progress','waiting_user');  -- replaces support_tickets_assignee_idx
   ```
   Search: `pg_trgm` GIN on `subject` once tickets pass ~5k. Until then, `#number` exact plus `ilike` with `LIMIT 200` is acceptable.
4. **`support_staff_reminders`** (`id`, `ticket_id`, `staff_id`, `due_at`, `note`, `done_at`) with a partial index on `due_at where done_at is null`. If the admin to-dos spec provides a generic to-do table, use that instead.
5. **Functions** (SECURITY DEFINER, `search_path` pinned, `EXECUTE` revoked from `PUBLIC, anon, authenticated`, granted to `service_role` only, per 0315):
   - `support_transition(p_ticket, p_to, p_actor_type, p_staff, p_reason)` validates the transition table in 3.1, updates the row, writes the event and sets the SLA fields, all in one statement path. It returns the new row, or raises `invalid_transition`.
   - `support_assign(p_ticket, p_assignee, p_staff)` checks that the assignee is active staff with `support.reply`, and writes an event.
   - `support_sla_sweep(p_now, p_limit)` is set-based and returns the rows to notify.
   - `admin_support_analytics(p_from, p_to, p_tz)` returns one JSON with KPIs and series.
   - Each function gets `EXPLAIN` (no `ANALYZE`) on live before merge. No sequential scan on events or tickets.
6. **`support_daily_stats`** rollup (day, category, created, resolved, first_response_p50_min, resolution_p50_min, csat_good, csat_total, per-staff breakdown as jsonb), filled nightly by one `INSERT … SELECT … ON CONFLICT`. Analytics read the rollup for history and live tables only for today.
7. **RLS and grants:** unchanged model. RLS on, no policies, nothing for `anon`/`authenticated` on every support table including the new ones (0316 default). Users reach their own data only through `/api/support/*`, which filter on `user_id`. Staff reach data only through `guardAdmin` routes.
8. Remove the orphan `src/app/api/feedback/route.ts` and its test, or wire it to the ticket path. Decision needed (QA-57: Linear escalation postponed).

### 3.7 API changes

- `POST /api/support/submit`: accept `topic` (6 values), `fromRoute`, and an optional subject (derive from the body).
- `POST /api/support/tickets/[number]/close` (user close), `POST .../reopen` ("Still need help"); `csat` accepts `score 1-5`.
- `GET /api/support/tickets/[number]` adds `events[]` (public kinds only: created, status, reopened, auto_*), `sla_hint` ("usually within 24h"), and `can_close`.
- Admin: `POST tickets/[id]` ops `transition`, `assign`, `remind`, `bulk`. Check the error of every insert and update, and return 500 without auditing or notifying on failure. `GET /api/admin/support/staff` (active staff, cached 60s) replaces the `?view=active` side load. `GET /api/admin/support/analytics?from&to`.

---

## 4. Test plan

Risk class: **deep technical** for transitions, permissions, RLS, notifications, SLA and analytics (tests mandatory). **Complex UI** for the sheet flow, the pinned resolve card and the admin composer tabs (targeted). **UI-only** for copy, pills and spacing (mockup approval, then owner check).

### 4.1 Automated, unit and route (Vitest, no browser)

| Case | File (new unless noted) |
|---|---|
| Transition matrix: every allowed pair succeeds, every other pair raises `invalid_transition`; user cannot reopen a closed ticket; a user reply moves waiting_user → open and resolved → open with `reopen_count + 1` | `src/lib/support/transitions.test.ts` (pure table) + `src/lib/server/admin/__tests__/support.pg.test.ts` (pg harness, calls `support_transition`) |
| Status mapping user label for each stored status, EN + AR | extend `src/lib/support/conversation.test.ts` |
| Assignment: a `support.reply` staff can assign self only; **cannot unassign others** (fix of the current gap); `support.manage` assigns any active staff; an inactive or unknown staff id → 400; the event is written; `support.assigned` is emitted to the new assignee but not on self-assign | extend `src/app/api/admin/support/tickets/[id]/route.test.ts` + `support.pg.test.ts` |
| Reply insert failure → 500, no audit, no notification | extend `.../tickets/[id]/route.test.ts` |
| Notification routing: user reply → assignee, or the pool when unassigned; SLA warn and breach once per due value (dedupe); reopen → assignee; CSAT ≤ 2 → assignee + managers; user-side reminder day 2 and day 5, then auto-resolve on day 7, each once | `src/lib/server/support/notifyRouting.test.ts`, `support.pg.test.ts` (sweep with a frozen `p_now`) |
| SLA: due set on create, priority change and reopen; paused while waiting_user, shifted on resume | `support.pg.test.ts` |
| RLS: as `authenticated` and `anon`, `select`/`insert`/`update` on `support_tickets`, `support_ticket_messages`, `support_ticket_events`, `support_staff_reminders` return 0 rows or permission denied; `EXECUTE` on the new functions is denied | extend `src/lib/server/admin/__tests__/rbac.pg.test.ts` |
| Ownership via API: another user's number → 404 on GET, reply, close, reopen and csat | extend `src/app/api/support/tickets/[number]/route.test.ts` |
| Analytics RPC: fixed fixture → exact medians, SLA %, CSAT %, buckets in Africa/Cairo across a DST-free boundary; empty range → zeros, not null | `support.pg.test.ts` |
| Close/reopen/CSAT 1-5 routes, 409 on double rate | extend the csat test + new `close/route.test.ts` |

Run in Cairo and New York (`npm test`) as part of `npm run verify`, only when the owner asks.

### 4.2 API journey (extend the existing suite)

Extend `e2e/api/round2/support/support-loop.spec.ts` (same synthetic `qa-e2e-pr-sup-*` users and teardown):
- S7: staff "send & keep in progress" leaves the ticket in Active, not Needs reply; the user sees "We're on it".
- S8: user close → closed, `closed_by=user`, staff notified.
- S9: assign by a reply-only staff to someone else → 403; unassign someone else → 403.
- S10: the sweep with a past due emits exactly one `support.sla_breached`.

Update the row in `e2e/README.md`.

### 4.3 Playwright UI journey (dev.buddget.app, cloud runner)

New `e2e/journeys/specs/support/submit-reply-see.spec.ts`, listed in `e2e/README.md`:
1. A synthetic `qa-e2e-sup-ui-*` user is signed in via the auth API (cookies written by `@supabase/ssr`). Seeded data is checked on screen first.
2. Settings → Help & feedback → Contact support. Pick "Something's broken", type the text, attach a fixture PNG, send.
3. Assert the thread opens with the status card "Received" and the ticket number.
4. A staff reply is sent through the portal API (the staff row and session are made the way `support-loop.spec.ts` does).
5. The user sees the in-app notification row. Tapping it deep-links to the thread, which shows the staff bubble with the first name only, and the unread badge clears.
6. Staff resolve. The user sees "Did this solve it?" → Yes → rating 5 → Closed.
7. Repeat steps 2-3 in Arabic (RTL, labels in Arabic).
8. `finally`: delete users, the staff row and sessions; assert 0 left.

Push delivery itself is **Native verification required** (device).

### 4.4 Manual verification (owner)

Mockup approval for every UI change in `mockups.html`, then a cloud-runner screenshot of the built screens in EN and AR, light and dark.

---

## 5. Build slices (suggested order)

1. DB: events table, status rename, transition and assign functions, indexes, tests (deep).
2. Admin: assign fixes, error checks, staff endpoint, composer tabs and split send, filters, bulk (complex UI + tests).
3. User: new form, status card and timeline, resolve card, close, 5-point CSAT, in-app image viewer, `fromRoute` from the entry points (mockup approval first).
4. SLA sweep, reminders, staff notification events (wired to the admin notifications spec).
5. Analytics RPC, rollup, page.
6. Contextual "Report a problem" entries, then shake to report (native).

## 6. Open decisions (for the owner or the council)

- Auto-resolve after 7 days of user silence, and auto-close of resolved tickets after 7 days: confirm the durations.
- CSAT 5-point vs keeping thumbs (the spec proposes 5 faces; thumbs map into it).
- Remove the orphan `/api/feedback` route, or keep it for the Linear escalation (QA-57).
- Shake to report: ship at launch or later.
- Support hours to state in the expectation line ("usually within 24 hours" vs business hours, Cairo).
