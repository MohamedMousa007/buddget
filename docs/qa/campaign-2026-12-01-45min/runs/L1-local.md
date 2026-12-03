# L1 local landing lane (Mac), 2026-12-01

Target https://dev.buddget.app, `dev` HEAD `30ffc71c` (checked 04:06 UTC), DB ref `tzioppxwsljhlglyducm`. Spec: `e2e/journeys/specs/round4/land-local.spec.ts` (guard fixture, stubbed AI: opener read fails, build refinement returns no change; real onboarding screens; Studio walk to Activate; 13 surfaces on UI + store + server; reload on Accounts; one browser back; cold sign-in in a fresh context by API cookie with the UI checks repeated). Not committed, not pushed (lane rule).

Run line: `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 TZ=Africa/Cairo npx playwright test -c e2e/journeys/playwright.config.ts e2e/journeys/specs/round4/land-local.spec.ts --project mobile --reporter=line --trace off` (the config path is needed: there is no root Playwright config).

## Runs

| Run (UTC) | Tests | Result |
|---|---|---|
| 04:07-04:09 | LP1 | 1 failed, 8 soft failures, all read: 6 were wrong expectations in my spec (below), 0 product defects among the assertions. Store and server layers all passed |
| P1 run 1 cleanup | | `--mine`: deleted 0 (fixture had deleted it), `--check-mine`: still on the server 0 |
| 04:11-04:14 | LP1, LP5, LP3 (serial) | LP1 passed (3.8 min incl. cold); LP5 failed on 2 soft checks (Flow setup card warm + cold, see Q1/L1-3); LP3 did not run (serial skip). Cleanup: still on the server 0 |
| 04:15-04:17 | LP3 | failed on 2 soft checks (Flow setup card warm + cold, Q1); everything else passed. Cleanup: still on the server 0 |

Warm vs cold UI text (first 400-900 chars, main): identical on every surface for P1, P5, P3, except P1 Settings cold, where the Membership rows had not rendered 2.5 s after load (billing store loads async; P5/P3 cold identical; see Q6).

### P1 run 1: soft failures read
- Flow "income 25,000 shown": Flow shows money in received this month (0 in) and the plan's spend budget, not the income source. Designed; income lives on Paydays. Stale expectation.
- `/income` "income 25,000 shown": `/income` redirects to `/flow` (F1c, Flow replaces Income). Stale expectation; moved to Paydays, which shows Salary 25,000 EGP, Monthly, Due Dec 25.
- `/profile` and `/settings` "name shown": `/profile` redirects to `/settings`; the row shows "Qa" because `MemberHead` shows the full name when it fits, else the first name (MemberHead.tsx:29). Designed. Store and server name = the 40-character name; Flow shows the full name ("You're all set, Qa Landing Persona One Long Name Abcdefg").
- Browser back from `/settings` landed on `/notifications`: `/profile` redirects (replace) to `/settings`, so my back test was wrong. Changed to /debts > /savings > back.

## P1 (English, Egypt/EGP, 40-char name, goals save+debt, bank QNB 12,000 + cash 500, salary 25,000 on the 25th, Steady, Build, Activate)

Studio walk (stubbed): confirmIncome > incomeType > payFrequency > housing > household > supportsOthers > lifestyle > hasDebts > savingsOnHand > priorities > review. Plan: income 25,000 (no override), total 25,000: Rent 7,500, Utilities 700, Safety net 7,223, Groceries 4,128, Dining out 1,321, Transport 991, Health 660, Shopping 1,238, Fun 991, Other 248.

| Surface | Warm UI | Store | Server | Cold UI |
|---|---|---|---|---|
| Flow | checked: no Continue setup; spend budget 17,777 (25,000 - 7,223 safety net), 573/day to Dec 31; "24 days to payday, 520 EGP a day" (12,500 / 24) | checked | checked | checked |
| Budget (`/budget` -> `/budget-setup`) | checked: active "New budget", Income 25,000, every category amount equals the review, Everyday 9,577 = sum of everyday lines, no chooser | activePlan = activated id | active_budget_plan_id = same id | checked |
| Goals | checked: designed empty state (onboarding goal picks are priorities, not goal rows) | 0 goals | 0 goals; onboarding.goals [save, debt] | checked |
| Subscriptions | checked: designed empty state, no phantom rows | 0 | 0 subs, 0 recurring | checked |
| Income / Paydays | `/income` -> Flow (designed). Paydays: Salary 25,000 EGP Monthly, Due Dec 25, "Next Salary on Dec 24" | 1 source 25,000 day 25 [25], stability fixed | same | checked |
| Accounts (reloaded) | checked: QNB Alahli 12,000, Cash 500 once, Free to spend 12,500 = sum, Net worth 17,500 | bank 12,000, cash 500, plus one cash row with no balance (see Q3) | 2 rows: cash 500, bank 12,000 | checked |
| Debts | checked: designed empty state | 0 | 0 | checked |
| Savings | checked: Savings pocket 5,000 "Outside your accounts" (Studio savingsOnHand), Emergency fund 0.3 of 3 months; net worth 12,500 + 5,000 = 17,500 | | | checked |
| Insights | checked: learning state, no NaN | | | checked |
| Notifications | checked: "Check your week" only | | | checked |
| Profile / Settings | checked: name (first name "Qa", designed), EN, EGP, Finish setup 3 of 4 (setup checklist, not onboarding) | name, EG, EGP, en | name, EG, EGP, user_settings.language en | checked |

