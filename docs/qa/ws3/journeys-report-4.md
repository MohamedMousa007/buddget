# QA report, round 4: WS3 journeys on dev 06b870d (not run: database too slow)

- **Build:** `https://dev.buddget.app`. `/api/health` reports commit `06b870d` (`integration/ws3-open-prs` @ `06b870d`), region fra1. This build includes PR #78 (a 30 s plan-read cache) and migration 0374.
- **Data:** Supabase `tzioppxwsljhlglyducm`, still on its small compute.
- **Result:** **no suites run.** The pre-check failed, and the brief says to stop and report when that happens.

## Pre-check (pass mark: auth health and a one-row REST read both under 2 s, three times)

The probes were light: two requests every 10 minutes (UTC, 2026-11-29), then three in a row with a 15 s cap.

| Time (UTC) | `auth/v1/health` | REST `budget_plans?select=id&limit=1` |
|---|---|---|
| 03:07 | 200, 5.1 s | 200, 20.7 s |
| 03:18 | 200, 0.7 s | timeout (30 s) |
| 03:28 | 200, 10.7 s | timeout (30 s) |
| 03:39 | 200, 12.5 s | **503**, 6.0 s |
| 03:49 | 200, 6.4 s | 200, 5.2 s |
| 03:59 | 200, 1.9 s | 200, 27.2 s |
| 04:09 | 200, 9.4 s | 200, 8.7 s |
| 04:20 | 200, 12.3 s | 200, 28.9 s |
| 04:31 | 200, 19.4 s | 200, 16.3 s |
| 04:37 / 04:37 / 04:38 | timeout (15 s) ×3 | timeout (15 s) ×3 |

- **Pass mark:** not met once in about 90 minutes. Only one auth probe came in under 2 s, and no REST probe did.
- **Not the network:** one timed request connected in 0.1 ms and finished TLS in 0.1 s, but its first byte took 13 s. The delay is on the Supabase side.
- **Not the app host:** dev's `/api/health` answered at once.

## Not run (all deferred to the next healthy window)

- `round3/w-money` W4 (the clean rerun owed from round 3)
- WS3 set: `h2-add-card-account`, `round3/t-topup-merge`, `u-ws3-ui`, `v-ws3-council`
- Money and accounts suites, and the other suites

No spec changes were made in this round.

## Synthetic users

`cleanup.ts --check-mine` reports **0 left** (ledger 397). This includes the 2 users that round 3 left behind when its deletes timed out (504); they are gone now.

**Correction to round 3:** `journeys-report-3.md` (branch `qa-report/ws3-journeys-3`, no PR opened) said 0 left. The last count in that round actually showed 2. This round replaces that report.

## Suggestion

- **Why we stopped:** the project stayed this slow even with almost no load from QA, so the cause is the database itself, not the test traffic.
- **Before the next run:** check its CPU and IO and `get_advisors`, and whether migration 0374 or the new cache changed the query mix.
- **Then:** run round 4 as briefed once the pre-check passes.

## Verification labels

- **Blocked:** everything in round 4, because the live Supabase project did not meet the pre-check.
- **Automated verification:** none this round.
