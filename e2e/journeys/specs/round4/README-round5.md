# Round 5: coverage diff and new specs (onboarding + Studio)

Campaign 2026-11-30, W7 round 5. **Written, not run**: nothing here was compiled, type-checked or executed. The cloud
`qa-runner` runs it against `https://dev.buddget.app` (`QA_WORKERS=1 QA_RETRIES=0 --reporter=line,json`, one file per group,
then `cleanup.ts --mine` and `--check-mine`). `/api/budget/ai` is stubbed in every round 5 test (no `realAi`).

Rules applied everywhere (from R2, R2b, R4, R5): UI text matched case-insensitively and with a currency symbol allowed
between label and amount; every check after an action polls for the expected value; `systemCashId(user.id)` is excluded when
`payment_methods` are counted; `ai` options are fixtures; known defects are pinned as today's behaviour with a `known-bug`
annotation (`knownBug()`), never `test.fail` (the four onb `test.fail` tests were converted: B8, C2, I5, I6).

## 1. Brief rows against README-onb.md / README-stu.md (before round 5) and what round 5 adds

| Brief row | Covered before (round 4) | Gap | Round 5 |
|---|---|---|---|
| **Onboarding** | | | |
| Eligibility: new, resume, hidden after done/skip, flag off | B1, R1, H2, E2 | pre-rollout account (created before 2026-11-29), account with held data | **Blocked**: the `user` fixture creates and signs in the account before any seed, and `created_at` cannot be backdated without touching `auth.users` |
| Resume / cross-device | R2, R5, R7 (native record on web) | resume after Skip on steps 2 and 3; native-side record resumed on web from a real native session | onb-6 **R8**; onb-8 **N10** |
| Step inputs and edge cases | B1-B9, G1-G6, C1-C9, I1-I13 | C8 headline never checked (system Cash miscount); human-speed double tap | onb-3 **C8** (fixed), **C9a/C9b** |
| Identifier modes (last4 / label), provider catalogue breadth | none | not covered | not covered (low risk, sheet-level) |
| Automate (native step 5) | none (Native only) | SMS on / denied / Not now (ONB-04); push allow / Not now / denied / plugin rejects (UI-06); iOS "Not confirmed yet"; 6 steps | onb-8 **N1-N9** (`@native-sim`, web layer: **Native verification required** for the real OS) |
| Back / Skip on every step | Skip 1, 4, 5 (R1-R3); Back 3>2>1 (R4), 5>4 (I13), reveal Back (C4, I11); browser back (R6, wrong premise) | Skip on 2 and 3; in-app back gesture; Arabic Back (layout stays LTR by design) | onb-6 **R8** (Skip 2, 3), **R6** (iOS edge swipe, replaces browser back); onb-7 **A2** (RTL) |
| Language EN/AR | B9 (toggle only); R5 sweep measured English copy in `ar` | an Arabic journey | onb-7 **A1**, **A2** |
| **Builder** | | | |
| Entry points | I1-I6, E1-E9, H1-H4 | none open | - |
| Review and activation rules | R1-R5, R3 (dblclick) | human double tap on Activate | stu-7 **T3** |
| Opener 0 / 11 / 12 / max / max+1, error modes | O1-O9 | exactly 1,000 sent; 1,001 by fill | stu-7 **O1**; stu-2 **O6** count fixed |
| Question bank branching | B1-B12 | income types other than salary/freelance, pay frequencies, own (direct), paid off, family contribution | stu-7 **P-types, P-own, P-paid, P-family** |
| Confirm cards yes / no / conflict / partial | B5, B6 (income + debt, save only) | bills and goals cards; every intent; STU-05 / STU-06 | stu-7 **C-{save,goal,debt,mixed}-{right,notright}**; stu-6 **S5, S6**. Conflict screen: round3 `p-planner-conflicts` P1. Partial reading: O4. A card answered half Right / half Not right: not covered |
| Studio navigation, resume, build timeout, leave mid-build | B3, B9, B10 (STU-11, fixed), I4 (30 s hang) | refresh with a half-filled card; leave at 3 points by 3 exits; two tabs; offline build; double tap Continue / Build now | stu-7 **T1, T2, T4, T5, T6, L-{started,hang,fallback}-{tab,back,goto}** |
| "Not sure" on the 14 skippable questions | EG1, EG6 only | all 14 | stu-7 **N1, N2** (one run cannot meet all 14: schoolFees/childcare and rent/mortgage exclude each other, and later follow-ups fall under the stake floor; each run records what it met) |
| Build now at readiness 85% | B8 (appears) | exact threshold, percent in the label | stu-7 **B1** |
| No-income journey (ENG-21) | R5 (income answered 0) | the natural onboarding path | stu-7 **E1**, onb-5 **H6** (ENG-21 fixed: income 0 accepted) |
| **Persona axes** | | | |
| Country / currency incl. Other+USD, Other+EGP | onboarding B6, B7, M4-M9; Studio EG/AE/SA via `setMarket` | a Studio plan in Other+USD / Other+EGP | stu-7 **P-USD, P-EGP** |
| EN / AR | see above | a full Arabic Studio walk | not covered: the walker selects by English copy; screens are in the R5 sweep |
| Income types and frequencies | salary, freelance; Steady/varies (I9) | business, seasonal, mixed, benefits, allowance; weekly, every two weeks | stu-7 **P-types** |
| Housing variants | rent, company (B4), own via reopen (B2) | own + mortgage asked directly, paid off, with family | stu-7 **P-own, P-paid, P-family**. Quarterly / yearly rent: unit level only (`toFacts.test.ts`) |
| Household variants | solo, couple no income (EG6), family (EG5/AE5/SA5), couple shares by reopen (B7) | remembered couple then solo | stu-6 **S7** (STU-07). Couple "money kept separate": not covered |
| Transport | public, car owned / financed | taxi, on foot | stu-7 **P-own** (taxi), **P-paid** (on foot). Leased car: not covered |
| Debts incl. >36% / >50% | AE7, SA7, I4, B12 (all under 36%) | the two warning bands | stu-7 **P-debt40, P-debt60** |
| Savings | savingsOnHand in every persona | savings in tracked accounts (`savingsInTracked`) | not covered functionally (needs tracked accounts; R5 sweep S12 reached the card) |
| Goals | SA10 (I3) | goal saved skipped; declined known goal | stu-7 **N2**, **C-goal-***. anotherGoal / goalAdjust: not asserted |
| Zakat / retirement / investing | none (STU-10: the flow never asks retirement) | lines in a plan | stu-7 **P-zakat** (only reachable through the opener; recorded as STU-10 evidence) |
| Data history | none | ledger history changes the questions | stu-7 **P-history** (rentCheck from three months of rent; cashHeavy recorded) |

