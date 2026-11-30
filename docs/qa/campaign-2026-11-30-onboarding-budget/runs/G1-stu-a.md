# G1 gate run: stu-a (stu-1 to stu-4 against dev)

Run on 2026-11-30, about 18:50 to 19:38 UTC. Testing only: no app code changed, nothing pushed to `dev` or `main`.

## Preconditions (all passed)

| Check | Result |
|---|---|
| `origin/dev` HEAD | `46b6b20c` (= `claude/qa-gate-1130`) |
| dev.buddget.app serves that SHA | yes: its `/login` chunk set is byte-identical to Vercel deployment 8174610201 (`sha=46b6b20c`) |
| Supabase project in the served bundle | `tzioppxwsljhlglyducm.supabase.co` (only project referenced) |
| Synthetic users before the run | ledger 0, server 0 |

## Settings

- Specs: `e2e/journeys/specs/round4/stu-{1,2,3,4}-*.spec.ts`, one file at a time, `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0`, `--reporter=line` (plus `json` from stu-2 on, to read the guard's per-test AI counts).
- AI stubbed everywhere. The `realAi` describes (O10, R10) are **not** gated by `QA_REAL_AI`, so they were excluded with `--grep-invert @real-ai`.
- After each file, and after each single-test re-run: `cleanup.ts --mine`, then `--check-mine`; every check returned `still on the server 0`.
- Retries were off, so each infrastructure failure was re-run once by itself (`-g`), and the result of that re-run is the one that counts.
- **Added case:** O11 (STU-16) in `stu-2-opener.spec.ts`. It is also listed in `README-stu.md` (commit `11d00d5`). No existing case covered STU-16.

## Safety counts

| Count | Value |
|---|---|
| Synthetic users created (`qa-e2e-*@buddget-qa.test`, `createConfirmedUser`) | 42 (37 first runs + 5 single re-runs); at most 1 alive at a time |
| Synthetic users left | **0** (`--check-mine` after every file and re-run) |
| Guard email-endpoint hits | **0** (the guard fails a test on any hit; none did, and no error mentions it) |
| Real AI calls | **0** (guard `qa-ai` annotations: 51 stubbed `/api/budget/ai` calls over 36 results, `real 0` in every one; stu-1 ran without the JSON reporter, and no stu-1 test sets a `real` mode or `realAi`) |
| UI sign-up / OTP / magic link / reset | none (cookie sign-in through the auth API only) |

## Results per test

Labels:
- **pass**: green.
- **fixed-confirmed**: the test pinned a defect on the fixed list and is now red because the app shows the corrected behaviour.
- **REGRESSION?**: any other failure.
- **flaky-env**: infrastructure failure that passed when re-run.

### stu-1-intents (6 passed)

| Test | Result | Notes |
|---|---|---|
| I1 save, engine plan on unchanged refinement | pass | |
| I2 save target custom, build 500 fallback | pass | |
| I3 goal, malformed refinement fallback | pass | |
| I4 debt, 30 s hang fallback | pass | STU-01 / STU-08 are annotations only here |
| I5 another intent drops the first draft | pass | |
| I6 mixed via onboarding | pass | |

### stu-2-opener (O10 excluded; O1-O9 + new O11)

| Test | Result | Notes |
|---|---|---|
| O1 length gate, 1000 cap | pass | |
| O2 Arabic / emoji / newlines, 5 rows | pass | |
| O3 empty reading, Continue without it | pass | |
| O4 partial reading | **fixed-confirmed (STU-02)** | Red only on `expect(s.cursor, 'still in the income module').toBe(1)`: received `0`. Commit `099fcd0` makes `acceptDescribed` return `cursor: s.cursor` ("a description reaches no module"). The visible behaviour asserted just before it passed: the next card is `incomeStability`, and `income: 8000, incomeType: 'salary'` are kept. The cursor assertion should be updated to `0`. |
| O5 not-applicable listed, unknown ids ignored | pass (flaky-env) | Run 1: `POST /auth/v1/admin/users -> 504 upstream request timeout` in `createConfirmedUser`. Run 2: Budget page stuck on skeletons (same as B3 below). Run 3: pass. |
| O6 500 + malformed + retry | pass | |
| O7 429 quota | pass | |
| O8 20 s hang | pass | |
| O9 offline opener (pins STU-OFFLINE) | pass | STU-OFFLINE is not on the fixed list; pin still holds |
| **O11 STU-16** (new) | **pass: STU-16 fixed-confirmed** | Reading `couple/shares` with rent 6,000. Cards: `incomeStability > payFrequency > rentIncludesUtilities > partnerSharePct > …`. The partner share is asked after the opener. The answer 60 gives Rent **3,600** (not the silent-50% 3,000). |

### stu-3-branching

| Test | Result | Notes |
|---|---|---|
| B1 housing reveal/hide | pass | |
| B2 rent -> own (mortgage) | **fixed-confirmed (STU-03)** | Red on `expect(asked(w)).not.toContain('mortgagePayment')`: asked is now `["mortgagePayment","mortgageYears","propertyCosts","housingChange",…]`. The mortgage follow-ups are asked after the reopen. |
| B3 Back after a reopen (pins STU-09) | pass (flaky-env) | Run 1 timed out in `openStudio`: `/budget-setup` stayed on skeletons ([screenshot](G1-stu-a/b3-run1-skeleton-flags-30s.png)). The trace shows `GET /api/flags` taking 6.7 s and then **30.0 s** on dev, with the rest of the page's requests waiting. Re-run: pass, STU-09 pin still holds (not on the fixed list). |
| B4 company housing utilities (pins STU-04) | pass | STU-04 not on the fixed list; pin holds |
| B5 confirm Right/Right | pass | |
| B6 confirm Not right | pass | |
| B7 What I know, household reopen | pass | |
| B8 Build now | pass | |
| B9 reload resume (pins STU-09) | pass | pin holds |
| B10 leave mid-build, come back | **REGRESSION? (STU-11 not fixed on dev)** | Failed twice, at the same line (212, the second `openStudio`). `/budget-setup` opens the Budget page with a **"New budget · Draft"** plan (income 7,000) instead of the chooser ([screenshot](G1-stu-a/b10-draft-plan-after-leave.png)). Trace of run 2: 19:26:15 build call `hang` (stubbed, never answered) -> 19:26:18 full navigation `goto('/flow')` -> 19:26:20 `POST rest/v1/budget_plans` from the new page (aborted by the next navigation) -> 19:26:25 the same POST returns 200 from `/budget-setup`. Only **one** build call was made (guard: 2 calls = 1 situation + 1 build), so no second build produced the plan. The leaving page wrote the fallback plan into the persisted local store, and the next page synced it. The test's `serverPlans == 0` check passed only because the push had not landed yet. Fix commits `efc5268` and `d2d0b20` are in the deployed SHA. Exit path: Playwright `page.goto` (full navigation) while the build request is pending. |
| B11 opener reading in a later module | **fixed-confirmed (STU-02)** | Red on `income is never asked`: asked is now `["income","incomeType","incomeStability","jobSecurity","payFrequency","payday","rentIncludesUtilities","household","transportMode",…]`. Earlier modules are no longer skipped. |
| B12 financed car + personal loan | **fixed-confirmed (STU-08)** | Red on `carOverlap never runs`: `carOverlap` is now asked (after `debtStrategy`). |

### stu-4-review (R10 excluded)

| Test | Result | Notes |
|---|---|---|
| R1 seven segments, headline | pass (flaky-env) | Run 1: `POST /auth/v1/admin/users -> 504 upstream request timeout`. Re-run: pass. |
| R2 Check flagged, Activate | pass | |
| R3 double tap Activate | pass | |
| R4 over income | pass | |
| R5 no-income persona (pins ENG-21) | pass, **inconclusive for ENG-21** | The fixed STU-02 route no longer skips income. The walker typed its fallback income: the persona log shows `"income":5000,"personaIncome":0`. So R5 now builds an 11,200 plan on 5,000 income, and "Over income / Activate disabled" is a legitimate deficit, not ENG-21. ENG-21 is not exercised by this run; as REPORT.md already says, R5 must be re-pointed to path A (stu-7 E1 is the natural path, not in this run). |
| R6 edit and delete a line | pass | |
| R7 refinement lowers Rent 25% | **fixed-confirmed (ENG-01)** | Red on `Expected: 5625 Received: 7500`: the stubbed 25% Rent cut is no longer applied; Rent stays at its face value. |
| R8 freelancer tax reserve | **fixed-confirmed (ENG-02)** | Red on `expect(Tax reserve).toBeLessThan(900)`: received `900`. The repair pass no longer trims the engine's tax reserve. |
| R9 family support (goal intent) | **fixed-confirmed (ENG-03)** | Red on everyday `Family > 0`: received `0`. Family support 2,000 is planned once, as the bill, not again inside everyday Family. |

## Summary

| | Count |
|---|---|
| Results (final) | 37 tests: 28 pass, 8 fixed-confirmed (O4, B2, B11, B12, R7, R8, R9, plus O11 passing for STU-16), 1 REGRESSION? (B10) |
| Fixed defects confirmed in the browser | STU-02 (O4, B11), STU-03 (B2), STU-08 (B12), STU-16 (O11), ENG-01 (R7), ENG-02 (R8), ENG-03 (R9) |
| Not confirmed | **STU-11** (B10 red twice: the plan is still written after leaving by full navigation); **ENG-21** (R5 no longer reaches it; needs the path-A case) |
| Pins on still-open defects that hold | STU-04 (B4), STU-09 (B3, B9), STU-OFFLINE (O9) |
| Not covered by these files | ENG-09, ENG-11, ENG-23, STU-01 (I4 annotation only), STU-07, STU-13, IOS-01, IOS-02 |

## Environment notes

- Two `504 upstream request timeout` errors from GoTrue admin `POST /auth/v1/admin/users` (O5, R1), during user creation, before any app step. One of them still created the user, which `cleanup --mine` removed (`deleted 1`).
- `GET https://dev.buddget.app/api/flags?platform=web` took 6-30 s on several loads. When it is slow, `/budget-setup` shows skeletons past the 30 s action timeout: 2 occurrences (O5 run 2, B3 run 1); both passed on re-run. Worth a look on its own: a 30 s flags call is user-visible.

## Follow-ups for the spec owners (not done here: testing only)

- O4: change the cursor expectation to `0` (STU-02 fixed by design).
- B2, B11, B12, R7, R8, R9: flip the pinned assertions to the fixed behaviour and drop the `knownBug` annotation.
- R5: re-point to the natural no-income path (income answered 0), as REPORT.md already notes.
- B10: keep it as is. It is the STU-11 check and is red on dev.
