# G5: STU-11 gate (leave mid-build)

Date: 2026-11-30. Target: https://dev.buddget.app. Fix under test: `2db72471` (`LEAVE_GRACE_MS` = 1 s in `StudioPage.tsx`).

**Verdict: the STU-11 fix holds.** When the user leaves mid-build at the `started` or `hang` point, **0 plans** are left on the server. This holds for all three exits (Flow tab, browser back, full navigation) in both runs. B10 passed 3 out of 3. No known-bug annotation fired anywhere.

## Preflight (all passed before any run)

| Check | Result |
|---|---|
| `dev` HEAD | `b35ba65b6ed3f697e26471cf83ab7280d02d3bc1` (= `claude/qa-gate-1130`) |
| `/api/health` commit | `b35ba65` (same after the runs) |
| Supabase project in the bundle | `tzioppxwsljhlglyducm.supabase.co` (2 chunks, no other project) |

## Run settings

- `QA_BASE=https://dev.buddget.app`, `QA_WORKERS=1`, `QA_RETRIES=0`, project `mobile`, `--reporter=line,json`.
- AI stubbed through the round-4 guard (`realAi` off).
- After every run: `cleanup.ts --mine`, then `--check-mine`.
- Grep used for the leave tests: `-g "L-(started|hang|fallback)-"`. The brief's `-g "L-"` ignores case, so it also matched `C-goal-right` and `C-goal-notright` ("goa**l-**"). The narrower grep selects exactly the 9 L-* tests.

## B10 (`stu-3-branching.spec.ts`), 3 runs

| Run | Result | Time | Plans after leaving (server) | Second `openStudio` | Build calls | Income records | Real AI |
|---|---|---|---|---|---|---|---|
| 1 | passed | 23.1 s | 0 | reached review (not a draft plan) | 2 (of 3 AI calls) | 1 (reused) | 0 |
| 2 | passed | 17.7 s | 0 | reached review | 2 | 1 | 0 |
| 3 | passed | 17.3 s | 0 | reached review | 2 | 1 | 0 |

These checks were green in every run: `no plan from the abandoned build`, the second `openStudio` reaching review, and `the income record made before the first build is reused`. The resumed plan was EG1: income 7000, 11 lines, total 7000.

## L-* (`stu-7-edge.spec.ts`), 2 runs

Plan counts come from the `STU-11:` annotation: server plans before leaving, then 10 s after.

| Test | Run 1 before → after | Run 1 return | Run 2 before → after | Run 2 return | AI calls (real) |
|---|---|---|---|---|---|
| L-started-tab | 0 → **0** | chooser | 0 → **0** | chooser | 3 (0) |
| L-started-back | 0 → **0** | chooser | 0 → **0** | chooser | 3 (0) |
| L-started-goto | 0 → **0** | chooser | 0 → **0** | chooser | 3 (0) |
| L-hang-tab | 0 → **0** | chooser | 0 → **0** | chooser | 3 (0) |
| L-hang-back | 0 → **0** | chooser | 0 → **0** | chooser | 3 (0) |
| L-hang-goto | 0 → **0** | chooser | 0 → **0** | chooser | 3 (0) |
| L-fallback-tab | 0 → 1 [draft] | budget page | 0 → 1 [draft] | budget page | 2 (0) |
| L-fallback-back | 0 → 1 [draft] | budget page | 0 → 1 [draft] | budget page | 2 (0) |
| L-fallback-goto | 0 → 1 [draft] | budget page | 0 → 1 [draft] | budget page | 2 (0) |

- Results: run 1, 9 passed (6.9 m); run 2, 9 passed (7.1 m). No test failed.
- **started / hang: 0 plans in 12 out of 12.** Before the fix, these left 1 draft "New budget" in this state. The `known-bug STU-11` annotation did not fire in any test.
- **fallback: 1 draft, saved before leaving, as designed.** Nothing was activated: `active_budget_plan_id` stayed null.
- Every test ended with exactly 1 plan and 1 income record after the return.
- **Local count.** The L-* spec reads only the server count. The local side shows through the return: after started and hang, `/budget-setup` showed the chooser, so the draft was kept and there was no local plan. It did not show a budget page with a plan. In B10, the second `openStudio` landed on review, not on a draft plan.

## Hangs and 504s

There were none: no skeleton hang, no 504, no "Loading…" stall, and no retry or rerun was needed. The longest test took 62.8 s (fallback, which includes the 30 s timeout).

## Safety counts

| Count | Value |
|---|---|
| Synthetic users created | 21 (3 for B10, 18 for L-*); all `qa-e2e-*@buddget-qa.test` via the `user` fixture |
| Users left | **0** (`--check-mine` after every run and at the end: "still on the server 0") |
| Guard email-endpoint hits | **0** (the guard fails a test on any hit, and all 21 passed) |
| Real AI calls | **0** (`qa-ai` annotation: real 0 in all 21 tests) |
| Concurrent synthetic users | 1 at most (1 worker, the fixture deletes each user at teardown) |
