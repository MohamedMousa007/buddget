# QA sweep 2026-12-01: report

Lead session on `claude/qa-test-suite-45min-2cd48d`. Window 03:13 to 04:50 UTC (paused 03:30 to 04:00 UTC by the five-hour usage limit). Find and report only: no product code changed.

Target: dev.buddget.app. It served the same web code as `main` `cae27065` all window: `dev` moved from `7c806a38` to `8b5476fd`, but only release scripts, docs and one test file changed.

## 1. What ran

| Lane | State | Result |
|---|---|---|
| Unit tests, Cairo and New York | ran | 8,846 passed, 184 skipped, in each time zone |
| ESLint, `tsc` | ran | clean |
| Supabase security advisors | ran | see section 5 |
| L1 landing personas P1, P5, P3 (Mac, Playwright) | ran | 13 pages each, UI, store, server and cold sign-in. Everything onboarded landed. 4 findings. `runs/L1-local.md` |
| S2 Studio suite (cloud, PR #120) | ran, partial | 48 tests, 47 passed. 1 finding. Not reached: `stu-6`, `stu-7`, `p-planner-conflicts` |
| First attempt of S1, S3, L2, L4 | stopped | Stopped at the start check: `dev` moved during the window with commits that did not touch the web app. The recipe now checks web code only. Rerun 05:06 to 05:21 UTC (below) |
| S1 onboarding suite, rerun (PR #116) | ran, partial | `onb-1` 9/9, `onb-2` 6/6, `onb-3` 9/10 (C9b = known ONB-06, unchanged), `onb-4` 13/13, `onb-5` H1 passed. Stopped on the 40-user lane cap: `onb-5` H2 onward and `onb-8` not run. No new defect |
| S3 security and core, rerun (PR #118) | ran | RLS 19/19, cross-user 7/7, auth matrix 258/258, input matrix no 5xx, NaN 4/4, money RPCs (idempotency, concurrent withdrawals, bounds) 5/5. Journeys B, E, F (3), C (2), D (5), N (3 at 390 px, 3 at 1280 px) all pass. No P0 to P2. Not run: `brute`, `2fa`, `revoke` probe steps |
| L2 Arabic landing persona P4, rerun (PR #119) | ran | `onb-7` 2/2. Onboarding in Arabic through the real screens, then Studio, Activate, 13 pages warm and cold, three layers: everything landed (name, EGP, Arabic, Arabic-digit amounts, payday, plan = review). The Studio was walked in English (helpers are English-only) |
| L4 skip-everything P6 and maybe-later P2, rerun (PR #117) | ran | `onb-6` 9/9. P6 and P2 through onboarding, 13 pages warm and cold, three layers: everything landed. P2 reproduced the Cash currency bug (P1 #2) for UAE |
| Code audit A onboarding, B budget builder, C onboarded values traced to every page, D security | ran | 24 lanes. Every P1 and P2 finding was checked by a second reviewer: 52 confirmed, 1 plausible, 2 refuted. Up to 4 per lane were checked (3 for D); the rest are listed unverified |
| Code audit E features (goals, subscriptions, income, Flow, profile, navigation) | **not run** | Held for the usage window |

Labels: code audit findings are **code-traced** (confirmed by reading the code, not reproduced in a browser). L1, L2, L4, S1, S2 and S3 findings were reproduced in a browser or against the API.

**Answer to the main question.** Six personas went through onboarding on dev.buddget.app and were checked on 13 pages, in the UI, the local store and the server, then again after a cold sign-in: P1 (Egypt, budget), P3 (Other + USD, budget), P4 (Arabic, budget), P5 (no income, budget), P6 (skipped every step, then finished), P2 (UAE, maybe later). P7 (Saudi) was not run. What was onboarded landed everywhere, with one exception: the system Cash account is created in EGP for non-Egypt users (P1 #2, seen for USD and AED).

## 2. P1 findings (fix first)

| # | Finding | Where | Source |
|---|---|---|---|
| 1 | **Two-step sign-in bypass.** A session that only knows the password calls `POST /api/auth/two-factor {"enabled":true}` and is marked verified. With the password alone it can also switch two-step off or change the password. The server gate is `enforce` for every user on live (checked 04:50 UTC), so this is exploitable today | `src/app/api/auth/two-factor/route.ts:37` | D |
| 2 | System Cash keeps EGP when onboarding sets another country or currency, so cash typed in onboarding is stored and counted in EGP. Reproduced in L1 (Other + USD user), found again by three separate audit lanes | `src/components/features/onboarding/StepAbout.tsx:40` | L1-4, A, C |
| 3 | After a failed first pull, nothing the user enters is uploaded, and a later sync marks it delivered | `src/components/sync/SupabaseFinanceSync.ts:403` | D |
| 4 | `stampEdits` re-stamps rows the pull just took from the server, so later server-side pocket balance moves are ignored on that device | `src/components/sync/SupabaseFinanceSync.ts:557` | D |
| 5 | Onboarding "It varies" is dropped once the user picks Salary in the Studio: plan sized on full income, slow-month answer ignored, profile overwritten to fixed | `src/lib/budget/flow/toFacts.ts:49` | C |
| 6 | A brand-new user gets "Salary is N days late" for a payday before the account existed | `src/lib/utils/incomeOccurrences.ts:170` | C |
| 7 | Income corrected in the Studio is never stored: the plan is built on the new number, measured on the old, so Activate is blocked | `src/lib/budget/studioEntities.ts:81` | C |
| 8 | Studio goal loses "already saved" and gets a later target date than the user chose | `src/lib/budget/studioEntities.ts:126` | C |
| 9 | The Studio path skips the plan limit: the 3rd plan never reaches the server, and activating it stalls profile sync | `src/components/features/budget/BudgetPlanPage.tsx:163` | B, C |
| 10 | The plan-limit trigger runs on every plan upsert, so a user above the limit cannot save any edit to any plan | `supabase/migrations/0298_credit_windows_and_plan_limits.sql:283` | B |
| 11 | Adjust-by-text writes main-currency amounts into lines kept in another currency | `src/components/features/budget/sheets/AdjustSheet.tsx:68` | B |
| 12 | ENG-09 fix misses users with Health spending history: Health is still budgeted twice | `src/lib/budget/engine.ts:241` | B |

## 3. P2 findings

| Finding | Where | Source |
|---|---|---|
| Flow's setup card and Paydays disagree on the next payday (weekend rule missing in onboarding); the per-day figure is wrong | `src/lib/onboarding/payday.ts` | L1-1 |
| A plan built by hand with no income ("Start from scratch", "Start blank") can never be activated: the ENG-21 fix covered only the Studio | `src/components/features/budget/PlanFlow.tsx:149` | A |
| "I don't have regular income" after saving a salary keeps the salary on every page | `src/components/features/onboarding/StepIncome.tsx:62` | A, C |
| A no-income user can never finish setup: Flow and Settings keep asking for a payday | `src/hooks/useSetupProgress.ts:53` | L1-3, C |
| Typing a thousands comma in the income amount turns "5,000" into 5.00 | `src/components/features/onboarding/StepIncome.tsx:118` | A |
| Android back or iOS edge swipe skips past an open sheet or reveal to the previous step | `src/components/features/onboarding/OnboardingJourney.tsx:53` | A |
| A double tap on Continue can skip the next step or end onboarding with no income or budget (plausible: needs a device) | `src/components/features/onboarding/JourneyFrame.tsx:50` | A |
| Android SMS denial in onboarding gives no feedback; after a permanent deny "Turn on" does nothing | `src/components/features/onboarding/StepAutomate.tsx:42` | A |
| Flow's first per-day card ignores weekly and biweekly paydays and irregular income | `src/components/features/onboarding/FlowSetupState.tsx:35` | A |
| Focus drops to the page body after every Continue in onboarding and the Studio | `src/components/features/budget/studio/StudioPage.tsx:460` | A |
| Joining after this month's payday shows it as late, then missed, and counts it in expected income | `src/lib/utils/incomeOccurrences.ts:170` | C |
| Subscription catalogue ignores the onboarding country: UAE and Saudi users get Egyptian plans in EGP | `src/lib/constants/subscriptionCatalog.ts:78` | C |
| Studio debts and goals get no row in some states (cleared or owed-to-you debts; achieved, paused or limit goals) | `src/lib/budget/studioEntities.ts:111` | C |
| Debt intent with tracked debts: "Anything else you owe? No" still forces "What else do you owe?" | `src/lib/budget/flow/flow.ts:26` | B |
| A goal target changed from the Known sheet after "lower" or "extend" is ignored | `src/lib/budget/flow/toFacts.ts:193` | B |
| Earlier plan decisions (save target, cut first, debt strategy) are applied to a new plan that never asks them | `src/lib/budget/studioPreview.ts:28` | B |
| ENG-23 fix has a cliff: fixed costs 1 below income drop every essential and show a balanced plan | `src/lib/budget/engine.ts:239` | B |
| Partner share applies to typed utilities but not the benchmark utilities line | `src/lib/budget/engine.ts:121` | B |
| Two devices switching plan in one cycle: the second activation is parked forever | `src/lib/budget/activations.ts:66` | B |
| A balance-0 debt is planned but never created, so the debt-free month comes too early | `src/lib/budget/studioEntities.ts:112` | B |
| Remittance spending never reaches the Family line or bill | `src/lib/budget/engine.ts:61` | B |
| Month close runs for a cycle the active plan never governed | `src/hooks/useMonthClose.ts:56` | B |
| Budget page counts days left without today (30 on Dec 1, Flow says 31), and shows 0 a day on the last day | `src/lib/budget/monthSummary.ts:29` | B |
| Buddgy chat hand-off is dropped when the Studio is already open | `src/components/features/budget/BudgetPlanPage.tsx:130` | B |
| "Ask Buddgy" in the plans sheet edits the active plan, not the selected one | `src/components/features/budget/BudgetPlanPage.tsx:317` | B |
| Month stats memo cache freezes days left, daily budget and pace on the day data last changed | `src/lib/utils/monthlyStatsShared.ts:17` | D |
| Net worth converts debts at 1:1 when a rate is missing, while accounts fail closed | `src/lib/utils/calculations.ts:981` | D |
| Server plan resolver ignores the store grace period: past-due subscribers lose Pro after 3 days | `src/lib/entitlements/server.ts:21` | D |
| A forged tool-hop request bypasses the AI credit caps and Sparks | `supabase/migrations/0338_ai_one_charge_per_turn.sql:144` | D |
| `/api/ai` charges a failed call with the full max output tokens, Sparks included | `src/app/api/ai/route.ts:181` | D |
| A failed delta pull after a flush moves the baseline, so an edit still in its debounce is never sent | `src/components/sync/SupabaseFinanceSync.ts:545` | D |
| The app stayed on "Loading…" for 60 s after a reload following a server profile change (seen once) | `stu-1-intents` I3 | S2-1 |
| **Fixed in PR #125:** the email 2-step code was a pop-up over the open app, with "Not now" leading to an unsynced app (owner report, Android). Now a mandatory full screen before the app | `src/components/auth/SecondFactorGate.tsx` | owner, council 4/4 |

## 4. P3 and unverified
Listed with file and line in `runs/audit-{A,B,C,D}.json` (`verdict` UNVERIFIED or P3) and `runs/L1-local.md`: Arabic wording (currency name in English, two Arabic names for Buddgy, `arCount` skipped), "0 days to payday" on payday, the Buddgy orb covering content at 390 px (seen again by L4 on Flow, Settings and Accounts), an emoji-only name shown blank, SMS calls to action on the web.

From the reruns:
- L2-1: in Arabic, the budget lines "Dining out", "Fun", "Safety net" and "Buffer" stay English (the Arabic category map in `src/lib/i18n/dictionaries/ar.ts` near line 887 lacks the engine's names, `src/lib/budget/engine.ts:56`), and the onboarding Cash account is named "Cash".
- S3-1: `deposit_to_savings_v2` with `p_amount = 1e20` is refused with "must be positive" instead of "too large".
- Stale tests: `e2e/api/nan-probe.mjs` (lowercase category, missing income `name`; a fixed copy passed), `money-rpc.mjs` legacy `remaining_amount` line.

## 5. Database advisors
- Leaked-password protection is off (owner: Supabase Auth settings).
- 25 SECURITY DEFINER functions callable by signed-in users, `referral_inviter_first_name` also by anon. Lane D's grants check found no exploitable one (its one finding was refuted).
- `pg_net` in public: known (QA-101).

## 6. Questions for the owner
1. Users who added accounts "later" still see "Continue setup" on Flow after finishing onboarding. Intended?
2. Goals picked in onboarding become priorities only; the Goals page shows its empty state. Intended?
3. The no-income user's Budget card says "Income 18,392" (the spending basis). Intended label?
4. Flow shows two per-day figures (budget pace and balance to payday). Intended?
5. An onboarding hand-off plan at 274% of income (rent above income) builds without a stop (S2-Q1). Intended?
6. In Arabic, Flow's setup checklist and the onboarding resume card are both "أكمل الإعداد", so users cannot tell them apart (L2-Q2). Same root as question 1.
7. Leaving the Studio after "Build my budget" and coming back shows the generic "Build your budget" chooser, not the onboarding hand-off (L2-Q1). Intended?
8. "It varies" income is stored but Paydays shows no sign the amount varies (L4-Q3). Expected?
9. The local store keeps a `pm_default_cash` row next to the server's Cash (L1-Q2, L4-Q2). Harmless on screen; intended?
10. Insights copy is Egyptian colloquial while the rest of the app is formal Arabic (L2-Q4). Intended?
11. `POST /api/feedback` answers 503 on dev because `LINEAR_API_KEY` is not set there (S3-4). Intended?

## 7. Safety
- Synthetic users left: 0 (`auth.users` like `qa-e2e-%`, checked 06:16 UTC). Created: L1 4, S2 48, S1 40, S3 25, L2 6, L4 12; every lane deleted all of its own.
- Emails from QA: 0 (no `email_log` row to a test address since 03:13 UTC). One email in the window was a real user's sign-in code (`auth_hook`).
- No HTTP 429 and no email-capable auth endpoint hit in any lane.
- Breaches, both in S2: 1 real AI call (`stu-2` O10, a missed `--grep-invert @real-ai`) and 48 users against a lane cap of 40 (one alive at a time). At most 2 users were alive at once in S3's cross-user windows (allowed).

## 8. Not done
- Audit group E (features: goals, subscriptions, income, Flow, profile, navigation).
- S1: `onb-5` H2 to M11 and `onb-8-native-sim` (lane user cap). S2: `stu-6`, `stu-7`, `p-planner-conflicts`.
- The Studio question flow walked in Arabic (helpers are English-only).
- Live checks of the two fixes (#124, #125): Vercel is rate-limited for about 24 hours; #125 also needs a native build.
