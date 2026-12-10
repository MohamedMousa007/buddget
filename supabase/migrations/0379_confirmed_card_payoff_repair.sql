-- 0379 Confirmed card repayments that never reduced their card (data only, no schema).
-- APPLIED 2026-12-09 to 1 row only (expense 3e717156 -> debt a24c4146), after two councils (owner rule: decisions go to a council
-- then a validating council). Expense 97b9d401 was left alone: its user soft-deleted card debt 01e84849 on 2026-12-04, so this
-- file's own rule (exactly one active card) excludes it. Manual follow-up only if the owner wants it. Snapshot + undo kept locally.
--
-- Before this PR, a card-repayment SMS held for confirmation ("needs confirm") and then confirmed by the user was booked as a
-- plain `CC Payoff` expense with no debt payment, so the card kept owing the amount already paid. The confirm now books the
-- repayment against the only card (or the one the user picked). This books the old ones the same way, exactly as the
-- add_sms_debt_payment_with_expense RPC (0210) would have: one debt_payments row keyed on the message, and the expense linked to it
-- (`linked_debt_payment_id`, so the funding account is debited once: balance.ts skips a payment its expense settles).
--
-- Pre-count on 2026-12-03: 2 rows, each from an SMS, each user with exactly one active card debt (expected 2):
--   expenses 3e717156-45ff-4ba8-ade1-89df1ee16a07 -> card debt a24c4146-4021-45c6-9655-5f3651167647
--   expenses 97b9d401-508d-4866-8950-df23767869f4 -> card debt 01e84849-9913-4d4e-8a1f-cee9ae90f845
-- Only rows still unlinked, from an SMS, whose user has exactly ONE active card debt in the expense's currency; any other row is
-- left alone (never guess a card). Idempotent: a linked row is skipped on a re-run.
-- Backfill rule (LOGIC_SPEC §3.1): bump updated_at only, never edited_at.
--
-- Pre-count:
--   select count(*) from expenses e where e.deleted_at is null and e.category::text = 'CC Payoff' and e.linked_debt_payment_id is null
--     and e.sms_log_id is not null
--     and (select count(*) from debts d where d.user_id = e.user_id and d.debt_type = 'credit_card' and d.status = 'active'
--          and d.deleted_at is null) = 1
--     and exists (select 1 from debts d where d.user_id = e.user_id and d.debt_type = 'credit_card' and d.status = 'active'
--          and d.deleted_at is null and d.currency::text = e.currency::text);

begin;
set local statement_timeout = '15s';

create temp table _payoff_fix on commit drop as
select e.id as expense_id, e.user_id, d.id as debt_id, gen_random_uuid() as payment_id, e.amount, e.currency,
       e.expense_date, e.occurred_at, e.payment_method_id, e.sms_log_id
from expenses e
join debts d on d.user_id = e.user_id and d.debt_type = 'credit_card' and d.status = 'active' and d.deleted_at is null
  and d.currency::text = e.currency::text
where e.deleted_at is null and e.category::text = 'CC Payoff' and e.linked_debt_payment_id is null and e.sms_log_id is not null
  and (select count(*) from debts x where x.user_id = e.user_id and x.debt_type = 'credit_card' and x.status = 'active'
       and x.deleted_at is null) = 1
  and not exists (select 1 from debt_payments p where p.sms_log_id = e.sms_log_id and p.deleted_at is null);

insert into debt_payments (id, user_id, debt_id, payment_method_id, amount, currency, payment_date, occurred_at,
                           amount_in_debt_unit, original_amount, original_currency, sms_log_id)
select payment_id, user_id, debt_id, payment_method_id, amount, currency, expense_date, occurred_at,
       amount, amount, currency, sms_log_id
from _payoff_fix;

update expenses e
set is_debt_payment = true, linked_debt_id = f.debt_id, linked_debt_payment_id = f.payment_id, updated_at = now()
from _payoff_fix f
where e.id = f.expense_id and e.linked_debt_payment_id is null;

update sms_parse_log l
set debt_payment_id = f.payment_id
from _payoff_fix f
where l.id = f.sms_log_id and l.user_id = f.user_id and l.debt_payment_id is null;

commit;

-- Post-check (expect 0):
--   select count(*) from expenses e where e.id in ('3e717156-45ff-4ba8-ade1-89df1ee16a07', '97b9d401-508d-4866-8950-df23767869f4')
--     and e.linked_debt_payment_id is null;
