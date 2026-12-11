-- Rollback of 0383_debts_planner_fields.sql. Drops data in these columns: SELECT count(*) from public.debts where apr is not null or standing is not null first.
alter table public.debts
  drop column if exists apr,
  drop column if exists rate_type,
  drop column if exists standing,
  drop column if exists repayment_agreed,
  drop column if exists expected_by,
  drop column if exists pays_in_full,
  drop column if exists card_payment,
  drop column if exists statement_day;
