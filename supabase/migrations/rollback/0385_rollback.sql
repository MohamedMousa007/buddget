-- Rollback of 0385_planner_answers.sql. Order matters: the sync functions stop naming the table FIRST, the table goes last.
-- The three sync bodies below are the ones in the repo head (0142/0152 sync_table_delta, 0233/0152 sync_pull, 0301/0152 sync_changed_since,
-- identical to scripts/qa/schema.live.sql of 2026-11-29). If a later live migration changed them, diff against
-- pg_get_functiondef first. housekeeping() is long and patched three times (0141, 0152, 0251), so it is reverted in place.
-- Data loss: every planner answer. Check first:  select count(*) from public.planner_answers;

-- 1. Previous function bodies --------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_table_delta(p_table text, p_win timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE r jsonb;
BEGIN
  IF p_table <> ALL (ARRAY[
    'payment_methods','income_sources','income_events','expenses','receipts','recurring_expenses','subscriptions','debts',
    'debt_payments','recurring_debt_payments','savings_accounts','savings_holdings','savings_transactions',
    'recurring_savings_deposits','goals','buddgy_memories','account_adjustments'
  ]) THEN RAISE EXCEPTION 'table not synced: %', p_table; END IF;
  EXECUTE format(
    'SELECT COALESCE(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) FROM public.%I t WHERE t.user_id = (SELECT auth.uid()) AND %s',
    p_table,
    CASE WHEN p_win IS NULL THEN 't.deleted_at IS NULL' ELSE format('t.updated_at > %L', p_win) END
  ) INTO r;
  RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.sync_pull(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  uid uuid := (SELECT auth.uid());
  win timestamptz := CASE WHEN p_since IS NULL THEN NULL ELSE p_since - interval '2 minutes' END;
  t text;
  lists jsonb := '{}'::jsonb;
BEGIN
  IF uid IS NULL THEN RETURN NULL; END IF;
  FOREACH t IN ARRAY ARRAY[
    'payment_methods','income_sources','income_events','expenses','receipts','recurring_expenses','subscriptions','debts',
    'debt_payments','recurring_debt_payments','savings_accounts','savings_holdings','savings_transactions',
    'recurring_savings_deposits','goals','buddgy_memories','account_adjustments'
  ] LOOP
    lists := lists || jsonb_build_object(t, sync_table_delta(t, win));
  END LOOP;

  RETURN jsonb_build_object(
    'cursor', now(),
    'profile', (SELECT to_jsonb(p) FROM profiles p WHERE p.id = uid AND (win IS NULL OR p.updated_at > win)),
    'settings', (SELECT to_jsonb(s) FROM user_settings s WHERE s.user_id = uid AND (win IS NULL OR s.updated_at > win)),
    'has_profile', EXISTS (SELECT 1 FROM profiles p WHERE p.id = uid),
    'lists', lists,
    'budget_plans', COALESCE((SELECT jsonb_agg(to_jsonb(b)) FROM budget_plans b WHERE b.user_id = uid AND b.deleted_at IS NULL), '[]'::jsonb),
    'budget_plans_deleted', CASE WHEN win IS NULL THEN '[]'::jsonb
      ELSE COALESCE((SELECT jsonb_agg(b.id) FROM budget_plans b WHERE b.user_id = uid AND b.deleted_at IS NOT NULL AND b.updated_at > win), '[]'::jsonb) END,
    'budget_categories', COALESCE((SELECT jsonb_agg(to_jsonb(c)) FROM budget_categories c WHERE c.user_id = uid AND c.deleted_at IS NULL), '[]'::jsonb),
    'budget_subcategories', COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM budget_subcategories s WHERE s.user_id = uid AND s.deleted_at IS NULL), '[]'::jsonb),
    'budget_plan_activations', COALESCE((SELECT jsonb_agg(to_jsonb(a)) FROM budget_plan_activations a WHERE a.user_id = uid AND a.deleted_at IS NULL), '[]'::jsonb),
    'budget_plan_activations_deleted', CASE WHEN win IS NULL THEN '[]'::jsonb
      ELSE COALESCE((SELECT jsonb_agg(a.id) FROM budget_plan_activations a WHERE a.user_id = uid AND a.deleted_at IS NOT NULL AND a.updated_at > win), '[]'::jsonb) END
  );
END $function$;

CREATE OR REPLACE FUNCTION public.sync_changed_since(p_since timestamp with time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  uid uuid := (SELECT auth.uid());
  win timestamptz;
  t text;
  hit boolean;
BEGIN
  IF uid IS NULL OR p_since IS NULL OR p_since < now() - interval '60 days' THEN RETURN true; END IF;
  win := p_since - interval '2 minutes';
  PERFORM public.sms_run_my_pending_discards();
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = uid) THEN RETURN true; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = uid AND p.updated_at > win)
     OR EXISTS (SELECT 1 FROM public.user_settings s WHERE s.user_id = uid AND s.updated_at > win) THEN RETURN true; END IF;
  FOREACH t IN ARRAY ARRAY[
    'payment_methods','income_sources','income_events','expenses','receipts','recurring_expenses','subscriptions','debts',
    'debt_payments','recurring_debt_payments','savings_accounts','savings_holdings','savings_transactions',
    'recurring_savings_deposits','goals','buddgy_memories','account_adjustments',
    'budget_plans','budget_categories','budget_subcategories','budget_plan_activations'
  ] LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I t WHERE t.user_id = $1 AND t.updated_at > $2)', t) INTO hit USING uid, win;
    IF hit THEN RETURN true; END IF;
  END LOOP;
  RETURN false;
END $function$;

-- 2. housekeeping(): take the table out of the tombstone purge, in place -----------------------------------------------
do $do$
declare
  d text := pg_get_functiondef('public.housekeeping(integer)'::regprocedure);
  marker constant text := $q$'buddgy_memories','account_adjustments','planner_answers'$q$;
begin
  if position(marker in d) = 0 then return; end if;
  execute replace(d, marker, $q$'buddgy_memories','account_adjustments'$q$);
end
$do$;

-- 3. The table. Data loss: every planner answer, for every user. Run only after steps 1 and 2 are in. ---------------
drop table if exists public.planner_answers;
