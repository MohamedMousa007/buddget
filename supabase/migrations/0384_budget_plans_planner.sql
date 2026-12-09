-- 0384_budget_plans_planner.sql  (Budget Builder S3, data layer; NOT APPLIED: the lead applies it through the gated process)
-- One nullable jsonb on public.budget_plans: the approved plan's provenance ({ v, engine, policy, snapshot, inputHash, asOf,
-- scenario, intent, status, missing, lines }). Never filtered, so no index. The intent / origin checks of 0121 stay.
-- sync_pull returns whole plan rows (to_jsonb), so the column reaches every device with no function change.
-- Old builds upsert plans without this key and leave it untouched.
--
-- PRE-CHECK (read only):   select count(*) from public.budget_plans;
-- SAFE TO RE-RUN (if not exists).
-- ROLLBACK: supabase/migrations/rollback/0384_rollback.sql
alter table public.budget_plans
  add column if not exists planner jsonb check (planner is null or pg_column_size(planner) <= 32768);
