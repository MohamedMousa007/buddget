# Safety proof

Campaign window: **2026-11-30 07:14:52 UTC → 10:48:39 UTC**. Every check below is count-only, on live project `tzioppxwsljhlglyducm`, run from the lead session.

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

## Round 5 (project-level, lead check at 2026-11-30 14:23:41 UTC)

| Requirement | Result | Method |
|---|---|---|
| `email_log` rows since 07:14:52 UTC | **0** | same count-only query |
| Email-capable auth endpoints, whole project, 07:14:52 → 14:23 UTC | **0** of 7,056 `/auth/v1/*` requests (`/otp`, `/recover`, `/signup`, `/resend`, `/magiclink`, `admin/generate_link` all 0) | edge logs |
| Campaign synthetic users present | 1 at 14:23 (R9b sweep running, one user at a time); final 0-check pending R9b's end | `auth.users` pattern + `created_at` filter |
| Peak concurrent users | per runner ≤1, except R8 run 6 = 2 (an `email_exists` collision); project-wide up to 4 during R7a reruns, **above the stated ≤3 limit** (parallel runners) | runner reports |
| Guard exceptions | one R8 test (`round2/ios-sms-settings`) ran outside the round4 guard; its "0 email hits" rests on the grep gate | R8 report |
| Real Gemini calls | 2 (R4) + 0 in rounds R6-R9 | `qa-ai` annotations |

## Window closed: 2026-11-30 15:57:31 UTC (all runners finished)

| Requirement | Final result |
|---|---|
| `email_log` rows, 07:14:52 → 15:57:31 UTC | **0** |
| Email-capable auth endpoints, whole project, same window | **0** of 8,195 `/auth/v1/*` requests (`/otp`, `/recover`, `/signup`, `/resend`, `/magiclink`, `admin/generate_link`) |
| Campaign synthetic users left | **0** |
| `qa-e2e-*` users in total | 1, the pre-campaign user (owner to delete with `cleanup.ts --all`) |
| Real Gemini calls, whole campaign | **2** (R4 O10, R10) |
