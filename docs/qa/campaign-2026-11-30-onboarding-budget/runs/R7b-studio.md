# R7b: round 5 Studio run (stu-1 … stu-7)

- **Runner:** cloud `qa-runner`.
- **Branch:** `claude/buddgy-qa-campaign-plan-833337` @ `a4f31f3` (contains "round5 browser specs" `e3fb6d9`).
- **Target:** https://dev.buddget.app, deployed SHA `7e3fb65` = `dev` HEAD.
- **Settings:** project `mobile`, workers 1, retries 0, `Africa/Cairo`, `--grep-invert @real-ai`.
- **Date:** 2026-11-30, 12:29–13:15 UTC.
- **Preflight:**
  - The grep gate `signupOtp|generateLink|signInWithOtp|resetPasswordForEmail` over `round4/` printed nothing.
  - `cleanup.ts --check-mine` reported `ledger 0, still on the server 0`.
- **STOP conditions:** none was hit, so there is no `STOPPED.md`.
  - The guard never reported an email endpoint (no "email-capable" line in any run log).
  - `--check-mine` was 0 after every file and after every re-run.
  - A 20 s poll of this runner's users on the server never saw more than **1** at a time (115 samples).
- **AI:** every `/api/budget/ai` call was stubbed. `real 0` appears in all 89 `qa-ai` annotations (86 from the full pass plus 3 re-runs).
- **Personas:** 35 `QA_STUDIO_PERSONA` lines are in `R7b-personas.jsonl`. Each line carries a `run` field: smoke, full-N or rerun-X.
- **Screenshots:** in `R7b-evidence/`.

## Update: R7b-2, fixes after an independent review, then a re-run (13:21–13:27 UTC)

At the owner's request, two independent reviewer agents re-checked every harness call. They were given the raw failures and the code, not my diagnoses.

- Both reviewers agreed that S6, T1, T2, N1 and N2 are harness problems, and so are the races behind R4 and T6.
- One correction to this report: the double-tap **tap-through is not a real UX defect**. It needs a build that finishes inside the 120 ms between the two taps, which only the instant stub does. Real builds sit on the Building screen, which has no button. The stray tap only opened a segment and changed no data.

Fixes (spec and helper only; no expected value changed, nothing in `src/`):

| Test | Fix |
|---|---|
| stu-6 S6 | `stopBefore` ends only on the main annual/priorities questions (`&& !h.needs`). Follow-up checks such as `housingChange` are answered, so the walk reaches `hasDebts` |
| stu-7 N1, N2 | `ai.build = 'hang'` before the walk, as the L-* tests do. The instant stub had cleared the draft before the walker saw the Building screen. The 30 s fallback then opens the review |
| `stu-helpers.ts` `walk` | `untilBuilding` now throws a clear error when the build has already finished, instead of silently returning `review` |
| stu-7 T1, T2 | a page route delays the stubbed AI by 2 s (`route.fallback()`, so builds are still counted), keeping the second tap on the Building screen. The local plan count is polled |
| stu-7 T6 | the AI call is aborted (`internetdisconnected`) while offline, because Playwright routes ignore `setOffline`. A new assertion requires 0 build calls, so the engine-only fallback is now proven |

Re-run (workers 1, cleanup and `--check-mine` = 0 after each file; at most 1 user at once; 7 users, 0 left):

| Test | Result |
|---|---|
| stu-6 S6 | **passed**: STU-06 holds (`knownHighApr` survives the decline; goalVsSafety fires; investing is gated off) |
| stu-7 T1 | **passed**: one build call, one plan |
| stu-7 T2 | **passed**: one build call, one plan |
| stu-7 T6 | **passed**: no build reached the stub offline; the engine plan is kept locally and reaches the server once back online |
| stu-7 N1 | **passed**: 8 of 14 skippable questions met and recorded as skipped |
| stu-7 N2 | **passed**: 3 met (lowMonth, schoolFees, goalSaved) |
| stu-3 B10 (control) | **failed as before**: STU-11, a product defect |

