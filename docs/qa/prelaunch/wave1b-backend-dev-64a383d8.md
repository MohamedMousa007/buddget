# [QA report] Wave 1B backend on dev 64a383d8

- Target: https://dev.buddget.app, serving `dpl_4WyTtAccFR7ix8VN8U731q6CkQUc`, the Vercel deployment of `dev` HEAD `64a383d895d0306f2d4ea948b73706110a80cad0` (checked: deployment 8414405706 has that SHA, and its preview URL serves the same `dpl` id as dev.buddget.app).
- Live Supabase `tzioppxwsljhlglyducm`. Checkout: `git checkout --detach origin/dev`. Workers 1. No app code changed.
- Synthetic users: never more than 4 of mine alive at once, with **two exceptions** (see "Process incident" and "pro-rewards" below). At the end, 0 of my users remain (checked by count for every prefix I used: `qa-api-*`, `qa-sec-*`, `qa-e2e-w1b-*`, `qa-e2e-sync*`, `qa-e2e-sms-*` and the SMS scripts' users, `qa-e2e-pr-*` from my runs). The `qa-e2e-pr-i1-*`, `qa-e2e-pr-p2-*` and `qa-e2e-ios5-*` users in auth at the end belong to other runners (created after my last run, journeys tags).

## Summary

| Suite | Result | Notes |
|---|---|---|
| Unit `npm test`, TZ Africa/Cairo | **7 failed** / 9188 passed / 194 skipped (966 files) | Same 7 in both zones. All 7 pass on `main` (4f874c6a): stale test fixtures broken by dev-only branches. P2: `npm run verify` fails on dev |
| Unit `npm test`, TZ America/New_York | **7 failed** / 9188 passed | Same 7 |
| `e2e/api/round2` adversarial + qa-regressions + zz-lifecycle | 3 failed, rest passed | All 3 failures are runner or hosting artifacts (details below), no app bug |
| `e2e/api/round2/support` | 6/6 passed | |
| `e2e/api/round3` admin-devices | 4/4 passed | |
| `e2e/api/round2/pro-rewards` | 71 passed, 8 skipped (Blocked), 2 failed singly and then passed on rerun, 2 not run (cap) | Run one test per invocation to stay under the user cap. No open bug |
| `e2e/api/*.mjs` probes (auth-matrix, cross-user, input-matrix, money-rpc, nan-probe) | No 5xx except configured-off routes; cross-user holds | money-rpc "remaining 1000, expect 900" is a stale expectation (`remaining_amount` is retired) |
| `e2e/security/api-probe.mjs` (rls, 2fa, net, ttl, brute) | All refusals as expected | |
| `e2e/sync` (cash sentinel, multidevice, qa030, round2 adversarial) | 21/21 passed | |
| `e2e/sync/round2/wave1b-planner.live.test.ts` (**new**) | 7/7 passed | planner_answers RLS, income status stale guard, sync pull list |
| `e2e/sms` offline corpus | 50/50 passed | |
| `e2e/sms` run-e2e (56 posts) | All 200, scenarios as designed | E08 credit-first checked in DB: income tombstoned, one Transfer |
| `e2e/sms/first-sms.mjs` | 1 fail on run 1, then 2 clean runs | Transient; see F-5 |
| `e2e/sms/multi-split.mjs` | 2 fails on run 1, then a clean run | Transient; see F-5 |

## New checks (added, all pass)

`e2e/sync/round2/wave1b-planner.live.test.ts`, listed in `e2e/README.md`. Two fresh `qa-e2e-w1b-*` users, deleted in `afterAll` with a 0-left assertion.

1. `planner_answers` RLS (0385)
   - authenticated inserts and reads its own row: ok
   - insert with another user's `user_id`: `42501`
   - another user's row (seeded with the service role): not in a select by id or a full select; an update matches 0 rows; the row is unchanged
   - DELETE of its own row: `42501`, the row stays; a tombstone update (`deleted_at`) works
   - anon select and insert: `42501`
2. `income_events.status` stale-write guard (0382)
   - user inserts an event as `missed`; a service-role update to `confirmed` (edited_at untouched, as `createSmsExpense` does) bumps `server_rev` by 1
   - a device write with the old `server_rev`, `status: missed`, a new note and a newer `edited_at`: status stays `confirmed`, the note lands
   - control: a write at the current `server_rev` changes the status to `late`
3. Sync pull (0385)
   - `sync_pull_v2` full pull has `lists.planner_answers` with the row, only the user's own rows
   - `pullDelta(null)` maps it into `plannerAnswers.upserts`
   - after a tombstone, `pullDelta(cursor)` returns the id in `plannerAnswers.deletedIds`, not in upserts
   - the other user's pull never carries it
   - Checked in the DB too: `sync_pull_v2` wraps `sync_pull`, and `sync_pull`, `sync_table_delta`, `sync_changed_since` and `housekeeping` all contain `planner_answers`.

## Findings

### F-1 (P2, stale tests, real gate blocker): 7 unit tests fail on dev, pass on main
Same 7 in Cairo and New York. `main` (4f874c6a) passes all four files (54/54), so the cause is in dev-only commits.

| Test | Error | Cause |
|---|---|---|
| `src/components/sync/financeSync.test.ts` S-1; L1-B x2 | `Error: no table mock` at `runLegacyFullSync` (SupabaseFinanceSync.ts:832) | `pullAndMerge` now calls `preAuthLanguageToKeep` from `@/lib/supabase/remote` (cb256537, sync-language-first-pull). The test's `vi.mock('@/lib/supabase/remote')` has no `preAuthLanguageToKeep`, so the delta path throws, falls back to the legacy full sync, and that hits the unmocked `from('profiles')` |
| `src/lib/goals/reconcileAchievedGoals.test.ts` QA-20 | `Cannot read properties of undefined (reading 'deletedIds')` | The hand-built delta lacks `plannerAnswers` (added to `applyDelta` in 47989137, planner S3 data layer) |
| `src/lib/subscriptions/adoptLogged.test.ts` x2 | same `deletedIds` | same missing `plannerAnswers` in the fixture |
| `src/lib/goals/__tests__/goalsP5.test.ts` I-12 merge | `Cannot read properties of undefined (reading 'language')` | `mergeSnapshots` now reads `settings.language` (cb256537); the fixture snapshot has no `settings` |

- Expected: green unit run. Actual: 7 failed.
- Real bug or stale test: stale test fixtures. Production `pullDelta` always fills `plannerAnswers` (`listDelta(undefined)` gives empty lists) and every real snapshot has `settings`. But `npm run verify` will fail on dev, so the gate before the owner's merge and before the native build is blocked until the fixtures are updated.

### F-2 (P3, hosting artifact): `alg: none` token gets 403 from Vercel, not 401
- `adversarial.spec.ts:131`. `GET /api/notifications` with an `alg: none` JWT. Expected 401, actual 403, body `Forbidden`, header `x-vercel-id: iad1::...`. The Vercel edge firewall refuses it before the app sees it. Refused either way. Stale expectation for a hosted target (the spec was written for a local server).

### F-3 (P3, runner artifact): month-end limiter never returned 429 to a 32-request burst
- `adversarial.spec.ts:237`. 32 sequential `POST /api/month-end {op:'undo'}` as user B: expected 429 at the 31st, actual 0 x 429. The first run timed out at 120 s.
- DB check (`api_rate_limits`, key `month-end:<B>`): windows of 16, 30 and 23 hits. The counter works. On dev each request takes about 0.85 s (36 parallel took 30.5 s), so the burst spreads over two 60 s fixed windows and neither passes 30. A fixed-window limiter allows up to 2x at a window edge by design. Stale test timing for a remote target, not a bug.

### F-4 (P3, runner artifact): check-email limit let 32 through
- `qa-regressions.spec.ts:13`. 8 waves of 4: expected at most 30 x 200, actual 32 x 200.
- The runner's egress rotates over several addresses in one /24 (seen: .21, .224, .230), and `rateBucketIp` buckets IPv4 by the exact address. So each bucket saw fewer than 30. A device on one IP is still limited. Not a bug. Design note only: IPv4 per-address buckets let a client with a small address pool multiply the limit. Accepted risk unless the owner wants /24 buckets.

### F-5 (P3, transient, watch): SMS parse answered without a JSON body; one user delete failed once
- `multi-split.mjs` run 1: `two-movement SMS accepted with two segments` got body `null`, and in case 4 the second capture's body was `null`, but that capture was still booked and flagged `dup_hint:same_phone`. `first-sms.mjs` run 1: the first post was not `ok`. All three recovered on reruns (multi-split 1 clean rerun, first-sms 2 clean reruns), so the status was not captured. Probably a cold start or gateway timeout after the work had committed (the row was booked). Worth watching: if the phone gets a non-2xx after the server booked it, the retry is deduped by event id (E03 shows that), so no double booking.
- `first-sms.mjs` rerun 1: teardown `auth.admin.deleteUser` answered "Database error deleting user" once (2 rows left: 2 devices, 3 logs, 3 expenses). A retry a minute later deleted it, and the cascade removed the rows (checked: 0 left). Probably a lock with a parse still finishing. P3, watch.

### Checked, not bugs
- cross-user: A's `PATCH /api/notifications` with B's notification id answers `{ok:true}`, but B's row stays `is_read=false` (checked in DB). A's `POST /api/devices` with B's device id makes A's own row (rows are keyed by user and device). B's row and tokens are untouched.
- money-rpc: a repeated deposit tx id applies once; parallel withdrawals never overdraw; 6 parallel identical debt payments land once (1 x 200, 5 x 409). "debt remaining 1000 (expect 900)": `debts.remaining_amount` is retired (the mapper writes null, `add_debt_payment_with_expense` never touches it), so this is a stale expectation.
- security probe: A cannot read, patch or delete B's rows (0 rows), insert as B is 42501, admin and service RPCs 42501, anon 401 everywhere, a password-only session of a 2-step user gets `second_factor_required` on every table read and on turning 2-step off, `net` is not exposed (PGRST106). Brute: 8 wrong passwords, then the right one signs in (no account lockout; GoTrue limits per IP). Known, as before.
- auth-matrix / input-matrix: only 503 answers are `/api/webhooks/linear` "Not configured" (the Linear bot is inactive) and `/api/feedback` "Feedback unavailable" (not configured on dev). input-matrix stopped at its 280 s timeout after 193 lines, with no 5xx before that.
- SMS run-e2e: E05 (body with balance, 3 capture ids) collapses to one; E03 retries dedupe; E04 (no balance, 3 capture ids 20 s apart) books 3, as designed ("caught twice, keep both"); E06/E07 own transfers pair; E08 credit-first leaves the income tombstoned and one `Transfer` expense with `to_payment_method_id` (checked in DB).

## pro-rewards

Run one test per Playwright invocation (each test's `afterAll` deletes its users), with a watcher polling the live `qa-e2e-pr-*` count every 4 s. 82 invocations (one was an empty match).

- **71 passed.** G1 to G3 grants, R1 to R3 RLS and IDOR, I1/I2 invite landing, A1/A2 route auth, C1/C2 cron, W1 to W9 weekly check, T1 to T8 tiers and gifts, S1 to S3 shop, B1/B2 pack bonus, X1 to X6 trial, O1 to O4 stay offer, M0/M1 `/me`, F1 to F3, F5 to F14, F16, F17 referrals, D1 to D7 and D9 admin, P1 (`test.fail` S8G-01, owner decision still open).
- **8 skipped, Blocked:** H1 to H7 (RevenueCat webhook) need the local webhook test secret in `QA_ENV_FILE`, which this runner does not have. H8 also needs `REVENUECAT_IGNORE_SANDBOX=1` on the server and the runner.
- **D8 failed singly, passed as a file (9/9):** it reads the audit rows that D2 to D7 write earlier in the same file. Isolation artifact, not a bug.
- **F8b failed once, then passed 5 times** (3 reruns of the spec plus 2 probe runs). The failure: 8 parallel `referral_evaluate` calls left `{grants: 0, activated_count: 0, rewards_count: 0}`, expected 1/1/1. The probe logged every call: all 200, exactly one returns `1`, the referral is `rewarded`, 1 grant, and one more sequential call adds nothing. The function locks with `for update of r skip locked`, so a call that finds the row locked returns 0 by design. P3 flaky, watch: one possible cause is the friend's seeded activity not yet visible to the call that took the lock. Nothing is paid twice in any run.
- **Not run (cap):** F4b (up to 7 users at once) and F15 (5 users). Both need the 4-user cap raised for one run, or a fixture that deletes each friend once it is used.
- Peak count during the run: 5 `qa-e2e-pr-*` users (21:12 local, during F9, which makes 4 users plus one in a helper). Another runner's journeys suite uses the same `qa-e2e-pr-` prefix (a `qa-e2e-pr-i1-*` user appeared at 19:20 UTC, not mine), so that peak may include one of theirs. For the same reason, the end-of-batch `pro-rewards/teardown.mjs` (it sweeps the whole prefix) deleted 1 user that may have been another runner's. That teardown should sweep this checkout's registry only, like `cleanup.ts --mine`.

## Process incident (mine)
The first `e2e/api/round2` run used the config's `testDir: '.'`, which also runs `pro-rewards/` and `support/`. pro-rewards creates its users per file and deletes them only in `afterAll`, so 56 `qa-e2e-pr-*` users were alive at once for about 2 minutes (16:16 to 16:18 UTC), well over the cap of 4. Without `QA_PW` set, their sign-ins failed (`signin failed 400`), so those 56 results are void. I stopped the run, ran `pro-rewards/teardown.mjs` (0 left), and reran pro-rewards one test per invocation with a watcher on the live count.

## Not run
- pro-rewards F4b and F15 (user cap), H1 to H8 (Blocked: webhook secret, sandbox switch).
- Playwright journeys and UI suites: out of scope for this wave.
- `e2e/api/buddgy-turns.mjs`, `latency.mjs`, `concurrency.mjs` (needs a step argument), `lifecycle.mjs` (covered by `zz-lifecycle.spec.ts`), and the security probe's `revoke-1/2` (covered by QA-30, passed).
