# R4: Studio budget builder and entry points (stu-1 … stu-5)

- Runner: cloud `qa-runner`, branch `claude/buddgy-qa-campaign-plan-833337` @ `41a089d`, target https://dev.buddget.app, project `mobile`, workers 1, retries 0, `Africa/Cairo`.
- Date: 2026-11-30, 09:13–09:30 UTC.
- Preflight: the email-endpoint grep over `round4/` printed nothing. `cleanup.ts --check-mine` returned `ledger 0, still on the server 0`.
- Each file ran first with `--grep-invert @real-ai`. After that, `@real-ai` O10 (stu-2) and R10 (stu-4) ran once each. After every file the runner ran `cleanup.ts --mine` and then `--check-mine` (0 every time), and waited 30 s.
- STOP conditions: none was hit, so there is no `STOPPED.md`.
  - The guard reported no email endpoint.
  - `--check-mine` was 0 after every file.
  - A 45 s poll of my ledger users on the server never saw more than 1 at a time.
- Personas: 19 `QA_STUDIO_PERSONA` lines are in `R4-personas.jsonl`.
- Screenshots: in `R4-evidence/`.

## Totals

| File | Passed | Failed | Skipped |
|---|---|---|---|
| stu-1-intents | 6 | 0 | 0 |
| stu-2-opener (stubbed) | 8 | 1 | 0 |
| stu-2 O10 @real-ai | 1 | 0 | 0 |
| stu-3-branching | 10 | 2 | 0 |
| stu-4-review (stubbed) | 6 | 3 | 0 |
| stu-4 R10 @real-ai | 1 | 0 | 0 |
| stu-5-entry | 9 | 0 | 0 |
| **Total** | **41** | **6** | **0** |

Real-AI calls: **2** (O10: 1 situation call; R10: 1 build call). The cap was 3. Every other `/api/budget/ai` call was stubbed (`real 0` in each `qa-ai` annotation).

Synthetic users: **47** created over the whole run (ledger 47), **0** left on the server at the end. The most that existed at once was 1.

## Failures

### stu-2 O6: 500, then malformed, then "Try again" reads it (`R4-evidence/stu-2-O6.png`)
```
Error: expect(locator).toHaveText(expected) failed

Locator:  getByRole('heading', { name: /^I picked up \d+ things?$/ })
Expected: "I picked up 4 things"
Received: "I picked up 5 things"
Timeout:  30000ms

Call log:
  - Expect "toHaveText" getByRole('heading', { name: /^I picked up \d+ things?$/ }) with timeout 30000ms
  - waiting for getByRole('heading', { name: /^I picked up \d+ things?$/ })
    63 × locator resolved to <h2 class="...">I picked up 5 things</h2>
       - unexpected value "I picked up 5 things"
```
**Call: harness, a wrong expected count.**
- The behaviour under test works: 500, then the failure text with the user's text kept, then malformed, then the failure text again, then a successful read, with 3 situation calls.
- The stub returns 4 facts (income, incomeType, housing, rent). When `rent` is present, the page also lists "How often do you pay it? Monthly" (`rentFreq`; see `situationAi.ts:15` and `conflicts.ts:17,45`). That makes 5 rows.
- If the owner thinks a defaulted frequency should not be listed as something Buddgy "picked up", that is a product question. It is not a regression.

