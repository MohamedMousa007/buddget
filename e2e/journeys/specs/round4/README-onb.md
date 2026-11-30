# Onboarding campaign specs (round4, onb-*)

Import `test, expect` from `./guard` only. Flag on (`test.use({ onboarding: true })`), web (5 steps), English selectors, one `qa-e2e-*` user per test (fixture deletes it). `onb-helpers.ts` holds the step helpers. Expected-failure tests use `test.fail(true, 'ONB-NN: ...')`. 59 tests. Nothing here has been compiled or run.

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
| | B8 | ONB-02 (expected fail): Other keeps old country |
| | B9 | language toggle, user_settings.language (language axis only) |
| onb-2-goals | G1 | none + 5 singles: goals and priorities |
| | G2 | all 10 pairs |
| | G3 | 3-pick replaces oldest (row 17), server priorities |
| | G4 | unselect to zero |
| | G5 | draft dropped without Continue, restored after |
| | G6 | runout+debt reach server priorities |
| onb-3-accounts | C1 | Continue disabled with none; "later" path, no reveal |
| | C2 | ONB-05 (expected fail): "later" emits step_skip |
| | C3 | cash only, reveal, one cash row |
| | C4 | bank + wallet, provider shown, Back from reveal |
| | C5 | zero, decimal, 12-digit; Cash id-stable (no duplicate) |
| | C6 | negative cannot be typed |
| | C7 | three kinds, "Across 3 accounts", cells |
| | C8 | mixed currency converted (currency control selector UNVERIFIED) |
| | C9 | double-tap Add account |
| onb-4-income | I1 | 0, blank, 1e5 rejected; .5 and Arabic digits ok; no accounts reveal |
| | I2 | decimal, 12 digits, 13 digits truncated, minus dropped |
| | I3 | chips 1/15/25/28, custom 29/30/31, one source |
| | I4 | custom 0/00 ignored |
| | I5 | ONB-03 (expected fail): custom 32 shows 32, saves 31 |
| | I6 | ONB-03 (expected fail): cleared custom keeps old day |
| | I7 | reveal maths: days, floor(balance/days), cells |
| | I8 | payday today, tomorrow, 29-31 month-end clamp |
| | I9 | Steady / It varies persisted |
| | I10 | "I don't have regular income" |
| | I11 | Back + re-save edits the same source |
| | I12 | double-tap Continue, one source |
| onb-5-budget-handoff | H1 | Build my budget: /budget-setup, doneAt, completed{budget:true}, summary chips |
| | H2 | Maybe later: /flow, final, no re-offer, `/start` redirects |
| | H3 | ONB-01 (expected fail): debt goal studio intent stays mixed (draft in `buddget-ui-settings`) |
| | H4 | studio confirm card shows onboarding income (decline re-ask NOT covered: label unverified) |
| | H5 | summary without income/accounts |
| | M1-M9, M11 | matrix rows 1-9 and 11 as full journeys (persisted profile, goals, priorities, income day/stability, accounts, exit route) |
| onb-6-resume-nav | R1 | Skip step 1, skippedAt, skipped event, Flow card, Continue setup |
| | R2 | Skip at step 4 resumes at step 4 |
| | R3 | Skip on last step is not done |
| | R4 | Back chain, absent on step 1, values kept |
| | R5 | reload resume with goals + name |
| | R6 | browser back on step 1 = skip (web history hook is needs-runtime) |
| | R7 | native record at Automate resumes on web at budget (relies on the pull adopting the patched server row) |
| | E2 | flag off: never offered, `/start` goes to Flow |

## Not covered
- Matrix rows 10, 12-16, 17 as journeys (equivalent classes covered by M-rows, I3/I8, G3). Rows 18-48 (iOS/Android): Automate is native-only; ONB-04 (SMS "Not now" skips push), SMS/push permission, iOS "Not confirmed yet": Native verification required.
- Arabic UI journeys: selectors are English; language axis is B9 only. RTL layout belongs to the UI sweep.
- Identifier modes (last4 / label) and provider catalogue breadth: sheet selectors for them not in the discovery list.
- Pre-rollout / held-data eligibility (needs an account older than 2026-11-29), two sign-ins in one tab, slow-sync races, reveal "-0".
- ONB-01 uses a draft that exists only after the studio commits an answer; if the studio flow cannot reach it with the stubbed AI, H3/H4 fail at setup, which `test.fail` would mask. Run H4 first to prove the path.
