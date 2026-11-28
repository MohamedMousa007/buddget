-- Owner round WS3 3d: the Virtual and Store card choices left the Add card type bar. Rows the old choices wrote move to
-- what they now are. Needs 0371 (is_virtual). Live counts on 2026-11-28: 0 and 0, so this is a guard for rows older
-- native builds may still write before they are rebuilt. Safe to run again. One-off scan of a small table.
set local statement_timeout = '15s';

-- A "Virtual" debit card with no account (old CHOICE_TYPE virtual -> debit_card, kind kept in the label) is a prepaid
-- card. It has no opening balance, so it stays untracked ("Set balance"): totals do not change.
update public.payment_methods pm
   set type = 'prepaid_card', is_virtual = true, label = null, updated_at = now()
 where pm.deleted_at is null and pm.type = 'debit_card' and pm.parent_id is null
   and lower(btrim(coalesce(pm.label, ''))) in ('virtual', 'افتراضية');

-- A "Store card" (old type 'other') is a credit card with no payer, owing 0. Only cards with no history move: spending
-- on one would start counting as owed and lower net worth, so those stay as they are and are counted by hand.
with moved as (
  update public.payment_methods pm
     set type = 'credit_card', label = null, pays_from_payment_method_id = null, updated_at = now()
   where pm.deleted_at is null and pm.type = 'other'
     and lower(btrim(coalesce(pm.label, ''))) in ('store card', 'بطاقة متجر')
     and not exists (select 1 from public.expenses e where e.payment_method_id = pm.id or e.to_payment_method_id = pm.id)
     and not exists (select 1 from public.debts d where d.linked_payment_method_id = pm.id and d.deleted_at is null)
  returning pm.id, pm.user_id, pm.name, pm.currency
)
insert into public.debts (user_id, name, amount, starting_balance, currency, debt_type, direction, status, received_via, linked_payment_method_id, grace_period_days, minimum_payment_percent)
select m.user_id, m.name, 0, 0, m.currency, 'credit_card', 'i_owe', 'active', 'card', m.id, 55, 5 from moved m;