"Not sure" coverage over N1 and N2 together: **10 of 14** met and correctly skipped.
- Met: lowMonth, taxPct, propertyCosts, childcare, cardApr, loanApr, bnplLeft, debtExtra, schoolFees, goalSaved.
- Never met in either run, although N1's persona answers "skip" for all four: **mortgageYears, healthCost, bigSoonAmount, annualTotal**. These are likely cut by the stake floor, or their parent questions were not reached. Possible STU-01-style candidates for the spec author to check.
- Both skip runs planned below income: N1 at 9,600 of 12,000, N2 at 12,000 of 15,000. `incomeEngine` is 80% of the stated income, consistent with the conservative "slow month" estimate when lowMonth is skipped.

**Final for R7b, after R7b-2: 85 passed, 1 failed of 86.** The one failure is stu-3 B10, the product defect STU-11. Synthetic users over the whole job: 103 created, 0 left.

## Smoke (1 test per file, first title)

7 of 7 passed: stu-1 I1, stu-2 O1, stu-3 B1, stu-4 R1, stu-5 E1, stu-6 S5, stu-7 E1. No selector or wait change was needed for the smoke pass.

## Per-file counts (full pass, one file at a time)

| File | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| stu-1-intents | 6 | 6 | 0 | 0 |
| stu-2-opener | 9 | 9 | 0 | 0 |
| stu-3-branching | 12 | 11 | 1 | 0 |
| stu-4-review | 9 | 8 | 1 | 0 |
| stu-5-entry | 9 | 9 | 0 | 0 |
| stu-6-seeded | 3 | 2 | 1 | 0 |
| stu-7-edge | 38 | 32 | 6 | 0 |
| **Total** | **86** | **77** | **9** | **0** |

### Re-runs after the full pass (single test, cleanup and a 30 s pause after each)

| Test | Change | Result |
|---|---|---|
| stu-4 R4 | wait fix (below) | **passed** |
| stu-7 E1 | none (setup flake) | **passed** |
| stu-7 T6 | wait fix (below) | **passed** |

**Net after the first re-runs:** 80 passed, 6 failed (see R7b-2 above for the final 85 / 1).
- 1 product defect (B10, STU-11).
- 5 harness failures (S6, T1, T2, N1, N2).

## Changes to specs (waits only, no expected value changed)

| File | Line | Change | Why |
|---|---|---|---|
| `stu-4-review.spec.ts` | R4, `nothing activated` | `serverPlans(user.id)` becomes `serverPlans(user.id, (r) => r.length >= 1, 60_000)`. On a timeout it falls back to the single read, so a plan that never syncs still fails | `serverRows` with the default `() => true` returns its first read; the draft had not reached the server yet (the review showed it) |
| `stu-7-edge.spec.ts` | T6, after the offline review | a single `localState().budgetPlans` read becomes `expect.poll(...).toBe(1)` with a 30 s timeout | the review was on screen while the local store had not yet written the plan |

## Failures

### stu-3 B10: leaving mid-build creates no plan; coming back builds once (`R7b-evidence/stu-3-B10.png`)
```
TimeoutError: locator.click: Timeout 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /^Save more/ })

    at openStudio (e2e/journeys/specs/round4/stu-helpers.ts:267:67)
    at e2e/journeys/specs/round4/stu-3-branching.spec.ts:212:5
```
**Call: product defect (STU-11, same as R4 B10).**
- The page snapshot shows the Budget page with "Plans 1", "New budget, Draft", "7,000 EGP planned" and "Budget · Not applied". The chooser never appears.
- The spec's own immediate check (no plan right after leaving) passed. The draft is written after the user has left.
- The stu-7 L-* matrix below confirms this and shows which exits trigger it.

### stu-4 R4: a plan over income keeps Activate disabled (`R7b-evidence/stu-4-R4.png`), full pass only
```
Error: nothing activated

expect(received).toEqual(expected) // deep equality

- Expected  - 5
+ Received  + 1

- Array [
-   ObjectContaining {
-     "status": "draft",
-   },
- ]
+ Array []
    at e2e/journeys/specs/round4/stu-4-review.spec.ts:86:61
```
**Call: harness, a read without a wait.**
- The review was correct: "Over income by 3,000 EGP · fix before activating", Spending 125%, and Activate disabled.
- The single server read raced the sync.
- With the poll it passed on re-run.

