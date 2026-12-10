# Support UI design critique (PR #227, `claude/feedback-tickets-ui`)

Date: 2026-12-10. Build: dev.buddget.app at `c0e68ca4` (origin/dev HEAD, deployment SHA checked; Supabase `tzioppxwsljhlglyducm`).

Method: `e2e/ui/support-ui-shots.mjs` (Playwright, 393x852 at 2x, Africa/Cairo) signed in two synthetic users
(`qa-e2e-supportui-*`, one with 6 seeded tickets in every user-visible stage, one empty) through the auth API, seeded
tickets and one photo through the app's own submit and upload routes, staff replies and status moves through the
service role (`support_ticket_messages` rows and `support_transition`, as the admin desk does), and captured each
screen in EN and AR, light and dark. Capture stopped unless a seeded subject was on screen. Both users, their tickets
and their uploads were deleted in a `finally`; 0 `qa-e2e-supportui%` users left (count only).

Lenses: `design:design-critique`, `ui-ux-pro-max`, `ecc:make-interfaces-feel-better`, `design:accessibility-review`,
against `docs/DESIGN_SYSTEM.md` and the rest of the app (Settings rows, `V3SheetHeader` sheets, Buddgy chat).

Screenshots: `docs/qa/prelaunch/support-ui-shots/<lang>-<theme>/<NN>-<screen>.png` (1x copies). Shot numbers below
refer to those files; `*` means every combo.

Not captured: the admin desk ticket view. Portal sign-in needs the staff password plus a code emailed to the staff
address; a synthetic `@buddget-qa.test` user cannot receive it, and minting an admin session row on the live database
to get around that was not done. The desk was reviewed from code only (no findings raised from code alone).
Upload progress (the ring) was not held on screen; reviewed from code.

## Overall impression

The flow is right and modern: four topic cards, one message field, a chat thread with a pinned status card and a
clear resolved question, all built from the shared primitives (`SelectableCard`, `SettingsRow`, `Badge`,
`EmptyState`, `IconButton`, `V3SheetHeader`). Dark mode holds up. The weak spot is the conversation list, which
reads as a wall of wrapped text, and Arabic, where mixed-direction strings break.

## Findings

Severity: **High** = breaks reading or a task on the main path; **Medium** = clear quality or consistency problem;
**Low** = polish.

