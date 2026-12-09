-- Rollback of 0384_budget_plans_planner.sql. Drops the stored plan provenance: SELECT count(*) from public.budget_plans where planner is not null first.
alter table public.budget_plans drop column if exists planner;