### stu-6 S6: STU-06, declined card debt keeps knownHighApr (`R7b-evidence/stu-6-S6.png`)
```
Error: declined debts: the plain question is asked

expect(received).toContain(expected) // indexOf

Expected value: "hasDebts"
Received array: ["confirmIncome", "confirmDebts", "incomeType", "incomeStability", "jobSecurity", "payFrequency", "payday", "goalKind", "goalTarget", "goalSaved", …]
    at e2e/journeys/specs/round4/stu-6-seeded.spec.ts:48:69
```
**Call: harness, the walk stops too early. STU-06 is not verified.**
- The walk's `stopBefore` ends on any card with `mod === 'priorities'`.
- The Studio asks `housingChange` (a `priorities` card, `nodes.ts:138`, shown when housing is over 40% of income) right after housing. This is also seen in R4 B7 and in every `confirm` walk below. In the goal intent, housing comes before debts (`flow.ts:8`).
- So the walk stopped at "Housing takes a big share. Is that likely to change?" (the screenshot) before the debts module, and `hasDebts` was never reached.
- The fix narrows the stop to `h.mod === 'priorities' && h.id !== 'housingChange'`, or answers `housingChange` and stops at `goalVsSafety`/`annual` only. That is a logic change, not a wait, so it was not made here.

### stu-7 E1: ENG-21 natural path (`R7b-evidence/stu-7-E1.png`), full pass only
```
Error: server profiles select=financial_profile

server profiles select=financial_profile

expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false

Call Log:
- Timeout 30000ms exceeded while waiting on the predicate
    at startJourney (e2e/journeys/specs/round4/onb-helpers.ts:64:9)
    at toStep (e2e/journeys/specs/round4/onb-helpers.ts:203:3)
    at e2e/journeys/specs/round4/stu-7-edge.spec.ts:73:5
```
**Call: harness, a setup flake.**
- The test never left onboarding step 1: the screenshot shows "Hi, I'm Buddgy. What should I call you?". The seeding of `financial_profile` did not reach the server within 30 s.
- It passed in smoke (12:31) and on re-run (13:13) with no change.

### stu-7 T1: double tap on the last card's Continue (`R7b-evidence/stu-7-T1.png`)
```
Error: next Studio screen or the review

next Studio screen or the review

expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false

Call Log:
- Timeout 80000ms exceeded while waiting on the predicate
    at nextScreen (e2e/journeys/specs/round4/stu-helpers.ts:475:6)
    at walk (e2e/journeys/specs/round4/stu-helpers.ts:488:22)
    at e2e/journeys/specs/round4/stu-7-edge.spec.ts:182:21
```
**Call: harness for the assertion. It also produced a UX finding.**
- The build finished and the review opened.
- The second tap of the double tap then landed on "Check 4 flagged", which sits where Continue was. The page moved into the flag checker ("Everyday, current, 4 of 7, needs a check").
- The walker looks for the review CTA, so it timed out.
- The build-count assertions were not reached. "One build, one plan" is unverified here, but R3 and T3 show no double activation.
- ~~Finding: a quick double tap taps through into the first flagged segment.~~ Withdrawn in R7b-2: this only happens with the instant stub; see above.

### stu-7 T2: double tap on "Good enough, build now" (`R7b-evidence/stu-7-T2.png`)
```
Error: expect(locator).toBeVisible() failed

Locator: locator('main').getByRole('button', { name: /^(Check \d+ flagged|Activate plan)$/ })
Expected: visible
Timeout: 80000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('main').getByRole('button', { name: /^(Check \d+ flagged|Activate plan)$/ }) with timeout 80000ms
  - waiting for locator('main').getByRole('button', { name: /^(Check \d+ flagged|Activate plan)$/ })

    at waitReview (e2e/journeys/specs/round4/stu-helpers.ts:533:33)
    at e2e/journeys/specs/round4/stu-7-edge.spec.ts:197:11
```
**Call: harness for the assertion, with the same tap-through finding as T1.**
- The screenshot shows the builder's segment view "Debts, 3 of 7" (Planned 0 EGP). The build finished and the second tap opened a segment from the review.
- The build count was not reached.