## 2. Round 5 test index (57 new tests; fixes to existing tests are listed separately)

| File | Test | Brief row | Defect / finding |
|---|---|---|---|
| onb-3 | C9b | step inputs: human double tap | ONB-06 (red here = human taps also tap through) |
| onb-6 | R8 | Skip on steps 2 and 3, resume | |
| onb-7 | A1 | Arabic journey: LTR layout (owner-confirmed 2026-11-30), Arabic copy and name, ٣٠٠٠ / ٥٠٠٠ saved as numbers, reveal maths, Studio opener in Arabic | |
| onb-7 | A2 | Arabic Back chevron on the left, not rotated (computed `rotate`, LTR by design), values kept, absent on step 1 | |
| onb-8 | N1-ios, N1-android | 6 steps, both Automate cards | |
| onb-8 | N2 | Android SMS Turn on, permission granted: Done, gate on; on the web host no token is stored | **ONB-07** (pinned; unit pin `src/lib/native/smsTracker.onb07.qa.test.ts`) |
| onb-8 | N3 | Android SMS permission denied: stays off | |
| onb-8 | N4-ios, N4-android | SMS "Not now" leaves the step, push never answered | **ONB-04** (pinned) |
| onb-8 | N5 | iOS push allowed | |
| onb-8 | N6 | push Not now: later + time; no push request after the click (status reads aside) | |
| onb-8 | N7 | iOS push denied by the OS | |
| onb-8 | N8 | push plugin rejects: not stuck | UI-06 (annotation: not reachable from the plugin) |
| onb-8 | N9 | iOS armed, no SMS: "Not confirmed yet" | finding: no action to reopen the guide |
| onb-8 | N10 | app record at Automate resumes on web at budget (5 of 5) | |
| stu-6 | S5 | bills card "Not right" | **STU-05** (pinned) |
| stu-6 | S6 | declined card debt keeps knownHighApr | **STU-06** (pinned) |
| stu-6 | S7 | "Just me" forgets the remembered couple answers; full rent | **STU-07** (fixed, asserted) |
| stu-7 | E1 | no-income natural path | **ENG-21** (fixed, asserted: income card starts at 0 and accepts it) |
| stu-7 | L-{started,hang,fallback}-{tab,back,goto} (9) | leave mid-build: 0 plans after started / hang, 1 draft after fallback, nothing activated, return | **STU-11** (fixed, asserted; counts in `STU-11:` annotations) |
| stu-7 | T1, T2, T3 | double tap Continue (last card), Build now, Activate | |
| stu-7 | T4 | reload with a half-filled card | |
| stu-7 | T5 | two tabs answering the same card | |
| stu-7 | T6 | offline for the last cards and the build | |
| stu-7 | C-{save,goal,debt}-{right,notright} (6), C-mixed-{right,notright} (2) | every intent x the four confirm cards | |
| stu-7 | N1, N2 | "Not sure" on the skippable questions (two runs) | |
| stu-7 | B1 | Build now exactly at 85% | |
| stu-7 | O1 | opener 1,000 sent exactly, 1,001 by fill | |
| stu-7 | P-USD, P-EGP | Other + USD / EGP Studio plans | ONB-02 context (no country: generic benchmark) |
| stu-7 | P-types | income types and pay frequencies | |
| stu-7 | P-own, P-paid, P-family | housing variants, taxi, on foot | |
| stu-7 | P-debt40, P-debt60 | debt share warnings | |
| stu-7 | P-zakat | zakat, retirement, investing | STU-10 (lead-verification: only via the opener) |
| stu-7 | P-history | data history: rent check | |

