# Feedback and support tickets: decisions

Date: 2026-12-10. Decides what v1 of `SPEC.md` builds. Where this file and `SPEC.md` differ, this file wins.

Method (owner rule 2026-12-09): council 1 (Architect, Skeptic, Pragmatist, Critic) decided from a summary of the spec, the mockups and the owner's goals; council 2 (security and limbo, owner's advocate, build cost and design system) attacked the verdict; the Architect settled the conflicts against the owner's instructions. The attachment limits in SPEC 3.8 already carry their own double council and stand as written, except where noted below.

Owner goals: users feel heard; issues fixed on time with clear triage and visibility in the portal and the Linear backlog; modern, easy, industry-leading UX; not complicated.

## Verdict: approved with changes, about half the spec in v1

All three council-1 voices said "approve with changes" and cut the spec to the core loop. Council 2 upheld the cut but brought back the owner-named items (media, triage, assignees, mentions, Linear, #216 events) in minimal form, and added the security and limbo rules below.

## v1 builds

1. **Statuses:** `open | in_progress | pending | resolved | closed`. `in_progress` is new ("We're on it"). The stored value `pending` is **kept**, not renamed to `waiting_user`: installed native builds bundle the old client and read it. Users see it as "Needs your reply".
   - Every change goes through one SQL function `support_transition` (service role only). It mirrors a pure TypeScript table (`src/lib/support/transitions.ts`), and both are tested against each other.
   - User actions assert that the ticket belongs to the acting user, and lock the row.
   - The user can close a ticket, answer "This solved it" (resolved → closed) or "Still need help" (resolved → open, `reopen_count + 1`). "Still need help" is capped at 3 reopens; after that the user starts a new conversation.
   - A user reply moves `pending` and `resolved` to `open`, and leaves `in_progress` as it is. The desk still sees the ticket as needing a reply, because the user spoke last.
   - Old clients: the user API keeps `status` and `display_status` in their old domains (`in_progress` is sent as `open`). The new state travels in an added field, `stage`.
2. **History:** a minimal `support_ticket_events` table (created, status, assigned, priority, reopened, linked). It is indexed on `(ticket_id, created_at)` plus FK indexes; RLS is on with no policies and no grants. No rollup.
3. **Assignment:**
   - One owner (`assignee_id`) plus collaborators (`support_ticket_assignees`).
   - `support.reply` may claim an unassigned ticket, add themselves, and add others only on tickets they own.
   - Reassigning or unassigning someone else needs `support.manage`. This fixes the current unassign gap.
   - Targets must be active staff. Permissions live in one pure function, tested as a matrix.
4. **Reliability:** the reply insert error is checked (500, no audit, no push). The admin status path goes through `support_transition`.
5. **SLA:**
   - Code constants by priority: first response 4/8/24/48 h and resolution 24/72/120/240 h for urgent/high/normal/low. They are set on create, on a priority change and on reopen.
   - While a ticket is `pending`, the clock is paused (`sla_paused_at`). On resume, the resolution due time moves forward by the time spent waiting.
   - The inbox pill reads neutral, then amber under 25% left, then red "Breached". It shows "Waiting on user" while paused.
   - There is no `platform_settings` policy.
6. **Triage:**
   - Rules only, EN + AR, with Arabic normalized and input capped at 4,000 characters.
   - Signals:
     - charged twice / refund / paid but not Pro → urgent
     - data loss → urgent
     - crash / can't sign in → high
     - wrong balance → high
     - Pro subscriber → one step higher, capped at high
     - idea → low
   - The output is `priority_suggested` plus `priority_reasons`. Tickets are created at `normal` priority, so they always have SLA due times.
   - The suggestion shows as a "Suggested" chip with Accept and is **never auto-applied** (urgent is never set silently). A "Needs triage" inbox view lists unaccepted suggestions, urgent first.
   - No incident detection, no AI.
7. **Internal notes and @-mentions:**
   - Reply / Internal note tabs.
   - In a note, a staff picker inserts `@[Name](staff:uuid)`. The server validates the ids, adds the people named as collaborators and raises `support.mentioned`.
   - Mention tokens are stripped to plain text from public replies. Internal notes stay out of every user query and every push.
8. **Admin desk:**
   - One Send button with a menu: "Send & wait for user" (default), "Send & keep in progress" and "Send & resolve".
   - SLA pill, triage chip, owner and collaborators panel, and Linear panel.
   - New inbox views "Needs triage" and **"Stale"** (`pending` or `resolved` for more than 7 days, for manual close until the follow-up crons ship).
   - No 3-column redesign.
9. **User screens:**
   - New message: 4 topic `SelectableCard`s in a 2×2 grid (Problem, Question, Idea, Billing & account), no default, each at least 44 px.
   - One required field (at least 10 characters), with the subject derived from it, and the expectation line "A person replies, usually within a day."
   - One status card pinned above the composer that changes state: a status line with relative time, then on resolve "Did this solve it?" with Yes, close it / No, I still need help.
   - The list is grouped into Needs your reply / Open / Resolved & closed, using an additive `Badge size="sm"` (sentence case).
   - Thumbs CSAT is kept. Every string is in EN and AR, with logical CSS and `<bdi>` around ticket and issue ids.
   - The old `chosen` + `title` submit shape is still accepted.
10. **Attachments** (SPEC 3.8 rules, server-enforced):
    - Up to 4 items per message, at most 1 video.
    - Images: jpeg/png/webp/heic, compressed on the device (≤ 1600 px, webp/jpeg q0.8, EXIF dropped by the re-encode), with a 5 MB server limit as the backstop for old clients that upload originals.
    - Video: mp4/mov/webm, ≤ 30 s, ≤ 25 MB, one signed single-shot upload (no resumable spike).
    - Quota: 100 MB per 30 days per user, from `storage.objects` plus live reservations (migration 0402): the upload route reserves the bytes in one locked call (`support_reserve_upload`) before it signs a link, so parallel uploads cannot pass the quota. A reservation lapses with its link (2 h + 5 min) or is released when signing or the device upload fails.
    - Magic bytes are checked when a file is attached to a message. On a mismatch the object is deleted and the attachment is refused.
    - The server names every path under `<uid>/`. Bucket `allowed_mime_types` and `file_size_limit` are set on the bucket itself.
    - The `<uid>/` prefix is purged on account delete. The admin shows media only as `<img>` / `<video controls>`.
11. **Linear:**
    - **Link existing** takes `BUD-123` or a `linear.app/.../issue/BUD-123` URL. Only an identifier matching a strict pattern is stored, and the link is built from it.
    - **Create issue** opens `linear.new` prefilled with the title "Ticket #N: <category>", facts (number, priority, area, platform, version) and the marker `buddget-ticket: N`. **No user text goes in the URL** (it lands in browser history).
    - A "Copy summary" button copies the first user message with PII scrubbed, for the staff member to paste after review.
    - The webhook `Issue` *create* with the marker links a ticket only when it is not linked yet (signature and timestamp checked as today).
    - The marker is signed (2026-12-10): `buddget-ticket: N.<tag>`, where the tag is an HMAC of the ticket number under a key derived from `LINEAR_WEBHOOK_SECRET` (`src/lib/integrations/linearMarker.ts`). The server builds the `linear.new` link; without the secret there is no Create button. Unsigned or edited markers link nothing (no unsigned markers existed live: 0 linked tickets).
    - Single use (2026-12-10, migration 0407): the marker is `buddget-ticket: N.<nonce>.<tag>`. Each "Create in Linear" click asks the server (`op: linear_draft`) for a fresh nonce, stored in `support_tickets.linear_marker_nonce` and signed into the tag. The webhook links only while the stored nonce matches and clears it in the same conditional update, so a real marker copied into a second issue, or reused after an unlink, links nothing, and a newer click retires older drafts. A manual link clears it too. Markers from before 0407 (no nonce) link nothing; staff click again or link by id. Remaining edge: if the webhook for the first issue is lost, a copy of that same marker could link first; staff see the issue id in the event trail and can re-point it.
    - `linear.new` parameters checked against Linear's developer docs on 2026-12-10: `title`, `description`, `priority` (`urgent|high|medium|low`) are right; the team can only be set in the path (`/team/<key>/new`), so the issue lands in the staff member's default team.
    - No Linear token is stored.
12. **Staff alerts:** one adapter, `emitAdminEvent(kind, refId)`, named after the #216 catalogue keys (`support.ticket_new`, `support.reopened`, `support.assigned`, `support.mentioned`, `support.csat_negative`, `support.awaiting_reply`). It is a no-op with a TODO naming `claude/admin-notify-roles` until that system lands on the base. It is not a second notification system.

## Deferred (what's left)

- Owner-named, cut to minimal: analytics beyond today's KPI tiles (median times, page, RPC, rollup); follow-up reminders; collaborators bulk actions.
- Crons: user reminders, auto-resolve, auto-close of resolved tickets, 90-day and orphan media purge. The "Stale" view covers the gap by hand.
- Resumable video upload, the 5-face CSAT, the in-app image viewer, "Report a problem" from error toasts, shake-to-report, saved-view rail, keyboard shortcuts, soft delete, AI triage, incident detection.
- Unassigning tickets when a staff member is deactivated: #216's anti-limbo rule 3 covers it once that system lands.

## Conflicts settled

- **Adapter vs. drop it (build cost) vs. a push fallback (security):** kept as a no-op. The owner's brief forbids a second notification system, and #216 owns delivery.
- **One PR vs. three stacked PRs (build cost):** one PR with commits in slices, as the owner asked.
- **`waiting_user` rename (spec, security):** rejected. Native compatibility wins.
- **4-step timeline + separate resolve card (spec):** merged into one state card (Critic, Intercom pattern).
- **`linear.new` with the user's summary (spec):** rejected. Only facts and the marker go in the URL; the summary is copied.

## Mockups

The built user screens differ from `mockups.html` frames 2-3 (4 topic cards instead of 6, one merged status card instead of a timeline + resolve card). All user and admin UI is labelled **Manual verification required**: the owner checks a dev.buddget.app screenshot in EN and AR before merge.

## Strongest dissent

Build cost (council 2) held that ten items is too much for one PR, and that the mockups should be revised before the user UI is built. It was overruled by the owner's one-PR instruction; the risk is carried by slicing the commits and labelling the UI for manual verification. The owner's advocate wanted median response times on the KPI tiles now; deferred with the analytics page.
