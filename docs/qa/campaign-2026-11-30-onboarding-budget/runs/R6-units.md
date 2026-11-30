# R6: round-5 logic suites (pure unit tests)

- Branch under test: `claude/buddgy-qa-campaign-plan-833337` @ `eebd1e7` ("test(qa): round5 pure suites ...")
- Run on 2026-11-30 by the cloud QA runner. Only pure unit tests were run: no browser, server, network, DB or synthetic users.
- Env: `TZ=Africa/Cairo`, Vitest `--reporter=verbose` without `--silent`.
- Raw lines: `R6-fuzz.jsonl` (every `QA_FUZZ` and `QA_FUZZ_SUMMARY` line, each tagged with its run) and `R6-coverage.json` (`QA_COVERAGE` for each enumerate run).

## 1. Type check

`NODE_OPTIONS=--max-old-space-size=4096 npx tsc --noEmit -p tsconfig.json`: **exit 0, no errors.**

## 2. Per-file results

| File | Default run | Re-run |
|---|---|---|
| `src/lib/budget/flow/enumerate.qa.test.ts` | PASS 21/21 | `QA_N=200`: PASS 21/21 (16 s) |
| `src/lib/budget/engine.invariants.qa.test.ts` | PASS 371/371 | n/a |
| `src/lib/budget/flow/answerFuzz.qa.test.ts` | **FAIL** 6/7 (`no invariant is violated`) | `QA_FUZZ_N=1500`: **FAIL** 6/7 (34 s) |
| `src/lib/onboarding/exhaustive.qa.test.ts` | PASS 22/22 | n/a |
| `src/lib/budget/aiContracts.qa.test.ts` | PASS 53/53 | n/a |
| `src/lib/buddgy/plan/chatPlan.qa.test.ts` | PASS 21/21 | n/a |
| **Total** | 494 passed, 1 failed (495) | |

## 3. Findings

### 3.1 Pinned-defect assertions

Every pin held: no pinned assertion failed. These 28 tests name a defect id: STU-01..08, STU-10, ENG-01..11 and ENG-23.

Not every listed id has a pin. These ids appear nowhere in the six files: **STU-09, STU-11, STU-12 and ENG-12..22.** They may be pinned in another suite. If they were meant to be in round 5, they are missing.

### 3.2 `QA_FUZZ` rule violations

Only one rule fired: `answered-amount-missing`.

| Run | Walks | Cells | Violations | byRule |
|---|---|---|---|---|
| default (N=300) | 1,200 | 1,152 | 14 | `answered-amount-missing: 14` |
| `QA_FUZZ_N=1500` | 6,000 | 1,152 | 61 | `answered-amount-missing: 61` |

No other rule fired. That includes obligations, over-income, buffer, duplicate lines or links, the 30% refine band, non-finite or negative amounts, determinism, walk termination and build-without-income.

The violations fall into two different bugs:

#### F-R6-1: a debt with a balance of 0 and a payment above 0 is dropped from the plan (expected finding)

Each case answers a balance of 0 and a monthly payment above 0. The plan then has no linked debt line, so the monthly payment disappears.

The test prints at most 50 `QA_FUZZ` lines. In the N=1500 run, 49 of the 50 printed lines are this bug:

| Payment field | Balance answered | Printed (N=300) | Printed (N=1500) |
|---|---|---|---|
| `loanMin` | `loanBalance=0` | 6 | 17 |
| `familyMonthly` | `familyOwed=0` | 4 | 12 |
| `studentMin` | `studentBalance=0` | 2 | 13 |
| `cardMin` | `cardBalance=0` | 2 | 7 |

The 11 violations past the print cap were not printed, so their split is unknown.

Minimal examples (debt answers only; the full answer sets are in `R6-fuzz.jsonl`):
- **seed 20461403**, intent `debt`, cell `{known: debts, SA/SAR, band: mixed}`: `debtKinds=[family, loan]`, `familyOwed=0`, `familyMonthly=150`, `loanBalance=900`, `loanMin=3600`. Result: `familyMonthly=150` is missing.
- **seed 20461413**, intent `debt`, cell `{known: income, Other/AED, band: mixed}`: `debtKinds=[family, loan, bnpl]`, `loanBalance=0`, `loanMin=600`, `loanApr=15_25`. Result: `loanMin=600` is missing.

#### F-R6-2: a worst month under 0.5 switches the plan to spend basis with income 0 (expected finding)

There was 1 violation in the N=1500 run and none at N=300.

- **seed 20461694**, intent `debt`, cell `{known: none, Other/EGP, band: mixed}`: `income=1`, `incomeType=freelance`, `lowMonth=0.37`, `studentBalance=0`, `studentMin=1`, `housing=own/paid_off`, `household=solo`. The repaired draft has `income=0`, so the check `income=1` fails.

Root cause, read from the code and confirmed with a throwaway probe test (deleted, not committed):
1. `engine.ts:89-90` (`incomeBasis`) treats any `incomeFloor > 0` as the basis and returns `Math.round(min(floor, income))`.
2. A worst month of 0.37 therefore rounds to 0.
3. At `engine.ts:305`, `statedIncome <= 0` then sets `spendBased`.
4. In this walk, the engine returned 0 lines and `income=0`, and repair reported `noIncome`.

The guard comment at `engine.ts:88` says a worst month of 0 "must not turn a known income into 'no income'", but a value between 0 and 0.5 does exactly that.

The probe used `income=20000` with the same answers:

| `lowMonth` | basis | planIncome |
|---|---|---|
| 0.37 | spend | 0 |
| 0.49 | spend | 0 |
| 0.50 | income | 1 |
| 0.51 | income | 1 |
| 1 | income | 1 |

The fuzz hits this rarely. It needs the `decimals` sub-band on `lowMonth` with a very small income, so the generated value is `x.37` with `x = 0`.

A side observation that is not a fuzz rule: with `lowMonth` from 0.5 to 1, a 20,000 income is planned on 1. This follows the "plan on the worst month" design, but no lower bound is applied. The owner should judge whether that is intended.

### 3.3 Other assertion failures

None. `enumerate` at `QA_N=200` reached all 107 of 107 nodes (`never: []`). The missing-per-intent lists are in `R6-coverage.json`.

## 4. Test-file fixes

None. No test file or product file was changed.
