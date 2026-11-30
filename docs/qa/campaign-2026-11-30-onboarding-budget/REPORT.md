# QA campaign 2026-11-30: onboarding and budget builder — final report

> **Status: rounds 1-5 complete, independently reviewed (W9) and corrected; R9b re-run in progress.** The round-5 UI sweep (R9) was blocked by the environment: the runner had empty Supabase variables, so nothing ran (PR #94). Its re-run (R9b) is in progress. Branch `qa-report/r9b-ui` holds one commit, `c199ca82` (selector and wait fixes, now merged into the campaign branch), and no report yet, so R9b is not counted anywhere in this report. The overnight fixes (PRs #99, #100, #101) are draft PRs, verified by unit tests only and deployed nowhere: nothing is on `dev` or `main`, and there has been no native build. The W9 corrections are listed in the Review log at the end.

Lead: `claude/buddgy-qa-campaign-plan-833337` (Opus 5.5). Product under test: `dev` = `7e3fb65b`. All browser runs in rounds 1-5 went to https://dev.buddget.app, and R7a, R7b and R8 each re-confirmed the SHA. Every commit on the campaign branch after `7e3fb65b` changes tests or docs only, so the unit runs exercised the same product code. Campaign window: **opened 2026-11-30 07:14:52 UTC**. The lead's latest project-level safety check covers 07:14:52 → 14:23:41 UTC (section G). The window stays open while R9b runs; the final cleanup check is pending.

Sources (all merged into `runs/` on the campaign branch, HEAD `b06bc3d4`):
- `PLAN.md`, `SAFETY.md`, `COUNCIL-overnight-fixes.md` and `discovery/*.md`. Where discovery files conflict, `lead-verification.md` wins. A later executed run (for example R8 run 7) supersedes a code-read claim.
- Run reports:
  - rounds 1-4: R1-baseline-unit, R2-onboarding, R2b-onboarding, R3-units (+ R3-coverage.json), R4-studio (+ R4-personas.jsonl, R4-evidence/; from `origin/qa-report/r4-studio` at `486b9591`), R5-ui;
  - round 5: R6-units (+ R6-coverage.json, R6-fuzz.jsonl), R7a-onboarding, R7b-studio (+ R7b-personas.jsonl), R8-ios (final version, run 7), R9-ui (blocked).
- The bodies of QA PRs #88-#98 and fix PRs #99-#101, and their diffs against `origin/main`.

Evidence ids take the form run + spec file + test, so that a test id is never mistaken for a run id:
- `R7b stu-4 R8` = run R7b, spec `stu-4-review`, test R8. It is not run R8.
- `R3 STU-01` = the `it.fails` case in `enumerate.qa.test.ts` or `engine.invariants.qa.test.ts`.
- `R5 F1` = headline finding F1 in R5-ui.md.
- `R8 F3` = finding F3 in R8-ios.md.

---

## A. Executive summary

**Overall status: Not ready** (section I), as deployed today and also with PRs #99-#101 merged.

The onboarding web journey works end to end:
- R7a ran onb-1 to onb-6: 60 of 62 tests passed. The two failures were C9b, which is ONB-06 with two emulated touch taps 150 ms apart, and E2, which led to ONB-08.
- The new onb-7 (Arabic, which is LTR by design) and onb-8 (native simulation) passed 14 of 14 after the owner-approved spec revisions.
- In the iOS app, onboarding is not shown to work: on step 4 the in-app NumberPad covers Continue (it lies under the pad's "2" key, IOS-01).

The budget builder has one P0 and thirteen P1 defects:
- **Fixed on draft PRs, unit-verified only:** 8 P1s.
- **Partially fixed:** IOS-02. The snap-back half is fixed on #101; wrong money from the pad append still persists.
- **Open:** the P0 (ENG-21) and four P1s. ENG-01 and ENG-09 need an owner decision, IOS-01 needs a mockup, and ENG-11 is open.

**Confirmed defects by severity.** The register is in section D; refuted and withdrawn items are excluded. "Runtime" includes emulated touch in desktop Chromium, and WebKit emulation with a simulated native bridge (R7a onb-8, R8). That is not a device.

| Severity | Total | Confirmed at runtime | Confirmed by unit test | Code-only hypothesis | Fixed on a PR (unit-verified) | Partially fixed | Still open |
|---|---|---|---|---|---|---|---|
| P0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 |
| P1 | 13 | 9 | 4 | 0 | 8 | 1 | 4 |
| P2 | 32 | 18 | 5 | 9 | 2 | 0 | 30 |
| P3 | 35 | 13 | 4 | 18 | 0 | 0 | 35 |
| **Total** | **81** | **41** | **13** | **27** | **10** | **1** | **70** |

How the counts changed in the W9 review. The previous totals were 1 / 11 / 34 / 32 = 78.
- **P1:** 11, plus ENG-09 and ENG-11 raised from P2, gives **13**.
- **P2:** 34, minus UI-21 (retracted), plus IOS-05 (LineSheet Save hidden, new), minus ENG-09 and ENG-11 (raised to P1), gives **32**.
- **P3:** 32, minus STU-14 (withdrawn to D.2) and IOS-03 (now a UX note), plus five new rows, gives **35**. The new rows are ONB-09 (no way to reopen the iOS guide), ONB-10 (stored language ignored), R5-F10 ("BANK ACCOUNT" clipped), R5-F11 ("Get out of debt" card under the tab bar) and STU-15 (defaulted rent frequency listed as "picked up").
- **Total:** 78 − 3 + 6 = **81**.
- **Evidence class:** R5-F6 moved from runtime to code-only hypothesis (metric only, smooth-scroll risk), and R5-F11 is code-only. So P3 is 13 runtime + 4 unit + 18 code = 35.
- **Fix status:** IOS-02 moved from "fixed" to "partially fixed". Fixed is 8 P1 + 2 P2 (F-R6-2, STU-11) = 10. Open is 81 − 10 − 1 = **70**.

The 70 open items break down as 15 needing an owner decision, 16 needing a mockup first (UI or copy) and 39 open (section J.4). The remaining half of IOS-02 is mockup first and is not part of the 70.

**Main financial risks**
- **ENG-21 (P0, no-income user), open, owner decision.** Two paths are confirmed at runtime:
  - Path A, the natural path: onboarding "I don't have regular income" → Build my budget → the Studio income card. Continue stays disabled at blank and at 0, so no plan can be built (R7b stu-7 E1). The only workaround is to enter a token income of at least 1.
  - Path B: a plan built on the spend basis with income 0 can never be activated (R4 and R7b stu-4 R5). It was reached only through the STU-02 opener skip.
  - PR #100 closes the STU-02 route into path B (unit-verified), so stu-4 R5 has to be re-pointed. The no-income journey itself still cannot complete.
- **ENG-01 (P1), open, owner decision.** AI refinement may move fixed obligations by up to 25%. The guard permits it: with the stubbed `rent-25` reply, Rent was kept at 75% (R4 and R7b stu-4 R7). It was not observed with the real model: 0 of 1 calls (R4 R10, Rent unchanged at 3,431). It stays P1 as a latent wrong-money risk.
- **IOS-02 (P1), wrong money persisted.** On the iOS app's pad, a reopened income of 8000 plus a typed 6500 became **80,006,500, and the draft saved it** (R8 F3). PR #101 fixes only the ScreenStep snap-back. These stay open:
  - the LineSheet append (736 → 7367, R8 F5);
  - the CommitmentSheet prefill (code-only);
  - the browser re-check of the web path.
- **ENG-09 and ENG-11 (P1, raised here), open.** Both are double counts confirmed by unit test (R3 `it.fails`):
  - ENG-09: stated health costs on top of the Health benchmark;
  - ENG-11: opener utilities on top of a tracked Utilities bill under company or family housing.
- **Fixed on PRs, unit-verified only:**
  - tax reserve trimmed (ENG-02) and family support counted twice (ENG-03). Both are reproduced in the browser (R7b stu-4 R8, R9);
  - a debt with balance 0 dropped (F-R6-1);
  - the question-flow defects STU-01, STU-02, STU-03, STU-07 and STU-08. STU-02, STU-03, STU-07 and STU-08 are confirmed at runtime in R7b.
- **Fix caveats:**
  - **ENG-02:** repair now moves the cut to everyday lines (70% floor), goals and the safety net. Over income shows only when those cannot absorb it.
  - **ENG-02 and ENG-03:** the fixes match lines by name ("Tax reserve", "Family support"), which is fragile.
  - **PR #100:** lets every follow-up bypass the stake floor. Its only length bound is max ≤ 24 screens in `flow.test.ts` (section J.2).
- **New product question STU-13 (P3).** With the STU-08 fix, a leased or financed car whose overlap answer is "paid off" drops the stated car payment.
- **Financial suitability is unchanged:**
  - everyday lines shrink below market floors when fixed costs are high (groceries 377 EGP for four, R4 EG5);
  - they vanish when fixed costs reach income (ENG-23);
  - Egypt utilities are about 2x the market (section E).

**Usability risks (iOS app)**
- **IOS-01 (P1), open, mockup first.** The in-app NumberPad covers Continue on every money field tested. The page behind is inert and scroll-locked, and the pad has no Done key (R8 F1, F2; WebKit emulation with a simulated bridge, hit-test, no real tap):
  - On Studio pages, Continue lies under the pad's keys. A tap aimed at Continue types a digit (on the SE it hits "5"), so it can change the money entered.
  - In onboarding step 4, Continue lies under the "2" key.
  - On the AddAccountSheet, "Add account" lies under the transparent scrim, so a tap only closes the pad.
  - This matches the owner's report "cannot scroll down to click next/continue" and needs a real iPhone.
- **IOS-05 (P2, new), mockup first.** In the review's LineSheet, Save is not rendered while the pad is up (`globals.css:745`), and there is no Done key (R8 F5). Native verification required.

**Other usability risks**
- **ONB-06 (P2).** Two emulated touch taps 150 ms apart (CDP, desktop Chromium) on Add account tap through to "I'll add balances later" (R7a onb-3 C9b). Not proven on a phone, and the server row count was not reached. The product voice says fix before launch.
- **UI-05.** Browser Back leaves the builder for `/flow` and loses the review marks.
- **STU-OPENER.** The opener is mandatory: at least 12 characters and one AI call before Skip appears.
- **ONB-01.** The onboarding goals are ignored.
- **UI-02.** A keyboard user cannot reach unanswered yes/no follow-ups.
- **ONB-07 (P2).** The SMS toggle shows "Done" although no ingest token was stored (R7a onb-8 N2).
- **ONB-08 (P2).** `/start` can stay blank with no timeout (R7a onb-6 E2).

**Performance risks.** No runtime performance test was run (live DB policy). The P2 items PERF-D1, D2 and D3 are code-only. ONB-08 adds a runtime symptom of the same un-timed-out flag and sync wait behind PERF-D2 and PERF-D5.

**Coverage achieved (executed evidence only)**
- **Studio questions:** 107 of 107 reached by unit walk (R6 enumerate at QA_N=200, 7,200 walks). STU-10 still holds for first-time users: only the returning-user profiles reached `retirement`. No per-id browser count exists.
- **Answer fuzz:** 1,200 walks (N=300) and 6,000 walks (N=1500) over 1,152 cells (R6). The only rule that fired is `answered-amount-missing`.
- **Onboarding exhaustive (R6):** every payday 1-31 × every day of 2027-2028 in Cairo and New York, and every eligibility combination.
- **Browser tests:**
  - R7a: 76 tests, plus 24 reruns after the spec revisions.
  - R7b: 86 tests, ending at 85 passed and 1 failed.
  - R8: 10 tests × 2 iPhone projects. The final run 7 gave **3 passed / 7 failed / 0 skipped per phone**. All 14 failures are soft findings (`expect.soft` on suspected defects), with no artifacts and no hard stops.
  - Rounds 1-4 are in section C.

**Important limitations**
- Nothing ran on a real device. Automate, push, ONB-06, ONB-07, IOS-01, IOS-02, IOS-05 and hardware back were exercised only in simulation or emulation.
- The round-5 UI sweep did not run (R9 blocked; R9b in progress).
- Every fix is verified by unit tests only. Lint, `npm run verify` and the dev e2e suites have not been run on them.
- Real Gemini calls: 2 in the whole campaign (R4), and 0 in round 5.
- **Safety proof** (lead's project-level check, 07:14:52 → 14:23:41 UTC, section G):
  - 0 `email_log` rows;
  - 7,056 auth requests, with 0 to `/otp`, `/recover`, `/signup`, `/resend` or `/magiclink` and 0 `generate_link`;
  - 1 campaign user left at 14:23, owned by the running R9b sweep; the final cleanup check is pending.
- **Safety exceptions:**
  - The project-wide synthetic-user count reached 4 in R7a, which exceeds the stated ≤ 3 limit.
  - R8 peaked at 2 users.
  - One R8 test ran outside the round-4 guard (section G.3).

**Release recommendation.** Do not release the budget builder, on any platform, until all of these are done:
- the owner decides ENG-21, ENG-01 and ENG-09;
- ENG-11 (open P1 double count) is fixed with a test;
- IOS-01 and the IOS-02 pad half are fixed through a mockup and confirmed on an iPhone;
- PRs #99-#101 pass the merge gate in section K.1;
- the inverted browser pins pass on dev.

Hold the native builds already submitted (iOS 160 in App Store review, the Play closed test), because they carry IOS-01 and IOS-02 (section K.5). The onboarding web journey can ship with its known P2/P3 issues only if ONB-06 is fixed first, and its hand-off still goes into the builder.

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
| Independent review (W9 in PLAN) | independent reviewer | not recorded | 25 corrections, applied in this version (Review log). R7a, R7b and R8 also had their own council or reviewer passes on their failure calls |

### B.2 Cloud runners (each reported through one "[QA report]" draft PR)

| Run | PR | Scope | Specs at | Result |
|---|---|---|---|---|
| R1 baseline | #88 | existing Vitest suites for budget, onboarding, buddgy/plan; Cairo and New York | `f80bdad` | 66 files, 573 tests, 0 failed in both zones |
| R3 units | #89 | `enumerate.qa.test.ts` (QA_N 20 and 200), `engine.invariants.qa.test.ts`; tsc | `d5bc8f0` | tsc 0 errors. Engine: 357 passed, 11 `it.fails` green (ENG-01..11). Enumerate: 10 passed, 8 `it.fails` green (STU-01..08), 1 failed (reachability, which became STU-10) |
| R2 onboarding | #90 | `round4/onb-1..6`, mobile, workers 1 | `2fdde4b` | 26 passed, 4 expected-fail, 29 failed (28 harness, onb-5 never started, 1 product: C9) |
| R5 UI sweep | #91 | `e2e/ui/round4/flows.mjs`, 20 variants, axe | branch with `fd6a4db` + selector fixes | 731 records, exit 0, 9 headline findings |
| R4 studio | #92 | `round4/stu-1..5`, mobile, workers 1, 2 real AI calls | `41a089d` | 41 passed, 6 failed (O6, B10, B11, R6, R8, R9). Report `R4-studio.md` (`origin/qa-report/r4-studio`, `486b9591`) |
| R2b onboarding re-run | #93 | `onb-1..6` after the harness fixes | `9f43ad7` | 52 passed, 4 expected-fail, 4 failed (H1 harness, C8 harness, C9 = ONB-06, R6 premise) |
| **R6 units** (round 5) | #95 | enumerate (default and QA_N=200), engine invariants, answer fuzz (N=300 and 1500), onboarding exhaustive, AI contracts, chat plan; tsc; Cairo | `eebd1e7` | tsc 0 errors. 494 of 495 passed. The single failure is the fuzz's final invariant (F-R6-1, F-R6-2). 107/107 nodes reached |
| **R7a onboarding** (round 5) | #97 | `round4/onb-1..8`, mobile, workers 1 | `a4f31f3`; reruns at `a6003db` | 68 of 76 passed. The failures: C9b (ONB-06), E2 (ONB-08), N2 (ONB-07), A1/A2 (spec premise: Arabic is LTR) and N4×2/N6 (harness). Reruns: onb-7 2/2, onb-8 12/12, ios-1 0/9/1 (Chromium), unit pin 3/3 |
| **R7b studio** (round 5) | #98 | `round4/stu-1..7`, mobile, workers 1, `--grep-invert @real-ai` | `a4f31f3` + wait fixes, R7b-2 helper fixes | full pass 77/86. **Final 85 passed, 1 failed** (stu-3 B10 = STU-11) |
| **R8 iOS** (round 5) | #96 | `ios-1-scroll-prefill.spec.ts`, WebKit iPhone SE + iPhone 15, fake Capacitor bridge | `a4f31f3f`; final run 7 at `fade455` | Runs 1-2: 0/9/1 per phone (artifacts and spec gaps). **Final run 7: 3 passed, 7 failed, 0 skipped per phone.** I-W3, I-P3 and I-P4 pass; all 14 failures are soft findings (F1-F5, F8). Old F5-F7 and A1 retracted after the council review |
| **R9 UI sweep** (round 5) | #94 | `flows.mjs` re-run | `eebd1e7` | **Blocked**: runner Supabase variables empty; 0 users, nothing run |
| R9b UI sweep re-run | — | `flows.mjs` with selector and wait fixes | `c199ca82` (merged into the campaign branch at `b06bc3d4`) | In progress at writing; no report |

### B.3 Coordination decisions

- **Target (owner, PLAN C1).** Every browser run targeted dev.buddget.app. There was no `next dev` and no per-branch preview. `round4/guard.ts` refuses any other `QA_BASE`.
- **Parallel runners (owner).**
  - Allowed, with per-runner user caps.
  - Round 5 ran 3 browser runners in parallel (R7a, R7b, R8). R7a's brief said "more than 2 users at once"; that rule was applied per runner. Project-wide the count reached 4, above the stated ≤ 3 (section G.3). The owner is to confirm the cap.
- **QA branch push (owner, PLAN C2).** Approved. Runners pushed only their `qa-report/*` branches.
- **Cleanup (PLAN C4).** Only `cleanup.ts --mine` and `--check-mine` were used, never `--all`.
- **Workers and AI.** `QA_WORKERS=1` on every browser job. Round 5 made 0 real AI calls.
- **Spec changes in round 5.** These were waits and harness changes, plus the owner-approved expected-value revisions in R7a (Arabic LTR, a fake push start-up state, and the ONB-07 pin) and R8 (`serviceWorkers: 'block'` and `testMatch: round4/ios-*` in the iOS config, plus measurement and flow fixes from a two-agent council). No product code was changed by a runner. All runner harness fixes are now merged into the campaign branch (`b06bc3d4`).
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
| R8 | browser (WebKit) | 10 ×2 projects | 3 ×2 | 7 ×2 | 0 | final run 7; all 14 failures are soft findings (`expect.soft` on suspected defects). Runs 1-2 were 0/9/1 per phone |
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
| Account amounts (zero, decimal, 12 digits, negative, Cash id-stable, double tap) | 6 | 6 | 100% | R2b C5, C6; C9 and R7a C9a/C9b (ONB-06, emulated touch) |
| Income amounts (0, blank, exponent, .5, Arabic digits, decimal, 12, 13 truncated, minus) | 9 | 9 | 100% | R2b I1, I2 |
| Navigation and resume (Back chain, reload, Skip on steps 1-4/last, native record on web, flag off, `/start` after done, Back keeps amount, edge-swipe Back) | 11 | 11 | 100% | R2b; R7a R6 rewritten as the iOS edge swipe (passed), R7a test R8 Skip on steps 2 and 3 with resume (passed), E2 (ONB-08) |
| Double submit | 2 | 2 | 100% | C9 (defect), I12 (passed, one source) |
| Not specified or not runnable: hardware back, back while a reveal is open, cross-device `skippedAt`, begin-before-first-pull race, pre-rollout and held-data eligibility in a browser, two users in one tab, reveal "-0", "5." and "1,500"/"1,5" parsing, identifier modes, C9b server row count | 0 | 11 | 0% | not covered |
| **Total** | **37** | **48** | **77%** | |

### C.4 Studio and builder

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Questions, unit walk | 107 | 107 | 100% | R6 enumerate QA_N=200 (7,200 walks; default 720). Round 5 added returning-user profiles, which reach `retirement`. First-time profiles still never do (STU-10 narrowed) |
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
| States S01-S18 | ≈11 | 18 | ≈61% | R5 reached 14: S05 (native), S10, S16 and S18 were skipped. Of those 14, three are not valid evidence for the state they name: S03-reveal and S04-reveal (the sweep notes say they held Income and Step 6) and S14-building (the instant stub showed the finished review). 14 − 3 = 11. Caveat: at least one S03-reveal screenshot (`320-light-en-S03-reveal.png`, used for R5-F10) does show the reveal, so S03-reveal may be partly valid; hence "≈". The Arabic S01-S06 records measured English copy (row above) |
| Slider at mobile widths | 2 | 4 | 50% (web layer) | R5 classified it only at 1440. R8 I-P4 passed on SE and iPhone 15: `partnerSharePct` moves with the keyboard and is saved. 320 and 390-430 not measured; dragging the thumb needs a device |
| axe runs | 671 | 671 | 100% | R5 |
| iPhone WebKit (SE 375×667, 15 393×852) | 2 | 2 | 100% (emulation) | R8 final run 7, simulated bridge: 3/7/0 per phone. F1-F5 confirmed in emulation (IOS-01, IOS-02, IOS-05). F6 (stepper, I-P3) and F7 (slider, I-P4) pass. F8 (keyboard overlay) inconclusive. Hit-tests only, no real taps |

### C.6 Personas

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Engine unit personas (10 per country + 2 Other) | 32 | 32 | 100% | R3, R6: all `ok: true` |
| Browser personas, distinct (README-stu list) | 15 | 16 | 94% | R4: 19 build records (`R4-personas.jsonl`: 15 distinct personas plus one `template-mine` build; EG1, EG2 and AE2 twice). EG4 has no build record in R4 (built in R7b stu-4 R8) |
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

Where this report changes a source's rating, or a source gave no rating, the row says "rated here". Refuted, retracted and withdrawn items (UI-21, IOS-03, STU-14 among them) are in D.2.

**How to read the labels**
- **Automated verification:** an executed test asserted the behaviour. For pinned known-bug tests and green `it.fails` cases, this proves the **defect is present**, not fixed.
- **Manual verification required:** used for code-only items, and for runtime items that still need a human check (device, visual).
- **Native verification required:** needs a device. "Simulated" = browser plus fake Capacitor bridge.

**Fix status**
- **Fixed in PR #n (unit-verified):** a draft PR, not merged and not deployed. A test fails before the fix and passes after, and the 602 unit tests pass in two zones. No browser or device confirmation yet.
- **Partially fixed:** part of the defect is fixed on a PR (unit-verified) and the rest stays open; counted apart from fixed and open.
- **Open – needs owner decision:** a product call ("PC" in the title), or a council item.
- **Open – mockup first:** a UI, layout or copy change, under the project's mockup rule.
- **Open:** a code fix with one right answer, not yet made.

Platform: **Web** = browser on dev.buddget.app; **All** = shared logic.

| ID | Title | Sev | Platform | Persona | Evidence | Source files | Confidence | Verification label | Status | Fix status |
|---|---|---|---|---|---|---|---|---|---|---|
| ENG-21 | No-income user cannot complete the budget journey: the Studio income card needs ≥1; a spend-basis plan with income 0 can never be activated | P0 | All | no regular income | Path A (natural): R7b stu-7 E1, onboarding "no regular income" → Studio income card, Continue disabled at blank and 0, 0 plans built; the only workaround is a token income ≥ 1. Path B: R4 and R7b stu-4 R5 pinned, income 0, total 19,690, never activatable (EG8); reached only through the STU-02 opener skip | StudioPage.tsx:223-230; blocks.ts:93-96; reviewState.ts:57; income card min 1 | High | Automated verification | Confirmed at runtime (both paths) | Open – needs owner decision. #100 closes the STU-02 route to path B, so stu-4 R5 must be re-pointed to path A |
| ENG-01 | AI refinement may move any unlinked fixed obligation ±25%; repair puts the difference in Buffer | P1 (latent wrong-money risk) | All | renters, anyone with bills | The guard permits it: with the stubbed `rent-25` reply, Rent was lowered to 75% and kept (R4 and R7b stu-4 R7; R4 EG2 Rent 5,625 = 75% of 7,500); R3 ENG-01. Not observed with the real model: 0 of 1 (R4 R10, Rent unchanged at 3,431) | budgetAi.ts:132; validate.ts:111-116 | High (guard); trigger by the real model unproven | Automated verification | Confirmed at runtime (stubbed reply) | Open – needs owner decision |
| IOS-01 | iOS app: the NumberPad covers Continue, locks scroll, makes the page inert and has no Done key. On Studio pages a tap aimed at Continue types a digit; on the AddAccountSheet it only closes the pad | P1 | iOS app (native path) | every money question on iPhone, onboarding step 4 included | R8 F1 (run 7, both phones): onboarding step 4 Continue under the pad's "2" key; Studio income, rent and reopened income under "5"; page `inert`, `body{overflow:hidden}`, `doneKey: 0`. A tap aimed at Studio Continue on the SE hits "5" (hit-test). R8 F2: on the AddAccountSheet the scrim sits under "Add account", whose only handler is close. Owner report; lead-verification | NumberPad.tsx:83-84, 116, 124, 184-192; inertBackground.ts:4-22; numpadInset.ts (ModalShell only) | High (code + emulation, hit-test; no real tap) | Native verification required | Confirmed at runtime (WebKit emulation, simulated bridge) | Open – mockup first |
| IOS-02 | A prefilled amount cannot be changed: clearing snaps back to the saved value; on the pad, digits append, and the appended value is saved | P1 | All (worst in the iOS app) | anyone correcting an amount (reopen, Known sheet, line sheets, records prefill) | R8 F3 (pad: 8000 → 800 → 80 → 8 → 8000; typing 6500 → 80006500; **the draft saved income 80,006,500**); R8 F5 (LineSheet prefill 736 + one digit → 7367); R8 F4 (web: `fill('')` and select-all + Backspace snap back, typing appends) | ScreenStep.tsx:49, 101; flow.ts:102-104; NumberPad.tsx:44-61; LineSheet.tsx:74-75; CommitmentSheet.tsx:45 | High | Native verification required | Confirmed at runtime (emulation) | **Partially fixed**: PR #101 fixes the ScreenStep snap-back only (unit-verified). The pad append on Studio amounts, LineSheet and CommitmentSheet (code-only) and the 2-decimal no-op stay Open – mockup first. Web path needs a browser re-check after #101. Not counted as a fixed P1 |
| F-R6-1 | A debt answered with balance 0 and a payment above 0 is dropped from the plan (loan, family, student, card) | P1 (PR #99) | All | debtors who don't know or have no balance | R6 fuzz: 14 violations (N=300), 61 (N=1500); seeds 20461403, 20461413 | toFacts.ts `answeredDebts` | High | Automated verification | Confirmed by unit test | Fixed in PR #99 (unit-verified) |
| STU-03 | Reopening housing rent → own (mortgage) never asks the mortgage payment, so there is no housing line; the same for children after solo → family and debt kinds after no → yes | P1 | All | renter who corrects to owner | R4 and R7b stu-3 B2 pinned (no Mortgage line); R3 STU-03 | flow.ts:36, 198; toFacts.ts:69 | High | Automated verification | Confirmed at runtime | Fixed in PR #100 (unit-verified) |
| STU-02 | An opener reading that answers a later module moves the cursor past income, household and rent; the flow builds with no income | P1 | All | anyone whose description skips income | R7b stu-3 B11 verified: income 0, plan total 18,590 against a persona income of 10,000; R3 STU-02 | flow.ts:35-36, 80, 173; StudioPage.tsx:192-194 | High | Automated verification | Confirmed at runtime | Fixed in PR #100 (unit-verified) |
| STU-08 | Financed car plus a loan outside the debt intent: `carOverlap` is never asked, so the car payment and the loan minimum are both planned | P1 | All | car owner with a car loan (save/goal/mixed) | R7b stu-3 B12 (14 lines; car and loan both planned); R4 B12; R3 STU-08 | flow.ts:7-10; nodes.ts:60; derive.ts:50, 54; toFacts.ts:171, 181 | High | Automated verification | Confirmed at runtime | Fixed in PR #100 (unit-verified). Side effects: a financed car is still asked `carPayment`, then `carOverlap`=listed discards it (extra question, no browser check); STU-13; `carOverlap` not shown on reopen in the debt intent |
| STU-01 | Stake floor cuts follow-ups the comments say are never cut; lost answers drop or estimate obligations | P1 | All | long runs: kids, mortgage, several debts | R3 STU-01 and `cutAtEnd` (studentMin 147, familyMonthly 152, arrears 11, behind 3 at QA_N=200); R6 pin held. R7b I4 persona: no cut | types.ts:58; flow.ts:21, 41-45; toFacts.ts:169 | Medium (money effect code-read) | Automated verification | Confirmed by unit test | Fixed in PR #100 (unit-verified) |
| STU-07 | Remembered answers survive a parent change: an old partner share still halves a now-solo person's rent | P1 | All | returning user whose household changed | R7b stu-6 S7 holds; R3 STU-07 | derive.ts:31; flow.ts:216-224; studioPreview.ts:14; learnHooks.ts:43 | High | Automated verification | Confirmed at runtime | Fixed in PR #100 (unit-verified) |
| ENG-02 | `repairDraft` trims the Tax reserve first; a freelancer over income gets a balanced plan with tax silently cut | P1 | All | freelancer / business | R7b stu-4 R8 reproduced: EG4 engine reserve 900 → 0 in the draft (income 11,000, 3 lines, 8,500); R3 2,000 → 807 | engine.ts:341-342; validate.ts:34, 119-128 | High | Automated verification | Confirmed at runtime | Fixed in PR #99 (unit-verified). Repair now cuts everyday (70% floor), goals and the safety net instead; over income shows only when they cannot absorb it. Name-based match ("Tax reserve") |
| ENG-03 | Family support counted twice: everyday Family benchmark plus a "Family support" bill | P1 | All | supports family | R7b stu-4 R9 reproduced (EG9, income 15,000, 9 lines); R3 supports personas | benchmarks.ts:182; toFacts.ts:82, 102 | High | Automated verification | Confirmed at runtime | Fixed in PR #99 (unit-verified); name-based match ("Family support"). Not fixed: the double count when spending history also has remittances (factsFromStore.ts:39, D.3) |
| ENG-09 | (PC) Stated health costs are added on top of the everyday Health benchmark; a full cover zeroes the bill but keeps the benchmark | P1 (raised here: unit-confirmed double count, same class as ENG-03) | All | health costs | R3 ENG-09 (`it.fails` green) | toFacts.ts:108; engine.ts:152; benchmarks.ts:179 | High | Automated verification | Confirmed by unit test | Open – needs owner decision |
| ENG-11 | Company or family housing: opener utilities become a commitment even with a tracked Utilities bill (double count; the commitment also tracks no Utilities spend) | P1 (raised here: unit-confirmed double count, same class as ENG-03) | All | family/company housing | R3 ENG-11 (`it.fails` green, control case passes) | toFacts.ts:91-96; engine.ts:111, 141-144 | High | Automated verification | Confirmed by unit test | Open |
| ONB-01 | Onboarding goals (save, debt) are ignored: the studio always starts as "mixed" | P2 | All | anyone who picks a goal | R2b and R7a onb-5 H3 known-bug, passed | useOnboarding.ts:53; useBudgetTakeover.ts:34-39; StudioPage.tsx:78 | High | Automated verification | Confirmed at runtime | Open |
| ONB-02 | "Other" never sets or clears `profile.country`: a stale country stays, or the country is null (generic ratios even for EGP) | P2 | All | Other + any currency | R2b and R7a onb-1 B8; R7b P-USD, P-EGP | StepAbout.tsx:39; benchmarks.ts:133-137 | High | Automated verification | Confirmed at runtime | Open |
| ONB-03 | Custom payday: 32 shows 32 but saves 31; clearing the field keeps the old day invisibly (= UI-07) | P2 | All | custom payday | R2b and R7a onb-4 I5, I6 | StepIncome.tsx:139-140 | High | Automated verification | Confirmed at runtime | Open |
| ONB-06 | A double tap on the sheet's Add account taps through to "I'll add balances later": the reveal is skipped. The cause is layout, not speed: the sheet unmounts on save | P2 (product voice: fix before launch) | All (touch) | any | R2, R2b C9; R7a onb-3 C9a (dblclick) and **C9b (two emulated touch taps 150 ms apart)** | StepAccounts.tsx:73, 108; AddAccountSheet.tsx:270 | High in emulation | Manual verification required (phone; server row count) | Confirmed with emulated touch (CDP, desktop Chromium); phone not proven; row count not reached | Open |
| ONB-07 | SMS toggle shows "Done" and flips the native gate although `saveSmsToken` refused to store the ingest token (`issueIngestToken` ignores the refusal); iOS path the same | P2 (rated here) | Native | SMS users | R7a onb-8 N2 (`saveToken` absent, `setEnabled` present, "Done"); unit pin `smsTracker.onb07.qa.test.ts` 3/3 | smsTracker.ts:286-288, 312-318; useSmsTracking.ts:258-259 | High (code + simulation); field trigger needs a missing or invalid API base | Native verification required | Confirmed at runtime (simulated) | Open |
| ONB-08 | `/start` can stay blank indefinitely: `ready` waits for the flag and the first sync with no timeout and no fallback to `/flow`. Related to PERF-D2 and D5, not counted with them | P2 (rated here; product voice low-medium) | All | new users on slow or stalled sync | R7a onb-6 E2 (1 of 3: blank `<main>` on `/start` for 30 s; 2 of 2 passed on rerun; trigger undetermined, a harness route timeout is possible) | useOnboardingState.ts:21, 26; useFeatureFlag.ts; OnboardingRoute.tsx:16-18 | Medium | Automated verification | Confirmed at runtime (intermittent) | Open |
| F-R6-2 | A worst month under 0.5 rounds the income basis to 0 and switches the plan to spend basis with income 0 | P2 (PR #99) | All | variable income with a tiny worst month | R6 fuzz seed 20461694; probe: 0.49 → spend, 0.50 → income | engine.ts:88-90, 305 | High | Automated verification | Confirmed by unit test | Fixed in PR #99 (unit-verified): no longer flips to spend basis; still plans on an income of 1 |
| STU-04 | Company housing: "we add them as a bill" for utilities, but the engine never adds a utilities line | P2 | All | company housing | R4 and R7b stu-3 B4 pinned; R3 STU-04 | nodes.ts:38; engine.ts:95, 112; toFacts.ts:91-96 | High | Automated verification | Confirmed at runtime | Open |
| STU-09 | Back after a reopen silently undoes the reopen edit; after a resume there is no Back and no Build now until one card is answered | P2 | All | any | R4 and R7b stu-3 B3, B9 pinned | StudioPage.tsx:84, 187, 272, 448; ScreenStep.tsx:45 | High | Automated verification | Confirmed at runtime | Open |
| STU-11 | Leaving mid-build by browser back or full navigation still writes a "New budget · Draft" plan; `/budget-setup` then opens the Budget page. The in-app Flow tab does not | P2 | Web | any | R4 and R7b stu-3 B10; R7b stu-7 L-* matrix: 4 of 9 exits (started/hang × back/full navigation) | StudioPage.tsx:205-243 | High | Automated verification | Confirmed at runtime | Fixed in PR #101 (unit-verified), with limits (J.3): `beforeunload` aborts even if the unload is cancelled (stall risk); WebView `pagehide` on backgrounding unverified; a `pageshow` restart is a second paid AI call; `commitFlowEntities` records are still written before the await. Dev e2e confirmation needed (B10, L-*) |
| STU-OPENER | (PC) Mandatory opener: no skip until 12+ characters and one AI call | P2 | All | people who won't describe themselves | R4 and R7b stu-2 O1 | OpenerStep.tsx:16, 112-119 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| STU-05 | Declining the found bills keeps them in the plan; nothing re-asks | P2 | All | user with tracked bills | R7b stu-6 S5 ("QA gym bill" 450 still a line after "Not right"); R3 STU-05 | flow.ts:91; studioPreview.ts:22-28; engine.ts:127 | High | Automated verification | Confirmed at runtime | Open |
| STU-06 | Declining the tracked debts keeps the high-APR flag: investing is never offered, goalVsSafety fires | P2 | All | user with tracked debts | R7b-2 stu-6 S6; R3 STU-06 | flow.ts:85-89; derive.ts:71 | High | Automated verification | Confirmed at runtime | Open |
| STU-10 | The retirement question (and retirementAmount) is never asked of first-time users; returning users with remembered answers can be asked | P2 | All | first-time users | R3 0 of 5,600 walks; R6 107/107 only through returning-user profiles; lead-verification scope correction | nodes.ts:104-105; flow.ts:53-60; situationAi.ts:19; engine.ts:344, 413 | High | Automated verification | Confirmed by unit test | Open – needs owner decision |
| ENG-23 | Fixed costs ≥ income: every everyday line goes to 0 and is dropped, so the shown deficit understates the real one | P2 | All | rent stress, low income | lead-verification; R4 EG2-mixed, EG6; R4 and R7b stu-4 R4 (activation blocked) | engine.ts:240, 248-249 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| ENG-06 | (PC) Spend basis treats the 10% cushion as slack: safety net, retirement, payoff and investing are planned with no income | P2 | All | no income | R3 ENG-06; R4 EG8 | engine.ts:314, 366-413 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| ENG-04 | The model's risks replace the engine's; "exceeds your income" and debt warnings can vanish | P2 | All | any AI build | R3 ENG-04; R6 pin held | budgetAi.ts:144 | High | Automated verification | Confirmed by unit test | Open |
| ENG-05 | (PC) No income + Other or unknown country: zero everyday and utilities lines | P2 | All | Other, no income | R3 ENG-05 | benchmarks.ts:160, 166-169; engine.ts:249 | High | Automated verification | Confirmed by unit test | Open – needs owner decision |
| ENG-07 | (PC) Automatic zakat is 2.5% of all liquid savings with no nisab check | P2 | All | zakat payers | R3 ENG-07 | toFacts.ts:129 | High | Automated verification | Confirmed by unit test | Open – needs owner decision |
| UI-05 | Browser Back from the review or studio leaves `/budget-setup` for `/flow`; review marks are lost | P2 | Web (native back unverified) | any | R5 F1 × 40 records, all 20 variants | StudioPage.tsx; PlanFlow.tsx:64-65; useBudgetTakeover.ts:58-70 | High | Automated verification | Confirmed at runtime | Open |
| UI-02 | Unanswered yes/no follow-up radiogroup has no `tabindex=0` radio, so Tab cannot reach it | P2 | Web | keyboard / switch users | R5 F3 | QuestionControl.tsx:77; SegmentedControl.tsx | High | Automated verification | Confirmed at runtime | Open |
| R5-F9 | axe color-contrast (serious) on the Flow setup card eyebrow and chip, and a `.text-primary` link on the segment page, light theme | P2 | Web | low vision | R5 F9 | FlowSetupState.tsx; SegmentPage.tsx | High | Automated verification | Confirmed at runtime | Open – mockup first |
| IOS-05 | iOS app: in the review's LineSheet, Save is not rendered while the NumberPad is up (`display:none`) and the pad has no Done key, so the sheet looks like a dead end | P2 (rated here) | iOS app (native path) | anyone editing a plan line on iPhone | R8 F5 (run 7, I-N3, both phones; Save measured with a CSS locator); ios-scroll-prefill S2 | globals.css:745; ModalShell.tsx:274-280, 315; LineSheet.tsx:201 | High (code + emulation) | Native verification required | Confirmed at runtime (WebKit emulation, simulated bridge) | Open – mockup first |
| ENG-12 | Validation results (`ok`, `issues`) are never read: switcher and store activation have no over-income check | P2 | All | income changed after plan | engine.md §3 | validate.ts:143; BudgetPlanPage.tsx:273, 328; useFinanceStore.ts:1568 | Medium | Manual verification required | Code-only hypothesis | Open |
| ENG-13 | Repair's 70% everyday floor stacks on the engine floor: groceries, health and transport can drop to 49% | P2 | All | over income | engine.md | validate.ts:35; engine.ts:248 | High (code) | Manual verification required | Code-only hypothesis | Open |
| ENG-14 | Tracked non-card debt with no instalment gets minimum 0, with no "estimated" note | P2 (stays P2: code-only on the store path, no executed test; raise to P1 if a store-seeded test shows the 0 line) | All | tracked loans | engine.md | liveLinks.ts:145-150; factsFromStore.ts:195-197 | High (code) | Manual verification required | Code-only hypothesis | Open |
| ENG-15 | (PC) A single parent is counted as 2 adults | P2 | All | single parent | engine.md | benchmarks.ts:151; nodes.ts:47 | High (code) | Manual verification required | Code-only hypothesis | Open – needs owner decision |
| ENG-22 | (PC) Variable income planned on the slow month but measured against projected income: the plan reads as not balanced | P2 | All | variable income | engine.md; market-comparison P6 | engine.ts:86-91; blocks.ts:95-96; planView.ts:201-244 | Medium | Manual verification required | Code-only hypothesis | Open – needs owner decision |
| UI-03 | Stepper has no `role=spinbutton`, `aria-valuenow` or live region | P2 | All | screen-reader users | ui.md (static) | QuestionControl.tsx:85-98 | High (code) | Manual verification required (VoiceOver/TalkBack) | Code-only hypothesis | Open |
| PERF-D1 | Onboarding funnel loses all history older than today (daily rollup purges `app_analytics_events`). Re-rated P2 from perf.md's P1 | P2 | Server | admin / product | perf.md D1 | track.ts:6; 0141_retention.sql:45; 0161_admin_onboarding_funnel_safe.sql:4-8 | Medium | Blocked (live analytics query not run) | Code-only hypothesis | Open |
| PERF-D2 | `useFeatureFlag` caches a failed load for the session: a new account silently skips onboarding | P2 | All | new users on flaky networks | perf.md D2 | useFeatureFlag.ts:9-17; eligibility.ts:34; OnboardingRoute.tsx:16 | High (code) | Manual verification required | Code-only hypothesis | Open |
| PERF-D3 | Client abort or timeout does not stop the server AI call; Retry or re-entry makes a second paid call | P2 | Server | any build | perf.md D3 | StudioPage.tsx:45, 200-219; route.ts:57-62, 115 | High (code) | Manual verification required | Code-only hypothesis | Open |
| ONB-04 | SMS "Not now" leaves the Automate step, so the push card is never answered and the 30-day suppression is not stored (= UI-15) | P3 | Native | native users | R7a onb-8 N4-ios, N4-android (record assertions passed on both platforms; 12/12 after the revisions) | StepAutomate.tsx:60, 101 | High | Native verification required | Confirmed at runtime (simulated) | Open |
| ONB-05 | `onboarding_step_skip` is never emitted; skips report `step_complete` | P3 | All | funnel analytics | R2b and R7a onb-3 C2 | events.ts:6, 24 | High | Automated verification | Confirmed at runtime | Open |
| ONB-09 | iOS SMS "Not confirmed yet" state offers no action to reopen the setup guide | P3 (rated here) | iOS app | SMS users on iPhone | R7a onb-8 N9 (`finding`, passed) | not traced (Automate step) | Medium | Native verification required | Confirmed at runtime (simulated) | Open – mockup first |
| ONB-10 | Onboarding ignores the stored language and the `bdg-lang` cookie: Step 1's toggle stays on English; the app switches to Arabic only from `/flow` | P3 (rated here) | Web | Arabic users who set the language before onboarding | R5 §4 (all 10 `ar` variants measured English copy on S01-S06; `ui-evidence/375-light-ar-S01-empty.png`) | onboarding language source (not traced) | Medium | Manual verification required (observed by R5, not asserted) | Confirmed at runtime | Open |
| STU-OFFLINE | Offline hides the opener without marking it done; back online, its reading overwrites earlier answers | P3 | Web | offline start | R4 and R7b stu-2 O9 | StudioPage.tsx:332; flow.ts:168; conflicts.ts:43 | High | Automated verification | Confirmed at runtime | Open |
| STU-CHAT | (PC) Chat budget path is always "mixed": saveTarget, saveObstacle and debtExtra are unreachable | P3 | All | chat users | R4 E8; R7b E9 unchanged; R6 chatPlan 21/21 | chatPlan.ts:34-37 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| STU-12 | Opener description stepper clamp: a stated "dependents: 0" with household family becomes 1 (an extra dependant benchmark) | P3 (rated here) | All | family with no dependants described in the opener | R6 aiContracts "steppers round and clamp" (pinned, passed) | situationAi.ts:104-107 | High | Automated verification | Confirmed by unit test | Open |
| STU-13 | (PC) After the STU-08 fix, `carOverlap` = "paid off" is offered for a leased or financed car and drops the stated car payment | P3 | All | leased/financed car owners | Lead's post-fix fuzz on the integration branch: 2 of the 6 remaining `answered-amount-missing` cases (`carOverlap='paid_off'`); PR #100 body | nodes.ts (`carOverlap`); derive.ts | Medium | Automated verification | Confirmed by unit test | Open – needs owner decision |
| STU-15 | (PC) A defaulted rent frequency ("How often do you pay it? Monthly") is listed among the things Buddgy "picked up" from the opener, although the person never said it | P3 (rated here) | All | renters using the opener | R4 stu-2 O6 and stu-3 B11 (5 and 4 rows instead of 4 and 3; R4-studio.md calls it a product question); R7b O6 passes counting the row | situationAi.ts:15; conflicts.ts:17, 45 | High | Automated verification | Confirmed at runtime | Open – needs owner decision |
| R5-F2 | Opener example chip 363 px wide: horizontal page scroll at 320/375 en; chips cut at 390 | P3 | Web | en, small phones | R5 F2 | OptionChip.tsx:9; OpenerStep.tsx:99-104 | High | Automated verification | Confirmed at runtime | Open – mockup first |
| R5-F4 | AddLineSheet icon chips labelled with lucide slugs, in English in the Arabic UI (UI-14) | P3 | Web | screen-reader users | R5 F4 | AddLineSheet.tsx:152 | High | Automated verification | Confirmed at runtime | Open |
| R5-F5 | Review's fixed "Check N flagged" bar covers the last segment rows at 320/375; the Buddgy button overlaps the CTA (UI-20) | P3 | Web | small phones | R5 F5 (eye-checked at 320 and 375). R8 run 7 at a settled maximum scroll on the SE (375×667) found no overlap (last row 438 vs bar 455), so the 375 reading may be the smooth-scroll artefact; 320 and the orb overlap were not re-measured | PlanFlow.tsx:249; AIChatBubble.tsx:208 | Medium (320); low (375) | Manual verification required | Confirmed at runtime (R5, 320) | Open – mockup first |
| R5-F6 | Opener problem actions under the tab bar at 320-390 when scrolled to the end | P3 | Web | small phones | R5 F6 (metric only; the screenshot was taken at the top). R8 retracted the analogous SE reading as a smooth-scroll artefact (`globals.css:500`); main reserves 9rem for the tab bar (`AppShell.tsx:348`) | OpenerStep.tsx | Low | Manual verification required | Code-only hypothesis (metric only) | Open – mockup first |
| R5-F7 | Untranslated "Buddgy is offline" (also clipped) in `ar`; "Shopping" line name in Arabic segment page | P3 | Web | Arabic users | R5 F7 | studio offline copy; engine line names | Medium | Automated verification | Confirmed at runtime | Open – mockup first |
| R5-F8 | Hit areas under the 44 px rule: chips 40-43 px, segmented 36 px, header icons 36×36, sheet Close 32×32, cash "Balance today" 25 px wide | P3 | Web | touch users | R5 F8 | OptionChip.tsx; SegmentedControl.tsx; sheet headers | High | Automated verification | Confirmed at runtime | Open – mockup first |
| R5-F10 | The "BANK ACCOUNT" eyebrow on the accounts reveal is clipped at 320 ("BANK ACCO…"); "المصروفات اليومية" clipped on the review at 320 ar | P3 (rated here) | Web | small phones | R5 `textClipped` (4 + 2 records); eye-checked in `ui-evidence/320-light-en-S03-reveal.png` | onboarding reveal cells | High | Automated verification | Confirmed at runtime | Open – mockup first |
| R5-F11 | S08 chooser: the "Get out of debt" card sits under the tab bar at 320 | P3 (rated here) | Web | small phones | R5 `stickyCtaOverlap` (2 records, 320 en, metric only, not eye-checked; same smooth-scroll risk as R5-F6) | budget intent chooser | Low | Manual verification required | Code-only hypothesis (metric only) | Open – mockup first |
| ENG-08 | Third reason always says "smallest balance first", even with avalanche | P3 | All | debt | R3 ENG-08 | engine.ts:651-653 | High | Automated verification | Confirmed by unit test | Open – mockup first (copy) |
| ENG-10 | Self-employed "no tax reserve" risk fires after "already" or "not needed" | P3 | All | freelancer | R3 ENG-10 | toFacts.ts:56; engine.ts:612 | High | Automated verification | Confirmed by unit test | Open |
| IOS-04 | `/start` applies the top safe-area inset twice; the onboarding footer starts below the fold on notched iPhones | P3 | iOS app | notched iPhones | ios-scroll-prefill S4; R8 cannot show it (`env()` = 0 in emulation) | JourneyFrame.tsx:28; AppShell.tsx:348; ownsHeader.ts:6 | Medium | Native verification required | Code-only hypothesis | Open |
| ENG-16 | Goals-cap risk text states the total before the later halving and trims | P3 | All | goals | engine.md | engine.ts:334, 348-357 | High (code) | Manual verification required | Code-only hypothesis | Open – mockup first (copy) |
| ENG-17 | 36% debt-share copy says "extra saving waits"; code does not hold saving back | P3 | All | debt | engine.md; R7b P-debt40 shows the warning | engine.ts:604 | High (code) | Manual verification required | Code-only hypothesis | Open – mockup first (copy) |
| ENG-18 | `learned.safety` is recorded but never applied | P3 | All | returning | engine.md | learnHooks.ts:22 | High (code) | Manual verification required | Code-only hypothesis | Open |
| ENG-19 | (PC) Saving target counts Yearly costs as saving | P3 | All | annual costs | engine.md; market-comparison §1.3 | engine.ts:529 | High (code) | Manual verification required | Code-only hypothesis | Open – needs owner decision |
| ENG-20 | "Other" rationale copy reads "Typical General guidance …" | P3 | All | Other | engine.md | engine.ts:122, 261 | High (code) | Manual verification required | Code-only hypothesis | Open – mockup first (copy) |
| UI-04 | Range input lacks `aria-valuetext` | P3 | All | screen-reader users | ui.md | QuestionControl.tsx:107 | High (code) | Manual verification required | Code-only hypothesis | Open |
| UI-08 | Missing or just-deleted plan renders a blank PlanFlow | P3 | All | any | ui.md (S18 not run) | PlanFlow.tsx:71 | High (code) | Manual verification required | Code-only hypothesis | Open |
| UI-09 | Building screen has no close for up to 30 s; no `role=status` | P3 | All | any | ui.md | StudioPage.tsx:466-491 | Medium | Manual verification required | Code-only hypothesis | Open |
| UI-16 | Onboarding steps are not forms: Enter does not advance; Continue below the fold with the keyboard open | P3 | Native/Web | mobile | ui.md; ios-scroll-prefill S5; R8 F8 (overlay keyboard model: Continue below the visible area on steps 1 and 4 and in the Studio; shrink model fine; inconclusive) | StepAbout.tsx:62; JourneyFrame.tsx:50 | Medium | Native verification required | Code-only hypothesis | Open |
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
  - **Workaround:** enter a token income of at least 1, which enables Continue. A plan built that way was not observed in E1.
- **Path B, spend basis** (R4 and R7b stu-4 R5):
  1. Use an opener reading that skips income (STU-02). This is the only route by which the runs reached path B.
  2. Answer the remaining cards and build.
  - Result: the plan is saved with no `incomeOverride` and measured against projected income 0. It shows "Over income by …", Activate stays disabled, and the plan stays a draft (income 0, 12 lines, 19,690). It also holds savings lines (ENG-06).
- **Expected:** a person with no regular income can finish with a usable plan, or is given a clear path, for example adding income or a spend-based plan.
- **After PR #100:**
  - STU-02 can no longer skip the income question, so path B's known route closes (unit-verified).
  - The stu-4 R5 pin must be re-pointed to path A.
  - Path A remains.
- **Owner decision** (COUNCIL): allow 0 income, a spend-based plan, or a guided block.

**ENG-01 (P1): AI refinement may lower fixed obligations.** Fix status: Open – needs owner decision (lock fixed obligations, or use a smaller band).
- **Steps:** build a renter plan (Rent 7,500), with the `build` reply returning Rent −25% (the stubbed `rent-25` reply).
- **Actual:** the guard permits it. Rent is 5,625, and the 1,875 difference lands in the Buffer (R4 R7, R7b stu-4 R7).
- **Not observed with the real model:** 0 of 1 calls (R4 R10: Rent unchanged at 3,431 after the real refinement).
- **Why it stays P1:** a latent wrong-money risk. Nothing but the model's behaviour stops a 25% cut to rent or another fixed bill.

**IOS-01 (P1): the NumberPad blocks Continue in the iOS app.** Fix status: Open – mockup first.
- **Preconditions:** the iOS app. Money fields render as the in-app NumberPad (`AmountField.tsx` native branch).
- **Steps:** reach any money question, for example onboarding step 4 (income) or the Studio income or rent card. Tap the amount and type, then try to scroll to Continue or tap it.
- **Expected:** Continue is reachable while the pad is up, or a Done key closes the pad.
- **Actual** (R8 run 7, F1 and F2, WebKit emulation with a fake bridge, on both phones):
  - The pad has no Done key, `body` is scroll-locked, and the page is `inert`.
  - **Onboarding step 4:** Continue lies under the pad's "2" key.
  - **Studio income, rent and reopened income:** Continue lies under the "5" key. A tap aimed at Continue types a digit (on the SE it hits "5"), so it changes the amount instead of continuing.
  - **AddAccountSheet:** the centre of "Add account" is the pad's transparent scrim, whose only action is to close the pad. A tap there only closes the pad.
  - These come from hit-tests; the run made no real tap.
- **Consequence:** onboarding in the iOS app is blocked at step 4 unless the user finds the area above the pad that closes it.
- **Still needed:** a real iPhone SE and iPhone 15.

**IOS-02 (P1): a prefilled amount cannot be changed, and the wrong value is saved.** Fix status: partially fixed. The snap-back is fixed in #101 (unit-verified); the pad append is Open – mockup first. Not counted as a fixed P1.
- **Steps:**
  1. Reopen a Studio income of 8000 (from "I picked up" or the Known sheet → Change: income).
  2. Delete ×4, then type 6500.
- **Expected:** the field empties, then reads 6500, and 6500 is saved.
- **Actual** (R8 F3, pad):
  - Each Delete gives 800 → 80 → 8 → **8000**, because the empty field snaps back to the saved answer.
  - Typing 6500 then gives **80006500**.
  - **The draft saved an income of 80,006,500.**
- **Also seen:**
  - R8 F5, LineSheet: the prefill 736 plus one digit gives **7367**. Digits append and never replace.
  - R8 F4, web path: `fill('')` and select-all + Backspace snap back, and typed digits append.
- **After #101:**
  - A cleared ScreenStep field stays empty, with Continue disabled. That fixes the snap-back, and with it most of the web path (to re-check in a browser).
  - **Still open, mockup first:** the pad still appends digits to a prefilled value instead of replacing it, on reopened Studio amounts, the LineSheet and the CommitmentSheet prefill (`CommitmentSheet.tsx:45`, code-only). The 2-decimal no-op case is code-only.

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
  - A financed car is still asked `carPayment` in the life module. If `carOverlap` is then "listed", `carPaymentIsOwnDebt` turns false and that answer is discarded: an extra question, with no browser check.
  - New product question STU-13.
  - Reopening the car card in the debt intent no longer shows `carOverlap`; its answer is kept.

**STU-01 (P1): the stake floor drops obligation follow-ups.** Fixed in #100 (unit-verified).
- **Steps:** a long run (≥10, 14 or 18 answered screens) through to the debts module.
- **Expected:** unlocked follow-ups are asked (types.ts:58, flow.ts:21).
- **Actual:** they are cut. At QA_N=200: studentMin 147, familyMonthly 152, arrears 11, behind 3 (R3). A cut `cardPayFull` removes the card debt (code-read).
- **After #100:** every follow-up bypasses the floor, not only obligation follow-ups. Run length is bounded only by max ≤ 24 screens in `flow.test.ts` (J.2).

**STU-07 (P1): a stale remembered share halves the rent.** Fixed in #100 (unit-verified).
- **Steps:** a returning user with a remembered partnerRole = shares sets household = solo and rent X, then builds.
- **Expected:** Rent X.
- **Actual:** Rent X × 0.5 (R3 STU-07; R7b stu-6 S7 holds).
- **Old native clients** keep writing the stale keys (K.5).

**ENG-02 (P1): the tax reserve is trimmed by repair.** Fixed in #99 (unit-verified).
- **Steps:** a freelancer with tax set aside = not yet, rent + tax > the low month. Build.
- **Expected:** the tax is kept, and the plan shows over income.
- **Actual:** repair trims the Tax reserve first: 2,000 → 807 (R3), and 900 → 0 in the draft (R7b stu-4 R8).
- **After #99:**
  - The tax is never trimmed. Repair now takes the excess from everyday lines (down to their 70% floor), unlinked goals and the safety net.
  - "Over income" and the Activate block appear only when those lines cannot absorb the excess.
  - The match is by the line name "Tax reserve".

**ENG-03 (P1): family support is counted twice.** Fixed in #99 (unit-verified).
- **Steps:** supports others = yes, amount S. Build.
- **Expected:** one support line of S.
- **Actual:** a "Family support" bill S plus the everyday Family benchmark (R3; R7b stu-4 R9, EG9).
- **Still open:** support counted twice when spending history also has remittances (D.3). The fix matches the bill by its name "Family support".
- **The missing support lines in R4 are a harness effect.** In R4, test stu-4 R9 failed before its assertion: EG9's `supportsOthers` and `supportAmount` answers never reached the facts (R4-studio.md). R7b stu-4 R9 re-ran EG9 and showed the line. SA9 was not re-run, so its missing line is unverified (section E).

**ENG-09 and ENG-11 (P1, raised here): double counts.** Open (ENG-09 needs an owner decision).
- **ENG-09:** a stated out-of-pocket health cost becomes a "Health costs" bill on top of the everyday Health benchmark. With full cover, the bill is zeroed but the benchmark stays (R3 `it.fails`).
- **ENG-11:** under company or family housing, utilities described in the opener become a "Utilities" commitment even when a tracked Utilities bill exists. The commitment also tracks no Utilities spend (R3 `it.fails`, control case passes).
- **Why P1:** both are wrong money of the same kind as ENG-03, confirmed by an executed unit test. STU-01 and F-R6-1 are P1 on the same evidence class.
- **Not yet seen in a browser.**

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
| iOS "Not confirmed yet" missing | Onboarding marks SMS done when not verified | Refuted for the onboarding card. R7a onb-8 N9's finding (no action to reopen the iOS guide) is now registered as ONB-09 |
| Account double-tap "refuted by code" | Sheet unmounts before a second tap | The tap-through (ONB-06) is the real mechanism. Row count still not checked |
| Income double-tap | Duplicate income source | Not reproduced: R2b I12 |
| UI-10 | Activate dead after a failed activation, or double activation | Not reproduced: R4 R3; R7b T1/T2 after R7b-2: one build call, one plan |
| UI-17 (name) | 40-character name overflows titles at 320 | Not reproduced |
| R5 `slugAriaLabel` "buddget", `textClipped` step-1 heading, `stickyCtaOverlap` inside open sheets, skip-link 1×1 | Flags | False positives (R5 §2) |
| UI-21 (R8 old F5) | On iPhone SE the Studio Continue stays under the tab bar's Quick add even at the end of the page | **Retracted** (R8 final): both readings were taken mid-scroll (`html` is `scroll-smooth`, `globals.css:500`). At a settled maximum scroll, Continue is clear of Quick add; main reserves 9rem for the tab bar (`AppShell.tsx:348`). Removed from the register |
| R8 old F6, old F7 | Scroll stops short after sheets close; last segment row under the sticky CTA | **Retracted**: the same smooth-scroll artefact. Settled values in run 7: last row 438 vs bar 455 (SE), 623 vs 640 (iPhone 15); every `scrollsToBottom` check passes |
| R8 old A1 | Continue covered by a div | The cause is `disabled:pointer-events-none` (`buttonVariants.ts:6`), in every engine: a disabled button is not hit-testable, so the point resolves to its parent. Disabled CTAs are now reported as "disabled, hit test skipped". Not a defect |
| R8 old A2 | Sheet CTA outside the visible area | Harness: the spec reserved the 34 px home inset by hand while `env()` = 0, so no sheet ever lifts its footer. A device check (IOS-04, sheet footers) |
| "A tap on Continue only closes the pad" (Studio pages) | lead-verification, from code | Superseded by R8 run 7's hit-test: on Studio pages Continue lies under the pad's keys, so a tap types a digit (IOS-01). Tap-only-closes holds for the AddAccountSheet |
| IOS-03 | Stepper defaults (payday 25, dependents 1, goal months) can only be changed by ± taps | **Not a defect; UX note.** R8 F6 (I-P3 passed on both phones): `dependents` starts at 1, More moves it and the value is saved. Changing a far value takes many taps and there is no text entry; a mockup could add one. Removed from the register |
| STU-14 | Review double tap: the second tap of a double tap on the last card's Continue or "Good enough, build now" lands on "Check N flagged" or a segment | **Refuted / withdrawn**: R7b-2's reviewers withdrew it. It reproduced only with the instant stub (R7b stu-7 T1, T2 first pass); with a 2 s build the page sits on the Building screen (R7b-2). No data changes. Removed from the register |
| R7b stu-4 R4, stu-7 E1, T6, S6, N1, N2 | Test failures | Harness (reads without waits, setup flake, stub vs `setOffline`, walk stop, `untilBuilding` race); all passed after the fixes |
| Fuzz after the fixes: 4 `answered-amount-missing` with `carOverlap='listed'` | Car payment missing | Fuzz-rule false positive: the intended single count after the STU-08 fix. The rule needs `carOverlap` (expected test change) |
| R2/R2b harness failures and R4 O6, B11, R6, R8, R9 | Test failures | Harness or selector (R4-studio.md); all passed in R7a or R7b. R4 O6 and B11 also raised a product question, now STU-15 (defaulted rent frequency listed as "picked up") |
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
  - "Not sure" questions never met in R7b N1 and N2: mortgageYears, healthCost, bigSoonAmount, annualTotal. They may be STU-01-style cuts or unreached parents; recheck after #100;
  - STU-11 fix: a cancelled `beforeunload` still aborts the build, and the WebView may fire `pagehide` on backgrounding (J.3).
- **iOS** (ios-scroll-prefill.md; status after R8 run 7):
  - S2: now registered as IOS-05 (R8 F5);
  - P2 append: now confirmed (R8 F5, 736 → 7367) and part of IOS-02. The 2-decimal no-op case is still not reproduced;
  - S6: sheets cramped on SE (not measured);
  - S11: drag-to-dismiss of sheets and the pad likely dead in the app. R8 F1 confirmed that the pad root, scrim and handle compute `touch-action: pan-x pan-y` with the app CSS injected; the gesture outcome needs a device;
  - P4: the slider's web layer is OK (R8 F7, I-P4 passed); dragging the thumb needs a device;
  - S5: the OS keyboard overlays the in-flow CTA. R8 F8 is inconclusive: with the overlay model, Continue stays below the visible area; with the shrink model it is reachable;
  - CommitmentSheet prefill (`CommitmentSheet.tsx:45`): the pad append likely applies here too (code-only; IOS-02).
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

> Unchanged from rounds 1-4: round 5 added no market comparison. These are pre-fix plans. ENG-02, ENG-03 and STU-07/STU-08 are fixed on draft PRs (section J); ENG-09 and ENG-11 (double counts) are open. The missing EG9 support line was a harness effect (R4 test stu-4 R9 never reached the support answers; R7b re-ran EG9 and showed the line). The missing SA9 support line is **unverified** for the same reason: SA9 was not re-run.

From market-comparison.md, with the citations it uses: ME = market-eg.md, MA = market-ae.md, MS = market-sa.md. No new sources were added. Two caveats apply first:

- **R3 placeholder incomes are unrealistic** (market-comparison P1): EG median 18,000 against a Cairo median of about 9,000-10,000 (ME §1); EG freelancer 30,000 against a mean of about 11,000 (ME §6); AE and SA freelancers above their market ranges (MA §7 #4, MS §7 #4). R3 plans look healthier than the market allows. Re-run the R3 personas at market incomes before treating them as market findings.
- **EG2 income correction:** the R4 persona line records the persona constant (10,000). EG2-mixed actually walked with the onboarding income of **5,000** (stu-helpers.ts:550). market-comparison P9's "9,000 on a 10,000 income, 1,000 unassigned" should read: Rent 7,500 + Utilities 1,500 against 5,000, a deficit case. That is ENG-23, not unassigned money.

### E.1 Mathematical correctness (engine arithmetic)

- Every R4 plan sums exactly to its income, except EG8 (spend basis), EG2-mixed and EG6, which are deficit cases.
- All 32 R3 personas pass the invariants: deterministic, no negative or non-finite lines, Buffer = income − lines, fixed and minimum lines at face value, balanced or blocking `overAssigned`, and ±30% AI responses ignored (R3).
- The arithmetic defects are ENG-01, ENG-02, ENG-03, ENG-09, ENG-11, ENG-13 and STU-07/STU-08: the amounts add up but are the wrong amounts.

### E.2 Market accuracy (per persona and country)

Income basis column: **R3** = placeholder income, often above the market (caveat above; judge the balance only after a re-run at market income). **R4** = the persona line records the persona constant, which may differ from the plan's walked income (as for EG2); the line amounts are the plan's own.

| Country | Persona (run) | Income basis | Realistic | Too low | Too high / insufficient evidence |
|---|---|---|---|---|---|
| EG | EG1 low-income renter (R4) | R4 persona constant | rent only as a shared flat (ME §2) | groceries 719 vs very basic ~1,440 / lean ~2,700 (ME §3); transport 246 vs 600-1,300; phone 62 | utilities 1,500 vs 500-900 (ME §3) |
| EG | EG5 family, two at school (R4) | R4 persona constant | rent 9,000 (ME §2, §6) | groceries 377 for four (vs about 10,800+ lean); transport 45; health 60 | utilities 3,000 vs 1,500-2,300; school: insufficient evidence |
| EG | Freelancer (R3) | R3 placeholder 30,000 vs market mean ~11,000 (2.7x) | rent 6,000 | groceries 1,295; taxi transport 907 vs 2,600-4,400 | utilities 1,500; tax: insufficient evidence |
| EG | EG8 no income (R4) | 0 (spend basis) | rent, groceries, transport within market | — | utilities high; dining, shopping and savings far too high for zero income |
| AE | Low-income renter (R3) | R3 placeholder 5,000 vs 3,800 (slightly high) | groceries 595, transport 275 (MA S11), dining, phone | rent 1,500 only if shared (MA S1, S2) | health 229 vs employer-paid EBP 44-67 (MA S15) |
| AE | AE5 family, Abu Dhabi (R4) | R4 persona constant | rent 8,667 (MA S1), school 8,830 (MA §4) | groceries 1,929 (marginal), transport if a car, phone | utilities: Abu Dhabi tariff unavailable (MA S25) |
| AE | AE7 several debts (R4) | R4 persona constant | rent 5,417 (MA S3), groceries | utilities 450 vs 950-1,300 all-in; transport if a car | debt amounts unsourced; the market persona's car loan is absent |
| AE | Freelancer (R3) | R3 placeholder 20,000, above the 4,000-18,000 range | rent, groceries, utilities (winter), mixed transport | safety net 118 | tax reserve 900 with no UAE personal income tax (MA §2) |
| SA | SA9 supports family (R4) | R4 persona constant | rent, groceries, utilities without internet, transport, health (MS S3, S6, S7, S15, S20) | support line absent (persona about 1,500): **unverified**, the R4 walk never reached the support answers (stu-4 R9 harness) and SA9 was not re-run | safety net 28% (would change once support is planned) |
| SA | SA5 family, Jeddah (R4) | R4 persona constant | rent, utilities, school (MS S8, S19) | groceries 1,034 for four vs 2,080-2,880 (MS S3); transport if a car | car finance not entered |
| SA | SA7 several debts (R4) | R4 persona constant | rent, groceries, car instalment 1,431 (MS S17) | — | card and loan amounts are unsourced test values |
| SA | Freelancer (R3) | R3 placeholder 16,000, above the 6,000-14,000 range | rent, groceries, utilities | ride-hail transport 592 vs about 800; health if self-insured | tax reserve: no KSA source |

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
- Support obligations were doubled (ENG-03, fixed on #99). The missing lines in R4 (EG9, SA9) trace to the R4 walk not reaching the support answers: EG9 showed the line in R7b; SA9 is unverified.
- Stated health costs and opener utilities can be doubled (ENG-09, ENG-11).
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
- Fix the support double count (ENG-03, on #99) and the health and utilities double counts (ENG-09, ENG-11); re-run SA9 to settle the missing support line.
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

Campaign window: **opened 2026-11-30 07:14:52 UTC.** The lead's latest project-level check covers **07:14:52 → 14:23:41 UTC**. R9b was still running at 14:23, so the window is not closed and the final cleanup check is pending. Every check is count-only, on live project `tzioppxwsljhlglyducm`.

What each email check proves:
- **`email_log`** proves that no mail went to a real recipient. It does not log sends to reserved domains (`send.ts:68` returns before logging), so it cannot see mail addressed to `@buddget-qa.test`.
- **The edge logs** prove that no email-capable auth call was made by anyone on the project, synthetic users included.

### G.1 Rounds 1-4 (from SAFETY.md, checked from the lead session at 10:48:39 UTC)

| Requirement | Result | Method |
|---|---|---|
| Emails logged through Resend (real recipients) | **0** (to 10:48:39) | `select count(*) from public.email_log where created_at >= '2026-11-30 07:14:52+00'` = 0; reserved-domain sends are not logged (`send.ts:68`) |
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

### G.2 Round 5, project level (lead check at 14:23:41 UTC)

These figures come from the lead's own count-only check of the whole window. They are not copied from SAFETY.md, which still records the 10:48:39 check.

| Requirement | Result (07:14:52 → 14:23:41 UTC) |
|---|---|
| `email_log` rows in the window | **0** |
| Edge-log auth requests | **7,056**, with **0** to `/otp`, `/recover`, `/signup`, `/resend` or `/magiclink`, and **0** to `generate_link` |
| Campaign synthetic users still present | **1** at 14:23. The R9b sweep was running and owns it. The final cleanup check is pending |
| Pre-campaign synthetic user | 1, still present (owner to delete) |

### G.3 Round 5, per runner (from each run report)

| Run | Users created | Max at once | Left (`--check-mine`) | Guard / email-endpoint hits | Real AI calls |
|---|---|---|---|---|---|
| R6 | 0 (pure unit) | — | — | — | 0 |
| R7a | **125** per the ledger. Its itemised parts sum to 123: 87 in the first run, plus onb-7 2, onb-8 12 + 12 and ios-1 10 | this runner 1; **project-wide 3, then 4** | 0 | 0; grep gate empty | 0 |
| R7b | **103** (96 in the full job + 7 in R7b-2) | 1 (115 samples) | 0 | 0; grep gate empty | 0 |
| R8 | **not stated** in R8-ios.md (seven runs of the 10-test spec on 2 phones, probes, 1 aborted out-of-scope test) | 1, but **2** for a time in run 6 | 0 | 0 on the round-4 guard; grep gate empty | 0 |
| R9 | 0 (blocked) | — | 0 | — | 0 |

**Round-5 exceptions, stated plainly**
- **The project-wide limit was exceeded.** R7a sampled every `qa-e2e-*` user on the project and saw peaks of **3** (first run) and **4** (reruns). **4 exceeds the stated ≤ 3 across runners.** The pre-campaign user accounts for one of them, and R7a's brief applied its "more than 2 at once" rule per runner, so its own stop rule did not fire. Neither point changes the fact that the stated limit was passed. The owner is to confirm whether the limit counts the baseline user. Future briefs should say "≤ 1 per runner, ≤ N project-wide, excluding the baseline user".
- **R8 peak of 2.** In run 6, one test's user creation collided (`email_exists`), and that user stayed until `cleanup.ts --mine` removed it.
- **One R8 test ran outside the round-4 guard.** The unfiltered first start ran 1 test from `round2/ios-sms-settings.spec.ts`. Only the pre-run grep gate covered it, not `round4/guard.ts`. It was stopped with SIGINT, its user was cleaned, and `--check-mine` returned 0. The config now limits `testMatch` to `round4/ios-*`. The project-level edge-log count above shows no email-capable call in the window.
- **Still to do at window close (lead):**
  - re-run the four counts;
  - confirm 0 campaign users left after R9b;
  - set the campaign user total. Rounds 1-4 created 180. Round 5 created at least 228 (125 + 103), plus R8's unstated number and R9b.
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
- **iPhone WebKit emulation:** R8 run 7, 3/7/0 per phone. F1-F5 are confirmed as soft findings (IOS-01, IOS-02, IOS-05).
- **UI sweep:** R5 F1 to F4 and F7 to F9, plus the "BANK ACCOUNT" clip (R5-F10).
- **Regression:** R1, 573 tests in two zones. The integration branch ran 602 in two zones.
- **Fixes:** ENG-02, ENG-03, F-R6-1, F-R6-2, STU-01, 02, 03, 07, 08, STU-11 and IOS-02 (snap-back half only). Each has a red-then-green unit test (section J). There is **no browser or device confirmation** of any fix.

**Manual verification required**
- ONB-06 on a real phone, with the server row count after the double tap.
- R5 F5 (orb over the CTA, 320 px), F6 and F11.
- All code-only items in D: ENG-12 to 20 and 22, UI-03, UI-04, UI-08, UI-09, PERF-D2 to D7.
- The S03/S04 reveal and S14 states, which the sweep mis-captured.

**Native verification required**
- iOS app: IOS-01, IOS-02 (the #101 fix, the pad append and the 2-decimal no-op), IOS-05 and IOS-04 on iPhone SE and iPhone 15.
- The keyboard overlay (R8 F8, inconclusive in emulation), UI-16, pad and sheet swipe-to-dismiss (S11), and dragging the slider thumb (P4).
- The Automate step on a real OS: ONB-04, ONB-07, ONB-09, UI-16, UI-18 and UI-19.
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
  - pad gestures;
  - a real tap on a covered CTA (R8 used hit-tests).
- **Round-5 UI sweep** (R9): the Arabic onboarding screens as a visual sweep, the slider at 320-430 by drag, and S10, S16 and S18.
- **The fixes in a browser:**
  - the inverted pins for STU-02/03/07/08 (stu-3, stu-6);
  - ENG-02/03 (stu-4 R8, R9);
  - STU-11 (stu-3 B10, stu-7 L-*);
  - IOS-02 (ios-1 I-P1/I-P2, I-N2, device).
- **The fixes against the full gate:** lint, `npm run verify`, and an enumerate run-length comparison for PR #100.
- **Real Gemini quality:** 2 calls in the campaign.
- **The deployment alias:** dev.buddget.app → `7e3fb65b` was read only through GitHub deployments.
- **Performance:** no load or latency measurement.

---

## I. Release readiness verdict

**Not ready**, both as deployed (`7e3fb65b`) and with PRs #99-#101 merged.

Passing tests are not the basis for this verdict. Most passing studio tests pin today's defective behaviour, and the fixes have only unit evidence.

**Evidence against release:**

1. **A core journey is blocked (P0), and the fix needs an owner decision.**
   - A person who says "I don't have regular income" in onboarding cannot get past the Studio income card unless they type a token income of at least 1 (R7b stu-7 E1).
   - A no-income spend-basis plan can never be activated (R4 and R7b stu-4 R5).
2. **In the iOS app, onboarding and every Studio money question are blocked by IOS-01.**
   - On onboarding step 4, Continue lies under the pad's "2" key.
   - On Studio pages, a tap aimed at Continue types a digit.
   - The page is inert and scroll-locked, and there is no Done key (R8 F1, F2; owner report).
   - Mockup first.
3. **P1 money defects are still open after the fixes.**
   - IOS-02: wrong money is persisted. The draft saved an income of 80,006,500 (R8 F3). #101 fixes only the snap-back; the pad append (LineSheet 736 → 7367, the CommitmentSheet prefill) remains.
   - ENG-01: the guard lets AI lower fixed obligations by up to 25% (stub only; 0 of 1 real calls). Owner decision.
   - ENG-09 and ENG-11: double counts, confirmed by unit test.
4. **The eight P1 fixes are unit-verified only.**
   - Lint, `npm run verify`, the browser pins on dev and a device check have not run.
   - PR #100 lets every follow-up bypass the stake floor (regression risk, J.2).
   - PR #100 also introduces a product question (STU-13), an extra question for financed cars (STU-08 fix) and a reopen side effect.
5. **Financial suitability is weak** for the low and median incomes the market files describe (section E: ENG-23, groceries below the floors, Egypt utilities).
6. **Large parts are unverified:** everything on a device, and the round-5 UI sweep.

**What would move the budget builder to "Ready with known non-blocking issues":**
- the owner decides ENG-21, ENG-01 and ENG-09, and those decisions are implemented with tests;
- ENG-11 (open P1 double count) is fixed with a test;
- IOS-01, IOS-05 and the IOS-02 pad half are fixed through a mockup and confirmed on an iPhone;
- PRs #99-#101 pass the merge gate (K.1), including the run-length comparison;
- the browser pins for the fixed ids are inverted to plain assertions and pass on dev (section K);
- ONB-06 is fixed and confirmed on a phone;
- R9b runs.

**The onboarding web journey alone** is close to "Ready with known non-blocking issues":
- R7a passed 60 of 62 on onb-1..6, and onb-7 and onb-8 passed 14 of 14 after the revisions.
- ONB-06 should be fixed first (product voice), and ONB-07 and ONB-08 are P2.
- It hands off directly into the builder.

This applies to the web only. In the iOS app, onboarding step 4 is blocked by IOS-01.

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
- The diff touches only `src/lib/budget/**`, `learnHooks.ts`, `studioPreview.ts` and two Studio components, plus tests. There is no migration and no `src/lib/store` or `supabase/` change (`git diff --stat`, 17 distinct files; `flow/toFacts.ts` is in both #99 and #100).

**Campaign tests on the integration branch** (lead):
- The 7 pins ENG-02, ENG-03, STU-01, STU-02, STU-03, STU-07 and STU-08 now fail as intended: the defect is gone, so the pin must be inverted.
- The fuzz rule `answered-amount-missing` leaves 6 cases, all car-payment cases:
  - 4 with `carOverlap='listed'`. These are the intended single count, so the fuzz rule is a false positive after the STU-08 fix.
  - 2 with `carOverlap='paid_off'` on a leased or financed car. These drop the stated payment: a new P3 product question, STU-13.
- The check-predicate test needs `carOverlap` added (expected).

**Not run on the fixes:**
- lint and `npm run verify`;
- an enumerate run-length comparison before and after #100;
- the dev e2e suites (browser pins), R9b and the device checks.

### J.1 PR #99 `claude/fix-engine-qa-1130`: engine (4 commits)

| Bug | Sev | Root cause | Fix | Regression test |
|---|---|---|---|---|
| ENG-02 | P1 | `repairDraft` trims "grow" lines first, and the Tax reserve was among them (`validate.ts:34`) | The Tax reserve is excluded from the trim order, so it is never trimmed (`validate.ts`) | `validate.test.ts` (`5a9df586`) |
| F-R6-1 | P1 | `answeredDebts` (`toFacts.ts`) kept a debt only with a balance > 0, so a 0 balance dropped a positive payment | A debt is kept when either its balance or its payment is above 0 | `toFacts.test.ts` (`43134e4b`) |
| ENG-03 | P1 | A stated support amount became a "Family support" bill, and `supportsOthers` also added the typical support inside everyday Family (`benchmarks.ts:182`) | `sizeEveryday` (`engine.ts`) computes the everyday benchmark without `supportsOthers` when a "Family support" bill exists | `engine.test.ts`, with a control case (`afe12cd6`) |
| F-R6-2 | P2 | `incomeBasis` returned `Math.round(min(floor, income))`, so a worst month under 0.5 became 0 and `engine.ts:305` switched to spend basis | A positive basis is at least 1 | `engine.test.ts` (`3b96f6ac`) |

**Fix limits (from the diff):**
- **ENG-02:** repair still trims the other lines in order: grow savings, then everyday lines down to their 70% floor (stacking on the engine floor, ENG-13), then unlinked goals, then the safety net. An over-income draft shows "over income" (and Activate stays blocked) only when those lines cannot absorb the excess. So the tax is kept, but the cut moves to food, goals and the net.
- **ENG-02 and ENG-03:** both match lines by display name (`l.name !== 'Tax reserve'`, `c.name === 'Family support'`). A renamed or translated line, or an AI-renamed one, would slip through. A stable line key would be safer.
- **F-R6-2:** the plan no longer flips to the spend basis, but it still plans on an income of 1. A worst month between 0.5 and 1 on a large income is also planned on 1 (D.3).
- **Left open:** support counted twice when spending history has remittances (`factsFromStore.ts:39`).

### J.2 PR #100 `claude/fix-studio-flow-qa-1130`: question flow (6 commits, tests in `flow.test.ts`)

| Bug | Sev | Root cause | Fix |
|---|---|---|---|
| STU-01 | P1 | The stake floor applied to every pending question, follow-ups included | Only standard questions face the floor: `worthAsking` is now `x.tier !== 'std' \|\| …` (`f4373118`) |
| STU-02 | P1 | A question counted as "passed" once its module index was behind the cursor; an opener answer advanced the cursor past unvisited modules | Only standard questions are ever passed, and accepting a description keeps the cursor (`099fcd04`) |
| STU-08 | P1 | `carOverlap` was asked only inside the debt intent's flow order | `carOverlap` is a check asked once life and debts are done; `carPaymentIsOwnDebt` decides (`2b5440ae`) |
| STU-03 | P1 | Follow-ups unlocked by a changed answer were dropped once the cursor had passed their module | Follow-ups are no longer dropped by the cursor: mortgage after rent → own, children after solo → family, debt kinds after no → yes (`6805a6cc`) |
| STU-07 | P1 | `pruneInapplicable` cleared answers but not remembered `known` values; the build profile used them | Known values are pruned too; `rememberedFor` filters the build profile against the last build's answers (`5484f05f`, `9d2cb6e5`; `studioPreview.ts`, `learnHooks.ts`) |

**Regression risk (W9):**
- **Follow-ups bypass the stake floor.** Every follow-up, not only the obligation follow-ups the comments promised, now bypasses the stake floor.
- **Earlier follow-ups can return.** Follow-ups in earlier modules are no longer "passed", so after an opener or a reopen they can come back.
- **The only length bound is one unit test.** `flow.test.ts:327` asserts max ≤ 24 screens per run. Nothing compares run lengths before and after.
- **Gate item.** Add an `enumerate.qa.test.ts` run-length comparison (mean, p95 and max screens per intent and profile, `main` against the integration branch) to the merge gate (K.1).
- **`recordBuild` passes a hard-coded `'mixed'` intent to `rememberedFor`. Harmlessness is unconfirmed; it is a gate item.**
  - `before` and `after` are evaluated under the same intent, and the read path (`studioFacts`) uses the real intent.
  - But several `when` predicates in `nodes.ts` read the intent, for example `isDebtor` and `wantsGoal` (`intent === X || answer`), `debtExtra` and `saveTarget`.
  - Under `'mixed'` such a predicate can be true before and false after where, under the real goal or debt intent, it stays true. A remembered value would then be forgotten that the real run still uses (over-pruning).
  - The reverse case (under-pruning) is also possible.
  - The gate needs unit cases for a goal run and a debt run that compare what `recordBuild` keeps with what `studioFacts` keeps under the real intent.

**Side effects and questions:**
- **STU-08 fix, extra question.** In the save, goal and mixed intents, a financed car is still asked `carPayment` in the life module, before debts. If a loan is then listed and `carOverlap` = "listed", `carPaymentIsOwnDebt` turns false and the answered payment is discarded. That is one question asked for nothing. It has no browser check.
- **Reopen in the debt intent.** Reopening the car card no longer shows `carOverlap`: checks are skipped on reopen, and the answer is kept.
- **STU-13:** "paid off" is offered for leased cars and drops the stated payment.
- **stu-4 R5 must be re-pointed.** The ENG-21 path-B pin reached its income-0 plan only through the STU-02 skip, which #100 removes.

### J.3 PR #101 `claude/fix-studio-ui-behaviour-qa-1130`: Studio behaviour (2 fixes + 1 test commit; no visual or copy change)

| Bug | Sev | Root cause | Fix | Test | Unverified |
|---|---|---|---|---|---|
| STU-11 | P2 | A dying page runs no React cleanup, and the torn-down AI request looked like an outage, so the fallback wrote the draft | The build cancels on `beforeunload`/`pagehide` and restarts on `pageshow` (`efc5268f`) | `StudioPage.leave.test.ts` | Browser: stu-3 B10 and the stu-7 L-* back and full-navigation exits on dev |
| IOS-02 (snap-back half) | P1 | `ScreenStep.tsx:49` fell back to `defaultFor` (the saved answer) when the field was cleared | A cleared field stays empty with Continue disabled (`8a333d52`, `887e55d4`) | `ScreenStep.clear.test.ts` | iPhone; ios-1 I-P1/I-P2/I-N2 on dev. The pad append is not fixed (mockup first) |

**STU-11 fix limits (from the diff):**
- **A cancelled leave still kills the build.** `beforeunload` runs `leave()` even when the unload is then cancelled. The build is aborted and the page stays on "Building" with no plan. No build error is set after `leave()`, so no Retry appears; only a later `pageshow` restarts it. The page can stall.
- **The WebView backgrounding path is unverified.** On iOS and Android, `pagehide` may fire when the app goes to the background, which would also cancel a running build.
- **A restart costs a second paid AI call.** `pageshow` → `setAttempt` starts a new build, with a second `/api/budget/ai` call (PERF-D3).
- **Records are still written before the await.** `commitFlowEntities` writes the income, debt, goal and savings records, and `commit()` saves them, before the awaited refinement. Leaving mid-build therefore no longer writes a plan, but it can still leave those records.

**IOS-02 status.** #101 fixes only the ScreenStep snap-back:
- **Still open, mockup first:** the pad append (`NumberPad.tsx:60`) on reopened Studio amounts, the LineSheet (736 → 7367, R8 F5), the CommitmentSheet prefill (`CommitmentSheet.tsx:45`, code-only) and the 2-decimal no-op.
- **The web path** (R8 F4) should be fine once a cleared field stays empty, because typing then enters a new value. It has not been re-run in a browser.

IOS-02 is therefore **partially fixed** and is not counted as a fixed P1.

### J.4 Not fixed tonight (by design)

- **Owner decision (15 open items):**
  - ENG-21: what a no-income budget is;
  - ENG-01: lock fixed obligations, or use a smaller band;
  - ENG-09: whether stated health costs replace the Health benchmark;
  - STU-10, ENG-23, ENG-05, ENG-06, ENG-07, ENG-15, ENG-19, ENG-22 and the country benchmarks;
  - STU-OPENER, STU-CHAT, STU-13 and STU-15.
- **Mockup first (16 open items, plus the IOS-02 pad half):**
  - IOS-01, IOS-05, R5-F9;
  - the P3 UI and copy items: R5-F2, F5, F6, F7, F8, F10 and F11, ENG-08, 16, 17 and 20, UI-18, ONB-09.
- **Open, with one right answer but not in the council list (39):**
  - ONB-06 (product voice: before launch);
  - ONB-07, ONB-08, ONB-10;
  - ENG-11 (P1);
  - the remaining engine and studio P2s and P3s.

**Found / fixed / open:** 81 confirmed or hypothesised defects in the register (1 P0, 13 P1, 32 P2, 35 P3):
- **10 fixed** on draft PRs (unit-verified): 8 P1 and 2 P2.
- **1 partially fixed:** IOS-02.
- **70 open:** 15 owner decisions, 16 mockup first and 39 open.

"No bugs left" is not a reachable state (council premise check).

---

## K. Release plan (draft; the lead will refine)

1. **Merge gate, before any merge.** On the integration branch, at the campaign branch's harness HEAD (`b06bc3d4` or later):
   - **Run `npm run verify`** (lint, types, tests in Cairo and New York, migration check, audit, build).
   - **Run the campaign `.qa` suites with every flipped pin updated to the correct value**, not just un-pinned:
     - `engine.invariants.qa.test.ts` (ENG-02, ENG-03);
     - `enumerate.qa.test.ts` (STU-01, STU-02, STU-03, STU-07, STU-08), with `carOverlap` added to its checks;
     - `answerFuzz` at N=300 and N=1500, with the rule allowance for `carOverlap='listed'` (the single count is intended);
     - `aiContracts` and `chatPlan`.
   - **Compare enumerate run lengths before and after #100** (J.2). The current bound is max ≤ 24 screens in `flow.test.ts`.
   - **Add goal-intent and debt-intent unit cases for `recordBuild`'s hard-coded `'mixed'`** (J.2), and fix it if they disagree with the read path.
   - **Flip the browser `known-bug` pins for the fixed ids into plain assertions:** stu-3 B2/B11/B12, stu-4 R8/R9, stu-6 S7, stu-3 B10, the stu-7 L-* back and full-navigation rows, and ios-1 I-P1/I-P2/I-N2 (snap-back only; the pad append stays pinned).
   - **Re-point stu-4 R5** (the ENG-21 pin) to the natural path (stu-7 E1). After #100 it can no longer reach its income-0 plan through the STU-02 skip.
2. **Dev testing (owner's word; dev shares the live DB, so only `qa-e2e-*` users, with a cleanup check).**
   - **Use the merged harness.** The out-of-branch spec and harness fixes from the runners are now merged into the campaign branch (the lead merged `qa-report/r7a-onboarding`, `r7b-studio`, `r8-ios`, `r9-ui` and `r9b-ui` at `b06bc3d4`; `fade455` and `c199ca82` are ancestors). Dev runs must use that HEAD or later, or they will re-hit the fixed harness failures.
   - **Fast-forward `dev`** to the integration branch, and confirm the deployed SHA equals `dev` HEAD.
   - **Then run, in order:**
     1. R7b stu-3, stu-4, stu-6 and stu-7 with the inverted pins (STU-02/03/07/08, ENG-02/03, STU-11);
     2. R7a onb-1..8 as a regression;
     3. R9b, the UI sweep;
     4. ios-1 under WebKit (`testMatch` limited to `round4/ios-*`).
   - **Re-check the window safety counts after the runs,** with a project-wide user cap stated explicitly (section G).
3. **Main → web live.** The owner merges #99-#101 to `main`. Vercel serves the web app at once, so every web user gets the new engine and flow on the next load.
4. **Native build, after owner approval only.**
   - Run `bash scripts/native-release.sh` locally, which builds both platforms.
   - Then do the device checks: IOS-02, IOS-01 and IOS-05 (after their mockup fixes), ONB-06, ONB-07, IOS-04, the Automate step and back navigation.
5. **Native builds already submitted, and old native clients.**
   - **Decision needed now, for the submitted builds** (iOS 160 in App Store review, the Play closed test). They embed today's bundle, so they carry ENG-21, IOS-01 (onboarding step 4 blocked in the iOS app) and IOS-02 (wrong money saved). Recommendation:
     - set iOS 160 to manual release and do not release it;
     - do not promote the Play closed test to wider tracks until a fixed build exists;
     - decide the forced-update gate now, so the fixed build can require it.
   - **Old clients write stale remembered answers.** Old native clients keep writing stale `budgetProfile` keys through `recordBuild` (no `rememberedFor` filter). STU-07 therefore recurs for anyone who builds on an old client. New clients filter those keys at read time (`studioFacts` → `rememberedFor`), so the effect is limited to plans built on old clients.
   - **Engines differ across devices.** A person with the app and the web gets different questions (STU-01/02/03/08) and different plans (ENG-02/03, F-R6-1/2) depending on the device. The shared rows are compatible: the fixes add no migration and change no table or stored-type file.
   - **The native route must stay backward compatible.** Native bundles call the production `/api/budget/ai`, so any change to that route must stay compatible with the old clients. No PR in this set changes it.
   - **To confirm before merge:**
     - `carOverlap` answers and the pruned `known` values round-trip through sync and the remembered `budgetProfile` without breaking old clients;
     - a draft built by an old client still opens in the new review.
6. **Owner decisions in parallel:**
   - ENG-21, ENG-01, ENG-09, STU-13, STU-15 and STU-10/ENG-23;
   - the mockups for IOS-01, IOS-05 and the IOS-02 pad append;
   - the project-wide synthetic-user cap (G.3).

---

## Review log (W9 independent review, applied 2026-11-30)

The reviewer's 25 corrections were checked against the run reports, discovery files and PR diffs. All 25 were applied, two of them (3 and 9) with qualifications. Where the evidence qualified a correction, the note says how.

| # | Correction | Applied | Note |
|---|---|---|---|
| 1 | Use final R8 (run 7); remove UI-21; fix the A1 explanation | Yes | R8 run 7: 3/7/0 per phone, 14 soft findings. UI-21 (old F5), old F6 and old F7 are smooth-scroll artefacts, listed in D.2. The R8 finding numbers changed: F5 is now the LineSheet, F6 IOS-03, F7 the slider, F8 the keyboard. Citations were updated in R5-F5, UI-16, IOS-04, C.5 and D.3 |
| 2 | IOS-01 mechanism | Yes | Taken from R8 run 7's hit-test. It supersedes lead-verification's "a tap only closes the pad" for Studio pages. The run made no real tap |
| 3 | IOS-02 open, snap-back half fixed | Yes | The web "append" (R8 F4) is normal typing once a cleared field stays empty under #101. So it is recorded as needing a browser re-check, not as a remaining defect. The LineSheet append is from R8 F5. The CommitmentSheet prefill is code-only (ios-scroll-prefill P2) |
| 4 | Register S2; IOS-03 to a UX note | Yes | Registered as IOS-05 (P2). IOS-03 is listed in D.2 (R8 F6, I-P3 passed) |
| 5 | R4-studio.md exists | Yes | `origin/qa-report/r4-studio` = `486b9591`. Claims are re-sourced to it, for example ENG-01: R10 Rent unchanged at 3,431 |
| 6 | Safety G and A | Yes | The 14:23:41 project-level figures come from the lead's check given to the reviewer. They are not yet in SAFETY.md |
| 7 | STU-14 refuted; R5-F6 code-only | Yes | |
| 8 | Recount with arithmetic | Yes | Section A |
| 9 | ENG-09/11/14 severity | Partly | ENG-09 and ENG-11 were raised to P1: unit-confirmed double counts, the same class as ENG-03, and STU-01 and F-R6-1 are P1 on unit evidence. ENG-14 stays P2: it is code-only on the store path (no test, no executed evidence), and no P1 rests on code reading alone. Raise it once a store-seeded test shows the 0 line |
| 10 | ENG-01 wording | Yes | |
| 11 | ENG-21 workaround, path B via STU-02 | Yes | |
| 12 | ONB-06 wording | Yes | R7a calls C9b "two real taps"; the taps were CDP touch events in desktop Chromium |
| 13 | Coverage C | Yes | States 11/18: R5 reached 14 of 18 (S05, S10, S16, S18 skipped). S03-reveal and S04-reveal are invalid under their names (S04-reveal held Step 6; S03-reveal's screenshot shows the reveal but the sweep notes say it held Income), and S14-building showed the finished review: 14 − 3 = 11 |
| 14 | ENG-02 fix caveat | Yes | Confirmed in the `validate.ts` diff: only the Tax reserve leaves `TRIM_ORDER` |
| 15 | F-R6-2 wording | Yes | |
| 16 | Missing findings | Yes | ONB-09, ONB-10, R5-F10, R5-F11, STU-15. R5-F10 was confirmed by eye in `ui-evidence/320-light-en-S03-reveal.png` ("BANK ACCO…") |
| 17 | #100 regression risk | Yes | `flow.test.ts:327`. `recordBuild`'s `'mixed'` could not be confirmed harmless: intent-reading predicates (`isDebtor`, `wantsGoal`) can prune differently under `'mixed'`. It is a gate item, with goal and debt unit cases (J.2, K.1) |
| 18 | STU-08 extra question | Yes | From `carPaymentIsOwnDebt` and the `carPayment` predicate in the #100 diff |
| 19 | STU-11 limits | Yes | From the #101 `StudioPage.tsx` diff |
| 20 | E: SA9 unverified; persona-income caveat | Yes | The reviewer's "R9" is test stu-4 R9 in run R4, not run R9 |
| 21 | Spec fixes merged at `b06bc3d4` | Yes | `fade455` and `c199ca82` verified as ancestors of HEAD |
| 22 | Submitted native builds | Yes | K.5 |
| 23 | K.5 old-client effects | Yes | |
| 24 | K.1 gate | Yes | |
| 25 | C.6 R4 builds 19; A banner from final R8 | Yes | R4-studio.md: 19 `QA_STUDIO_PERSONA` lines |

## Addendum: R9b round-5 UI sweep (landed 15:56 UTC, after the review)

Run: `runs/R9b-ui.md` (799 records, 765 measured, 0 `reachFailed`, 0 `markerMissing`; 34 users in the final matrix, at most 1 alive, 0 left; 0 email hits; AI stubbed). New coverage: Arabic onboarding copy S01-S06 (layout LTR by owner decision, not a defect), S03/S04 reveals, S10 conflict, S16 no-income build mode, S18 probes, focus checks (`ctaKeyboardUnreachable` 0 of 765). Still holding from R5: UI-05, UI-01/17, UI-02, UI-14, UI-20 (F5), contrast (F9), sub-44 px targets.

Register changes (they supersede the counts in section A):

| Id | Change | Severity | Evidence | Status |
|---|---|---|---|---|
| STU-16 | **New**: partner-share slider (`partnerSharePct`) never asked after an opener reading gives `couple/shares`; the plan uses a silent 50% default (R9b N3) | P1 (wrong money) | R9b slider scenario trace | Runtime; same mechanism as STU-02/03, **expected fixed by #100, re-verify on dev** |
| STU-17 | **New**: conflict-step title doubles punctuation ("…month?: which is right?", EN and AR; `studioCopy.ts:163, :278`) | P3 | R9b N1 | Runtime |
| UI-22 | **New**: `/budget-setup/<uuid>` and `/budget/<uuid>` render "Page not found" with HTTP 200 (soft 404); the latter has no `h1` | P3 | R9b N4 | Runtime |
| UI-23 | **New (unconfirmed)**: with the needIncome alert open, Tab reaches page controls behind it (may be harness; `DialogProvider.tsx:21-23` says the alert is focus-trapped) | P2 | R9b N2 | Code-only hypothesis until a manual keyboard check |
| UI-08 | **Not reproduced**: no blank page on any probed missing-plan route | — | R9b N4 | Moved to refuted / not reproduced |

Updated totals: P0 1 · P1 14 · P2 33 · P3 36 = **84**. Fixed on draft PRs 10, partly fixed 1 (IOS-02), open **73**.
