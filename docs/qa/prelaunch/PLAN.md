# Pre-launch QA plan (2026-12-09)

Goal: one final native build for both stores (Apple has approved the app; Play closed test running) that contains the new onboarding tour and the new budget builder. Everything below is tested before that build, so that only the owner's final manual pass remains.

Where tests run (owner rule, 2026-12-09):
- **Cloud runners:** everything that does not need a simulator: Playwright journeys, API, UI, sync, SMS parser, security, performance, accessibility and visual checks against dev.buddget.app. They report through draft "[QA report] ..." PRs.
- **This Mac:** the iOS simulator (iPhone 17, iOS 27) and the Android emulator (Pixel 7, API 35), for native-only checks. They take turns, never both at once (8 GB). Every heavy command goes through `.claude/heavy.sh`.

## 1. Where we are

**Done:**

| Area | State |
|---|---|
| Onboarding tour v5 | PRs #141 to #146, #153, on dev. iOS English and Arabic walks complete end to end. Flag `onboarding_v2` is staff only (rollout 0). |
| Linear tickets and store-reported bugs | #148 to #150, #155, #158, #159, #162 to #164, #166, #168, #169, #171, #173, all on dev with Opus reviews. |
| Money and data fixes | #131, #139, #140, #151. |
| Sheet buttons on scroll and keyboard | Android passed (#157). iOS fix is #168, being re-tested. |
| Live database | Migrations 0377 to 0385 applied with gates; undo files saved; advisors clean. |
| Builder slices | S1 #160, S2 #165, S3 #161 (on dev), S4 #172, S5 #167, S6 #170, S7 #174. Unit tested and Opus reviewed. No device or journey tests yet. |
| Device rounds | Android round 1 (14 findings) and iOS rounds 1 and 2 (16 findings plus the Arabic tour). |

**In progress:**
- iOS re-test round 3, on dev 48a18acb.
- Builder S8, review and approval.
- The onboarding session's iOS round 2 fixes: the native flag race, Arabic carry-over, bidi numbers, the Debts box, the Goals menu, the Pro card and the money map.

**Left:**
- Builder S9 (blank plan) and S10 (Buddgy chat hand-off). S11, retiring the old builder, waits one release after 100%.
- Everything in section 2.

## 2. What the full run covers

Each item names where it runs: C = cloud runner on dev.buddget.app, L = local simulator or emulator.

**A. User journeys (functional, end to end)**
1. (C) Every journey suite: `e2e/journeys/specs/*`, rounds 2 to 4, `ui`, `api`, `sync`, `sms`, `security`, `perf`, plus the new builder specs `planner/q-flow`, `planner/approve` and `planner/blank`.
2. (C) New journeys, written where no suite covers them:
   - sign-up through the tour to the money map;
   - the builder from each of its four starts, through approval, re-open and "what changed";
   - month rollover;
   - delete account;
   - restore purchases;
   - invite and rewards;
   - Pro paywall and trial.
3. (L) The same core journeys by hand on both phones, with real native plugins: biometric lock, notifications, the document scanner, voice, Shortcuts (iOS), SMS read (Android), and share and export.

**B. Visual and design critique (every screen)**
1. (L) Screen-by-screen critique on both phones using the design-critique framework:
   - first impression;
   - usability;
   - hierarchy;
   - consistency with `docs/DESIGN_SYSTEM.md`;
   - accessibility.
2. (L) Matrix: light, dark, English and Arabic, on a small phone (iPhone SE or 17e, a 360-wide Android) and a large one (Pro Max).
3. (C) Visual snapshots of every route at 360, 393 and 430 widths, in light and dark and in English and Arabic, diffed against the approved mockups where they exist.
4. (C) A component audit: every screen uses `src/components/ui` primitives and tokens; no hard-coded hex, no input off the standard heights, no touch target under 44px.

**C. UX and interaction**
1. (L) Keyboard and sheet behaviour on every sheet (buttons visible above the keyboard and its accessory bar), nested sheets, Android back and iOS swipe-back, discard prompts, scroll position, pull to refresh, empty states, error and offline states.
2. (L) Safe areas (the iPhone camera cutout, home indicator, Android gesture bar) and the status bar on every screen and theme.
3. (C) Copy review in English and Arabic: no "loans", tone, truncation, numbers and currency formatting, and the bidi order of mixed Arabic and digits.

**D. Performance**
1. (L) Cold start and warm start time, time to first data, tab switch and long list scrolling, on both phones, measured.
2. (C) Lighthouse and web vitals on the main routes, bundle size, and the slowest API routes.
3. (C) Database: `EXPLAIN` on new or changed hot queries, `get_advisors`, sync pull size and time for a heavy synthetic user.

**E. Data, money and sync correctness**
1. (C) Money-math suites: budgets, net worth, cards and debts, income, savings, goals, zakat, and builder figures against the golden plans.
2. (C) Sync: two devices, offline edits, conflicts, tombstones, the stale-write guards (0382), and planner answers replay.
3. (C) SMS parser: the real-sample corpus and pairing.

**F. Security and accounts**
1. (C) The `e2e/security` suite: RLS on every table including `planner_answers`, function grants, anon access, the admin portal, and rate limits.
2. (C) Auth: email code, Google and Apple (web parts), two-step, sign-out everywhere, delete account.
3. (L) Native auth: Google and Apple sign-in on both phones, biometric lock, session restore after a kill.

**G. Billing and store compliance**
1. (L) StoreKit sandbox on iOS and Play Billing test on Android: buy, restore, cancel, expire, the founders and tiers paths.
2. (C) Store checks:
   - privacy labels and Data safety against what the app actually collects;
   - account deletion reachable in the app;
   - links to terms and privacy;
   - review-guideline traps such as external payment links.

**H. Stability**
1. (L) Rotation where allowed, low memory and backgrounding, kill and restore, airplane mode, and upgrading from the current store build (data survives, the forced update works).
2. (C) The error log (Sentry) on dev during all runs: every new error triaged.

## 3. Order of work

| Phase | What | Where | Models | Time |
|---|---|---|---|---|
| P0 now | iOS re-test round 3, then Android re-test; builder S8 | local, worktree | Sonnet run, Opus reviews | ~1.5 h |
| P1 | Builder S9 and S10, stacked; all builder PRs integrated onto dev | worktree, dev | Sonnet, Opus reviews | ~2 h |
| P2, in parallel with P1 | Cloud wave 1: every existing suite plus the builder specs against dev (sections A1, E, F1 and F2) | 3 cloud runners, at most 10 synthetic users in total | Sonnet | ~2 h |
| P3 | Full design and UX critique on both phones (B1, B2, C1, C2), iOS then Android; builder screens included | local | Sonnet driver, Opus synthesis | ~4 h |
| P3b, in parallel with P3 | Cloud wave 2: visual snapshots, component audit, copy review, performance, store checks (B3, B4, C3, D2, D3, G2) | 2 cloud runners | Sonnet | ~2 h |
| P4 | Fix waves, ordered by severity, one PR per area, Opus review on deep changes, onto dev | Linear session, onboarding session, worktree agents (at most 2 building at once) | Sonnet fixes, Opus reviews | ~6 to 8 h |
| P5 | Native-only checks (A3, D1, F3, G1, H1) on both phones | local | Sonnet | ~3 h |
| P6 | Full regression: cloud suites again plus a phone re-test of every fix | cloud and local | Sonnet | ~2 h |
| P7 | Owner merges in `pr-order.md` order; release build of both apps on the owner's word | owner, this Mac | none | owner |

Total is about 22 to 26 hours of work. With the 5-hour usage windows this stretches to about 2 to 3 days. The final-build candidate is ready around 2026-12-11 or 2026-12-12. Each usage reset gets a scheduled continue.

## 4. Sessions and models

- **This session (lead, Opus):** orchestration, gates on live changes, councils, merge order, the final report.
- **Linear session (Sonnet with Opus reviews):** app-wide fixes outside onboarding and the builder.
- **Onboarding session:** the tour and onboarding fixes.
- **Builder agents (Sonnet; Opus for engine work and reviews):** the remaining slices and builder fixes.
- **Cloud QA runners (Sonnet):** reused and tagged `qa-runner`, each reporting through a draft "[QA report]" PR.
- **Simulator drivers (Sonnet):** one at a time on this Mac.

Councils (two in a row) stand in for any decision that would otherwise wait for the owner.

## 5. Exit criteria for the final build

1. No P1 or P2 open. P3s are either fixed or listed by the owner as accepted.
2. Every suite in section 2 marked C passes on dev in the last regression, apart from listed known `test.fail` items.
3. Every native check in section 2 marked L has passed on both phones in the last round.
4. Onboarding and the builder have been walked end to end on both phones, in English and Arabic, light and dark.
5. Synthetic users are cleaned up (0 left), advisors are clean, and Sentry shows no new error class.
6. `pr-order.md` is final, and every PR is mergeable in that order.
7. What remains is the owner's manual test, the merges and the release build.

## Added 2026-12-10 (owner)
### A. Admin notifications, reminders and to-dos
- Nothing sits in limbo: every item that needs an admin action (ticket, feedback, failed job, review, owner item) creates a to-do with an owner, a due time and reminders until closed.
- Delivery: push to every admin's phone that has the app, plus email. Email can be turned off per admin only on request to the owner (owner-controlled setting).
- Now: all admins get all notifications. Built so the owner (and roles he grants) can later route notifications by role from the admin portal.
### B. Roles and permissions rework
- Reorganise roles and permissions in the admin portal: fully customisable (custom roles, per-permission toggles, per-role notification routing), simple UI, owner + granted roles manage it.
### C. User feedback and tickets
- Review and test the user-facing feedback/ticket flow: UI/UX, looks, smoothness, clarity, easy follow-up (status, replies, notifications to the user).
- Admin side: same quality; assign staff to tickets; replies and follow-ups; status flow; ticket/feedback analytics (volume, progress, status, response and resolution times); notifications wired to A.
- Tests: deep technical parts (permissions, notification routing, assignment, status transitions) get automated tests; UI gets mockups first (council-approved), then device checks.
