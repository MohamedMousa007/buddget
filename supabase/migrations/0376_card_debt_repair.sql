-- 0376 Credit-card debt repair (data only, no schema). Applied on live 2026-12-02 with the owner's OK (execute_sql);
-- post-check: 1 debtless card left (provisional), 0 cards with two debts, 0 unlinked card debts.
--
-- A credit card's owed amount, limit and due day live on its card debt (debts.debt_type = 'credit_card',
-- linked_payment_method_id = the card). Live cards without one count their purchases as spending and as cash out,
-- with no debt behind them. Pre-count on 2026-12-02: 10 live cards, 6 without a live card debt:
--   * 2 old cards whose user has exactly one card debt that names no card, in the card's currency -> link it (part 1);
--   * 3 cards whose card debt was deleted while the card stayed (all had a limit) -> restore that debt and the
--     payments deleted with it (part 2);
--   * 1 provisional card (still waiting for the user's answer) -> left alone; the app creates its debt on confirm.
-- Re-run the pre-counts below before applying. Both parts are idempotent and only touch cards that still have no
-- live card debt, so a debt the app created in the meantime is never doubled. Checked 2026-12-02: both debts in part 1
-- have starting balance 0 (linking adds no charge twice); the restore is a service-role write, which the tombstone
-- trigger (0319/0331) lets through.
-- Backfill rule (LOGIC_SPEC §3.1): bump updated_at only, never edited_at, so no pending offline edit is rejected.
--
-- Pre-counts (expect 2 and 3):
--   select count(*) from payment_methods pm where pm.type = 'credit_card' and pm.deleted_at is null and not pm.provisional
--     and not exists (select 1 from debts d where d.linked_payment_method_id = pm.id and d.debt_type = 'credit_card' and d.deleted_at is null)
--     and (select count(*) from debts d where d.user_id = pm.user_id and d.debt_type = 'credit_card' and d.deleted_at is null
--          and d.linked_payment_method_id is null and d.currency::text = pm.currency::text) = 1;
--   select count(*) from payment_methods pm where pm.type = 'credit_card' and pm.deleted_at is null and not pm.provisional
--     and not exists (select 1 from debts d where d.linked_payment_method_id = pm.id and d.debt_type = 'credit_card' and d.deleted_at is null)
--     and exists (select 1 from debts d where d.linked_payment_method_id = pm.id and d.debt_type = 'credit_card' and d.deleted_at is not null);

begin;
set local statement_timeout = '15s';

-- Part 1: link the user's one unlinked card debt to the user's one debtless card in the same currency.
with debtless as (
  select pm.id, pm.user_id, pm.currency::text as currency
  from payment_methods pm
  where pm.type = 'credit_card' and pm.deleted_at is null and not pm.provisional
    and not (pm.closed_at is not null and pm.excluded)  -- a card the user rejected ("Not mine")
    and not exists (select 1 from debts d where d.linked_payment_method_id = pm.id and d.debt_type = 'credit_card' and d.deleted_at is null)
), pairs as (
  select (array_agg(c.id))[1] as card_id, (array_agg(d.id))[1] as debt_id
  from debtless c
  join debts d on d.user_id = c.user_id and d.debt_type = 'credit_card' and d.deleted_at is null
    and d.linked_payment_method_id is null and d.currency::text = c.currency
  group by c.user_id, c.currency
  having count(distinct c.id) = 1 and count(distinct d.id) = 1
)
update debts d set linked_payment_method_id = p.card_id, updated_at = now()
from pairs p
where d.id = p.debt_id and d.linked_payment_method_id is null;

-- Part 2: restore the latest deleted card debt of a live card that still has none, then the payments deleted with it
-- (within 10 seconds of the debt: the app tombstones them in the same sync), which put the paying account's history back.
with restore as (
  select distinct on (pm.id) d.id as debt_id, d.deleted_at
  from payment_methods pm
  join debts d on d.linked_payment_method_id = pm.id and d.debt_type = 'credit_card' and d.deleted_at is not null
  where pm.type = 'credit_card' and pm.deleted_at is null and not pm.provisional
    and not (pm.closed_at is not null and pm.excluded)  -- a card the user rejected ("Not mine")
    and not exists (select 1 from debts x where x.linked_payment_method_id = pm.id and x.debt_type = 'credit_card' and x.deleted_at is null)
  order by pm.id, d.deleted_at desc
), payments as (
  update debt_payments p set deleted_at = null, updated_at = now()
  from restore r
  where p.debt_id = r.debt_id and p.deleted_at between r.deleted_at - interval '10 seconds' and r.deleted_at + interval '10 seconds'
  returning p.id
)
update debts d set deleted_at = null, updated_at = now()
from restore r
where d.id = r.debt_id;

commit;

-- Post-check (expect 1: the provisional card only):
--   select count(*) from payment_methods pm where pm.type = 'credit_card' and pm.deleted_at is null
--     and not exists (select 1 from debts d where d.linked_payment_method_id = pm.id and d.debt_type = 'credit_card' and d.deleted_at is null);
