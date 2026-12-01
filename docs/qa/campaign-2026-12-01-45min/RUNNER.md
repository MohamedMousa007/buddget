# Runner recipe: 45-minute QA sweep (2026-12-01)

You are one of five cloud runners working in parallel (a sixth lane, L1, runs on the lead's Mac). Your output is a draft PR. Read this file, find your lane, run it, report. Fix nothing in `src/`.

## Clock (UTC, check with `date -u` before every spec file)
- **Within your first 3 minutes:** push branch `qa-report/1201-<lane>` with an empty report file and open the draft PR `[QA report] 1201 <lane>` against `main`. That PR is your heartbeat.
- After every spec file: commit and push the report, so a killed session still leaves results.
- **STOP** (a UTC time in your brief; if none, 25 minutes after you start): start no new test. Finish or kill the current one, then clean up.
- **FINAL** (in your brief; if none, 30 minutes after you start): the report is pushed. A partial report on time beats a full one late.

## Target
- App: `https://dev.buddget.app`, already built. Never run `next dev`, `next build` or `next start`.
- Web build check, once at start: `git fetch origin dev` then `git diff --stat 30ffc71c origin/dev -- src public supabase package.json package-lock.json 'next.config*' ':!**/*.test.*' ':!**/__tests__/**'` must print nothing (lead checked 04:43 UTC: dev `8b5476fd`; since `30ffc71c` only release scripts, docs and one test file changed). Commits that touch only scripts, docs or native files do not matter: go on. If that diff is not empty, write `STOPPED: web code changed on dev` and stop.
- Live DB `tzioppxwsljhlglyducm` is shared with testers. `NEXT_PUBLIC_SUPABASE_URL` must contain that ref, else stop.

## Setup (keep it under 4 minutes)
1. `npm ci` only if `node_modules` is missing. `npx playwright install chromium` (add `--with-deps` if the launch fails).
2. If `.env.local` is missing, write it from the environment variables of the same names (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`). Never print a value.
3. Run each suite with the exact line in its README (`e2e/README.md`, `e2e/journeys/specs/round4/README-onb.md`, `README-stu.md`), plus `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 TZ=Africa/Cairo`, `--reporter=line`, `--trace off`.

## Hard limits (the live DB is a small instance)
- Workers 1. One spec file at a time. At most **one** live synthetic user (lane S3: two, only for `cross-user.mjs`).
- At most 40 users created in a suite lane, 12 in a persona lane.
- Synthetic users only: `qa-e2e-*@buddget-qa.test`, made pre-confirmed by the suite fixtures (`createConfirmedUser`), signed in by API session cookie. Never type a password, never the sign-up form (A1 skips itself).
- No email: new specs import `test, expect` from `e2e/journeys/specs/round4/guard.ts`. Never call `signupOtp`, `generateLink`, `resetPasswordForEmail` or `signInWithOtp`.
- AI: `/api/budget/ai` and the Buddgy routes are stubbed (reuse the round4 fixtures). Zero real model calls: skip tests marked `realAi`.
- No load: no request loops, no `concurrency.mjs`, `latency.mjs`, `scan-queries.py`, lighthouse or `e2e/perf`.
- Seeded data must be on screen before an assertion counts. A signed-in but empty shell is a setup failure, not a finding.
- After every spec file: `npx tsx e2e/journeys/lib/cleanup.ts --mine`, then `--check-mine` must print 0. Never `--all`.
- Write `STOPPED: <reason>` and stop on: any HTTP 429 from the auth or REST API, `--check-mine` not 0 after a second cleanup, a guarded auth endpoint hit, or three failed sign-ins in a row.

## What counts as a finding
- A failing existing test is a finding only after you read the failure. Say which it is: product defect, stale test (selector or copy drift) or environment.
- Tests pinned with `knownBug()` are known. Known open ids: ONB-01 to ONB-07, ONB-09, ENG-24, ENG-25, PERF-05, STU-05, STU-06, STU-10, UI-06 (`docs/qa/campaign-2026-11-30-onboarding-budget/REPORT.md`). Report one only if its behaviour changed. A fix from that campaign that no longer holds is a regression: report it first.
- Each new defect: id (`<lane>-n`), severity, steps, expected, actual, evidence (test name and error line, or screenshot path), and one label: Automated verification, Manual verification required, Native verification required, Blocked.
- Severity: **P0** blocks onboarding or the budget builder, loses data, or breaks security. **P1** wrong money, or onboarded data not landing. **P2** degraded, edge case wrong. **P3** polish.

## Report
- File `docs/qa/campaign-2026-12-01-45min/runs/<lane>.md`: a table (spec file, run, passed, failed, skipped), the findings, what you did not reach, users created and the `--check-mine` result.
- New specs go in `e2e/journeys/specs/round4/`, same style, with a row in that folder's README.
- Push only branch `qa-report/1201-<lane>`. Never push to `dev` or `main`.
- Screenshots only for flagged items, in `docs/qa/campaign-2026-12-01-45min/runs/evidence/<lane>/`.

## Suite lanes
Run the files in the order given, as far as the clock allows.

| Lane | Job |
|---|---|
| S1 `onb` | `round4/onb-1-about`, `onb-2-goals`, `onb-3-accounts`, `onb-4-income`, `onb-5-budget-handoff`, `onb-8-native-sim` (L2 runs `onb-7`, L4 runs `onb-6`) |
| S2 `stu` | `round4/stu-1-intents`, `stu-2-opener`, `stu-3-branching`, `stu-4-review`, `stu-5-entry`, `stu-6-seeded`, `stu-7-edge`, then `round3/p-planner-conflicts` |
| S3 `sec-core` | `e2e/security/api-probe.mjs`, then `e2e/api/auth-matrix.mjs`, `input-matrix.mjs`, `nan-probe.mjs`, `money-rpc.mjs`, `cross-user.mjs` (base URL env: see `e2e/api/lib.mjs`, point it at dev.buddget.app). Then journeys `b-bank-expense`, `e-subscription`, `f-goal`, `c-debt`, `d-pockets`, `n-navigation` |

## Persona lanes (L1, L2, L4): does everything onboarded land everywhere?
This is the owner's main question. One user's chain, end to end: a fresh account made by the API, the real onboarding screens driven through the UI (never seed what onboarding should write), the Studio up to Activate where the persona builds a budget, then every signed-in page.

First run your lane's existing spec file as it is and record the result: that banks a proven result. Then copy its closest test into `e2e/journeys/specs/round4/land-<lane>.spec.ts` (guard fixture, stubbed AI, `onb-helpers.ts`, `stu-helpers.ts`) and add the landing checks after it. Get your first persona green end to end before starting a second.

| Lane | Where | Existing file first | Persona, extended from |
|---|---|---|---|
| L1 | lead's Mac | none | **P1** English, Egypt/EGP, a 40-character name, goals save + debt, bank 12,000 + cash 500, salary 25,000 on the 25th, Steady, Build my budget, Activate (`onb-5` H1 and the `stu-4` review and activation tests). Then **P5** "I don't have regular income", Build my budget, Activate (`onb-5` H6). Then **P3** English, Other + USD, no goals, accounts "later", income 5,000, Build my budget, Activate (`onb-5` M rows) |
| L2 | cloud | `round4/onb-7-arabic` | **P4** Arabic from step 1, Egypt, amounts typed in Arabic digits, Build my budget, Activate (`onb-7` A1) |
| L4 | cloud | `round4/onb-6-resume-nav` | **P6** Skip on every step, then "Continue setup" from Flow and finish (`onb-6` R1, R8). Then **P2** English, UAE/AED, one goal, a wallet only, income "It varies" on custom day 31, Maybe later (`onb-5` H2) |

In the report mark every surface below `checked` or `not run` for each persona. Silence must never read as a pass.

After the persona's last onboarding or Studio step, open each surface and check that what was typed is what is shown and stored:

| Surface | Check |
|---|---|
| Flow (the landing page) | No "Continue setup" card once done. Money in and income as entered. First-run cards make sense for this persona |
| Budget | The activated plan: income and category amounts equal the Studio review, no "Build your budget" chooser. For "Maybe later": the designed empty state, never a broken page |
| Goals | The goals picked in step 2 (and any Studio goal) appear as designed, or the designed empty state |
| Subscriptions | The designed empty state or the bills declared in the Studio. No phantom rows |
| Income, Paydays | Source, amount, payday and Steady / It varies from step 4. The next payday date is right for today |
| Accounts | Every account from step 3 with its balance, Cash once, the headline equals the sum (live FX for mixed currency) |
| Debts, Savings, Insights, Notifications | Render without error. Numbers agree with the accounts and income entered: no `NaN`, no stale or foreign data |
| Profile, Settings | Name, country, currency, language |

Check three layers on each surface: the UI text, the local store (`__finance`, `__settings`) and the server rows (service role, this user only). Then sign in again in a fresh browser context with empty storage and repeat the UI checks: the server alone must rebuild the same picture. Reload once mid-way and use browser back once.

Record every mismatch as a finding with the three values. If the intended behaviour of a surface is unclear, record a question, not a defect.

For your first persona, save one 390 px screenshot per surface in the evidence folder and look at each one. Clipped text, overlap, wrong direction, English left in an Arabic screen, raw translation keys and broken empty states are findings (Manual verification required).
