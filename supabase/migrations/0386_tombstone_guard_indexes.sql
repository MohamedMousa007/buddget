-- housekeeping() purges tombstones with private.tombstone_purge_guard(t) (0251, 0381). Its NOT EXISTS guards look up live rows by
-- expenses.funded_from_savings_tx_id, debt_payments.funded_from_savings_tx_id and subscriptions.linked_recurring_expense_id, none of
-- which led an index: each purge batch seq-scanned expenses (EXPLAIN, wave 2B P3-C). Partial indexes on exactly the guard predicate
-- (only live, linked rows) so they stay tiny and the guard is an index probe.
CREATE INDEX IF NOT EXISTS idx_expenses_funded_savings_tx_live
  ON public.expenses (funded_from_savings_tx_id)
  WHERE funded_from_savings_tx_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_debt_payments_funded_savings_tx_live
  ON public.debt_payments (funded_from_savings_tx_id)
  WHERE funded_from_savings_tx_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_subscriptions_linked_recurring_live
  ON public.subscriptions (linked_recurring_expense_id)
  WHERE linked_recurring_expense_id IS NOT NULL AND deleted_at IS NULL;