Screenshots (390 px, full page): `docs/qa/campaign-2026-12-01-45min/runs/evidence/L1/P1-<surface>.png`, all 13 looked at. The fixed bottom bar appears mid-page in full-page captures (capture artefact, not a finding).

## P5 (EG, goal "budget", accounts later, "I don't have regular income", Build, Activate)
Studio: income (0) > housing > housingChange > household > supportsOthers > transportMode > lifestyle > hasDebts > savingsOnHand > priorities > review. Plan spend basis, incomeOverride 18,392 = total: Rent 5,000, Utilities 700, Safety net 1,045, Groceries 4,750, Dining out 1,520, Transport 1,140, Health 760, Shopping 1,425, Fun 1,140, Other 285, Buffer 627. Flow spend 16,720 = 18,392 - 1,045 - 627, 539/day. Budget: Income 18,392, Everyday 11,020, Active. Paydays: designed empty state (no made-up source); store and server income 0 rows. Accounts: designed empty state, "Cash on hand Not tracked"; server 1 cash row (system Cash, 0). Savings: pocket 30,000 (Studio savingsOnHand). Settings: Qa Five, EN, EGP, Finish setup 1 of 4. Store/server name, EG, EGP, en, active plan id all match. Flow shows the setup card "Pick up where you left off ... Income and payday ... Continue setup" (L1-3, Q1).

## P3 (Other + USD, no goals, accounts later, income 5,000 on the 25th, Build, Activate)
Plan income 5,000 (no override), total 5,000, lines match Budget (Rent 1,500 ... Safety net 566, Buffer 811), all USD. Paydays Salary 5,000 USD Due Dec 25, "Next Salary on Dec 24". Accounts empty state. Savings pocket 5,000 USD (Studio). Settings EN USD. Server country null (Other, fresh account), base USD, income 5,000 day 25, stability fixed. Server system Cash row currency EGP (L1-4). Store has an extra `pm_default_cash` row (Q2).

## Findings
| id | sev | surface | expected | actual | values | evidence | label |
|---|---|---|---|---|---|---|---|
| L1-1 | P2 | Flow setup card vs Paydays | one next-payday date across surfaces | Flow "24 days to payday, 520 EGP a day" counts to the nominal Dec 25; Paydays hero "Next Salary on Dec 24" (Dec 25 2026 is a Friday, weekend rule). Per-day would be 12,500/23 = 543 | UI 24 days / Dec 24; store dayOfMonth 25; server day_of_month 25. `src/lib/onboarding/payday.ts` nextPayday has no weekend rule, `src/lib/income/nextPaydays.ts` does | P1-flow.png, P1-paydays.png, log P1 warm flow/paydays (also P3) | Automated verification |
| L1-2 | P3 | Settings, Insights, Savings, Notifications | floating Buddgy orb clear of content | orb sits over the Settings avatar, clips "INSIGHTS" and "SAVED AND INVESTED" hero labels, overlaps the Notifications title at 390 px | UI only | P1-settings.png, P1-insights.png, P1-savings.png, P1-notifications.png | Manual verification required |
| L1-3 | P3 | Flow setup card, Settings "Finish setup" (P5) | a person who said "I don't have regular income" is not asked again for a payday | Flow lists "Income and payday: So I can count the days for you"; Settings "Finish setup 1 of 4" can never reach 4 of 4 without inventing income | store settings.noIncomeDeclared true, income 0 rows; useSetupProgress payday step ignores it | log P5 warm/cold flow, settings | Manual verification required |
| L1-4 | P2 (confirm intent) | Accounts / system Cash (P3) | system Cash in the base currency (USD) | system Cash row created in EGP for a USD account | server payment_methods cash currency EGP, base_currency USD; store same; UI "Cash on hand Not tracked" | log P3 layer server/store | Automated verification |

## Questions
- Q1: After onboarding is done, accounts "later" (P5, P3) Flow shows "Pick up where you left off ... Continue setup". Code (FlowSetupState.tsx) makes this the setup checklist (journey closed, button goes to the next step), reusing the onboarding resume copy. RUNNER says no "Continue setup" once done: intended?
- Q2: The store holds a local-only `pm_default_cash` row next to the server system Cash (systemCashId) for all three personas; Accounts shows Cash once. Intended placeholder?
- Q3: P5 Budget card shows "Income 18,392" (spend-basis incomeOverride) for someone who declared no income. Intended label?
- Q4: Onboarding goal picks ("Save for something", "Get out of debt") land as priorities only; Goals shows the create empty state. Intended?
- Q5: Flow shows two per-day figures (573/day budget pace and 520 EGP a day balance to payday); Budget says "Days left 30" while Flow's pace is "until Dec 31" (31 days on Dec 1).
- Q6: P1 cold Settings lacked the Membership rows 2.5 s after load; P5 and P3 cold had them. Likely load timing.

## Not covered
- The Profile edit screen (`/profile` redirects to the Settings hub); full name and country checked in store/server and on Flow, not on a profile form.
- Store/server layers for Savings, Insights, Notifications (UI only). Savings pocket amounts match the Studio answer but were not read from the server.
- HTTP 429: not instrumented in the browser; none on the Node-side calls. Email-capable auth endpoints: guard and cold-context routes recorded none.

Users created: 4 (`qa-e2e-l-*`), all deleted by the fixture; `--check-mine`: still on the server 0.
