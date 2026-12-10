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
   - "Add photo or video" (up to 4 photos or 1 video of 30 s, compressed on the device with location data removed; 3.8). For bugs, a toggle "Attach a screenshot of the screen I was on" (default on).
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
   - The composer has tabs **Reply** / **Internal note** (different colours; the note tab carries a lock icon and the line "Only staff see this"). `@` in a note mentions staff (3.11).
   - Reply options: macro picker (searchable, `{{first_name}}`), attach image, and a send button with a split choice: "Send & wait for user" (default), "Send & keep in progress", "Send & resolve".
   - Right rail: **Triage** (suggested priority with reasons and Accept; 3.9), **Owner + collaborators** (3.10), **Linear** (Create issue / Link existing / linked status; 3.12), status, priority, category, tags, **follow-up reminder** ("Remind me in 1d / 3d / custom", creates a staff to-do), SLA due times, requester card (plan, platform, app version, other tickets), context, CSAT, board, and delete (soft delete; hard purge after 30 days).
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
- **Staff-side breaches** are raised by the PR #216 tick (3.5).
- **User-side follow-ups** (reminders on day 2 and day 5, auto-resolve, auto-close) run in one function, `support_followup_sweep(p_now, p_limit)`. It is called from the same tick and uses set-based SQL over the `next_reminder_at` / `resolved_at` partial indexes, with `LIMIT 500` and a 20s budget. It returns only the rows that need work.

### 3.5 Notification events (staff side, for the admin notifications / to-dos system)

This plugs into the admin notifications and to-dos system in **PR #216** (`claude/admin-notify-roles-spec`, `docs/product/admin-notifications-roles/SPEC.md`), so its rules apply here unchanged:
- Every staff alert is an `admin_todos` row from the typed catalogue `src/lib/admin/notifyEvents.ts`.
- There is one open to-do per source (`dedupe_key`), and it closes automatically when the source resolves.
- Reminders repeat until the to-do is done, then escalate.
- Payloads are **PII-free**: event title, ticket number, counts and the to-do id only. No user name, email or message text, so the earlier draft's `preview` field is dropped.
- Routing is per role, shipping now in `mode: 'all'` (every staff member gets every event), with the role matrix ready for the switch to `by_role`.

PR #216 already defines `support.ticket_new`, `support.unassigned`, `support.awaiting_reply` and `feedback.new`. This spec **reuses** those and **adds** the rows marked *new*. "To" is who it goes to once `by_role` is on; in `all` mode everyone gets it, and a claimed to-do reminds its assignee.

