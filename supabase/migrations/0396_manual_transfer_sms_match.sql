-- 0396_manual_transfer_sms_match.sql  (ui-1210 T-2, docs/mockups/ui-1210/DECISIONS.md)
--
-- A manual Transfer (A -> B) and the receiving bank's credit SMS into B counted the money twice. A credit SMS that is not a
-- salary now adopts the one open manual Transfer it matches exactly (src/lib/sms/manualTransferMatch.ts) and books nothing.
-- The link is its own column, never `sms_log_id`: "Forget this message" (sms_discard_message) soft-deletes every row whose
-- sms_log_id is the message, and must not delete the user's own row.
--
-- ADDITIVE ONLY: one nullable column on expenses, one partial unique index. The unique index makes the claim atomic (one
-- message confirms at most one row; the app's conditional update `where matched_sms_log_id is null` stops two messages
-- taking one row) and serves the FK. The candidate lookup uses idx_expenses_user_date (user_id, expense_date).
-- Grants unchanged: a column on an existing table follows the table's grants (0316). The app never writes it.
--
-- Rollback:
--   drop index if exists public.expenses_matched_sms_log_key;
--   alter table public.expenses drop column if exists matched_sms_log_id;

BEGIN;

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS matched_sms_log_id uuid REFERENCES public.sms_parse_log(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.expenses.matched_sms_log_id IS
  'The bank SMS that confirmed this manual row (ui-1210 T-2). Set by the server only; the message booked nothing of its own.';

CREATE UNIQUE INDEX IF NOT EXISTS expenses_matched_sms_log_key
  ON public.expenses (matched_sms_log_id) WHERE matched_sms_log_id IS NOT NULL;

COMMIT;
