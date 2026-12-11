-- Rollback for 0410. Drops the stamp trigger and its function. The backfilled quarantined_at is left in place (it is the
-- row's own updated_at); to undo it too: update public.sms_tracking_templates_ai set quarantined_at = null
-- where id::text like '5d27254f%' and status = 'quarantined';
DROP TRIGGER IF EXISTS sms_template_stamp_quarantine ON public.sms_tracking_templates_ai;
DROP FUNCTION IF EXISTS public.sms_template_stamp_quarantine();