| Event key | Raised when | Severity | Remind | Auto-closes when | Dedupe key | To (by_role) |
|---|---|---|---|---|---|---|
| `support.ticket_new` (#216) | new ticket, any source | from priority | 4h | first staff reply, or resolved/closed | `support.ticket_new:{number}` | support roles |
| `support.unassigned` (#216) | open and unassigned > 4h (urgent: 30 min) | high | 2h | owner set, or closed | `support.unassigned:{number}` | support_lead |
| `support.awaiting_reply` (#216) | user spoke last, no staff reply > 8h | high | 4h | staff public reply, or closed | `support.awaiting_reply:{number}` | owner + collaborators, else support roles |
| `support.assigned` *new* | owner or collaborator added (not self) | normal | 24h | that person replies or adds a note, or the ticket closes | `support.assigned:{number}:{staffId}` | that staff member (claimed) |
| `support.mentioned` *new* | `@staff` in an internal note | normal | 24h | that staff member opens the ticket after the note | `support.mentioned:{number}:{messageId}:{staffId}` | that staff member (claimed) |
| `support.sla_breached` *new* | first-response or resolution due passed | urgent | 2h | the clock is met (reply / resolve) or the ticket closes | `support.sla_breached:{number}:{which}` | owner + support_lead |
| `support.reopened` *new* | resolved or closed → open | high | 4h | staff public reply | `support.reopened:{number}:{reopenCount}` | owner |
| `support.csat_negative` *new* | rating ≤ 2 | normal | 24h | manual (a lead reviews) | `support.csat_negative:{number}` | support_lead |
| `support.followup_due` *new* | a staff "remind me" time is reached | chosen | chosen | user replies first, or done | `support.followup:{reminderId}` | the setter (claimed) |
| `support.linear_done` *new* | the linked Linear issue moves to done (existing webhook) | normal | 24h | staff public reply or resolve | `support.linear_done:{number}` | owner |
| `support.attachment_quarantined` *new* | an upload fails the server check (3.9) | normal | 24h | manual | `support.attachment:{path-hash}` | support_lead |

- **Detection:**
  - Events caused by an action (`assigned`, `mentioned`, `reopened`, `csat_negative`, `followup_due` from its own job, `linear_done`) are raised inline by the route or webhook that made the change: one `INSERT … ON CONFLICT DO NOTHING` on the dedupe index.
  - Age-based events (`unassigned`, `awaiting_reply`, `sla_breached`) come from the #216 tick scan over the partial indexes in 3.6. There is no separate support cron, so the earlier `support-sla-sweep` folds into the #216 tick.
- **SLA warning at 75% is dropped.** The breach to-do plus the inbox countdown is enough, and it keeps the system simple.

The `support.view` permission still gates opening the ticket from a to-do.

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
4. **Follow-up reminders** are #216 `admin_todos` rows (`event_key = 'support.followup_due'`, `source_type = 'support_ticket'`, a `due_at` set by the staff member), so there is no support-specific reminder table.
   - **`support_ticket_assignees`** (`ticket_id` FK cascade, `staff_id` FK → `admin_staff` on delete cascade, `role text check (role in ('collaborator'))`, `added_by`, `added_at`). The primary key is `(ticket_id, staff_id)`, with an index on `(staff_id)` for "Mine". The owner stays in `support_tickets.assignee_id` (3.10).
   - **Triage columns** on `support_tickets`: `priority_suggested text`, `priority_reasons text[] not null default '{}'`, `triage_source text not null default 'rules' check (triage_source in ('rules','ai','staff'))`. A partial index on `(area, created_at) where status in ('open','in_progress','waiting_user')` supports the incident signal.
   - **Linear:** the existing `linear_issue_id` / `linear_issue_url` are kept. Add a plain index on `linear_issue_id` (the webhook looks tickets up by it), and drop the uniqueness assumption, because several tickets may share one issue.
   - **Media:** no new table. The `attachments` jsonb gains optional `w`, `h`, `duration_ms` and `removed` keys, and its check stays at ≤ 4 items. The bucket `file_size_limit` becomes 25 MB and `allowed_mime_types` adds `video/mp4`, `video/quicktime` and `video/webm`. The per-type size rule is enforced in the upload route. `support_media_purge(p_now, p_limit)` returns the expired and orphan paths (3.8).
5. **Functions** (SECURITY DEFINER, `search_path` pinned, `EXECUTE` revoked from `PUBLIC, anon, authenticated`, granted to `service_role` only, per 0315):
   - `support_transition(p_ticket, p_to, p_actor_type, p_staff, p_reason)` validates the transition table in 3.1, updates the row, writes the event and sets the SLA fields, all in one statement path. It returns the new row, or raises `invalid_transition`.
   - `support_assign(p_ticket, p_staff_target, p_role, p_actor)` (role is `owner` or `collaborator`; a null target with `owner` means unassign) checks that the target is active staff with `support.reply` and applies the permission table in 3.10 (the actor's permissions are passed in by the route after `guardAdmin`). It writes an event and returns who should get `support.assigned`.
   - `support_followup_sweep(p_now, p_limit)` is set-based and returns the user reminders and auto-resolve/close rows. Staff breaches come from the #216 tick.
   - `admin_support_analytics(p_from, p_to, p_tz)` returns one JSON with KPIs and series.
   - Each function gets `EXPLAIN` (no `ANALYZE`) on live before merge. No sequential scan on events or tickets.
6. **`support_daily_stats`** rollup (day, category, created, resolved, first_response_p50_min, resolution_p50_min, csat_good, csat_total, per-staff breakdown as jsonb), filled nightly by one `INSERT … SELECT … ON CONFLICT`. Analytics read the rollup for history and live tables only for today.
7. **RLS and grants:** unchanged model. RLS on, no policies, nothing for `anon`/`authenticated` on every support table including the new ones (0316 default). Users reach their own data only through `/api/support/*`, which filter on `user_id`. Staff reach data only through `guardAdmin` routes.
8. Remove the orphan `src/app/api/feedback/route.ts` and its test, or wire it to the ticket path. Decision needed (QA-57: Linear escalation postponed).

### 3.7 API changes

- `POST /api/support/submit`: accept `topic` (6 values), `fromRoute`, and an optional subject (derive from the body).
- `POST /api/support/tickets/[number]/close` (user close), `POST .../reopen` ("Still need help"); `csat` accepts `score 1-5`.
- `GET /api/support/tickets/[number]` adds `events[]` (public kinds only: created, status, reopened, auto_*), `sla_hint` ("usually within 24h"), and `can_close`.
- Admin: `POST tickets/[id]` ops `transition`, `assign` (owner/collaborator/remove), `remind`, `bulk`, `triage_accept`, `linear_link`, `linear_unlink`; `GET tickets/[id]/linear-draft` returns the scrubbed, prefilled issue fields and the `linear.new` URL. Internal notes accept mention tokens, and public replies have them stripped. Webhook: `api/webhooks/linear` also handles `Issue` create with the `buddget-ticket:` marker. User: `POST /api/support/attachments` takes `durationMs`, enforces the quota and returns a resumable-capable token. Check the error of every insert and update, and return 500 without auditing or notifying on failure. `GET /api/admin/support/staff` (active staff, cached 60s) replaces the `?view=active` side load. `GET /api/admin/support/analytics?from&to`.

### 3.8 Attachments: images and short videos, files never in table rows

**Today:**
- Images only (JPEG, PNG, WebP, HEIC), up to 5 MB each, 4 per message.
- Uploads go through a server-issued single-use signed URL into the private bucket `support-attachments`, under `<uid>/<uuid>.<ext>` (`api/support/attachments`, `lib/support/uploadAttachment.ts`).
- Rows hold only `{path, mime, size}` in `support_ticket_messages.attachments`, and staff see them through 10-minute signed links.

**Gaps:**
- No client-side compression: a 4 MB phone screenshot is stored as is.
- EXIF and GPS metadata are kept on JPEG/HEIC photos.
- No video.
- Files are **never deleted**: not on ticket delete, not on account delete (`api/account/delete` never touches the bucket), and orphan uploads stay forever.

#### Double council (2026-12-10, recorded per the owner's rule)

**Council 1** (four voices: product, security/privacy, platform/cost, ops)

| Question | Options weighed | Verdict |
|---|---|---|
| Where files live | Supabase Storage (existing private bucket, Frankfurt, same auth, signed URLs) · Cloudflare R2 / S3 (cheaper egress, new vendor, keys, DPA) · Mux / Cloudflare Stream for video (transcoding, per-minute cost) | **Supabase Storage, the existing private bucket.** Zero new vendors or keys, data stays in eu-central-1 next to the DB, and the signed-URL pattern is already proven. Support volume is tiny: about 100 tickets/month × 3 MB is about 0.3 GB/month, well inside the plan's included storage. Revisit only if video passes about 20 GB. |
| Video | No video · short clips · long screen recordings | **Short clips:** ≤ 30 s and ≤ 25 MB after compression, 1 per message. A screen recording of a bug is the single most useful artefact; long ones are rarely watched and cost the most. |
| Compression | Server-side (ffmpeg / image worker) · client-side | **Client-side.** Images are re-encoded to WebP or JPEG at ≤ 1600 px on the long edge, quality 0.8 (about 150-400 KB). Video uses the native pickers' medium export preset (iOS `AVAssetExportPresetMediumQuality`, Android `MediaStore` 720p). On web, video is capped by size and not re-encoded. There is no server media pipeline (no new infrastructure). |
| Metadata and privacy | Keep · strip on the server · strip on the client | **Strip on the client.** Re-encoding through a canvas drops all EXIF (location, device serial). The native video export is called with empty metadata, which drops the QuickTime location atom. Web video cannot be stripped cheaply, so the picker says "Location data in videos is removed on the app; on the web, record the screen rather than the camera". |
| Abuse and malware | Antivirus scanning · type allow-list + magic-byte check + inert rendering | **Allow-list plus inert rendering.** The bucket's `allowed_mime_types` covers images, plus `video/mp4`, `video/quicktime` and `video/webm`. On first sign, the server reads the first 16 bytes (`Range` request) and checks the magic number. On a mismatch the object is deleted and the message shows "File removed" (`support.attachment_quarantined`). Staff view media only in `<img>` / `<video controls>` with `Content-Disposition: inline`, never as downloads that execute. There is no SVG, PDF or archive. A per-user quota of 100 MB / 30 days is added on top of the 30 uploads/hour rate limit. |
| Retention | Forever · tied to the ticket lifecycle | **Tied to the lifecycle:** delete media **90 days after a ticket is closed**, at once on ticket delete, and at once on account delete. Uploads never attached to a message are deleted after 24 h. Message rows keep `{removed: true}` so the thread shows "Attachment expired". |

**Council 2** (validation: a fresh four-voice pass on Council 1's output)
- *Upheld:* storage choice, client compression, limits, lifecycle retention.
- *Amended 1:* video uploads over about 6 MB must use resumable (TUS) upload, because a single PUT on a mobile network fails too often. Supabase Storage supports resumable uploads, and the signed-upload token flow must be **verified with a spike** before the build. If signed resumable uploads are not supported, the route issues a short-lived, path-scoped upload token instead, still server-named under `<uid>/`.
- *Amended 2:* the quota and the magic-byte check run on the **server**. The client checks are only for fast feedback.
- *Amended 3:* say the limits in the picker ("Up to 4 photos or 1 video of 30 s"), not after a failure.
- *Rejected:* "keep originals for engineering". A compressed screenshot is enough, and originals double the storage and the privacy exposure.

**Resulting rules (build these):**
- **Per message:** up to 4 items, at most 1 video.
- **Images:** any of jpeg/png/webp/heic in; stored as webp or jpeg, ≤ 2 MB after compression. The bucket limit stays at 5 MB as a backstop.
- **Video:** mp4, mov or webm, ≤ 30 s, ≤ 25 MB. The bucket limit is raised to 25 MB, with a server-side mime + size check per path prefix.
- **DB:** only `{path, mime, size, w?, h?, duration_ms?, removed?}` in the existing jsonb column. **No bytes, thumbnails or base64 in any row.** The video poster is the browser's first frame (`preload="metadata"`); no thumbnail files.
- **Upload is two-step, as today:**
  1. `POST /api/support/attachments {mime, size, durationMs?}` checks quota, rate and type, then returns a path and a signed upload token.
  2. The client PUTs (or uses TUS) directly to Storage. Vercel never carries the bytes.
- **Purge job:** `support_media_purge(p_now, p_limit)` is a set-based select of the expired paths from `support_ticket_messages` joined with `support_tickets` (closed > 90 d, or `deleted_at` set) plus orphans (`storage.objects` in the bucket older than 24 h whose path no message references, `LIMIT 1000`). The route deletes them through the Storage API in batches of 100, then marks the rows `removed`. It runs nightly and is bounded. Account delete calls the same remove for the `<uid>/` prefix.

### 3.9 Smart triage and priority (rules first, AI optional, staff decide)

The existing `lib/support/triage.ts` (kind, area, severity, confidence, `needs_human`) stays the base. It is extended, not replaced.

1. **Impact signals:** deterministic and explainable, EN + AR regexes plus context.

   | Signal | Detected from | Pushes priority to |
   |---|---|---|
   | Money moved wrongly: "charged twice", "refund", "paid but not Pro" | text + kind billing | urgent |
   | Data loss: "data gone", "transactions disappeared", "اختفت بياناتي" | text | urgent |
   | Can't use the app: crash, blank screen, can't sign in | text + kind account | high |
   | Wrong balance / sync mismatch | text + area sync or accounts | high |
   | SMS not captured | area sms | normal (high if "all" / "since update") |
   | Pro subscriber | `user_entitlements` (server lookup) | +1 step, capped at high |
   | Many reports of the same area within 24 h (≥ 3) | count on `(area, created_at)` | flags "possible incident", +1 step |
   | Idea / praise | kind | low |

2. **Output stored on the ticket:**
   - `priority_suggested`
   - `priority_reasons text[]`, for example `{"billing: charged twice","Pro user"}`
   - `triage_source`: `rules`, `ai` or `staff`
   - `priority` is set to the suggestion only when confidence ≥ 0.7. Otherwise the ticket lands in *Needs triage* with the suggestion shown.
3. **Optional AI suggestion** (feature flag `support_ai_triage`, off at launch):
   - For tickets the rules mark `needs_human`, one call to the existing Gemini tier through the server AI client. Input: the subject plus the first message with PII scrubbed. Output: kind, area, severity and a one-line reason, as JSON.
   - Written only as a suggestion (`triage_source = 'ai'`); never auto-applied.
   - Usage is logged like other AI calls, with a hard daily cap.
4. **Staff override:** the right rail shows "Suggested: **Urgent** · charged twice · Pro user" with **Accept** and the priority select. Changing it writes `triage_source = 'staff'` and a `priority` event, so analytics can measure suggestion accuracy (accepted vs overridden), which tells us whether the AI is worth turning on.
5. **SLA stays simple:** first response and resolution only, due times from `platform_settings.support_sla` by priority (3.4). The inbox shows a countdown pill (neutral, then amber under 25% left, then red "Breached 40m"); a breach raises `support.sla_breached`. Re-prioritising recomputes the due times.

### 3.10 Assignment: owner, collaborators, reassign

- **Model:** one **owner** (accountable; drives SLA, "Mine" and `support.awaiting_reply`) plus any number of **collaborators** (sub-assigned helpers who are notified and listed). `support_tickets.assignee_id` stays as the owner, so the indexes and the existing code keep working. Collaborators live in `support_ticket_assignees`.
- **Actions:**
  - *Assign to me* (claim).
  - *Reassign owner*: the previous owner becomes a collaborator unless removed.
  - *Add collaborator* / *Remove collaborator*.
  - *Unassign*.
  - Bulk assign in the inbox.
- **Permissions:**

  | Action | `support.reply` | `support.manage` |
  |---|---|---|
  | Claim an unassigned ticket | ✓ | ✓ |
  | Add self as collaborator | ✓ | ✓ |
  | Add another staff member as collaborator | ✓ (on tickets they own) | ✓ |
  | Reassign owner to someone else / unassign | ✗ (fixes today's unassign gap) | ✓ |
  | Bulk assign | self only | ✓ |

- Every change writes an `assigned` event (`from_value`, `to_value`, role) and an audit row, and raises `support.assigned` for the person added (not for self).
- **Validation:** the target must be an active `admin_staff` holding `support.reply`, checked in `support_assign()`.
- "Mine" = owner or collaborator. The inbox shows the owner avatar plus a "+2" chip.

### 3.11 Internal notes and @-mentions

- Internal notes stay `support_ticket_messages.internal = true`. The user route already filters `internal = false` (`api/support/tickets/[number]/route.ts`), and the list preview trigger ignores internal rows (0346). Both are covered by tests.
- **@-mention:**
  - Typing `@` in the **Internal note** tab opens a staff picker (active staff with `support.view`).
  - The body stores a token `@[Sara](staff:<uuid>)` and renders it as a chip.
  - On save, the route parses the tokens, validates the ids and raises `support.mentioned` per person, which also adds them as a collaborator if they are not one.
- **Guard:** mentions are **only allowed in internal notes**. The public reply composer has no picker, and the server strips `@[...](staff:...)` tokens from public replies to plain text, so no staff id leaks to the user.
- Notes can be edited by their author for 10 minutes and are never deleted (audit). Note bodies never go into push or email (PII-free payloads, #216).

### 3.12 Linear: link an existing issue, or create one from the ticket

**Today:**
- `lib/integrations/linear.ts` `buildIssue()` is the template: title `[#N] Bug report (area)`, a facts list (ticket, severity, area, platform, version), a portal link, priority mapped from severity, and labels feedback + bug/feature.
- The rule is "never an email, a name or message content".
- `integration_outbox` + workspace `LINEAR_API_KEY` create issues (currently postponed, QA-57; the key is not set in Vercel).
- `api/webhooks/linear` syncs the issue state back to the ticket by `linear_issue_id`, adds an internal system note and notifies the user on done.
- The orphan `api/feedback` also posts to Linear.
- The Linear MCP was not authorized in this session, so the template was taken from the repo.

**Options weighed:**

| Path | Actor shown in Linear | Build cost | Membership / no-account handling | Verdict |
|---|---|---|---|---|
| A. In-portal modal → Linear OAuth per staff (`actor=user`) | the staff member | High: OAuth app registration, per-staff encrypted token storage, refresh, revocation, scopes, "not a member" detection | must build CTAs ourselves | Phase 2, only if volume justifies |
| B. In-portal modal → workspace API key (existing outbox) | "buddget support" bot | Low (code exists) | none needed | Kept for the automatic path (vote threshold, optional auto-escalation) |
| **C. In-portal modal → open `linear.new` prefilled, then auto-link back by webhook** | **the staff member** (their own Linear session) | **Low:** a URL builder plus the existing webhook | **Linear handles it:** not signed in → its sign-in; not a member → its "request to join" | **Chosen for launch** |

**Why C:**
- It meets "actor = the staff member" without storing a single Linear token.
- Linear's own pages cover the not-signed-in, sign-up and request-access cases, which are the CTAs the owner asked for, for free.
- It reuses the existing template and the signed webhook.
- The only gap, linking back, is closed by a marker in the description (below).

**Flow (C):**
1. On the ticket detail, the Linear panel shows: **Create Linear issue** · **Link existing**.
2. *Create* opens a modal prefilled from the ticket:
   - Title: `[#124] Bug: SMS from CIB not added`, editable.
   - Team: Buddget (from `linearConfig().teamId`).
   - Priority: from the ticket priority, editable.
   - Type/labels: User feedback + Bug / Feature by kind, editable chips.
   - Description in Markdown, built by an extended `buildIssue()`:
     - **Summary:** one staff-editable paragraph, prefilled from the first user message **after PII scrubbing** (emails, phone numbers, 6+ digit runs, card fragments and the user's name replaced by `[redacted]`).
     - **Steps / expected / actual:** prefilled when the user's text has them, otherwise placeholders.
     - **Facts:** ticket number, severity, area, platform, app version, OS, screen (route), reported at, reopen count.
     - **Media:** "N attachments in the portal" (no links to user media).
     - The portal link `https://admin.buddget.app/?section=support&ticket=<id>`.
     - The marker line `buddget-ticket: 124`.
   - This updates the old "never message content" rule: user wording reaches Linear **only after a staff member has reviewed and edited it in the modal**, and always scrubbed.
3. **Open in Linear** (primary) opens `https://linear.new?team=…&title=…&description=…&priority=…&labels=…` in a new tab. The parameter names must be checked against Linear's docs at build time. If the URL would pass about 7,000 characters, the description is cut at a section boundary and ends with "Full details in the portal". The staff member reviews and submits in Linear as themselves.
4. **Auto-link:**
   - The existing `api/webhooks/linear` also subscribes to `Issue` *create*.
   - When the description contains `buddget-ticket: <n>`, it sets `linear_issue_id` (identifier) and `linear_issue_url` on that ticket, writes a `linked` event and posts an internal system note "Linked to BUD-412 by Sara".
   - The modal polls the ticket for about 60 s and turns into "Linked to BUD-412 ✓". Otherwise it shows "Paste the issue link" as a fallback.
5. **Link existing:** paste a URL or an identifier (`BUD-412`). The server checks the format and, when `LINEAR_API_KEY` is set, that the issue exists. It stores the link, writes an event and an audit row. One ticket links to one issue; many tickets may link to the same issue, which shows as "3 tickets linked" in the panel. Unlink is `support.manage`.
6. **After linking:** status flows back through the existing webhook (in progress / done → ticket in_progress / resolved, user notified). The new `support.linear_done` to-do asks the owner to confirm with the user, rather than resolving silently. The inbox gains a `Linear` filter (linked / not linked).
7. **Permissions:** create/link need `support.reply`; unlink needs `support.manage`. All are audited.

**Phase 2 (only if needed):** Linear OAuth (`actor=user`, scopes `issues:create read`), with tokens stored encrypted per staff member in `admin_staff_integrations` (RLS on, service role only). The modal then creates the issue in place, and the not-connected / not-a-member states show "Connect Linear", "Request access" and "Sign up" CTAs. Trigger for doing it: more than about 50 issues/month created from tickets, or staff asking for in-place create.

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
| Notification events: each support catalogue entry raises one to-do per dedupe key, auto-closes on its rule (owner replies → `awaiting_reply` closes; owner set → `unassigned` closes), and carries a PII-free payload (the #216 catalogue test covers the new entries); `assigned` is not raised on self-assign; `mentioned` goes only to active staff named in an internal note; user-side reminders on day 2 and day 5, then auto-resolve on day 7, each once | `src/lib/admin/notifyEvents.test.ts` (#216, extended), `support.pg.test.ts` (sweep with a frozen `p_now`) |
| SLA: due set on create, priority change and reopen; paused while waiting_user, shifted on resume | `support.pg.test.ts` |
| RLS: as `authenticated` and `anon`, `select`/`insert`/`update` on `support_tickets`, `support_ticket_messages`, `support_ticket_events`, `support_ticket_assignees` return 0 rows or permission denied; `EXECUTE` on the new functions is denied | extend `src/lib/server/admin/__tests__/rbac.pg.test.ts` |
| Ownership via API: another user's number → 404 on GET, reply, close, reopen and csat | extend `src/app/api/support/tickets/[number]/route.test.ts` |
| Analytics RPC: fixed fixture → exact medians, SLA %, CSAT %, buckets in Africa/Cairo across a DST-free boundary; empty range → zeros, not null | `support.pg.test.ts` |
| Close/reopen/CSAT 1-5 routes, 409 on double rate | extend the csat test + new `close/route.test.ts` |
| Multiple assignees: reassign keeps the old owner as a collaborator; a reply-only staff member can add collaborators only on tickets they own; "Mine" includes collaborator tickets; removing the owner without a replacement needs `support.manage` | `support.pg.test.ts`, extend `.../tickets/[id]/route.test.ts` |
| Internal notes and mentions: an internal note never appears in the user GET (including the list preview); a mention token in a public reply is stripped to plain text; a mention of an inactive or unknown staff member raises nothing; a mention raises one `support.mentioned` per person and adds them as a collaborator | `src/lib/support/mentions.test.ts` (parse/strip), extend `.../tickets/[id]/route.test.ts`, extend `api/support/tickets/[number]/route.test.ts` |
| Triage: impact signals (charged twice → urgent, data loss → urgent, can't sign in → high, Pro +1 capped at high, ≥ 3 same-area reports → incident flag); EN + AR; confidence < 0.7 → needs_human with a suggestion; staff override writes `triage_source='staff'` and an event; AI suggestion never auto-applies and is skipped when the flag is off | extend `src/lib/support/triage.test.ts`, route test for `triage_accept` |
| Linear draft: `buildIssue` v2 output has no email, phone, card fragment, user name or attachment URL (scrubber fixtures EN + AR); includes the `buddget-ticket:` marker and the portal link; the `linear.new` URL stays ≤ 7,000 chars with section-boundary truncation; priority and labels map from the ticket | extend `src/lib/integrations/linear.test.ts`, new `src/lib/support/scrub.test.ts` |
| Linear link: the webhook `Issue` create with a marker links the right ticket once (idempotent on replay, bad signature 401, stale timestamp 400); `Link existing` accepts `BUD-412` or a Linear URL and rejects others; unlink needs `support.manage`; `linear_done` raises a to-do and no longer silently resolves | extend `src/lib/integrations/linearWebhook.test.ts`, `api/webhooks/linear` route test |
| Attachments: upload route rejects a 2nd video, over-size per type, over quota (100 MB / 30 d) and wrong type; a magic-byte mismatch deletes the object and marks it removed; purge selects closed > 90 d + orphans > 24 h with a bound, and account delete removes the `<uid>/` prefix; rows never hold bytes (schema check: jsonb keys allow-listed) | extend `src/lib/support/conversation.test.ts` (attachments), `api/support/attachments/route.test.ts` (new), `support.pg.test.ts` (purge select) |

Run in Cairo and New York (`npm test`) as part of `npm run verify`, only when the owner asks.

### 4.2 API journey (extend the existing suite)

Extend `e2e/api/round2/support/support-loop.spec.ts` (same synthetic `qa-e2e-pr-sup-*` users and teardown):
- S7: staff "send & keep in progress" leaves the ticket in Active, not Needs reply; the user sees "We're on it".
- S8: user close → closed, `closed_by=user`, staff notified.
- S9: assign by a reply-only staff to someone else → 403; unassign someone else → 403.
- S10: the #216 tick with a past due raises exactly one `support.sla_breached` to-do, which closes when staff reply.
- S11: an internal note with a mention → the mentioned staff member gets one `support.mentioned` to-do; the user GET never shows the note.
- S12: the webhook replay of a signed `Issue` create with `buddget-ticket: <n>` links the ticket; a second replay is a no-op.

Update the row in `e2e/README.md`.

### 4.3 Playwright UI journey (dev.buddget.app, cloud runner)

New `e2e/journeys/specs/support/submit-reply-see.spec.ts`, listed in `e2e/README.md`:
1. A synthetic `qa-e2e-sup-ui-*` user is signed in via the auth API (cookies written by `@supabase/ssr`). Seeded data is checked on screen first.
2. Settings → Help & feedback → Contact support. Pick "Something's broken", type the text, attach a fixture PNG and a 5 s fixture MP4, then send. Assert the stored image is smaller than the fixture (compressed) and has no EXIF GPS (read back through the signed URL).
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

1. DB: events table, status rename, transition and assign functions (owner + collaborators), triage columns, indexes, tests (deep).
2. Admin: assign fixes, error checks, staff endpoint, composer tabs, internal-note mentions, split send, filters, bulk, triage suggestion with Accept, SLA countdown (complex UI + tests).
2b. Linear: `buildIssue` v2 + scrubber, create modal with `linear.new`, webhook create-link, Link existing (tests first).
2c. Attachments: client compression + EXIF strip, video ≤ 30 s, resumable spike, quota, magic-byte check, purge job, account-delete cleanup (deep).
3. User: new form, status card and timeline, resolve card, close, 5-point CSAT, in-app image viewer, `fromRoute` from the entry points (mockup approval first).
4. Staff notification events in the #216 catalogue (depends on #216 landing), user follow-up sweep.
5. Analytics RPC, rollup, page.
6. Contextual "Report a problem" entries, then shake to report (native).

## 6. Open decisions (for the owner or the council)

- Auto-resolve after 7 days of user silence, and auto-close of resolved tickets after 7 days: confirm the durations.
- CSAT 5-point vs keeping thumbs (the spec proposes 5 faces; thumbs map into it).
- Remove the orphan `/api/feedback` route, or keep it for the Linear escalation (QA-57).
- Shake to report: ship at launch or later.
- Turn on `support_ai_triage` after a month of measuring how often staff override the rule suggestions.
- Linear Phase 2 (in-portal OAuth create): only past about 50 issues/month or on staff request.
- Set `LINEAR_WEBHOOK_SECRET` (and `LINEAR_API_KEY` if Link existing should verify issues) on Vercel; the owner's U1 decision applies.
- Support hours to state in the expectation line ("usually within 24 hours" vs business hours, Cairo).
