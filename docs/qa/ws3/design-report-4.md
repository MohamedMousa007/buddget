# WS3 design round 4 (dev bc356d6, then 06b870d): BLOCKED

Attempted 2026-11-29 03:05 to 03:30 UTC on `https://dev.buddget.app`. `/api/health` reported `bc356d6`, which equals `origin/integration/ws3-open-prs` and `origin/dev` (bc356d68).

## Third attempt, 2026-11-29 04:37 UTC, dev 06b870d (with PR #78's plan-read cache): stopped at the pre-check
- Dev `/api/health` reported `06b870d`.
- **Pre-check failed (0 of 3).** The rule was auth health plus a one-row REST read, each under 2s, three times in a row. All six requests (04:37:02, 04:37:27, 04:37:52) got **no answer within 10s**.
- Over the same minute from this container: dev's own `/api/health` answered in 1.3s, registry.npmjs.org in 0.1s and supabase.com in 0.4s. So the Supabase project itself was not answering.
- I stopped before any cleanup or run: no request to the auth admin API and no synthetic user created.
- **Still pending:** user `6ae3c05d-1a39-447e-b887-33798dc679c7` (`qa-e2e-ws3-r4-…`) is still on the server, and #13, #3, #6, #14 and #2 are still not verified.

## Second attempt, 2026-11-29 03:42 UTC (owner-approved cleanup and re-run): stopped again
- Pre-checks: dev `/api/health` reported `bc356d6`.
  - The first Supabase check took 8.3s (auth health) and 8.7s (one-row REST read), over the 5s limit. Other hosts from this container answered in under 0.5s, so the container's network was not the cause.
  - The next four checks each answered under 5s (0.5s to 3.7s).
- Step 1 (cleanup): `DELETE /auth/v1/admin/users/6ae3c05d-…` returned **504 "upstream request timeout"**. `--check-mine`: **1 still on the server**.
- Following the agreed rule (a request over about 5s or a 504 means stop and report), I did not retry the delete and did not start the re-run. No synthetic user was created in this attempt.
- **Still pending:** delete user `6ae3c05d-1a39-447e-b887-33798dc679c7` (`qa-e2e-ws3-r4-…`) once the auth admin API answers without timeouts, then run the round-4 order below.

## First attempt, 03:05 to 03:30 UTC

**Status: Blocked. No round-4 item could be verified.** The live Supabase project (`tzioppxwsljhlglyducm`, "buddget - eu") stopped serving requests during the run:
- **Creating a user:** `POST /auth/v1/admin/users` returned 504 "upstream request timeout" twice; the third try succeeded.
- **Signing in:** `signInWithPassword` failed once with "Gateway Timeout" and took 29s the next time.
- **The app:** after sign-in, dev.buddget.app stayed on loading skeletons for more than 3 minutes. The seeded rows (8 payment methods, 6 expenses, 3 debts, 1 goal, 2 plans) are on the server but never reached the page. The run's guard ("stop unless seeded data is on screen") stopped every capture, so no result below comes from an empty shell.
- **Database API:** three one-row `GET /rest/v1/payment_methods?...&limit=1` requests with the service role each timed out after 60s.
- **Auth health:** `/auth/v1/health` answered 200 but took 1 to 14s.
- **Control plane:** `get_project` reports `ACTIVE_HEALTHY`. So the database is up but not answering, probably saturated (connections or a long-running query).

I stopped sending QA traffic so as not to add load to the shared instance, which also serves beta users. I did not run any diagnostic query on the database.

**Cleanup is pending.** One synthetic user from this round, `qa-e2e-ws3-r4-…` (id `6ae3c05d-1a39-447e-b887-33798dc679c7`), is still on the server: `cleanup.ts --mine` failed on the same upstream timeout. Once the project answers again, run `npx tsx e2e/journeys/lib/cleanup.ts --mine`, then `--check-mine`, which should report 0 left. Two earlier create attempts timed out before writing anything (`--check-mine` showed 0 for them).

## Round-4 items (all not verified)

| Item | Status |
|---|---|
| #13 Cash row at 320: no overlap, no truncation | Blocked |
| #3 bank tile name and meta at 320: at most two lines, no truncated names | Blocked |
| #6 Meeza absent from the Debit picker's full list and search | Blocked |
| #14 Add card bank picker 'No bank called "…"' / 'Add "…"' (EN and AR) | Blocked |
| #2 Buddgy orb in the sidebar slot at 1024, 1280 and 1440, covering no content (phone noted only) | Blocked |
| Hero heights, touch targets, round 2 and 3 regressions | Blocked |

## Ready to run
- `e2e/ui/ws3/round4.mjs` measures the five leftovers. It covers:
  - #13: Cash title lines, clipping and overlap with its button at 320, 360 and 390.
  - #3: tile name and meta line counts and truncation.
  - #6: the full Debit picker list (scrolled), plus a search.
  - #14: the bank picker no-match copy and button in EN and AR.
  - #2: the orb against the sidebar's right edge and any content it covers at 1024, 1280, 1440, with 390 reported only.
- `round3.mjs` re-measures hero heights, hit boxes (via `elementFromPoint`) and the round 2 and 3 fixes.

Order once the project is healthy:
```bash
export QA_BASE=https://dev.buddget.app QA_SHOTS=/tmp/ws3-r4/
node e2e/ui/ws3/seed.mjs r4
node e2e/ui/ws3/round3.mjs
node e2e/ui/ws3/round4.mjs
npx tsx e2e/journeys/lib/cleanup.ts --mine
npx tsx e2e/journeys/lib/cleanup.ts --check-mine
```
