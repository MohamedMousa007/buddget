-- 0374: entitlements_state no longer queues concurrent first loads behind one another on the referral-code insert.
--
-- Evidence (postgres logs, 2026-11-28 22:00 .. 2026-11-29 04:00 UTC): 39 "still waiting for ShareLock" lines with the context
-- `insert into public.referral_codes ... on conflict do nothing` / `referral_ensure_code` / `entitlements_state line 43`
-- (27 in the 00:00 hour alone, up to 5.4 s each). A user with no code yet opens the app; several /api/entitlements/me calls
-- run at once; each tries the same insert, and every one after the first waits on the first one's whole transaction (the
-- entire entitlements_state call) while holding one of PostgREST's 10 pool connections. On the Nano compute that queue
-- turns into PGRST003 "Timed out acquiring connection from connection pool" for every other request.
--
-- Fix: entitlements_state reads the code; only the caller that wins a per-user try-lock creates it. The others return a
-- null code for that one response (the invite page reads referral_my_summary, which still always ensures the code; the
-- InviteView falls back to it). No row changes; signature, grants and every other output unchanged.
--
-- The entitlements_state body below is the live definition (pg_get_functiondef, 2026-11-29) with only the line
-- `v_code := public.referral_ensure_code(p_user);` replaced. The assert at the end checks that.

create or replace function public.referral_code_nowait(p_user uuid)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_code text;
begin
  select code into v_code from public.referral_codes where user_id = p_user;
  if v_code is not null then return v_code; end if;
  -- ponytail: losers of the race get null for one response; the next read has the code.
  if not pg_try_advisory_xact_lock(hashtextextended('referral_code:' || p_user::text, 0)) then return null; end if;
  return public.referral_ensure_code(p_user);
end;
$function$;

revoke all on function public.referral_code_nowait(uuid) from public, anon, authenticated;
grant execute on function public.referral_code_nowait(uuid) to service_role;

