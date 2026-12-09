-- 0383_debts_planner_fields.sql  (Budget Builder S3, data layer; NOT APPLIED: the lead applies it through the gated process)
-- Eight nullable columns on public.debts that the planner reads. All additive, no default, no backfill: NULL is the truth
-- ("not known"). interest_rate / due_date stay as they are (every shipped build writes 0 / null into them, so they cannot
-- carry "unknown"). Row security and grants are table level and already cover new columns. No index: nothing filters on them.
-- sync_pull / sync_table_delta return whole rows (to_jsonb) and sync_changed_since reads updated_at, so no sync function changes.
-- Old builds upsert with a column list that omits these keys, so their writes leave the new columns untouched.
--
-- PRE-CHECK (read only):   select count(*) from public.debts;
-- SAFE TO RE-RUN (if not exists).
-- ROLLBACK: supabase/migrations/rollback/0383_rollback.sql
alter table public.debts
  add column if not exists apr numeric(7,3) check (apr is null or (apr >= 0 and apr <= 200)),
  add column if not exists rate_type text check (rate_type in ('reducing', 'flat')),
  add column if not exists standing text check (standing in ('legal', 'priority', 'standard', 'relational')),
  add column if not exists repayment_agreed boolean,
  add column if not exists expected_by date,
  add column if not exists pays_in_full text check (pays_in_full in ('yes', 'no', 'not_sure')),
  add column if not exists card_payment numeric(16,2) check (card_payment is null or (card_payment >= 0 and card_payment < 1e16)),
  add column if not exists statement_day smallint check (statement_day between 1 and 31);

comment on column public.debts.apr is 'Planner: annual rate in percent (0-200). NULL = not known. interest_rate is retired, never read.';
comment on column public.debts.standing is 'Planner: what follows a missed payment (legal, priority, standard, relational). NULL = not known.';
