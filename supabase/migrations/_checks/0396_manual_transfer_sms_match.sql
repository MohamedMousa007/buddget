-- 0396_manual_transfer_sms_match.sql check: run as ONE script; it rolls back and leaves nothing behind. Synthetic ids only.
-- Passed on live tzioppxwsljhlglyducm 2026-12-10 before the migration was applied (result 'passed').
-- Proves: a message claims an open row; the same message re-claims it (retry); a second message cannot take a claimed row;
-- one message cannot confirm two rows (unique index); the FK is ON DELETE SET NULL.
BEGIN;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS matched_sms_log_id uuid REFERENCES public.sms_parse_log(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS expenses_matched_sms_log_key ON public.expenses (matched_sms_log_id) WHERE matched_sms_log_id IS NOT NULL;
SET LOCAL session_replication_role = replica;
DO $$
DECLARE u uuid := gen_random_uuid(); l1 uuid := gen_random_uuid(); l2 uuid := gen_random_uuid(); e1 uuid := gen_random_uuid(); e2 uuid := gen_random_uuid(); n int; ok boolean := false;
BEGIN
  INSERT INTO sms_parse_log (id, user_id, source) VALUES (l1, u, 'sms'), (l2, u, 'sms');
  INSERT INTO expenses (id, user_id, amount, category, currency, expense_date) VALUES (e1, u, 500, 'Transfer', 'EGP', current_date), (e2, u, 500, 'Transfer', 'EGP', current_date);
  UPDATE expenses SET matched_sms_log_id = l1 WHERE id = e1 AND matched_sms_log_id IS NULL; GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'first claim failed'; END IF;
  UPDATE expenses SET matched_sms_log_id = l1 WHERE id = e1 AND (matched_sms_log_id IS NULL OR matched_sms_log_id = l1); GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'retry of the same message lost its row'; END IF;
  UPDATE expenses SET matched_sms_log_id = l2 WHERE id = e1 AND matched_sms_log_id IS NULL; GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'second message took a claimed row'; END IF;
  BEGIN
    UPDATE expenses SET matched_sms_log_id = l1 WHERE id = e2;
  EXCEPTION WHEN unique_violation THEN ok := true; END;
  IF NOT ok THEN RAISE EXCEPTION 'one message confirmed two rows'; END IF;
  IF (SELECT confdeltype FROM pg_constraint WHERE conrelid = 'public.expenses'::regclass AND contype = 'f'
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'public.expenses'::regclass AND attname = 'matched_sms_log_id')]) <> 'n'
    THEN RAISE EXCEPTION 'FK is not ON DELETE SET NULL'; END IF;
END $$;
SELECT 'passed' AS result;
ROLLBACK;

-- Second check, triggers ON (the block above disables them with session_replication_role): the claim on a real row of one
-- user, all triggers on expenses firing. Rolled back; returns only 'passed'. Passed on live 2026-12-10 after 0396 was applied.
BEGIN;
DO $$
DECLARE e1 uuid; e2 uuid; u uuid; l1 uuid; l2 uuid; n int; ok boolean := false;
BEGIN
  SELECT e.user_id INTO u FROM expenses e WHERE e.deleted_at IS NULL AND e.sms_log_id IS NULL
    AND (SELECT count(*) FROM sms_parse_log s WHERE s.user_id = e.user_id) >= 2
    GROUP BY e.user_id HAVING count(*) >= 2 LIMIT 1;
  SELECT id INTO e1 FROM expenses WHERE user_id = u AND deleted_at IS NULL AND sms_log_id IS NULL ORDER BY id LIMIT 1;
  SELECT id INTO e2 FROM expenses WHERE user_id = u AND deleted_at IS NULL AND sms_log_id IS NULL AND id <> e1 ORDER BY id LIMIT 1;
  SELECT id INTO l1 FROM sms_parse_log WHERE user_id = u ORDER BY id LIMIT 1;
  SELECT id INTO l2 FROM sms_parse_log WHERE user_id = u AND id <> l1 ORDER BY id LIMIT 1;
  IF e2 IS NULL OR l2 IS NULL THEN RAISE EXCEPTION 'no fixture rows'; END IF;
  UPDATE expenses SET matched_sms_log_id = l1 WHERE id = e1 AND user_id = u AND matched_sms_log_id IS NULL AND deleted_at IS NULL; GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'claim with triggers on failed'; END IF;
  UPDATE expenses SET matched_sms_log_id = l2 WHERE id = e1 AND matched_sms_log_id IS NULL; GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'second message took a claimed row'; END IF;
  BEGIN UPDATE expenses SET matched_sms_log_id = l1 WHERE id = e2; EXCEPTION WHEN unique_violation THEN ok := true; END;
  IF NOT ok THEN RAISE EXCEPTION 'one message confirmed two rows'; END IF;
  IF (SELECT deleted_at FROM expenses WHERE id = e1) IS NOT NULL THEN RAISE EXCEPTION 'row deleted by a trigger'; END IF;
END $$;
SELECT 'passed' AS result;
ROLLBACK;
