-- The 90-day tombstone purge hard-deletes soft-deleted debts, and debt_payments.debt_id is ON DELETE CASCADE, so payments kept
-- for a deleted card debt (BUD-118) would be cascaded away. A tombstoned debt is purgeable only once it has no live payment.
-- housekeeping() calls tombstone_purge_guard(t) at run time (0251), so replacing this function is enough. Other cases unchanged.
CREATE INDEX IF NOT EXISTS idx_debt_payments_debt_live ON public.debt_payments (debt_id) WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION private.tombstone_purge_guard(t text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT CASE t
    WHEN 'savings_transactions' THEN
      'AND NOT EXISTS (SELECT 1 FROM public.expenses x WHERE x.funded_from_savings_tx_id = savings_transactions.id AND x.deleted_at IS NULL) '
      'AND NOT EXISTS (SELECT 1 FROM public.debt_payments x WHERE x.funded_from_savings_tx_id = savings_transactions.id AND x.deleted_at IS NULL)'
    WHEN 'recurring_expenses' THEN
      'AND NOT EXISTS (SELECT 1 FROM public.subscriptions x WHERE x.linked_recurring_expense_id = recurring_expenses.id AND x.deleted_at IS NULL)'
    WHEN 'debts' THEN
      'AND NOT EXISTS (SELECT 1 FROM public.debt_payments x WHERE x.debt_id = debts.id AND x.deleted_at IS NULL)'
    ELSE ''
  END
$$;
