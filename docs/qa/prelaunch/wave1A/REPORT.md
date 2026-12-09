# [QA report] Wave 1A: Playwright journeys on dev `64a383d`

Runner: cloud `qa-runner`, 2026-12-09, 15:48-19:30 UTC. Read-only: no app code changed.

## Setup and guardrails
- Test code: `git checkout --detach origin/dev` = `64a383d8` ("Merge … sync-language-first-pull into test/qa175b").
- Deployed build: `https://dev.buddget.app/api/health` reports `commit 64a383d`, equal to dev HEAD. The CSP and bundle point at Supabase `tzioppxwsljhlglyducm` (Frankfurt), the project the specs seed.
- Run: `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0`, `--reporter=line,json --trace off`, `Africa/Cairo`, 8 groups of 6 spec files, plus the pro-rewards config with a generated `QA_PW`. Screenshots only for failures.
- Sign-in: through the auth API, with a session cookie written by `@supabase/ssr` (the hosted path in `lib/fixtures.ts`). No password typed into the page.
- Users: one synthetic `qa-e2e-*@buddget-qa.test` user per test, never more than 2 alive at once. Each was deleted by its fixture; a cleanup check ran after every group.
- End check: `select count(*) … where email like 'qa-e2e-%'` returned **0 created since the run started and 0 in total**. `cleanup.ts --check-mine` (288 ledger entries) reports 0 still on the server, and pro-rewards `teardown.mjs --check` reports 0.
- Incident: the 2-hour background limit killed the first pass 1 minute into pro-rewards. That left one `qa-e2e-pr-j2` user, which I identified by its creation time and tag and deleted by id together with its rows that do not cascade. The pro-rewards suite then ran again in full.
- Not run: `round4/ios-1-scroll-prefill.spec.ts`. It needs WebKit (`playwright.ios.config.ts`), and this runner has only Chromium; installing browsers is not allowed here. **Blocked.**

## Totals (first pass)
292 tests: **265 passed, 26 failed, 1 skipped** (A1, a sign-up through the form, skips on a hosted build by design).
Every failure was rerun alone (workers 1, no retries).

| Outcome after triage | Count | Tests |
|---|---|---|
| Real bug or undetermined, fails on every run | 4 | C9b (ONB-06), N9, T1 mobile, T1 desktop |
| Needs the owner's call (the product may have changed) | 3 | A3, Q3, J12 |
| Stale test (an intended UI or rule change) | 8 | L1, L2, W8, W10, E1 en, E1 ar, H2b, V3 |
| Intermittent: failed in the first pass, passed on rerun | 11 | D5, H1, K1, R02, R04c, iOS-SMS "Working", B7, R10, L-hang-tab, J6; N3 failed 3 times out of 4 |

## Per-spec table (first pass; rerun result in the last column)