CREATE OR REPLACE FUNCTION public.entitlements_state(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a public.loyalty_accounts%rowtype; e public.user_entitlements%rowtype;
  v_tz text; v_wsd smallint; v_today date; v_this date; v_rank smallint; v_founder record; v_pro boolean;
  v_alive boolean; v_gap integer; v_current integer; v_step smallint; v_every integer; v_repair date; v_code text; rc public.referral_codes%rowtype;
  v_month timestamptz; v_prev timestamptz; v_tier jsonb; v_next jsonb; v_weeks jsonb; v_free jsonb; v_pm jsonb; v_hist jsonb; v_first timestamptz;
begin
  perform public.rewards_touch(p_user);
  select * into a from public.loyalty_accounts where user_id = p_user;
  select * into e from public.user_entitlements where user_id = p_user;
  select timezone, week_start_day into v_tz, v_wsd from public.user_settings where user_id = p_user;
  v_tz := coalesce(nullif(v_tz, ''), 'UTC');
  v_today := public.loyalty_local_day(now(), v_tz);
  v_this := public.loyalty_week_start(v_today, v_wsd);
  select number, cohort, credit_name, credit_name_status into v_founder from public.founders where user_id = p_user and retired_at is null;
  v_pro := public.loyalty_pro_active(p_user);

  select jsonb_build_object('key', t.key, 'name', t.name, 'locked', coalesce(a.tier_locked, false)), t.sort_order into v_tier, v_rank
    from public.loyalty_tiers t where t.key = a.tier_key;
  select jsonb_build_object('key', t.key, 'name', t.name, 'minPoints', t.min_points, 'pointsToGo', greatest(0, t.min_points - coalesce(a.lifetime_points, 0)),
                            'requiresPro', t.requires_pro)
    into v_next from public.loyalty_tiers t
    where t.status = 'active' and t.sort_order > coalesce(v_rank, -1)
      and (case when v_founder.number is not null then t.key <> 'elite' else not t.requires_founder end)
    order by t.sort_order limit 1;

  v_gap := case when a.last_kept_week is null then 0
                else public.loyalty_gap_uncovered(p_user, a.last_kept_week::date + 7, v_this - case when v_today <= v_this + 2 then 14 else 7 end) end;
  v_alive := a.last_kept_week is not null and v_gap <= a.freezes_banked;
  v_current := case when v_alive then a.streak_weeks else 0 end;
  v_step := case when v_alive or a.last_kept_week is null then coalesce(a.multiplier_step, 0) else greatest(0, a.multiplier_step - v_gap) end;
  v_every := case when coalesce(v_rank, 0) >= 1 then 4 else 8 end;
  v_repair := public.loyalty_repairable_week(p_user);
  select jsonb_agg(jsonb_build_object('week', g.w::date, 'state',
           case when exists (select 1 from public.loyalty_events x where x.user_id = p_user and x.kind = 'week_kept' and x.period_key = g.w::date::text) then 'kept'
                when exists (select 1 from public.loyalty_events x where x.user_id = p_user and x.kind = 'week_frozen' and x.period_key = g.w::date::text) then 'frozen'
                when g.w::date = v_this or (g.w::date = v_this - 7 and v_today <= v_this + 2) then 'open'
                when exists (select 1 from public.loyalty_seasonal_freezes s where s.starts_on <= g.w::date + 6 and s.ends_on >= g.w::date) then 'frozen'
                when a.last_kept_week is null or g.w::date < (select min(x.period_key) from public.loyalty_events x where x.user_id = p_user and x.kind = 'week_kept')::date then 'before'
                else 'missed' end) order by g.w)
    into v_weeks from generate_series(v_this - 77, v_this, interval '7 days') g(w);

  v_code := public.referral_code_nowait(p_user);
  select * into rc from public.referral_codes where user_id = p_user;

  v_month := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  v_prev := (date_trunc('month', now() at time zone v_tz) - interval '1 month') at time zone v_tz;
  select jsonb_build_object(
      'aiAnswers', jsonb_build_object('thisMonth', count(*) filter (where feature = 'chat' and status = 'ok' and created_at >= v_month),
                                      'lastMonth', count(*) filter (where feature = 'chat' and status = 'ok' and created_at < v_month)),
      'receiptsScanned', jsonb_build_object('thisMonth', count(*) filter (where feature = 'receipt' and status = 'ok' and created_at >= v_month),
                                            'lastMonth', count(*) filter (where feature = 'receipt' and status = 'ok' and created_at < v_month)),
      'creditsUsed', jsonb_build_object('thisMonth', round(coalesce(sum(cost_usd_micro) filter (where feature <> 'sms' and not credits_exempt and created_at >= v_month), 0) / 1000.0, 2),
                                        'lastMonth', round(coalesce(sum(cost_usd_micro) filter (where feature <> 'sms' and not credits_exempt and created_at < v_month), 0) / 1000.0, 2)),
      'monthStart', v_month)
    into v_pm from public.ai_usage_events where user_id = p_user and created_at >= v_prev;
  select jsonb_build_object('aiCreditsWeek', limits -> 'ai_credits_week', 'aiCreditsSession', limits -> 'ai_credits_session',
           'balanceViewsPerMonth', limits -> 'balance_views_per_month', 'budgetPlansMax', limits -> 'budget_plans_max',
           'advisorFreePerMonth', limits -> 'advisor_free_per_month', 'smsAiCallsPerMonth', limits -> 'sms_ai_calls_per_month')
    into v_free from public.plans where key = 'free';

  select coalesce(jsonb_agg(h order by h.at desc), '[]'::jsonb) into v_hist from (
    (select b.event_at as at, 'subscription' as kind, b.type, b.store, b.product_id as "productId", b.price_micros as "priceMicros", b.currency,
            null::integer as sparks, null::integer as "bonusSparks", null::timestamptz as "refundedAt"
       from public.billing_events b where b.user_id = p_user and b.type in ('INITIAL_PURCHASE', 'RENEWAL') and b.outcome = 'applied'
       order by b.event_at desc limit 30)
    union all
    (select s.purchased_at, 'sparks', case when s.store = 'admin' then 'ADMIN_GRANT' else 'NON_RENEWING_PURCHASE' end, s.store, s.product_id, s.price_micros, s.currency,
            s.sparks, s.bonus_sparks, s.refunded_at
       from public.spark_purchases s where s.user_id = p_user order by s.purchased_at desc limit 30)
    order by 1 desc limit 30) h;
  select min(event_at) into v_first from public.billing_events where user_id = p_user and type = 'INITIAL_PURCHASE';

  return jsonb_build_object(
    'usage', case when public.billing_enabled() then public.ai_usage_state(p_user) end,
    'subscription', jsonb_build_object('status', e.status, 'source', e.source, 'planKey', e.plan_key, 'willRenew', e.will_renew,
        'currentPeriodEnd', e.current_period_end, 'trialEndsAt', e.trial_ends_at, 'graceEndsAt', e.grace_ends_at, 'productId', e.product_id,
        'canceledAt', e.canceled_at, 'storeCountry', e.store_country, 'memberSince', v_first,
        'bankedProDays', coalesce((select sum(days) from public.pro_promo_grants g where g.user_id = p_user and g.started_at is null and g.revoked_at is null), 0)),
    'history', v_hist,
    'proThisMonth', v_pm || jsonb_build_object('freeCaps', v_free),
    'rewards', jsonb_build_object(
      'tiersEnabled', public.loyalty_tiers_enabled(),
      'tier', v_tier,
      'proActive', v_pro,
      'points', jsonb_build_object('lifetime', coalesce(a.lifetime_points, 0), 'spendable', coalesce(a.points_balance, 0)),
      'nextTier', v_next,
      'tiers', (select jsonb_agg(jsonb_build_object('key', key, 'name', name, 'minPoints', min_points, 'requiresPro', requires_pro,
                  'requiresFounder', requires_founder, 'sparksGift', sparks_gift, 'perks', perks) order by sort_order)
                from public.loyalty_tiers where status = 'active'),
      'streak', jsonb_build_object('current', v_current, 'best', coalesce(a.streak_best, 0),
        'multiplier', case v_step when 2 then 2 when 1 then 1.5 else 1 end,
        'nextMultiplierAt', case when v_step = 0 then 4 when v_step = 1 then 8 else null end,
        'weeks', v_weeks,
        'repair', case when v_repair is null then null else jsonb_build_object('week', v_repair, 'cost', 120, 'until', ((v_this + 5)::timestamp at time zone v_tz)) end),
      'freezes', jsonb_build_object('banked', coalesce(a.freezes_banked, 0), 'max', 2, 'earnEvery', v_every,
        'keptWeeksToNext', v_every - (coalesce(a.kept_weeks_total, 0) % v_every)),
      'founder', case when v_founder.number is null then null else jsonb_build_object('number', v_founder.number, 'cohort', v_founder.cohort,
        'creditName', v_founder.credit_name, 'creditNameStatus', v_founder.credit_name_status) end,
      'betaTester', exists (select 1 from public.beta_testers b where b.user_id = p_user),
      'memberNumber', (select number from public.member_numbers where user_id = p_user),
      'packBonusPercent', public.spark_pack_bonus_percent(p_user, now()),
      'cosmetics', jsonb_build_object('cardFinish', coalesce(a.card_finish, 'standard'), 'buddgyLook', coalesce(a.buddgy_look, 'classic'),
        'owned', coalesce((select jsonb_agg(jsonb_build_object('kind', o.kind, 'key', o.item_key, 'source', o.source)) from public.loyalty_owned_items o where o.user_id = p_user), '[]'::jsonb)),
      'shop', (select jsonb_agg(jsonb_build_object('key', key, 'kind', kind, 'item', item_key, 'cost', cost) order by sort_order) from public.loyalty_shop_items where active),
      'earn', jsonb_build_array(
        jsonb_build_object('key', 'week_kept', 'points', 10, 'multipliers', jsonb_build_array(jsonb_build_object('fromWeek', 4, 'x', 1.5), jsonb_build_object('fromWeek', 8, 'x', 2))),
        jsonb_build_object('key', 'budget_set', 'points', 10),
        jsonb_build_object('key', 'month_tracked', 'points', 40)),
      'invite', jsonb_build_object('enabled', public.referrals_enabled(), 'code', v_code, 'link', 'https://buddget.app/i/' || v_code,
        'invited', rc.invited_count, 'activated', rc.activated_count, 'rewarded', rc.rewards_count))
  );
end;
$function$;

do $$
begin
  assert md5(pg_get_functiondef('public.entitlements_state(uuid)'::regprocedure)) = 'e5f2f7808ea4f13eb462fb01ab535ec1',
    '0374: entitlements_state drifted from the 2026-11-29 live body plus the one-line change';
  assert not has_function_privilege('authenticated', 'public.referral_code_nowait(uuid)', 'execute'), '0374: nowait exposed';
end $$;