### stu-7 T6: offline last cards and build (`R7b-evidence/stu-7-T6.png`), full pass only
```
Error: expect(received).toHaveLength(expected)

Expected length: 1
Received length: 0
Received array:  []
    at e2e/journeys/specs/round4/stu-7-edge.spec.ts:272:50
```
**Call: harness, a read without a wait.**
- The review was on screen ("4 to check before you activate").
- With the poll, the re-run passed: the plan is local, then on the server once back online, with one income record.
- Note `offline: build calls that reached the stub while offline: 1`. Playwright's route interception answers before the network, so `setOffline` does not stop the stubbed `/api/budget/ai` call. T6 therefore proves the offline sync, not the engine-only fallback.

### stu-7 N1 and N2: "Not sure" on the skippable questions (`R7b-evidence/stu-7-N1.png`, `stu-7-N2.png`)
```
Error: expect(received).toBe(expected) // Object.is equality

Expected: "building"
Received: "review"
    at skipRun (e2e/journeys/specs/round4/stu-7-edge.spec.ts:346:19)
    at e2e/journeys/specs/round4/stu-7-edge.spec.ts:361:5   (N2: :373:5)
```
**Call: harness, a race in `walk({ untilBuilding })`.**
- These tests use the default build stub, which answers immediately. After the last card, the draft is already cleared when the walker reads it (`after` is null).
- The `untilBuilding` branch (`stu-helpers.ts:519`, `o.untilBuilding && after && !nextQuestion(after)`) is skipped. The next loop sees the review and returns `review`.
- The L-* tests pass because their build hangs.
- **The 14 "Not sure" answers are not verified in this run**: the `not-sure` annotation is written after the failing line.
- The fix treats `after === null` as built, or accepts `review` there. That changes the helper's logic, so it was not made.

## known-bug annotations: does today's behaviour still hold?

Every one below was recorded by a passing test, so the pinned behaviour is still present, except where marked.

| Id | Test | Holds? |
|---|---|---|
| STU-OFFLINE | stu-2 O9 | yes |
| STU-03 | stu-3 B2 | yes (no Mortgage line after rent -> own) |
| STU-09 | stu-3 B3, B9 | yes, both |
| STU-04 | stu-3 B4 | yes |
| STU-02 | stu-3 B11 | **yes, now verified** (R4 stopped before it): income 0, plan total 18,590 against a persona income of 10,000 |
| STU-08 | stu-3 B12 | yes (14 lines; car and loan both planned) |
| ENG-21 | stu-4 R5 | yes (income 0, 12 lines, total 19,690; never activatable) |
| ENG-21 | stu-7 E1 | yes (see below) |
| ENG-01 | stu-4 R7 | yes (Rent lowered by the refinement and kept) |
| ENG-02 | stu-4 R8 | **yes, now reproduced** (see below) |
| ENG-03 | stu-4 R9 | **yes, now reproduced** (see below) |
| STU-05 | stu-6 S5 | yes ("QA gym bill" 450 still a plan line after "Not right") |
| STU-06 | stu-6 S6 | **yes**, after the R7b-2 fix (first pass: not reached) |
| STU-07 | stu-6 S7 | yes |
| STU-11 | stu-7 L-started-back, L-started-goto, L-hang-back, L-hang-goto | yes, for those four exits (see the table) |

Other annotations:
- I4 `stake-floor`: every debt field was asked; there are no STU-01 candidates. `std-budget`: transportMode and carOverlap were not asked.
- I5 `behaviour`: unchanged from R4.
- B8 `readiness`: Build now appeared after 9 cards.
- E3 `finding`: the legacy templates are still behind a flag.
- E9 `chat`: unchanged.
- P-USD and P-EGP `ONB-02`: profile.country is null, so the generic benchmark is used.
- T5 `two-tabs`: the shared draft took tab B's 9,000, but the build sized the plan on tab A's 7,000. The test asserts only one income record and one plan, so this passed. It is worth an owner look: the plan income and the latest draft answer differ.
- B1 `readiness`: "Build now" was first shown at exactly 85%, after 13 cards.
- O1: a fill of 1,001 characters left 1,000.
- P-debt40 and P-debt60 `risks`: the 36% guide warning and the 60% "a budget alone cannot fix that" warning are both in the plan.

## Leave mid-build (STU-11): plan counts per exit point

Design (`StudioPage.tsx:243`): no plan after leaving mid-build. Each row counts plans before and 10 s after leaving.