## 3. Fixes to existing tests

| Test | Change | Why |
|---|---|---|
| onb-1 B8, onb-3 C2, onb-4 I5, I6 | `test.fail` replaced by today's behaviour + `known-bug` | campaign rule; a broken setup now fails loudly |
| onb-3 C8 | count without `systemCashId(user.id)`, then assert the headline against the live `USD_EGP` rate (range 20-200 if the pair is bridged) | R2b C8: the third row is the untracked system Cash |
| onb-3 C9 | split: **C9a** dblclick (pinned ONB-06: lands on Income, one bank row), **C9b** two `touchscreen.tap` 150 ms apart (expects to stay) | tells whether a human double tap triggers ONB-06 |
| onb-5 H1, H5 | `/Income\s*(E£\s*)?5,000/i` | R2b H1: the chip carries the currency symbol |
| onb-6 R6 | browser back replaced by the iOS edge swipe (CDP touch events, fake iOS shell): step 2 > 1, then step 1 leaves like Skip | R2b R6: nothing listens to popstate; EdgeSwipeBack runs only on iOS |
| stu-2 O6, stu-3 B11 | 5 rows / 4 rows | R4: a rent reading also lists its defaulted frequency |
| stu-4 R6 | blur, then Save | R4: Save sits in `.sheet-cta`, hidden while `data-keyboard-open` (globals.css:745) |
| stu-4 R8 | asserts the tax answers were asked and reached `facts.taxReservePct`; the reserve is compared with the engine's 15% of the slow month | R4: the answers did reach the plan; `engineDraft` already repairs (trims the reserve) before the model call |
| stu-4 R9 | goal intent; asserts `supportsOthers` / `supportAmount` were asked | R4: the save intent's 4-question standard budget never asks supportsOthers |
| stu-helpers `recordPersona` | logs `income` (plan override, else live recurring sources), `incomeEngine` (draft sent to the build), `personaIncome` separately | lead-verification ENG-23 harness note |

## 4. Not covered, and why

- **Native verification required**: real SMS / push permission dialogs, the iOS Shortcut guide (complete / close), Android hardware back, push tokens, the iOS FCM token, the `getSession()` rejection behind UI-06. onb-8 and onb-6 R6 check the web layer only.
- **Blocked**: pre-rollout and held-data eligibility (needs a backdated or pre-seeded account).
- Not covered (low risk or unit level): identifier modes, provider catalogue, quarterly/yearly rent, couple "separate", leased car, debt kinds family/student/tax in the browser (enumerate.qa unit test walks them), savingsInTracked, anotherGoal/goalAdjust asserted, a full Arabic Studio walk.
- Housekeeping outside this owner's files: `e2e/README.md` does not list the round 5 specs yet.

## 5. R7a council changes (2026-11-30, owner-approved)

- The fake push bridge has `pushInitial` (OS state at start-up: `prompt` by default, `granted`, `denied`), kept apart from `push` (the dialog's answer). ios-1 passes `pushInitial: 'granted'`, so it keeps its earlier behaviour.
- N4 and N6 snapshot the call log before "Not now" and assert that no push request (status reads aside) follows it, and that `requestPermissions` / `register` never ran.
- These are expected-value and fake-bridge changes, not selector or wait fixes. Report: `docs/qa/campaign-2026-11-30-onboarding-budget/runs/R7a-onboarding.md`.
