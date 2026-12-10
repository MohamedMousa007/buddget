-- SECURITY DEFINER review 2026-12-10 (docs/security/definer-review-1210.md).
-- The legacy "Phase 2" money RPCs have had no app caller since cc95ed78 (2026-10-29) and are weaker than what replaced them
-- (v1 savings: owner check passes for a NULL uid, NULL amount passes, no lock, currency, deleted or overdraft check;
-- add_*: no amount check). Server only from now on: revoke from every client role, keep service_role.
-- Re-runnable. 0315_function_lockdown.sql still lists these names as user RPCs: re-apply this file after any re-run of 0315.

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = any (array[
        'deposit_to_savings', 'withdraw_from_savings', 'correct_savings_balance',
        'add_debt_payment_with_expense', 'add_income_with_debt', 'add_subscription_with_recurring_expense',
        'cancel_subscription', 'reactivate_subscription', 'update_subscription_and_re'
      ])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;
end $$;
