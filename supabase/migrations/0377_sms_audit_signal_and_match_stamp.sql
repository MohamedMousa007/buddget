-- 0377: SMS queue audit (2026-12-02). Written, NOT applied: the owner applies it.
--
-- 1. record_sms_template_signal: an account set on a transaction that had none (payment_method_id NULL -> X) is the
--    user (or the app's re-attribution) placing an unassigned SMS on an account, not a correction of what the
--    template read. 37 of the 40 pending signals on 2026-12-02 were exactly that; each one queues a metered
--    adjudicator call that can only answer "user_preference". Changing an account the parser DID set (X -> Y) is
--    still recorded.
-- 2. increment_sms_template_match_count: also stamps last_matched_at. Nothing wrote it since 0060, so every template
--    showed as never matched in the admin portal although template-parsed messages arrive daily.
--
-- Both are CREATE OR REPLACE with unchanged signatures, so grants (0315 lockdown) and the triggers on expenses and
-- income_events stay as they are. Undo: re-run the previous definitions (live copies taken 2026-12-02 match 0138 for
-- the trigger and 0054/0113 for the counter).

create or replace function public.record_sms_template_signal()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public', 'extensions', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_template uuid; v_cfg record; v_today_count int;
  v_field text; v_old text; v_new text;
  v_old_date text; v_new_date text;
begin
  if v_uid is null then return NEW; end if;
  if NEW.sms_log_id is null then return NEW; end if;

  select matched_template_id into v_template from sms_parse_log where id = NEW.sms_log_id and user_id = v_uid;
  if not found then return NEW; end if;

  if OLD.deleted_at is not null and NEW.deleted_at is null then
    delete from sms_template_signals
     where sms_log_id = NEW.sms_log_id
       and signal_kind = 'delete' and verdict is null
       and template_id is not distinct from v_template;
    return NEW;
  end if;

  select * into v_cfg from sms_promotion_config where id = 1;
  select count(*) into v_today_count from sms_template_signals
   where user_id = v_uid and created_at > now() - interval '1 day';
  if v_today_count >= coalesce(v_cfg.max_user_signals_per_day, 10) then return NEW; end if;

  if OLD.deleted_at is null and NEW.deleted_at is not null then
    insert into sms_template_signals (template_id, user_id, sms_log_id, signal_kind)
    values (v_template, v_uid, NEW.sms_log_id, 'delete') on conflict do nothing;
    return NEW;
  end if;

  v_old_date := case TG_TABLE_NAME when 'expenses' then to_jsonb(OLD)->>'expense_date'
                                   else to_jsonb(OLD)->>'received_date' end;
  v_new_date := case TG_TABLE_NAME when 'expenses' then to_jsonb(NEW)->>'expense_date'
                                   else to_jsonb(NEW)->>'received_date' end;

  if NEW.amount is distinct from OLD.amount then
    v_field := 'amount'; v_old := OLD.amount::text; v_new := NEW.amount::text;
  elsif NEW.currency is distinct from OLD.currency then
    v_field := 'currency'; v_old := OLD.currency::text; v_new := NEW.currency::text;
  elsif v_new_date is distinct from v_old_date then
    v_field := 'date'; v_old := v_old_date; v_new := v_new_date;
  elsif NEW.payment_method_id is distinct from OLD.payment_method_id and OLD.payment_method_id is not null then
    v_field := 'payment_method'; v_old := OLD.payment_method_id::text; v_new := NEW.payment_method_id::text;
  else
    return NEW;
  end if;

  insert into sms_template_signals (template_id, user_id, sms_log_id, signal_kind, field, old_value, new_value)
  values (v_template, v_uid, NEW.sms_log_id, 'objective_edit', v_field, v_old, v_new)
  on conflict do nothing;
  return NEW;
end;
$function$;

create or replace function public.increment_sms_template_match_count(p_id uuid)
 returns void
 language sql
 security definer
 set search_path to 'public', 'extensions', 'pg_temp'
as $function$
  update public.sms_tracking_templates_ai
  set match_count = match_count + 1, last_matched_at = now(), updated_at = now()
  where id = p_id;
$function$;