### stu-3 B10: leaving mid-build creates no plan; coming back builds once (`R4-evidence/stu-3-B10.png`)
```
TimeoutError: locator.click: Timeout 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /^Save more/ })

  at round4/stu-helpers.ts:246  (openStudio -> goto('/budget-setup') -> intent button)
  at stu-3-branching.spec.ts:212
```
**Call: likely a product defect** (needs the owner's confirmation of the intended behaviour).
- From the trace:
  - 09:21:03: the opener is skipped (situation 500).
  - 09:21:06: the build call hangs (stubbed).
  - 09:21:07: the user goes to `/flow`. The spec's immediate check `serverPlans = 0` passes.
  - 09:21:08.5, 09:21:09.6 and 09:21:11.3: three `POST /rest/v1/budget_plans`.
- The abandoned build therefore still writes a "New budget · Draft" plan (EGP 7,000, saves 22%) after the user leaves.
- `/budget-setup` then opens the Budget page with that draft instead of the intent chooser, so "Save more" never appears.
- Net effect: leaving mid-build is not abandoning it. The user comes back to a plan they never saw reviewed.

### stu-3 B11: STU-02, an opener reading in a later module skips income (`R4-evidence/stu-3-B11.png`)
```
Error: expect(locator).toHaveCount(expected) failed

Locator:  locator('main').getByRole('button', { name: /^Change: / })
Expected: 3
Received: 4
Timeout:  20000ms

Call log:
  - waiting for locator('main').getByRole('button', { name: /^Change: / })
    44 × locator resolved to 4 elements
       - unexpected value "4"
  at stu-3-branching.spec.ts:226
```
**Call: harness, a wrong expected count.**
- Same cause as O6. The rows are housing "I rent", rent "E£ 4,000", "How often do you pay it? Monthly" and debts "No".
- The STU-02 path itself was not reached because the test stopped at line 226, so STU-02 is unverified in this run.

### stu-4 R6: edit a line from its segment, then delete it (`R4-evidence/stu-4-R6.png`)
```
TimeoutError: locator.click: Timeout 30000ms exceeded.
Call log:
  - waiting for getByRole('dialog', { name: 'Groceries' }).getByRole('button', { name: 'Save', exact: true })

  at stu-4-review.spec.ts:114
```
**Call: harness, a selector problem.**
- The line sheet has no Save button. The amount was typed (1,234 SAR, "7% of your income") and the sheet appears to save as you edit or on close.
- Correct selectors, from the page snapshot (dialog "Groceries"):
  - `textbox "Monthly amount"`
  - `button "Delete line"` (trash icon)
  - `button "Close"`
  - `button "Currency, SAR"`
  - `switch "Essential"`
  - `switch "Lock from Buddgy"`
  - `button "Spending from Groceries"`
- The edit-and-persist step should close with `Close`, or wait for the local and server value with no click at all.
- Delete was not reached, so line edit and delete persistence are unverified.

### stu-4 R8: ENG-02, the freelancer's tax reserve is trimmed by repair (`R4-evidence/stu-4-R8.png`)
```
Error: the engine reserves tax (15% of the 6,000 slow month)

expect(received).toBeGreaterThan(expected)

Expected: > 0
Received:   0

  at stu-4-review.spec.ts:143
```
**Call: harness (persona answers not reached); ENG-02 is not reproduced and not cleared.**
- The engine draft sent to the build had no `Tax reserve` line. `engine.ts:435` creates one only when `taxSetAside = not_yet` with a `taxPct`.
- `taxSetAside` and `taxPct` are stake-weighted `follow` questions (`nodes.ts:27-28`). The walker's `STD_BUDGET` or stake floor most likely skipped them, so EG4's answers never reached the facts.
- To settle it, re-run with `w.screens` logged for EG4. If `taxSetAside` was answered `not_yet` and there is still no Tax reserve line, it becomes a product defect.

### stu-4 R9: ENG-03, family support planned twice (`R4-evidence/stu-4-R9.png`)
```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 2000
Received: undefined

  at stu-4-review.spec.ts:154
```
**Call: harness (persona answers not reached); ENG-03 is not reproduced and not cleared.**
- EG9's plan (in personas, "ENG-03 supports family") has neither a `Family support` bill nor an everyday `Family` line: Rent 8000, Utilities 1500, Safety net 2367, and seven everyday lines without Family.
- The double-count cannot be shown without `supportsOthers = true`. `toFacts.ts:82` adds "Family support" whenever `supportsOthers === true`, so the answer most likely never reached the facts (the question was skipped by the walk, or answered from a fallback).
- Re-run with `w.screens` logged. If `supportsOthers = true` and `supportAmount = 2000` were answered and still no Family support line appears, it becomes a product defect.

## Annotations

### known-bug (recorded by passing tests, so the pinned behaviour is still present)
- **STU-OFFLINE** (O9): a draft resumed online with an empty trail shows the opener again, and its reading overwrites answers already given.
- **STU-03** (B2): a reopened screen reveals follow-ups only inside its own group (flow.ts:36,198); mortgagePayment is never asked after rent -> own, so the plan has no Mortgage line (toFacts.ts:69).
- **STU-09** (B3): reopen submits do not push the Back trail (StudioPage.tsx:187), so Back loses the reopen edit without notice.
- **STU-09** (B9): the Back trail is component state (StudioPage.tsx:84), so a resumed run has no Back and no Build now until one more card is answered.
- **STU-04** (B4): nodes.ts:38 promises "we add them as a bill" for company housing, but engine.ts:95,112 adds utilities only for rent or own.
- **STU-08** (B12): carOverlap needs debtKinds, which is answered only after the life module (flow.ts:7-10, nodes.ts:60); debtMinimums adds both carPayment and loanMin (derive.ts:50,54).
- **ENG-21** (R5): the plan is saved without incomeOverride (StudioPage.tsx:223-229), so review measures it against projected income 0 and canActivate is false.
- **ENG-01** (R7): budgetAi.ts:132 lets the model move fixed obligations by up to 25%; with the rent-25 stub, Rent was lowered and kept.
- **ENG-03** (R9): annotated, but the test failed before it could show the bug (see above).

### Other annotations
- I4 `stake-floor`: every persona debt field was asked; no STU-01 candidates. `std-budget`: transportMode and carOverlap were not asked.
- I5 `behaviour`: the save run is not resumed under the goal intent; its draft stays on the device until a run with no draft commits.
- O1 `needs-runtime`: a 1001-character fill left 1000 characters (maxLength 1000).
- B7 `walk`: income > payFrequency > housing > housingChange > household.
- B8 `readiness`: Build now appeared after 9 cards; the next card was savingsOnHand.
- E3 `finding`: the essentials, debt and saver templates render only behind `NEXT_PUBLIC_LEGACY_BUDGET_BUILDER=1`.
- E9 `chat`: the in-chat run to "Review and save in the builder" is not driven.
- O10 `real-ai`: the real model read income 14,000, rent, rent 7,000, Monthly, family support No and Public transport (6 rows).
- R10 `real-ai`: Rent stayed 3,431 after the real refinement, the same as stated, so ENG-01 was not triggered this time.

### qa-ai, per test
| Test | Calls | Real |
|---|---|---|
| stu-1 I1–I4, I6 | 2 each | 0 |
| stu-1 I5 | 1 | 0 |
| stu-2 O1–O5, O7–O9 | 1 each | 0 |
| stu-2 O6 | 3 | 0 |
| stu-2 O10 | 1 | **1** |
| stu-3 B2, B4, B8, B10, B12 | 2 each | 0 |
| stu-3 others | 1 each | 0 |
| stu-4 R1–R9 | 2 each | 0 |
| stu-4 R10 | 2 | **1** |
| stu-5 E1–E7, E9 | 0 | 0 |
| stu-5 E8 | 1 | 0 |

## Summary for the spec author (no spec was edited)
- O6 and B11: count `rentFreq` (the "How often do you pay it?" row) whenever the reading has `rent`. O6 expects 5 rows and B11 expects 4.
- R6: the line sheet has no Save button. Use `Close`, or no click at all, then wait for the stored value.
- R8 and R9: log `w.screens` and make sure the walker answers `taxSetAside`/`taxPct` (EG4) and `supportsOthers`/`supportAmount` (EG9) before asserting on ENG-02 and ENG-03.
- B10: likely a real defect (an abandoned build still writes a draft plan). Worth a ticket once the owner confirms the intended behaviour.
