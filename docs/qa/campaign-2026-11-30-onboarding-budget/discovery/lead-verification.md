# Lead verification of discovery claims

Live checks from the lead session against `tzioppxwsljhlglyducm`: catalog queries and counts only, one at a time.

| Claim | Source | Live check (2026-11-30) | Verdict |
|---|---|---|---|
| L3: no index on `expenses.linked_subscription_id` | perf.md | `idx_expenses_subscription btree (linked_subscription_id)` exists | **Refuted** on live (the migrations folder has no baseline `CREATE TABLE`) |
| L1: budget/payment/savings tables have only partial `deleted_at IS NULL` user indexes | perf.md | Every one also has a full `btree (user_id)` index (`idx_budget_plans_user`, `idx_budget_categories_user`, `idx_payment_methods_user`, `idx_savings_accounts_user`) | **Mostly refuted**: the probe uses the user_id index and filters `updated_at` per user. There is no `(user_id, updated_at)` composite as `expenses` has, so this is **P3 future risk**, not P2 |
| D4: duplicate `budget_feedback` index (0036/0037) | perf.md | Live has `pkey`, `plan_id_idx`, `user_created (user_id, created_at DESC)`, with no duplicate | **Refuted** on live. The write-only, unbounded table and the per-insert `auth.getUser` remain (P3) |
| Email proof via `email_log` | PLAN | `send.ts:68` returns before logging for reserved domains | Window count covers real recipients only; see PLAN §5 |
| Baseline synthetic users | PLAN | 1 `qa-e2e-*` user at 07:14:52 UTC | Owner asked to delete it; the auto-mode classifier blocked `cleanup.ts --all`. Still present, owner to run |
| ENG-21: a no-income studio plan can never be activated | engine.md | Code re-read: `StudioPage.tsx:224-230` saves the plan with no `incomeOverride`; `blocks.ts:93-95` `planIncome` falls back to projected income (0 with no income sources); `reviewState.ts:57` `canActivate` is false whenever `overIncome` | **Confirmed by code**; P0 for the no-income persona (its core journey cannot finish). Runtime confirmation on dev still to come (Studio specs) |
| STU-02: an opener answer in a later module skips earlier unasked questions for good | studio-graph.md | `flow.ts:35` `passed` = the question's module index < `s.cursor`; `answer()` sets `cursor: advance(s, id)` (`flow.ts:80`), so the cursor jumps past unvisited modules; the build effect (`StudioPage.tsx:192-194`) does not re-check that income and housing are known | **Confirmed by code**; P1 (a plan can be built without income or rent). Runtime check in the Studio specs |
| enumerate.qa.test.ts determinism | studio-graph.md | Walks use a seeded PRNG (`rng(seed)`, seeds derived from intent/profile/index) | Deterministic for a given `QA_N` |
