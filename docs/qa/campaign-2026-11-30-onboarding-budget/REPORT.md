# QA campaign 2026-11-30: onboarding and budget builder — final report

> **Status: rounds 1-5 complete.** One exception: the round-5 UI sweep (R9) was blocked by the environment. The runner had empty Supabase variables, so nothing ran (PR #94). A re-run (R9b) is in progress. Its branch `qa-report/r9b-ui` has one commit, `c199ca82` at 14:03 UTC, which fixes the `flows.mjs` selectors and waits. It has no report yet, so R9b is not counted anywhere in this report. The overnight fixes (PRs #99, #100, #101) are draft PRs. They are verified by unit tests only and are deployed nowhere: nothing is on `dev` or `main`, and there has been no native build. The independent review (W9) has not been run.

Lead: `claude/buddgy-qa-campaign-plan-833337` (Opus 5.5). Product under test: `dev` = `7e3fb65b`. All browser runs in rounds 1-5 went to https://dev.buddget.app, and R7a, R7b and R8 each re-confirmed the SHA. Every commit on the campaign branch after `7e3fb65b` changes tests or docs only, so the unit runs exercised the same product code. Campaign window: **opened 2026-11-30 07:14:52 UTC, still open**. Runners were still active at 13:55 UTC, and the lead will close the window and finalise the totals.

Sources:
- `PLAN.md`, `SAFETY.md`, `COUNCIL-overnight-fixes.md` and `discovery/*.md`. Where they conflict, `lead-verification.md` wins.
- The run reports on `origin/qa-report/*`:
  - rounds 1-4: R1-baseline-unit, R2-onboarding, R2b-onboarding, R3-units (+ R3-coverage.json), R5-ui;
  - round 5: R6-units (+ R6-coverage.json, R6-fuzz.jsonl), R7a-onboarding, R7b-studio (+ R7b-personas.jsonl), R8-ios, R9-ui (blocked).
- For R4: the PR #92 body, `R4-personas.jsonl` and `R4-evidence/`. `R4-studio.md` was never pushed.
- The bodies of QA PRs #88-#98 and fix PRs #99-#101.

Evidence ids take the form run + spec file + test, so that a test id is never mistaken for a run id:
- `R7b stu-4 R8` = run R7b, spec `stu-4-review`, test R8. It is not run R8.
- `R3 STU-01` = the `it.fails` case in `enumerate.qa.test.ts` or `engine.invariants.qa.test.ts`.
- `R5 F1` = headline finding F1 in R5-ui.md.
- `R8 F3` = finding F3 in R8-ios.md.

---

## A. Executive summary

**Overall status: Not ready** (section I), as deployed today and also with PRs #99-#101 merged.

The onboarding web journey works end to end:
- R7a ran onb-1 to onb-6: 60 of 62 tests passed. The two failures were C9b, which is ONB-06 at human speed, and E2, which led to ONB-08.
- The new onb-7 (Arabic, which is LTR by design) and onb-8 (native simulation) passed 14 of 14 after the owner-approved spec revisions.

The budget builder has one P0 and eleven P1 defects. Nine of the P1s are fixed on draft PRs and verified by unit tests only. The P0 (ENG-21) and two P1s (ENG-01, IOS-01) are open and need an owner decision or a mockup.

**Confirmed defects by severity.** The register is in section D; refuted items are excluded. "Runtime" includes WebKit/Chromium emulation with a simulated native bridge (R7a onb-8, R8). That is not a device.

| Severity | Total | Confirmed at runtime | Confirmed by unit test | Code-only hypothesis | Fixed on a PR (unit-verified) | Still open |
|---|---|---|---|---|---|---|
| P0 | 1 | 1 | 0 | 0 | 0 | 1 |
| P1 | 11 | 9 | 2 | 0 | 9¹ | 2 |
| P2 | 34 | 18 | 7 | 9 | 2 | 32 |
| P3 | 32 | 11 | 4 | 17 | 0 | 32 |
| **Total** | **78** | **39** | **13** | **26** | **11** | **67** |

¹ One of the nine P1 fixes is partial: IOS-02's snap-back is fixed, but its pad-append half stays open (mockup first). Counting it as open, 3 P1s are open.

The 67 open items break down as 14 needing an owner decision, 14 needing a mockup first (UI or copy) and 39 open.

**Main financial risks**
- **ENG-21 (P0, no-income user), open, owner decision.** Two paths are confirmed at runtime:
  - The natural path: onboarding "I don't have regular income" → Build my budget → the Studio income card. Continue stays disabled at blank and at 0, so no plan can be built (R7b stu-7 E1).
  - A plan built on the spend basis with income 0 can never be activated (R4 and R7b stu-4 R5).
  - PR #100 closes the STU-02 route into the second case (unit-verified). The no-income journey itself still cannot complete.
- **ENG-01 (P1), open, owner decision.** AI refinement can move fixed obligations by up to 25%: rent was kept at 75% (R4 and R7b stu-4 R7).
- **Fixed on PRs, unit-verified only:**
  - tax reserve trimmed (ENG-02) and family support counted twice (ENG-03). Both are now reproduced in the browser (R7b stu-4 R8, R9);
  - a debt with balance 0 dropped (F-R6-1);
  - the question-flow defects STU-01, STU-02, STU-03, STU-07 and STU-08. STU-02, STU-03, STU-07 and STU-08 are confirmed at runtime in R7b;
  - a cleared amount snapping back (IOS-02).
- **New product question STU-13 (P3).** With the STU-08 fix, a leased or financed car whose overlap answer is "paid off" drops the stated car payment.
- **Financial suitability is unchanged:**
  - everyday lines shrink below market floors when fixed costs are high (groceries 377 EGP for four, R4 EG5);
  - they vanish when fixed costs reach income (ENG-23);
  - Egypt utilities are about 2x the market (section E).

**Usability risks (iOS app)**
- **IOS-01 (P1), open, mockup first.** The in-app NumberPad covers Continue, locks scrolling and has no Done key. A tap on the CTA only closes the pad. This is confirmed in WebKit emulation with a simulated bridge (R8 F1, F2) and matches the owner's report "cannot scroll down to click next/continue". It needs a real iPhone.
- **IOS-02 (P1).** The snap-back half is fixed on PR #101. The other half, where the pad appends digits to a prefilled value (8000 → "80006500", R8 F3), stays open and needs a mockup first.
- **UI-21 (P2).** On iPhone SE the Studio Continue stays under the tab bar's Quick add (+) even at the end of the page (R8 F5).

**Other usability risks**
- **ONB-06 (P2).** A human-speed double tap (150 ms) on Add account taps through to "I'll add balances later" (R7a onb-3 C9b). The product voice says fix before launch.
- **UI-05.** Browser Back leaves the builder for `/flow` and loses the review marks.
- **STU-OPENER.** The opener is mandatory: at least 12 characters and one AI call before Skip appears.
- **ONB-01.** The onboarding goals are ignored.
- **UI-02.** A keyboard user cannot reach unanswered yes/no follow-ups.
- **ONB-07 (P2).** The SMS toggle shows "Done" although no ingest token was stored (R7a onb-8 N2).
- **ONB-08 (P2).** `/start` can stay blank with no timeout (R7a onb-6 E2).

**Performance risks.** No runtime performance test was run (live DB policy). The P2 items PERF-D1, D2 and D3 are code-only. ONB-08 adds a runtime symptom of the same un-timed-out flag and sync wait behind PERF-D2 and PERF-D5.

**Coverage achieved (executed evidence only)**
- **Studio questions:** 107 of 107 reached by unit walk (R6 enumerate at QA_N=200, 7,200 walks). STU-10 still holds for first-time users: the returning-user profiles reached `retirement`.
- **Answer fuzz:** 1,200 walks (N=300) and 6,000 walks (N=1500) over 1,152 cells (R6). The only rule that fired is `answered-amount-missing`.
- **Onboarding exhaustive (R6):** every payday 1-31 × every day of 2027-2028 in Cairo and New York, and every eligibility combination.
- **Browser tests:**
  - R7a: 76 tests, plus 24 reruns after the spec revisions.
  - R7b: 86 tests, ending at 85 passed and 1 failed.
  - R8: 10 tests × 2 iPhone projects.
  - Rounds 1-4 are in section C.

**Important limitations**
- Nothing ran on a real device. Automate, push, ONB-07, IOS-01/02 and hardware back were exercised only in simulation or emulation.
- The round-5 UI sweep did not run (R9 blocked).
- Every fix is verified by unit tests only. Lint, `npm run verify` and the dev e2e suites have not been run on them.
- Real Gemini calls: 2 in the whole campaign (R4), and 0 in round 5.
- R4's full report is missing.
- W9 has not been run.

**Release recommendation.** Do not release the budget builder until all of these are done:
- the owner decides ENG-21 and ENG-01;
- IOS-01 is fixed through a mockup and confirmed on an iPhone;
- PRs #99-#101 pass `npm run verify`;
- the inverted browser pins (section K) pass on dev.

The onboarding web journey can ship with its known P2/P3 issues only if ONB-06 is fixed first, and its hand-off still goes into the builder.

---

## B. Campaign architecture and session breakdown

### B.1 Sessions

| Role | Session / agent | Model | Output |
|---|---|---|---|
| Lead (orchestration, plan, live catalog checks, triage, safety proof, council, fixes, this report) | `claude/buddgy-qa-campaign-plan-833337` | Opus 5.5 | PLAN.md, SAFETY.md, lead-verification.md, COUNCIL-overnight-fixes.md, REPORT.md |
| Discovery W1, onboarding | agent `onb` | Sonnet 5.5 | discovery/onboarding.md |
| Discovery W2, studio graph and chat | agent `graph` | Opus 5.5 | discovery/studio-graph.md, `enumerate.qa.test.ts` |
| Discovery W3, engine | agent `engine` | Opus 5.5 | discovery/engine.md, `engine.invariants.qa.test.ts` |
| Discovery W4, UI and a11y (static) | agent `ui` | Sonnet 5.5 | discovery/ui.md |
| Discovery W6, performance and DB (static) | agent `perf` | Sonnet 5.5 | discovery/perf.md |
| Discovery W5a/b/c, market research | agents `mkt-eg`, `mkt-ae`, `mkt-sa` | Sonnet 5.5 | discovery/market-{eg,ae,sa}.md |
| Spec writer, onboarding | subagent | Sonnet 5.5 | `e2e/journeys/specs/round4/onb-*`, guard.ts, README-onb.md |
| Spec writer, studio and builder | subagent | Opus 5.5 | `round4/stu-*`, stu-helpers.ts, README-stu.md |
| Spec writer, UI sweep | subagent | Sonnet 5.5 | `e2e/ui/round4/flows.mjs` |
| Spec writer, onboarding harness fixes after R2 | subagent | Sonnet 5.5 | commits `c2dacb46`, `9f43ad74` |
| Market comparison | subagent | Sonnet 5.5 | discovery/market-comparison.md |
| Round-5 pure suites (fuzz, exhaustive, AI contracts, chat plan) | subagents | not recorded | commit `eebd1e75` |
| Round-5 browser specs (onb-7 Arabic, onb-8 native-sim, stu-6, stu-7) and round-4 harness fixes | subagents | not recorded | commit `e3fb6d9d` |
| iOS scroll and prefill investigation | subagent | not recorded | discovery/ios-scroll-prefill.md, `ios-1-scroll-prefill.spec.ts` (`a4f31f3f`) |
| Council on the overnight fixes (Architect, Skeptic, Pragmatist, Critic) | lead | Opus 5.5 | COUNCIL-overnight-fixes.md (`5f021f00`) |
| Fix branches | `claude/fix-engine-qa-1130`, `claude/fix-studio-flow-qa-1130`, `claude/fix-studio-ui-behaviour-qa-1130`; integration `claude/qa-fixes-integration-1130` | not recorded | PRs #99, #100, #101 (draft) |
| Independent review (W9 in PLAN) | not run | — | no review.md. R7a and R7b had their own council or reviewer passes on their failure calls |

### B.2 Cloud runners (each reported through one "[QA report]" draft PR)

| Run | PR | Scope | Specs at | Result |
|---|---|---|---|---|
| R1 baseline | #88 | existing Vitest suites for budget, onboarding, buddgy/plan; Cairo and New York | `f80bdad` | 66 files, 573 tests, 0 failed in both zones |
| R3 units | #89 | `enumerate.qa.test.ts` (QA_N 20 and 200), `engine.invariants.qa.test.ts`; tsc | `d5bc8f0` | tsc 0 errors. Engine: 357 passed, 11 `it.fails` green (ENG-01..11). Enumerate: 10 passed, 8 `it.fails` green (STU-01..08), 1 failed (reachability, which became STU-10) |
| R2 onboarding | #90 | `round4/onb-1..6`, mobile, workers 1 | `2fdde4b` | 26 passed, 4 expected-fail, 29 failed (28 harness, onb-5 never started, 1 product: C9) |
| R5 UI sweep | #91 | `e2e/ui/round4/flows.mjs`, 20 variants, axe | branch with `fd6a4db` + selector fixes | 731 records, exit 0, 9 headline findings |
| R4 studio | #92 | `round4/stu-1..5`, mobile, workers 1, 2 real AI calls | `41a089d` | 41 passed, 6 failed (O6, B10, B11, R6, R8, R9) |
| R2b onboarding re-run | #93 | `onb-1..6` after the harness fixes | `9f43ad7` | 52 passed, 4 expected-fail, 4 failed (H1 harness, C8 harness, C9 = ONB-06, R6 premise) |
| **R6 units** (round 5) | #95 | enumerate (default and QA_N=200), engine invariants, answer fuzz (N=300 and 1500), onboarding exhaustive, AI contracts, chat plan; tsc; Cairo | `eebd1e7` | tsc 0 errors. 494 of 495 passed. The single failure is the fuzz's final invariant (F-R6-1, F-R6-2). 107/107 nodes reached |
| **R7a onboarding** (round 5) | #97 | `round4/onb-1..8`, mobile, workers 1 | `a4f31f3`; reruns at `a6003db` | 68 of 76 passed. The failures: C9b (ONB-06), E2 (ONB-08), N2 (ONB-07), A1/A2 (spec premise: Arabic is LTR) and N4×2/N6 (harness). Reruns: onb-7 2/2, onb-8 12/12, ios-1 0/9/1 (Chromium), unit pin 3/3 |
| **R7b studio** (round 5) | #98 | `round4/stu-1..7`, mobile, workers 1, `--grep-invert @real-ai` | `a4f31f3` + wait fixes, R7b-2 helper fixes | full pass 77/86. **Final 85 passed, 1 failed** (stu-3 B10 = STU-11) |
| **R8 iOS** (round 5) | #96 | `ios-1-scroll-prefill.spec.ts`, WebKit iPhone SE + iPhone 15, fake Capacitor bridge | `a4f31f3f` | per project 0 passed, 9 failed, 1 skipped (two identical runs). Each failure is sorted into a finding (F1-F5), an artifact (A1, A2) or a spec gap (G1-G6) |
| **R9 UI sweep** (round 5) | #94 | `flows.mjs` re-run | `eebd1e7` | **Blocked**: runner Supabase variables empty; 0 users, nothing run |
| R9b UI sweep re-run | — | `flows.mjs` with selector and wait fixes | `c199ca82` | In progress at writing; no report |

### B.3 Coordination decisions

- **Target (owner, PLAN C1).** Every browser run targeted dev.buddget.app. There was no `next dev` and no per-branch preview. `round4/guard.ts` refuses any other `QA_BASE`.
- **Parallel runners (owner).**
  - Allowed, with per-runner user caps.
  - Round 5 ran 3 browser runners in parallel (R7a, R7b, R8). R7a's brief said "more than 2 users at once"; that rule was applied per runner, and the owner is to confirm this reading (section G).
- **QA branch push (owner, PLAN C2).** Approved. Runners pushed only their `qa-report/*` branches.
- **Cleanup (PLAN C4).** Only `cleanup.ts --mine` and `--check-mine` were used, never `--all`.
- **Workers and AI.** `QA_WORKERS=1` on every browser job. Round 5 made 0 real AI calls.
- **Spec changes in round 5.** These were waits and harness changes, plus the owner-approved expected-value revisions in R7a (Arabic LTR, a fake push start-up state, and the ONB-07 pin) and R8 (`serviceWorkers: 'block'` in the iOS config). No product code was changed by a runner.
- **Overnight fixes (council, `COUNCIL-overnight-fixes.md`).** Option B was chosen:
  - each fix sits on an unmerged PR branch, with a test that fails before the fix and passes after;
  - one integration branch carries one unit run;
  - nothing goes to `dev` or `main`, because dev.buddget.app shares the live Supabase project with the testers;
  - no native build.

---

## C. Coverage

Only executed evidence counts. A test whose own assertion was not reached does not count. Pinned known-bug tests and `it.fails` cases count as coverage of the behaviour they assert: they prove the defect is present. "Simulated" means a browser with a fake Capacitor bridge, not a device.

### C.0 Tests executed per run

| Run | Kind | Tests | Passed | Failed | Skipped | Notes |
|---|---|---|---|---|---|---|
| R1 | unit (2 zones) | 573 ×2 | 573 ×2 | 0 | 0 | baseline |
| R3 | unit | 368 engine + 19 enumerate | all but 1 | 1 | 0 | 19 `it.fails` green; 1 reachability failure (STU-10) |
| R2 | browser | 59 | 26 (+4 expected-fail) | 29 | 0 | 28 harness |
| R2b | browser | 60 | 52 (+4 expected-fail) | 4 | 0 | |
| R4 | browser | 47 | 41 | 6 | 0 | 2 real AI calls |
| R5 | UI sweep | 731 records | — | — | — | 9 headline findings |
| R6 | unit | 495 | 494 | 1 | 0 | fuzz invariant (F-R6-1, F-R6-2) |
| R7a | browser | 76 | 68 | 8 | 0 | plus reruns: onb-7 2/2, onb-8 12/12 (and a first rerun at 9/12), ios-1 0/9/1, unit pin 3/3 |
| R7b | browser | 86 | 85 (final) | 1 | 0 | full pass 77/9; 3 single reruns; R7b-2 re-ran 7 |
| R8 | browser (WebKit) | 10 ×2 projects | 0 | 9 ×2 | 1 ×2 | failures sorted into findings, artifacts and spec gaps |
| R9 | UI sweep | 0 | — | — | — | blocked |
| Lead, integration branch | unit (2 zones) | 602 ×2 | 602 ×2 | 0 | 0 | 573 baseline + 29 regression tests (section J) |

### C.1 Onboarding steps

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Steps, all platforms | 6 | 6 | 100% (simulated) | About, Goals, Accounts, Income, Budget hand-off (R2b, R7a). Automate only in native simulation (R7a onb-8, 12/12 after the revisions) |
| Steps, web | 5 | 5 | 100% | R2b, R7a |
| Platforms, real | 1 | 3 | 33% | web only; iOS and Android simulated, not run on a device |
| Hand-off "Build my budget" assertions (H1) | 3 | 3 | 100% | R7a onb-5 H1 passed (`doneAt`, `onboarding_completed{budget:true}`, `/budget-setup`); it had failed in R2b on a harness regex |

### C.2 Onboarding equivalence classes

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Goal subsets (empty, 5 singles, 10 pairs) | 16 | 16 | 100% | R2b G1, G2; R7a; R6 exhaustive (both orders) |
| Third pick replaces the oldest | 1 | 1 | 100% | R2b G3; R6 exhaustive: all 60 ordered three-picks |
| Country | 4 | 4 | 100% | R2b B6, B7 |
| Other + currency | 6 | 6 | 100% | R2b B7; B8 pins ONB-02 (R7a still holds) |
| Language | 2 | 2 | 100% | R2b B9 (setting); R7a onb-7 A1, A2: the whole journey in Arabic under LTR (copy, Arabic name, ٣٠٠٠ / ٥٠٠٠ saved as numbers, reveal maths, Studio opener, Back keeps values) |
| Account kind | 3 | 3 | 100% | R2b C3, C4, C7 |
| Identifier mode (none / last 4 / label) | 1 | 3 | 33% | last 4 and label not specified |
| Accounts Continue path (reveal / later) | 2 | 2 | 100% | R2b C1, C3 |
| Mixed-currency headline | 1 | 1 | 100% | R7a onb-3 C8 passed (system Cash row excluded) |
| Payday quick chips | 4 | 4 | 100% | R2b I3 |
| Payday custom classes (29-31, ≥32, 0/00, cleared, today, tomorrow, month end) | 7 | 7 | 100% | R2b and R7a I3-I8 |
| Payday calendar, pure | 31 days × 731 dates × 2 zones | — | 100% | R6 exhaustive: nextPayday, days to payday and allowance against a calendar oracle; payday today; month-end clamping; Cairo and New York DST days |
| Eligibility, pure | every combination | — | 100% | R6 exhaustive: flag × first sync × record × account age × held data against an oracle |
| Stability | 2 | 2 | 100% | R2b I9 |
| No-income skip | 1 | 1 | 100% | R2b I10; R7b stu-7 E1 carries it into the Studio (ENG-21) |
| Exit (build / later) | 2 | 2 | 100% | R2b M rows, H2; R7a H1 |
| SMS / push states | 8 scenarios | — | simulated | R7a onb-8 N2-N9: SMS granted, denied and not now; push allow, not now, OS denied and plugin reject; iOS armed but not confirmed. All passed after the revisions. Mapping to the plan's 6 states not checked. Real OS: 0 |
| Pairwise matrix rows | 10 | 48 | 21% | M1-M9, M11 (R2b). Web rows: 10 of 17 (59%). Rows 18-48 are native |

### C.3 Onboarding edge cases

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Name (blank, spaces, user/local typed, stored default, 40, 41, Arabic, emoji, trim) | 9 | 9 | 100% | R2b B2-B5; R6 exhaustive name rules |
| Account amounts (zero, decimal, 12 digits, negative, Cash id-stable, double tap) | 6 | 6 | 100% | R2b C5, C6; C9 and R7a C9a/C9b (ONB-06) |
| Income amounts (0, blank, exponent, .5, Arabic digits, decimal, 12, 13 truncated, minus) | 9 | 9 | 100% | R2b I1, I2 |
| Navigation and resume (Back chain, reload, Skip on steps 1-4/last, native record on web, flag off, `/start` after done, Back keeps amount, edge-swipe Back) | 11 | 11 | 100% | R2b; R7a R6 rewritten as the iOS edge swipe (passed), R8 Skip on steps 2 and 3 with resume (passed), E2 (ONB-08) |
| Double submit | 2 | 2 | 100% | C9 (defect), I12 (passed, one source) |
| Not specified or not runnable: hardware back, back while a reveal is open, cross-device `skippedAt`, begin-before-first-pull race, pre-rollout and held-data eligibility in a browser, two users in one tab, reveal "-0", "5." and "1,500"/"1,5" parsing, identifier modes, C9b server row count | 0 | 11 | 0% | not covered |
| **Total** | **37** | **48** | **77%** | |

### C.4 Studio and builder

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Questions, unit walk | 107 | 107 | 100% | R6 enumerate QA_N=200 (7,200 walks; default 720). Round 5 added returning-user profiles, which reach `retirement`. First-time profiles still never do (STU-10 narrowed) |
| Questions, browser (targeted by name) | ~45 | 107 | ~42% (approx.) | README-stu design. R7b reached the ids that R4 lost (R8 lowMonth/taxSetAside/taxPct, R9 supportsOthers/supportAmount, B11). No per-id count is reported |
| Answer fuzz (QA_FUZZ) | 1,200 / 6,000 walks | 1,152 cells | every cell × intent | R6. Rules: obligations, over-income, buffer, duplicate lines or links, 30% refine band, non-finite, negative, determinism, termination, build-without-income, answered-amount-missing. Only the last fired (14 at N=300, 61 at N=1500) |
| Chip and multi options | 155 | 155 | 100% | R6 enumerate `unseenOptions` = [] at QA_N=200 (the default run missed `annualKinds=travel`); R3 had 152 of 155 |
| "Not sure" skips, unit | 14 | 14 | 100% | R3 `skippableNeverSkipped` = [] |
| "Not sure" skips, browser | 10 | 14 | 71% | R7b stu-7 N1, N2. Never met: mortgageYears, healthCost, bigSoonAmount, annualTotal (D.3) |
| Follow-up triggers | 77 | 77 | 100% | R6 (retirementAmount now reached via returning profiles). The stake-floor cut is STU-01, fixed on #100 |
| Conditional checks, unit | 11 | 11 | 100% | R3 |
| Conditional checks, browser | 4 | 11 | 36% | housingChange, deficitPlan, cutFirst (R4), goalVsSafety (R7b-2 stu-6 S6) |
| Intents | 4 | 4 | 100% | unit (R3, R6) and browser (R4, R7b stu-1 6/6, stu-7 confirm cards per intent) |
| Builder entry points, non-legacy | 10 | 10 | 100% | R4 and R7b stu-5 9/9 |
| Builder entry points, legacy templates | 0 | 3 | 0% | behind `NEXT_PUBLIC_LEGACY_BUDGET_BUILDER`; R7b E3 confirms they are absent |
| Opener outcome classes | 11 | 11 | 100% | R7b stu-2 9/9 (O6 now passes); O10 real AI only in R4 |
| Build outcome classes | 8 | 8 | 100% | R4; R7b |
| Leave mid-build exits (3 points × 3 exits) | 9 | 9 | 100% | R7b stu-7 L-* matrix (STU-11 on 4 of 9) |
| Review actions (R1-R10) | 10 | 10 | 100% | R7b stu-4 9/9 after the R4 wait fix; R10 real AI only in R4 |
| AI contracts (situation parse, build reply) | 53 tests | — | — | R6 `aiContracts.qa.test.ts` (STU-12 pinned) |
| Chat plan | 21 tests | — | — | R6 `chatPlan.qa.test.ts` |

### C.5 UI sweep and iOS emulation

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Viewports (320, 375, 390, 430, 1440) | 5 | 5 | 100% | R5 (round 4). R9 (round 5) blocked |
| Themes | 2 | 2 | 100% | R5 |
| Locales, studio and review | 2 | 2 | 100% | R5 |
| Locales, onboarding S01-S06 in Arabic, visual sweep | 0 | 6 | 0% | R5 measured English copy; R9 would have re-measured it. The functional Arabic journey passed in R7a onb-7 |
| Variants (viewport × theme × locale) | 20 | 20 | 100% | R5: 731 records, 671 measured |
| States S01-S18 | 14 | 18 | 78% | R5. Skipped: S05 (native), S10, S16, S18 |
| Slider at mobile widths | 0 | 4 | 0% | classified only at 1440 (R8 I-P4 also skipped) |
| axe runs | 671 | 671 | 100% | R5 |
| iPhone WebKit (SE 375×667, 15 393×852) | 2 | 2 | 100% | R8, simulated bridge; F1-F5 confirmed in emulation; IOS-03, S2 and P4 not exercised (G4-G6) |

### C.6 Personas

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Engine unit personas (10 per country + 2 Other) | 32 | 32 | 100% | R3, R6: all `ok: true` |
| Browser personas, distinct (README-stu list) | 15 | 16 | 94% | R4: 17 builds; EG4 has no build record in R4 (built in R7b stu-4 R8) |
| Browser persona builds, round 5 | 35 lines | — | — | `R7b-personas.jsonl` (smoke, full and rerun builds) |
| Browser personas vs PLAN target (30-50) | 15 | 30 | 50% | the distinct-persona target is not reached |
| Personas compared with market evidence | 12 | 30 | 40% | market-comparison.md; not repeated for round 5 |

---

## D. Defect register

Severity:
- **P0:** a core journey is blocked.
- **P1:** wrong money, a lost obligation or lost persistence.
- **P2:** functional, navigation or a11y.
- **P3:** polish.

Where this report changes a source's rating, or a source gave no rating, the row says "rated here".

**How to read the labels**
- **Automated verification:** an executed test asserted the behaviour. For pinned known-bug tests and green `it.fails` cases, this proves the **defect is present**, not fixed.
- **Manual verification required:** used for code-only items, and for runtime items that still need a human check (device, visual).
- **Native verification required:** needs a device. "Simulated" = browser plus fake Capacitor bridge.

**Fix status**
- **Fixed in PR #n (unit-verified):** a draft PR, not merged and not deployed. A test fails before the fix and passes after, and the 602 unit tests pass in two zones. No browser or device confirmation yet.
- **Open – needs owner decision:** a product call ("PC" in the title), or a council item.
- **Open – mockup first:** a UI, layout or copy change, under the project's mockup rule.
- **Open:** a code fix with one right answer, not yet made.

Platform: **Web** = browser on dev.buddget.app; **All** = shared logic.

| ID | Title | Sev | Platform | Persona | Evidence | Source files | Confidence | Verification label | Status | Fix status |
|---|---|---|---|---|---|---|---|---|---|---|
| ENG-21 | No-income user cannot complete the budget journey: the Studio income card needs ≥1; a spend-basis plan with income 0 can never be activated | P0 | All | no regular income | R7b stu-7 E1 natural path: onboarding "no regular income" → Studio income card, Continue disabled at blank and 0, 0 plans built. R4 and R7b stu-4 R5 pinned: income 0, total 19,690, never activatable (EG8) | StudioPage.tsx:223-230; blocks.ts:93-96; reviewState.ts:57; income card min 1 | High | Automated verification | Confirmed at runtime (both paths) | Open – needs owner decision. #100 closes the STU-02 route to the unactivatable plan |
| ENG-01 | AI refinement can move any unlinked fixed obligation ±25%; repair puts the difference in Buffer | P1 | All | renters, anyone with bills | R4 and R7b stu-4 R7 pinned (Rent lowered and kept); R4 EG2 Rent 5,625 = 75% of 7,500; R3 ENG-01 | budgetAi.ts:132; validate.ts:111-116 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| IOS-01 | iOS app: the NumberPad covers Continue, locks scroll, makes the page inert and has no Done key; a tap on the CTA only closes the pad | P1 | iOS app (native path) | every money question on iPhone | R8 F1 (Studio income: Continue off screen at y=969, page inert, `body{overflow:hidden}`, `doneKey: 0`), F2 (AddAccountSheet: the scrim sits under "Add account"); owner report; lead-verification | NumberPad.tsx:83-84, 116, 124, 184-192; inertBackground.ts:4-22; numpadInset.ts (ModalShell only) | High (code + emulation) | Native verification required | Confirmed at runtime (WebKit emulation, simulated bridge) | Open – mockup first |
| IOS-02 | A prefilled amount cannot be changed: clearing snaps back to the saved value; on the pad, digits append (8000 → "80006500") | P1 | All (worst in the iOS app) | anyone correcting an amount (reopen, Known sheet, records prefill) | R8 F3 (pad: 800 → 80 → 8 → 8000; typing 6500 → 80006500), F4 (web: `fill('')` keeps the value, typing appends) | ScreenStep.tsx:49, 101; flow.ts:102-104; NumberPad.tsx:44-61 | High | Native verification required | Confirmed at runtime (emulation) | Fixed in PR #101 (unit-verified), **partial**: the snap-back only. The pad append (and the 2-decimal no-op) stays Open – mockup first |
| F-R6-1 | A debt answered with balance 0 and a payment above 0 is dropped from the plan (loan, family, student, card) | P1 (PR #99) | All | debtors who don't know or have no balance | R6 fuzz: 14 violations (N=300), 61 (N=1500); seeds 20461403, 20461413 | toFacts.ts `answeredDebts` | High | Automated verification | Confirmed by unit test | Fixed in PR #99 (unit-verified) |
| STU-03 | Reopening housing rent → own (mortgage) never asks the mortgage payment, so there is no housing line; the same for children after solo → family and debt kinds after no → yes | P1 | All | renter who corrects to owner | R4 and R7b stu-3 B2 pinned (no Mortgage line); R3 STU-03 | flow.ts:36, 198; toFacts.ts:69 | High | Automated verification | Confirmed at runtime | Fixed in PR #100 (unit-verified) |
| STU-02 | An opener reading that answers a later module moves the cursor past income, household and rent; the flow builds with no income | P1 | All | anyone whose description skips income | R7b stu-3 B11 verified: income 0, plan total 18,590 against a persona income of 10,000; R3 STU-02 | flow.ts:35-36, 80, 173; StudioPage.tsx:192-194 | High | Automated verification | Confirmed at runtime | Fixed in PR #100 (unit-verified) |
| STU-08 | Financed car plus a loan outside the debt intent: `carOverlap` is never asked, so the car payment and the loan minimum are both planned | P1 | All | car owner with a car loan (save/goal/mixed) | R7b stu-3 B12 (14 lines; car and loan both planned); R4 B12; R3 STU-08 | flow.ts:7-10; nodes.ts:60; derive.ts:50, 54; toFacts.ts:171, 181 | High | Automated verification | Confirmed at runtime | Fixed in PR #100 (unit-verified). Side effects: STU-13; `carOverlap` not shown on reopen in the debt intent |
| STU-01 | Stake floor cuts follow-ups the comments say are never cut; lost answers drop or estimate obligations | P1 | All | long runs: kids, mortgage, several debts | R3 STU-01 and `cutAtEnd` (studentMin 147, familyMonthly 152, arrears 11, behind 3 at QA_N=200); R6 pin held. R7b I4 persona: no cut | types.ts:58; flow.ts:21, 41-45; toFacts.ts:169 | Medium (money effect code-read) | Automated verification | Confirmed by unit test | Fixed in PR #100 (unit-verified) |
| STU-07 | Remembered answers survive a parent change: an old partner share still halves a now-solo person's rent | P1 | All | returning user whose household changed | R7b stu-6 S7 holds; R3 STU-07 | derive.ts:31; flow.ts:216-224; studioPreview.ts:14; learnHooks.ts:43 | High | Automated verification | Confirmed at runtime | Fixed in PR #100 (unit-verified) |
| ENG-02 | `repairDraft` trims the Tax reserve first; a freelancer over income gets a balanced plan with tax silently cut | P1 | All | freelancer / business | R7b stu-4 R8 reproduced: EG4 engine reserve 900 → 0 in the draft (income 11,000, 3 lines, 8,500); R3 2,000 → 807 | engine.ts:341-342; validate.ts:34, 119-128 | High | Automated verification | Confirmed at runtime | Fixed in PR #99 (unit-verified) |
| ENG-03 | Family support counted twice: everyday Family benchmark plus a "Family support" bill | P1 | All | supports family | R7b stu-4 R9 reproduced (EG9, income 15,000, 9 lines); R3 supports personas | benchmarks.ts:182; toFacts.ts:82, 102 | High | Automated verification | Confirmed at runtime | Fixed in PR #99 (unit-verified). Not fixed: the double count when spending history also has remittances (factsFromStore.ts:39, D.3) |
| ONB-01 | Onboarding goals (save, debt) are ignored: the studio always starts as "mixed" | P2 | All | anyone who picks a goal | R2b and R7a onb-5 H3 known-bug, passed | useOnboarding.ts:53; useBudgetTakeover.ts:34-39; StudioPage.tsx:78 | High | Automated verification | Confirmed at runtime | Open |
| ONB-02 | "Other" never sets or clears `profile.country`: a stale country stays, or the country is null (generic ratios even for EGP) | P2 | All | Other + any currency | R2b and R7a onb-1 B8; R7b P-USD, P-EGP | StepAbout.tsx:39; benchmarks.ts:133-137 | High | Automated verification | Confirmed at runtime | Open |
| ONB-03 | Custom payday: 32 shows 32 but saves 31; clearing the field keeps the old day invisibly (= UI-07) | P2 | All | custom payday | R2b and R7a onb-4 I5, I6 | StepIncome.tsx:139-140 | High | Automated verification | Confirmed at runtime | Open |
| ONB-06 | A double tap on the sheet's Add account taps through to "I'll add balances later": the reveal is skipped. The cause is layout, not speed: the sheet unmounts on save | P2 (product voice: fix before launch) | All (touch) | any | R2, R2b C9; R7a onb-3 C9a (dblclick) and **C9b (two touch taps 150 ms apart)** | StepAccounts.tsx:73, 108; AddAccountSheet.tsx:270 | High (synthetic CDP touch) | Manual verification required (phone; server row count) | Confirmed at runtime (human speed) | Open |
| ONB-07 | SMS toggle shows "Done" and flips the native gate although `saveSmsToken` refused to store the ingest token (`issueIngestToken` ignores the refusal); iOS path the same | P2 (rated here) | Native | SMS users | R7a onb-8 N2 (`saveToken` absent, `setEnabled` present, "Done"); unit pin `smsTracker.onb07.qa.test.ts` 3/3 | smsTracker.ts:286-288, 312-318; useSmsTracking.ts:258-259 | High (code + simulation); field trigger needs a missing or invalid API base | Native verification required | Confirmed at runtime (simulated) | Open |
| ONB-08 | `/start` can stay blank indefinitely: `ready` waits for the flag and the first sync with no timeout and no fallback to `/flow`. Related to PERF-D2 and D5, not counted with them | P2 (rated here; product voice low-medium) | All | new users on slow or stalled sync | R7a onb-6 E2 (1 of 3: blank `<main>` on `/start` for 30 s; 2 of 2 passed on rerun; trigger undetermined, a harness route timeout is possible) | useOnboardingState.ts:21, 26; useFeatureFlag.ts; OnboardingRoute.tsx:16-18 | Medium | Automated verification | Confirmed at runtime (intermittent) | Open |
| F-R6-2 | A worst month under 0.5 rounds the income basis to 0 and switches the plan to spend basis with income 0 | P2 (PR #99) | All | variable income with a tiny worst month | R6 fuzz seed 20461694; probe: 0.49 → spend, 0.50 → income | engine.ts:88-90, 305 | High | Automated verification | Confirmed by unit test | Fixed in PR #99 (unit-verified) |
| STU-04 | Company housing: "we add them as a bill" for utilities, but the engine never adds a utilities line | P2 | All | company housing | R4 and R7b stu-3 B4 pinned; R3 STU-04 | nodes.ts:38; engine.ts:95, 112; toFacts.ts:91-96 | High | Automated verification | Confirmed at runtime | Open |
| STU-09 | Back after a reopen silently undoes the reopen edit; after a resume there is no Back and no Build now until one card is answered | P2 | All | any | R4 and R7b stu-3 B3, B9 pinned | StudioPage.tsx:84, 187, 272, 448; ScreenStep.tsx:45 | High | Automated verification | Confirmed at runtime | Open |
| STU-11 | Leaving mid-build by browser back or full navigation still writes a "New budget · Draft" plan; `/budget-setup` then opens the Budget page. The in-app Flow tab does not | P2 | Web | any | R4 and R7b stu-3 B10; R7b stu-7 L-* matrix: 4 of 9 exits (started/hang × back/full navigation) | StudioPage.tsx:205-243 | High | Automated verification | Confirmed at runtime | Fixed in PR #101 (unit-verified); dev e2e confirmation needed (B10, L-*) |
| STU-OPENER | (PC) Mandatory opener: no skip until 12+ characters and one AI call | P2 | All | people who won't describe themselves | R4 and R7b stu-2 O1 | OpenerStep.tsx:16, 112-119 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| STU-05 | Declining the found bills keeps them in the plan; nothing re-asks | P2 | All | user with tracked bills | R7b stu-6 S5 ("QA gym bill" 450 still a line after "Not right"); R3 STU-05 | flow.ts:91; studioPreview.ts:22-28; engine.ts:127 | High | Automated verification | Confirmed at runtime | Open |
| STU-06 | Declining the tracked debts keeps the high-APR flag: investing is never offered, goalVsSafety fires | P2 | All | user with tracked debts | R7b-2 stu-6 S6; R3 STU-06 | flow.ts:85-89; derive.ts:71 | High | Automated verification | Confirmed at runtime | Open |
| STU-10 | The retirement question (and retirementAmount) is never asked of first-time users; returning users with remembered answers can be asked | P2 | All | first-time users | R3 0 of 5,600 walks; R6 107/107 only through returning-user profiles; lead-verification scope correction | nodes.ts:104-105; flow.ts:53-60; situationAi.ts:19; engine.ts:344, 413 | High | Automated verification | Confirmed by unit test | Open – needs owner decision |
| ENG-23 | Fixed costs ≥ income: every everyday line goes to 0 and is dropped, so the shown deficit understates the real one | P2 | All | rent stress, low income | lead-verification; R4 EG2-mixed, EG6; R4 and R7b stu-4 R4 (activation blocked) | engine.ts:240, 248-249 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| ENG-06 | (PC) Spend basis treats the 10% cushion as slack: safety net, retirement, payoff and investing are planned with no income | P2 | All | no income | R3 ENG-06; R4 EG8 | engine.ts:314, 366-413 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| ENG-04 | The model's risks replace the engine's; "exceeds your income" and debt warnings can vanish | P2 | All | any AI build | R3 ENG-04; R6 pin held | budgetAi.ts:144 | High | Automated verification | Confirmed by unit test | Open |
| ENG-05 | (PC) No income + Other or unknown country: zero everyday and utilities lines | P2 | All | Other, no income | R3 ENG-05 | benchmarks.ts:160, 166-169; engine.ts:249 | High | Automated verification | Confirmed by unit test | Open – needs owner decision |
| ENG-07 | (PC) Automatic zakat is 2.5% of all liquid savings with no nisab check | P2 | All | zakat payers | R3 ENG-07 | toFacts.ts:129 | High | Automated verification | Confirmed by unit test | Open – needs owner decision |
| ENG-09 | (PC) Stated health costs are added on top of the everyday Health benchmark | P2 | All | health costs | R3 ENG-09 | toFacts.ts:108; engine.ts:152; benchmarks.ts:179 | High | Automated verification | Confirmed by unit test | Open – needs owner decision |
| ENG-11 | Company or family housing: opener utilities become a commitment even with a tracked Utilities bill | P2 | All | family/company housing | R3 ENG-11 | toFacts.ts:91-96; engine.ts:111, 141-144 | High | Automated verification | Confirmed by unit test | Open |
| UI-05 | Browser Back from the review or studio leaves `/budget-setup` for `/flow`; review marks are lost | P2 | Web (native back unverified) | any | R5 F1 × 40 records, all 20 variants | StudioPage.tsx; PlanFlow.tsx:64-65; useBudgetTakeover.ts:58-70 | High | Automated verification | Confirmed at runtime | Open |
| UI-02 | Unanswered yes/no follow-up radiogroup has no `tabindex=0` radio, so Tab cannot reach it | P2 | Web | keyboard / switch users | R5 F3 | QuestionControl.tsx:77; SegmentedControl.tsx | High | Automated verification | Confirmed at runtime | Open |
| R5-F9 | axe color-contrast (serious) on the Flow setup card eyebrow and chip, and a `.text-primary` link on the segment page, light theme | P2 | Web | low vision | R5 F9 | FlowSetupState.tsx; SegmentPage.tsx | High | Automated verification | Confirmed at runtime | Open – mockup first |
| UI-21 | iPhone SE: the Studio opener and income Continue stays under the tab bar's Quick add (+) even at the end of the page. Same root cause family as R5-F6 (tab bar shown on `/budget-setup`), different element | P2 (rated here) | iOS / small phones | iPhone SE-class | R8 F5 (SE: Quick add 595-649 overlaps Continue 575-623 at `scrollY == maxY`); iPhone 15: income screen after the pad (I-N3) | BottomNav.tsx:44; ScreenStep.tsx:127; OpenerStep.tsx:112 | Medium (emulation) | Native verification required | Confirmed at runtime (emulation) | Open – mockup first |
| ENG-12 | Validation results (`ok`, `issues`) are never read: switcher and store activation have no over-income check | P2 | All | income changed after plan | engine.md §3 | validate.ts:143; BudgetPlanPage.tsx:273, 328; useFinanceStore.ts:1568 | Medium | Manual verification required | Code-only hypothesis | Open |
| ENG-13 | Repair's 70% everyday floor stacks on the engine floor: groceries, health and transport can drop to 49% | P2 | All | over income | engine.md | validate.ts:35; engine.ts:248 | High (code) | Manual verification required | Code-only hypothesis | Open |
| ENG-14 | Tracked non-card debt with no instalment gets minimum 0, with no "estimated" note | P2 | All | tracked loans | engine.md | liveLinks.ts:145-150; factsFromStore.ts:195-197 | High (code) | Manual verification required | Code-only hypothesis | Open |
| ENG-15 | (PC) A single parent is counted as 2 adults | P2 | All | single parent | engine.md | benchmarks.ts:151; nodes.ts:47 | High (code) | Manual verification required | Code-only hypothesis | Open – needs owner decision |
| ENG-22 | (PC) Variable income planned on the slow month but measured against projected income: the plan reads as not balanced | P2 | All | variable income | engine.md; market-comparison P6 | engine.ts:86-91; blocks.ts:95-96; planView.ts:201-244 | Medium | Manual verification required | Code-only hypothesis | Open – needs owner decision |
| UI-03 | Stepper has no `role=spinbutton`, `aria-valuenow` or live region | P2 | All | screen-reader users | ui.md (static) | QuestionControl.tsx:85-98 | High (code) | Manual verification required (VoiceOver/TalkBack) | Code-only hypothesis | Open |
| PERF-D1 | Onboarding funnel loses all history older than today (daily rollup purges `app_analytics_events`). Re-rated P2 from perf.md's P1 | P2 | Server | admin / product | perf.md D1 | track.ts:6; 0141_retention.sql:45; 0161_admin_onboarding_funnel_safe.sql:4-8 | Medium | Blocked (live analytics query not run) | Code-only hypothesis | Open |
| PERF-D2 | `useFeatureFlag` caches a failed load for the session: a new account silently skips onboarding | P2 | All | new users on flaky networks | perf.md D2 | useFeatureFlag.ts:9-17; eligibility.ts:34; OnboardingRoute.tsx:16 | High (code) | Manual verification required | Code-only hypothesis | Open |
| PERF-D3 | Client abort or timeout does not stop the server AI call; Retry or re-entry makes a second paid call | P2 | Server | any build | perf.md D3 | StudioPage.tsx:45, 200-219; route.ts:57-62, 115 | High (code) | Manual verification required | Code-only hypothesis | Open |
| ONB-04 | SMS "Not now" leaves the Automate step, so the push card is never answered and the 30-day suppression is not stored (= UI-15) | P3 | Native | native users | R7a onb-8 N4-ios, N4-android (record assertions passed on both platforms; 12/12 after the revisions) | StepAutomate.tsx:60, 101 | High | Native verification required | Confirmed at runtime (simulated) | Open |
| ONB-05 | `onboarding_step_skip` is never emitted; skips report `step_complete` | P3 | All | funnel analytics | R2b and R7a onb-3 C2 | events.ts:6, 24 | High | Automated verification | Confirmed at runtime | Open |
| STU-OFFLINE | Offline hides the opener without marking it done; back online, its reading overwrites earlier answers | P3 | Web | offline start | R4 and R7b stu-2 O9 | StudioPage.tsx:332; flow.ts:168; conflicts.ts:43 | High | Automated verification | Confirmed at runtime | Open |
| STU-CHAT | (PC) Chat budget path is always "mixed": saveTarget, saveObstacle and debtExtra are unreachable | P3 | All | chat users | R4 E8; R7b E9 unchanged; R6 chatPlan 21/21 | chatPlan.ts:34-37 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| STU-14 | Review double tap: the second tap of a double tap on the last card's Continue or "Good enough, build now" lands on "Check N flagged" or a segment. **R7b-2 reviewers withdrew it as a defect:** it reproduces only with the instant stub, and real builds sit on the Building screen. Registered at the lead's request; no data changes | P3 (rated here) | Web | fast tappers | R7b stu-7 T1, T2 first pass (instant stub); not reproduced with a 2 s build (R7b-2) | PlanFlow.tsx:249 (CTA position) | Low | Manual verification required | Confirmed at runtime (stub only) | Open |
| STU-12 | Opener description stepper clamp: a stated "dependents: 0" with household family becomes 1 (an extra dependant benchmark) | P3 (rated here) | All | family with no dependants described in the opener | R6 aiContracts "steppers round and clamp" (pinned, passed) | situationAi.ts:104-107 | High | Automated verification | Confirmed by unit test | Open |
| STU-13 | (PC) After the STU-08 fix, `carOverlap` = "paid off" is offered for a leased or financed car and drops the stated car payment | P3 | All | leased/financed car owners | Lead's post-fix fuzz on the integration branch: 2 of the 6 remaining `answered-amount-missing` cases (`carOverlap='paid_off'`); PR #100 body | nodes.ts (`carOverlap`); derive.ts | Medium | Automated verification | Confirmed by unit test | Open – needs owner decision |
| R5-F2 | Opener example chip 363 px wide: horizontal page scroll at 320/375 en; chips cut at 390 | P3 | Web | en, small phones | R5 F2 | OptionChip.tsx:9; OpenerStep.tsx:99-104 | High | Automated verification | Confirmed at runtime | Open – mockup first |
| R5-F4 | AddLineSheet icon chips labelled with lucide slugs, in English in the Arabic UI (UI-14) | P3 | Web | screen-reader users | R5 F4 | AddLineSheet.tsx:152 | High | Automated verification | Confirmed at runtime | Open |
| R5-F5 | Review's fixed "Check N flagged" bar covers the last segment rows at 320/375; the Buddgy button overlaps the CTA (UI-20) | P3 | Web | small phones | R5 F5; R8 F7 not confirmed (selector) | PlanFlow.tsx:249; AIChatBubble.tsx:208 | Medium | Manual verification required | Confirmed at runtime | Open – mockup first |
| R5-F6 | Opener problem actions under the tab bar at 320-390 when scrolled to the end (see UI-21) | P3 | Web | small phones | R5 F6 (metric only) | OpenerStep.tsx | Low | Manual verification required | Confirmed at runtime (metric only) | Open – mockup first |
| R5-F7 | Untranslated "Buddgy is offline" (also clipped) in `ar`; "Shopping" line name in Arabic segment page | P3 | Web | Arabic users | R5 F7 | studio offline copy; engine line names | Medium | Automated verification | Confirmed at runtime | Open – mockup first |
| R5-F8 | Hit areas under the 44 px rule: chips 40-43 px, segmented 36 px, header icons 36×36, sheet Close 32×32, cash "Balance today" 25 px wide | P3 | Web | touch users | R5 F8 | OptionChip.tsx; SegmentedControl.tsx; sheet headers | High | Automated verification | Confirmed at runtime | Open – mockup first |
| ENG-08 | Third reason always says "smallest balance first", even with avalanche | P3 | All | debt | R3 ENG-08 | engine.ts:651-653 | High | Automated verification | Confirmed by unit test | Open – mockup first (copy) |
| ENG-10 | Self-employed "no tax reserve" risk fires after "already" or "not needed" | P3 | All | freelancer | R3 ENG-10 | toFacts.ts:56; engine.ts:612 | High | Automated verification | Confirmed by unit test | Open |
| IOS-03 | Stepper defaults (payday 25, dependents 1, goal months) can only be changed by ± taps; no text entry | P3 | All | phone users | lead-verification; R8 I-P3 did not reach a stepper (G4) | QuestionControl.tsx:85-98; flow.ts:106-120 | Medium | Manual verification required | Code-only hypothesis | Open – mockup first |
| IOS-04 | `/start` applies the top safe-area inset twice; the onboarding footer starts below the fold on notched iPhones | P3 | iOS app | notched iPhones | ios-scroll-prefill S4; R8 A2 (cannot show with `env()` = 0) | JourneyFrame.tsx:28; AppShell.tsx:348; ownsHeader.ts:6 | Medium | Native verification required | Code-only hypothesis | Open |
| ENG-16 | Goals-cap risk text states the total before the later halving and trims | P3 | All | goals | engine.md | engine.ts:334, 348-357 | High (code) | Manual verification required | Code-only hypothesis | Open – mockup first (copy) |
| ENG-17 | 36% debt-share copy says "extra saving waits"; code does not hold saving back | P3 | All | debt | engine.md; R7b P-debt40 shows the warning | engine.ts:604 | High (code) | Manual verification required | Code-only hypothesis | Open – mockup first (copy) |
| ENG-18 | `learned.safety` is recorded but never applied | P3 | All | returning | engine.md | learnHooks.ts:22 | High (code) | Manual verification required | Code-only hypothesis | Open |
| ENG-19 | (PC) Saving target counts Yearly costs as saving | P3 | All | annual costs | engine.md; market-comparison §1.3 | engine.ts:529 | High (code) | Manual verification required | Code-only hypothesis | Open – needs owner decision |
| ENG-20 | "Other" rationale copy reads "Typical General guidance …" | P3 | All | Other | engine.md | engine.ts:122, 261 | High (code) | Manual verification required | Code-only hypothesis | Open – mockup first (copy) |
| UI-04 | Range input lacks `aria-valuetext` | P3 | All | screen-reader users | ui.md | QuestionControl.tsx:107 | High (code) | Manual verification required | Code-only hypothesis | Open |
| UI-08 | Missing or just-deleted plan renders a blank PlanFlow | P3 | All | any | ui.md (S18 not run) | PlanFlow.tsx:71 | High (code) | Manual verification required | Code-only hypothesis | Open |
| UI-09 | Building screen has no close for up to 30 s; no `role=status` | P3 | All | any | ui.md | StudioPage.tsx:466-491 | Medium | Manual verification required | Code-only hypothesis | Open |
| UI-16 | Onboarding steps are not forms: Enter does not advance; Continue below the fold with the keyboard open | P3 | Native/Web | mobile | ui.md; ios-scroll-prefill S5; R8 G1 (not run) | StepAbout.tsx:62; JourneyFrame.tsx:50 | Medium | Native verification required | Code-only hypothesis | Open |
| UI-18 | `text-white` on `--color-cat-3/4` in Automate (non-token foreground) | P3 | Native | dark theme | ui.md | StepAutomate.tsx:86, 108 | Medium | Native verification required | Code-only hypothesis | Open – mockup first |
| UI-19 | Hardware back on a reveal goes to the previous step; on-screen Back only closes the reveal | P3 | Android | any | ui.md; onboarding.md §1 | OnboardingJourney.tsx:53-61 | High (code) | Native verification required | Code-only hypothesis | Open |
| PERF-D4 | `budget_feedback` write-only and unbounded, plus `auth.getUser()` per insert | P3 | Server | — | perf.md D4; lead-verification | feedbackLog.ts:16-29 | High (code) | Manual verification required | Code-only hypothesis | Open |
| PERF-D5 | `/start` renders nothing until the flag and first sync resolve; Flow flashes first (the indefinite case is ONB-08) | P3 | All | new users | perf.md D5 | OnboardingRoute.tsx:11-20 | Medium | Manual verification required | Code-only hypothesis | Open |
| PERF-D6 | Rate-limiter DB error reported as "Budget AI limit reached" (429) | P3 | Server | any | perf.md D6 | route.ts:44-47; budgetAiClient.ts:11 | High (code) | Manual verification required | Code-only hypothesis | Open |
| PERF-D7 | Each opener keystroke writes the whole settings store synchronously | P3 | All | low-end phones | perf.md D7 | OpenerStep.tsx:37, 95; useSettingsStore.ts:295, 415 | High (code) | Manual verification required | Code-only hypothesis | Open |

### D.1 P0 and P1 details

**ENG-21 (P0): the no-income journey cannot complete**. Fix status: Open – needs owner decision.
- **Path A, natural** (R7b stu-7 E1):
  1. In onboarding, choose "I don't have regular income".
  2. Tap Build my budget, which opens `/budget-setup`.
  3. Skip the opener.
  - Result: no income confirm card is shown. The income question shows Continue disabled when blank and still disabled at 0, with "Allowance" as the type. It enables only at 1. **0 plans are built.**
- **Path B, spend basis** (R4 and R7b stu-4 R5):
  1. Use an opener reading that skips income (STU-02).
  2. Answer the remaining cards and build.
  - Result: the plan is saved with no `incomeOverride` and measured against projected income 0. It shows "Over income by …", Activate stays disabled, and the plan stays a draft (income 0, 12 lines, 19,690). It also holds savings lines (ENG-06).
- **Expected:** a person with no regular income can finish with a usable plan, or is given a clear path, for example adding income or a spend-based plan.
- **After PR #100:** STU-02 can no longer skip the income question, so path B closes (unit-verified). Path A remains.
- **Owner decision** (COUNCIL): allow 0 income, a spend-based plan, or a guided block.

**ENG-01 (P1): AI refinement lowers fixed obligations.** Fix status: Open – needs owner decision (lock fixed obligations, or use a smaller band).
- **Steps:** build a renter plan (Rent 7,500), with the `build` reply returning Rent −25% (the `rent-25` stub).
- **Actual:** Rent is 5,625, and the 1,875 difference lands in the Buffer (R4 R7, R7b stu-4 R7).
- **Note:** the real model in R4 R10 stayed inside the band. The band itself is the defect.

**IOS-01 (P1): the NumberPad blocks Continue in the iOS app.** Fix status: Open – mockup first.
- **Preconditions:** the iOS app. Money fields render as the in-app NumberPad (`AmountField.tsx` native branch).
- **Steps:**
  1. Open the Studio from onboarding.
  2. Reach the income question.
  3. Tap the amount and type.
  4. Try to scroll to Continue, or tap it.
- **Expected:** Continue is reachable while the pad is up, or a Done key closes the pad.
- **Actual** (R8 F1, F2, WebKit emulation with a fake bridge):
  - The pad has no Done key, and `body` is scroll-locked.
  - The page is `inert`, and Continue's box starts below the screen.
  - In the AddAccountSheet, the centre of "Add account" is the transparent scrim, so a tap there only closes the pad.
- **Still needed:** a real iPhone SE and iPhone 15.

**IOS-02 (P1): a prefilled amount cannot be changed.** Fix status: partial. The snap-back is fixed in #101 (unit-verified); the pad append is Open – mockup first.
- **Steps:**
  1. Have the opener read 8000.
  2. Go to Known sheet → Change: income.
  3. Delete ×4, then type 6500.
- **Expected:** the field empties, then reads 6500.
- **Actual** (R8 F3):
  - On the pad: 800 → 80 → 8 → **8000**, then **80006500**.
  - On the web (R8 F4): `fill('')` keeps the value, and typing appends.
- **After #101:** a cleared field stays empty, with Continue disabled. The pad still appends digits to a prefilled value instead of replacing it.

**F-R6-1 (P1): a debt with balance 0 is dropped.** Fixed in #99 (unit-verified).
- **Steps:** answer `loanBalance=0`, `loanMin=600` (seed 20461413), or `familyOwed=0`, `familyMonthly=150` (seed 20461403).
- **Expected:** the monthly payment is planned.
- **Actual:** there is no linked debt line, so the payment disappears (R6, 14 and 61 violations).

**STU-03 (P1): rent → own loses the mortgage.** Fixed in #100 (unit-verified).
- **Steps:** after housing = rent, open "What I know" and change housing to Own with a mortgage. Continue and build.
- **Expected:** the mortgage payment is asked, and a Mortgage line is planned.
- **Actual:** the rent is pruned, `mortgagePayment` is never asked, and there is no housing line (R4 and R7b stu-3 B2).

**STU-02 (P1): the opener skips core questions.** Fixed in #100 (unit-verified).
- **Steps:** the opener reads housing and debts but no income. Continue.
- **Expected:** income, household and rent are still asked.
- **Actual:** the cursor jumps past them for good, and the plan builds with income 0 (R7b stu-3 B11: total 18,590 against a persona income of 10,000).

**STU-08 (P1): the car loan is counted twice.** Fixed in #100 (unit-verified).
- **Steps:** intent save, goal or mixed; a financed car with payment Y; later a loan with minimum Z, where the loan is the car.
- **Expected:** `carOverlap` is asked, and the payment is counted once.
- **Actual:** both Y and Z are planned (R7b stu-3 B12, 14 lines).
- **After #100:**
  - `carOverlap` is a check asked once life and debts are done.
  - New product question STU-13.
  - Reopening the car card in the debt intent no longer shows `carOverlap`; its answer is kept.

**STU-01 (P1): the stake floor drops obligation follow-ups.** Fixed in #100 (unit-verified).
- **Steps:** a long run (≥10, 14 or 18 answered screens) through to the debts module.
- **Expected:** unlocked follow-ups are asked (types.ts:58, flow.ts:21).
- **Actual:** they are cut. At QA_N=200: studentMin 147, familyMonthly 152, arrears 11, behind 3 (R3). A cut `cardPayFull` removes the card debt (code-read).

**STU-07 (P1): a stale remembered share halves the rent.** Fixed in #100 (unit-verified).
- **Steps:** a returning user with a remembered partnerRole = shares sets household = solo and rent X, then builds.
- **Expected:** Rent X.
- **Actual:** Rent X × 0.5 (R3 STU-07; R7b stu-6 S7 holds).

**ENG-02 (P1): the tax reserve is trimmed by repair.** Fixed in #99 (unit-verified).
- **Steps:** a freelancer with tax set aside = not yet, rent + tax > the low month. Build.
- **Expected:** the tax is kept, and the plan shows over income.
- **Actual:** repair trims the Tax reserve first: 2,000 → 807 (R3), and 900 → 0 in the draft (R7b stu-4 R8).
- **After #99:** the tax is never trimmed; an over-income draft reports over income, and Activate stays blocked.

**ENG-03 (P1): family support is counted twice.** Fixed in #99 (unit-verified).
- **Steps:** supports others = yes, amount S. Build.
- **Expected:** one support line of S.
- **Actual:** a "Family support" bill S plus the everyday Family benchmark (R3; R7b stu-4 R9, EG9).
- **Still open:** support counted twice when spending history also has remittances (D.3). The R4 EG9/SA9 plans with no support line likely came from the R4 harness: R7b stu-4 R9 re-ran EG9 only, and showed the line. SA9 was not re-run. Section E is unchanged from round 4 and still reports the missing line.

### D.2 Refuted / not defects

| Item | Source claim | Verdict and evidence |
|---|---|---|
| L3 | No index on `expenses.linked_subscription_id` | Refuted: `idx_expenses_subscription` exists on live (lead-verification) |
| L1 | Budget, payment and savings tables only have partial `user_id` indexes | Mostly refuted: full `btree(user_id)` indexes exist. A missing `(user_id, updated_at)` composite remains a P3 future risk (section F) |
| D4 (duplicate index part) | Two `budget_feedback (user_id, created_at)` indexes | Refuted on live. The rest stays as PERF-D4 |
| R2b C8 | 3 `payment_methods` rows behind 2 shown accounts | Harness (system Cash row). Fixed in the spec: R7a C8 passed, including the headline conversion |
| R2b R6 | Browser Back on step 1 should skip the journey | Spec premise wrong: the back guard runs only for Android hardware back and the edge swipe. R7a rewrote R6 as the iOS edge swipe and it passed |
| R7a onb-7 A1, A2 | Arabic should be RTL with the Back chevron on the right | Spec premise wrong: Arabic is LTR by product design (`i18n/index.tsx:42-43`, `ar.ts:15-16`), owner-confirmed for launch. Rerun under LTR: 2/2. Doc conflict for the owner: `docs/ONBOARDING_PLAN.md:33` still says RTL |
| UI-12 | AdjustSheet "before → after" reads backwards in RTL | Not applicable while Arabic is LTR by design: the `rtl:` variants never apply. Not tested |
| UI-11, UI-13 | RTL chevrons and number/unit order | Not reproduced (R5) and moot under LTR |
| UI-06 | Automate: a rejected push registration leaves the button spinning | Refuted in simulation: R7a onb-8 N8 passed; `registerPushNotifications` catches the plugin rejection |
| R7a onb-8 N4 ×2, N6 | Push asked at the SMS "Not now" | Harness: the fake bridge answered `granted` at start-up. After `pushInitial: 'prompt'` and a status-read-tolerant click window: 12/12 |
| R5 §5.4 | Amount cleared after Back from step 6 | Not reproduced: R2b I13 passed |
| R5 S03/S04 reveal "not shown" | Reveal skipped in the sweep walk | Not a defect: R2b C3, C4, C7, I7 |
| UI-05 "no back guard" grep | Builder registers no back guard | Partly wrong: a hardware-back guard exists. The browser-back defect is confirmed (R5 F1) |
| Studio "leave mid-build: no plan" | discovery said "confirmed OK" | Contradicted by R4 and R7b B10 and the L-* matrix (STU-11). The in-app Flow tab exit is OK |
| STU-03 pruning half | Housing change does not prune mortgage answers | Refuted (`screen.test.ts:40`) |
| Confirm decline for income and goals | Decline leaves stale data | Refuted by code; R4 B6 passed |
| iOS "Not confirmed yet" missing | Onboarding marks SMS done when not verified | Refuted for the onboarding card. R7a onb-8 N9: the state offers no action to reopen the iOS guide (finding, not registered) |
| Account double-tap "refuted by code" | Sheet unmounts before a second tap | The tap-through (ONB-06) is the real mechanism. Row count still not checked |
| Income double-tap | Duplicate income source | Not reproduced: R2b I12 |
| UI-10 | Activate dead after a failed activation, or double activation | Not reproduced: R4 R3; R7b T1/T2 after R7b-2: one build call, one plan |
| UI-17 (name) | 40-character name overflows titles at 320 | Not reproduced |
| R5 `slugAriaLabel` "buddget", `textClipped` step-1 heading, `stickyCtaOverlap` inside open sheets, skip-link 1×1 | Flags | False positives (R5 §2) |
| R8 A1, A2, F6, F7 | Continue covered by a div; sheet CTA outside the visible area; scroll stops short; last row under the sticky CTA | A1: WebKit hit-tests a disabled button to its parent. A2: the hand-reserved 34 px with `env()` = 0. F6: inconclusive, `body` not locked. F7: selector artifact. None registered |
| R7b stu-4 R4, stu-7 E1, T6, S6, N1, N2 | Test failures | Harness (reads without waits, setup flake, stub vs `setOffline`, walk stop, `untilBuilding` race); all passed after the fixes |
| Fuzz after the fixes: 4 `answered-amount-missing` with `carOverlap='listed'` | Car payment missing | Fuzz-rule false positive: the intended single count after the STU-08 fix. The rule needs `carOverlap` (expected test change) |
| R2/R2b harness failures and R4 O6, B11, R6, R8, R9 | Test failures | Harness or selector; all passed in R7a or R7b |
| R3 reachability failure | Walker gap or product | Product: STU-10 (lead-verification) |
| studio-graph "STU-10 description stepper clamps" | Needs runtime | Renamed STU-12, now confirmed by unit test (R6) |

### D.3 Open hypotheses (not registered; not tested)

- **Engine H-1 to H-8** (engine.md §4):
  - a partial first month as income floor;
  - a tracked mortgage or card plus an answered one;
  - school overlapping the per-dependant benchmark;
  - a default 15% tax in AE/SA;
  - `ceil(balance/12)` for long loans;
  - mixed income floored as a whole;
  - a Phone bill plus benchmark phone;
  - answered income differing from existing sources.
- **Left by PR #99:**
  - family support counted twice when spending history also has remittances (`factsFromStore.ts:39`);
  - a worst month between 0.5 and 1 on a large income is planned on 1. The R6 probe showed 20,000 planned on 1; whether that is intended is a product question.
- **Studio:**
  - `aiNote` is never shown after a fallback build;
  - two tabs: the shared draft took tab B's 9,000, but the plan was sized on tab A's 7,000 (R7b stu-7 T5, passed on its own assertions);
  - "Not sure" questions never met in R7b N1 and N2: mortgageYears, healthCost, bigSoonAmount, annualTotal. They may be STU-01-style cuts or unreached parents; recheck after #100.
- **iOS** (ios-scroll-prefill.md; not exercised by R8, G4-G6):
  - S2: LineSheet Save hidden while the pad is up;
  - S6: sheets cramped on SE;
  - S11: drag-to-dismiss of sheets and the pad likely dead in the app (injected `touch-action`);
  - P2: a 2-decimal prefill makes every digit a no-op (part of the IOS-02 pad half);
  - P4: the slider won't move;
  - S5: the OS keyboard overlays the in-flow CTA.
- **Onboarding:**
  - `OnboardingRoute` opens before `ready`;
  - the `skippedAt` merge across devices;
  - a stored `mixed` stability is saved back as fixed;
  - SMS permission telemetry on an Android denial;
  - push 'allowed' without an OS re-check;
  - the Flow checklist marks SMS done on "armed";
  - unused leave-confirm copy;
  - the stale A2/A3 e2e Cash-sheet selector.

---

## E. Financial accuracy

> Unchanged from rounds 1-4: round 5 added no market comparison. These are pre-fix plans. ENG-02, ENG-03 and STU-07/STU-08 are fixed on draft PRs (section J), and the missing EG9 support line is likely a harness artefact (D.1 ENG-03).

From market-comparison.md, with the citations it uses: ME = market-eg.md, MA = market-ae.md, MS = market-sa.md. No new sources were added. Two caveats apply first:

- **R3 placeholder incomes are unrealistic** (market-comparison P1): EG median 18,000 against a Cairo median of about 9,000-10,000 (ME §1); EG freelancer 30,000 against a mean of about 11,000 (ME §6); AE and SA freelancers above their market ranges (MA §7 #4, MS §7 #4). R3 plans look healthier than the market allows. Re-run the R3 personas at market incomes before treating them as market findings.
- **EG2 income correction:** the R4 persona line records the persona constant (10,000). EG2-mixed actually walked with the onboarding income of **5,000** (stu-helpers.ts:550). market-comparison P9's "9,000 on a 10,000 income, 1,000 unassigned" should read: Rent 7,500 + Utilities 1,500 against 5,000, a deficit case. That is ENG-23, not unassigned money.

### E.1 Mathematical correctness (engine arithmetic)

- Every R4 plan sums exactly to its income, except EG8 (spend basis), EG2-mixed and EG6, which are deficit cases.
- All 32 R3 personas pass the invariants: deterministic, no negative or non-finite lines, Buffer = income − lines, fixed and minimum lines at face value, balanced or blocking `overAssigned`, and ±30% AI responses ignored (R3).
- The arithmetic defects are ENG-01, ENG-02, ENG-03, ENG-13 and STU-07/STU-08: the amounts add up but are the wrong amounts.

### E.2 Market accuracy (per persona and country)

| Country | Persona (run) | Realistic | Too low | Too high / insufficient evidence |
|---|---|---|---|---|
| EG | EG1 low-income renter (R4) | rent only as a shared flat (ME §2) | groceries 719 vs very basic ~1,440 / lean ~2,700 (ME §3); transport 246 vs 600-1,300; phone 62 | utilities 1,500 vs 500-900 (ME §3) |
| EG | EG5 family, two at school (R4) | rent 9,000 (ME §2, §6) | groceries 377 for four (vs about 10,800+ lean); transport 45; health 60 | utilities 3,000 vs 1,500-2,300; school: insufficient evidence |
| EG | Freelancer (R3) | rent 6,000 | groceries 1,295; taxi transport 907 vs 2,600-4,400 | utilities 1,500; tax: insufficient evidence |
| EG | EG8 no income (R4) | rent, groceries, transport within market | — | utilities high; dining, shopping and savings far too high for zero income |
| AE | Low-income renter (R3) | groceries 595, transport 275 (MA S11), dining, phone | rent 1,500 only if shared (MA S1, S2) | health 229 vs employer-paid EBP 44-67 (MA S15) |
| AE | AE5 family, Abu Dhabi (R4) | rent 8,667 (MA S1), school 8,830 (MA §4) | groceries 1,929 (marginal), transport if a car, phone | utilities: Abu Dhabi tariff unavailable (MA S25) |
| AE | AE7 several debts (R4) | rent 5,417 (MA S3), groceries | utilities 450 vs 950-1,300 all-in; transport if a car | debt amounts unsourced; the market persona's car loan is absent |
| AE | Freelancer (R3) | rent, groceries, utilities (winter), mixed transport | safety net 118 | tax reserve 900 with no UAE personal income tax (MA §2) |
| SA | SA9 supports family (R4) | rent, groceries, utilities without internet, transport, health (MS S3, S6, S7, S15, S20) | support line absent (persona about 1,500) | safety net 28% |
| SA | SA5 family, Jeddah (R4) | rent, utilities, school (MS S8, S19) | groceries 1,034 for four vs 2,080-2,880 (MS S3); transport if a car | car finance not entered |
| SA | SA7 several debts (R4) | rent, groceries, car instalment 1,431 (MS S17) | — | card and loan amounts are unsourced test values |
| SA | Freelancer (R3) | rent, groceries, utilities | ride-hail transport 592 vs about 800; health if self-insured | tax reserve: no KSA source |

Cross-persona market patterns (market-comparison §4):

| Pattern | What it shows |
|---|---|
| P2 | Everyday essentials collapse below market floors when fixed costs are high. The benchmark tables are mostly realistic; the scaling is the problem |
| P4 | Egypt utilities are about 2x too high. UAE all-in utilities are too low. SA utilities exclude internet |
| P11 | The housing warning fires for nearly every market renter |
| P12 | Health lines overlap, or assume self-pay where the employer pays |
| P14 | The per-dependant benchmark overlaps school fees |

### E.3 Financial suitability (is the plan good for this person?)

- **Safety net before food** (P3): EG1 net 1,075 > groceries 719. AE-low 26% and SA9 28% of income go to the net.
- **Tokens for variable earners** (P6): the net and buffer are token amounts (EG 76/69, AE 118/106, SA 280/254), against a 6-month target.
- **No income** (P8): spend-basis plans include safety net, retirement and buffer (ENG-06) and cannot be activated (ENG-21).
- **Rent ≥ income** (ENG-23): food and transport disappear instead of showing a household-wide deficit.
- **Buffer as parking** (P10): AEC 71%, SA3 46%, EG5 658 beside groceries of 377.
- **Debt plans** (P13): minimums are kept at face value. SA7 discretionary spending (1,094) is 2.6x the extra payoff for a debt_crusher intent, a design choice.

### E.4 Product experience

- A plan that leaves 377 EGP of food for four people raises no warning, while the housing alarm fires (P2 + P11).
- Support obligations are either doubled (ENG-03) or missing (EG9, SA9).
- Tax copy fires regardless of country (ENG-10, H-4).
- R4 data records lines and tags only, not the warnings shown, so product-experience verdicts are limited.

### E.5 Benchmark recommendations (market-comparison §5)

**Egypt**
- Utilities: ~700 / ~1,000 / ~1,900 (solo / couple / family), plus a summer uplift (medium confidence).
- Groceries: keep the table, but add an engine floor of about 1,500 per person and show a shortfall below it.
- Phone: about 150 for low income.
- Housing warning: tiered at 30% / 50%.

**UAE**
- Utilities: keep as DEWA-only, and add a housing fee (5% of rent) and internet as separate lines.
- Health: 0-70 when the employer pays.
- No default freelancer tax reserve.
- Car: 1,100 as running costs only.

**Saudi Arabia**
- Keep groceries and utilities; add fibre as its own line; recheck after the 2027-01-01 tariff change.
- Per dependant: about 700, excluding school.
- No default tax reserve without a source.

**Before any tuning (§5.4)**
- Replace shrink-to-floor with a visible deficit.
- Keep the AI away from fixed obligations (ENG-01, ENG-02).
- Fix the support double count (ENG-03) and the missing support line.
- Block savings lines on the spend basis (ENG-06, ENG-21).
- Re-run R3 at market incomes.

**Evidence gaps** (market-comparison §6): no CAPMAS HIECS tables, no Abu Dhabi or Sharjah tariffs, no GASTAT category shares. Shopping, fun and supporting-others are "Insufficient evidence" in all three countries.

---

## F. Performance and architecture

> Unchanged from rounds 1-4, except that ONB-08 (round 5) adds a runtime symptom of the un-timed-out flag and sync wait behind D2 and D5.

From perf.md, corrected by lead-verification. No load or runtime performance test was run. Live checks were catalog queries and counts only.

**Current defects** (all code-only; register rows PERF-D1 to D7)
- **P2:**
  - D1: the funnel loses its history daily. Re-rated from P1; the live day-distribution count was not run.
  - D2: a failed flags fetch is cached for the whole session.
  - D3: an aborted or retried build doubles the paid AI call. This is related to STU-11, where leaving mid-build still writes a plan.
- **P3:**
  - D4: `budget_feedback` has no retention, and calls `getUser` per insert (the duplicate index part was refuted).
  - D5: blank `/start` while loading.
  - D6: 429 shown on a limiter DB error.
  - D7: opener keystrokes write the settings store synchronously.

**Likely bottlenecks and future recommendations** (not defects today)
- **L1 (P3 future):** add `(user_id, updated_at)` composites to the low-write probed tables, or a single `user_sync_state` row. Full `user_id` indexes already exist (lead-verification).
- **L2 (P2 risk):** `sync_pull` returns every budget plan and its categories on every pull, and drafts are never purged. STU-11 adds stray drafts. Window the budget part of the pull and purge untouched AI drafts after about 30 days.
- **L3:** refuted.
- **L4-L7 (P3):** serial boot chain; one call per onboarding event (batch them); five DB round trips per `/api/budget/ai` call; full-resolution native camera capture.
- **F1-F6 (future):**
  - page the first full pull (15 s statement timeout risk on large accounts);
  - move avatars out of the profile row;
  - downscale support screenshots;
  - fixed-window rate limiter;
  - CDN-cache `asset_prices`;
  - category reorder rewrites.

**Verdicts**
- **Partitioning:** not justified now. All hot access is by `user_id` through B-tree indexes. Revisit at about 100M rows or 50 GB. Log tables already have retention.
- **Read replicas:** not justified, and risky for sync. `sync_changed_since` is VOLATILE, and the flush-then-pull needs read-your-writes.
- **Sharding:** not justified. A single tenant-keyed schema is far from single-node limits.
- **First levers:** compute size, the L2 payload, F1 paging.

---


## G. Safety proof

Campaign window: **opened 2026-11-30 07:14:52 UTC; still open.** Runners were active at 13:55 UTC. Every check is count-only, on live project `tzioppxwsljhlglyducm`. **The final totals are to be set by the lead when the window closes.**

### G.1 Rounds 1-4 (from SAFETY.md, checked from the lead session at 10:48:39 UTC)

| Requirement | Result | Method |
|---|---|---|
| Emails sent through Resend | **0** (to 10:48:39) | `select count(*) from public.email_log where created_at >= '2026-11-30 07:14:52+00'` = 0; covers every user |
| Email-capable auth endpoints reached (whole project, every caller) | **0** (to 10:48:39) | Edge logs: 2,264 `/auth/v1/*` requests, 0 to `/otp`, `/recover`, `/signup`, `/resend`, `/magiclink`; `/auth/v1/admin/generate_link` 0 |
| Browser guard hits | **0** | `round4/guard.ts` failed no test in R2, R2b, R4; `flows.mjs` `emailHits: []` in every R5 run |
| Synthetic users created | **180** | R2 44, R2b 60, R4 47, R5 29, R1/R3 0 |
| Max concurrent synthetic users | ≤ 1 per runner, ≤ 3 across runners | sampled |
| Synthetic users left from the campaign | **0** (at 10:48:39) | `auth.users` with `email like 'qa-e2e-%@buddget-qa.test' and created_at >= window start` = 0; every runner's `--check-mine` = 0 |
| Pre-campaign synthetic user | 1, still present at the last check | Not ours. `cleanup.ts --all` was blocked in auto mode; the owner is to run it |
| Real Gemini calls | **2** | R4 O10 and R10, cap 3 |
| Playwright workers / concurrent groups per runner | **1 / 1** | `QA_WORKERS=1`; one spec file at a time |
| Database safety guard | **Passed** | catalog queries and counts only |

Incident (handled): R5's first smoke run was killed by SIGTERM, which left 1 user for a few minutes. It was deleted with `--mine`.

### G.2 Round 5 (from each run report; not yet re-checked by the lead)

| Run | Users created | Max at once (this runner) | Left (`--check-mine`) | Guard / email-endpoint hits | Real AI calls |
|---|---|---|---|---|---|
| R6 | 0 (pure unit) | — | — | — | 0 |
| R7a | **125** per the ledger. Its itemised parts sum to 123: 87 in the first run, plus onb-7 2, onb-8 12 + 12 and ios-1 10 | 1 | 0 | 0; grep gate empty | 0 |
| R7b | **103** (96 in the full job + 7 in R7b-2) | 1 (115 samples) | 0 | 0; grep gate empty | 0 |
| R8 | **not stated** in R8-ios.md (two full runs of 20 tests, a 6-test probe, 1 aborted out-of-scope test) | 1 (sampled every 30 s) | 0 | 0; grep gate empty | 0 |
| R9 | 0 (blocked) | — | 0 | — | 0 |

**Round-5 notes**
- **Concurrency.** R7a sampled every `qa-e2e-*` user on the project and saw peaks of **3** (first run) and **4** (reruns). The count was already 1-2 before R7a made any user (`all 1 mine 0`), which fits the pre-campaign user still present. With 3 runners at 1 each plus that user, 4 is expected. So the campaign-only peak is not established, and the lead is to confirm it against "≤ 3 across runners". R7a's brief said "more than 2 at once"; the runner applied it per runner. The owner is to confirm that reading. Future briefs should say "≤1 per runner, ≤N project-wide, excluding the baseline user".
- **R8 harness.** The unfiltered first start ran 1 test from `round2/ios-sms-settings.spec.ts`, which is outside the round-4 email guard. It was stopped with SIGINT, its user was cleaned and `--check-mine` returned 0.
- **To re-run at window close** (lead), so that the totals cover round 5:
  - the `email_log` count;
  - the edge-log email-endpoint count;
  - the `auth.users` leftover count;
  - the campaign user total. Rounds 1-4 had 180; round 5 has at least 228 stated (125 + 103) plus R8's unstated number.
- **Fix work.** The overnight fixes made no DB writes, no deploy and no runner job. The integration unit run is pure Vitest.

---

## H. Verification classification

**Automated verification** (tests written and run; pinned or `it.fails` means the defect was proven present)
- **Onboarding web journey:** R2b (60 tests) and R7a (76 tests plus reruns). This includes pins for ONB-01, 02, 03, 05, 06 and 07, H1 and C8.
- **Onboarding pure:** R6 exhaustive (payday calendar, eligibility, goals, names), 22/22.
- **Studio graph:** R3 and R6 walks (107/107), the checks, the options, and STU-01 to STU-08, STU-10 and STU-12.
- **Answer fuzz:** R6 found F-R6-1 and F-R6-2.
- **Engine invariants:** 32 personas, ENG-01 to ENG-11 and ENG-23 (R3, R6).
- **Studio browser:** R7b, 85 of 86 passed. Today's behaviour is pinned for:
  - STU-02, 03, 04, 05, 06, 07, 08, 09 and OFFLINE;
  - ENG-01, 02, 03 and 21;
  - the STU-11 matrix.
- **UI sweep:** R5 F1 to F4 and F7 to F9.
- **Regression:** R1, 573 tests in two zones. The integration branch ran 602 in two zones.
- **Fixes:** ENG-02, ENG-03, F-R6-1, F-R6-2, STU-01, 02, 03, 07, 08, STU-11 and IOS-02 (snap-back). Each has a red-then-green unit test (section J). There is **no browser or device confirmation** of any fix.

**Manual verification required**
- ONB-06 on a real phone, with the server row count after the double tap.
- STU-14: whether a real build can finish inside a double-tap gap.
- R5 F5 and F6.
- All code-only items in D: ENG-12 to 20 and 22, UI-03, UI-04, UI-08, UI-09, IOS-03, PERF-D2 to D7.
- The S03/S04 reveal and S14 states, which the sweep mis-captured.

**Native verification required**
- iOS app: IOS-01, IOS-02 (the #101 fix and the pad append), IOS-04 and UI-21 on iPhone SE and iPhone 15.
- The Automate step on a real OS: ONB-04, ONB-07, UI-16, UI-18 and UI-19.
- Android hardware back and iOS swipe-back in onboarding and the builder.

**Blocked**
- The R9 UI sweep (runner environment). R9b is in progress, with no report yet.
- PERF-D1 (a live analytics query that was not run).
- Deleting the pre-campaign synthetic user (`--all` refused in auto mode).

**Explicitly not verified**
- **On a device:**
  - the whole Automate step;
  - push suppression;
  - hardware back and iOS swipe-back;
  - WKWebView scroll and keyboard;
  - safe areas;
  - pad gestures.
- **Round-5 UI sweep** (R9): the Arabic onboarding screens as a visual sweep, the slider at mobile widths, and S10, S16 and S18.
- **The fixes in a browser:** the inverted pins for STU-02/03/07/08 (stu-3, stu-6), ENG-02/03 (stu-4 R8, R9), STU-11 (stu-3 B10, stu-7 L-*) and IOS-02 (ios-1 I-P1/I-P2, device).
- **The fixes against the full gate:** lint and `npm run verify`.
- **Real Gemini quality:** 2 calls in the campaign.
- **R4 per-test logs:** R4-studio.md was never pushed.
- **The deployment alias:** dev.buddget.app → `7e3fb65b` was read only through GitHub deployments.
- **Performance:** no load or latency measurement.
- **Process:** W9, the independent review of this report.

---

## I. Release readiness verdict

**Not ready**, both as deployed (`7e3fb65b`) and with PRs #99-#101 merged.

Passing tests are not the basis for this verdict. Most passing studio tests pin today's defective behaviour, and the fixes have only unit evidence.

**Evidence against release:**

1. **A core journey is blocked (P0), and the fix needs an owner decision.**
   - A person who says "I don't have regular income" in onboarding cannot get past the Studio income card (R7b stu-7 E1).
   - A no-income spend-basis plan can never be activated (R4 and R7b stu-4 R5).
2. **P1 money and usability defects are still open after the fixes.**
   - ENG-01: AI lowers fixed obligations (R4 and R7b stu-4 R7). Owner decision.
   - IOS-01: on the iOS app, the NumberPad hides Continue on every money question (R8 F1, F2; owner report). Mockup first.
   - IOS-02: the pad half is still open.
3. **The nine P1 fixes are unit-verified only.** Lint, `npm run verify`, the browser pins on dev and a device check have not run. PR #100 also introduces a product question (STU-13) and a reopen side effect.
4. **Financial suitability is weak** for the low and median incomes the market files describe (section E: ENG-23, groceries below the floors, Egypt utilities).
5. **Large parts are unverified:** everything on a device, and the round-5 UI sweep.

**What would move the budget builder to "Ready with known non-blocking issues":**
- the owner decides ENG-21 and ENG-01, and those decisions are implemented with tests;
- IOS-01 and the IOS-02 pad half are fixed through a mockup and confirmed on an iPhone;
- PRs #99-#101 pass `npm run verify`;
- the browser pins for the fixed ids are inverted to plain assertions and pass on dev (section K);
- ONB-06 is fixed and confirmed on a phone;
- R9b runs.

**The onboarding web journey alone** is close to "Ready with known non-blocking issues":
- R7a passed 60 of 62 on onb-1..6, and onb-7 and onb-8 passed 14 of 14 after the revisions.
- ONB-06 should be fixed first (product voice), and ONB-07 and ONB-08 are P2.
- It hands off directly into the builder.

---

## J. Fixes applied overnight

**Scope** (COUNCIL-overnight-fixes.md, option B):
- only bugs with exactly one right answer, agreed by at least 2 of the 3 outside voices;
- one commit per bug;
- a regression test that fails before the fix and passes after;
- draft PRs, not merged;
- an integration branch for one unit run;
- **nothing on `dev` or `main`, and no native build**, because dev.buddget.app writes to the live Supabase project the testers use.

**Integration evidence** (`claude/qa-fixes-integration-1130` = `main` + #99 + #100 + #101):
- `tsc --noEmit`: 0 errors.
- Budget, onboarding and Buddgy-plan unit suites: **602/602** in Africa/Cairo and America/New_York. That is the R1 baseline of 573 plus 29 regression tests.
- The diff touches only `src/lib/budget/**`, `learnHooks.ts`, `studioPreview.ts` and two Studio components, plus tests. There is no migration and no `src/lib/store` or `supabase/` change (`git diff --stat`, 17 files).

**Campaign tests on the integration branch** (lead):
- The 7 pins ENG-02, ENG-03, STU-01, STU-02, STU-03, STU-07 and STU-08 now fail as intended: the defect is gone, so the pin must be inverted.
- The fuzz rule `answered-amount-missing` leaves 6 cases, all car-payment cases:
  - 4 with `carOverlap='listed'`. These are the intended single count, so the fuzz rule is a false positive after the STU-08 fix.
  - 2 with `carOverlap='paid_off'` on a leased or financed car. These drop the stated payment: a new P3 product question, STU-13.
- The check-predicate test needs `carOverlap` added (expected).

**Not run on the fixes:**
- lint and `npm run verify`;
- the dev e2e suites (browser pins), R9b and the device checks.

### J.1 PR #99 `claude/fix-engine-qa-1130`: engine (4 commits)

| Bug | Sev | Root cause | Fix | Regression test |
|---|---|---|---|---|
| ENG-02 | P1 | `repairDraft` trims "grow" lines first, and the Tax reserve was among them (`validate.ts:34`) | The Tax reserve is never trimmed; an over-income draft keeps the tax and reports over income (Activate stays blocked) | `validate.test.ts` (`5a9df586`) |
| F-R6-1 | P1 | `answeredDebts` (`toFacts.ts`) kept a debt only with a balance > 0, so a 0 balance dropped a positive payment | The payment stays in the plan | `toFacts.test.ts` (`43134e4b`) |
| ENG-03 | P1 | A stated support amount became a "Family support" bill, and `supportsOthers` also added the typical support inside everyday Family (`benchmarks.ts:182`) | `sizeEveryday` (`engine.ts`) computes the everyday benchmark without `supportsOthers` when a "Family support" bill exists | `engine.test.ts`, with a control case (`afe12cd6`) |
| F-R6-2 | P2 | `incomeBasis` returned `Math.round(min(floor, income))`, so a worst month under 0.5 became 0 and `engine.ts:305` switched to spend basis | A positive basis is at least 1 | `engine.test.ts` (`3b96f6ac`) |

**Left open:**
- support counted twice when spending history has remittances (`factsFromStore.ts:39`);
- a worst month between 0.5 and 1 on a large income (D.3).

### J.2 PR #100 `claude/fix-studio-flow-qa-1130`: question flow (6 commits, tests in `flow.test.ts`)

| Bug | Sev | Root cause | Fix |
|---|---|---|---|
| STU-01 | P1 | The stake floor applied to every pending question, follow-ups included | Only standard questions face the floor (`f4373118`) |
| STU-02 | P1 | A question counted as "passed" once its module index was behind the cursor; an opener answer advanced the cursor past unvisited modules | Core questions are never passed, and accepting a description no longer moves the cursor (`099fcd04`) |
| STU-08 | P1 | `carOverlap` was asked only inside the debt intent's flow order | `carOverlap` is a check asked once life and debts are done; `carPaymentIsOwnDebt` decides (`2b5440ae`) |
| STU-03 | P1 | Follow-ups unlocked by a changed answer were dropped once the cursor had passed their module | Follow-ups are no longer dropped by the cursor: mortgage after rent → own, children after solo → family, debt kinds after no → yes (`6805a6cc`) |
| STU-07 | P1 | `pruneInapplicable` cleared answers but not remembered `known` values; the build profile used them | Known values are pruned too; `rememberedFor` filters the build profile against the last build's answers (`5484f05f`, `9d2cb6e5`; `studioPreview.ts`, `learnHooks.ts`) |

**Side effects and questions:**
- Reopening the car card in the debt intent no longer shows `carOverlap`. Checks are skipped on reopen, and the answer is kept.
- STU-13: "paid off" is offered for leased cars and drops the stated payment.

### J.3 PR #101 `claude/fix-studio-ui-behaviour-qa-1130`: Studio behaviour (2 fixes + 1 test commit; no visual or copy change)

| Bug | Sev | Root cause | Fix | Test | Unverified |
|---|---|---|---|---|---|
| STU-11 | P2 | A dying page runs no React cleanup, and the torn-down AI request looked like an outage, so the fallback wrote the draft | The build cancels on `beforeunload`/`pagehide` and restarts on `pageshow` (`efc5268f`) | `StudioPage.leave.test.ts` | Browser: stu-3 B10 and the stu-7 L-* back and full-navigation exits on dev |
| IOS-02 (snap-back half) | P1 | `ScreenStep.tsx:49` fell back to `defaultFor` (the saved answer) when the field was cleared | A cleared field stays empty with Continue disabled (`8a333d52`, `887e55d4`) | `ScreenStep.clear.test.ts` | iPhone; ios-1 I-P1/I-P2 on dev. The pad append is not fixed (mockup first) |

### J.4 Not fixed tonight (by design)

- **Owner decision:**
  - ENG-21: what a no-income budget is;
  - ENG-01: lock fixed obligations, or use a smaller band;
  - STU-10, ENG-23 and the country benchmarks;
  - STU-13.
- **Mockup first:** IOS-01, the IOS-02 pad append, UI-21, and all P2/P3 UI and copy items.
- **Open, with one right answer but not in the council list:**
  - ONB-06 (product voice: before launch);
  - ONB-07;
  - ONB-08;
  - the remaining engine and studio P2s.

**Found / fixed / open:** 78 confirmed or hypothesised defects in the register. **11 are fixed on draft PRs (unit-verified)** and 67 are open: 14 owner decisions, 14 mockup first and 39 open. "No bugs left" is not a reachable state (council premise check).

---

## K. Release plan (draft; the lead will refine)

1. **Before any merge.** On the integration branch:
   - run `npm run verify` (lint, types, tests in Cairo and New York, migration check, audit, build);
   - flip the 7 unit pins and the browser `known-bug` pins for the fixed ids into plain assertions: stu-3 B2/B11/B12, stu-4 R8/R9, stu-6 S7, stu-3 B10, the stu-7 L-* back and full-navigation rows, and ios-1 I-P1/I-P2;
   - check whether stu-4 R5 (the ENG-21 pin) still reaches its income-0 plan. It got there through the STU-02 skip, which #100 removes, so rewrite it on the natural path (stu-7 E1) if not;
   - add `carOverlap` to the fuzz rule and the check-predicate test.
2. **Dev testing (owner's word; dev shares the live DB, so only `qa-e2e-*` users, with a cleanup check).**
   - Fast-forward `dev` to the integration branch, and confirm the deployed SHA equals `dev` HEAD.
   - Then run, in order:
     1. R7b stu-3, stu-4, stu-6 and stu-7 with the inverted pins (STU-02/03/07/08, ENG-02/03, STU-11);
     2. R7a onb-1..8 as a regression;
     3. R9b, the UI sweep;
     4. ios-1 under WebKit.
   - Re-check the window safety counts after the runs.
3. **Main → web live.** The owner merges #99-#101 to `main`. Vercel serves the web app at once, so every web user gets the new engine and flow on the next load.
4. **Native build, after owner approval only.** Run `bash scripts/native-release.sh` locally, which builds both platforms. Then do the device checks: IOS-02, IOS-01 (after its mockup fix), ONB-06, ONB-07, UI-21, IOS-04, the Automate step and back navigation.
5. **Compatibility of old native clients.**
   - The iOS build in App Store review (160) and the Android closed test embed the old bundle. They keep the old engine and Studio flow, including ENG-21, IOS-01 and IOS-02, until they are rebuilt and updated.
   - The fixes add no migration and change no table or stored-type file, so old and new clients share the same rows.
   - The lead should still confirm three things before merge:
     - `carOverlap` answers and the pruned `known` values (STU-07) round-trip through sync and the remembered `budgetProfile` without breaking old clients;
     - a draft built by an old client still opens in the new review;
     - whether a forced update is needed once the native build ships.
6. **Owner decisions in parallel:** ENG-21, ENG-01, STU-13 and STU-10/ENG-23, plus the mockups for IOS-01, the IOS-02 pad append and UI-21.
