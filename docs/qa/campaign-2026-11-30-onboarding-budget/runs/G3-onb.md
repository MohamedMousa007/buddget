# G3: gate run, onboarding specs (onb-1 to onb-8) on dev

- **Build:** `dev` HEAD `46b6b20c` = `claude/qa-gate-1130`. `https://dev.buddget.app/api/health` shows commit `46b6b20`, region fra1. The CSP and the runner's env both point at Supabase project `tzioppxwsljhlglyducm`. All three preflight checks passed before any test ran.
- **Method:** `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0`, `--reporter=line` (plus json for this table), Chromium 390x844, `Africa/Cairo`. One file at a time, with `cleanup.ts --mine` then `--check-mine` after each file and each re-run (always `still on the server 0`). AI stubbed everywhere by `guard.ts`. Failures were re-run once on their own with `--trace on`.
- **Added:** `onb-5` **H6** (ENG-21 end to end). It is the only change to the suites. The other onb tests did not reach the Studio past the income question.

## Safety counts

| Count | Value |
|---|---|
| Synthetic users created | 87 (77 sweep + 7 re-runs + 2 H6 shake-down runs + 1 R2 diagnostic), all `qa-e2e-*@buddget-qa.test`, made with `createConfirmedUser` |
| Synthetic users left | **0** (`--check-mine` after every file: `ledger 87, still on the server 0`) |
| Email guard hits | **0** (no test failed the guard's `email-capable auth endpoints` assertion) |
| Real AI calls | **0** (`qa-ai` annotations: `real 0` on every test; 7 stubbed calls in total) |

## Summary

| | Tests | Passed | Failed |
|---|---|---|---|
| Sweep | 77 | 69 | 8 |
| Isolated re-run of the 8 | 7 (C9b not re-run: known open defect) | 6 | 1 (R2) |

- **ENG-21: fixed-confirmed** (H6, details below).
- **Pinned defects ONB-01, 03, 04, 05, 06 (C9a), 02, 07 still hold.** None of these is in this gate's fix list, so no pinned test was expected to flip, and none did.
- **No onboarding regression tied to the gate's fixes.** No fix PR (#99-#101, #103-#106) touches onboarding or sync code. The only shared paths are `knownFromStore` (ENG-21) and `recordBuild` (#100), and both run only when a plan is built.
- **REGRESSION? (intermittent, 5 tests: B5, G3, H1, M7, M8).** Each waited 30 s for a profile write that never arrived during the sweep. All 5 passed on an isolated re-run. Same pattern each time: the UI and local store were right, but `profiles` on the server did not change within 30 s. The cause is not proven. It could be dev load (3 back-to-back files) or a sync push that stalls now and then. They passed in R7a, so they are flagged rather than written off as flakes. Evidence: `G3-onb-evidence/round4-onb-{1,2,5}-*.png`.
- **R2: spec race, not a product defect.** R2 reads the server profile once, right after "Continue setup", with no poll. A diagnostic run of the same steps (temporary spec, not committed) logged the server row: `onboarding` = `{step:0}` at +1.5 s, then `{step:3, goals:["save"]}` at +11.8 s, with server `updated_at` about 4 s after the step. Fix for the spec: use `serverProfile(user.id, (x) => x.financial_profile?.onboarding?.goals?.length === 1)`. Failed in both the sweep and the re-run.
- **I3: harness.** `POST /auth/v1/admin/users` answered 422 `email_exists` for a fresh random address, so the create call was sent twice. The address was in the ledger and was deleted. It passed on re-run.
- **C9b: open defect ONB-06** at human tap speed. Not on this branch, and red in R7a too.

## ENG-21 (H6): no regular income to an activated budget

Path: about, then goals `budget`, then accounts "I'll add balances later", then income **"I don't have regular income"** (`settings.noIncomeDeclared = true`), then **Build my budget**, then `/budget-setup`. The opener read is stubbed to fail, so "Continue without it" shows. Then the Studio and the review, then **Activate plan**.

| Check | Result |
|---|---|
| Studio income question prefilled | **`0`** (not blank) |
| Continue with income 0 | **enabled** (was disabled before: stu-7 E1, "needs at least 1") |
| Income follow-ups (type, stability, job security, frequency, payday) | **skipped** |
| Screens asked | income > housing > housingChange > household > supportsOthers > transportMode > lifestyle > hasDebts > savingsOnHand > priorities |
| Review headline | **"Ready to activate"** (was "Over income by … · fix before activating", stu-4 R5) |
| Plan saved | `rationale.basis = "spend"`, `incomeOverride = 18392` (was null) |
| Activate plan | **enabled; activates**: `profiles.active_budget_plan_id` = this plan on the server; the plan card shows **Active** |
| Income sources on the server | 0 (no fake income was created) |
| AI calls | 2, both stubbed, 0 real |

What the plan shows (EG, EGP; persona EG8 answers + rent 5,000; savings on hand 30,000):

| Block | Line | EGP |
|---|---|---|
| Home & bills | Rent | 5,000 |
| | Utilities (est.) | 700 |
| Everyday | Groceries | 4,750 |
| | Dining out | 1,520 |
| | Shopping | 1,425 |
| | Transport | 1,140 |
| | Fun | 1,140 |
| | Health | 760 |
| | Other | 285 |
| Safety net | Safety net ("2.3 of 3 months held") | 1,045 |
| Grow & give | Buffer | 627 |
| **Total** | 11 lines; Spending 90.9%, Debt 0%, Saving 9.1% | **18,392** |

Observations for the owner (no test asserted these; not regressions):
1. After activation the plan card reads **"Income 18,392"** for a user who said they have no regular income. That figure is the spend basis (`incomeOverride`), not income. A "Spending basis" style label may read better.
2. The plan still sizes discretionary lines (Dining 1,520, Fun 1,140, Shopping 1,425) and saving lines (Safety net, Buffer) for a no-income user living off 30,000 savings (about 1.6 months at this rate). There is no runway warning. This is open item ENG-06, not on this branch.
3. The Month view shows "Days left 0" on the day of activation (no payday to count to).

Screens: `G3-onb-evidence/eng21-review.png`, `G3-onb-evidence/eng21-after-activate.png`.

## Per-test table

Labels: **pass**; **pinned X holds** (known-bug pin unchanged, defect not on this branch); **fixed-confirmed**; **REGRESSION?**; **harness** / **spec race**.

| File | Test | Sweep | Re-run | Label |
|---|---|---|---|---|
| onb-1 | B1 fresh account is sent to /start, step 1 of 5, no Back, empty name, Continue disabled | passed | - | pass |
| onb-1 | B2 blank and spaces-only names keep Continue disabled, a real name enables it | passed | - | pass |
| onb-1 | B3 'user' and 'local' typed by hand are accepted; the prefill blanks them when stored | passed | - | pass |
| onb-1 | B4 40 characters are accepted, a 41st is cut at the input | passed | - | pass |
| onb-1 | B5 Arabic name, then an emoji name with surrounding spaces (trimmed), persist exactly | failed | passed | REGRESSION? (intermittent): name edit not on server in 30 s; passed on isolated re-run |
| onb-1 | B6 each country chip writes its country and currency (EG, AE, SA) | passed | - | pass |
| onb-1 | B7 Other with each of USD, EUR, GBP, EGP, AED, SAR sets that base currency | passed | - | pass |
| onb-1 | B8 ONB-02: Other + EGP leaves the country chosen earlier in place (known bug) | passed | - | pinned ONB-02 holds (not fixed on this branch) |
| onb-1 | B9 language toggle applies at once, persists to user_settings | passed | - | pass |
| onb-2 | G1 no goal and each of the five single goals persist goals and priorities | passed | - | pass |
| onb-2 | G2 all ten goal pairs persist goals and priorities | passed | - | pass |
| onb-2 | G3 a third pick replaces the oldest: see, runout, save keeps runout and save | failed | passed | REGRESSION? (intermittent): priorities not on server in 30 s; passed on isolated re-run |
| onb-2 | G4 unselecting back to zero persists empty goals and empty priorities | passed | - | pass |
| onb-2 | G5 goals restored after Continue; an unsaved pick is dropped when going Back without Con… | passed | - | pass |
| onb-2 | G6 goals reach the server profile as priorities for runout + debt | passed | - | pass |
| onb-3 | C1 Continue is disabled with no account; "later" skips the reveal and adds nothing | passed | - | pass |
| onb-3 | C2 ONB-05: "I'll add balances later" reports step_complete and no step_skip (known bug) | passed | - | pinned ONB-05 holds (not fixed on this branch) |
| onb-3 | C3 cash only: reveal shows the balance, "In 1 account", one cash row on the server | passed | - | pass |
| onb-3 | C4 bank and wallet: each lands as its own type; the list names the provider; Back from r… | passed | - | pass |
| onb-3 | C5 amount edge cases: zero, decimal and a 12-digit balance are accepted and shown | passed | - | pass |
| onb-3 | C6 a negative opening balance cannot be typed: the minus is dropped | passed | - | pass |
| onb-3 | C7 three kinds together: "Across 3 accounts" and one of each in the cells | passed | - | pass |
| onb-3 | C8 mixed currency: a USD account is converted into the EGP headline, not summed raw | passed | - | pass |
| onb-3 | C9a a dblclick on Add account taps through to "I'll add balances later" (known bug, harn… | passed | - | pinned ONB-06 holds (not fixed on this branch) |
| onb-3 | C9b two real taps 150 ms apart on Add account save one account and stay on the accounts … | failed | - | open defect ONB-06 (not on this branch; red in R7a too) |
| onb-4 | I1 amount validation: 0, blank and exponent are rejected; .5 and Arabic digits are accep… | passed | - | pass |
| onb-4 | I2 amount shapes: decimal, 12 digits, 13 digits (truncated) and a typed minus (dropped) … | passed | - | pass |
| onb-4 | I3 payday chips 1/15/25/28 and custom 29/30/31 save the day and paydayDays as chosen, on… | failed | passed | harness: user create returned 422 email_exists (create call sent twice); passed on re-run |
| onb-4 | I4 custom day 0 or 00 is ignored: the earlier chip day stays | passed | - | pass |
| onb-4 | I5 ONB-03: a custom day of 32 shows 32 in the field but saves 31 (known bug) | passed | - | pinned ONB-03 holds (not fixed on this branch) |
| onb-4 | I6 ONB-03: clearing the custom day keeps the old custom day selected invisibly (known bug) | passed | - | pinned ONB-03 holds (not fixed on this branch) |
| onb-4 | I7 reveal maths: days to payday and per-day number follow the rule (balance 3,000, payda… | passed | - | pass |
| onb-4 | I8 payday today shows the "Payday is today" reveal; tomorrow and 29-31 follow the month-… | passed | - | pass |
| onb-4 | I9 Steady / It varies persists as incomeStability fixed / variable | passed | - | pass |
| onb-4 | I13 Back from the budget step keeps the take-home amount | passed | - | pass |
| onb-4 | I10 "I don't have regular income" declares it, adds no source and moves on to the budget… | passed | - | pass |
| onb-4 | I11 Back from the reveal and Continue again edits the same source, never a second one | passed | - | pass |
| onb-4 | I12 double-tapping Continue on the income form creates one source | passed | - | pass |
| onb-5 | H1 Build my budget opens the studio, marks the journey done and sums up what was entered | failed | passed | REGRESSION? (intermittent): doneAt not on server in 30 s; passed on isolated re-run |
| onb-5 | H2 Maybe later goes to Flow, is final (no re-offer on reload or /start), and reports bud… | passed | - | pass |
| onb-5 | H3 ONB-01: the debt goal opens the studio with the mixed intent (known bug: should be de… | passed | - | pinned ONB-01 holds (not fixed on this branch) |
| onb-5 | H4 known income shows the studio confirm card with the onboarding amount | passed | - | pass |
| onb-5 | H5 with accounts "later" and no income the summary shows no income or account chip | passed | - | pass |
| onb-5 | M1 EG goals[see] cash income exit build | passed | - | pass |
| onb-5 | M2 AE goals[runout] bank income exit later | passed | - | pass |
| onb-5 | M3 SA goals[save] wallet income exit build | passed | - | pass |
| onb-5 | M4 OTHER:USD goals[debt] cash income exit later | passed | - | pass |
| onb-5 | M5 OTHER:EUR goals[budget] bank+cash income exit build | passed | - | pass |
| onb-5 | M6 OTHER:GBP goals[-] accounts later income exit later | passed | - | pass |
| onb-5 | M7 OTHER:EGP goals[see+runout] bank income exit build | failed | passed | REGRESSION? (intermittent): profile not on server in 30 s; passed on isolated re-run |
| onb-5 | M8 OTHER:AED goals[see+save] bank no income exit later | failed | passed | REGRESSION? (intermittent): profile not on server in 30 s; passed on isolated re-run |
| onb-5 | M9 OTHER:SAR goals[see+debt] wallet+bank income exit build | passed | - | pass |
| onb-5 | M11 AE goals[runout+save] bank+bank income exit build | passed | - | pass |
| onb-5 | H6 ENG-21: no regular income, Build my budget, income 0 accepted, spend-basis plan activ… | passed | - | **fixed-confirmed ENG-21** (new case) |
| onb-6 | R1 Skip on step 1 leaves to Flow, records skippedAt, offers "Continue setup", and resume… | passed | - | pass |
| onb-6 | R2 Skip at the income step keeps progress: Continue setup resumes at step 4 with earlier… | failed | failed | spec race (one server read, no poll); diagnostic shows goals land ~4 s later. Reproduced on re-run |
| onb-6 | R3 Skip on the last step leaves the journey unfinished (no doneAt) | passed | - | pass |
| onb-6 | R4 on-screen Back walks 3 > 2 > 1, is absent on step 1, and keeps what was typed | passed | - | pass |
| onb-6 | R5 reload resumes the same step with saved goals and the name | passed | - | pass |
| onb-6 | R6 @native-sim the iOS edge swipe goes back one step, and on step 1 abandons the journey… | passed | - | pass |
| onb-6 | R8 Skip on step 2 and on step 3 each leave to Flow, and Continue setup resumes at that s… | passed | - | pass |
| onb-6 | R7 a native-saved record at the apps-only Automate step resumes on the web at the budget… | passed | - | pass |
| onb-6 | E2 with onboarding_v1 off a new account is never sent to /start | passed | - | pass |
| onb-7 | A1 the whole journey in Arabic: LTR layout, Arabic copy, an Arabic name, Arabic-digit am… | passed | - | pass |
| onb-7 | A2 in Arabic the Back chevron sits on the left and points left as in English (LTR by des… | passed | - | pass |
| onb-8 | N1-ios the app journey has six steps: Automate is 5 of 6 with both cards, the budget ste… | passed | - | pass |
| onb-8 | N1-android the app journey has six steps: Automate is 5 of 6 with both cards, the budget… | passed | - | pass |
| onb-8 | N2 Android "Turn on" with the SMS permission granted arms capture and shows Done @native… | passed | - | pinned ONB-07 holds (not fixed on this branch) |
| onb-8 | N3 Android "Turn on" with the SMS permission denied stays off: no Done, Turn on offered … | passed | - | pass |
| onb-8 | N4-ios ONB-04: the SMS card's "Not now" leaves the whole step, so the push question is n… | passed | - | pinned ONB-04 holds (not fixed on this branch) |
| onb-8 | N4-android ONB-04: the SMS card's "Not now" leaves the whole step, so the push question … | passed | - | pinned ONB-04 holds (not fixed on this branch) |
| onb-8 | N5 iOS push "Allow reminders" with the OS permission granted records push allowed and sh… | passed | - | pass |
| onb-8 | N6 Android push "Not now" records push later with a time, and asks nothing of the OS @na… | passed | - | pass |
| onb-8 | N7 iOS push with the OS permission denied records push later and re-enables the button @… | passed | - | pass |
| onb-8 | N8 Android push plugin that rejects: recorded as later, the button is not left busy (UI-… | passed | - | pass |
| onb-8 | N9 iOS armed but no bank SMS seen yet shows "Not confirmed yet", not Done and not Turn o… | passed | - | pass |
| onb-8 | N10 a record saved in the app at Automate resumes on the web at the budget step (5 of 5)… | passed | - | pass |
