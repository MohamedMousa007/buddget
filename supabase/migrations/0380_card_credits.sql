-- 0380 Card credits (D47). NOT APPLIED: apply before merging the PR that reads these columns.
-- A credit the card received that was not the user paying it is a debt_payments row (lowers what is owed, moves no account,
-- reversed by the existing SMS undo through sms_log_id) marked with credit_label. NULL = a real payment, as before.
-- A neutral or keyword credit waits for one question: credit_answered_at IS NULL; the app shows the oldest per credit_key.

alter table public.debt_payments
  add column if not exists credit_label text check (credit_label in ('card_credit', 'cashback', 'income', 'person_repayment')),
  add column if not exists credit_key text,
  add column if not exists credit_auto boolean not null default false,
  add column if not exists credit_answered_at timestamptz;

-- Learnt rules: per user and card, keyed on sender, masked template, counterparty hash and amount band. Server only.
create table if not exists public.card_credit_rules (
  user_id uuid not null references auth.users (id) on delete cascade,
  card_payment_method_id uuid not null references public.payment_methods (id) on delete cascade,
  key text not null,
  label text not null check (label in ('card_payment', 'refund', 'cashback', 'card_credit', 'income', 'person_repayment')),
  answers integer not null default 0,
  evidence uuid[] not null default '{}',
  template_version integer not null default 1,
  created_at timestamptz not null default now(),
  demoted_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_payment_method_id, key)
);
create index if not exists card_credit_rules_card_idx on public.card_credit_rules (card_payment_method_id);
alter table public.card_credit_rules enable row level security;
revoke all on public.card_credit_rules from anon, authenticated;
grant select, insert, update, delete on public.card_credit_rules to service_role;