| Point | Exit | Before | After | On return `/budget-setup` shows | Pinned |
|---|---|---|---|---|---|
| started | in-app Flow tab | 0 | 0 | chooser | - |
| started | browser back | 0 | **1 draft** | budget page | known-bug |
| started | full navigation | 0 | **1 draft** | budget page | known-bug |
| hang (12 s) | in-app Flow tab | 0 | 0 | chooser | - |
| hang (12 s) | browser back | 0 | **1 draft** | budget page | known-bug |
| hang (12 s) | full navigation | 0 | **1 draft** | budget page | known-bug |
| fallback (30 s) | in-app Flow tab | 0 | 1 draft | budget page | expected (built before leaving) |
| fallback (30 s) | browser back | 0 | 1 draft | budget page | expected |
| fallback (30 s) | full navigation | 0 | 1 draft | budget page | expected |

Across all 9 exits there was never more than one plan and nothing was activated. The in-app tab exit behaves as designed. Browser back and full navigation (a reload of `/flow`) still write the abandoned build's draft. So does R4's/B10's `goto('/flow')`, which is a full navigation.

## ENG-21 by the natural path

**Yes: a no-income user is blocked at the Studio income card.**
- Path: onboarding with "I don't have regular income" (`noIncomeDeclared = true`), then "Build my budget", then `/budget-setup`, then the opener skipped.
- There was no income confirm card. The income question was shown with Continue disabled when blank, and still disabled at 0 (with "Allowance" as the type).
- Continue enables only at 1. Nothing was built (0 plans).
- Result: passed in smoke and on re-run; the full-pass failure was a setup flake.

## ENG-02 and ENG-03 in the browser

- **ENG-02 (stu-4 R8): reproduced.**
  - The EG4 freelancer's engine reserved tax: `engine reserve 900`.
  - The draft sent to the model had `0`, because repair trims grow savings first, the Tax reserve included (`validate.ts:34,119-128`).
  - Plan: income 11,000, 3 lines, total 8,500.
- **ENG-03 (stu-4 R9): reproduced.**
  - EG9 (goal intent, supports family) got family support twice: a "Family support" bill and again inside everyday Family.
  - Plan: income 15,000, 9 lines, total 15,000.
- In R4 both tests stopped before the walker answered the needed questions. After the round 5 harness fixes, both reach their assertions.

## Synthetic users

- **96** created over the whole run: 7 smoke, 86 full, 3 re-runs (ledger 96).
- **0** left on the server (`--check-mine` after the last re-run: `ledger 96, still on the server 0`).
- At most **1** existed at once.
- All were `qa-e2e-*@buddget-qa.test`, signed in by API cookie. No email-capable auth endpoint was attempted.

## Diff versus R4 (stu-1 … stu-5; stu-6 and stu-7 are new)

| File | R4 pass/fail | R7b full pass/fail | Change |
|---|---|---|---|
| stu-1 | 6/0 | 6/0 | same |
| stu-2 (stubbed) | 8/1 | 9/0 | O6 fixed (the 5-row count, PR #92) |
| stu-3 | 10/2 | 11/1 | B11 fixed and STU-02 now verified. B10 still fails: the same product defect (STU-11) |
| stu-4 (stubbed) | 6/3 | 8/1 (9/0 after re-run) | R6, R8 and R9 fixed; ENG-02 and ENG-03 are now reproduced. R4 is new: a race, fixed with a wait |
| stu-5 | 9/0 | 9/0 | same |
| stu-6 | - | 2/1 | new: STU-05 and STU-07 hold; S6 is harness |
| stu-7 | - | 32/6 (34/4 after re-run) | new: STU-11 matrix, ENG-21 natural path, the confirm cards for every intent, personas, P-*; T1, T2, N1 and N2 are harness |

The R4 `@real-ai` O10 and R10 were not run: this job excludes `@real-ai`.

## For the spec author (no logic change was made here)

- **S6:** don't stop on `housingChange`. It is a `priorities` card asked straight after housing.
- **N1 and N2:** in `walk({ untilBuilding })`, treat a null draft after the last card as built (the stub answers at once). Or give these tests `ai.build = 'hang'` and then release it.
- **T1 and T2:** after the double tap, expect either the review or a flagged-segment view, then count builds. Or tap with a longer gap. The tap-through itself is a product finding.
- **T6:** stubbed routes bypass `setOffline`. To prove the engine-only offline fallback, have the stub answer `route.abort('internetdisconnected')` while offline.
