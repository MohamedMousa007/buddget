# SECURITY DEFINER review, 2026-12-10

Live project `tzioppxwsljhlglyducm`. Scope: every `public` SECURITY DEFINER function that `anon` or `authenticated` could execute (`pg_proc` + `has_function_privilege`): 25 functions, 1 of them anon-callable. Each definition was read with `pg_get_functiondef`. Callers were found by grepping `src/`, `supabase/functions` and `e2e/` on `origin/dev`, by scanning `prosrc` for DB callers, and by one bounded `pg_stat_statements` lookup.

Result: **16 SAFE, 9 FIX (revoked live by 0387), 1 FIX for the anon lookup (route change + 0388, applied after the dev deploy).** All 25 already pin `search_path` and are owned by `postgres`.

| Function | Callers | Verdict | Issue | Fix |
|---|---|---|---|---|
| `deposit_to_savings` (v1) | none since cc95ed78 (2026-10-29); 0 PostgREST calls in pg_stat_statements | FIX | owner check `user_id <> auth.uid()` evaluates to NULL (no raise) when uid is NULL; a NULL `p_amount` passes `p_amount <= 0`; no row lock, currency or deleted check | 0387: revoke from anon/authenticated, service_role only |
| `withdraw_from_savings` (v1) | none | FIX | as above, plus no overdraft check | 0387 revoke |
| `correct_savings_balance` (v1) | none | FIX | as above; accepts a negative or NULL balance | 0387 revoke |
| `add_debt_payment_with_expense` | none in app (e2e only) | FIX | ownership is checked (debt, payment methods) but amounts are not validated | 0387 revoke; `e2e/api/round2/adversarial.spec.ts` now asserts denial |
| `add_income_with_debt` | none | FIX | no amount validation | 0387 revoke |
| `add_subscription_with_recurring_expense` | none | FIX | no amount validation | 0387 revoke |
| `cancel_subscription` | none (the `src` hits are the Buddgy tool name, not this RPC) | FIX | updates `recurring_expenses` by `linked_recurring_expense_id` with no `user_id` filter (mitigated by trigger `link_guard_subscriptions`) | 0387 revoke |
| `reactivate_subscription` | none | FIX | same linked-row pattern | 0387 revoke |
| `update_subscription_and_re` | none | FIX | same linked-row pattern, no amount validation | 0387 revoke |
| `deposit_to_savings_v2` | e2e money suites only | SAFE | uid, NULL and range checks; `FOR UPDATE` scoped to the caller; idempotent id; currency and deleted checks | none. No app caller: revoking is left to the owner because the regression suites use it |
| `withdraw_from_savings_v2` | e2e only | SAFE | same, plus an overdraft guard | none (same note) |
| `correct_savings_balance_v2` | e2e only | SAFE | balance must be at least 0, locked, idempotent | none (same note) |
| `analytics_touch` | `AnalyticsHeartbeat.tsx` | SAFE | own row, rate-limited, inputs clamped | none |
| `balance_view` | `useBalanceView.ts` | SAFE | ownership of the payment method checked, monthly cap | none |
| `coming_soon_notify` | `billing/comingSoon.ts` | SAFE | own row; a CHECK limits `feature` to 2 values | none |
| `second_factor_status` | `secondFactorBoot.ts` | SAFE | reads only the caller's settings and session | none |
| `sms_run_my_pending_discards` | `sync_changed_since`, `sync_pull_v2` (SECURITY INVOKER, run as the user) | SAFE | scoped to `auth.uid()`; `WHEN OTHERS` swallows errors (by design, so sync never blocks) | keep `authenticated`: revoking breaks sync |
| `loyalty_credits` | `loyaltyApi.ts` | SAFE | founders and beta testers only; returns the number plus the *approved* credit name (an intentional credits list) | none |
| `loyalty_record_week_check` | `loyaltyApi.ts` | SAFE | caller only, week window enforced, account row locked | none |
| `loyalty_request_credit_name` | `loyaltyApi.ts` | SAFE | caller's founder row only, trimmed to 60 characters, admin approval | none |
| `loyalty_week_summary` | `loyaltyApi.ts` | SAFE | read-only, caller only | none |
| `loyalty_shop_buy` | `loyaltyApi.ts` | SAFE | caller only, `FOR UPDATE`, balance check, ledger row | none |
| `loyalty_apply_cosmetic` | `loyaltyApi.ts` | SAFE | ownership of the item checked | none |
| `referral_my_summary` | `referralsApi.ts` | SAFE | the caller's code and the first names of their own invitees (max 50) | none |
| `referral_inviter_first_name` (**anon**) | `InviteLanding.tsx` via `fetchInviterFirstName` (browser, signed out); `/api/site/waitlist/pass` (service role) | FIX (route change in this PR; 0388 revoke pending dev deploy) | Anyone with the public key can call it with no rate limit and map a code to the first word of the owner's name. Codes look like `NAME6-XXX` (3 to 5 base-36 suffix characters), so a known prefix takes at most about 46k guesses. Today: 66 codes, 0 names that look like an email. The code prefix already carries part of the name, so the extra leak is small | Point `fetchInviterFirstName` at `/api/site/waitlist/pass?code=` (rate-limited at 30/min per IP; it already handles app codes). Once the native builds that call the RPC directly are retired, revoke `anon` and `authenticated` (service_role only). Returning only an initial would weaken the guest-pass copy and still leak, so it is not recommended |

## Applied live

`supabase/migrations/0387_definer_hardening.sql` was applied on 2026-12-10 with `execute_sql`. It only revokes grants that no app path uses. Afterwards 17 functions remain client-callable (16 authenticated, 1 anon), down from 25. `get_advisors` (security) lists exactly those 17 under lints 0028/0029. Its other findings (RLS without a policy on server-only tables, `pg_net` in public, leaked-password protection) were already there and are out of scope.

**Restore order:** `0315_function_lockdown.sql` still lists the 9 names as user RPCs. After any re-run of 0315 (for example after a restore), re-apply 0387; it is re-runnable.

## Follow-ups (not done here)

- Decide whether the v2 savings RPCs stay client-callable once no suite needs them.
- Older native builds still call `referral_inviter_first_name` directly; after 0388 their invite page shows the no-name title (graceful, null on error).

## Anon lookup (0388)

`fetchInviterFirstName` now calls `GET /api/site/waitlist/pass?code=` (rate-limited, service role). `0388_referral_lookup_server_only.sql` revokes the function from public, anon and authenticated; apply it only after the route change is live on dev. The e2e tests expect denial: `adversarial.spec.ts` (the 9 RPCs), `money-rpc.mjs` step 5, and `pro-rewards/10-access.spec.ts` I2.