| ID | Sev | Screen (shots) | Finding | Recommendation |
|---|---|---|---|---|
| S1 | High | Your messages list (`*/02`, `*/03`) | The trailing column (a long relative time, "less than a minute ago" / "منذ 3 دقائق", above the stage badge) takes ~45% of the row. The subject wraps to 4-6 lines and the last-message preview is not clamped at all, so one row is up to 220 px tall and the preview stops mid-word ("…come back to you toda", "reaches your c") from the 90-character cut. Three rows fill the screen. | Compact time (clock time today, day + month otherwise, like a chat list); clamp subject and preview to 2 lines each. Needs an additive clamp option on `SettingsRow` (default unchanged). |
| S2 | High | List, Arabic (`ar-*/02`) | Bidi: the preview is one string "<who>: <body>" in a `dir="auto"` span. With the Arabic prefix and an English body it renders "Thanks for the :فريق بادجت" and the final period jumps to the line start (".today"). | Wrap prefix and body in Unicode isolates and set the paragraph direction from the app language, so each part keeps its own order. |
| S3 | Medium | New message, Arabic (`ar-*/13`, `ar-*/14`, `ar-*/15`) | Arabic prose lines sit in LTR blocks without `dir="auto"`: the expectation line, the attachment limits and the context note print with the full stop on the wrong end (".يردّ عليك…", ".حتى 4"). | `dir="auto"` on those text nodes (same as message bubbles and `SettingsRow` subtitles already do). |
| S4 | Medium | Resolved thread (`*/10`) | Three asks at once: the CSAT card ("How did we do?"), "Did this solve it?" with two full-width buttons, and the reply bar. The rating comes before the person has said whether it was solved. | Show the CSAT card once the conversation is closed, not while it is resolved and waiting for the answer. |
| S5 | Medium | Thread header + status card (`*/04`, `*/05`, `*/09`, `*/11`) | The stage is said twice: a badge under the title and the status card title right above the reply bar ("Needs your reply" / "Needs your reply"). The card (~100 px) plus the header badge crowd a 393x852 screen; in `*/04` the staff reply is cut off behind the card on open. | Keep the status card (DECISIONS item 9) and drop the header badge in the thread (keep `#number`). |
| S6 | Low | New message, attachments header (`*/13`, `*/14`) | "Photos or a video" wraps to two lines because the limits text sits beside it (`justify-between`). | Put the limits line under the label. |
| S7 | Low | Help entry (`*/01`) | "Your messages" shows the unread count but no chevron; the rows above and below have one, so it reads as a different kind of row. | Show the badge and the chevron. |
| S8 | Low | Attachment tiles (`*/15`) | The remove button is a 24 px circle on the tile corner; its 44 px hit area (IconButton `after:`) reaches ~10 px into the next tile across a 10 px gap. | Widen the tile gap to 12-16 px so hit areas do not overlap. |
| S9 | Low | List vs thread (`*/02`, `*/04`) | The same staff reply is "buddget team:" in the list and "Mona" in the thread. | Use one label. Needs the staff first name in the list API. |
| S10 | Low | Closed thread (`*/11`) | Status card says "Closed" and then "This conversation is closed." | Drop the repeated note for `closed`, or make it say what to do (start a new one; the button already does). |
| S11 | Low | Thread status card (`*/04`, `*/05`, `*/09`) | "Close conversation" is a grey ghost text button on every open status card, top-end; it competes with the status text for a rare action. | Leave as is for v1, or move into a header overflow later. |
| S12 | Low | Sending (`en-light/22`) | While sending, the button shows the spinner and the send glyph side by side. | Hide the glyph while `loading` (or let the spinner replace it). |

### What works well

- Topic cards: real radio semantics (`SelectableCard` radio in a `radiogroup`), fill + border + icon chip change on
  selection, hint line under each. The send button says why it is disabled ("Choose a topic to continue.").
- Thread: grouped bubbles, day pills, sent ticks, timestamps in Latin digits, user bubble on brand teal with
  `on-primary` text (light 5.6:1, dark 7.7:1).
- Failed upload: red-bordered tile with a retry glyph plus an error line that says what to do.
- Offline and error states use `EmptyState` with a Try again button; dark mode passes on all screens checked.
- Touch targets: every control is 44 px or more (IconButton hit areas, `size="touch"` buttons, 88 px topic cards).

### Accessibility notes (WCAG 2.1 AA)

- Contrast: muted 11 px timestamps `#687371` on white 4.9:1, dark `#748380` on `#111917` ~4.6:1; badges use the
  soft/ink token pairs, all above 4.5:1. Pass.
- Names: icon buttons carry `aria-label`s; the unread dot has `role="img"` + label; upload tiles are progressbars with
  values. Pass.
- S2/S3 are also a 1.3.2 (meaningful sequence) issue for Arabic screen-reader order.

## Council 1

Skeptic, Pragmatist and Critic (fresh Sonnet subagents), given only this findings table, the screenshots and
`docs/DESIGN_SYSTEM.md`. Verdict = majority; "Ship" = must ship before the first store build.