| Spec | Pass | Fail | Skip | Failed tests -> rerun |
|---|---|---|---|---|
| `a-onboarding.spec.ts` | 2 | 1 | 1 | A3 -> fail again |
| `b-bank-expense.spec.ts` | 1 | 0 | 0 | |
| `c-debt.spec.ts` | 2 | 0 | 0 | |
| `d-pockets.spec.ts` | 4 | 1 | 0 | D5 -> pass |
| `e-subscription.spec.ts` | 1 | 0 | 0 | |
| `f-goal.spec.ts` | 3 | 0 | 0 | |
| `g-buddgy.spec.ts` | 1 | 0 | 0 | |
| `h-cards-link.spec.ts` | 0 | 1 | 0 | H1 -> pass |
| `h2-add-card-account.spec.ts` | 4 | 1 | 0 | H2b -> fail again (stale) |
| `k-accounts-flow.spec.ts` | 2 | 1 | 0 | K1 -> pass |
| `n-navigation.spec.ts` | 5 | 1 | 0 | N3 -> fail on mobile and desktop; pass in a 4th run |
| `o-tour-full.spec.ts` | 1 | 0 | 0 | |
| `o-tour-none.spec.ts` | 1 | 0 | 0 | |
| `o-tour-pause.spec.ts` | 1 | 0 | 0 | |
| `o-tour-sweep.spec.ts` | 1 | 0 | 0 | |
| `o-tour.spec.ts` | 1 | 0 | 0 | |
| `q-quick-add.spec.ts` | 7 | 1 | 0 | Q3 -> fail again |
| `q-voice-hold.spec.ts` | 1 | 0 | 0 | |
| `round2/ios-sms-settings.spec.ts` | 3 | 1 | 0 | "Working · no bank text yet" -> pass |
| `round2/r1-core.spec.ts` | 18 | 2 | 0 | R02 -> pass, R04c -> pass |
| `round2/pro-rewards/10-screens.spec.ts` | 11 | 1 | 0 | J6 -> pass |
| `round2/pro-rewards/20-insights-plan.spec.ts` | 5 | 0 | 0 | |
| `round3/j-accounts-flow.spec.ts` | 4 | 1 | 0 | J12 -> fail again |
| `round3/l-lifecycle.spec.ts` | 1 | 2 | 0 | L1, L2 (stale, not rerun) |
| `round3/p-planner-conflicts.spec.ts` | 1 | 0 | 0 | |
| `round3/t-topup-merge.spec.ts` | 3 | 0 | 0 | |
| `round3/w-money.spec.ts` | 9 | 2 | 0 | W8, W10 (stale, not rerun) |
| `round3/y-buddgy-rules.spec.ts` | 1 | 0 | 0 | |
| `round3/z-evidence.spec.ts` | 0 | 2 | 0 | E1 en, E1 ar (stale, not rerun) |
| `round4/onb-1-about.spec.ts` | 9 | 0 | 0 | |
| `round4/onb-2-goals.spec.ts` | 6 | 0 | 0 | |
| `round4/onb-3-accounts.spec.ts` | 9 | 1 | 0 | C9b -> fail again |
| `round4/onb-4-income.spec.ts` | 13 | 0 | 0 | |
| `round4/onb-5-budget-handoff.spec.ts` | 16 | 0 | 0 | |
| `round4/onb-6-resume-nav.spec.ts` | 9 | 0 | 0 | |
| `round4/onb-7-arabic.spec.ts` | 2 | 0 | 0 | |
| `round4/onb-8-native-sim.spec.ts` | 11 | 1 | 0 | N9 -> fail again |
| `round4/stu-1-intents.spec.ts` | 6 | 0 | 0 | |
| `round4/stu-2-opener.spec.ts` | 11 | 0 | 0 | |
| `round4/stu-3-branching.spec.ts` | 11 | 1 | 0 | B7 -> pass |
| `round4/stu-4-review.spec.ts` | 9 | 1 | 0 | R10 -> pass |
| `round4/stu-5-entry.spec.ts` | 10 | 0 | 0 | |
| `round4/stu-6-seeded.spec.ts` | 3 | 0 | 0 | |
| `round4/stu-7-edge.spec.ts` | 37 | 1 | 0 | L-hang-tab -> pass |
| `round4/ios-1-scroll-prefill.spec.ts` | - | - | - | Blocked (WebKit) |
| `s-system-cash.spec.ts` | 1 | 0 | 0 | |
| `site-waitlist.spec.ts` | 2 | 0 | 0 | |
| `t-two-step-new-device.spec.ts` | 0 | 2 | 0 | T1 mobile and desktop -> fail again |
| `u-ws3-ui.spec.ts` | 3 | 0 | 0 | |
| `v-ws3-council.spec.ts` | 3 | 1 | 0 | V3 (stale) |

## Findings by severity

### P1
None confirmed. P2-1 could rise to P1 if a write is ever found to stay off the server for good; this run only shows it arriving late or not within the wait.

