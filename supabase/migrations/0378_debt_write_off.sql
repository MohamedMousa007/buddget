-- Money owed to the user (debts.direction = 'they_owe', decision D43): writing it off is a dated event.
-- The row is also marked cleared, a status every shipped build already reads, so an older app shows it as settled
-- and never as money the user owes. Both columns stay NULL for every existing row and for every i_owe debt.
-- Nothing else is needed for D43: direction, soft delete (deleted_at) and repayments (debt_payments on a they_owe
-- debt, never an expense or an income event) already exist.

alter table public.debts
  add column if not exists written_off_at timestamptz,
  add column if not exists written_off_amount numeric;

comment on column public.debts.written_off_at is
  'When the user wrote off what was still owed to them (they_owe only). Net worth stops counting it from here; past months keep it.';
comment on column public.debts.written_off_amount is
  'What was still owed when it was written off, in the debt''s own unit (currency or grams).';

-- No check constraint: a sync upsert must never be rejected; the app keeps written_off_* on cleared they_owe rows only.
