# Admin notifications, to-dos and roles: decisions

Date: 2026-12-10. Decides the open questions in `SPEC.md` section 12 and the mockup review for `mockups.html` (PR #216).
Method (owner rule 2026-12-09): council 1 (Architect, Skeptic, Pragmatist, Critic) decided; council 2 (security and limbo, owner's advocate, build cost and design system) attacked the verdict; this file is the final result. Where this file and `SPEC.md` differ, this file wins.

Owner amendment (2026-12-10, binding, not put to the council): per-role routing ships now, with every role receiving every event by default, and customisation available; the owner holds every permission; the owner grants permissions and management to others, and a role given management rights manages permissions and routing only for roles below it, never itself, anything above it or the owner. Q1, Q5 and the mockup items below are written to this amendment.

Owner inputs used: a very small team for now; "for now all admins should receive all notifications, I will change that later"; the owner alone controls email opt-out per admin; roles and permissions must be "easy, very customized, 100% flexibility, good UI"; nothing may sit in limbo with no action.

## Decisions

**Q1. All admins get all, through per-role routing from day one.** There is no `all`/`by_role` mode switch: routing is always by role, and the migration seeds a route (push on, email on) for every role and every event, so every active admin gets every event now. New or duplicated roles start with every event on. The owner (or a delegate, see Q5) can switch any event off for a role at any time; no switch-over step is needed later. `access.financial_request` is always routed only to holders of `financial.approve` (the owner), in every mode. Opening the details still needs the event's `viewPermission`; the Inbox shows the note "Everyone is notified of everything. Details open only with the right permission." Push titles and bodies and every email (immediate and digest) use fixed catalogue text and a link only: never a ticket subject, requester, amount or message text.
Anti-fatigue: when more than 3 to-dos are due for one admin in the same tick, they get one push "N items need you" (collapse key `admin:batch`) in place of one push each. Per-to-do collapse keys stay as in the spec.

**Q2. Quiet hours: deferred.** Not in v1: no `quiet_hours` column, no settings UI, no tick filter. Unanimous in both councils. They can be added later as one additive column.

**Q3. Lock-screen masking: approved.** Admin pushes (`kind: 'admin'`) skip the user's own masking because their content is fixed template text. The catalogue lint test covers push title and body, the email `admin_alert` scenario and the digest, with sample variables, and fails on any email, phone number, name variable or digit run longer than 6.

**Q4. SLA defaults: approved as specified.** They are code constants; retune after two weeks of real use. After escalation, urgent items keep their hourly cadence; high, normal and low items drop to one reminder a day. Reminders never stop until the item is done, auto-closed or dismissed. All cadence logic (severity, overdue bump, escalation, post-escalation daily rate, snooze and wake) lives in one pure function `nextReminderAt(todo, now)` with table-driven unit tests.

**Q5. Delegated management: shipped in v1, strictly downward.** The owner holds every permission (`*`, unchanged) and is the root of all delegation. He can grant `roles.manage` (what roles can do), `notify.routing` (who hears about what) and `staff.manage` (who holds which role) to any role. A holder acts only within these bounds, all enforced in one server-side check used by every write path (role permissions, member extras and denies, routes, member role assignment):
- only roles ranked strictly below their own; never their own role, a role at or above it, or the owner; never a rank value; members can be moved only into roles below their own;
- only permissions they hold themselves (so a delegate can pass `roles.manage` further down, which is safe because the rank bound never lets anyone climb);
- `OWNER_ONLY` keys (`users.delete`, `financial.approve`, `notify.email_optout`) are never grantable;
- danger-level keys need step-up to grant; every save writes an audit diff.
`roles.manage` and `notify.routing` are not seeded into any system role except the owner's; the owner hands them out. Tests cover the escalation-by-edit paths (edit a lower role, then get moved into it; grant via member extras; move a member above oneself). Build order: notifications and Inbox first (spec rollout steps 1-2), then the roles rework (step 3) in a second PR, both in this release behind the same flag.

**Q6. Escalation target: the owner plus a backup role.** Escalations go to the owner. A platform setting `admin_notify_escalation_backup_role` (default `admin`, changeable by the owner) also receives an escalated item that is still untouched after 2 more reminders. Financial access requests cannot be approved by anyone but the owner, so they have no backup and **are never auto-denied or expired**: they stay pending, keep reminding the owner on the urgent cadence, show "Pending 24h+" in the Inbox once a day old, and the requester sees "Awaiting the owner" with the age. (Council 1 proposed a 24h auto-deny; all three council-2 members rejected it as an unrequested money decision that creates its own limbo.)

## Anti-limbo rules (added)

1. `resolveRecipients` never returns an empty set: if nobody is deliverable on any channel, the owner is added.
2. The owner may turn email off for anyone (his control stays literal). If that person has no linked phone, the switch asks for confirmation with the warning "They will get no notifications outside the portal."
3. A suspended or removed assignee is unassigned; the item returns to Unclaimed and reminds everyone routed.
4. Dismiss needs `todos.manage` and a reason, and is audited.
5. If every delivery of an escalation step fails (no phone, email suppressed or bounced), the Inbox shows a "Delivery failed" banner on that item to all admins.

## Mockup verdict: approved with changes

The screens reuse existing parts (`Panel`, `DataTable`, `Pill`, `SegmentedControl`, `Switch`, `OptionChip`, `Button`, `AdminSheet`, `Field`, `SelectField`, `Kpi`), use tokens only, use real 393x852 phone frames, and pair severity colour with a text label. Required changes before build:

1. **44px on the phone.** SegmentedControl segments 36px -> 44px (touch size); chips keep their 32px look with a 44px hit area; Claim, Snooze and Reassign buttons at 44px. The desktop portal keeps 40px nav links and inputs and `sm` buttons (admin density is allowed there).
2. **Remove quiet hours** (the column in Team delivery and any copy).
3. **Mark done** is shown disabled with the reason inline ("Reply to ticket #812 to close this"), not hidden.
4. **To-do sheet actions:** Claim for unclaimed items (routed staff); Reassign and Dismiss only with `todos.manage`.
5. **Notification settings:** remove the "Everyone gets all / By role" segmented control and its copy; show the role x event routing matrix as live (all on by default) with the note "Every role gets every event. Switch off what a role does not need."; add the escalation backup-role selector; show the no-phone email warning. Role editor, Notifications tab: remove the "inactive while Everyone gets all" banner; routes take effect on save; rows for roles the viewer cannot manage are read-only.
6. **Financial request** row: "Pending 24h+" state in the Inbox frames.
7. **Roles:** "Reset to defaults" on system roles; the Members tab's Effective count opens a plain list of what that person can do. Keep the single Save with the plain-language diff.
8. **RTL and language:** admin surfaces (portal, admin push, admin email) are English-only in v1 by decision. The `/admin` root sets `dir="ltr" lang="en"` so an Arabic app shell does not mirror it. Replace physical CSS (timeline dot `left:-20px`, any `left/right/margin-left`) with logical properties. No Arabic frame until the portal is translated.
9. Add frames for the new states in 3, 5 and 6, then the mockups go to the owner as normal for the UI-only approval step.

## Strongest dissent

Build cost (council 2): the roles rework (`roles.manage`, per-member denies, permission levels) is as large as the notification system itself. Resolved by shipping it as a separate second PR after notifications in the same release, not by dropping it, since the owner explicitly asked for delegated, flexible permission management. Council 2's security member also wanted `roles.manage` itself never grantable; the owner's amendment overrides that, and the strict rank bound is the guard. The other open tension is alert fatigue with every role on every event as the team grows; the batch push and the post-escalation daily rate mitigate it until roles are trimmed.