### P2
**P2-1. Client writes sometimes take more than 30 s to reach the server (intermittent, several specs).**
- Seen in: N3 (`n-navigation.spec.ts:88`, failed 3 times out of 4, on mobile and desktop), H1 (`h-cards-link.spec.ts:54`), K1 (`k-accounts-flow.spec.ts:24`), R02 (`r1-core`, `savings_transactions amount=eq.600`). Each passed on at least one rerun.
- Step: `serverRows(...)` right after a local save (expense, debit card, ATM move, pocket deposit).
- Expected: the row is on the server within 30 s. Actual: no row after 30 s, while the device store holds it.
- R04c (first pass) is related: Undo 6 s after a delete showed the row again on screen, but the server still had `deleted_at` set 5 s later (`live=false, shown=true`). It passed on rerun.
- Real or stale: **real behaviour, intermittent.** QA round 2 (`docs/qa/ws3/journeys-report-2.md:43`) saw the same "one timeout, pass on rerun" pattern; this run hit it more often (N3 3 times out of 4). Three QA runners were sharing the live database at the time, so load may play a part. Today's sync commits (`3fa78ac4`, `cb256537`) only touch the first-pull language path and add no wait to pushes. Evidence: `evidence/K1-server-write-timeout.png`.
- Suggest: a targeted sync check that measures time-to-server and confirms a lagging row does arrive.

**P2-2. ONB-06 still open: a double tap on Add account in onboarding taps through to the next step.**
- `round4/onb-3-accounts.spec.ts:140` C9b failed on both runs. Two touch taps 150 ms apart on Add account save the account, and the second tap lands on "I'll add balances later", which opens "When does your money arrive?" (`evidence/C9b-ONB-06-tap-through.png`).
- Expected: stay on "Where does your money live?". Real bug, already tracked as ONB-06 (P2, "fix before launch" in `docs/qa/campaign-2026-11-30-onboarding-budget/REPORT.md:92,133`). It is unfixed on dev.

**P2-3. iOS onboarding Automate step: "Turn on" shows for a phone whose SMS automation is already set up (N9 regression).**
- `round4/onb-8-native-sim.spec.ts:159` N9 failed on both runs. The fake iOS bridge reports `{ enabled: true, setupCompleted: true }`. The SMS card shows "Turn on / Not now" (`evidence/N9-turn-on-instead-of-not-confirmed.png`); expected "Not confirmed yet".
- `StepAutomate.tsx:32-33` keys on `sms.isEnabled`, which reads false here. N9 passed in R7a/G3 (30 Nov, `runs/G3-onb.md:152`).
- Real or stale: likely a real regression in how `useSmsTracking` reads the bridge state, but the fake bridge is a simulation. **Native verification required.** The Settings variant ("Working · no bank text yet") failed once and passed on rerun.

**P2-4. Two-step sign-in on a new device: the code screen opens with "Too many attempts. Try again in 59 seconds".**
- `t-two-step-new-device.spec.ts:22` T1 failed on all runs (mobile and desktop; first pass and rerun).
- At step "the emailed code signs in and the app loads", the alert is already showing before any code is typed. The accessibility tree exposes one textbox named "Verification code" inside the group, so `getByRole('textbox')` counts 1, not 6 (`evidence/T1-too-many-attempts.png`). Six boxes are drawn on screen.
- Real or stale: **undetermined.** The source (`AuthOtpRow.tsx`, last changed in `67bfa78b` today for rapid typing) still renders six inputs labelled "Digit n of 6", so the 1-textbox count does not match the source. The rate-limit message may come from the test's own `signInOtp` requesting a second code within 60 s of the app's send. Either way, a real user on a new device must not see "Too many attempts" on arrival. Needs a developer to check the 2-step send path and the deployed OTP row. T1 was green on 1 Dec (AUTH-2STEP-1).