| ID | Skeptic | Pragmatist | Critic | Verdict | Ship |
|---|---|---|---|---|---|
| S1 | Amend | Amend | Keep | **Keep, amended**: 2-line clamp on subject and preview (additive `SettingsRow` prop, default unchanged), CSS clamp instead of the mid-word 90-character cut, compact time. Skeptic: rows measure ~150 px, not 220, and the long time strings come partly from seconds-old seed data; the wrap is still real. | Yes |
| S2 | Keep | Amend (local isolates) | Keep, raise to High | **Keep**: isolate the sender label and the body. | Yes |
| S3 | Amend | Keep | Amend, raise | **Keep, widened**: `dir="auto"` on every Arabic prose node of the new-message form (section labels, card hints, expectation line, limits, context note, footer hint). | Yes |
| S4 | Keep (if a conditional) | Keep | Keep, not must | **Keep**: CSAT card only once the conversation is closed. | Yes (2 of 3) |
| S5 | Amend | Amend | Amend | **Rescoped**: the real defect is that a thread opens with the newest message hidden behind the status card (`*/04`). Fix the scroll; the duplicate header badge stays (DECISIONS item 9 chose it). | Yes (scroll) |
| S6 | Keep | Keep | Keep | Keep, Low | No |
| S7 | Keep | Keep | Keep | Keep, Low | No |
| S8 | Drop | Amend | Keep | Split, Low | No |
| S9 | Drop | Drop | Drop | **Drop** (needs an API change; not wrong) | No |
| S10 | Amend | Keep | Keep | Keep, Low | No |
| S11 | Drop | Drop | Keep as is | **Drop** (no change) | No |
| S12 | Keep | Keep | Keep | Keep, Low | No |

Raised by the Critic as missed:

- **M1** CSAT thumb chips under 44 px (Medium). Checked in code: `OptionChip size="md"` is 40 px visual with a 44 px
  invisible hit area (`HIT_AREA`), the design-system pattern. **Dropped.**
- **M2** Arabic alignment looks like a broken mirror inside the LTR layout (Medium). Partly the same defect as S3
  (period/question mark on the wrong end). Making every Arabic block right-aligned would contradict the app-wide rule
  (layout stays LTR; `SettingsRow` pairs `dir="auto"` with `text-left`). **Folded into S3** for ordering; alignment
  policy left to the app-wide design system.
- **M3** 10-11 px Arabic badges and timestamps are hard to read (Low-Medium). App-wide type-scale question, not this
  PR. **Deferred.**

## Council 2

