# R9: round-5 UI sweep (onboarding and budget builder) — BLOCKED, not run

Runner: cloud `qa-runner`, 2026-11-30. Target **https://dev.buddget.app** (not reached). Script: `e2e/ui/round4/flows.mjs` from `claude/buddgy-qa-campaign-plan-833337` at `eebd1e7` (contains `d721a52b`).

## Status: Blocked (no access)

`flows.mjs` needs `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` and the publishable key to create and delete the synthetic `qa-e2e-ui-*` users through the admin API and to sign in by API cookie. In this runner's container all three variables are defined by the environment but **empty**, and there is no `.env.local`. The script exits 1 at its own pre-check (`... are required`) before it opens a browser or touches Supabase.

The secret key cannot be fetched from the Supabase MCP tools (they return publishable keys only), and I did not go looking for it elsewhere on the machine. Nothing was run, so there is no `R9-flows.json`, no `R9-ui-evidence/`, no selector change and no diff versus R5.

## Pre-checks that did run

| Check | Result |
|---|---|
| Branch | `claude/buddgy-qa-campaign-plan-833337` at `eebd1e7`; `d721a52b` is an ancestor |
| `dev` HEAD | `7e3fb65b` (same SHA R5 ran against) |
| `cleanup.ts --check-mine` | **0** (ledger 0, still on the server 0) |
| Synthetic users created | 0 |
| Email endpoints hit | 0 (no run) |

No STOP condition from the brief was hit (no exit 2, never more than 1 user, `--check-mine` 0), so there is no `runs/STOPPED.md`.

## To unblock

Give the runner the three Supabase values (Environment settings → environment variables of the runner's environment, non-empty `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` for project `tzioppxwsljhlglyducm`), or point it at an environment that has them, then resend job R9 unchanged. Note: `docs/QA_CLOUD.md` tells dev-bypass runs to blank these same variables; the round-4 script needs them set.