### P3
**P3-1. A3: unfinished onboarding pulls the user back mid-action** (`a-onboarding.spec.ts:165`, failed on both runs). The user leaves onboarding at the accounts step and goes to Flow, where the expense picker check passes. While they add a borrow, the app returns to "Where does your money live?". Cash shows 1,100, so the borrow was saved (`evidence/A3-back-on-onboarding.png`). This may be the intended resume of an unfinished onboarding (onb-6 resume passes) or a redirect during an action. **Owner's call.** If it is intended, the test should finish onboarding first.

**P3-2. Q3: Quick add > Savings on an account with no pocket preselects nothing** (`q-quick-add.spec.ts:91`, failed on both runs). The sheet shows "Into: Choose a pocket" and a disabled "Choose a pocket" button (`evidence/Q3-no-pocket-preselected.png`). `AddSavingsSheetV3.tsx:60` preselects `pockets[0]`, and this user has none. The test assumes a pocket exists. Likely a stale premise; the user is not stuck, because "Into" offers Add pocket. **Owner's call:** should a first deposit offer to create a pocket in place?

**P3-3. J12: the income prompt stack shows the later payday first** (`round3/j-accounts-flow.spec.ts:136`, failed on both runs). The front card is "QA Salary B", where "QA Salary A" (the older one) is expected (`evidence/J12-front-card.png`). This probably comes from today's weekend rule for due dates (`f2701841`, QA device 12-09 #7) shifting which payday counts as more late. **Owner's call** on the order; likely a stale test.

**P3-4. Intermittent loading states** (passed on rerun):
- `/budget-setup` stayed on its loading skeleton for over 30 s in 3 of 84 Studio tests (B7, R10, L-hang-tab; `evidence/B7-budget-setup-skeleton.png`).
- `/settings/pro` showed "Couldn't load your plan / Try again" once (J6; `evidence/J6-couldnt-load-plan.png`).
- D5's first pass showed no reserve-cap alert, with the pocket reading "0 → 4,501", so the sheet had not yet seen the 500 already in it. It passed on rerun (`evidence/D5-no-cap-alert.png`).
- All four look like slow first data on a shared, loaded database, the same family as P2-1.

## Stale tests (the app changed on purpose; the tests need updating)
| Test | Expected (test) | Actual (app) | Change that explains it |
|---|---|---|---|
| L1, L2 (`round3/l-lifecycle.spec.ts:50`) | account row "17,000 free" | "Available 4,500" (correct amount) | `b6c8506c` BUD-119 "Available + where the rest is" (2026-12-09) |
| V3 (`v-ws3-council.spec.ts:101`) | `From NBE 31,400 EGP free` | `From NBE Available 31,400 EGP` | `b6c8506c` BUD-119 |
| W8, W10 (`round3/w-money.spec.ts:250,354`) | net worth 15,000 after lending 5,000 from CIB | 20,000 (CIB 15,000 + 5,000 owed to me) | `6263a572` D43 "money owed to you is an asset" (2026-12-03) |
| E1 en, E1 ar (`round3/z-evidence.spec.ts:63`) | tapping a pocket opens a menu with menuitem "Add money" | it opens the pocket's detail sheet with "Add money" and "Release" buttons | pocket detail sheet (savings v3) |
| H2b (`h2-add-card-account.spec.ts:109`) | X on a filled card form closes it at once | "Discard this? / Keep editing" confirm first | discard guard on sheets (`discard.close`) |

## Labels
- **Automated verification:** 265 tests passed on dev `64a383d` (table above), plus 11 failures that passed on rerun.
- **Manual verification required:** A3, Q3, J12 (owner decisions).
- **Native verification required:** N9 / P2-3 (iOS SMS state); P2-2 on a real phone.
- **Blocked:** `round4/ios-1-scroll-prefill.spec.ts` (WebKit not available on this runner).

Raw logs and JSON stay on the runner. Failure screenshots are in `evidence/`.
