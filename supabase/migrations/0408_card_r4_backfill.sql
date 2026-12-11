-- 0408 Samsung round 4 data repair (D46, D47). Set-based, safe to run again (each part matches only rows still needing it).
-- (a) A Cash out saved without a destination lands in the user's Cash (oldest open cash method), as the app now writes it.
--     Rows paid from Cash itself or with no method are left alone. edited_at is untouched, so reject_stale_write bumps
--     server_rev and devices take the server's destination.
-- (b) Money in saved as an income event on a credit card becomes a card credit on that card's active debt (same currency
--     only, nothing converted): the event is soft-deleted and a debt_payments row with credit_label takes its place.
set local statement_timeout = '15s';

with cash as (
  select distinct on (user_id) user_id, id
    from public.payment_methods
   where type = 'cash' and deleted_at is null and closed_at is null
   order by user_id, created_at
)
update public.expenses e
   set to_payment_method_id = cash.id
  from cash, public.payment_methods src
 where e.category = 'ATM Cash Withdrawal'
   and e.to_payment_method_id is null
   and e.deleted_at is null
   and cash.user_id = e.user_id
   and src.id = e.payment_method_id
   and src.type <> 'cash';

with moved as (
  select i.id, i.user_id, d.id as debt_id, i.amount, i.currency, i.received_date, i.occurred_at,
         nullif(concat_ws(' · ', nullif(i.name, ''), nullif(i.notes, '')), '') as notes,
         case i.source_type when 'refund' then 'card_credit' when 'debt' then 'person_repayment' else 'income' end as label
    from public.income_events i
    join public.payment_methods p on p.id = i.payment_method_id and p.type = 'credit_card'
    join public.debts d on d.linked_payment_method_id = p.id and d.user_id = i.user_id and d.debt_type = 'credit_card'
                       and d.status = 'active' and d.deleted_at is null and d.currency::text = i.currency::text
   where i.deleted_at is null
), credited as (
  insert into public.debt_payments (user_id, debt_id, amount, currency, amount_in_debt_unit, original_amount, original_currency,
                                    payment_date, occurred_at, notes, credit_label)
  select user_id, debt_id, amount, currency::text::public.currency_code, amount, amount, currency::text::public.currency_code,
         received_date, occurred_at, notes, label
    from moved
  returning id
)
update public.income_events i
   set deleted_at = now()
  from moved
 where i.id = moved.id
   and (select count(*) from credited) >= 0;
