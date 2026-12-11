-- 0410: a quarantine always records its date (BUD-133).
--
-- Both functions that quarantine a template (bump_sms_template_failure_v2, 0211, and the 3-arg wrapper that delegates to
-- it) already set quarantined_at. The gap is a hand-written UPDATE: template 5d27254f was set to 'quarantined' by hand
-- during the S2c closing work (docs/launch/S2c-closing.md item 8; no migration does it), which wrote status only. It has
-- quarantined_at, prev_tier and failure_count all empty and updated_at 2026-10-22 14:50 UTC, so the admin to-do (0390,
-- which only reads dated quarantines from the last 30 days) never saw it.
--
-- 1. A BEFORE INSERT OR UPDATE OF status trigger stamps quarantined_at = now() when a row ENTERS 'quarantined' without
--    one. It never overwrites a date a caller set, never touches a row that was already quarantined, and fires only on
--    writes that name the status column (not on the hot match_count / last_matched_at updates).
-- 2. One-time backfill: a quarantined row with no date takes its updated_at, the best record of when it happened. A
--    later failure bump, shadow agreement or admin edit would also move updated_at; the one live row shows no failure,
--    no agreement and its bypass still on, and its updated_at falls on the S2c closing day. Expect 1 row (5d27254f).
--    Its date is older than 30 days, so no new admin to-do opens.
--
-- Trigger function only: no EXECUTE for anon/authenticated (0250 default, restated below); table grants unchanged.
-- The table is small (91 rows on 2026-12-11) and the backfill reads the partial index sms_templates_quarantined_idx
-- (EXPLAIN checked live: Index Scan, Index Cond quarantined_at IS NULL).
-- PRE-CHECK (read only):
--   select count(*) from public.sms_tracking_templates_ai where status = 'quarantined' and quarantined_at is null;  -- 1
--   select count(*) from pg_proc where proname = 'sms_template_stamp_quarantine';                                     -- 0
-- APPLIED to the live project on 2026-12-11 (owner approved); the first query then returned 0. AFTER APPLY: the first query returns 0; no type regeneration (no column change); get_advisors.
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0410_rollback.sql

BEGIN;

CREATE OR REPLACE FUNCTION public.sms_template_stamp_quarantine()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- Only on entering quarantine: a row that was already quarantined keeps whatever it had.
  IF TG_OP = 'UPDATE' AND OLD.status = 'quarantined' THEN
    RETURN NEW;
  END IF;
  NEW.quarantined_at := now();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.sms_template_stamp_quarantine() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sms_template_stamp_quarantine ON public.sms_tracking_templates_ai;
CREATE TRIGGER sms_template_stamp_quarantine
  BEFORE INSERT OR UPDATE OF status ON public.sms_tracking_templates_ai
  FOR EACH ROW
  WHEN (NEW.status = 'quarantined' AND NEW.quarantined_at IS NULL)
  EXECUTE FUNCTION public.sms_template_stamp_quarantine();

-- Backfill (does not name status, so the trigger does not fire).
UPDATE public.sms_tracking_templates_ai
   SET quarantined_at = updated_at
 WHERE status = 'quarantined' AND quarantined_at IS NULL;

COMMIT;