One fresh Opus subagent in three voices (owner's advocate, design-system guardian, release risk), given council 1's
verdict, the findings, the screenshots, `DESIGN_SYSTEM.md`, DECISIONS and the code.

| ID | Council 2 | Final |
|---|---|---|
| S1 | Uphold | Launch |
| S2 | **Overturn, widened**: the list subject has no `dir="auto"` either, so an Arabic subject prints "البنك." with the stop on the wrong end (EN shots too). Fix in the consumer, not the shared row. | Launch |
| S3 | Uphold | Launch |
| S4 | Uphold; no conflict with DECISIONS item 9 (it keeps thumbs CSAT, says nothing about timing). | Launch |
| S5 | **Overturn**: fix the scroll *and* drop the thread-header badge (keep `#number`). Item 9 picks the status card and the list badge; it never asks for a badge in the thread header. Scroll cause: `SupportThread` scrolls to the end before the photo loads; the photo then pushes the newest reply under the card. | Launch |
| S6 | **Overturn -> launch** (one class, no risk) | Launch |
| S7 | **Overturn -> launch**: reuse `SupportUnreadTrailing` (badge + chevron) in `HelpCard`. | Launch |
| S8 | **Overturn -> launch**: overlapping 44 px hit areas break the 44 px rule; widen the gap. | Launch |
| S9 | Uphold (drop) | Dropped |
| S10 | **Overturn -> launch** (one condition) | Launch |
| S11 | Uphold (drop) | Dropped |
| S12 | **Overturn -> launch** (glyph hidden while loading, in the consumer; `Button` unchanged) | Launch |
| M1 | Uphold (drop) | Dropped |
| M2 | Uphold (folded into S3) | Via S3 |
| M3 | Uphold (deferred, app-wide type scale) | Deferred |

Strongest dissent (owner's advocate, S4): with the auto-close cron deferred, CSAT is asked only when the person taps
"Yes, close it" or staff close the ticket, so ratings and the `support.csat_negative` signal may drop. Accepted
because the card appears right after "Yes, close it". If the auto-close cron slips past launch, show CSAT on resolved
tickets older than 7 days.

## Fixes (branch `claude/feedback-tickets-ui`)

Every finding the councils put in the launch set, from existing parts only (tokens, no hex, no new component):

| ID | Change | Files |
|---|---|---|
| S1 | List rows clamp subject and preview to 2 lines (new additive `SettingsRow` prop `clamp`, default off, so every other row is unchanged); the 90-character cut is now a 200-character cap behind the CSS clamp; the time reads as the clock time today and "8 Dec" / "8 ديسمبر" otherwise. | `SettingsRow.tsx`, `support/SupportConversationList.tsx` |
| S2 | Subject, sender label and preview body each sit in a first-strong bidi isolate (U+2068/U+2069), so Arabic and English keep their own order inside the LTR row. | `support/SupportConversationList.tsx` |
| S3 | `dir="auto"` (with `text-left`, the `SettingsRow` pattern, so the layout stays LTR) on the new-message section label, topic hints, expectation line, limits, context note, footer hint and error, the attachment error, the status card notes and the reply bar's offline line. | `SupportNewConversation.tsx`, `AttachmentStrip.tsx`, `SupportStatusCard.tsx`, `SupportComposer.tsx` |
| S4 | The CSAT card shows once the conversation is closed (it appears right after "Yes, close it"); while resolved, only "Did this solve it?" asks. Client-side only: the API's `can_rate` is unchanged, so installed builds behave as before. | `support/SupportThread.tsx` |
| S5 | Thread header keeps `#number` only (the status card carries the stage). The thread stays pinned to the newest message while content grows after the first scroll (a photo loading, the status card or keyboard resizing the view), through a `ResizeObserver`; scrolling up releases the pin. | `support/SupportMessagesSheet.tsx`, `support/SupportThread.tsx` |
| S6 | Attachment limits line sits under the label. | `support/SupportNewConversation.tsx` |
| S7 | "Your messages" reuses `SupportUnreadTrailing` (count badge + chevron), the same trailing the Settings hub row uses. | `hub/HelpCard.tsx` |
| S8 | Attachment tile gap 10 -> 16 px, so a remove button's 44 px hit area no longer reaches the next tile. | `support/AttachmentStrip.tsx` |
| S10 | Closed status card shows "Closed" and the time only. | `support/SupportStatusCard.tsx` |
| S12 | Send glyph hidden while sending; the spinner stands alone. | `support/SupportNewConversation.tsx` |

Not changed: S9 (staff name in the list, needs an API field), S11 (as is), M1 (already 44 px hit area), M3 (app-wide
Arabic type scale), the admin desk (not reachable for capture).

Verification (2026-12-10): scoped `tsc` clean; eslint clean on the changed files; `src/lib/support/**`,
`src/app/api/support/**`, `SettingsRow.test.tsx`, `rtlDirection.test.ts`, `noHardcodedHex`, `noStyledRawButtons`
and `sheetHeaders` guards: 22 files, 218 tests passed in Africa/Cairo and in America/New_York.

Labels: S1-S3, S6-S8, S10, S12 are UI-only: **Manual verification required** (owner checks dev.buddget.app in EN and
AR after the merge to dev). S4 and S5 change behaviour (when CSAT appears, scroll pinning): **Manual verification
required**, with these checks: a thread with a photo opens on the newest message; scrolling up is not pulled back
down; the CSAT card appears right after "Yes, close it".

Screens to re-capture after the merge to dev (`node e2e/ui/support-ui-shots.mjs`): 01 help entry, 02/03 list,
04/05/09/10/11/12 threads (header, status card, CSAT), 13/14/15 new message, 22 sending.
