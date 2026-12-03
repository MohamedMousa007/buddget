# Onboarding campaign specs (round4, onb-*)

Import `test, expect` from `./guard` only. Flag on (`test.use({ onboarding: true })`), web (5 steps) unless `@native-sim`, English selectors except onb-7, one `qa-e2e-*` user per test (fixture deletes it). `onb-helpers.ts` holds the step helpers and the simulated native shell (`asNative`, `edgeSwipe`). Known defects are pinned as today's behaviour with a `known-bug` annotation (`knownBug()`), never `test.fail`. 77 tests (gate G3 added H6; round 5 added 16; see README-round5.md). Round 5 changes are not compiled or run yet.

Run: `QA_BASE=https://dev.buddget.app QA_WORKERS=1 npx playwright test e2e/journeys/specs/round4/onb-1-about.spec.ts --reporter=line` (one file per group, then `cleanup.ts --mine` and `--check-mine`).

| File | Test | Covers (matrix rows / edge cases) |
|---|---|---|
| onb-1-about | B1 | fresh account to /start, 5 steps, no Back, empty prefill, Continue disabled |
| | B2 | blank / spaces-only name |
| | B3 | `user` / `local` typed by hand accepted; prefill blank on stored default |
| | B4 | 40 chars ok, 41 cut |
| | B5 | Arabic name; emoji + padding trimmed; name in next title |
| | B6 | EG / AE / SA country + currency (rows 1-3, 11-13 country axis) |
| | B7 | Other + USD/EUR/GBP/EGP/AED/SAR (rows 4-9) |
| | B8 | ONB-02 pinned: Other keeps the old country (asserts `AE`) |
| | B9 | language toggle, user_settings.language (language axis only) |
| onb-2-goals | G1 | none + 5 singles: goals and priorities |
| | G2 | all 10 pairs |
| | G3 | 3-pick replaces oldest (row 17), server priorities |
| | G4 | unselect to zero |
| | G5 | draft dropped without Continue, restored after |
| | G6 | runout+debt reach server priorities |
| onb-3-accounts | C1 | Continue disabled with none; "later" path, no reveal |
| | C2 | ONB-05 pinned: "later" reports step_complete, no step_skip |
| | C3 | cash only, reveal, one cash row |
| | C4 | bank + wallet, provider shown, Back from reveal |
| | C5 | zero, decimal, 12-digit; Cash id-stable (no duplicate) |
| | C6 | negative cannot be typed |
| | C7 | three kinds, "Across 3 accounts", cells |
| | C8 | mixed currency: rows counted without the system Cash (`systemCashId`), headline = 1,000 + 100 USD at the live rate |
| | C9a | ONB-06 pinned: dblclick lands on Income, one bank row |
| | C9b | two real taps 150 ms apart: stays on accounts, one row (red = human taps trigger ONB-06) |
| onb-4-income | I1 | 0, blank, 1e5 rejected; .5 and Arabic digits ok; no accounts reveal |
| | I2 | decimal, 12 digits, 13 digits truncated, minus dropped |
| | I3 | chips 1/15/25/28, custom 29/30/31, one source |
| | I4 | custom 0/00 ignored |
| | I5 | ONB-03 pinned: custom 32 shows 32, saves 31 |
| | I6 | ONB-03 pinned: cleared custom saves the old 17 |
| | I7 | reveal maths: days, floor(balance/days), cells |
| | I8 | payday today, tomorrow, 29-31 month-end clamp |
| | I9 | Steady / It varies persisted |
| | I10 | "I don't have regular income" |
| | I11 | Back + re-save edits the same source |
| | I12 | double-tap Continue, one source |
| onb-5-budget-handoff | H1 | Build my budget: /budget-setup, doneAt, completed{budget:true}, summary chips (`/Income\s*(E£\s*)?5,000/i`) |
| | H2 | Maybe later: /flow, final, no re-offer, `/start` redirects |
| | H3 | ONB-01 (expected fail): debt goal studio intent stays mixed (draft in `buddget-ui-settings`) |
| | H4 | studio confirm card shows onboarding income (decline re-ask NOT covered: label unverified) |
| | H5 | summary without income/accounts |
| | H6 | ENG-21 (#103): "I don't have regular income" > Build > Studio income 0 accepted, follow-ups skipped > review "Ready to activate" > Activate sets `active_budget_plan_id`; spend basis + `incomeOverride` (stubbed AI) |
| | M1-M9, M11 | matrix rows 1-9 and 11 as full journeys (persisted profile, goals, priorities, income day/stability, accounts, exit route) |
| onb-6-resume-nav | R1 | Skip step 1, skippedAt, skipped event, Flow card, Continue setup |
| | R2 | Skip at step 4 resumes at step 4; name and goals polled on the server (G3: they land about 4 s later) |
| | R3 | Skip on last step is not done |
| | R4 | Back chain, absent on step 1, values kept |
| | R5 | reload resume with goals + name |
| | R6 | `@native-sim` iOS edge swipe (touch events, fake iOS shell): step 2 > 1, then step 1 leaves like Skip. Replaces the web browser-back premise (R2b) |
| | R8 | Skip on steps 2 and 3, Continue setup resumes at each |
| | R7 | native record at Automate resumes on web at budget (relies on the pull adopting the patched server row) |
| | E2 | flag off: never offered, `/start` goes to Flow |
| onb-7-arabic | A1 | Arabic via step 1's control: RTL, Arabic copy and name, ٣٠٠٠ / ٥٠٠٠ saved as 3000 / 5000, accounts and income reveal maths, budget summary, Studio opener in Arabic |
| | A2 | RTL Back chevron (right side, rotated), values kept, absent on step 1 |
| onb-8-native-sim | N1-ios, N1-android | `@native-sim` 6 steps, Automate 5 of 6 with both cards, budget 6 of 6 |
| | N2 / N3 | Android SMS Turn on: granted (Done, token, gate) / denied (stays off) |
| | N4-ios, N4-android | ONB-04 pinned: SMS Not now leaves the step, push never answered |
| | N5 / N6 / N7 / N8 | push allowed / Not now (later + time) / OS denied / plugin rejects (UI-06 note) |
| | N9 | iOS armed, no SMS: "Not confirmed yet" |
| | N10 | app record at Automate resumes on the web at budget (5 of 5) |
| land-local | LP1, LP5, LP3 | QA sweep 2026-12-01 lane L1: persona onboarding (P1 EG 40-char name, bank+cash, salary 25th; P5 no income; P3 Other+USD, accounts later) > Build > Studio walk > Activate, then 13 surfaces on UI + store + server, reload, browser back, cold sign-in in a fresh context. Soft checks, `L1 {json}` log lines. Run with `-c e2e/journeys/playwright.config.ts --project mobile` |
| s3-api-run (+ s3-api-probe.mjs) | – | QA sweep 2026-12-01 lane S3: runs the legacy `e2e/api/*.mjs` scripts and a copy of `e2e/security/api-probe.mjs` against `QA_BASE` with `qa-e2e-*` users from `createConfirmedUser` instead of the fixed `qa-api-*`/`qa-sec-*` accounts; seeds B rows for cross-user/RLS and checks them server-side afterwards; deletes its users in `finally`. `npx tsx e2e/journeys/specs/round4/s3-api-run.ts one auth-matrix input-matrix nan-probe money-rpc`, `... probe net ttl`, `... two probe-rls cross-user` |

## Not covered
- Matrix rows 10, 12-16, 17 as journeys (equivalent classes covered by M-rows, I3/I8, G3).
- Native: onb-8 covers the web layer of rows 18-48 (`@native-sim`); the real OS permission dialogs, the iOS guide and Android hardware back are **Native verification required**.
- Identifier modes (last4 / label) and provider catalogue breadth.
- Pre-rollout / held-data eligibility (**Blocked**: the fixture signs in before any seed), two sign-ins in one tab, slow-sync races, reveal "-0".
