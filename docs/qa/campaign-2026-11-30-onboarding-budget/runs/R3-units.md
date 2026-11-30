# R3: Studio graph enumeration and engine invariants (pure unit run)

- Date: 2026-11-30, cloud `qa-runner`
- Source: branch `claude/buddgy-qa-campaign-plan-833337` at `d5bc8f0`
- Scope: pure Vitest only. No browser, server, network, database or synthetic users.
- Files: `src/lib/budget/flow/enumerate.qa.test.ts` (W2) and `src/lib/budget/engine.invariants.qa.test.ts` (W3)

## 1. Type check

`NODE_OPTIONS=--max-old-space-size=4096 npx tsc --noEmit -p tsconfig.json`: exit 0, **0 errors** in the whole project. `tsconfig.json` includes `**/*.ts`, so both draft files were compiled. Neither file has any errors.

## 2. Vitest results

Command: `TZ=Africa/Cairo npx vitest run <file> --reporter=verbose` (not silent).

| File | QA_N | Passed | Expected fail (`it.fails`, still green) | Failed | Total |
|---|---|---|---|---|---|
| `engine.invariants.qa.test.ts` | n/a | 357 | 11 (ENG-01..11) | 0 | 368 |
| `enumerate.qa.test.ts` | 20 (default) | 10 | 8 (STU-01..08) | **1** | 19 |
| `enumerate.qa.test.ts` | 200 | 10 | 8 (STU-01..08) | **1** | 19 |

Combined first run: 2 files (1 failed, 1 passed), 387 tests: 367 passed, 19 expected fail, 1 failed, 5.0 s. The QA_N=200 run took 14.5 s.

### `it.fails` readings

All 19 `it.fails` cases stayed green, so every defect read from the code was **reproduced**: STU-01..08 and ENG-01..11. None turned red, so no case is marked "defect reading not reproduced". The ENG-05 and ENG-11 control cases passed too.

### Failures

**`enumerate.qa.test.ts > W2 studio graph enumeration > every question is reachable from some intent and starting profile`** (`enumerate.qa.test.ts:253`). This is a plain `it`, not `it.fails`. It failed in both runs. First 15 lines at QA_N=20:

```
AssertionError: expected [ 'insurancePremium', …(2) ] to deeply equal []

- Expected
+ Received

- []
+ [
+   "insurancePremium",
+   "retirement",
+   "retirementAmount",
+ ]

 ❯ src/lib/budget/flow/enumerate.qa.test.ts:256:66
    254|     const p = pool()
    255|     const all = new Set(INTENTS.flatMap((i) => [...p.byIntent[i]]))
    256|     expect(NODES.filter((x) => !all.has(x.id)).map((x) => x.id)).toEqu…
```

At QA_N=200, the walker reached `insurancePremium` too. The only questions it never reached were `retirement` and `retirementAmount` (105 of 107 reached in 5,600 walks).

Reading, for triage. Not decided here, and no product code was changed:
- `retirement` is a std node with stake 0.25 (`nodes.ts:104`). `retirementAmount` is its follow-up (`nodes.ts:105`). The discovery report already says `retirement` is "rarely asked unless the higher-stake std answers are already known" (`discovery/studio-graph.md:203`).
- The two starting profiles that seed the higher-stake answers, `rich` and `lowStd`, also seed `retirement: 'employer'` in `known`. So `retirement` is never asked from them, and `retirementAmount` never unlocks.
- Two readings are possible. (a) Product: a user who has not answered the low-stake std questions never gets asked about retirement, because the stake floor cuts it every time. That would be a new STU defect. (b) Walker coverage gap: the test needs a profile like `lowStd` without `retirement`. The owner or W2 author should pick one. If the answer is (b), the fix is one profile line in the test file. I did not make that fix, because it changes what the test measures, not its setup.
- `insurancePremium` depends on sampling. It needs `lifeInsurance = true` (`nodes.ts:103`). It was reached at QA_N=200, so it is not a defect.

## 3. Test-file fixes

**None.** Both files compiled cleanly and ran without any import, signature or setup error. The one failure is an assertion about the graph, so neither file was edited.

## 4. Deliverables

- `runs/R3-coverage.json`: the two `QA_COVERAGE` objects, unchanged except for a `run` key (`"QA_N=20"`, `"QA_N=200"`), stored as a JSON array.
  - QA_N=20: 560 walks, 104 of 107 nodes reached, never reached: `insurancePremium`, `retirement`, `retirementAmount`.
  - QA_N=200: 5,600 walks, 105 of 107 nodes reached, never reached: `retirement`, `retirementAmount`.
  - Each object also lists the missing nodes per intent (`byIntent`).
- `runs/R3-personas.jsonl`: all 32 `QA_PERSONA` lines from the engine run (EG, AE and SA archetypes), verbatim.
  - All 32 have `ok: true`.
  - Three have non-blocking `goalShortfall` issues: `EG-`, `AE-` and `SA-savings-multiple-goals`, three goals each.
  - Persona figures are marked "placeholder pending market research".
