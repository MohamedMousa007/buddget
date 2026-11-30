

> **Status: DRAFT (rounds 1-4).** Round 5 (coverage gaps, answer fuzzing, Arabic onboarding, native simulation) is running; this report will be updated with it and then independently reviewed (W9) before it is final.
# QA campaign 2026-11-30: onboarding and budget builder — final report

Lead: `claude/buddgy-qa-campaign-plan-833337` (Opus 5.5). Product under test: `dev` = `7e3fb65b` (all browser runs on https://dev.buddget.app). Every commit on the campaign branch after `7e3fb65b` changes tests or docs only, so the unit runs exercised the same product code. Campaign window: 2026-11-30 07:14:52 to 10:48:39 UTC.

Sources: `PLAN.md`, `SAFETY.md`, `discovery/*.md` (where they conflict, `lead-verification.md` wins), and the run reports on `origin/qa-report/*`: R1-baseline-unit.md, R2-onboarding.md, R2b-onboarding.md, R3-units.md, R3-coverage.json and R5-ui.md. For R4 the sources are the PR #92 body, `R4-personas.jsonl` and `R4-evidence/` on `origin/qa-report/r4-studio`. `R4-studio.md` was never pushed, so R4 per-test outcomes below come from the PR #92 body, and its test ids are mapped through the `README-stu.md` index. That index is a design document, so R4 claims cite "PR 92 + README-stu".

Evidence ids: `R2b C9` = run R2b, spec test C9; `R3 STU-01` = the `it.fails` case in `enumerate.qa.test.ts` or `engine.invariants.qa.test.ts`; `R5 F1` = headline finding F1 in R5-ui.md.

---

## A. Executive summary

**Overall status: Not ready** (section I). Onboarding on the web works end to end: R2b ran 60 tests, 52 passed, 4 failed as expected on known defects, and 4 failed (2 harness, 1 spec premise, 1 product: ONB-06). The budget builder has one P0 and eight P1 defects in how money is planned.

**Confirmed defects by severity** (register in section D; refuted items are excluded):

| Severity | Total | Confirmed at runtime | Confirmed by unit test | Code-only hypothesis |
|---|---|---|---|---|
| P0 | 1 | 1 | 0 | 0 |
| P1 | 8 | 2 | 6 | 0 |
| P2 | 31 | 13 | 8 | 10 |
| P3 | 28 | 9 | 2 | 17 |
| **Total** | **68** | **25** | **16** | **27** |

**Main financial risks**
- **ENG-21 (P0, no-income user):** a plan built on the spend basis is saved without an income override. The plan page measures it against an income of 0, so it can never be activated. Seen at runtime only through the STU-02 path (R4 R5, EG8 persona).
- **The AI refinement may move fixed obligations by up to 25%** (ENG-01). At runtime, Rent was kept at 75% (R4 R7, EG2 persona 5,625 instead of 7,500).
- **Obligations dropped or doubled by the question flow:**
  - STU-03: rent changed to own never asks for the mortgage, so no housing line (R4 B2).
  - STU-08: a car loan is counted twice outside the debt intent.
  - STU-07: a remembered partner share halves the rent of someone now living solo.
  - STU-01: the stake floor cuts follow-ups such as arrears and student minimums.
  - STU-02: an opener description can skip the income and rent questions.
- **Repair cuts the tax reserve** (ENG-02), and **family support is counted twice** (ENG-03). Both are confirmed by unit test; the browser repros failed on harness problems.
- **Financial suitability:** when fixed costs are high, the everyday lines shrink well below market floors (groceries 377 EGP for four people in R4 EG5). When fixed costs reach income they vanish altogether (ENG-23). The safety net can then exceed groceries. Egypt utilities benchmarks run about 2x the market (section E).

**Usability risks**
- Browser Back leaves the builder: `history.back()` goes to `/flow` and loses the review marks (UI-05, all 20 R5 variants).
- The opener is mandatory: at least 12 characters and one AI call before a Skip appears (STU-OPENER).
- A double tap on Add account taps through to "I'll add balances later" (ONB-06, twice in Playwright; needs a phone check).
- The onboarding goals are ignored: the studio always opens as "mixed" (ONB-01).
- A keyboard user cannot reach unanswered yes/no follow-ups (UI-02).
- Leaving mid-build still writes a draft plan (STU-11).

**Performance risks:** no runtime performance test was run (live DB policy). The three P2 items are code-only:
- D1: the onboarding funnel history is purged daily.
- D2: a failed flags fetch turns onboarding off for the whole session.
- D3: an abandoned or retried build makes a second paid AI call.

Two index gaps from discovery (L1, L3) and the duplicate index part of D4 were **refuted** on the live DB.

**Coverage achieved (executed evidence only)**
- Studio questions reached: 105 of 107 by unit walk (R3, 5,600 walks).
- All 11 checks fired and stayed quiet (R3). All 4 intents ran in unit and browser.
- Builder entry points: 10 of 10 non-legacy (R4).
- Onboarding: 16 of 16 goal classes, 5 of 6 steps (Automate is native only), 10 of 48 pairwise rows.
- UI: 20 of 20 viewport, theme and locale variants, 14 of 18 states.
- Engine: 32 unit personas. Browser: 15 distinct personas (17 builds).

**Important limitations**
- Nothing native was verified: SMS, push, Automate, hardware back, iOS swipe-back.
- Arabic onboarding screens were never rendered in Arabic (R5 §4).
- R4's full report is missing; only the PR #92 summary exists.
- Real Gemini calls: 2.
- The dev.buddget.app alias-to-SHA mapping was not verified directly (R2 preflight). Only the GitHub deployments for `7e3fb65b` and the Supabase project in the bundle were checked.
- The planned independent review (W9) was not run: there is no `discovery/review.md`.

**Release recommendation:** do not release the budget builder until ENG-21 and the confirmed P1 money defects are fixed. As a minimum, fix ENG-01, STU-02, STU-03 and ENG-02 and re-test them in the browser. The onboarding web journey can ship with its known P2/P3 issues if it is gated separately from the builder, but its hand-off goes straight into the builder.

---

## B. Campaign architecture and session breakdown

### B.1 Sessions

| Role | Session / agent | Model | Output |
|---|---|---|---|
| Lead (orchestration, plan, live catalog checks, triage, safety proof, this report) | `claude/buddgy-qa-campaign-plan-833337` | Opus 5.5 | PLAN.md, SAFETY.md, lead-verification.md, REPORT.md |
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
| Independent review (W9 in PLAN) | not run | — | no review.md |

That is 8 discovery subagents, 4 spec-writer subagents and 1 market-comparison subagent.

### B.2 Cloud runners (each reported through one "[QA report]" draft PR)

| Run | PR | Scope | Specs at | Result |
|---|---|---|---|---|
| R1 baseline | #88 | existing Vitest suites for budget, onboarding, buddgy/plan; Cairo and New York | `f80bdad` | 66 files, 573 tests, 0 failed in both zones |
| R3 units | #89 | `enumerate.qa.test.ts` (QA_N 20 and 200), `engine.invariants.qa.test.ts`; tsc | `d5bc8f0` | tsc 0 errors. Engine: 357 passed, 11 `it.fails` green (ENG-01..11). Enumerate: 10 passed, 8 `it.fails` green (STU-01..08), 1 failed (reachability, which became STU-10) |
| R2 onboarding | #90 | `round4/onb-1..6`, mobile, workers 1 | `2fdde4b` | 26 passed, 4 expected-fail, 29 failed (28 harness, onb-5 never started, 1 product: C9) |
| R5 UI sweep | #91 | `e2e/ui/round4/flows.mjs`, 20 variants, axe | branch with `fd6a4db` + selector fixes | 731 records, exit 0, 9 headline findings |
| R4 studio | #92 | `round4/stu-1..5`, mobile, workers 1, 2 real AI calls | `41a089d` | 41 passed, 6 failed (O6, B10, B11, R6, R8, R9) |
| R2b onboarding re-run | #93 | `onb-1..6` after the harness fixes | `9f43ad7` | 52 passed, 4 expected-fail, 4 failed (H1 harness, C8 harness, C9 = ONB-06, R6 premise) |

### B.3 Coordination decisions

- **Target (owner, PLAN C1):** every browser run targeted dev.buddget.app. There was no `next dev` and no per-branch preview, and `round4/guard.ts` refuses any other `QA_BASE`.
- **Parallel runners (owner):** allowed, with per-runner user caps (≤10 users per runner in PLAN). Measured: ≤1 synthetic user at a time per runner and ≤3 across runners (SAFETY).
- **QA branch push (owner, PLAN C2):** approved, so the cloud runners could see the specs. Runners pushed only their `qa-report/*` branches.
- **Cloud runners:** no `qa-runner` existed (PLAN C3), so runner sessions were started for this campaign.
- **Cleanup (PLAN C4):** `cleanup.ts --mine` and `--check-mine` only, never `--all`. The one pre-campaign synthetic user was left in place. Auto mode blocked `--all`, so the owner has to delete it.
- **Workers and AI:** `QA_WORKERS=1` and line reporter on every job (C5). Pure unit tests also ran on the runner (C6). `/api/budget/ai` was stubbed everywhere except O10 and R10.

---

## C. Coverage

Only executed evidence counts. A test whose own assertion was not reached does not count. Pinned known-bug tests and `it.fails` cases count as coverage of the behaviour they assert.

### C.1 Onboarding steps

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Steps, all platforms | 5 | 6 | 83% | About (B1-B9), Goals (G1-G6), Accounts (C1-C9), Income (I1-I13), Budget hand-off (H2-H5, M rows; R4 I6) pass in R2b. Automate: native only, 0 |
| Steps, web | 5 | 5 | 100% | R2b |
| Platforms | 1 | 3 | 33% | web only; iOS and Android not run |
| Hand-off "Build my budget" assertions (H1) | 0 | 3 | 0% | H1 failed on its summary-chip regex (harness). Its own checks on `doneAt`, `onboarding_completed{budget:true}` and `/budget-setup` did not run. The Build exit itself is covered by the M rows and by R4 I6 |

### C.2 Onboarding equivalence classes

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Goal subsets (empty, 5 singles, 10 pairs) | 16 | 16 | 100% | R2b G1, G2 |
| Third pick replaces the oldest | 1 | 1 | 100% | R2b G3 |
| Country | 4 | 4 | 100% | R2b B6, B7 |
| Other + currency | 6 | 6 | 100% | R2b B7; B8 pins ONB-02 |
| Language toggle persisted | 2 | 2 | 100% | R2b B9 (setting only; Arabic screens see C.5) |
| Account kind | 3 | 3 | 100% | R2b C3, C4, C7 |
| Identifier mode (none / last 4 / label) | 1 | 3 | 33% | last 4 and label not specified |
| Accounts Continue path (reveal / later) | 2 | 2 | 100% | R2b C1, C3 |
| Mixed-currency headline | 0 | 1 | 0% | R2b C8 stopped on the system-Cash row count (harness) |
| Payday quick chips | 4 | 4 | 100% | R2b I3 |
| Payday custom classes (29-31, ≥32, 0/00, cleared, today, tomorrow, month end) | 7 | 7 | 100% | R2b I3, I4, I5, I6, I8 |
| Stability | 2 | 2 | 100% | R2b I9 |
| No-income skip | 1 | 1 | 100% | R2b I10 |
| Exit (build / later) | 2 | 2 | 100% | R2b M rows (exit B), H2 |
| SMS / push states | 0 | 6 | 0% | native only |
| Pairwise matrix rows | 10 | 48 | 21% | M1-M9, M11 (R2b). Web rows: 10 of 17 (59%). Rows 18-48 are native |

### C.3 Onboarding edge cases

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Name (blank, spaces, user/local typed, stored default, 40, 41, Arabic, emoji, trim) | 9 | 9 | 100% | R2b B2-B5 |
| Account amounts (zero, decimal, 12 digits, negative, Cash id-stable, double tap) | 6 | 6 | 100% | R2b C5, C6, C9 (C9 = ONB-06 found) |
| Income amounts (0, blank, exponent, .5, Arabic digits, decimal, 12, 13 truncated, minus) | 9 | 9 | 100% | R2b I1, I2 |
| Navigation and resume (Back chain, reload, Skip on steps 1/4/last, native record on web, flag off, `/start` after done, Back keeps amount, browser Back) | 9 | 10 | 90% | R2b R1-R5, R7, E2, H2, I13. Browser Back R6: the spec premise is wrong (no popstate hook) |
| Double submit | 2 | 2 | 100% | C9 (defect), I12 (passed, one source) |
| Not specified or not runnable: hardware back, back while a reveal is open, cross-device `skippedAt`, begin-before-first-pull race, pre-rollout and held-data eligibility, two users in one tab, reveal "-0", "5." and "1,500"/"1,5" parsing, identifier modes, mixed-currency headline | 0 | 12 | 0% | not covered |
| **Total** | **35** | **48** | **73%** | |

### C.4 Studio and builder

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Questions, unit walk | 105 | 107 | 98% | R3 QA_N=200 (5,600 walks). Never reached: `retirement`, `retirementAmount` (STU-10) |
| Questions, browser (targeted by name) | ~40 | 107 | ~37% (approx.) | README-stu designs ~45. This subtracts the ids targeted only by R8 (lowMonth, taxSetAside, taxPct) and R9 (supportsOthers, supportAmount), which failed before their assertions. The walker answered more questions per persona, but no per-id count was reported (R4-studio.md missing) |
| Chip and multi options (of reached questions) | 152 | 155 | 98% | R3 `unseenOptions` = [] at QA_N=200. The denominator (33 chip + 7 multi questions, 155 options) is derived from the studio-graph §1 table. The 3 missing options are `retirement`'s, never reached. Toggle and confirm sides (34) are covered by the passing replay test "every option, toggle side…", not by this field |
| "Not sure" skips | 14 | 14 | 100% | R3 `skippableNeverSkipped` = [] |
| Follow-up triggers | 76 | 77 | 99% | R3: every follow-up except `retirementAmount` reached. The stake floor still cuts many after they apply (`cutAtEnd`, STU-01) |
| Conditional checks, unit | 11 | 11 | 100% | R3: each fired and stayed quiet (for example housingChange fired 1,192 times and was quiet 4,408 times) |
| Conditional checks, browser | 3 | 11 | 27% | housingChange, deficitPlan, cutFirst (R4 R4, R5; B11 failed on harness) |
| Intents | 4 | 4 | 100% | unit (R3) and browser: save I1-I2, goal I3, debt I4, mixed I6 and E8 (R4, PR 92 + README-stu) |
| Builder entry points, non-legacy | 10 | 10 | 100% | chooser save / goal / debt, onboarding hand-off, Template (mine, empty), Blank, Copy, Continue draft, chat builder path, chat build-here (stu-1, stu-5 9/9) |
| Builder entry points, legacy templates (Essentials, Debt crusher, Saver) | 0 | 3 | 0% | behind `NEXT_PUBLIC_LEGACY_BUDGET_BUILDER`; E3 confirms they are absent |
| Opener outcome classes | 10 | 11 | 91% | O1-O5, O7-O10 passed. O6 (500 + malformed + retry) failed on harness |
| Build outcome classes | 8 | 8 | 100% | unchanged, 500, malformed, hang, echo, rent-25, real (R10), cancel mid-build (B10 failed, which became STU-11) |
| Review actions (R1-R10) | 7 | 10 | 70% | R6 (selector), R8 and R9 (harness) failed |

### C.5 UI sweep (R5)

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Viewports (320, 375, 390, 430, 1440) | 5 | 5 | 100% | R5 |
| Themes | 2 | 2 | 100% | R5 |
| Locales, studio and review | 2 | 2 | 100% | R5 |
| Locales, onboarding S01-S06 in Arabic | 0 | 6 | 0% | onboarding ignored the stored language. Arabic variants measured English copy |
| Variants (viewport × theme × locale) | 20 | 20 | 100% | 731 records, 671 measured |
| States S01-S18 | 14 | 18 | 78% | Skipped: S05 (native), S10 (conflict not triggered), S16 (no-income seed), S18 (`__finance` hook). S03/S04 reveal and S14 thinking screen were only partly captured |
| Slider at mobile widths | 0 | 4 | 0% | the slider was classified only at 1440 |
| axe runs | 671 | 671 | 100% | 1 rule (color-contrast, light only) |

### C.6 Personas

| Area | Covered | Total | Coverage | Status |
|---|---|---|---|---|
| Engine unit personas (10 per country + 2 Other) | 32 | 32 | 100% | R3: all `ok: true`; 3 non-blocking `goalShortfall` |
| Browser personas, distinct (README-stu list) | 15 | 16 | 94% | R4-personas.jsonl: 17 builds plus 1 template run. EG4 has no build record |
| Browser personas vs PLAN target (30-50) | 15 | 30 | 50% | target not reached |
| Personas compared with market evidence | 12 | 30 | 40% | market-comparison.md: 4 per country, out of 10 market personas per country |

---

## D. Defect register

Severity: **P0** core journey blocked, **P1** wrong money, lost obligation or lost persistence, **P2** functional, navigation or a11y, **P3** polish. Where this report changes a source's rating, the row says so.

**How to read the labels**
- **Automated verification:** an executed test asserted the behaviour. For pinned known-bug tests and green `it.fails` cases, this proves the **defect is present**, not fixed.
- **Manual verification required:** used for code-only items, and for runtime items that still need a human check (device, visual). A code-only row has not been verified by anything.
- **Native verification required:** needs a device.

Product-call items ("PC" in the title) are proved behaviours where "wrong" is a product decision.

Platform: **Web** = browser on dev.buddget.app; **All** = shared logic. Persona: who is affected.

| ID | Title | Sev | Platform | Persona | Evidence | Source files | Confidence | Verification label | Status |
|---|---|---|---|---|---|---|---|---|---|
| ENG-21 | No-income (spend-basis) plan can never be activated | P0 | All | no regular income | R4 R5 pinned, passed (PR 92 + README-stu); R4 persona EG8 (spend basis 19,690) | StudioPage.tsx:223-230; blocks.ts:93-96; reviewState.ts:57 | High | Automated verification | Confirmed at runtime (only via the STU-02 path) |
| ENG-01 | AI refinement can move any unlinked fixed obligation ±25%; repair puts the difference in Buffer | P1 | All | renters, anyone with bills | R4 R7 (rent-25 stub) pinned, passed; R4 EG2 persona Rent 5,625 = 75% of 7,500; R3 ENG-01 | budgetAi.ts:132; validate.ts:111-116 | High | Automated verification | Confirmed at runtime |
| STU-03 | Reopening housing rent → own (mortgage) never asks the mortgage payment, so there is no housing line | P1 | All | renter who corrects to owner | R4 B2 pinned, passed; R3 STU-03; R4 EG1 "rent->own" (no rent or mortgage line) | flow.ts:36, 198; toFacts.ts:69 | High | Automated verification | Confirmed at runtime |
| STU-02 | An opener reading that answers a later module moves the cursor past income, household and rent; the finished flow builds with no income | P1 | Web/All | anyone whose description skips income | R3 STU-02. Runtime only indirect: R4 R5 and EG8 reached a no-income plan this way. B11, the direct test, failed on harness | flow.ts:35-36, 80, 173; StudioPage.tsx:192-194 | High (code), medium (real-model trigger) | Automated verification | Confirmed by unit test |
| STU-08 | Financed car plus a loan outside the debt intent: `carOverlap` is never asked, so the car payment and the loan minimum are both planned | P1 | All | car owner with a car loan (save/goal/mixed) | R3 STU-08; R4 B12 pinned, passed (shows `carOverlap` not asked). The double amount is from code reading: B12's persona has a separate loan | flow.ts:7-10; nodes.ts:60; derive.ts:50, 54; toFacts.ts:171, 181 | Medium (money effect code-read) | Automated verification | Confirmed by unit test |
| STU-01 | Stake floor cuts follow-ups the comments say are never cut (61 of 66); lost answers drop or estimate obligations | P1 | All | long runs (≥10/14/18 screens): kids, mortgage, several debts | R3 STU-01; R3-coverage `cutAtEnd` (studentMin 147, familyMonthly 152, arrears 11, behind 3 at QA_N=200); R4 I4 annotation | types.ts:58; flow.ts:21, 41-45; toFacts.ts:169 | Medium (money effect code-read) | Automated verification | Confirmed by unit test |
| STU-07 | Remembered answers survive a parent change: an old partner share still halves a now-solo person's rent | P1 | All | returning user whose household changed | R3 STU-07 | derive.ts:31; flow.ts:216-224; studioPreview.ts:14; learnHooks.ts:43 | High | Automated verification | Confirmed by unit test |
| ENG-02 | `repairDraft` trims the Tax reserve first; a freelancer over income gets a balanced plan with tax silently cut (2,000 → 807) | P1 | All | freelancer / business | R3 ENG-02. R4 R8 did not reproduce it (harness: the answers never reached the plan) | engine.ts:341-342; validate.ts:34, 119-128 | High | Automated verification | Confirmed by unit test |
| ENG-03 | Family support counted twice: everyday Family benchmark plus a "Family support" bill | P1 | All | supports family | R3 ENG-03; R3 supports personas (EG 3,000 + 570, AE 2,500 + 760, SA 2,000 + 380). R4 R9 did not reproduce it (harness) | benchmarks.ts:182; toFacts.ts:82, 102 | High | Automated verification | Confirmed by unit test |
| ONB-01 | Onboarding goals (save, debt) are ignored: the studio always starts as "mixed" | P2 | All | anyone who picks a goal | R2b H3 known-bug, passed | useOnboarding.ts:53; useBudgetTakeover.ts:34-39; StudioPage.tsx:78 | High | Automated verification | Confirmed at runtime |
| ONB-02 | "Other" never sets or clears `profile.country`: a stale country stays, or the country is null (generic ratios even for EGP) | P2 | All | Other + any currency | R2 and R2b B8 (`test.fail`, failed on the defect assertion) | StepAbout.tsx:39; benchmarks.ts:133-137 | High | Automated verification | Confirmed at runtime |
| ONB-03 | Custom payday: 32 shows 32 but saves 31; clearing the field keeps the old day invisibly (= UI-07) | P2 | All | custom payday | R2 and R2b I5, I6 (`test.fail`) | StepIncome.tsx:139-140 | High | Automated verification | Confirmed at runtime |
| ONB-06 | Double tap on the sheet's Add account taps through to "I'll add balances later": the reveal is skipped | P2 | Web (touch emulation) | any | R2 C9, R2b C9 (reproduced twice) | StepAccounts.tsx:73; AddAccountSheet.tsx:131 | Medium (Playwright `dblclick`, not a real touch) | Manual verification required (phone) | Confirmed at runtime |
| STU-04 | Company housing: "we add them as a bill" for utilities, but the engine never adds a utilities line | P2 | All | company housing | R4 B4 pinned, passed; R3 STU-04 | nodes.ts:38; engine.ts:95, 112; toFacts.ts:91-96 | High | Automated verification | Confirmed at runtime |
| STU-09 | Back after a reopen silently undoes the reopen edit; after a resume there is no Back and no Build now until one card is answered | P2 | All | any | R4 B3, B9 pinned, passed | StudioPage.tsx:84, 187, 272, 448; ScreenStep.tsx:45 | High | Automated verification | Confirmed at runtime |
| STU-11 | Leaving mid-build still writes a "New budget · Draft" plan; `/budget-setup` then opens the Budget page, not the chooser. Contradicts discovery's "confirmed OK" | P2 | Web | any | R4 B10 failed (PR 92) | StudioPage.tsx:205-243 (cancel path); studioEntities.ts | Medium (one run; R4-studio.md missing) | Automated verification | Confirmed at runtime |
| STU-OPENER | (PC) Mandatory opener: no skip until 12+ characters and one AI call | P2 | All | people who won't describe themselves | R4 O1 passed (0 and 11 characters disabled) | OpenerStep.tsx:16, 112-119 | High | Automated verification | Confirmed at runtime |
| STU-05 | Declining the found bills keeps them in the plan; nothing re-asks | P2 | All | user with tracked bills | R3 STU-05 | flow.ts:91; studioPreview.ts:22-28; engine.ts:127 | High | Automated verification | Confirmed by unit test |
| STU-06 | Declining the tracked debts keeps the high-APR flag: investing is never offered, goalVsSafety fires | P2 | All | user with tracked debts | R3 STU-06 | flow.ts:85-89; derive.ts:71 | High | Automated verification | Confirmed by unit test |
| STU-10 | The retirement question (and self-funded retirementAmount) is never asked through the flow, for any intent | P2 | All | anyone | R3 reachability failure, 0 of 5,600 walks; lead-verification | nodes.ts:104-105; flow.ts:53-60; situationAi.ts:19; engine.ts:344, 413 | High | Automated verification | Confirmed by unit test |
| ENG-23 | Fixed costs ≥ income: every everyday line goes to 0 and is dropped, so the shown deficit understates the real one | P2 | All | rent stress, low income | lead-verification; R4 EG2-mixed and EG6 (Rent + Utilities only); R4 R4 shows activation blocked | engine.ts:240, 248-249 | High | Automated verification | Confirmed at runtime |
| ENG-06 | (PC) Spend basis treats the 10% cushion as slack: safety net, retirement, payoff and investing are planned with no income | P2 | All | no income | R3 ENG-06; R4 EG8 (net 1,119 + retirement 168 + buffer 503) | engine.ts:314, 366-413 | High | Automated verification | Confirmed at runtime |
| ENG-04 | The model's risks replace the engine's; "exceeds your income" and debt warnings can vanish | P2 | All | any AI build | R3 ENG-04 | budgetAi.ts:144 | High | Automated verification | Confirmed by unit test |
| ENG-05 | (PC) No income + Other or unknown country: zero everyday and utilities lines | P2 | All | Other, no income | R3 ENG-05 (EG control passes) | benchmarks.ts:160, 166-169; engine.ts:249 | High | Automated verification | Confirmed by unit test |
| ENG-07 | (PC) Automatic zakat is 2.5% of all liquid savings with no nisab check | P2 | All | zakat payers | R3 ENG-07 | toFacts.ts:129 | High | Automated verification | Confirmed by unit test |
| ENG-09 | (PC) Stated health costs are added on top of the everyday Health benchmark; full cover keeps the benchmark | P2 | All | health costs | R3 ENG-09; R3 EG family (Health costs 800 + Health 643) | toFacts.ts:108; engine.ts:152; benchmarks.ts:179 | High | Automated verification | Confirmed by unit test |
| ENG-11 | Company or family housing: opener utilities become a commitment even with a tracked Utilities bill (double count; spend never tracks) | P2 | All | family/company housing | R3 ENG-11 (control passes) | toFacts.ts:91-96; engine.ts:111, 141-144 | High | Automated verification | Confirmed by unit test |
| UI-05 | Browser Back from the review or studio leaves `/budget-setup` for `/flow`; review marks are lost (also from a segment page) | P2 | Web (native back unverified) | any | R5 F1: `historyBackLeavesFlow` × 40 records, all 20 variants | StudioPage.tsx; PlanFlow.tsx:64-65; useBudgetTakeover.ts:58-70 (hardware-back guard only) | High | Automated verification | Confirmed at runtime |
| UI-02 | Unanswered yes/no follow-up radiogroup has no `tabindex=0` radio, so Tab cannot reach it | P2 | Web | keyboard / switch users | R5 F3: 20 records, all variants (DOM check; no Tab walk) | QuestionControl.tsx:77; SegmentedControl.tsx | High | Automated verification | Confirmed at runtime |
| R5-F9 | axe color-contrast (serious) on the Flow setup card eyebrow and chip, and on a `.text-primary` link on the segment page, light theme | P2 | Web | low vision | R5 F9 (375 and 1440 light en) | FlowSetupState.tsx; SegmentPage.tsx | High | Automated verification | Confirmed at runtime |
| ENG-12 | Validation results (`ok`, `issues`) are never read: switcher and store activation have no over-income check | P2 | All | income changed after plan | engine.md §3 (grep) | validate.ts:143; BudgetPlanPage.tsx:273, 328; useFinanceStore.ts:1568 | Medium | Manual verification required | Code-only hypothesis |
| ENG-13 | Repair's 70% everyday floor stacks on the engine floor: groceries, health and transport can drop to 49% | P2 | All | over income | engine.md | validate.ts:35; engine.ts:248 | High (code) | Manual verification required | Code-only hypothesis |
| ENG-14 | Tracked non-card debt with no instalment gets minimum 0, with no "estimated" note | P2 | All | tracked loans | engine.md | liveLinks.ts:145-150; factsFromStore.ts:195-197 | High (code) | Manual verification required | Code-only hypothesis |
| ENG-15 | (PC) A single parent is counted as 2 adults | P2 | All | single parent | engine.md | benchmarks.ts:151; nodes.ts:47 | High (code) | Manual verification required | Code-only hypothesis |
| ENG-22 | (PC) Variable income planned on the slow month but measured against projected income: the plan reads as not balanced | P2 | All | variable income | engine.md; market-comparison P6 | engine.ts:86-91; blocks.ts:95-96; planView.ts:201-244 | Medium | Manual verification required | Code-only hypothesis |
| UI-03 | Stepper has no `role=spinbutton`, `aria-valuenow` or live region | P2 | All | screen-reader users | ui.md (static) | QuestionControl.tsx:85-98 | High (code) | Manual verification required (VoiceOver/TalkBack) | Code-only hypothesis |
| UI-06 | Automate: no try/finally, so a rejected push registration leaves the button spinning | P2 | Native | native users | ui.md (static) | StepAutomate.tsx:42-58 | Medium | Native verification required | Code-only hypothesis |
| PERF-D1 | Onboarding funnel loses all history older than today (daily rollup purges `app_analytics_events`). perf.md rated it P1; **re-rated P2 here**: telemetry, no user data, live check not run | P2 | Server | admin / product | perf.md D1 | track.ts:6; 0141_retention.sql:45; 0161_admin_onboarding_funnel_safe.sql:4-8 | Medium | Blocked (live analytics query not run under the DB rules) | Code-only hypothesis |
| PERF-D2 | `useFeatureFlag` caches a failed load for the session: a new account silently skips onboarding | P2 | All | new users on flaky networks | perf.md D2 | useFeatureFlag.ts:9-17; eligibility.ts:34; OnboardingRoute.tsx:16 | High (code) | Manual verification required | Code-only hypothesis |
| PERF-D3 | Client abort or timeout does not stop the server AI call; Retry or re-entry makes a second paid call | P2 | Server | any build | perf.md D3 | StudioPage.tsx:45, 200-219; route.ts:57-62, 115 | High (code) | Manual verification required | Code-only hypothesis |
| ONB-04 | SMS "Not now" leaves the Automate step, so the push card is never answered (= UI-15) | P3 | Native | native users | onboarding.md (e) | StepAutomate.tsx:60, 101 | High (code) | Native verification required | Code-only hypothesis |
| ONB-05 | `onboarding_step_skip` is never emitted; skips report `step_complete` | P3 | All | funnel analytics | R2 and R2b C2 (`test.fail`) | events.ts:6, 24 | High | Automated verification | Confirmed at runtime |
| STU-OFFLINE | Offline hides the opener without marking it done; back online, the opener returns and its reading overwrites earlier answers | P3 | Web | offline start | R4 O9 pinned, passed | StudioPage.tsx:332; flow.ts:168; conflicts.ts:43 | High | Automated verification | Confirmed at runtime |
| STU-CHAT | (PC) Chat budget path is always "mixed": saveTarget, saveObstacle and debtExtra are unreachable; no presets or focus | P3 | All | chat users | R4 E8 (stubbed SSE, intent null) | chatPlan.ts:34-37 | High | Automated verification | Confirmed at runtime |
| R5-F2 | Opener example chip 363 px wide: horizontal page scroll at 320/375 en; chips cut at 390 (UI-01/UI-17). Not inflated to P2: layout only, the chip stays tappable | P3 | Web | en, small phones | R5 F2 (`hOverflow` 20 records) | OptionChip.tsx:9; OpenerStep.tsx:99-104 | High | Automated verification | Confirmed at runtime |
| R5-F4 | AddLineSheet icon chips labelled with lucide slugs, in English in the Arabic UI (UI-14) | P3 | Web | screen-reader users | R5 F4 | AddLineSheet.tsx:152 | High | Automated verification | Confirmed at runtime |
| R5-F5 | Review's fixed "Check N flagged" bar covers the last segment rows at 320/375; the Buddgy button overlaps the CTA (UI-20) | P3 | Web | small phones | R5 F5 (eye-checked) | PlanFlow.tsx:249 | Medium | Manual verification required (tap check) | Confirmed at runtime |
| R5-F6 | Opener problem actions under the tab bar at 320-390 when scrolled to the end | P3 | Web | small phones | R5 F6 (metric only) | OpenerStep.tsx | Low | Manual verification required | Confirmed at runtime (metric only) |
| R5-F7 | Untranslated "Buddgy is offline" (also clipped) in `ar`; "Shopping" line name in Arabic segment page | P3 | Web | Arabic users | R5 F7 | studio offline copy; engine line names | Medium | Automated verification | Confirmed at runtime |
| R5-F8 | Hit areas under the 44 px design rule: chips 40-43 px, segmented 36 px, header icons 36×36, sheet Close 32×32, cash "Balance today" 25 px wide | P3 | Web | touch users | R5 F8 | OptionChip.tsx; SegmentedControl.tsx; sheet headers | High | Automated verification | Confirmed at runtime |
| ENG-08 | Third reason always says "smallest balance first", even with avalanche | P3 | All | debt | R3 ENG-08 | engine.ts:651-653 | High | Automated verification | Confirmed by unit test |
| ENG-10 | Self-employed "no tax reserve" risk fires after "already" or "not needed" | P3 | All | freelancer | R3 ENG-10 | toFacts.ts:56; engine.ts:612 | High | Automated verification | Confirmed by unit test |
| ENG-16 | Goals-cap risk text states the total before the later halving and trims | P3 | All | goals | engine.md | engine.ts:334, 348-357 | High (code) | Manual verification required | Code-only hypothesis |
| ENG-17 | 36% debt-share copy says "extra saving waits"; code does not hold saving back | P3 | All | debt | engine.md | engine.ts:604 | High (code) | Manual verification required | Code-only hypothesis |
| ENG-18 | `learned.safety` is recorded but never applied | P3 | All | returning | engine.md | learnHooks.ts:22 | High (code) | Manual verification required | Code-only hypothesis |
| ENG-19 | (PC) Saving target counts Yearly costs as saving | P3 | All | annual costs | engine.md; market-comparison §1.3 | engine.ts:529 | High (code) | Manual verification required | Code-only hypothesis |
| ENG-20 | "Other" rationale copy reads "Typical General guidance …" | P3 | All | Other | engine.md | engine.ts:122, 261 | High (code) | Manual verification required | Code-only hypothesis |
| UI-04 | Range input lacks `aria-valuetext` | P3 | All | screen-reader users | ui.md | QuestionControl.tsx:107 | High (code) | Manual verification required | Code-only hypothesis |
| UI-08 | Missing or just-deleted plan renders a blank PlanFlow | P3 | All | any | ui.md (S18 not run) | PlanFlow.tsx:71 | High (code) | Manual verification required | Code-only hypothesis |
| UI-09 | Building screen has no close for up to 30 s; no `role=status` | P3 | All | any | ui.md | StudioPage.tsx:466-491 | Medium | Manual verification required | Code-only hypothesis |
| UI-12 | AdjustSheet "before → after" reads backwards in RTL | P3 | All | Arabic | ui.md (not asserted in R5) | AdjustSheet.tsx | Medium | Manual verification required | Code-only hypothesis |
| UI-16 | Onboarding steps are not forms: Enter does not advance; Continue below the fold with the keyboard open | P3 | Native/Web | mobile | ui.md | StepAbout.tsx:62; JourneyFrame.tsx:50 | Medium | Native verification required | Code-only hypothesis |
| UI-18 | `text-white` on `--color-cat-3/4` in Automate (non-token foreground) | P3 | Native | dark theme | ui.md | StepAutomate.tsx:86, 108 | Medium | Native verification required | Code-only hypothesis |
| UI-19 | Hardware back on a reveal goes to the previous step; on-screen Back only closes the reveal | P3 | Android | any | ui.md; onboarding.md §1 | OnboardingJourney.tsx:53-61 | High (code) | Native verification required | Code-only hypothesis |
| PERF-D4 | `budget_feedback` write-only and unbounded, plus `auth.getUser()` per insert (duplicate index part refuted) | P3 | Server | — | perf.md D4; lead-verification | feedbackLog.ts:16-29 | High (code) | Manual verification required | Code-only hypothesis |
| PERF-D5 | `/start` renders nothing until the flag and first sync resolve; Flow flashes first | P3 | All | new users | perf.md D5 | OnboardingRoute.tsx:11-20 | Medium | Manual verification required | Code-only hypothesis |
| PERF-D6 | Rate-limiter DB error reported as "Budget AI limit reached" (429) | P3 | Server | any | perf.md D6 | route.ts:44-47; budgetAiClient.ts:11 | High (code) | Manual verification required | Code-only hypothesis |
| PERF-D7 | Each opener keystroke writes the whole settings store synchronously | P3 | All | low-end phones | perf.md D7 | OpenerStep.tsx:37, 95; useSettingsStore.ts:295, 415 | High (code) | Manual verification required | Code-only hypothesis |

### D.1 P0 and P1 details

**ENG-21 (P0): no-income plan cannot be activated**
- **Preconditions:** an account with no income sources (onboarding "I don't have regular income", or a studio run with income never asked) and a rent.
  - The only path executed at runtime was STU-02: an opener reading that skips income.
  - The direct no-income route was not executed: R5 skipped S16, and the studio income card needs at least 1.
- **Steps:**
  1. `/budget-setup`, pick an intent.
  2. In the opener, describe housing but not income (stubbed reading in R4 R5).
  3. Answer the remaining cards until the flow finishes and builds.
  4. On review, clear the flags and try Activate.
- **Expected:** the spend-basis plan can be activated (measured against its own basis), or the person gets a clear path, such as adding income.
- **Actual:**
  - The plan is saved with no `incomeOverride`.
  - The page measures it against projected income 0 and shows "Over income by …".
  - Activate stays disabled and the plan stays a draft (R4 R5 pinned).
  - The EG8 plan also contains savings lines (ENG-06).

**ENG-01 (P1): AI refinement lowers fixed obligations**
- **Preconditions:** a studio build with the AI refinement available.
- **Steps:** build a renter plan (Rent 7,500). The `build` reply returns Rent −25% (R4 `rent-25` stub).
- **Expected:** Rent stays 7,500; the refinement does not touch fixed obligations.
- **Actual:**
  - Rent is 5,625 and the 1,875 difference lands in the Buffer (R4 R7; EG2 persona).
  - The real model in R10 stayed inside the band. The band itself is the defect: rent, bills, school, insurance, tax and arrears can all move.

**STU-03 (P1): rent → own loses the mortgage**
- **Preconditions:** a studio run past the housing module with housing = rent.
- **Steps:**
  1. Open "What I know" and change housing to Own, with a mortgage.
  2. Continue and build.
- **Expected:** the mortgage payment is asked, and a Mortgage line is planned.
- **Actual:** the rent is pruned, `mortgagePayment` is never asked, and there is no housing line at all (R4 B2; EG1 rent→own run).

**STU-02 (P1): opener skips core questions**
- **Preconditions:** the opener reading returns answers for a later module only (housing, debts) and no income.
- **Steps:** type a description such as "I work for a company, rent a flat, no debts" (or stub such a reading), then continue.
- **Expected:** income, household and rent are still asked.
- **Actual:**
  - The cursor jumps to the described module, and earlier unasked questions are passed for good (R3 STU-02).
  - The flow finishes and builds without income, which leads to ENG-21 (R4 R5).
  - Whether the real model produces such a reading from the example chip is untested.

**STU-08 (P1): car loan counted twice**
- **Preconditions:** intent save, goal or mixed.
- **Steps:**
  1. Transport = car, ownership = financed, car payment Y.
  2. Later: has debts = yes, kinds = loan, loan minimum Z, where the loan is the car.
- **Expected:** `carOverlap` ("is this the car loan?") is asked, so the payment is counted once.
- **Actual:**
  - `carOverlap` is never asked (R3 STU-08; R4 B12).
  - Both Y and Z are planned as minimums (derive.ts:50, 54). This money effect is read from code; B12's persona had a separate loan.

**STU-01 (P1): stake floor drops obligation follow-ups**
- **Preconditions:** a run with ≥10, 14 or 18 answered screens before the debts module (for example goal intent, kids, a mortgage, several debt kinds). 1,468 of 5,600 R3 walks ended at ≥18 groups.
- **Steps:** answer a long run through to the debts module.
- **Expected:** follow-ups unlocked by an answered parent are asked, as types.ts:58 and flow.ts:21 state.
- **Actual:**
  - They are cut (R3 STU-01).
  - At QA_N=200 the walks ended with studentMin cut 147 times, familyMonthly 152, arrears 11 and behind 3.
  - A cut `cardPayFull` removes the card debt entirely (toFacts.ts:169, code-read). The money effect per debt kind is read from code.

**STU-07 (P1): stale remembered share halves rent**
- **Preconditions:** a returning user whose `budgetProfile` remembers partnerRole = shares (50%).
- **Steps:** start the studio, set household = solo, rent X, build.
- **Expected:** Rent X.
- **Actual:** Rent X × 0.5, because `pruneInapplicable` never clears `known` (R3 STU-07).

**ENG-02 (P1): tax reserve trimmed by repair**
- **Preconditions:** income type freelance, low month L, tax set aside = not yet (15-20%).
- **Steps:** enter a rent such that rent + tax > L, then build.
- **Expected:** the tax reserve is kept, and the plan shows a deficit (`overAssigned`).
- **Actual:** repair trims the Tax reserve first (2,000 → 807 in R3), and the plan is returned `ok: true`. R4 R8 did not reach this because the persona's answers never landed.

**ENG-03 (P1): family support counted twice**
- **Preconditions:** supports others = yes, support amount S.
- **Steps:** build.
- **Expected:** one support line of S.
- **Actual:** a "Family support" bill S plus an everyday Family benchmark (EG 1,500, AE 800, SA 400), shown in the R3 personas. R4 R9 did not reach this (harness).
  - The R4 EG9 and SA9 plans show **no** support line at all. The suspected cause is the same harness issue (market-comparison P7b), but it is unexplained.

### D.2 Refuted / not defects

| Item | Source claim | Verdict and evidence |
|---|---|---|
| L3 | No index on `expenses.linked_subscription_id` | Refuted: `idx_expenses_subscription` exists on live (lead-verification) |
| L1 | Budget, payment and savings tables only have partial `user_id` indexes | Mostly refuted: full `btree(user_id)` indexes exist. Only a missing `(user_id, updated_at)` composite remains, a P3 future risk (section F) |
| D4 (duplicate index part) | Two `budget_feedback (user_id, created_at)` indexes | Refuted on live. The rest of D4 stays as PERF-D4, P3 |
| R2b C8 | 3 `payment_methods` rows behind 2 shown accounts | Harness: the per-user system Cash row (systemCash.ts:2) is counted. The headline conversion is still untested |
| R2b R6 | Browser Back on step 1 should skip the journey | Spec premise wrong: the back guard runs only for Android hardware back and the edge swipe. Web Back leaving onboarding is a product question; the Android path is native-only |
| R5 §5.4 | Amount cleared after Back from step 6 | Not reproduced: R2b I13 passed |
| R5 S03/S04 reveal "not shown" | Reveal skipped in the sweep walk | Not a defect: R2b C3, C4, C7 and I7 show the reveals |
| UI-05 "no back guard" grep | Builder registers no back guard | Partly wrong: `useBudgetTakeover.ts:58-70` registers a hardware-back guard. The browser-back defect is confirmed at runtime anyway (R5 F1) |
| Studio "leave mid-build: no plan" | discovery said "confirmed OK" | Contradicted at runtime by R4 B10, now STU-11 |
| STU-03 pruning half | Housing change does not prune mortgage answers | Refuted (`screen.test.ts:40`). The reverse direction is the defect |
| Confirm decline for income and goals | Decline leaves stale data | Refuted by code: income is re-asked and goals are dropped. R4 B6 passed (income asked after "Not right") |
| iOS "Not confirmed yet" missing | Onboarding marks SMS done when not verified | Refuted by code for the onboarding card. The Flow checklist inconsistency stays a code-only note |
| Account double-tap "refuted by code" | Sheet unmounts before a second tap | The duplicate-row path was not seen. A different mechanism, tap-through, was found (ONB-06). Row count after the double tap was not checked |
| Income double-tap | Duplicate income source | Not reproduced: R2b I12 passed (one source) |
| UI-10 | Activate dead after a failed activation, or double activation | Not reproduced: R4 R3 passed (one plan, one activation) |
| UI-11, UI-13 | RTL chevrons and number/unit order | Not reproduced: R5 `rtlChevron` 0 and `numberDir` 0 |
| UI-17 (name) | 40-character name overflows titles at 320 | Not reproduced: S01-longname40 has no overflow. The UI-17 overflow seen is the opener chip (R5-F2) |
| R5 `slugAriaLabel` "buddget", `textClipped` step-1 heading, `stickyCtaOverlap` inside open sheets, skip-link 1×1 | Flags | False positives (R5 §2) |
| R2/R2b harness failures (H-A case, H-B debounce, H-C toStep, onb-5 fixture, H1 regex) and R4 O6, B11, R6, R8, R9 | Test failures | Harness or selector, not product (R2 §Failures, R2b, PR 92) |
| R3 reachability failure | Walker gap or product | Product: STU-10. The profiles that reached `retirement` pre-filled it in `known`, which the app never does (lead-verification) |
| studio-graph "STU-10 description stepper clamps" | Needs runtime | Id reassigned to the retirement defect. The stepper clamp stays an untested hypothesis (D.3) |

### D.3 Open hypotheses (not registered; not tested)

These were not run, so they are not counted as defects:
- **Engine H-1 to H-8** (engine.md §4):
  - a partial first month as income floor;
  - a tracked mortgage or card plus an answered one;
  - school overlapping the per-dependant benchmark;
  - a default 15% tax in AE/SA (also market-comparison P6);
  - `ceil(balance/12)` for long loans;
  - mixed income floored as a whole;
  - a Phone bill plus benchmark phone;
  - answered income differing from existing sources.
- **Opener:** a description stepper clamp turns "dependents: 0" into 1.
- **Studio:** `aiNote` is never shown after a fallback build (README-stu).
- **Onboarding:**
  - `OnboardingRoute` opens before `ready`, so `begin()` can be overwritten by the first pull;
  - the `skippedAt` merge across devices;
  - a stored `mixed` stability is saved back as fixed;
  - SMS permission telemetry can report `granted: true` on an Android denial;
  - push 'allowed' without an OS re-check;
  - the Flow checklist marks SMS done on "armed", not "verified";
  - unused leave-confirm copy;
  - the existing A2/A3 e2e Cash-sheet selector is stale (test debt).

---

## E. Financial accuracy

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

Reproduced from SAFETY.md. Campaign window: **2026-11-30 07:14:52 UTC → 10:48:39 UTC**. Every check is count-only, on live project `tzioppxwsljhlglyducm`, run from the lead session.

| Requirement | Result | Method |
|---|---|---|
| Emails sent through Resend | **0** | `select count(*) from public.email_log where created_at >= '2026-11-30 07:14:52+00'` (indexed `email_log_created_idx`) = 0. The count covers every user, testers included |
| Email-capable auth endpoints reached (whole project, every caller) | **0** | Edge logs for the window: 2,264 `/auth/v1/*` requests, of which 0 were `/otp`, `/recover`, `/signup`, `/resend` or `/magiclink`. `/auth/v1/admin/generate_link` was also 0 |
| Browser guard hits | **0** | `round4/guard.ts` failed no test in R2, R2b or R4; `flows.mjs` recorded `emailHits: []` in every R5 run |
| Synthetic users created | **180** | R2 44, R2b 60, R4 47, R5 29 (incl. smoke and exploration runs), R1/R3 0 (pure unit) |
| Max concurrent synthetic users from the campaign | **≤ 1 per runner, ≤ 3 across runners** | workers 1 and one user per test on each runner; R2b sampled every 20 s (max 1 own, 2 in all, the 2nd being the baseline user); at most 3 browser runners overlapped |
| Synthetic users left from the campaign | **0** | `auth.users` with `email like 'qa-e2e-%@buddget-qa.test' and created_at >= window start` = 0; every runner's `cleanup.ts --check-mine` = 0 |
| Pre-campaign synthetic user | 1, still present | Not ours. The owner asked to delete it; auto mode blocked `cleanup.ts --all`. Owner to run it now that no runner is active |
| Real Gemini calls | **2** | R4 O10 (opener) and R4 R10 (build), cap 3. Every other `/api/budget/ai` call was stubbed (`qa-ai` annotations) |
| Playwright workers | **1** | `QA_WORKERS=1` on every browser job |
| Concurrent test groups per runner | **1** | one spec file at a time, cleanup and 30 s pause between files |
| Database safety guard | **Passed** | live checks were catalog queries and counts only; no `SELECT *`, no `ANALYZE`, no load tests |

Incident (handled): in R5 the first smoke run was killed by SIGTERM, which skips the script's own cleanup. That left 1 synthetic user for a few minutes; it was deleted with `--mine` and the count returned to 0.

---

## H. Verification classification

**Automated verification** (tests written and run; pinned or `it.fails` means the defect was proven present)
- Onboarding web journey: R2b 60 tests, including the expected-fail pins for ONB-02, ONB-03 and ONB-05, and ONB-01.
- Studio graph: R3 walks, checks, options, and STU-01 to STU-08 (`it.fails`). STU-10 comes from the reachability failure.
- Engine invariants: 32 personas and ENG-01 to ENG-11 (R3).
- Studio browser: R4 41 passing tests, pinning STU-03, 04, 08, 09 ×2, OFFLINE, ENG-01 and ENG-21; STU-11 found.
- UI sweep: R5 F1 to F4 and F7 to F9 (metrics).
- Regression baseline: R1, 573 tests in two time zones.

**Manual verification required**
- ONB-06 on a real phone.
- R5 F5 (tap on the CTA under the Buddgy button) and F6 (metric only).
- All code-only items in D: ENG-12 to 20 and 22, UI-03, UI-04, UI-08, UI-09, UI-12, PERF-D2 to D7.
- The C8 headline conversion.
- H1 completion assertions.
- The UI-states that were mis-captured (S03/S04 reveal, S14 thinking screen).

**Native verification required**
- Automate step (SMS and push, Android and iOS): ONB-04, UI-06, UI-16, UI-18, UI-19.
- Android hardware back and iOS swipe-back in onboarding and in the builder (UI-05 native half, R6 Android path).

**Blocked**
- PERF-D1 needs a live analytics distribution query; it was not run under the DB-load rules.
- Deleting the pre-campaign synthetic user needs `cleanup.ts --all`, which auto mode refused.

**Explicitly not verified**
- **Native:** the Automate step (SMS on/off, iOS guide and "Not confirmed yet", push allow/deny/not now), push 30-day suppression, hardware back (onboarding and builder), iOS swipe-back.
- **ONB-06 device confirm:** only Playwright `dblclick` with `hasTouch`; the row count after the double tap was not checked.
- **Arabic onboarding screens** (S01 to S06 rendered in English in all `ar` variants); RTL onboarding layout; UI-12 RTL arrow.
- **Not reached in R5:** S16 (build mode with no income), S18 (missing plan), S10 (conflict step).
- **Slider at mobile widths** (classified only at 1440).
- **STU-05, STU-06, STU-07 in the browser** (they need seeded bills, card debt or a remembered profile). Unit only.
- **ENG-02 and ENG-03 in the browser:** R8 and R9 failed on harness. Unit only.
- **STU-02 direct browser assertion:** B11 failed on harness. Runtime evidence is indirect.
- **C8:** mixed-currency headline conversion.
- **H1:** completion assertions (`doneAt`, `onboarding_completed{budget:true}`).
- **Real Gemini quality:** only 2 calls (O10 situation, R10 build); everything else was stubbed.
- **ENG-21 through the direct no-income route** (only via STU-02).
- **R4 details:** per-test logs (R4-studio.md never pushed).
- **Deployment alias:** dev.buddget.app → `7e3fb65b` not read from Vercel.
- **Performance:** no load or latency measurement.
- **Process:** the independent review (W9).

---

## I. Release readiness verdict

**Not ready.**

Passing tests are not the basis for this verdict. Most passing studio tests **pin today's defective behaviour**. The evidence against release:

1. **A core journey is blocked (P0):** a person with no regular income cannot activate the plan the studio builds for them (ENG-21; R4 R5, EG8). The onboarding screen offers "I don't have regular income" as a first-class path, and the studio can reach a no-income plan on its own (STU-02).
2. **Plans can hold wrong amounts on fixed obligations without telling the person (P1):**
   - Confirmed at runtime: AI lowers rent (ENG-01, R4 R7) and the mortgage is lost after a correction (STU-03, R4 B2).
   - Confirmed by unit test: tax trimmed (ENG-02), support doubled (ENG-03), rent halved by a stale share (STU-07), car loan double-counted (STU-08), follow-ups cut (STU-01), core questions skipped (STU-02).
3. **Financial suitability is weak for the low and median incomes the market files describe:** groceries for four at 377 EGP, everyday lines dropped when rent reaches income, and Egypt utilities about 2x the market (section E).
4. **Large parts were not verified:** everything native, Arabic onboarding, and builder browser-back on devices (UI-05 is confirmed on the web).

**What would move this to "Ready with known non-blocking issues":**
- fix ENG-21, ENG-01, ENG-02, ENG-03, STU-01, STU-02, STU-03, STU-07 and STU-08;
- flip their pinned tests and `it.fails` cases to plain assertions, and re-run R3 and R4 green, with R8, R9 and B11 repaired;
- confirm ONB-06 on a phone;
- run the Arabic onboarding sweep and a native pass for the Automate step and back navigation.

The onboarding web journey alone is close to "Ready with known non-blocking issues" (ONB-01, 02, 03 and 06 are P2), but it hands off directly into the builder.
