-- GENERATED from the live schema of project tzioppxwsljhlglyducm (structure only, no rows) on 2026-12-11 by the queries in
-- schema-snapshot.sql. Do not hand-edit; regenerate it. setup.sh loads it after base.sql with check_function_bodies off.
create type public.budget_entry_mode as enum ('amount','percent_of_income');
create type public.budget_household as enum ('solo','partner','family');
create type public.currency_code as enum ('AED','USD','EGP','EUR','GBP','SAR','KWD','QAR','BHD','OMR','MAD','TND','JOD','XAU','USDT','USDC','BTC','ETH');
create type public.dashboard_layout as enum ('standard','minimal');
create type public.debt_direction as enum ('i_owe','they_owe');
create type public.debt_kind as enum ('personal','installment','credit_card','mortgage','loan','other');
create type public.debt_received_via as enum ('cash','bank_transfer','card','gold','other');
create type public.expense_category as enum ('Rent','Transport','Food','Enjoyment','Savings','Debt','Remittance','Other','Groceries','Fuel','Health','Shopping','Education','Utilities','Subscription','ATM Cash Withdrawal','Transfer','Currency Exchange','CC Payoff','Top up','Installment','Instapay');
create type public.goal_category as enum ('spending_control','emergency','vacation','home','car','education','wedding','retirement','other','phone_device','family_support','sadaqah_charity','gift','investment','debt_freedom','quality_of_life','business');
create type public.goal_status as enum ('active','paused','achieved','cancelled');
create type public.gold_karat as enum ('18','21','22','24');
create type public.income_event_status as enum ('confirmed','projected','late','missed','partial');
create type public.income_source_type as enum ('salary','freelance','business','rental','investment','debt','gift','refund','other','bonus','savings');
create type public.installment_provider as enum ('tabby','tamara','credit_card','postpay','other');
create type public.locale_code as enum ('en','ar');
create type public.notification_type as enum ('info','warning','success','error');
create type public.payment_method_type as enum ('cash','bank_account','debit_card','credit_card','prepaid_card','other','wallet','bnpl');
create type public.recurring_frequency as enum ('weekly','biweekly','monthly','quarterly','annually');
create type public.savings_category as enum ('savings','investment');
create type public.savings_transaction_kind as enum ('deposit','withdraw','correct','withdrawal');
create type public.savings_type as enum ('bank','cash','gold','crypto','stock','bond','real_estate','other','stablecoin','vault');
create type public.subscription_billing_cycle as enum ('weekly','monthly','quarterly','yearly','semiannual');
create type public.subscription_status as enum ('active','paused','cancelled','trial');
create type public.theme_mode as enum ('dark','light');
create sequence if not exists public.admin_todos_number_seq;
create sequence if not exists public.admin_notification_deliveries_id_seq;
create sequence if not exists public.support_ticket_events_id_seq;
create sequence if not exists public.ai_model_alerts_id_seq;
create sequence if not exists public.loyalty_seasonal_freezes_id_seq;
create sequence if not exists public.member_number_seq;
create sequence if not exists public.referrals_id_seq;
create sequence if not exists public.pro_promo_grants_id_seq;
create sequence if not exists public.sms_repair_audit_id_seq;
create sequence if not exists public.loyalty_ledger_id_seq;
create sequence if not exists public.admin_audit_log_id_seq;
create sequence if not exists public.advisor_free_uses_id_seq;
create sequence if not exists public.ai_credit_resets_id_seq;
create sequence if not exists public.ai_price_book_id_seq;
create sequence if not exists public.ai_usage_events_id_seq;
create sequence if not exists public.app_analytics_events_id_seq;
create sequence if not exists public.balance_views_id_seq;
create sequence if not exists public.billing_events_id_seq;
create sequence if not exists public.loyalty_events_id_seq;
create sequence if not exists public.paywall_views_id_seq;
create sequence if not exists public.sms_retention_audit_id_seq;
create sequence if not exists public.sms_stats_outbox_id_seq;
create sequence if not exists public.spark_spend_id_seq;
create sequence if not exists public.support_tickets_number_seq;
create table public.account_adjustments (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  payment_method_id uuid not null,
  delta numeric(14,2) not null,
  reason text not null,
  occurred_at timestamp with time zone default now() not null,
  note text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  edited_at timestamp with time zone default now() not null,
  anchor_balance numeric
);
create table public.account_balance_reports (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  payment_method_id uuid not null,
  balance numeric(14,2) not null,
  currency text,
  reported_at timestamp with time zone not null,
  source text default 'sms'::text not null,
  sms_parse_log_id uuid,
  created_at timestamp with time zone default now() not null
);
create table public.admin_access_grants (
  id uuid default gen_random_uuid() not null,
  staff_id uuid not null,
  target_user_id uuid not null,
  scope text not null,
  reason text not null,
  ticket_number integer,
  requested_at timestamp with time zone default now() not null,
  approved_by uuid,
  approved_at timestamp with time zone,
  expires_at timestamp with time zone,
  revoked_at timestamp with time zone,
  extended boolean default false not null,
  mode text default 'one_time'::text not null,
  denied_at timestamp with time zone,
  note text
);
create table public.admin_audit_log (
  id bigint generated always as identity not null,
  actor_id uuid,
  actor_email text,
  action text not null,
  target_type text,
  target_id text,
  summary text,
  metadata jsonb default '{}'::jsonb not null,
  ip text,
  created_at timestamp with time zone default now() not null
);
create table public.admin_biometric_devices (
  device_id text not null,
  user_id uuid not null,
  secret_hash text not null,
  label text,
  platform text,
  created_at timestamp with time zone default now() not null,
  last_used_at timestamp with time zone
);
create table public.admin_credentials (
  user_id uuid not null,
  password_hash text not null,
  totp_secret_enc text,
  totp_confirmed_at timestamp with time zone,
  totp_last_step bigint,
  recovery_hashes text[] default '{}'::text[] not null,
  failed_attempts integer default 0 not null,
  locked_until timestamp with time zone,
  password_changed_at timestamp with time zone default now() not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  sso_enabled boolean default true not null,
  setup_completed_at timestamp with time zone,
  reset_requested_at timestamp with time zone
);
create table public.admin_financial_exclusions (
  user_id uuid not null,
  excluded_by uuid,
  reason text,
  created_at timestamp with time zone default now() not null
);
create table public.admin_metrics_cache (
  key text not null,
  value jsonb not null,
  computed_at timestamp with time zone default now() not null
);
create table public.admin_notification_deliveries (
  id bigint generated always as identity not null,
  todo_id uuid not null,
  staff_id uuid not null,
  channel text not null,
  step smallint not null,
  status text default 'queued'::text not null,
  detail text,
  created_at timestamp with time zone default now() not null,
  sent_at timestamp with time zone
);
create table public.admin_notify_routes (
  event_key text not null,
  role_key text not null,
  push boolean default true not null,
  email boolean default true not null,
  updated_by uuid,
  updated_at timestamp with time zone default now() not null
);
create table public.admin_roles (
  key text not null,
  name text not null,
  description text default ''::text not null,
  rank integer not null,
  permissions text[] default '{}'::text[] not null,
  is_system boolean default false not null,
  created_at timestamp with time zone default now() not null,
  color text,
  updated_at timestamp with time zone default now() not null
);
create table public.admin_sessions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  token_hash text not null,
  method text not null,
  ip text,
  user_agent text,
  created_at timestamp with time zone default now() not null,
  last_seen_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone not null,
  revoked_at timestamp with time zone
);
create table public.admin_staff (
  id uuid default gen_random_uuid() not null,
  email text not null,
  user_id uuid,
  display_name text,
  department text,
  role_key text not null,
  extra_permissions text[] default '{}'::text[] not null,
  status text default 'active'::text not null,
  invited_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  last_login_at timestamp with time zone,
  notify_email boolean default true not null,
  denied_permissions text[] default '{}'::text[] not null
);
create table public.admin_todos (
  id uuid default gen_random_uuid() not null,
  number bigint generated always as identity not null,
  event_key text not null,
  dedupe_key text not null,
  source_gen text default ''::text not null,
  source_type text,
  source_id text,
  source_uuid uuid generated always as (
CASE
    WHEN (source_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'::text) THEN (source_id)::uuid
    ELSE NULL::uuid
END) stored,
  source_num bigint generated always as (
CASE
    WHEN (source_id ~ '^[0-9]{1,18}$'::text) THEN (source_id)::bigint
    ELSE NULL::bigint
END) stored,
  ref_number bigint,
  title text not null,
  body text,
  severity text not null,
  status text default 'open'::text not null,
  assignee_staff_id uuid,
  created_by uuid,
  due_at timestamp with time zone not null,
  next_remind_at timestamp with time zone,
  last_notified_at timestamp with time zone,
  remind_count smallint default 0 not null,
  escalated_at timestamp with time zone,
  escalated_count smallint,
  backup_escalated_at timestamp with time zone,
  snoozed_until timestamp with time zone,
  snooze_reason text,
  closed_at timestamp with time zone,
  closed_by uuid,
  close_reason text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
create table public.admin_trusted_devices (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  token_hash text not null,
  label text,
  created_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone not null,
  last_used_at timestamp with time zone
);
create table public.admin_user_notes (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  staff_id uuid,
  author_label text,
  body text not null,
  pinned boolean default false not null,
  created_at timestamp with time zone default now() not null
);
create table public.advisor_free_uses (
  id bigint generated always as identity not null,
  user_id uuid not null,
  used_at timestamp with time zone default now() not null
);
create table public.ai_chats (
  chat_id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  started_at timestamp with time zone default now() not null,
  last_at timestamp with time zone default now() not null,
  units numeric default 0 not null,
  turns integer default 0 not null,
  closed boolean default false not null
);
create table public.ai_credit_resets (
  id bigint generated always as identity not null,
  user_id uuid not null,
  scope text not null,
  granted_by uuid,
  reason text,
  created_at timestamp with time zone default now() not null,
  seen_at timestamp with time zone
);
create table public.ai_credit_sessions (
  user_id uuid not null,
  session_start timestamp with time zone not null
);
create table public.ai_model_alerts (
  id bigint generated always as identity not null,
  alert_date date not null,
  model text not null,
  calls integer not null,
  errors integer not null,
  empties integer not null,
  failed_share numeric(5,4) not null,
  rule text not null,
  thresholds jsonb not null,
  created_at timestamp with time zone default now() not null
);
create table public.ai_price_book (
  id bigint generated always as identity not null,
  provider text not null,
  model text not null,
  in_usd_per_mtok numeric default 0 not null,
  cached_usd_per_mtok numeric default 0 not null,
  out_usd_per_mtok numeric default 0 not null,
  audio_usd_per_min numeric,
  effective_from timestamp with time zone default now() not null,
  effective_to timestamp with time zone,
  source_note text,
  created_at timestamp with time zone default now() not null
);
create table public.ai_reservations (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  chat_id uuid,
  feature text not null,
  est_units numeric default 0 not null,
  created_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone not null,
  settled boolean default false not null,
  sparks integer default 0 not null,
  use_sparks boolean default false not null,
  advisor_free boolean default false not null,
  turn_id uuid,
  free_rerun boolean default false not null
);
create table public.ai_turns (
  user_id uuid not null,
  turn_id uuid not null,
  chat_id uuid,
  state text default 'open'::text not null,
  use_sparks boolean default false not null,
  spark_cost_micro bigint default 0 not null,
  visible boolean default false not null,
  reruns integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  closed_at timestamp with time zone,
  rerun_open boolean default false not null,
  rerun_seen boolean default false not null
);
create table public.ai_usage_daily (
  day date not null,
  user_id uuid not null,
  feature text not null,
  model text not null,
  calls integer default 0 not null,
  failed_calls integer default 0 not null,
  in_tokens bigint default 0 not null,
  cached_tokens bigint default 0 not null,
  out_tokens bigint default 0 not null,
  units numeric default 0 not null,
  latency_ms_total bigint default 0 not null
);
create table public.ai_usage_events (
  id bigint generated always as identity not null,
  user_id uuid not null,
  chat_id uuid,
  feature text not null,
  model text,
  tier text,
  in_tokens integer default 0 not null,
  cached_tokens integer default 0 not null,
  out_tokens integer default 0 not null,
  units numeric default 0 not null,
  latency_ms integer,
  status text default 'ok'::text not null,
  created_at timestamp with time zone default now() not null,
  cost_usd_micro bigint,
  credits_exempt boolean default false not null,
  turn_id uuid
);
create table public.api_rate_limits (
  key text not null,
  window_start timestamp with time zone not null,
  hits integer default 1 not null
);
create table public.app_analytics_daily (
  day date not null,
  user_id uuid not null,
  sessions integer default 0 not null,
  visibility_events integer default 0 not null,
  heartbeats integer default 0 not null,
  active_seconds integer default 0 not null,
  first_event_at timestamp with time zone not null,
  last_event_at timestamp with time zone not null,
  paths jsonb default '{}'::jsonb not null
);
create table public.app_analytics_events (
  id bigint default nextval('app_analytics_events_id_seq'::regclass) not null,
  user_id uuid not null,
  event_type text not null,
  metadata jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null
);
create table public.asset_prices (
  id uuid default gen_random_uuid() not null,
  symbol text not null,
  asset_class text not null,
  currency currency_code not null,
  price numeric not null,
  as_of timestamp with time zone not null,
  source text,
  upstream text,
  confidence text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
create table public.balance_views (
  id bigint generated always as identity not null,
  user_id uuid not null,
  payment_method_id uuid not null,
  viewed_at timestamp with time zone default now() not null
);
create table public.beta_testers (
  user_id uuid not null,
  granted_at timestamp with time zone default now() not null
);
create table public.billing_events (
  id bigint generated always as identity not null,
  provider text not null,
  event_id text not null,
  type text not null,
  user_id uuid,
  event_at timestamp with time zone not null,
  received_at timestamp with time zone default now() not null,
  outcome text default 'received'::text not null,
  store text,
  product_id text,
  price_micros bigint,
  currency text
);
create table public.biometric_devices (
  device_id text not null,
  user_id uuid not null,
  secret_hash text not null,
  created_at timestamp with time zone default now() not null,
  last_used_at timestamp with time zone
);
create table public.buddgy_memories (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  text text not null,
  kind text default 'fact'::text not null,
  source text default 'chat'::text not null,
  status text default 'active'::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  plan_id uuid,
  edited_at timestamp with time zone default now() not null
);
create table public.budget_categories (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  plan_id uuid not null,
  name text not null,
  icon text default '📌'::text not null,
  amount numeric(20,4) default 0 not null,
  currency currency_code default 'AED'::currency_code not null,
  is_savings boolean default false not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  block text default 'everyday'::text not null,
  link_type text default 'none'::text not null,
  link_ids uuid[] default '{}'::uuid[] not null,
  due_day smallint,
  essential boolean default false not null,
  locked boolean default false not null,
  rationale text,
  confidence text,
  expense_categories text[] default '{}'::text[] not null,
  edited_at timestamp with time zone default now() not null
);
create table public.budget_feedback (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  feedback_text text not null,
  budget_before jsonb default '{}'::jsonb not null,
  budget_after jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null,
  plan_id uuid,
  ops jsonb,
  outcome text
);
create table public.budget_plan_activations (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  plan_id uuid not null,
  effective_from date not null,
  created_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  updated_at timestamp with time zone default now() not null,
  edited_at timestamp with time zone default now() not null
);
create table public.budget_plans (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  name text not null,
  household budget_household,
  buddgy_flow jsonb,
  buddgy_guided_complete boolean default false not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  status text default 'ready'::text not null,
  intent text default 'custom'::text not null,
  origin text default 'manual'::text not null,
  income_override numeric,
  rationale jsonb,
  engine_version text,
  edited_at timestamp with time zone default now() not null,
  planner jsonb
);
create table public.budget_subcategories (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  category_id uuid not null,
  name text not null,
  icon text default '📦'::text not null,
  amount numeric(20,4) default 0 not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  edited_at timestamp with time zone default now() not null
);
create table public.card_credit_rules (
  user_id uuid not null,
  card_payment_method_id uuid not null,
  key text not null,
  label text not null,
  answers integer default 0 not null,
  evidence uuid[] default '{}'::uuid[] not null,
  template_version integer default 1 not null,
  created_at timestamp with time zone default now() not null,
  demoted_at timestamp with time zone,
  updated_at timestamp with time zone default now() not null
);
create table public.client_crash_events (
  crash_id uuid not null,
  event_id text not null
);
create table public.client_crashes (
  id uuid default gen_random_uuid() not null,
  fingerprint text not null,
  release text default ''::text not null,
  sentry_issue_id text,
  sentry_url text,
  level text default 'error'::text not null,
  title text not null,
  culprit text,
  stack text,
  platform text,
  build text,
  device_id text,
  user_id uuid,
  occurrences integer default 1 not null,
  first_seen timestamp with time zone default now() not null,
  last_seen timestamp with time zone default now() not null,
  status text default 'new'::text not null,
  resolved_at timestamp with time zone,
  resolved_build text
);
create table public.coming_soon_interest (
  user_id uuid not null,
  feature text not null,
  created_at timestamp with time zone default now() not null
);
create table public.debt_payments (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  debt_id uuid not null,
  payment_method_id uuid,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  payment_date date default CURRENT_DATE not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  funded_from_savings boolean default false not null,
  occurred_at timestamp with time zone,
  amount_in_debt_unit numeric,
  original_amount numeric,
  original_currency currency_code,
  amount_in_base numeric,
  rate_at_entry numeric,
  sms_log_id uuid,
  funded_from_savings_tx_id uuid,
  edited_at timestamp with time zone default now() not null,
  credit_label text,
  credit_key text,
  credit_auto boolean default false not null,
  credit_answered_at timestamp with time zone,
  credit_pair_category text
);
create table public.debts (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  name text not null,
  description text,
  debt_type debt_kind default 'personal'::debt_kind not null,
  direction debt_direction default 'i_owe'::debt_direction not null,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  starting_balance numeric(20,4),
  remaining_amount numeric(20,4),
  interest_rate numeric(6,3) default 0 not null,
  interest_free boolean default true not null,
  person text,
  relationship text,
  creditor text,
  due_date date,
  started_at date,
  installment_item_name text,
  installment_count integer,
  installment_frequency recurring_frequency,
  installment_start_date date,
  installment_provider installment_provider,
  linked_credit_card_debt_id uuid,
  received_via debt_received_via,
  gold_karat gold_karat,
  is_gold boolean default false not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  linked_payment_method_id uuid,
  credit_limit numeric,
  cleared_at timestamp with time zone,
  status text default 'active'::text not null,
  installment_amount numeric,
  payment_due_day integer,
  grace_period_days integer,
  minimum_payment_percent numeric,
  installment_provider_name text,
  goal jsonb,
  emoji text,
  edited_at timestamp with time zone default now() not null,
  principal_payment_method_id uuid,
  principal_amount numeric,
  principal_currency currency_code,
  principal_at timestamp with time zone,
  default_payment_method_id uuid,
  installment_item_type text,
  installment_item_icon text,
  written_off_at timestamp with time zone,
  written_off_amount numeric,
  apr numeric(7,3),
  rate_type text,
  standing text,
  repayment_agreed boolean,
  expected_by date,
  pays_in_full text,
  card_payment numeric(16,2),
  statement_day smallint
);
create table public.email_log (
  id uuid default gen_random_uuid() not null,
  created_at timestamp with time zone default now() not null,
  user_id uuid,
  to_email text,
  template_key text not null,
  locale text not null,
  provider_message_id text,
  status text not null,
  error text,
  latency_ms integer,
  source text not null,
  is_test boolean default false not null
);
create table public.email_scenarios (
  key text not null,
  name text not null,
  description text default ''::text not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);
create table public.email_suppressions (
  email text not null,
  reason text not null,
  created_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone not null
);
create table public.email_template_versions (
  id uuid default gen_random_uuid() not null,
  key text not null,
  locale text not null,
  version integer not null,
  subject text not null,
  preheader text default ''::text not null,
  html text not null,
  mode text not null,
  blocks jsonb default '[]'::jsonb not null,
  published_by uuid,
  published_at timestamp with time zone default now() not null
);
create table public.email_templates (
  id uuid default gen_random_uuid() not null,
  key text not null,
  locale text not null,
  subject text not null,
  preheader text default ''::text not null,
  html text not null,
  mode text default 'visual'::text not null,
  blocks jsonb default '[]'::jsonb not null,
  status text not null,
  version integer not null,
  updated_by uuid,
  updated_at timestamp with time zone default now() not null
);
create table public.expenses (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  description text,
  category expense_category default 'Other'::expense_category not null,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  expense_date date default CURRENT_DATE not null,
  payment_method_id uuid,
  linked_subscription_id uuid,
  linked_debt_payment_id uuid,
  is_debt_payment boolean default false not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  receipt_id uuid,
  sms_log_id uuid,
  refunded_at timestamp with time zone,
  refund_kind text,
  refund_sms_log_id uuid,
  linked_debt_id uuid,
  occurred_at timestamp with time zone,
  to_payment_method_id uuid,
  spend_exclusion text,
  owed_by text,
  owed_settled_at timestamp with time zone,
  category_label text,
  subcategory text,
  shared_plan_id uuid,
  is_recurring boolean default false not null,
  funded_from_savings_tx_id uuid,
  edited_at timestamp with time zone default now() not null,
  category_source text,
  retracted_by_sms_log_id uuid,
  sms_flags text[],
  sms_flags_ack text[],
  refunded_amount numeric,
  server_rev integer default 0,
  account_amount numeric,
  to_account_amount numeric,
  matched_sms_log_id uuid
);
create table public.feature_flags (
  key text not null,
  description text default ''::text not null,
  enabled boolean default false not null,
  rollout_pct integer default 100 not null,
  plan_keys text[] default '{}'::text[] not null,
  platforms text[] default '{}'::text[] not null,
  updated_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
create table public.feedback_votes (
  ticket_id uuid not null,
  user_id uuid not null,
  value smallint not null,
  created_at timestamp with time zone default now() not null
);
create table public.founder_candidates (
  user_id uuid not null,
  qualified_at timestamp with time zone not null,
  proposed_at timestamp with time zone default now() not null,
  decided_at timestamp with time zone,
  decision text,
  decided_by uuid
);
create table public.founders (
  number smallint not null,
  user_id uuid,
  cohort text not null,
  qualified_at timestamp with time zone not null,
  granted_at timestamp with time zone default now() not null,
  credit_name text,
  retired_at timestamp with time zone,
  retired_reason text,
  credit_name_requested text,
  credit_name_status text default 'none'::text not null
);
create table public.goal_allocation_runs (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  goal_id uuid not null,
  period text not null,
  planned numeric default 0 not null,
  amount numeric default 0 not null,
  created_at timestamp with time zone default now() not null
);
create table public.goals (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  name text not null,
  emoji text default '🎯'::text not null,
  category goal_category default 'other'::goal_category not null,
  target_amount numeric(20,4),
  currency currency_code default 'AED'::currency_code not null,
  manual_current_amount numeric(20,4) default 0 not null,
  target_date date,
  linked_savings_account_ids uuid[] default ARRAY[]::uuid[] not null,
  linked_debt_ids uuid[] default ARRAY[]::uuid[] not null,
  monthly_spending_limit numeric(20,4),
  priority integer default 0 not null,
  status goal_status default 'active'::goal_status not null,
  monthly_contribution numeric(20,4),
  notes text,
  achieved_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  spending_category text,
  funding_mode text default 'manual'::text not null,
  share_pct numeric(5,2),
  frequency text default 'monthly'::text not null,
  plan_start date,
  edited_at timestamp with time zone default now() not null
);
create table public.income_events (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  template_id uuid,
  name text not null,
  amount numeric not null,
  currency currency_code not null,
  source_type income_source_type default 'other'::income_source_type not null,
  received_date date not null,
  status income_event_status default 'confirmed'::income_event_status not null,
  payment_method_id uuid,
  linked_savings_account_id uuid,
  linked_debt_id uuid,
  shared_plan_id uuid,
  sms_log_id uuid,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  occurrence_date date,
  occurred_at timestamp with time zone,
  edited_at timestamp with time zone default now() not null,
  exclusion text,
  retracted_by_sms_log_id uuid,
  sms_flags text[],
  sms_flags_ack text[],
  server_rev integer default 0,
  account_amount numeric
);
create table public.income_sources (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  name text not null,
  source_type income_source_type default 'salary'::income_source_type not null,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  is_recurring boolean default true not null,
  recurring_frequency recurring_frequency,
  day_of_month integer,
  notes text,
  payment_method_id uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  linked_savings_account_id uuid,
  linked_debt_id uuid,
  shared_plan_id uuid,
  effective_start date not null,
  effective_end date,
  payday_days integer[],
  payday_drift_days integer,
  sort_order integer,
  edited_at timestamp with time zone default now() not null,
  is_irregular boolean default false not null,
  icon text
);
create table public.integration_outbox (
  id uuid default gen_random_uuid() not null,
  kind text not null,
  ticket_id uuid,
  payload jsonb not null,
  idempotency_key text not null,
  status text default 'pending'::text not null,
  attempts integer default 0 not null,
  next_attempt_at timestamp with time zone default now() not null,
  last_error text,
  created_at timestamp with time zone default now() not null,
  sent_at timestamp with time zone
);
create table public.live_market_data (
  id uuid default gen_random_uuid() not null,
  asset_symbol text not null,
  asset_name text not null,
  asset_type text not null,
  current_price numeric(18,4) not null,
  change_24h numeric(5,2),
  last_fetch timestamp with time zone default now(),
  source text default 'API'::text
);
create table public.loyalty_accounts (
  user_id uuid not null,
  points_balance integer default 0 not null,
  lifetime_points integer default 0 not null,
  tier_key text,
  tier_locked boolean default false not null,
  updated_at timestamp with time zone default now() not null,
  streak_weeks integer default 0 not null,
  streak_best integer default 0 not null,
  freezes_banked smallint default 0 not null,
  kept_weeks_total integer default 0 not null,
  last_kept_week text,
  multiplier_step smallint default 0 not null,
  gifted_rank smallint default 0 not null,
  card_finish text default 'standard'::text not null,
  buddgy_look text default 'classic'::text not null
);
create table public.loyalty_events (
  id bigint generated always as identity not null,
  user_id uuid not null,
  kind text not null,
  period_key text not null,
  meta jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null
);
create table public.loyalty_ledger (
  id bigint generated always as identity not null,
  user_id uuid not null,
  delta integer not null,
  reason text not null,
  ref text,
  actor_id uuid,
  created_at timestamp with time zone default now() not null
);
create table public.loyalty_owned_items (
  user_id uuid not null,
  kind text not null,
  item_key text not null,
  source text not null,
  acquired_at timestamp with time zone default now() not null
);
create table public.loyalty_program (
  id boolean default true not null,
  founder_window_opens timestamp with time zone not null,
  founder_window_closes timestamp with time zone not null,
  founder_cap smallint default 100 not null
);
create table public.loyalty_seasonal_freezes (
  id smallint generated always as identity not null,
  label text not null,
  starts_on date not null,
  ends_on date not null
);
create table public.loyalty_shop_items (
  key text not null,
  kind text not null,
  item_key text,
  cost integer not null,
  active boolean default true not null,
  sort_order smallint default 0 not null
);
create table public.loyalty_tiers (
  key text not null,
  name text not null,
  description text default ''::text not null,
  min_points integer default 0 not null,
  color text,
  perks jsonb default '[]'::jsonb not null,
  status text default 'draft'::text not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  requires_pro boolean default false not null,
  requires_founder boolean default false not null,
  sparks_gift integer default 0 not null
);
create table public.member_numbers (
  user_id uuid not null,
  number integer default nextval('member_number_seq'::regclass) not null,
  created_at timestamp with time zone default now() not null
);
create table public.merchant_categories (
  merchant_key text not null,
  category expense_category not null,
  source text default 'ai'::text not null,
  sample_merchant text,
  hit_count integer default 0 not null,
  updated_at timestamp with time zone default now() not null
);
create table public.merchant_category_overrides (
  user_id uuid not null,
  merchant_key text not null,
  category expense_category not null,
  updated_at timestamp with time zone default now() not null
);
create table public.merchant_category_votes (
  merchant_key text not null,
  user_id uuid not null,
  category expense_category not null,
  voted_at timestamp with time zone default now() not null
);
create table public.net_worth_snapshots (
  user_id uuid not null,
  day date not null,
  net_worth numeric not null,
  currency text not null,
  created_at timestamp with time zone default now() not null,
  basis text default 'legacy'::text not null
);
create table public.notifications (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  title text not null,
  message text not null,
  type notification_type default 'info'::notification_type not null,
  is_read boolean default false not null,
  metadata jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  dedupe_key text
);
create table public.payment_methods (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  name text not null,
  type payment_method_type not null,
  currency currency_code not null,
  color text default '#A3A3A3'::text not null,
  is_default boolean default false not null,
  last4 text,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  parent_id uuid,
  opening_balance numeric(14,2),
  opening_at timestamp with time zone,
  closed_at timestamp with time zone,
  track_sms boolean default false not null,
  excluded boolean default false not null,
  label text,
  last4_aliases text[] default '{}'::text[] not null,
  edited_at timestamp with time zone default now() not null,
  provisional boolean default false not null,
  card_style text,
  card_theme text,
  pays_from_payment_method_id uuid,
  is_savings boolean default false not null,
  is_virtual boolean default false not null
);
create table public.paywall_views (
  id bigint generated always as identity not null,
  user_id uuid not null,
  country text,
  platform text,
  source text,
  viewed_at timestamp with time zone default now() not null
);
create table public.planner_answers (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  q text not null,
  body jsonb not null,
  answered_at timestamp with time zone not null,
  v smallint default 1 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  edited_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone
);
create table public.plans (
  key text not null,
  name text not null,
  description text default ''::text not null,
  status text default 'draft'::text not null,
  is_default boolean default false not null,
  price_monthly_cents integer,
  price_yearly_cents integer,
  currency text default 'USD'::text not null,
  trial_days integer default 0 not null,
  limits jsonb default '{}'::jsonb not null,
  features text[] default '{}'::text[] not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  store_products jsonb default '{}'::jsonb not null
);
create table public.platform_settings (
  key text not null,
  value jsonb not null,
  updated_by uuid,
  updated_at timestamp with time zone default now() not null
);
create table public.pro_promo_grants (
  id bigint generated always as identity not null,
  user_id uuid not null,
  days integer not null,
  source text not null,
  referral_id bigint,
  granted_by uuid,
  created_at timestamp with time zone default now() not null,
  started_at timestamp with time zone,
  revoked_at timestamp with time zone
);
create table public.profiles (
  id uuid not null,
  name text default ''::text not null,
  email text,
  phone text,
  city text,
  country text,
  base_currency currency_code default 'EGP'::currency_code not null,
  secondary_currency currency_code,
  avatar_emoji text,
  avatar_image_path text,
  display_name text,
  financial_goals_notes text default ''::text not null,
  active_budget_plan_id uuid,
  active_shared_budget_id uuid,
  default_shared_budget_plan_id uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  gender text,
  household text,
  lifestyle_tier text,
  food_frequency text,
  transport_mode text,
  monthly_rent numeric,
  rent_includes_utilities boolean default false not null,
  default_carry_pocket_id uuid,
  emergency_fund_config jsonb default '{}'::jsonb not null,
  zakat_config jsonb default '{}'::jsonb not null,
  financial_profile jsonb,
  welcome_email_sent_at timestamp with time zone,
  data_reset_at timestamp with time zone,
  savings_split jsonb default '[]'::jsonb not null
);
create table public.push_tokens (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  token text not null,
  platform text not null,
  app_version text,
  locale text,
  device_model text,
  updated_at timestamp with time zone default now() not null,
  device_id text
);
create table public.receipts (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  merchant text,
  amount numeric(18,4) not null,
  currency currency_code not null,
  receipt_date date not null,
  category expense_category default 'Other'::expense_category not null,
  payment_method_id uuid,
  confidence numeric(4,3),
  items jsonb default '[]'::jsonb not null,
  charges jsonb default '[]'::jsonb not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  edited_at timestamp with time zone default now() not null
);
create table public.recurring_debt_payments (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  debt_id uuid not null,
  payment_method_id uuid,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  frequency recurring_frequency default 'monthly'::recurring_frequency not null,
  day_of_month integer,
  next_due_date date,
  is_active boolean default true not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  due_day smallint,
  edited_at timestamp with time zone default now() not null
);
create table public.recurring_expenses (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  description text,
  category expense_category default 'Other'::expense_category not null,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  frequency recurring_frequency default 'monthly'::recurring_frequency not null,
  day_of_month integer,
  next_due_date date,
  is_active boolean default true not null,
  payment_method_id uuid,
  linked_subscription_id uuid,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  edited_at timestamp with time zone default now() not null
);
create table public.recurring_savings_deposits (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  account_id uuid not null,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  frequency recurring_frequency default 'monthly'::recurring_frequency not null,
  day_of_month integer,
  next_due_date date,
  is_active boolean default true not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  edited_at timestamp with time zone default now() not null
);
create table public.referral_codes (
  user_id uuid not null,
  code text not null,
  created_at timestamp with time zone default now() not null,
  invited_count integer default 0 not null,
  activated_count integer default 0 not null,
  rewards_count integer default 0 not null,
  owner_net text
);
create table public.referrals (
  id bigint generated always as identity not null,
  inviter_id uuid,
  invitee_id uuid,
  code text not null,
  device_id text,
  invitee_created_at timestamp with time zone not null,
  status text default 'pending'::text not null,
  reason text,
  active_days smallint default 0 not null,
  tx_count smallint default 0 not null,
  trial_bonus_applied boolean default false not null,
  reward_kind text,
  created_at timestamp with time zone default now() not null,
  activated_at timestamp with time zone,
  rewarded_at timestamp with time zone,
  ended_at timestamp with time zone,
  invitee_mailbox text,
  invitee_net text,
  review_signals text[]
);
create table public.savings_accounts (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  name text not null,
  category savings_category default 'savings'::savings_category not null,
  type savings_type default 'bank'::savings_type not null,
  icon text,
  currency currency_code default 'AED'::currency_code not null,
  opening_balance numeric(20,4) default 0 not null,
  current_balance numeric(20,4) default 0 not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  color text,
  is_emergency_cover boolean default false not null,
  linked_payment_method_id uuid,
  metadata jsonb default '{}'::jsonb not null,
  held_in_payment_method_id uuid,
  target_amount numeric,
  emoji text,
  edited_at timestamp with time zone default now() not null,
  goal_id uuid,
  is_monthly_savings boolean default false not null
);
create table public.savings_holdings (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  account_id uuid,
  asset_symbol text not null,
  asset_name text,
  asset_type savings_type default 'other'::savings_type not null,
  quantity numeric(30,8) default 0 not null,
  currency currency_code default 'AED'::currency_code not null,
  initial_amount numeric(20,4),
  current_value numeric(20,4),
  purchase_date date,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  unit_cost numeric,
  cost_basis_currency currency_code,
  karat integer,
  karat_adjustment numeric default 1.0 not null,
  karat_unconfirmed boolean default false not null,
  metadata jsonb default '{}'::jsonb not null,
  edited_at timestamp with time zone default now() not null
);
create table public.savings_month_summary (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  month_key text not null,
  target numeric default 0 not null,
  allocated numeric default 0 not null,
  carry numeric default 0 not null,
  carry_adjustment numeric default 0 not null,
  saved numeric default 0 not null,
  currency currency_code not null,
  pocket_id uuid,
  closed_at timestamp with time zone default now() not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  carry_settled_at timestamp with time zone,
  status text default 'legacy'::text not null,
  version integer default 1 not null,
  cycle_start date,
  cycle_end date,
  rates jsonb,
  rates_apply jsonb,
  figures jsonb,
  lines jsonb,
  applied_lines jsonb,
  capped jsonb,
  held_snapshot jsonb,
  auto_apply_at timestamp with time zone,
  applied_at timestamp with time zone,
  applied_by text,
  undone_at timestamp with time zone,
  achieved_by_proposal uuid[] default '{}'::uuid[] not null
);
create table public.savings_transactions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  account_id uuid not null,
  kind savings_transaction_kind not null,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  balance_after numeric(20,4),
  transaction_date date default CURRENT_DATE not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  is_cash_flow boolean default true not null,
  source text,
  is_auto_save boolean default false not null,
  transfer_group_id uuid,
  occurred_at timestamp with time zone,
  payment_method_id uuid,
  edited_at timestamp with time zone default now() not null,
  idempotency_key uuid,
  pair_id uuid,
  account_amount numeric
);
create table public.site_leads (
  id uuid default gen_random_uuid() not null,
  kind text not null,
  email text not null,
  name text,
  message text,
  locale text not null,
  created_at timestamp with time zone default now() not null
);
create table public.site_stats (
  day date not null,
  path text not null,
  locale text not null,
  event text not null,
  ref text default ''::text not null,
  n integer default 0 not null
);
create table public.sms_corpus (
  skeleton_key text not null,
  sender_key text,
  redacted_body text not null,
  kind text,
  parse_method text,
  currency text,
  matched_template_id uuid,
  seen_count integer default 1 not null,
  ok_count integer default 0 not null,
  first_seen timestamp with time zone default now() not null,
  last_seen timestamp with time zone default now() not null,
  masked_version smallint
);
create table public.sms_corrections (
  id uuid default gen_random_uuid() not null,
  body_shape_key text not null,
  redacted_body text not null,
  corrected_fields jsonb not null,
  source_template_id uuid,
  source_signal_id uuid,
  confidence numeric,
  revoked_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);
create table public.sms_ingest_tokens (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  created_at timestamp with time zone default now() not null,
  is_active boolean default true not null,
  device_id text,
  token_hash text not null
);
create table public.sms_keyword_pool (
  keyword text not null,
  lang text,
  hit_count integer default 1 not null,
  first_seen timestamp with time zone default now() not null,
  last_seen timestamp with time zone default now() not null
);
create table public.sms_own_transfer_answers (
  user_id uuid not null,
  account_a text not null,
  account_b text not null,
  is_own boolean not null,
  answered_at timestamp with time zone default now() not null
);
create table public.sms_parse_log (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  source text not null,
  sender text,
  raw_body text,
  parsed_ok boolean default false not null,
  confidence numeric,
  amount numeric,
  currency text,
  merchant text,
  bank_name text,
  category text,
  sms_hash text,
  expense_id uuid,
  awaiting_confirmation boolean default false not null,
  received_at timestamp with time zone default now() not null,
  created_at timestamp with time zone default now() not null,
  is_duplicate boolean default false not null,
  income_id uuid,
  failure_code text,
  parse_method text,
  account_last4 text,
  kind text,
  clean_title text,
  raw_sms_summary text,
  merchant_normalized text,
  parsed_at timestamp with time zone,
  payment_instrument text,
  pattern_id text,
  status text default 'processing'::text not null,
  pushed_at timestamp with time zone,
  push_result jsonb,
  confirmed_at timestamp with time zone,
  acked_at timestamp with time zone,
  paired_log_id uuid,
  debt_payment_id uuid,
  savings_transaction_id uuid,
  counterparty_last4 text,
  learn_status text,
  learn_template_id uuid,
  matched_template_id uuid,
  harvested_at timestamp with time zone,
  payment_method_id uuid,
  balance_after numeric(14,2),
  device_id text,
  masked_version smallint,
  learned_at timestamp with time zone,
  raw_expires_at timestamp with time zone,
  masked_body text,
  skeleton_key text,
  leg_direction text,
  counterparty_is_self boolean,
  shape_key text,
  template_revoked_at timestamp with time zone,
  bank_source text,
  format_key text,
  bank_suggestion text,
  own_transfer_signals text[],
  own_transfer_verdict text,
  own_transfer_candidate uuid,
  counterparty_hash text,
  reference_hash text,
  body_hash text,
  captured_at timestamp with time zone,
  discard_requested_at timestamp with time zone,
  wording_guard_hit boolean,
  booked_day date,
  sms_flags text[],
  kind_source text,
  user_confirmed_at timestamp with time zone
);
create table public.sms_pattern_reviews (
  id uuid default gen_random_uuid() not null,
  period_start date,
  period_end date,
  status text,
  notes text,
  report jsonb,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now()
);
create table public.sms_promotion_config (
  id integer default 1 not null,
  min_match_count integer default 50 not null,
  min_unique_users integer default 3 not null,
  min_age_days integer default 7 not null,
  max_failure_rate numeric(4,3) default 0.05 not null,
  min_avg_confidence numeric(4,3) default 0.90 not null,
  updated_at timestamp with time zone default now() not null,
  min_matches_before_retire integer default 5 not null,
  quarantine_exonerate_after integer default 3 not null,
  signals_before_adjudication integer default 2 not null,
  max_user_signals_per_day integer default 10 not null
);
create table public.sms_repair_audit (
  id bigint default nextval('sms_repair_audit_id_seq'::regclass) not null,
  batch text not null,
  repair_type text not null,
  user_id uuid not null,
  sms_log_id uuid,
  table_name text not null,
  row_id uuid not null,
  action text not null,
  old_values jsonb,
  new_values jsonb,
  applied_at timestamp with time zone default now() not null,
  reverted_at timestamp with time zone,
  revert_note text
);
create table public.sms_retention_audit (
  id bigint generated always as identity not null,
  run_at timestamp with time zone default now() not null,
  outcome text not null,
  rejected_purged integer default 0 not null,
  rejected_cap_fired integer default 0 not null,
  parsed_masked integer default 0 not null,
  parsed_held boolean default false not null,
  never_learned_purged integer default 0 not null,
  failed_blanked integer default 0 not null,
  failed_deleted integer default 0 not null,
  corpus_dropped integer default 0 not null,
  explicit_expired integer default 0 not null
);
create table public.sms_sender_currency (
  user_id uuid not null,
  sender text not null,
  currency currency_code not null,
  confirmed boolean default false not null,
  hit_count integer default 1 not null,
  updated_at timestamp with time zone default now() not null
);
create table public.sms_sender_pool (
  sender text not null,
  hit_count integer default 1 not null,
  txn_count integer default 0 not null,
  last_seen timestamp with time zone default now() not null
);
create table public.sms_stats_outbox (
  id bigint generated always as identity not null,
  created_at timestamp with time zone default now() not null,
  sender text,
  is_txn boolean default true not null,
  kw text[] default '{}'::text[] not null,
  kw_lang text[] default '{}'::text[] not null,
  template_id uuid,
  user_id uuid,
  bump_match boolean default true not null,
  ccy_sender text,
  ccy_currency currency_code,
  ccy_confirmed boolean,
  skeleton_key text,
  sender_key text,
  redacted_body text,
  kind text,
  parse_method text,
  currency text,
  parsed_ok boolean
);
create table public.sms_template_hard_signals (
  template_id uuid not null,
  user_id uuid not null,
  reason text,
  created_at timestamp with time zone default now() not null
);
create table public.sms_template_signals (
  id uuid default gen_random_uuid() not null,
  template_id uuid,
  user_id uuid not null,
  sms_log_id uuid,
  signal_kind text not null,
  field text,
  old_value text,
  new_value text,
  verdict text,
  adjudicated_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);
create table public.sms_template_users (
  template_id uuid not null,
  user_id uuid not null,
  created_at timestamp with time zone default now() not null
);
create table public.sms_tracking_templates_ai (
  id uuid default gen_random_uuid() not null,
  sender text not null,
  regex_pattern text not null,
  template_sample text not null,
  mapping_rules jsonb not null,
  ai_enabled boolean default true not null,
  match_count integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  user_id uuid,
  tier text default 'template'::text not null,
  kind text,
  unique_user_count integer default 0 not null,
  avg_ai_confidence numeric(4,3),
  last_matched_at timestamp with time zone,
  promoted_at timestamp with time zone,
  auto_promoted boolean default false not null,
  status text default 'active'::text not null,
  failure_count integer default 0 not null,
  hard_fail boolean default false not null,
  prev_tier text,
  merged_into uuid,
  quarantined_at timestamp with time zone,
  retired_at timestamp with time zone,
  exported_at timestamp with time zone,
  shadow_agreements integer default 0 not null
);
create table public.spark_allowances (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  kind text not null,
  granted integer not null,
  used integer default 0 not null,
  period_start timestamp with time zone not null,
  period_end timestamp with time zone not null,
  ref text,
  original_period_end timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  reason text
);
create table public.spark_prices (
  feature text not null,
  sparks integer not null,
  updated_at timestamp with time zone default now() not null
);
create table public.spark_products (
  product_id text not null,
  sparks integer not null,
  countries text[],
  active boolean default true not null
);
create table public.spark_purchases (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  store text not null,
  store_txn text not null,
  product_id text not null,
  sparks integer not null,
  remaining integer not null,
  price_micros bigint,
  currency text,
  purchased_at timestamp with time zone default now() not null,
  refunded_at timestamp with time zone,
  bonus_sparks integer default 0 not null
);
create table public.spark_spend (
  id bigint generated always as identity not null,
  user_id uuid not null,
  reservation_id uuid,
  feature text not null,
  sparks integer not null,
  allowance_id uuid,
  purchase_id uuid,
  created_at timestamp with time zone default now() not null
);
create table public.subscriptions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  name text not null,
  brand_key text,
  plan_name text,
  amount numeric(20,4) not null,
  currency currency_code default 'AED'::currency_code not null,
  billing_cycle subscription_billing_cycle default 'monthly'::subscription_billing_cycle not null,
  billing_day integer default 1 not null,
  start_date date default CURRENT_DATE not null,
  next_billing_date date,
  payment_method_id uuid,
  expense_category expense_category default 'Enjoyment'::expense_category not null,
  linked_recurring_expense_id uuid,
  status subscription_status default 'active'::subscription_status not null,
  notes text,
  cancelled_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  deleted_at timestamp with time zone,
  plan_id text,
  catalog_region text,
  pending_plan_id text,
  pending_amount numeric,
  tracking text default 'sms'::text not null,
  reminder boolean default true not null,
  trial_end date,
  ends_on date,
  paused_at timestamp with time zone,
  price_history jsonb default '[]'::jsonb not null,
  pending_plan_from date,
  shared_with text[],
  my_share numeric,
  edited_at timestamp with time zone default now() not null
);
create table public.support_ticket_assignees (
  ticket_id uuid not null,
  staff_id uuid not null,
  added_by uuid,
  added_at timestamp with time zone default now() not null
);
create table public.support_ticket_events (
  id bigint generated always as identity not null,
  ticket_id uuid not null,
  kind text not null,
  from_value text,
  to_value text,
  actor_type text not null,
  actor_staff_id uuid,
  created_at timestamp with time zone default now() not null
);
create table public.support_ticket_messages (
  id uuid default gen_random_uuid() not null,
  ticket_id uuid not null,
  author_type text not null,
  author_staff_id uuid,
  author_label text,
  body text not null,
  internal boolean default false not null,
  created_at timestamp with time zone default now() not null,
  attachments jsonb default '[]'::jsonb not null
);
create table public.support_tickets (
  id uuid default gen_random_uuid() not null,
  number bigint generated always as identity not null,
  user_id uuid,
  requester_email text,
  subject text not null,
  category text default 'general'::text not null,
  priority text default 'normal'::text not null,
  status text default 'open'::text not null,
  assignee_id uuid,
  source text default 'admin'::text not null,
  tags text[] default '{}'::text[] not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  first_response_at timestamp with time zone,
  resolved_at timestamp with time zone,
  kind text default 'support'::text not null,
  area text,
  severity text default 'normal'::text not null,
  triage_state text default 'triaged'::text not null,
  triage_confidence real,
  duplicate_of uuid,
  app_version text,
  platform text,
  context jsonb default '{}'::jsonb not null,
  votes integer default 0 not null,
  sla_first_response_due timestamp with time zone,
  sla_resolution_due timestamp with time zone,
  linear_issue_id text,
  linear_issue_url text,
  board_state text default 'hidden'::text not null,
  board_title text,
  board_summary text,
  last_message_at timestamp with time zone,
  last_message_from text,
  last_message_preview text,
  user_last_read_at timestamp with time zone,
  staff_last_read_at timestamp with time zone,
  csat_rating smallint,
  csat_comment text,
  csat_at timestamp with time zone,
  reopen_count smallint default 0 not null,
  closed_by text,
  sla_started_at timestamp with time zone,
  sla_paused_at timestamp with time zone,
  sla_paused_seconds integer default 0 not null,
  priority_suggested text,
  priority_reasons text[] default '{}'::text[] not null,
  linear_marker_nonce text
);
create table public.support_upload_reservations (
  path text not null,
  user_id uuid not null,
  bytes bigint not null,
  expires_at timestamp with time zone not null
);
create table public.trial_claims (
  email_key text not null,
  user_id uuid,
  claimed_at timestamp with time zone default now() not null
);
create table public.trusted_devices (
  user_id uuid not null,
  device_id uuid not null,
  user_agent text,
  created_at timestamp with time zone default now() not null,
  last_used_at timestamp with time zone default now() not null,
  secret_hash text
);
create table public.user_devices (
  user_id uuid not null,
  device_id text not null,
  platform text not null,
  model text,
  name text,
  app_version text,
  collects_sms boolean default false not null,
  notify_on_sms boolean,
  last_seen_at timestamp with time zone default now() not null,
  created_at timestamp with time zone default now() not null,
  revoked_at timestamp with time zone,
  is_main boolean default false not null,
  notify boolean,
  push_permission text,
  last_sms_at timestamp with time zone,
  session_id uuid,
  sms_queue_pending integer default 0 not null,
  sms_queue_oldest_at timestamp with time zone,
  sms_last_result text,
  sms_queue_reported_at timestamp with time zone,
  sms_evicted_count integer default 0 not null,
  first_sms_at timestamp with time zone,
  install_key text,
  sms_queue_own_count integer,
  sms_queue_other_count integer,
  sms_queue_unowned_count integer,
  sms_bg_result text,
  sms_bg_at timestamp with time zone
);
create table public.user_entitlements (
  user_id uuid not null,
  plan_key text not null,
  status text default 'active'::text not null,
  source text default 'admin'::text not null,
  trial_ends_at timestamp with time zone,
  current_period_end timestamp with time zone,
  canceled_at timestamp with time zone,
  limit_overrides jsonb default '{}'::jsonb not null,
  feature_overrides jsonb default '{}'::jsonb not null,
  note text,
  granted_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  product_id text,
  store text,
  store_original_txn text,
  will_renew boolean,
  last_event_at timestamp with time zone,
  grace_ends_at timestamp with time zone,
  store_country text,
  stay_offer_redeemed_at timestamp with time zone,
  stay_offer_claimed_at timestamp with time zone
);
create table public.user_milestones (
  user_id uuid not null,
  milestone text not null,
  first_at timestamp with time zone not null
);
create table public.user_settings (
  user_id uuid not null,
  theme theme_mode default 'light'::theme_mode not null,
  language locale_code default 'en'::locale_code not null,
  enable_ai boolean default true not null,
  ai_provider text default 'gemini'::text not null,
  month_start_day integer default 1 not null,
  budget_entry_mode budget_entry_mode default 'amount'::budget_entry_mode not null,
  show_secondary_currency boolean default false not null,
  show_cents_in_dashboard boolean default true not null,
  show_all_currencies_in_forms boolean default true not null,
  no_income_declared boolean default false not null,
  updated_at timestamp with time zone default now() not null,
  two_factor_email_enabled boolean default false not null,
  dashboard_layout dashboard_layout default 'standard'::dashboard_layout not null,
  tutorials_completed text[] default '{}'::text[] not null,
  tutorial_current_step text,
  sms_tracking_enabled boolean default false not null,
  wealth_gold_strip text default 'collapsed'::text not null,
  sub_due_reminders boolean default true not null,
  sub_price_alerts boolean default true not null,
  goal_progress_alerts boolean default true not null,
  goal_alerts boolean default true not null,
  privacy jsonb default '{}'::jsonb not null,
  prompt_state jsonb default '{}'::jsonb not null,
  timezone text,
  week_start_day smallint,
  sms_first_enabled_at timestamp with time zone
);
create table public.waitlist_signups (
  id uuid default gen_random_uuid() not null,
  email text not null,
  name text,
  country text,
  platform text,
  tracking_now text,
  want_most text,
  heard_from text,
  share_code text not null,
  referred_by text,
  app_invite_code text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  locale text not null,
  created_at timestamp with time zone default now() not null,
  referral_status text,
  referral_checked_at timestamp with time zone
);
alter table public.account_adjustments add constraint account_adjustments_delta_sane CHECK (((delta IS NULL) OR ((delta > '-10000000000000000'::numeric) AND (delta < '10000000000000000'::numeric))));
alter table public.account_adjustments add constraint account_adjustments_pkey PRIMARY KEY (id);
alter table public.account_adjustments add constraint account_adjustments_reason_check CHECK ((reason = ANY (ARRAY['manual_update'::text, 'gap'::text, 'opening_correction'::text])));
alter table public.account_balance_reports add constraint account_balance_reports_pkey PRIMARY KEY (id);
alter table public.admin_access_grants add constraint admin_access_grants_mode_check CHECK ((mode = ANY (ARRAY['one_time'::text, 'permanent'::text])));
alter table public.admin_access_grants add constraint admin_access_grants_permanent_open CHECK (((mode <> 'permanent'::text) OR (expires_at IS NULL)));
alter table public.admin_access_grants add constraint admin_access_grants_pkey PRIMARY KEY (id);
alter table public.admin_access_grants add constraint admin_access_grants_reason_check CHECK (((char_length(reason) >= 8) AND (char_length(reason) <= 500)));
alter table public.admin_access_grants add constraint admin_access_grants_scope_check CHECK ((scope = 'financial'::text));
alter table public.admin_audit_log add constraint admin_audit_log_pkey PRIMARY KEY (id);
alter table public.admin_biometric_devices add constraint admin_biometric_devices_pkey PRIMARY KEY (device_id);
alter table public.admin_credentials add constraint admin_credentials_pkey PRIMARY KEY (user_id);
alter table public.admin_financial_exclusions add constraint admin_financial_exclusions_pkey PRIMARY KEY (user_id);
alter table public.admin_metrics_cache add constraint admin_metrics_cache_pkey PRIMARY KEY (key);
alter table public.admin_notification_deliveries add constraint admin_notification_deliveries_channel_check CHECK ((channel = ANY (ARRAY['push'::text, 'email'::text])));
alter table public.admin_notification_deliveries add constraint admin_notification_deliveries_detail_check CHECK ((char_length(detail) <= 120));
alter table public.admin_notification_deliveries add constraint admin_notification_deliveries_pkey PRIMARY KEY (id);
alter table public.admin_notification_deliveries add constraint admin_notification_deliveries_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'sent'::text, 'failed'::text, 'skipped'::text, 'digested'::text])));
alter table public.admin_notification_deliveries add constraint admin_notification_deliveries_todo_id_staff_id_channel_step_key UNIQUE (todo_id, staff_id, channel, step);
alter table public.admin_notify_routes add constraint admin_notify_routes_event_key_check CHECK ((char_length(event_key) <= 64));
alter table public.admin_notify_routes add constraint admin_notify_routes_pkey PRIMARY KEY (event_key, role_key);
alter table public.admin_roles add constraint admin_roles_color_check CHECK (((color IS NULL) OR (color ~ '^cat-[1-6]$'::text)));
alter table public.admin_roles add constraint admin_roles_key_check CHECK ((key ~ '^[a-z][a-z0-9_]{1,31}$'::text));
alter table public.admin_roles add constraint admin_roles_pkey PRIMARY KEY (key);
alter table public.admin_roles add constraint admin_roles_rank_check CHECK ((rank >= 0));
alter table public.admin_sessions add constraint admin_sessions_method_check CHECK ((method = ANY (ARRAY['password_totp'::text, 'biometric'::text, 'recovery'::text, 'password_email'::text])));
alter table public.admin_sessions add constraint admin_sessions_pkey PRIMARY KEY (id);
alter table public.admin_sessions add constraint admin_sessions_token_hash_key UNIQUE (token_hash);
alter table public.admin_staff add constraint admin_staff_pkey PRIMARY KEY (id);
alter table public.admin_staff add constraint admin_staff_status_check CHECK ((status = ANY (ARRAY['active'::text, 'suspended'::text])));
alter table public.admin_staff add constraint admin_staff_user_id_key UNIQUE (user_id);
alter table public.admin_todos add constraint admin_todos_body_check CHECK ((char_length(body) <= 500));
alter table public.admin_todos add constraint admin_todos_close_reason_check CHECK ((char_length(close_reason) <= 500));
alter table public.admin_todos add constraint admin_todos_dedupe_key_check CHECK ((char_length(dedupe_key) <= 200));
alter table public.admin_todos add constraint admin_todos_event_key_check CHECK ((char_length(event_key) <= 64));
alter table public.admin_todos add constraint admin_todos_number_key UNIQUE (number);
alter table public.admin_todos add constraint admin_todos_pkey PRIMARY KEY (id);
alter table public.admin_todos add constraint admin_todos_severity_check CHECK ((severity = ANY (ARRAY['urgent'::text, 'high'::text, 'normal'::text, 'low'::text])));
alter table public.admin_todos add constraint admin_todos_snooze_reason_check CHECK ((char_length(snooze_reason) <= 300));
alter table public.admin_todos add constraint admin_todos_source_gen_check CHECK ((char_length(source_gen) <= 40));
alter table public.admin_todos add constraint admin_todos_source_id_check CHECK ((char_length(source_id) <= 100));
alter table public.admin_todos add constraint admin_todos_source_type_check CHECK ((char_length(source_type) <= 40));
alter table public.admin_todos add constraint admin_todos_status_check CHECK ((status = ANY (ARRAY['open'::text, 'snoozed'::text, 'done'::text, 'auto_closed'::text, 'dismissed'::text])));
alter table public.admin_todos add constraint admin_todos_title_check CHECK ((char_length(title) <= 160));
alter table public.admin_trusted_devices add constraint admin_trusted_devices_label_check CHECK (((label IS NULL) OR (char_length(label) <= 300)));
alter table public.admin_trusted_devices add constraint admin_trusted_devices_pkey PRIMARY KEY (id);
alter table public.admin_trusted_devices add constraint admin_trusted_devices_token_hash_check CHECK ((char_length(token_hash) = 64));
alter table public.admin_trusted_devices add constraint admin_trusted_devices_token_hash_key UNIQUE (token_hash);
alter table public.admin_user_notes add constraint admin_user_notes_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 5000)));
alter table public.admin_user_notes add constraint admin_user_notes_pkey PRIMARY KEY (id);
alter table public.advisor_free_uses add constraint advisor_free_uses_pkey PRIMARY KEY (id);
alter table public.ai_chats add constraint ai_chats_pkey PRIMARY KEY (chat_id);
alter table public.ai_credit_resets add constraint ai_credit_resets_pkey PRIMARY KEY (id);
alter table public.ai_credit_resets add constraint ai_credit_resets_scope_check CHECK ((scope = ANY (ARRAY['session'::text, 'week'::text])));
alter table public.ai_credit_sessions add constraint ai_credit_sessions_pkey PRIMARY KEY (user_id);
alter table public.ai_model_alerts add constraint ai_model_alerts_model_alert_date_key UNIQUE (model, alert_date);
alter table public.ai_model_alerts add constraint ai_model_alerts_pkey PRIMARY KEY (id);
alter table public.ai_model_alerts add constraint ai_model_alerts_rule_check CHECK ((rule = ANY (ARRAY['share'::text, 'all_failed'::text])));
alter table public.ai_price_book add constraint ai_price_book_pkey PRIMARY KEY (id);
alter table public.ai_reservations add constraint ai_reservations_pkey PRIMARY KEY (id);
alter table public.ai_turns add constraint ai_turns_pkey PRIMARY KEY (user_id, turn_id);
alter table public.ai_turns add constraint ai_turns_state_check CHECK ((state = ANY (ARRAY['open'::text, 'charged'::text, 'free'::text])));
alter table public.ai_usage_daily add constraint ai_usage_daily_pkey PRIMARY KEY (day, user_id, feature, model);
alter table public.ai_usage_events add constraint ai_usage_events_pkey PRIMARY KEY (id);
alter table public.api_rate_limits add constraint api_rate_limits_pkey PRIMARY KEY (key, window_start);
alter table public.app_analytics_daily add constraint app_analytics_daily_pkey PRIMARY KEY (day, user_id);
alter table public.app_analytics_events add constraint app_analytics_events_pkey PRIMARY KEY (id);
alter table public.asset_prices add constraint asset_prices_pkey PRIMARY KEY (id);
alter table public.asset_prices add constraint asset_prices_price_positive CHECK (((price > (0)::numeric) AND (price <> 'NaN'::numeric)));
alter table public.asset_prices add constraint asset_prices_symbol_currency_key UNIQUE (symbol, currency);
alter table public.balance_views add constraint balance_views_pkey PRIMARY KEY (id);
alter table public.beta_testers add constraint beta_testers_pkey PRIMARY KEY (user_id);
alter table public.billing_events add constraint billing_events_outcome_check CHECK ((outcome = ANY (ARRAY['received'::text, 'applied'::text, 'stale'::text, 'ignored'::text])));
alter table public.billing_events add constraint billing_events_pkey PRIMARY KEY (id);
alter table public.billing_events add constraint billing_events_provider_event_id_key UNIQUE (provider, event_id);
alter table public.biometric_devices add constraint biometric_devices_pkey PRIMARY KEY (device_id);
alter table public.buddgy_memories add constraint buddgy_memories_kind_check CHECK ((kind = ANY (ARRAY['fact'::text, 'preference'::text, 'constraint'::text])));
alter table public.buddgy_memories add constraint buddgy_memories_pkey PRIMARY KEY (id);
alter table public.buddgy_memories add constraint buddgy_memories_source_check CHECK ((source = ANY (ARRAY['budget'::text, 'chat'::text, 'settings'::text])));
alter table public.buddgy_memories add constraint buddgy_memories_status_check CHECK ((status = ANY (ARRAY['proposed'::text, 'active'::text])));
alter table public.buddgy_memories add constraint buddgy_memories_text_check CHECK (((char_length(text) >= 1) AND (char_length(text) <= 280)));
alter table public.budget_categories add constraint budget_categories_amount_sane CHECK (((amount IS NULL) OR ((amount > '-10000000000000000'::numeric) AND (amount < '10000000000000000'::numeric))));
alter table public.budget_categories add constraint budget_categories_block_check CHECK ((block = ANY (ARRAY['bills'::text, 'subscriptions'::text, 'debts'::text, 'everyday'::text, 'safety'::text, 'goals'::text, 'grow'::text])));
alter table public.budget_categories add constraint budget_categories_confidence_check CHECK (((confidence IS NULL) OR (confidence = ANY (ARRAY['high'::text, 'estimated'::text]))));
alter table public.budget_categories add constraint budget_categories_due_day_check CHECK (((due_day IS NULL) OR ((due_day >= 1) AND (due_day <= 31))));
alter table public.budget_categories add constraint budget_categories_link_type_check CHECK ((link_type = ANY (ARRAY['none'::text, 'subscriptions'::text, 'debts'::text, 'goal'::text, 'emergency'::text])));
alter table public.budget_categories add constraint budget_categories_pkey PRIMARY KEY (id);
alter table public.budget_feedback add constraint budget_feedback_outcome_check CHECK (((outcome IS NULL) OR (outcome = ANY (ARRAY['applied'::text, 'undone'::text, 'dismissed'::text]))));
alter table public.budget_feedback add constraint budget_feedback_pkey PRIMARY KEY (id);
alter table public.budget_plan_activations add constraint budget_plan_activations_pkey PRIMARY KEY (id);
alter table public.budget_plans add constraint budget_plans_income_override_check CHECK (((income_override IS NULL) OR (income_override >= (0)::numeric)));
alter table public.budget_plans add constraint budget_plans_income_override_sane CHECK (((income_override IS NULL) OR ((income_override > '-10000000000000000'::numeric) AND (income_override < '10000000000000000'::numeric))));
alter table public.budget_plans add constraint budget_plans_intent_check CHECK ((intent = ANY (ARRAY['balanced'::text, 'saver'::text, 'debt_crusher'::text, 'custom'::text])));
alter table public.budget_plans add constraint budget_plans_origin_check CHECK ((origin = ANY (ARRAY['ai'::text, 'manual'::text, 'template'::text, 'clone'::text])));
alter table public.budget_plans add constraint budget_plans_pkey PRIMARY KEY (id);
alter table public.budget_plans add constraint budget_plans_planner_check CHECK (((planner IS NULL) OR (pg_column_size(planner) <= 32768)));
alter table public.budget_plans add constraint budget_plans_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'ready'::text, 'archived'::text])));
alter table public.budget_subcategories add constraint budget_subcategories_amount_sane CHECK (((amount IS NULL) OR ((amount > '-10000000000000000'::numeric) AND (amount < '10000000000000000'::numeric))));
alter table public.budget_subcategories add constraint budget_subcategories_pkey PRIMARY KEY (id);
alter table public.card_credit_rules add constraint card_credit_rules_label_check CHECK ((label = ANY (ARRAY['card_payment'::text, 'refund'::text, 'cashback'::text, 'card_credit'::text, 'income'::text, 'person_repayment'::text])));
alter table public.card_credit_rules add constraint card_credit_rules_pkey PRIMARY KEY (user_id, card_payment_method_id, key);
alter table public.client_crash_events add constraint client_crash_events_pkey PRIMARY KEY (crash_id, event_id);
alter table public.client_crashes add constraint client_crashes_fingerprint_release_key UNIQUE (fingerprint, release);
alter table public.client_crashes add constraint client_crashes_level_check CHECK ((level = ANY (ARRAY['fatal'::text, 'error'::text, 'warning'::text, 'info'::text])));
alter table public.client_crashes add constraint client_crashes_pkey PRIMARY KEY (id);
alter table public.client_crashes add constraint client_crashes_status_check CHECK ((status = ANY (ARRAY['new'::text, 'acknowledged'::text, 'resolved'::text])));
alter table public.coming_soon_interest add constraint coming_soon_interest_feature_check CHECK ((feature = ANY (ARRAY['partner_sharing'::text, 'advanced_insights'::text])));
alter table public.coming_soon_interest add constraint coming_soon_interest_pkey PRIMARY KEY (user_id, feature);
alter table public.debt_payments add constraint debt_payments_amount_pos CHECK (((amount > (0)::numeric) AND (amount < '10000000000000000'::numeric)));
alter table public.debt_payments add constraint debt_payments_credit_label_check CHECK ((credit_label = ANY (ARRAY['card_credit'::text, 'cashback'::text, 'income'::text, 'person_repayment'::text])));
alter table public.debt_payments add constraint debt_payments_date_sane CHECK (((payment_date IS NULL) OR ((payment_date >= '2000-01-01'::date) AND (payment_date < '2100-01-01'::date))));
alter table public.debt_payments add constraint debt_payments_money_sane CHECK ((((amount_in_base IS NULL) OR ((amount_in_base > '-10000000000000000'::numeric) AND (amount_in_base < '10000000000000000'::numeric))) AND ((amount_in_debt_unit IS NULL) OR ((amount_in_debt_unit > '-10000000000000000'::numeric) AND (amount_in_debt_unit < '10000000000000000'::numeric))) AND ((original_amount IS NULL) OR ((original_amount > '-10000000000000000'::numeric) AND (original_amount < '10000000000000000'::numeric))) AND ((rate_at_entry IS NULL) OR ((rate_at_entry > (0)::numeric) AND (rate_at_entry < '1000000000'::numeric)))));
alter table public.debt_payments add constraint debt_payments_pkey PRIMARY KEY (id);
alter table public.debts add constraint debts_apr_check CHECK (((apr IS NULL) OR ((apr >= (0)::numeric) AND (apr <= (200)::numeric))));
alter table public.debts add constraint debts_card_payment_check CHECK (((card_payment IS NULL) OR ((card_payment >= (0)::numeric) AND (card_payment < '10000000000000000'::numeric))));
alter table public.debts add constraint debts_installment_item_icon_key CHECK (((installment_item_icon IS NULL) OR ((installment_item_icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (length(installment_item_icon) <= 40))));
alter table public.debts add constraint debts_installment_item_type_check CHECK (((installment_item_type IS NULL) OR (installment_item_type = ANY (ARRAY['phone'::text, 'laptop'::text, 'appliance'::text, 'furniture'::text, 'car'::text, 'other'::text]))));
alter table public.debts add constraint debts_minimum_payment_percent_range CHECK (((minimum_payment_percent IS NULL) OR ((minimum_payment_percent >= (0)::numeric) AND (minimum_payment_percent <= (100)::numeric))));
alter table public.debts add constraint debts_money_sane CHECK ((((amount IS NULL) OR ((amount >= (0)::numeric) AND (amount < '10000000000000000'::numeric))) AND ((credit_limit IS NULL) OR ((credit_limit >= (0)::numeric) AND (credit_limit < '10000000000000000'::numeric))) AND ((installment_amount IS NULL) OR ((installment_amount >= (0)::numeric) AND (installment_amount < '10000000000000000'::numeric))) AND ((remaining_amount IS NULL) OR ((remaining_amount > '-10000000000000000'::numeric) AND (remaining_amount < '10000000000000000'::numeric))) AND ((starting_balance IS NULL) OR ((starting_balance > '-10000000000000000'::numeric) AND (starting_balance < '10000000000000000'::numeric))) AND ((interest_rate IS NULL) OR ((interest_rate >= (0)::numeric) AND (interest_rate < '10000'::numeric)))));
alter table public.debts add constraint debts_payment_due_day_range CHECK (((payment_due_day IS NULL) OR ((payment_due_day >= 1) AND (payment_due_day <= 31))));
alter table public.debts add constraint debts_pays_in_full_check CHECK ((pays_in_full = ANY (ARRAY['yes'::text, 'no'::text, 'not_sure'::text])));
alter table public.debts add constraint debts_pkey PRIMARY KEY (id);
alter table public.debts add constraint debts_principal_amount_check CHECK (((principal_amount IS NULL) OR (principal_amount > (0)::numeric)));
alter table public.debts add constraint debts_rate_type_check CHECK ((rate_type = ANY (ARRAY['reducing'::text, 'flat'::text])));
alter table public.debts add constraint debts_standing_check CHECK ((standing = ANY (ARRAY['legal'::text, 'priority'::text, 'standard'::text, 'relational'::text])));
alter table public.debts add constraint debts_statement_day_check CHECK (((statement_day >= 1) AND (statement_day <= 31)));
alter table public.email_log add constraint email_log_pkey PRIMARY KEY (id);
alter table public.email_log add constraint email_log_source_check CHECK ((source = ANY (ARRAY['auth_hook'::text, 'admin'::text, 'system'::text])));
alter table public.email_log add constraint email_log_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'sent'::text, 'delivered'::text, 'bounced'::text, 'complained'::text, 'failed'::text])));
alter table public.email_scenarios add constraint email_scenarios_key_check CHECK ((key ~ '^[a-z][a-z0-9_]{1,47}$'::text));
alter table public.email_scenarios add constraint email_scenarios_pkey PRIMARY KEY (key);
alter table public.email_suppressions add constraint email_suppressions_email_check CHECK ((email = lower(email)));
alter table public.email_suppressions add constraint email_suppressions_pkey PRIMARY KEY (email);
alter table public.email_suppressions add constraint email_suppressions_reason_check CHECK ((reason = ANY (ARRAY['bounced'::text, 'complained'::text])));
alter table public.email_template_versions add constraint email_template_versions_key_locale_version_key UNIQUE (key, locale, version);
alter table public.email_template_versions add constraint email_template_versions_locale_check CHECK ((locale = ANY (ARRAY['en'::text, 'ar'::text])));
alter table public.email_template_versions add constraint email_template_versions_pkey PRIMARY KEY (id);
alter table public.email_templates add constraint email_templates_key_locale_version_key UNIQUE (key, locale, version);
alter table public.email_templates add constraint email_templates_locale_check CHECK ((locale = ANY (ARRAY['en'::text, 'ar'::text])));
alter table public.email_templates add constraint email_templates_mode_check CHECK ((mode = ANY (ARRAY['visual'::text, 'html'::text])));
alter table public.email_templates add constraint email_templates_pkey PRIMARY KEY (id);
alter table public.email_templates add constraint email_templates_size CHECK ((octet_length(html) <= 102400));
alter table public.email_templates add constraint email_templates_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])));
alter table public.email_templates add constraint email_templates_version_check CHECK ((version > 0));
alter table public.expenses add constraint expenses_amount_pos CHECK (((amount > (0)::numeric) AND (amount < '10000000000000000'::numeric)));
alter table public.expenses add constraint expenses_category_source_check CHECK (((category_source IS NULL) OR (category_source = ANY (ARRAY['ai_suggested'::text, 'user_confirmed'::text, 'user_changed'::text]))));
alter table public.expenses add constraint expenses_date_sane CHECK (((expense_date >= '2000-01-01'::date) AND (expense_date < '2100-01-01'::date)));
alter table public.expenses add constraint expenses_pkey PRIMARY KEY (id);
alter table public.expenses add constraint expenses_refund_kind_check CHECK (((refund_kind IS NULL) OR (refund_kind = ANY (ARRAY['refunded'::text, 'declined'::text]))));
alter table public.expenses add constraint expenses_refunded_amount_sane CHECK (((refunded_amount IS NULL) OR ((refunded_amount >= (0)::numeric) AND (refunded_amount < '10000000000000000'::numeric))));
alter table public.expenses add constraint expenses_spend_exclusion_check CHECK ((spend_exclusion = ANY (ARRAY['method'::text, 'manual'::text, 'for_someone'::text])));
alter table public.feature_flags add constraint feature_flags_key_check CHECK ((key ~ '^[a-z][a-z0-9_.-]{1,63}$'::text));
alter table public.feature_flags add constraint feature_flags_pkey PRIMARY KEY (key);
alter table public.feature_flags add constraint feature_flags_rollout_pct_check CHECK (((rollout_pct >= 0) AND (rollout_pct <= 100)));
alter table public.feedback_votes add constraint feedback_votes_pkey PRIMARY KEY (ticket_id, user_id);
alter table public.feedback_votes add constraint feedback_votes_value_check CHECK ((value = ANY (ARRAY['-1'::integer, 1])));
alter table public.founder_candidates add constraint founder_candidates_decision_check CHECK ((decision = ANY (ARRAY['approved'::text, 'rejected'::text])));
alter table public.founder_candidates add constraint founder_candidates_pkey PRIMARY KEY (user_id);
alter table public.founders add constraint founders_cohort_check CHECK ((cohort = ANY (ARRAY['beta'::text, 'public'::text])));
alter table public.founders add constraint founders_credit_name_status_check CHECK ((credit_name_status = ANY (ARRAY['none'::text, 'pending'::text, 'approved'::text, 'rejected'::text])));
alter table public.founders add constraint founders_number_check CHECK (((number >= 1) AND (number <= 100)));
alter table public.founders add constraint founders_pkey PRIMARY KEY (number);
alter table public.founders add constraint founders_retired_reason_check CHECK ((retired_reason = ANY (ARRAY['deleted'::text, 'duplicate'::text, 'fraud'::text, 'removed'::text])));
alter table public.founders add constraint founders_user_id_key UNIQUE (user_id);
alter table public.goal_allocation_runs add constraint goal_allocation_runs_goal_id_period_key UNIQUE (goal_id, period);
alter table public.goal_allocation_runs add constraint goal_allocation_runs_pkey PRIMARY KEY (id);
alter table public.goals add constraint goals_frequency_check CHECK ((frequency = ANY (ARRAY['monthly'::text, 'quarterly'::text, 'yearly'::text])));
alter table public.goals add constraint goals_funding_mode_check CHECK ((funding_mode = ANY (ARRAY['share'::text, 'fixed'::text, 'manual'::text])));
alter table public.goals add constraint goals_manual_current_amount_sane CHECK (((manual_current_amount IS NULL) OR ((manual_current_amount > '-10000000000000000'::numeric) AND (manual_current_amount < '10000000000000000'::numeric))));
alter table public.goals add constraint goals_monthly_contribution_sane CHECK (((monthly_contribution IS NULL) OR ((monthly_contribution > '-10000000000000000'::numeric) AND (monthly_contribution < '10000000000000000'::numeric))));
alter table public.goals add constraint goals_monthly_spending_limit_sane CHECK (((monthly_spending_limit IS NULL) OR ((monthly_spending_limit > '-10000000000000000'::numeric) AND (monthly_spending_limit < '10000000000000000'::numeric))));
alter table public.goals add constraint goals_pkey PRIMARY KEY (id);
alter table public.goals add constraint goals_share_pct_check CHECK (((share_pct IS NULL) OR (share_pct >= (0)::numeric)));
alter table public.goals add constraint goals_share_pct_sane CHECK (((share_pct IS NULL) OR ((share_pct > '-10000000000000000'::numeric) AND (share_pct < '10000000000000000'::numeric))));
alter table public.goals add constraint goals_target_amount_sane CHECK (((target_amount IS NULL) OR ((target_amount > '-10000000000000000'::numeric) AND (target_amount < '10000000000000000'::numeric))));
alter table public.income_events add constraint income_events_amount_pos CHECK (((amount > (0)::numeric) AND (amount < '10000000000000000'::numeric)));
alter table public.income_events add constraint income_events_dates_sane CHECK ((((occurrence_date IS NULL) OR ((occurrence_date >= '2000-01-01'::date) AND (occurrence_date < '2100-01-01'::date))) AND ((received_date IS NULL) OR ((received_date >= '2000-01-01'::date) AND (received_date < '2100-01-01'::date)))));
alter table public.income_events add constraint income_events_exclusion_check CHECK (((exclusion IS NULL) OR (exclusion = ANY (ARRAY['pass_through'::text, 'own_transfer'::text]))));
alter table public.income_events add constraint income_events_pkey PRIMARY KEY (id);
alter table public.income_sources add constraint income_sources_amount_sane CHECK (((amount IS NULL) OR ((amount > '-10000000000000000'::numeric) AND (amount < '10000000000000000'::numeric))));
alter table public.income_sources add constraint income_sources_day_of_month_check CHECK (((day_of_month >= 1) AND (day_of_month <= 31)));
alter table public.income_sources add constraint income_sources_icon_key CHECK (((icon IS NULL) OR ((icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (length(icon) <= 40))));
alter table public.income_sources add constraint income_sources_payday_drift_days_check CHECK (((payday_drift_days IS NULL) OR ((payday_drift_days >= 0) AND (payday_drift_days <= 31))));
alter table public.income_sources add constraint income_sources_pkey PRIMARY KEY (id);
alter table public.integration_outbox add constraint integration_outbox_idempotency_key_key UNIQUE (idempotency_key);
alter table public.integration_outbox add constraint integration_outbox_kind_check CHECK ((kind = 'linear.issue'::text));
alter table public.integration_outbox add constraint integration_outbox_pkey PRIMARY KEY (id);
alter table public.integration_outbox add constraint integration_outbox_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text, 'dead'::text])));
alter table public.live_market_data add constraint live_market_data_asset_symbol_key UNIQUE (asset_symbol);
alter table public.live_market_data add constraint live_market_data_pkey PRIMARY KEY (id);
alter table public.loyalty_accounts add constraint loyalty_accounts_freezes_banked_check CHECK (((freezes_banked >= 0) AND (freezes_banked <= 2)));
alter table public.loyalty_accounts add constraint loyalty_accounts_multiplier_step_check CHECK (((multiplier_step >= 0) AND (multiplier_step <= 2)));
alter table public.loyalty_accounts add constraint loyalty_accounts_pkey PRIMARY KEY (user_id);
alter table public.loyalty_events add constraint loyalty_events_kind_check CHECK ((kind = ANY (ARRAY['week_kept'::text, 'week_frozen'::text, 'week_check_abandoned'::text, 'budget_set'::text, 'month_tracked'::text, 'founder_granted'::text, 'review_prompt'::text])));
alter table public.loyalty_events add constraint loyalty_events_pkey PRIMARY KEY (id);
alter table public.loyalty_ledger add constraint loyalty_ledger_delta_check CHECK ((delta <> 0));
alter table public.loyalty_ledger add constraint loyalty_ledger_pkey PRIMARY KEY (id);
alter table public.loyalty_owned_items add constraint loyalty_owned_items_kind_check CHECK ((kind = ANY (ARRAY['card_finish'::text, 'buddgy_look'::text])));
alter table public.loyalty_owned_items add constraint loyalty_owned_items_pkey PRIMARY KEY (user_id, kind, item_key);
alter table public.loyalty_owned_items add constraint loyalty_owned_items_source_check CHECK ((source = ANY (ARRAY['shop'::text, 'milestone'::text, 'admin'::text])));
alter table public.loyalty_program add constraint loyalty_program_id_check CHECK (id);
alter table public.loyalty_program add constraint loyalty_program_pkey PRIMARY KEY (id);
alter table public.loyalty_seasonal_freezes add constraint loyalty_seasonal_freezes_check CHECK ((ends_on >= starts_on));
alter table public.loyalty_seasonal_freezes add constraint loyalty_seasonal_freezes_label_starts_on_key UNIQUE (label, starts_on);
alter table public.loyalty_seasonal_freezes add constraint loyalty_seasonal_freezes_pkey PRIMARY KEY (id);
alter table public.loyalty_shop_items add constraint loyalty_shop_items_cost_check CHECK ((cost > 0));
alter table public.loyalty_shop_items add constraint loyalty_shop_items_kind_check CHECK ((kind = ANY (ARRAY['repair'::text, 'freeze'::text, 'card_finish'::text, 'buddgy_look'::text])));
alter table public.loyalty_shop_items add constraint loyalty_shop_items_pkey PRIMARY KEY (key);
alter table public.loyalty_tiers add constraint loyalty_tiers_key_check CHECK ((key ~ '^[a-z][a-z0-9_]{1,31}$'::text));
alter table public.loyalty_tiers add constraint loyalty_tiers_min_points_check CHECK ((min_points >= 0));
alter table public.loyalty_tiers add constraint loyalty_tiers_pkey PRIMARY KEY (key);
alter table public.loyalty_tiers add constraint loyalty_tiers_sparks_gift_check CHECK ((sparks_gift >= 0));
alter table public.loyalty_tiers add constraint loyalty_tiers_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'archived'::text])));
alter table public.member_numbers add constraint member_numbers_number_key UNIQUE (number);
alter table public.member_numbers add constraint member_numbers_pkey PRIMARY KEY (user_id);
alter table public.merchant_categories add constraint merchant_categories_pkey PRIMARY KEY (merchant_key);
alter table public.merchant_category_overrides add constraint merchant_category_overrides_pkey PRIMARY KEY (user_id, merchant_key);
alter table public.merchant_category_votes add constraint merchant_category_votes_pkey PRIMARY KEY (merchant_key, user_id);
alter table public.net_worth_snapshots add constraint net_worth_snapshots_net_worth_sane CHECK (((net_worth IS NULL) OR ((net_worth > '-10000000000000000'::numeric) AND (net_worth < '10000000000000000'::numeric))));
alter table public.net_worth_snapshots add constraint net_worth_snapshots_pkey PRIMARY KEY (user_id, day);
alter table public.notifications add constraint notifications_pkey PRIMARY KEY (id);
alter table public.payment_methods add constraint payment_methods_card_style_check CHECK (((card_style IS NULL) OR (card_style = ANY (ARRAY['metal'::text, 'bank'::text]))));
alter table public.payment_methods add constraint payment_methods_card_theme_check CHECK (((card_theme IS NULL) OR (char_length(card_theme) <= 32)));
alter table public.payment_methods add constraint payment_methods_label_len CHECK (((label IS NULL) OR ((char_length(label) >= 1) AND (char_length(label) <= 40))));
alter table public.payment_methods add constraint payment_methods_last4_aliases_check CHECK ((cardinality(last4_aliases) <= 8));
alter table public.payment_methods add constraint payment_methods_opening_balance_sane CHECK (((opening_balance IS NULL) OR ((opening_balance > '-10000000000000000'::numeric) AND (opening_balance < '10000000000000000'::numeric))));
alter table public.payment_methods add constraint payment_methods_parent_not_self CHECK (((parent_id IS NULL) OR (parent_id <> id)));
alter table public.payment_methods add constraint payment_methods_pkey PRIMARY KEY (id);
alter table public.paywall_views add constraint paywall_views_pkey PRIMARY KEY (id);
alter table public.paywall_views add constraint paywall_views_platform_check CHECK ((platform = ANY (ARRAY['ios'::text, 'android'::text, 'web'::text])));
alter table public.planner_answers add constraint planner_answers_body_check CHECK (((jsonb_typeof(body) = 'object'::text) AND (pg_column_size(body) <= 4096)));
alter table public.planner_answers add constraint planner_answers_pkey PRIMARY KEY (id);
alter table public.planner_answers add constraint planner_answers_q_check CHECK (((char_length(q) >= 1) AND (char_length(q) <= 120)));
alter table public.plans add constraint plans_key_check CHECK ((key ~ '^[a-z][a-z0-9_]{1,31}$'::text));
alter table public.plans add constraint plans_pkey PRIMARY KEY (key);
alter table public.plans add constraint plans_price_monthly_cents_check CHECK ((price_monthly_cents >= 0));
alter table public.plans add constraint plans_price_yearly_cents_check CHECK ((price_yearly_cents >= 0));
alter table public.plans add constraint plans_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'archived'::text])));
alter table public.plans add constraint plans_trial_days_check CHECK (((trial_days >= 0) AND (trial_days <= 365)));
alter table public.platform_settings add constraint platform_settings_pkey PRIMARY KEY (key);
alter table public.pro_promo_grants add constraint pro_promo_grants_days_check CHECK ((days > 0));
alter table public.pro_promo_grants add constraint pro_promo_grants_pkey PRIMARY KEY (id);
alter table public.pro_promo_grants add constraint pro_promo_grants_source_check CHECK ((source = ANY (ARRAY['referral'::text, 'admin'::text])));
alter table public.profiles add constraint profiles_avatar_image_path_len CHECK (((avatar_image_path IS NULL) OR (length(avatar_image_path) <= 300000)));
alter table public.profiles add constraint profiles_gender_check CHECK (((gender IS NULL) OR (gender = ANY (ARRAY['male'::text, 'female'::text, 'prefer_not_to_say'::text]))));
alter table public.profiles add constraint profiles_monthly_rent_sane CHECK (((monthly_rent IS NULL) OR ((monthly_rent > '-10000000000000000'::numeric) AND (monthly_rent < '10000000000000000'::numeric))));
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_savings_split_array CHECK ((jsonb_typeof(savings_split) = 'array'::text));
alter table public.push_tokens add constraint push_tokens_pkey PRIMARY KEY (id);
alter table public.push_tokens add constraint push_tokens_platform_check CHECK ((platform = ANY (ARRAY['ios'::text, 'android'::text, 'web'::text])));
alter table public.push_tokens add constraint push_tokens_user_id_token_key UNIQUE (user_id, token);
alter table public.receipts add constraint receipts_amount_sane CHECK (((amount IS NULL) OR ((amount > '-10000000000000000'::numeric) AND (amount < '10000000000000000'::numeric))));
alter table public.receipts add constraint receipts_pkey PRIMARY KEY (id);
alter table public.recurring_debt_payments add constraint recurring_debt_payments_amount_sane CHECK (((amount IS NULL) OR ((amount > '-10000000000000000'::numeric) AND (amount < '10000000000000000'::numeric))));
alter table public.recurring_debt_payments add constraint recurring_debt_payments_day_of_month_check CHECK (((day_of_month >= 1) AND (day_of_month <= 31)));
alter table public.recurring_debt_payments add constraint recurring_debt_payments_due_day_check CHECK (((due_day >= 1) AND (due_day <= 31)));
alter table public.recurring_debt_payments add constraint recurring_debt_payments_pkey PRIMARY KEY (id);
alter table public.recurring_expenses add constraint recurring_expenses_amount_sane CHECK (((amount IS NULL) OR ((amount > '-10000000000000000'::numeric) AND (amount < '10000000000000000'::numeric))));
alter table public.recurring_expenses add constraint recurring_expenses_day_of_month_check CHECK (((day_of_month >= 1) AND (day_of_month <= 31)));
alter table public.recurring_expenses add constraint recurring_expenses_pkey PRIMARY KEY (id);
alter table public.recurring_savings_deposits add constraint recurring_savings_deposits_amount_sane CHECK (((amount IS NULL) OR ((amount > '-10000000000000000'::numeric) AND (amount < '10000000000000000'::numeric))));
alter table public.recurring_savings_deposits add constraint recurring_savings_deposits_day_of_month_check CHECK (((day_of_month >= 1) AND (day_of_month <= 31)));
alter table public.recurring_savings_deposits add constraint recurring_savings_deposits_pkey PRIMARY KEY (id);
alter table public.referral_codes add constraint referral_codes_code_check CHECK ((code ~ '^[A-Z0-9]{2,8}-[A-Z0-9]{3,5}$'::text));
alter table public.referral_codes add constraint referral_codes_code_key UNIQUE (code);
alter table public.referral_codes add constraint referral_codes_pkey PRIMARY KEY (user_id);
alter table public.referrals add constraint referrals_invitee_id_key UNIQUE (invitee_id);
alter table public.referrals add constraint referrals_pkey PRIMARY KEY (id);
alter table public.referrals add constraint referrals_reward_kind_check CHECK ((reward_kind = ANY (ARRAY['pro_week'::text, 'sparks'::text])));
alter table public.referrals add constraint referrals_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'activated'::text, 'rewarded'::text, 'capped'::text, 'rejected'::text, 'expired'::text, 'revoked'::text, 'clawed_back'::text])));
alter table public.savings_accounts add constraint savings_accounts_balance_sane CHECK ((((current_balance IS NULL) OR ((current_balance > '-10000000000000000'::numeric) AND (current_balance < '10000000000000000'::numeric))) AND ((opening_balance IS NULL) OR ((opening_balance > '-10000000000000000'::numeric) AND (opening_balance < '10000000000000000'::numeric)))));
alter table public.savings_accounts add constraint savings_accounts_pkey PRIMARY KEY (id);
alter table public.savings_accounts add constraint savings_accounts_target_amount_sane CHECK (((target_amount IS NULL) OR ((target_amount > '-10000000000000000'::numeric) AND (target_amount < '10000000000000000'::numeric))));
alter table public.savings_holdings add constraint savings_holdings_current_value_sane CHECK (((current_value IS NULL) OR ((current_value > '-10000000000000000'::numeric) AND (current_value < '10000000000000000'::numeric))));
alter table public.savings_holdings add constraint savings_holdings_initial_amount_sane CHECK (((initial_amount IS NULL) OR ((initial_amount > '-10000000000000000'::numeric) AND (initial_amount < '10000000000000000'::numeric))));
alter table public.savings_holdings add constraint savings_holdings_karat_adjustment_sane CHECK (((karat_adjustment IS NULL) OR ((karat_adjustment > '-10000000000000000'::numeric) AND (karat_adjustment < '10000000000000000'::numeric))));
alter table public.savings_holdings add constraint savings_holdings_karat_range CHECK (((karat IS NULL) OR (karat = ANY (ARRAY[24, 22, 21, 18, 14, 12]))));
alter table public.savings_holdings add constraint savings_holdings_pkey PRIMARY KEY (id);
alter table public.savings_holdings add constraint savings_holdings_quantity_sane CHECK (((quantity IS NULL) OR ((quantity > '-10000000000000000'::numeric) AND (quantity < '10000000000000000'::numeric))));
alter table public.savings_holdings add constraint savings_holdings_unit_cost_sane CHECK (((unit_cost IS NULL) OR ((unit_cost > '-10000000000000000'::numeric) AND (unit_cost < '10000000000000000'::numeric))));
alter table public.savings_month_summary add constraint savings_month_summary_applied_by_check CHECK (((applied_by IS NULL) OR (applied_by = ANY (ARRAY['user'::text, 'auto'::text]))));
alter table public.savings_month_summary add constraint savings_month_summary_pkey PRIMARY KEY (id);
alter table public.savings_month_summary add constraint savings_month_summary_status_check CHECK ((status = ANY (ARRAY['legacy'::text, 'empty'::text, 'proposed'::text, 'applied'::text, 'undone'::text])));
alter table public.savings_month_summary add constraint savings_month_summary_user_month_key UNIQUE (user_id, month_key);
alter table public.savings_transactions add constraint savings_transactions_amount_sane CHECK (((amount >= (0)::numeric) AND (amount < '10000000000000000'::numeric)));
alter table public.savings_transactions add constraint savings_transactions_balance_after_sane CHECK (((balance_after IS NULL) OR ((balance_after > '-10000000000000000'::numeric) AND (balance_after < '10000000000000000'::numeric))));
alter table public.savings_transactions add constraint savings_transactions_date_sane CHECK (((transaction_date >= '2000-01-01'::date) AND (transaction_date < '2100-01-01'::date)));
alter table public.savings_transactions add constraint savings_transactions_pkey PRIMARY KEY (id);
alter table public.site_leads add constraint site_leads_email_check CHECK ((char_length(email) <= 254));
alter table public.site_leads add constraint site_leads_kind_check CHECK ((kind = ANY (ARRAY['waitlist'::text, 'contact'::text])));
alter table public.site_leads add constraint site_leads_locale_check CHECK ((locale = ANY (ARRAY['en'::text, 'ar'::text])));
alter table public.site_leads add constraint site_leads_message_check CHECK (((message IS NULL) OR (char_length(message) <= 4000)));
alter table public.site_leads add constraint site_leads_name_check CHECK (((name IS NULL) OR (char_length(name) <= 120)));
alter table public.site_leads add constraint site_leads_pkey PRIMARY KEY (id);
alter table public.site_stats add constraint site_stats_event_check CHECK ((event = ANY (ARRAY['view'::text, 'cta_click'::text, 'lead_submit'::text])));
alter table public.site_stats add constraint site_stats_locale_check CHECK ((locale = ANY (ARRAY['en'::text, 'ar'::text])));
alter table public.site_stats add constraint site_stats_path_check CHECK ((char_length(path) <= 200));
alter table public.site_stats add constraint site_stats_pkey PRIMARY KEY (day, path, locale, event, ref);
alter table public.site_stats add constraint site_stats_ref_check CHECK ((char_length(ref) <= 100));
alter table public.sms_corpus add constraint sms_corpus_pkey PRIMARY KEY (skeleton_key);
alter table public.sms_corrections add constraint sms_corrections_pkey PRIMARY KEY (id);
alter table public.sms_ingest_tokens add constraint sms_ingest_tokens_pkey PRIMARY KEY (id);
alter table public.sms_keyword_pool add constraint sms_keyword_pool_pkey PRIMARY KEY (keyword);
alter table public.sms_own_transfer_answers add constraint sms_own_transfer_answers_check CHECK ((account_a < account_b));
alter table public.sms_own_transfer_answers add constraint sms_own_transfer_answers_pkey PRIMARY KEY (user_id, account_a, account_b);
alter table public.sms_parse_log add constraint sms_parse_log_leg_direction_check CHECK (((leg_direction IS NULL) OR (leg_direction = ANY (ARRAY['credit'::text, 'debit'::text]))));
alter table public.sms_parse_log add constraint sms_parse_log_parse_method_check CHECK ((parse_method = ANY (ARRAY['fully_curated'::text, 'curated_db'::text, 'template'::text, 'ai_new'::text, 'ai'::text, 'static'::text, 'curated'::text])));
alter table public.sms_parse_log add constraint sms_parse_log_payment_instrument_check CHECK ((payment_instrument = ANY (ARRAY['card'::text, 'account'::text, 'wallet'::text])));
alter table public.sms_parse_log add constraint sms_parse_log_pkey PRIMARY KEY (id);
alter table public.sms_parse_log add constraint sms_parse_log_source_check CHECK ((source = ANY (ARRAY['sms'::text, 'notification'::text, 'manual'::text])));
alter table public.sms_parse_log add constraint sms_parse_log_status_check CHECK ((status = ANY (ARRAY['processing'::text, 'rejected'::text, 'failed'::text, 'logged'::text, 'notified'::text, 'rendered'::text, 'confirmed'::text, 'add_failed'::text, 'tapped'::text, 'paired'::text, 'undone'::text])));
alter table public.sms_pattern_reviews add constraint sms_pattern_reviews_pkey PRIMARY KEY (id);
alter table public.sms_pattern_reviews add constraint sms_pattern_reviews_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'reviewed'::text, 'skipped'::text])));
alter table public.sms_promotion_config add constraint sms_promotion_config_id_check CHECK ((id = 1));
alter table public.sms_promotion_config add constraint sms_promotion_config_pkey PRIMARY KEY (id);
alter table public.sms_repair_audit add constraint sms_repair_audit_action_check CHECK ((action = ANY (ARRAY['update'::text, 'soft_delete'::text, 'insert'::text, 'relink'::text])));
alter table public.sms_repair_audit add constraint sms_repair_audit_batch_table_name_row_id_repair_type_key UNIQUE (batch, table_name, row_id, repair_type);
alter table public.sms_repair_audit add constraint sms_repair_audit_pkey PRIMARY KEY (id);
alter table public.sms_repair_audit add constraint sms_repair_audit_table_name_check CHECK ((table_name = ANY (ARRAY['expenses'::text, 'income_events'::text, 'sms_parse_log'::text])));
alter table public.sms_retention_audit add constraint sms_retention_audit_pkey PRIMARY KEY (id);
alter table public.sms_sender_currency add constraint sms_sender_currency_pkey PRIMARY KEY (user_id, sender);
alter table public.sms_sender_pool add constraint sms_sender_pool_pkey PRIMARY KEY (sender);
alter table public.sms_stats_outbox add constraint sms_stats_outbox_pkey PRIMARY KEY (id);
alter table public.sms_template_hard_signals add constraint sms_template_hard_signals_pkey PRIMARY KEY (template_id, user_id);
alter table public.sms_template_signals add constraint sms_template_signals_kind_check CHECK ((signal_kind = ANY (ARRAY['objective_edit'::text, 'delete'::text, 'reported'::text])));
alter table public.sms_template_signals add constraint sms_template_signals_pkey PRIMARY KEY (id);
alter table public.sms_template_signals add constraint sms_template_signals_verdict_check CHECK (((verdict IS NULL) OR (verdict = ANY (ARRAY['parse_error'::text, 'not_transaction'::text, 'user_preference'::text, 'duplicate'::text, 'unclear'::text]))));
alter table public.sms_template_users add constraint sms_template_users_pkey PRIMARY KEY (template_id, user_id);
alter table public.sms_tracking_templates_ai add constraint sms_templates_status_check CHECK ((status = ANY (ARRAY['active'::text, 'quarantined'::text, 'retired'::text, 'exported'::text])));
alter table public.sms_tracking_templates_ai add constraint sms_templates_tier_check CHECK ((tier = ANY (ARRAY['template'::text, 'curated_db'::text])));
alter table public.sms_tracking_templates_ai add constraint sms_tracking_templates_ai_pkey PRIMARY KEY (id);
alter table public.spark_allowances add constraint spark_allowances_check CHECK (((used >= 0) AND (used <= granted)));
alter table public.spark_allowances add constraint spark_allowances_check1 CHECK ((period_end >= period_start));
alter table public.spark_allowances add constraint spark_allowances_granted_check CHECK ((granted >= 0));
alter table public.spark_allowances add constraint spark_allowances_kind_check CHECK ((kind = ANY (ARRAY['plan'::text, 'trial'::text, 'bonus'::text, 'reward'::text])));
alter table public.spark_allowances add constraint spark_allowances_pkey PRIMARY KEY (id);
alter table public.spark_allowances add constraint spark_allowances_user_id_kind_period_start_key UNIQUE (user_id, kind, period_start);
alter table public.spark_prices add constraint spark_prices_pkey PRIMARY KEY (feature);
alter table public.spark_prices add constraint spark_prices_sparks_check CHECK ((sparks >= 0));
alter table public.spark_products add constraint spark_products_pkey PRIMARY KEY (product_id);
alter table public.spark_products add constraint spark_products_sparks_check CHECK ((sparks > 0));
alter table public.spark_purchases add constraint spark_purchases_bonus_sparks_check CHECK ((bonus_sparks >= 0));
alter table public.spark_purchases add constraint spark_purchases_check CHECK (((remaining >= 0) AND (remaining <= sparks)));
alter table public.spark_purchases add constraint spark_purchases_pkey PRIMARY KEY (id);
alter table public.spark_purchases add constraint spark_purchases_sparks_check CHECK ((sparks > 0));
alter table public.spark_purchases add constraint spark_purchases_store_check CHECK ((store = ANY (ARRAY['app_store'::text, 'play_store'::text, 'admin'::text])));
alter table public.spark_purchases add constraint spark_purchases_store_txn_key UNIQUE (store_txn);
alter table public.spark_spend add constraint spark_spend_one_ledger CHECK (((allowance_id IS NULL) <> (purchase_id IS NULL)));
alter table public.spark_spend add constraint spark_spend_pkey PRIMARY KEY (id);
alter table public.spark_spend add constraint spark_spend_sparks_check CHECK ((sparks > 0));
alter table public.subscriptions add constraint subscriptions_amount_sane CHECK (((amount IS NULL) OR ((amount > '-10000000000000000'::numeric) AND (amount < '10000000000000000'::numeric))));
alter table public.subscriptions add constraint subscriptions_billing_day_check CHECK (((billing_day >= 1) AND (billing_day <= 31)));
alter table public.subscriptions add constraint subscriptions_my_share_sane CHECK (((my_share IS NULL) OR ((my_share > '-10000000000000000'::numeric) AND (my_share < '10000000000000000'::numeric))));
alter table public.subscriptions add constraint subscriptions_pending_amount_sane CHECK (((pending_amount IS NULL) OR ((pending_amount > '-10000000000000000'::numeric) AND (pending_amount < '10000000000000000'::numeric))));
alter table public.subscriptions add constraint subscriptions_pkey PRIMARY KEY (id);
alter table public.subscriptions add constraint subscriptions_tracking_check CHECK ((tracking = ANY (ARRAY['sms'::text, 'ask'::text, 'log'::text])));
alter table public.support_ticket_assignees add constraint support_ticket_assignees_pkey PRIMARY KEY (ticket_id, staff_id);
alter table public.support_ticket_events add constraint support_ticket_events_actor_type_check CHECK ((actor_type = ANY (ARRAY['user'::text, 'staff'::text, 'system'::text])));
alter table public.support_ticket_events add constraint support_ticket_events_from_value_check CHECK ((char_length(from_value) <= 80));
alter table public.support_ticket_events add constraint support_ticket_events_kind_check CHECK ((kind = ANY (ARRAY['created'::text, 'status'::text, 'reopened'::text, 'assigned'::text, 'priority'::text, 'linked'::text])));
alter table public.support_ticket_events add constraint support_ticket_events_pkey PRIMARY KEY (id);
alter table public.support_ticket_events add constraint support_ticket_events_to_value_check CHECK ((char_length(to_value) <= 80));
alter table public.support_ticket_messages add constraint support_ticket_messages_attachments_check CHECK (((jsonb_typeof(attachments) = 'array'::text) AND (jsonb_array_length(attachments) <= 4)));
alter table public.support_ticket_messages add constraint support_ticket_messages_author_type_check CHECK ((author_type = ANY (ARRAY['user'::text, 'staff'::text, 'system'::text])));
alter table public.support_ticket_messages add constraint support_ticket_messages_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 10000)));
alter table public.support_ticket_messages add constraint support_ticket_messages_pkey PRIMARY KEY (id);
alter table public.support_tickets add constraint support_tickets_board_state_check CHECK ((board_state = ANY (ARRAY['hidden'::text, 'published'::text, 'planned'::text, 'shipped'::text])));
alter table public.support_tickets add constraint support_tickets_category_check CHECK ((category = ANY (ARRAY['general'::text, 'bug'::text, 'sms'::text, 'sync'::text, 'billing'::text, 'account'::text, 'feature'::text, 'other'::text])));
alter table public.support_tickets add constraint support_tickets_closed_by_check CHECK ((closed_by = ANY (ARRAY['user'::text, 'staff'::text, 'system'::text])));
alter table public.support_tickets add constraint support_tickets_csat_comment_check CHECK ((char_length(csat_comment) <= 500));
alter table public.support_tickets add constraint support_tickets_csat_rating_check CHECK ((csat_rating = ANY (ARRAY['-1'::integer, 1])));
alter table public.support_tickets add constraint support_tickets_kind_check CHECK ((kind = ANY (ARRAY['support'::text, 'bug'::text, 'feature'::text, 'billing'::text, 'account'::text, 'praise'::text, 'other'::text])));
alter table public.support_tickets add constraint support_tickets_last_message_from_check CHECK ((last_message_from = ANY (ARRAY['user'::text, 'staff'::text])));
alter table public.support_tickets add constraint support_tickets_number_key UNIQUE (number);
alter table public.support_tickets add constraint support_tickets_pkey PRIMARY KEY (id);
alter table public.support_tickets add constraint support_tickets_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text])));
alter table public.support_tickets add constraint support_tickets_priority_suggested_check CHECK ((priority_suggested = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text])));
alter table public.support_tickets add constraint support_tickets_severity_check CHECK ((severity = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'critical'::text])));
alter table public.support_tickets add constraint support_tickets_source_check CHECK ((source = ANY (ARRAY['in_app'::text, 'email'::text, 'admin'::text, 'sms_queue'::text])));
alter table public.support_tickets add constraint support_tickets_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'pending'::text, 'resolved'::text, 'closed'::text])));
alter table public.support_tickets add constraint support_tickets_subject_check CHECK (((char_length(subject) >= 3) AND (char_length(subject) <= 200)));
alter table public.support_tickets add constraint support_tickets_triage_state_check CHECK ((triage_state = ANY (ARRAY['new'::text, 'auto_triaged'::text, 'needs_human'::text, 'triaged'::text])));
alter table public.support_upload_reservations add constraint support_upload_reservations_bytes_check CHECK ((bytes > 0));
alter table public.support_upload_reservations add constraint support_upload_reservations_pkey PRIMARY KEY (path);
alter table public.trial_claims add constraint trial_claims_pkey PRIMARY KEY (email_key);
alter table public.trusted_devices add constraint trusted_devices_pkey PRIMARY KEY (user_id, device_id);
alter table public.trusted_devices add constraint trusted_devices_secret_hash_hex CHECK (((secret_hash IS NULL) OR (secret_hash ~ '^[0-9a-f]{64}$'::text)));
alter table public.user_devices add constraint user_devices_install_key_check CHECK (((install_key IS NULL) OR (install_key ~ '^[0-9a-f]{64}$'::text)));
alter table public.user_devices add constraint user_devices_pkey PRIMARY KEY (user_id, device_id);
alter table public.user_devices add constraint user_devices_platform_check CHECK ((platform = ANY (ARRAY['ios'::text, 'android'::text, 'web'::text])));
alter table public.user_devices add constraint user_devices_push_permission_check CHECK (((push_permission IS NULL) OR (push_permission = ANY (ARRAY['granted'::text, 'denied'::text]))));
alter table public.user_entitlements add constraint user_entitlements_pkey PRIMARY KEY (user_id);
alter table public.user_entitlements add constraint user_entitlements_source_check CHECK ((source = ANY (ARRAY['default'::text, 'admin'::text, 'apple'::text, 'google'::text, 'stripe'::text, 'promo'::text, 'loyalty'::text])));
alter table public.user_entitlements add constraint user_entitlements_status_check CHECK ((status = ANY (ARRAY['active'::text, 'trialing'::text, 'past_due'::text, 'canceled'::text, 'expired'::text, 'paused'::text])));
alter table public.user_entitlements add constraint user_entitlements_store_check CHECK ((store = ANY (ARRAY['app_store'::text, 'play_store'::text])));
alter table public.user_milestones add constraint user_milestones_pkey PRIMARY KEY (user_id, milestone);
alter table public.user_settings add constraint user_settings_month_start_day_check CHECK (((month_start_day >= 1) AND (month_start_day <= 31)));
alter table public.user_settings add constraint user_settings_pkey PRIMARY KEY (user_id);
alter table public.user_settings add constraint user_settings_wealth_gold_strip_check CHECK ((wealth_gold_strip = ANY (ARRAY['collapsed'::text, 'expanded'::text, 'hidden'::text])));
alter table public.user_settings add constraint user_settings_week_start_day_check CHECK (((week_start_day IS NULL) OR (week_start_day = ANY (ARRAY[0, 1, 6]))));
alter table public.waitlist_signups add constraint waitlist_signups_app_invite_code_check CHECK (((app_invite_code IS NULL) OR (app_invite_code ~ '^[A-Z0-9]{2,8}-[A-Z0-9]{3,5}$'::text)));
alter table public.waitlist_signups add constraint waitlist_signups_country_check CHECK (((country IS NULL) OR (country ~ '^[A-Z]{2}$'::text)));
alter table public.waitlist_signups add constraint waitlist_signups_email_check CHECK ((((char_length(email) >= 3) AND (char_length(email) <= 254)) AND (email = lower(email))));
alter table public.waitlist_signups add constraint waitlist_signups_heard_from_check CHECK (((heard_from IS NULL) OR (heard_from = ANY (ARRAY['friend'::text, 'social'::text, 'search'::text, 'store'::text, 'other'::text]))));
alter table public.waitlist_signups add constraint waitlist_signups_locale_check CHECK ((locale = ANY (ARRAY['en'::text, 'ar'::text])));
alter table public.waitlist_signups add constraint waitlist_signups_name_check CHECK (((name IS NULL) OR ((char_length(name) >= 1) AND (char_length(name) <= 120))));
alter table public.waitlist_signups add constraint waitlist_signups_pkey PRIMARY KEY (id);
alter table public.waitlist_signups add constraint waitlist_signups_platform_check CHECK (((platform IS NULL) OR (platform = ANY (ARRAY['ios'::text, 'android'::text]))));
alter table public.waitlist_signups add constraint waitlist_signups_referral_status_check CHECK (((referral_status IS NULL) OR (char_length(referral_status) <= 40)));
alter table public.waitlist_signups add constraint waitlist_signups_referred_by_check CHECK (((referred_by IS NULL) OR (referred_by ~ '^W[2-9A-HJKMNP-Z]{7}$'::text)));
alter table public.waitlist_signups add constraint waitlist_signups_share_code_check CHECK ((share_code ~ '^W[2-9A-HJKMNP-Z]{7}$'::text));
alter table public.waitlist_signups add constraint waitlist_signups_tracking_now_check CHECK (((tracking_now IS NULL) OR (tracking_now = ANY (ARRAY['nothing'::text, 'head'::text, 'notes'::text, 'spreadsheet'::text, 'bank_app'::text, 'another_app'::text]))));
alter table public.waitlist_signups add constraint waitlist_signups_utm_campaign_check CHECK (((utm_campaign IS NULL) OR (char_length(utm_campaign) <= 100)));
alter table public.waitlist_signups add constraint waitlist_signups_utm_content_check CHECK (((utm_content IS NULL) OR (char_length(utm_content) <= 100)));
alter table public.waitlist_signups add constraint waitlist_signups_utm_medium_check CHECK (((utm_medium IS NULL) OR (char_length(utm_medium) <= 100)));
alter table public.waitlist_signups add constraint waitlist_signups_utm_source_check CHECK (((utm_source IS NULL) OR (char_length(utm_source) <= 100)));
alter table public.waitlist_signups add constraint waitlist_signups_utm_term_check CHECK (((utm_term IS NULL) OR (char_length(utm_term) <= 100)));
alter table public.waitlist_signups add constraint waitlist_signups_want_most_check CHECK (((want_most IS NULL) OR (want_most = ANY (ARRAY['daily_number'::text, 'bank_texts'::text, 'installments'::text, 'goals'::text, 'income'::text, 'buddgy'::text]))));
alter table public.account_adjustments add constraint account_adjustments_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE CASCADE;
alter table public.account_adjustments add constraint account_adjustments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.account_balance_reports add constraint account_balance_reports_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE CASCADE;
alter table public.account_balance_reports add constraint account_balance_reports_sms_parse_log_id_fkey FOREIGN KEY (sms_parse_log_id) REFERENCES sms_parse_log(id) ON DELETE SET NULL;
alter table public.account_balance_reports add constraint account_balance_reports_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.admin_access_grants add constraint admin_access_grants_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.admin_access_grants add constraint admin_access_grants_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES admin_staff(id) ON DELETE CASCADE;
alter table public.admin_biometric_devices add constraint admin_biometric_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.admin_credentials add constraint admin_credentials_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.admin_financial_exclusions add constraint admin_financial_exclusions_excluded_by_fkey FOREIGN KEY (excluded_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.admin_notification_deliveries add constraint admin_notification_deliveries_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES admin_staff(id) ON DELETE CASCADE;
alter table public.admin_notification_deliveries add constraint admin_notification_deliveries_todo_id_fkey FOREIGN KEY (todo_id) REFERENCES admin_todos(id) ON DELETE CASCADE;
alter table public.admin_notify_routes add constraint admin_notify_routes_role_key_fkey FOREIGN KEY (role_key) REFERENCES admin_roles(key) ON UPDATE CASCADE ON DELETE CASCADE;
alter table public.admin_notify_routes add constraint admin_notify_routes_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.admin_sessions add constraint admin_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.admin_staff add constraint admin_staff_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.admin_staff add constraint admin_staff_role_key_fkey FOREIGN KEY (role_key) REFERENCES admin_roles(key) ON UPDATE CASCADE;
alter table public.admin_staff add constraint admin_staff_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.admin_todos add constraint admin_todos_assignee_staff_id_fkey FOREIGN KEY (assignee_staff_id) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.admin_todos add constraint admin_todos_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.admin_todos add constraint admin_todos_created_by_fkey FOREIGN KEY (created_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.admin_trusted_devices add constraint admin_trusted_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.admin_user_notes add constraint admin_user_notes_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.admin_user_notes add constraint admin_user_notes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.advisor_free_uses add constraint advisor_free_uses_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.ai_chats add constraint ai_chats_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.ai_credit_resets add constraint ai_credit_resets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.ai_credit_sessions add constraint ai_credit_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.ai_reservations add constraint ai_reservations_chat_id_fkey FOREIGN KEY (chat_id) REFERENCES ai_chats(chat_id) ON DELETE CASCADE;
alter table public.ai_reservations add constraint ai_reservations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.ai_turns add constraint ai_turns_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.ai_usage_daily add constraint ai_usage_daily_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.ai_usage_events add constraint ai_usage_events_chat_id_fkey FOREIGN KEY (chat_id) REFERENCES ai_chats(chat_id) ON DELETE SET NULL;
alter table public.ai_usage_events add constraint ai_usage_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.app_analytics_daily add constraint app_analytics_daily_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.app_analytics_events add constraint app_analytics_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.balance_views add constraint balance_views_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.beta_testers add constraint beta_testers_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.biometric_devices add constraint biometric_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.buddgy_memories add constraint buddgy_memories_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES budget_plans(id) ON DELETE SET NULL;
alter table public.buddgy_memories add constraint buddgy_memories_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.budget_categories add constraint budget_categories_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES budget_plans(id) ON DELETE CASCADE;
alter table public.budget_categories add constraint budget_categories_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.budget_feedback add constraint budget_feedback_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES budget_plans(id) ON DELETE SET NULL;
alter table public.budget_feedback add constraint budget_feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.budget_plan_activations add constraint budget_plan_activations_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES budget_plans(id) ON DELETE CASCADE;
alter table public.budget_plan_activations add constraint budget_plan_activations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.budget_plans add constraint budget_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.budget_subcategories add constraint budget_subcategories_category_id_fkey FOREIGN KEY (category_id) REFERENCES budget_categories(id) ON DELETE CASCADE;
alter table public.budget_subcategories add constraint budget_subcategories_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.card_credit_rules add constraint card_credit_rules_card_payment_method_id_fkey FOREIGN KEY (card_payment_method_id) REFERENCES payment_methods(id) ON DELETE CASCADE;
alter table public.card_credit_rules add constraint card_credit_rules_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.client_crash_events add constraint client_crash_events_crash_id_fkey FOREIGN KEY (crash_id) REFERENCES client_crashes(id) ON DELETE CASCADE;
alter table public.client_crashes add constraint client_crashes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.coming_soon_interest add constraint coming_soon_interest_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.debt_payments add constraint debt_payments_debt_id_fkey FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE CASCADE;
alter table public.debt_payments add constraint debt_payments_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.debt_payments add constraint debt_payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.debts add constraint debts_default_payment_method_id_fkey FOREIGN KEY (default_payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.debts add constraint debts_linked_credit_card_debt_id_fkey FOREIGN KEY (linked_credit_card_debt_id) REFERENCES debts(id) ON DELETE SET NULL;
alter table public.debts add constraint debts_linked_payment_method_id_fkey FOREIGN KEY (linked_payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.debts add constraint debts_principal_payment_method_id_fkey FOREIGN KEY (principal_payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.debts add constraint debts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.email_log add constraint email_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_linked_debt_id_fkey FOREIGN KEY (linked_debt_id) REFERENCES debts(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_linked_debt_payment_id_fkey FOREIGN KEY (linked_debt_payment_id) REFERENCES debt_payments(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_linked_subscription_id_fkey FOREIGN KEY (linked_subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_matched_sms_log_id_fkey FOREIGN KEY (matched_sms_log_id) REFERENCES sms_parse_log(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_receipt_id_fkey FOREIGN KEY (receipt_id) REFERENCES receipts(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_refund_sms_log_id_fkey FOREIGN KEY (refund_sms_log_id) REFERENCES sms_parse_log(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_to_payment_method_id_fkey FOREIGN KEY (to_payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.expenses add constraint expenses_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.feature_flags add constraint feature_flags_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.feedback_votes add constraint feedback_votes_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE;
alter table public.feedback_votes add constraint feedback_votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.founder_candidates add constraint founder_candidates_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.founders add constraint founders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.goal_allocation_runs add constraint goal_allocation_runs_goal_id_fkey FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE CASCADE;
alter table public.goal_allocation_runs add constraint goal_allocation_runs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.goals add constraint goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.income_events add constraint income_events_linked_debt_id_fkey FOREIGN KEY (linked_debt_id) REFERENCES debts(id) ON DELETE SET NULL;
alter table public.income_events add constraint income_events_linked_savings_account_id_fkey FOREIGN KEY (linked_savings_account_id) REFERENCES savings_accounts(id) ON DELETE SET NULL;
alter table public.income_events add constraint income_events_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.income_events add constraint income_events_template_id_fkey FOREIGN KEY (template_id) REFERENCES income_sources(id) ON DELETE SET NULL;
alter table public.income_events add constraint income_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.income_sources add constraint income_sources_linked_debt_id_fkey FOREIGN KEY (linked_debt_id) REFERENCES debts(id) ON DELETE SET NULL;
alter table public.income_sources add constraint income_sources_linked_savings_account_id_fkey FOREIGN KEY (linked_savings_account_id) REFERENCES savings_accounts(id) ON DELETE SET NULL;
alter table public.income_sources add constraint income_sources_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.income_sources add constraint income_sources_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.integration_outbox add constraint integration_outbox_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE;
alter table public.loyalty_accounts add constraint loyalty_accounts_tier_key_fkey FOREIGN KEY (tier_key) REFERENCES loyalty_tiers(key) ON UPDATE CASCADE ON DELETE SET NULL;
alter table public.loyalty_accounts add constraint loyalty_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.loyalty_events add constraint loyalty_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.loyalty_ledger add constraint loyalty_ledger_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.loyalty_ledger add constraint loyalty_ledger_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.loyalty_owned_items add constraint loyalty_owned_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.member_numbers add constraint member_numbers_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.merchant_category_overrides add constraint merchant_category_overrides_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.merchant_category_votes add constraint merchant_category_votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.net_worth_snapshots add constraint net_worth_snapshots_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.notifications add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.payment_methods add constraint payment_methods_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.payment_methods add constraint payment_methods_pays_from_payment_method_id_fkey FOREIGN KEY (pays_from_payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.payment_methods add constraint payment_methods_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.paywall_views add constraint paywall_views_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.planner_answers add constraint planner_answers_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.platform_settings add constraint platform_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.pro_promo_grants add constraint pro_promo_grants_referral_id_fkey FOREIGN KEY (referral_id) REFERENCES referrals(id) ON DELETE SET NULL;
alter table public.pro_promo_grants add constraint pro_promo_grants_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.profiles add constraint profiles_active_budget_plan_id_fkey FOREIGN KEY (active_budget_plan_id) REFERENCES budget_plans(id) ON DELETE SET NULL;
alter table public.profiles add constraint profiles_default_carry_pocket_id_fkey FOREIGN KEY (default_carry_pocket_id) REFERENCES savings_accounts(id) ON DELETE SET NULL;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.push_tokens add constraint push_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.receipts add constraint receipts_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.receipts add constraint receipts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.recurring_debt_payments add constraint recurring_debt_payments_debt_id_fkey FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE CASCADE;
alter table public.recurring_debt_payments add constraint recurring_debt_payments_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.recurring_debt_payments add constraint recurring_debt_payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.recurring_expenses add constraint recurring_expenses_linked_subscription_id_fkey FOREIGN KEY (linked_subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL;
alter table public.recurring_expenses add constraint recurring_expenses_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.recurring_expenses add constraint recurring_expenses_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.recurring_savings_deposits add constraint recurring_savings_deposits_account_id_fkey FOREIGN KEY (account_id) REFERENCES savings_accounts(id) ON DELETE CASCADE;
alter table public.recurring_savings_deposits add constraint recurring_savings_deposits_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.referral_codes add constraint referral_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.referrals add constraint referrals_invitee_id_fkey FOREIGN KEY (invitee_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.referrals add constraint referrals_inviter_id_fkey FOREIGN KEY (inviter_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.savings_accounts add constraint savings_accounts_goal_id_fkey FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE SET NULL;
alter table public.savings_accounts add constraint savings_accounts_held_in_payment_method_id_fkey FOREIGN KEY (held_in_payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.savings_accounts add constraint savings_accounts_linked_payment_method_id_fkey FOREIGN KEY (linked_payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.savings_accounts add constraint savings_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.savings_holdings add constraint savings_holdings_account_id_fkey FOREIGN KEY (account_id) REFERENCES savings_accounts(id) ON DELETE SET NULL;
alter table public.savings_holdings add constraint savings_holdings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.savings_month_summary add constraint savings_month_summary_pocket_id_fkey FOREIGN KEY (pocket_id) REFERENCES savings_accounts(id) ON DELETE SET NULL;
alter table public.savings_month_summary add constraint savings_month_summary_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.savings_transactions add constraint savings_transactions_account_id_fkey FOREIGN KEY (account_id) REFERENCES savings_accounts(id) ON DELETE CASCADE;
alter table public.savings_transactions add constraint savings_transactions_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.savings_transactions add constraint savings_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_corrections add constraint sms_corrections_source_signal_id_fkey FOREIGN KEY (source_signal_id) REFERENCES sms_template_signals(id) ON DELETE SET NULL;
alter table public.sms_corrections add constraint sms_corrections_source_template_id_fkey FOREIGN KEY (source_template_id) REFERENCES sms_tracking_templates_ai(id) ON DELETE SET NULL;
alter table public.sms_ingest_tokens add constraint sms_ingest_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_own_transfer_answers add constraint sms_own_transfer_answers_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_parse_log add constraint sms_parse_log_debt_payment_id_fkey FOREIGN KEY (debt_payment_id) REFERENCES debt_payments(id) ON DELETE SET NULL;
alter table public.sms_parse_log add constraint sms_parse_log_expense_id_fkey FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE SET NULL;
alter table public.sms_parse_log add constraint sms_parse_log_income_id_fkey FOREIGN KEY (income_id) REFERENCES income_events(id) ON DELETE SET NULL;
alter table public.sms_parse_log add constraint sms_parse_log_learn_template_id_fkey FOREIGN KEY (learn_template_id) REFERENCES sms_tracking_templates_ai(id) ON DELETE SET NULL;
alter table public.sms_parse_log add constraint sms_parse_log_matched_template_id_fkey FOREIGN KEY (matched_template_id) REFERENCES sms_tracking_templates_ai(id) ON DELETE SET NULL;
alter table public.sms_parse_log add constraint sms_parse_log_paired_log_id_fkey FOREIGN KEY (paired_log_id) REFERENCES sms_parse_log(id) ON DELETE SET NULL;
alter table public.sms_parse_log add constraint sms_parse_log_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.sms_parse_log add constraint sms_parse_log_savings_transaction_id_fkey FOREIGN KEY (savings_transaction_id) REFERENCES savings_transactions(id) ON DELETE SET NULL;
alter table public.sms_parse_log add constraint sms_parse_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_sender_currency add constraint sms_sender_currency_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_stats_outbox add constraint sms_stats_outbox_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_template_hard_signals add constraint sms_template_hard_signals_template_id_fkey FOREIGN KEY (template_id) REFERENCES sms_tracking_templates_ai(id) ON DELETE CASCADE;
alter table public.sms_template_hard_signals add constraint sms_template_hard_signals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_template_signals add constraint sms_template_signals_sms_log_id_fkey FOREIGN KEY (sms_log_id) REFERENCES sms_parse_log(id) ON DELETE SET NULL;
alter table public.sms_template_signals add constraint sms_template_signals_template_id_fkey FOREIGN KEY (template_id) REFERENCES sms_tracking_templates_ai(id) ON DELETE CASCADE;
alter table public.sms_template_signals add constraint sms_template_signals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_template_users add constraint sms_template_users_template_id_fkey FOREIGN KEY (template_id) REFERENCES sms_tracking_templates_ai(id) ON DELETE CASCADE;
alter table public.sms_template_users add constraint sms_template_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.sms_tracking_templates_ai add constraint sms_tracking_templates_ai_merged_into_fkey FOREIGN KEY (merged_into) REFERENCES sms_tracking_templates_ai(id) ON DELETE SET NULL;
alter table public.sms_tracking_templates_ai add constraint sms_tracking_templates_ai_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.spark_allowances add constraint spark_allowances_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.spark_purchases add constraint spark_purchases_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.spark_spend add constraint spark_spend_allowance_id_fkey FOREIGN KEY (allowance_id) REFERENCES spark_allowances(id) ON DELETE CASCADE;
alter table public.spark_spend add constraint spark_spend_purchase_id_fkey FOREIGN KEY (purchase_id) REFERENCES spark_purchases(id) ON DELETE CASCADE;
alter table public.spark_spend add constraint spark_spend_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.subscriptions add constraint subscriptions_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL;
alter table public.subscriptions add constraint subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.support_ticket_assignees add constraint support_ticket_assignees_added_by_fkey FOREIGN KEY (added_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.support_ticket_assignees add constraint support_ticket_assignees_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES admin_staff(id) ON DELETE CASCADE;
alter table public.support_ticket_assignees add constraint support_ticket_assignees_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE;
alter table public.support_ticket_events add constraint support_ticket_events_actor_staff_id_fkey FOREIGN KEY (actor_staff_id) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.support_ticket_events add constraint support_ticket_events_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE;
alter table public.support_ticket_messages add constraint support_ticket_messages_author_staff_id_fkey FOREIGN KEY (author_staff_id) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.support_ticket_messages add constraint support_ticket_messages_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE;
alter table public.support_tickets add constraint support_tickets_assignee_id_fkey FOREIGN KEY (assignee_id) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.support_tickets add constraint support_tickets_duplicate_of_fkey FOREIGN KEY (duplicate_of) REFERENCES support_tickets(id) ON DELETE SET NULL;
alter table public.support_tickets add constraint support_tickets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.support_upload_reservations add constraint support_upload_reservations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.trial_claims add constraint trial_claims_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.trusted_devices add constraint trusted_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_devices add constraint user_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_entitlements add constraint user_entitlements_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES admin_staff(id) ON DELETE SET NULL;
alter table public.user_entitlements add constraint user_entitlements_plan_key_fkey FOREIGN KEY (plan_key) REFERENCES plans(key) ON UPDATE CASCADE;
alter table public.user_entitlements add constraint user_entitlements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_milestones add constraint user_milestones_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_settings add constraint user_settings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- private schema
create schema if not exists private;
grant usage on schema private to anon; grant usage on schema private to authenticated; grant usage on schema private to service_role;
create table private.session_second_factor (
  session_id uuid not null,
  user_id uuid not null,
  method text not null,
  verified_at timestamp with time zone default now() not null
);
create table private.referral_pepper (
  id boolean default true not null,
  pepper bytea default gen_random_bytes(32) not null
);
alter table private.session_second_factor add constraint session_second_factor_method_check CHECK ((method = ANY (ARRAY['otp'::text, 'trusted_device'::text, 'biometric'::text, 'enabled_here'::text])));
alter table private.session_second_factor add constraint session_second_factor_pkey PRIMARY KEY (session_id);
alter table private.session_second_factor add constraint session_second_factor_session_id_fkey FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE;
alter table private.session_second_factor add constraint session_second_factor_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table private.referral_pepper add constraint referral_pepper_id_check CHECK (id);
alter table private.referral_pepper add constraint referral_pepper_pkey PRIMARY KEY (id);
CREATE OR REPLACE FUNCTION private.app_client_gate()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE h jsonb; plat text; ver text; need text; raw text;
BEGIN
  raw := lower(coalesce(current_setting('request.headers', true), ''));
  IF position('x-app-platform' in raw) = 0 AND position('localhost' in raw) = 0 THEN RETURN; END IF;
  BEGIN
    h := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
    plat := lower(coalesce(h->>'x-app-platform', ''));
    ver := nullif(h->>'x-app-version', '');
    IF plat = '' THEN
      IF coalesce(h->>'origin', '') NOT IN ('https://localhost', 'capacitor://localhost') THEN RETURN; END IF;
      plat := CASE WHEN coalesce(h->>'user-agent', '') ILIKE '%android%' THEN 'android' ELSE 'ios' END;
      ver := '0.0.0';
    END IF;
    IF plat NOT IN ('ios', 'android') THEN RETURN; END IF;
    SELECT value->>plat INTO need FROM public.platform_settings WHERE key = 'min_app_version';
    IF coalesce(need, '') = '' OR NOT public.app_version_below(coalesce(ver, '0.0.0'), need) THEN RETURN; END IF;
  EXCEPTION WHEN others THEN
    RETURN;
  END;
  RAISE sqlstate 'PGRST' USING
    message = json_build_object('code', 'update_required', 'message', 'Update the buddget app to continue.', 'min_version', need)::text,
    detail = json_build_object('status', 426, 'headers', json_build_object('X-Update-Required', 'true'))::text;
END $function$
;
CREATE OR REPLACE FUNCTION private.apply_savings_tx_delta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  d_old numeric := 0;
  d_new numeric := 0;
  prev text;
BEGIN
  IF NOT private.savings_delta_enabled() THEN RETURN NULL; END IF;
  -- 'correct' rows belong to the server RPCs (absolute set); any transition touching one is not a delta.
  IF TG_OP = 'UPDATE' AND (OLD.kind = 'correct' OR NEW.kind = 'correct') THEN RETURN NULL; END IF;

  IF TG_OP IN ('UPDATE', 'DELETE') THEN d_old := private.savings_tx_signed(OLD.kind, OLD.amount, OLD.deleted_at); END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN d_new := private.savings_tx_signed(NEW.kind, NEW.amount, NEW.deleted_at); END IF;

  prev := COALESCE(current_setting('buddget.balance_writer', true), '');
  PERFORM set_config('buddget.balance_writer', '1', true);

  IF TG_OP = 'UPDATE' AND OLD.account_id = NEW.account_id THEN
    IF d_new - d_old <> 0 THEN
      UPDATE public.savings_accounts SET current_balance = current_balance + (d_new - d_old)
        WHERE id = NEW.account_id AND user_id = NEW.user_id;
    END IF;
  ELSE
    IF d_old <> 0 THEN
      UPDATE public.savings_accounts SET current_balance = current_balance - d_old
        WHERE id = OLD.account_id AND user_id = OLD.user_id;
    END IF;
    IF d_new <> 0 THEN
      UPDATE public.savings_accounts SET current_balance = current_balance + d_new
        WHERE id = NEW.account_id AND user_id = NEW.user_id;
    END IF;
  END IF;

  PERFORM set_config('buddget.balance_writer', prev, true);
  RETURN NULL;
END $function$
;
CREATE OR REPLACE FUNCTION private.assert_link_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  i int := 0;
  col text; parent text; val text; ok boolean;
  owner_id uuid := (to_jsonb(NEW) ->> CASE WHEN TG_TABLE_NAME = 'profiles' THEN 'id' ELSE 'user_id' END)::uuid;
BEGIN
  WHILE i < TG_NARGS LOOP
    col := TG_ARGV[i]; parent := TG_ARGV[i + 1];
    val := to_jsonb(NEW) ->> col;
    IF val IS NOT NULL AND val <> '' THEN
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1::uuid AND user_id = $2)', parent)
        INTO ok USING val, owner_id;
      IF NOT ok THEN
        EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1::uuid)', parent) INTO ok USING val;
        IF ok THEN
          RAISE EXCEPTION 'link %.% points at another user''s row', TG_TABLE_NAME, col USING ERRCODE = '23503';
        END IF;
      END IF;
    END IF;
    i := i + 2;
  END LOOP;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION private.db_pre_request()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
begin
  perform private.app_client_gate();
  perform private.session_live_gate();
  perform private.two_factor_gate();
end $function$
;
CREATE OR REPLACE FUNCTION private.guard_savings_balance()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- Only ordinary client roles are guarded. postgres, service_role and SECURITY DEFINER functions (current_user = owner) pass.
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.current_balance IS NOT DISTINCT FROM OLD.current_balance THEN RETURN NEW; END IF;
    IF COALESCE(current_setting('buddget.balance_writer', true), '') = '1' THEN RETURN NEW; END IF;
    IF private.savings_delta_enabled() THEN NEW.current_balance := OLD.current_balance; END IF;
  ELSIF NEW.current_balance <> 0 AND private.savings_delta_enabled() THEN
    -- The ledger rows that follow build the balance; the proposed value is dropped (see header, NEW POCKET).
    IF NOT EXISTS (SELECT 1 FROM public.savings_accounts WHERE id = NEW.id) THEN
      RAISE LOG 'savings_balance_delta: opening balance of new pocket % left to the ledger', NEW.id;
    END IF;
    NEW.current_balance := 0;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION private.guard_two_factor_flag()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  role_claim text := nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role';
begin
  if coalesce(old.two_factor_email_enabled, false) and not coalesce(new.two_factor_email_enabled, false)
     and role_claim = 'authenticated'
     and coalesce((select value->>'mode' from public.platform_settings where key = 'enforce_2fa_gate'), 'off') <> 'off'
  then
    new.two_factor_email_enabled := true;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION private.mask_email(e text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE WHEN e IS NULL THEN NULL ELSE
    left(split_part(e, '@', 1), 2) || '***@' || left(split_part(split_part(e, '@', 2), '.', 1), 2) || '***'
    || CASE WHEN position('.' IN split_part(e, '@', 2)) > 0 THEN substr(split_part(e, '@', 2), position('.' IN split_part(e, '@', 2))) ELSE '' END
  END
$function$
;
CREATE OR REPLACE FUNCTION private.pin_profile_email()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  claim_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
  auth_email text;
BEGIN
  IF claim_role IN ('authenticated', 'anon') THEN
    SELECT u.email INTO auth_email FROM auth.users u WHERE u.id = NEW.id;
    NEW.email := auth_email;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION private.reject_stale_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    if old.deleted_at is not null and new.deleted_at is not null then
      return null;
    end if;
    if old.deleted_at is null and new.deleted_at is not null then
      new.deleted_at := least(new.deleted_at, now());
    end if;
  end if;

  if old.deleted_at is not null and new.deleted_at is null
     and coalesce(auth.role(), '') = 'authenticated'
     and (new.edited_at is null or new.edited_at < old.deleted_at - interval '3 seconds') then
    new.deleted_at := old.deleted_at;
  end if;

  if new.edited_at is not distinct from old.edited_at then
    if tg_table_name = 'expenses' then
      new.server_rev := coalesce(old.server_rev, 0) + case
        when new.amount is distinct from old.amount
          or new.currency is distinct from old.currency
          or new.payment_method_id is distinct from old.payment_method_id
          or new.to_payment_method_id is distinct from old.to_payment_method_id
          or new.expense_date is distinct from old.expense_date
          or new.spend_exclusion is distinct from old.spend_exclusion
          or (new.category::text is distinct from old.category::text
              and (old.category::text in ('Savings', 'ATM Cash Withdrawal', 'Transfer', 'Currency Exchange', 'CC Payoff', 'Top up', 'Installment')
                   or new.category::text in ('Savings', 'ATM Cash Withdrawal', 'Transfer', 'Currency Exchange', 'CC Payoff', 'Top up', 'Installment')))
        then 1 else 0 end;
    elsif tg_table_name = 'income_events' then
      new.server_rev := coalesce(old.server_rev, 0) + case
        when new.amount is distinct from old.amount
          or new.currency is distinct from old.currency
          or new.payment_method_id is distinct from old.payment_method_id
          or new.received_date is distinct from old.received_date
          or new.status is distinct from old.status
        then 1 else 0 end;
    end if;
    return new;
  end if;
  new.edited_at := least(new.edited_at, now());
  if new.edited_at >= old.edited_at - interval '3 seconds' then
    new.edited_at := greatest(new.edited_at, old.edited_at);
  elsif old.deleted_at is not null and new.deleted_at is null then
    new := old;
    new.deleted_at := null;
  else
    return null;
  end if;

  if tg_table_name = 'expenses' then
    new.sms_log_id := old.sms_log_id;
    new.refunded_at := old.refunded_at;
    new.refund_kind := old.refund_kind;
    new.refund_sms_log_id := old.refund_sms_log_id;
    new.refunded_amount := old.refunded_amount;
    new.retracted_by_sms_log_id := old.retracted_by_sms_log_id;
    new.sms_flags := old.sms_flags;
    if old.retracted_by_sms_log_id is not null then
      new.deleted_at := old.deleted_at;
    end if;
    if new.server_rev is not null and new.server_rev < coalesce(old.server_rev, 0) then
      new.category := old.category;
      new.amount := old.amount;
      new.currency := old.currency;
      new.payment_method_id := old.payment_method_id;
      new.to_payment_method_id := old.to_payment_method_id;
      new.expense_date := old.expense_date;
      new.spend_exclusion := old.spend_exclusion;
    end if;
    new.server_rev := coalesce(old.server_rev, 0);
  elsif tg_table_name = 'income_events' then
    new.sms_log_id := old.sms_log_id;
    new.retracted_by_sms_log_id := old.retracted_by_sms_log_id;
    new.sms_flags := old.sms_flags;
    if old.retracted_by_sms_log_id is not null then
      new.deleted_at := old.deleted_at;
    end if;
    if new.server_rev is not null and new.server_rev < coalesce(old.server_rev, 0) then
      new.amount := old.amount;
      new.currency := old.currency;
      new.payment_method_id := old.payment_method_id;
      new.received_date := old.received_date;
      new.status := old.status;
    end if;
    new.server_rev := coalesce(old.server_rev, 0);
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION private.s3_set(p_table text, p_id uuid, p_patch jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare cols text;
begin
  select string_agg(format('%I', k), ', ') into cols from jsonb_object_keys(p_patch) k;
  if cols is null then return; end if;
  execute format('update public.%I t set (%s) = (select %s from jsonb_populate_record(null::public.%I, $2) x) where t.id = $1',
                 p_table, cols, (select string_agg(format('x.%I', k), ', ') from jsonb_object_keys(p_patch) k), p_table)
    using p_id, p_patch;
end $function$
;
CREATE OR REPLACE FUNCTION private.savings_balance_drift()
 RETURNS TABLE(id uuid, current_balance numeric, ledger_expected numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT a.id, a.current_balance, a.opening_balance + COALESCE(l.net, 0)
  FROM public.savings_accounts a
  LEFT JOIN LATERAL (
    SELECT sum(private.savings_tx_signed(t.kind, t.amount, t.deleted_at)) AS net
    FROM public.savings_transactions t WHERE t.account_id = a.id
  ) l ON true
  WHERE a.deleted_at IS NULL
    AND abs(a.current_balance - (a.opening_balance + COALESCE(l.net, 0))) > 0.00005
$function$
;
CREATE OR REPLACE FUNCTION private.savings_delta_enabled()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT COALESCE((SELECT value = 'true'::jsonb FROM public.platform_settings WHERE key = 'savings_balance_delta_enabled'), false)
$function$
;
CREATE OR REPLACE FUNCTION private.savings_tx_signed(p_kind savings_transaction_kind, p_amount numeric, p_deleted_at timestamp with time zone)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE
    WHEN p_deleted_at IS NOT NULL THEN 0
    WHEN p_kind = 'deposit' THEN p_amount
    WHEN p_kind IN ('withdraw', 'withdrawal') THEN -p_amount
    ELSE 0
  END
$function$
;
CREATE OR REPLACE FUNCTION private.session_second_factor_ok(p_sid uuid, p_mode text, p_cfg jsonb, p_claims jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  gf timestamptz := nullif(p_cfg->>'grandfather_before', '')::timestamptz;
  created timestamptz;
begin
  if p_sid is null then return false; end if;
  if gf is null then
    if p_mode = 'enforce' then return true; end if;
    gf := '-infinity';
  end if;
  select created_at into created from auth.sessions where id = p_sid;
  if created is null then return false; end if;
  if created < gf then return true; end if;
  if exists (select 1 from private.session_second_factor where session_id = p_sid) then return true; end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_claims->'amr', '[]'::jsonb)) a
    where a->>'method' in ('otp', 'magiclink', 'email/signup', 'recovery')
  ) then return true; end if;
  if coalesce((p_cfg->>'oauth_counts')::boolean, true) and exists (
    select 1 from jsonb_array_elements(coalesce(p_claims->'amr', '[]'::jsonb)) a
    where a->>'method' in ('oauth', 'id_token', 'sso/saml')
  ) then return true; end if;
  return false;
end $function$
;
CREATE OR REPLACE FUNCTION private.set_2fa_gate(p_mode text, p_only_users jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  cur jsonb; nxt jsonb;
begin
  if p_mode not in ('off', 'report', 'enforce') then raise exception 'mode must be off, report or enforce'; end if;
  select value into cur from public.platform_settings where key = 'enforce_2fa_gate';
  nxt := coalesce(cur, '{}'::jsonb) || jsonb_build_object('mode', p_mode);
  if p_only_users is null then nxt := nxt - 'only_users'; else nxt := nxt || jsonb_build_object('only_users', p_only_users); end if;
  if p_mode = 'enforce' and coalesce(cur->>'mode', 'off') <> 'enforce' then
    nxt := nxt || jsonb_build_object('grandfather_before', now());
  end if;
  insert into public.platform_settings (key, value) values ('enforce_2fa_gate', nxt)
  on conflict (key) do update set value = excluded.value, updated_at = now();
  return nxt;
end $function$
;
CREATE OR REPLACE FUNCTION private.sms_coverage_by_bank()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH base AS (
    SELECT coalesce(nullif(bank_name, ''), 'unknown') AS bank,
           count(*) AS total,
           count(*) FILTER (WHERE parse_method IN ('fully_curated', 'curated_db')) AS curated,
           count(*) FILTER (WHERE parse_method = 'template') AS template,
           count(*) FILTER (WHERE parse_method = 'ai_new') AS ai,
           count(*) FILTER (WHERE status = 'failed') AS failed
      FROM public.sms_parse_log WHERE is_duplicate = false
     GROUP BY 1
  ), top_shapes AS (
    SELECT bank, jsonb_agg(skeleton ORDER BY n DESC) AS shapes FROM (
      SELECT coalesce(nullif(l.bank_name, ''), 'unknown') AS bank, c.redacted_body AS skeleton, c.seen_count AS n,
             row_number() OVER (PARTITION BY coalesce(nullif(l.bank_name, ''), 'unknown') ORDER BY c.seen_count DESC) AS rn
        FROM public.sms_corpus c
        JOIN (SELECT DISTINCT skeleton_key, bank_name FROM public.sms_parse_log WHERE skeleton_key IS NOT NULL) l
          ON l.skeleton_key = c.skeleton_key
       WHERE c.parse_method = 'ai_new'
    ) q WHERE rn <= 5 GROUP BY bank
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'bank', b.bank, 'sender_key', b.bank, 'total', b.total, 'curated', b.curated, 'template', b.template,
           'ai', b.ai, 'failed', b.failed, 'top_unlearned', coalesce(t.shapes, '[]'::jsonb)) ORDER BY b.total DESC), '[]'::jsonb)
    FROM base b LEFT JOIN top_shapes t USING (bank)
$function$
;
CREATE OR REPLACE FUNCTION private.sms_discard_on_row_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF pg_trigger_depth() > 1 OR coalesce(current_setting('sms.discarding', true), '') = '1' THEN
    RETURN NULL;
  END IF;
  IF tg_table_name = 'expenses' THEN
    IF new.description IS NOT DISTINCT FROM 'Transfer fee' THEN
      RETURN NULL;
    END IF;
    IF new.refund_kind IS NOT DISTINCT FROM 'refunded' AND coalesce('refund_unmatched' = ANY (new.sms_flags), false) THEN
      RETURN NULL;
    END IF;
  END IF;
  UPDATE public.sms_parse_log SET discard_requested_at = now()
   WHERE id = new.sms_log_id AND user_id = new.user_id AND status IS DISTINCT FROM 'undone';
  RETURN NULL;
END $function$
;
CREATE OR REPLACE FUNCTION private.sms_discard_on_row_revive()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF coalesce(current_setting('sms.discarding', true), '') = '1' THEN
    RETURN NULL;
  END IF;
  UPDATE public.sms_parse_log SET discard_requested_at = NULL
   WHERE id = new.sms_log_id AND user_id = new.user_id AND discard_requested_at IS NOT NULL;
  RETURN NULL;
END $function$
;
CREATE OR REPLACE FUNCTION private.sms_leak_scan_ok()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce(
    (SELECT jsonb_typeof(value) = 'string' AND (value #>> '{}')::timestamptz > now() - interval '7 days'
       FROM public.platform_settings WHERE key = 'sms_leak_scan_passed_at'),
    false)
$function$
;
CREATE OR REPLACE FUNCTION private.sms_legacy_harvest_pending()
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT count(*) FROM public.sms_parse_log
   WHERE raw_body IS NOT NULL AND status <> 'processing'
     AND (learned_at IS NULL OR coalesce(masked_version, 0) < private.sms_setting_num('sms_masked_version_min', 1))
$function$
;
CREATE OR REPLACE FUNCTION private.sms_retention_preflight()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT jsonb_build_object(
    'leak_scan_ok', private.sms_leak_scan_ok(),
    'parsed_awaiting_review', (SELECT count(*) FROM public.sms_parse_log
        WHERE raw_body IS NOT NULL AND status NOT IN ('rejected', 'failed', 'processing')
          AND received_at < now() - make_interval(days => private.sms_setting_num('sms_raw_keep_days_parsed', 30)::int)
          AND NOT private.sms_review_covers(received_at)),
    'raw_rows', (SELECT count(*) FROM public.sms_parse_log WHERE raw_body IS NOT NULL),
    'parsed_due_unlearned', (SELECT count(*) FROM public.sms_parse_log
        WHERE raw_body IS NOT NULL AND status NOT IN ('rejected', 'failed', 'processing')
          AND received_at < now() - make_interval(days => private.sms_setting_num('sms_raw_keep_days_parsed', 30)::int)
          AND (learned_at IS NULL OR masked_body IS NULL
               OR coalesce(masked_version, 0) < private.sms_setting_num('sms_masked_version_min', 1))),
    'rows_masker_stale', (SELECT count(*) FROM public.sms_parse_log
        WHERE coalesce(masked_version, 0) < private.sms_setting_num('sms_masked_version_min', 1)),
    'corpus_would_drop', (SELECT count(*) FROM public.sms_corpus
        WHERE seen_count < 3 AND last_seen < now() - make_interval(days => private.sms_setting_num('sms_corpus_keep_days', 180)::int))
  )
$function$
;
CREATE OR REPLACE FUNCTION private.sms_review_covers(p_received timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.sms_pattern_reviews
                  WHERE status IN ('reviewed', 'skipped') AND period_end >= p_received::date)
$function$
;
CREATE OR REPLACE FUNCTION private.sms_review_pack(p_start date, p_end date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH shapes AS (
    SELECT c.skeleton_key, c.redacted_body AS skeleton, c.sender_key, c.parse_method AS parse_tier, c.kind, c.currency,
           c.seen_count, c.ok_count, c.first_seen, c.last_seen, c.matched_template_id IS NOT NULL AS has_template
      FROM public.sms_corpus c
     WHERE c.last_seen >= p_start::timestamptz AND c.first_seen < (p_end + 1)::timestamptz
     ORDER BY c.seen_count DESC, c.last_seen DESC
     LIMIT 500
  ), per_shape AS (
    SELECT s.skeleton_key,
           (SELECT count(*) FROM public.sms_parse_log WHERE skeleton_key = s.skeleton_key
               AND received_at >= p_start::timestamptz AND received_at < (p_end + 1)::timestamptz) AS rows_in_period,
           (SELECT coalesce(jsonb_object_agg(o.status, o.n), '{}'::jsonb) FROM (
              SELECT status, count(*) n FROM public.sms_parse_log
               WHERE skeleton_key = s.skeleton_key
                 AND received_at >= p_start::timestamptz AND received_at < (p_end + 1)::timestamptz
               GROUP BY status) o) AS outcomes,
           (SELECT coalesce(jsonb_object_agg(f.failure_code, f.n), '{}'::jsonb) FROM (
              SELECT failure_code, count(*) n FROM public.sms_parse_log
               WHERE skeleton_key = s.skeleton_key AND failure_code IS NOT NULL
                 AND received_at >= p_start::timestamptz AND received_at < (p_end + 1)::timestamptz
               GROUP BY failure_code) f) AS failure_codes,
           (SELECT count(*) FROM public.sms_parse_log WHERE skeleton_key = s.skeleton_key AND paired_log_id IS NOT NULL
               AND received_at >= p_start::timestamptz AND received_at < (p_end + 1)::timestamptz) AS paired_count,
           (SELECT count(*) FROM public.sms_corrections WHERE redacted_body = s.skeleton AND revoked_at IS NULL) AS corrected_count
      FROM shapes s
  ), unshaped AS (
    SELECT coalesce(nullif(bank_name, ''), 'unknown') AS bank, parse_method AS parse_tier, status, failure_code, count(*) AS n
      FROM public.sms_parse_log
     WHERE skeleton_key IS NULL AND received_at >= p_start::timestamptz AND received_at < (p_end + 1)::timestamptz
     GROUP BY 1, 2, 3, 4
  )
  SELECT coalesce(jsonb_agg(x.j), '[]'::jsonb) FROM (
    SELECT jsonb_build_object(
             'row_type', 'shape', 'skeleton', s.skeleton, 'sender_key', s.sender_key, 'parse_tier', s.parse_tier,
             'kind', s.kind, 'currency', s.currency, 'seen_count', s.seen_count, 'ok_count', s.ok_count,
             'first_seen', s.first_seen, 'last_seen', s.last_seen, 'has_template', s.has_template,
             'rows_in_period', p.rows_in_period, 'outcomes', p.outcomes, 'failure_codes', p.failure_codes,
             'paired_count', p.paired_count, 'corrected_count', p.corrected_count) AS j
      FROM shapes s JOIN per_shape p USING (skeleton_key)
    UNION ALL
    SELECT jsonb_build_object('row_type', 'unshaped', 'bank', bank, 'parse_tier', parse_tier, 'outcome', status,
                              'failure_code', failure_code, 'count', n)
      FROM unshaped
  ) x
$function$
;
CREATE OR REPLACE FUNCTION private.sms_setting_num(p_key text, p_default numeric)
 RETURNS numeric
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce(
    (SELECT CASE WHEN jsonb_typeof(value) = 'number' THEN (value #>> '{}')::numeric END
       FROM public.platform_settings WHERE key = p_key),
    p_default)
$function$
;
CREATE OR REPLACE FUNCTION private.stamp_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.edited_at := least(coalesce(new.edited_at, now()), now());
  new.updated_at := now();
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION private.tombstone_plan_activations()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    UPDATE public.budget_plan_activations
       SET deleted_at = NEW.deleted_at
     WHERE plan_id = NEW.id AND deleted_at IS NULL;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION private.tombstone_purge_guard(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE t
    WHEN 'savings_transactions' THEN
      'AND NOT EXISTS (SELECT 1 FROM public.expenses x WHERE x.funded_from_savings_tx_id = savings_transactions.id AND x.deleted_at IS NULL) '
      'AND NOT EXISTS (SELECT 1 FROM public.debt_payments x WHERE x.funded_from_savings_tx_id = savings_transactions.id AND x.deleted_at IS NULL)'
    WHEN 'recurring_expenses' THEN
      'AND NOT EXISTS (SELECT 1 FROM public.subscriptions x WHERE x.linked_recurring_expense_id = recurring_expenses.id AND x.deleted_at IS NULL)'
    WHEN 'debts' THEN
      'AND NOT EXISTS (SELECT 1 FROM public.debt_payments x WHERE x.debt_id = debts.id AND x.deleted_at IS NULL)'
    ELSE ''
  END
$function$
;
CREATE OR REPLACE FUNCTION private.two_factor_gate()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  cfg jsonb; mode text; claims jsonb; uid uuid; sid uuid; path text; has2fa boolean; ok boolean;
begin
  begin
    claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    if claims is null or claims->>'role' is distinct from 'authenticated' then return; end if;
    select value into cfg from public.platform_settings where key = 'enforce_2fa_gate';
    mode := coalesce(cfg->>'mode', 'off');
    if mode not in ('report', 'enforce') then return; end if;
    uid := (claims->>'sub')::uuid;
    if jsonb_typeof(cfg->'only_users') = 'array' and not ((cfg->'only_users') ? uid::text) then return; end if;
    path := coalesce(current_setting('request.path', true), '');
    if path like '%/rpc/second_factor_status' then return; end if;
    select coalesce(two_factor_email_enabled, false) into has2fa from public.user_settings where user_id = uid;
    if not coalesce(has2fa, false) then return; end if;
  exception when others then
    if coalesce(mode, 'off') = 'enforce' then raise; end if;
    return;
  end;

  begin
    sid := nullif(claims->>'session_id', '')::uuid;
    ok := private.session_second_factor_ok(sid, mode, cfg, claims);
  exception when others then
    if mode = 'enforce' then raise; end if;
    return;
  end;
  if ok then return; end if;
  if mode = 'report' then
    raise log '2fa_gate would_block user=% session=% path=%', uid, sid, path;
    return;
  end if;
  raise sqlstate 'PGRST' using
    message = json_build_object('code', 'second_factor_required', 'message', 'Verify your second factor to continue.')::text,
    detail = json_build_object('status', 403, 'headers', json_build_object('X-Second-Factor-Required', 'true'))::text;
end $function$
;
CREATE OR REPLACE FUNCTION private.validate_platform_setting()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE plat text;
BEGIN
  IF NEW.key = 'min_app_version' THEN
    IF jsonb_typeof(NEW.value) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'min_app_version must be an object';
    END IF;
    FOREACH plat IN ARRAY ARRAY['ios', 'android'] LOOP
      IF coalesce(NEW.value->>plat, '') <> '' AND NEW.value->>plat !~ '^[0-9]{1,3}(\.[0-9]{1,3}){0,2}$' THEN
        RAISE EXCEPTION 'min_app_version.% is not a version like 1.2.3', plat;
      END IF;
      IF coalesce(NEW.value->>(plat || '_url'), '') <> '' AND NEW.value->>(plat || '_url') !~* '^https://' THEN
        RAISE EXCEPTION 'min_app_version.%_url must be an https link', plat;
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION private.session_live_gate()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare claims jsonb; sid uuid; live boolean;
begin
  begin
    if current_setting('app.session_gate', true) = 'off' then return; end if;
    claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    if claims is null or claims->>'role' is distinct from 'authenticated' then return; end if;
    sid := nullif(claims->>'session_id', '')::uuid;
    if sid is null then return; end if;
    live := exists (select 1 from auth.sessions where id = sid);
  exception when others then
    return;
  end;
  if live then return; end if;
  raise sqlstate 'PGRST' using
    message = json_build_object('code', 'session_revoked', 'message', 'This session has ended. Sign in again.')::text,
    detail = json_build_object('status', 401, 'headers', json_build_object())::text;
end $function$
;
CREATE OR REPLACE FUNCTION private.assert_link_array_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  i int := 0;
  ids uuid[];
  foreign_row boolean;
begin
  while i < TG_NARGS loop
    ids := (select array_agg(v::uuid) from jsonb_array_elements_text(to_jsonb(NEW) -> TG_ARGV[i]) v);
    if ids is not null then
      execute format('select exists (select 1 from public.%I where id = any($1) and user_id <> $2)', TG_ARGV[i + 1])
        into foreign_row using ids, NEW.user_id;
      if foreign_row then
        raise exception 'link %.% points at another user''s row', TG_TABLE_NAME, TG_ARGV[i] using errcode = '23503';
      end if;
    end if;
    i := i + 2;
  end loop;
  return NEW;
end $function$
;
CREATE OR REPLACE FUNCTION private.mailbox_key(p_key text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case when nullif(p_key, '') is null then null
              when p_key like '%@%' then encode(extensions.digest(p_key, 'sha256'), 'hex') else p_key end
$function$
;
CREATE OR REPLACE FUNCTION private.net_key(p_ip text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v inet;
begin
  if nullif(btrim(coalesce(p_ip, '')), '') is null then return null; end if;
  v := btrim(p_ip)::inet;
  if family(v) = 6 and host(v) ~ '^::ffff:\d+\.\d+\.\d+\.\d+$' then v := substring(host(v) from 8)::inet; end if;
  v := network(set_masklen(v, case when family(v) = 4 then 24 else 48 end));
  return encode(extensions.hmac(convert_to(host(v), 'UTF8'), (select pepper from private.referral_pepper), 'sha256'), 'hex');
exception when others then
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION private.request_ip()
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  return nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip';
exception when others then
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION private.loyalty_cycles(p_user uuid)
 RETURNS TABLE(user_id uuid, tz text, today date, start date, prev date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select x.user_id, x.tz, x.today, s.start, (s.start - interval '1 month')::date
  from (
    select us.user_id, us.timezone tz, public.loyalty_local_day(now(), us.timezone) today, least(coalesce(us.month_start_day, 1), 28) msd
    from public.user_settings us
    where (p_user is null or us.user_id = p_user)
      and exists (select 1 from public.budget_plan_activations b where b.user_id = us.user_id and b.deleted_at is null)
  ) x
  cross join lateral (select make_date(extract(year from x.today)::int, extract(month from x.today)::int, x.msd) d) m
  cross join lateral (select case when m.d > x.today then (m.d - interval '1 month')::date else m.d end as start) s
$function$
;
CREATE OR REPLACE FUNCTION private.clamp_label_withdrawal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare bal numeric; cur_bal numeric; open_bal numeric; net numeric; prior public.savings_transactions;
begin
  if new.kind not in ('withdraw', 'withdrawal') or new.deleted_at is not null
     or new.source is null or new.source not in ('move_out', 'month_end_undo', 'release', 'spent', 'close')
     or new.payment_method_id is not null or coalesce(new.is_cash_flow, true) then
    return new;
  end if;
  select current_balance, opening_balance into cur_bal, open_bal from public.savings_accounts
    where id = new.account_id and user_id = new.user_id for update;
  if not found then return new; end if;
  select coalesce(sum(private.savings_tx_signed(t.kind, t.amount, t.deleted_at)), 0) into net
    from public.savings_transactions t where t.account_id = new.account_id;
  bal := greatest(coalesce(cur_bal, 0), coalesce(open_bal, 0) + net);
  select * into prior from public.savings_transactions where id = new.id;
  if found and prior.account_id = new.account_id then
    bal := bal - private.savings_tx_signed(prior.kind, prior.amount, prior.deleted_at);
  end if;
  if new.amount > greatest(bal, 0) then
    new.amount := greatest(bal, 0);
    new.notes := coalesce(new.notes, '') || ' (clamped)';
    new.balance_after := bal - new.amount;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION private.keep_goal_achieved()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.status = 'achieved' and new.status is distinct from 'achieved' and new.deleted_at is null
     and current_setting('buddget.month_end_undo', true) is distinct from '1' then
    new.status := old.status;
    new.achieved_at := old.achieved_at;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION private.month_boundary_after(p date, p_day integer)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_temp'
AS $function$
  select case when make_date(extract(year from p)::int, extract(month from p)::int, p_day) > p
              then make_date(extract(year from p)::int, extract(month from p)::int, p_day)
              else (make_date(extract(year from p)::int, extract(month from p)::int, p_day) + interval '1 month')::date end
$function$
;
CREATE OR REPLACE FUNCTION private.month_boundary_at_or_before(p date, p_day integer)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_temp'
AS $function$
  select case when make_date(extract(year from p)::int, extract(month from p)::int, p_day) <= p
              then make_date(extract(year from p)::int, extract(month from p)::int, p_day)
              else (make_date(extract(year from p)::int, extract(month from p)::int, p_day) - interval '1 month')::date end
$function$
;
CREATE OR REPLACE FUNCTION private.card_credit_unpair()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  update public.expenses
     set category = new.credit_pair_category::public.expense_category,
         is_debt_payment = false, linked_debt_id = null, linked_debt_payment_id = null
   where user_id = new.user_id and linked_debt_payment_id = new.id and deleted_at is null;
  return null;
end $function$
;
create view private.anon_cleanup_candidates as
 SELECT u.id,
    u.created_at,
    u.last_sign_in_at,
    (floor((EXTRACT(epoch FROM (now() - COALESCE(u.last_sign_in_at, u.created_at))) / (86400)::numeric)))::integer AS idle_days,
    d.data_rows,
    e.recent_events,
    s.recent_settings,
    ((d.data_rows > 0) OR (e.recent_events > 0) OR (s.recent_settings > 0)) AS protected,
    ((COALESCE(u.last_sign_in_at, u.created_at) < (now() - '14 days'::interval)) AND (NOT ((d.data_rows > 0) OR (e.recent_events > 0) OR (s.recent_settings > 0)))) AS would_delete
   FROM (((auth.users u
     CROSS JOIN LATERAL ( SELECT (((((((((((((((((((( SELECT count(*) AS count
                   FROM expenses x
                  WHERE (x.user_id = u.id)) + ( SELECT count(*) AS count
                   FROM income_events x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM income_sources x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM debts x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM debt_payments x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM savings_accounts x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM savings_transactions x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM savings_holdings x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM budget_plans x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM payment_methods x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM goals x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM subscriptions x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM recurring_expenses x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM recurring_debt_payments x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM recurring_savings_deposits x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM receipts x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM account_adjustments x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM buddgy_memories x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM ai_chats x
                  WHERE (x.user_id = u.id))) + ( SELECT count(*) AS count
                   FROM sms_ingest_tokens x
                  WHERE ((x.user_id = u.id) AND x.is_active))) AS data_rows) d)
     CROSS JOIN LATERAL ( SELECT count(*) AS recent_events
           FROM app_analytics_events x
          WHERE ((x.user_id = u.id) AND (x.created_at > (now() - '30 days'::interval)))) e)
     CROSS JOIN LATERAL ( SELECT (( SELECT count(*) AS count
                   FROM user_settings x
                  WHERE ((x.user_id = u.id) AND (x.updated_at > (now() - '30 days'::interval)))) + ( SELECT count(*) AS count
                   FROM profiles x
                  WHERE ((x.id = u.id) AND (x.updated_at > (now() - '30 days'::interval))))) AS recent_settings) s)
  WHERE u.is_anonymous;
revoke all on function private.tombstone_plan_activations() from public, anon, authenticated, service_role; grant execute on function private.tombstone_plan_activations() to service_role;
revoke all on function private.clamp_label_withdrawal() from public, anon, authenticated, service_role; grant execute on function private.clamp_label_withdrawal() to service_role;
revoke all on function private.stamp_insert() from public, anon, authenticated, service_role; grant execute on function private.stamp_insert() to public;
revoke all on function private.keep_goal_achieved() from public, anon, authenticated, service_role; grant execute on function private.keep_goal_achieved() to service_role;
revoke all on function private.month_boundary_after(date,integer) from public, anon, authenticated, service_role; grant execute on function private.month_boundary_after(date,integer) to service_role;
revoke all on function private.month_boundary_at_or_before(date,integer) from public, anon, authenticated, service_role; grant execute on function private.month_boundary_at_or_before(date,integer) to service_role;
revoke all on function private.reject_stale_write() from public, anon, authenticated, service_role; grant execute on function private.reject_stale_write() to public;
revoke all on function private.validate_platform_setting() from public, anon, authenticated, service_role; grant execute on function private.validate_platform_setting() to public;
revoke all on function private.card_credit_unpair() from public, anon, authenticated, service_role; grant execute on function private.card_credit_unpair() to service_role;
revoke all on function private.app_client_gate() from public, anon, authenticated, service_role; grant execute on function private.app_client_gate() to anon; grant execute on function private.app_client_gate() to authenticated; grant execute on function private.app_client_gate() to service_role;
revoke all on function private.apply_savings_tx_delta() from public, anon, authenticated, service_role;
revoke all on function private.assert_link_owner() from public, anon, authenticated, service_role;
revoke all on function private.db_pre_request() from public, anon, authenticated, service_role; grant execute on function private.db_pre_request() to public; grant execute on function private.db_pre_request() to anon; grant execute on function private.db_pre_request() to authenticated; grant execute on function private.db_pre_request() to service_role;
revoke all on function private.guard_savings_balance() from public, anon, authenticated, service_role;
revoke all on function private.guard_two_factor_flag() from public, anon, authenticated, service_role;
revoke all on function private.mask_email(text) from public, anon, authenticated, service_role;
revoke all on function private.pin_profile_email() from public, anon, authenticated, service_role;
revoke all on function private.sms_legacy_harvest_pending() from public, anon, authenticated, service_role; grant execute on function private.sms_legacy_harvest_pending() to service_role;
revoke all on function private.s3_set(text,uuid,jsonb) from public, anon, authenticated, service_role; grant execute on function private.s3_set(text,uuid,jsonb) to service_role;
revoke all on function private.savings_balance_drift() from public, anon, authenticated, service_role;
revoke all on function private.savings_delta_enabled() from public, anon, authenticated, service_role; grant execute on function private.savings_delta_enabled() to authenticated; grant execute on function private.savings_delta_enabled() to service_role;
revoke all on function private.savings_tx_signed(savings_transaction_kind,numeric,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function private.savings_tx_signed(savings_transaction_kind,numeric,timestamp with time zone) to authenticated; grant execute on function private.savings_tx_signed(savings_transaction_kind,numeric,timestamp with time zone) to service_role;
revoke all on function private.session_second_factor_ok(uuid,text,jsonb,jsonb) from public, anon, authenticated, service_role;
revoke all on function private.set_2fa_gate(text,jsonb) from public, anon, authenticated, service_role;
revoke all on function private.sms_coverage_by_bank() from public, anon, authenticated, service_role; grant execute on function private.sms_coverage_by_bank() to service_role;
revoke all on function private.sms_discard_on_row_delete() from public, anon, authenticated, service_role; grant execute on function private.sms_discard_on_row_delete() to service_role;
revoke all on function private.sms_discard_on_row_revive() from public, anon, authenticated, service_role; grant execute on function private.sms_discard_on_row_revive() to service_role;
revoke all on function private.sms_leak_scan_ok() from public, anon, authenticated, service_role; grant execute on function private.sms_leak_scan_ok() to service_role;
revoke all on function private.sms_retention_preflight() from public, anon, authenticated, service_role; grant execute on function private.sms_retention_preflight() to service_role;
revoke all on function private.sms_review_covers(timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function private.sms_review_covers(timestamp with time zone) to service_role;
revoke all on function private.sms_review_pack(date,date) from public, anon, authenticated, service_role; grant execute on function private.sms_review_pack(date,date) to service_role;
revoke all on function private.sms_setting_num(text,numeric) from public, anon, authenticated, service_role; grant execute on function private.sms_setting_num(text,numeric) to service_role;
revoke all on function private.tombstone_purge_guard(text) from public, anon, authenticated, service_role; grant execute on function private.tombstone_purge_guard(text) to service_role;
revoke all on function private.two_factor_gate() from public, anon, authenticated, service_role;
revoke all on function private.session_live_gate() from public, anon, authenticated, service_role; grant execute on function private.session_live_gate() to service_role;
revoke all on function private.assert_link_array_owner() from public, anon, authenticated, service_role; grant execute on function private.assert_link_array_owner() to service_role;
revoke all on function private.mailbox_key(text) from public, anon, authenticated, service_role; grant execute on function private.mailbox_key(text) to service_role;
revoke all on function private.net_key(text) from public, anon, authenticated, service_role; grant execute on function private.net_key(text) to service_role;
revoke all on function private.request_ip() from public, anon, authenticated, service_role; grant execute on function private.request_ip() to service_role;
revoke all on function private.loyalty_cycles(uuid) from public, anon, authenticated, service_role; grant execute on function private.loyalty_cycles(uuid) to service_role;

-- functions, views, indexes, triggers, policies, grants
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.add_debt_payment_with_expense(p_payment jsonb, p_expense jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_pay_id uuid := COALESCE((p_payment ->> 'id')::uuid, gen_random_uuid());
  v_exp_id uuid := COALESCE((p_expense ->> 'id')::uuid, gen_random_uuid());
  v_debt_id uuid := (p_payment ->> 'debt_id')::uuid;
  v_debt public.debts;
BEGIN
  SELECT * INTO v_debt FROM public.debts WHERE id = v_debt_id;
  IF v_debt IS NULL OR v_debt.user_id <> v_user THEN
    RAISE EXCEPTION 'Debt not found or not owned by caller';
  END IF;
  PERFORM public.assert_payment_method_owned(NULLIF(p_payment ->> 'payment_method_id','')::uuid, v_user);
  PERFORM public.assert_payment_method_owned(NULLIF(p_expense ->> 'payment_method_id','')::uuid, v_user);

  INSERT INTO public.debt_payments (
    id, user_id, debt_id, payment_method_id, amount, currency, payment_date, notes
  ) VALUES (
    v_pay_id, v_user, v_debt_id,
    NULLIF(p_payment ->> 'payment_method_id','')::uuid,
    (p_payment ->> 'amount')::numeric,
    (p_payment ->> 'currency')::public.currency_code,
    COALESCE((p_payment ->> 'payment_date')::date, CURRENT_DATE),
    p_payment ->> 'notes'
  );

  INSERT INTO public.expenses (
    id, user_id, description, category, amount, currency, expense_date,
    payment_method_id, linked_debt_payment_id, is_debt_payment, notes
  ) VALUES (
    v_exp_id, v_user,
    COALESCE(p_expense ->> 'description', 'Debt payment: ' || v_debt.name),
    'Debt'::public.expense_category,
    (p_expense ->> 'amount')::numeric,
    (p_expense ->> 'currency')::public.currency_code,
    COALESCE((p_expense ->> 'expense_date')::date, CURRENT_DATE),
    NULLIF(p_expense ->> 'payment_method_id','')::uuid,
    v_pay_id,
    true,
    p_expense ->> 'notes'
  );

  RETURN jsonb_build_object('debt_payment_id', v_pay_id, 'expense_id', v_exp_id);
END $function$
;
CREATE OR REPLACE FUNCTION public.add_income_with_debt(p_income jsonb, p_debt jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_income_id uuid := COALESCE((p_income ->> 'id')::uuid, gen_random_uuid());
  v_debt_id uuid := COALESCE((p_debt ->> 'id')::uuid, gen_random_uuid());
BEGIN
  PERFORM public.assert_payment_method_owned(NULLIF(p_income ->> 'payment_method_id','')::uuid, v_user);
  PERFORM public.assert_debt_owned(NULLIF(p_debt ->> 'linked_credit_card_debt_id','')::uuid, v_user);

  INSERT INTO public.debts (
    id, user_id, name, description, debt_type, direction,
    amount, currency, starting_balance, interest_free,
    person, relationship, creditor,
    installment_count, installment_frequency, installment_start_date,
    installment_provider, linked_credit_card_debt_id,
    received_via, gold_karat, is_gold, notes
  ) VALUES (
    v_debt_id, v_user,
    p_debt ->> 'name',
    p_debt ->> 'description',
    COALESCE(p_debt ->> 'debt_type', 'personal')::public.debt_kind,
    COALESCE(p_debt ->> 'direction', 'i_owe')::public.debt_direction,
    (p_debt ->> 'amount')::numeric,
    (p_debt ->> 'currency')::public.currency_code,
    NULLIF(p_debt ->> 'starting_balance','')::numeric,
    COALESCE((p_debt ->> 'interest_free')::boolean, true),
    p_debt ->> 'person',
    p_debt ->> 'relationship',
    p_debt ->> 'creditor',
    NULLIF(p_debt ->> 'installment_count','')::int,
    NULLIF(p_debt ->> 'installment_frequency','')::public.recurring_frequency,
    NULLIF(p_debt ->> 'installment_start_date','')::date,
    NULLIF(p_debt ->> 'installment_provider','')::public.installment_provider,
    NULLIF(p_debt ->> 'linked_credit_card_debt_id','')::uuid,
    NULLIF(p_debt ->> 'received_via','')::public.debt_received_via,
    NULLIF(p_debt ->> 'gold_karat','')::public.gold_karat,
    COALESCE((p_debt ->> 'is_gold')::boolean, false),
    p_debt ->> 'notes'
  );

  INSERT INTO public.income_sources (
    id, user_id, name, source_type, amount, currency,
    is_recurring, recurring_frequency, day_of_month, notes, payment_method_id
  ) VALUES (
    v_income_id, v_user,
    p_income ->> 'name',
    COALESCE(p_income ->> 'source_type', 'debt')::public.income_source_type,
    (p_income ->> 'amount')::numeric,
    (p_income ->> 'currency')::public.currency_code,
    COALESCE((p_income ->> 'is_recurring')::boolean, false),
    NULLIF(p_income ->> 'recurring_frequency','')::public.recurring_frequency,
    NULLIF(p_income ->> 'day_of_month','')::int,
    p_income ->> 'notes',
    NULLIF(p_income ->> 'payment_method_id','')::uuid
  );

  UPDATE public.user_settings SET no_income_declared = false WHERE user_id = v_user;

  RETURN jsonb_build_object('income_id', v_income_id, 'debt_id', v_debt_id);
END $function$
;
CREATE OR REPLACE FUNCTION public.add_sms_debt_payment_with_expense(p_user_id uuid, p_sms_log_id uuid, p_payment jsonb, p_expense jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_debt public.debts;
  v_debt_id uuid := (p_payment ->> 'debt_id')::uuid;
  v_pay_id uuid; v_exp_id uuid;
  v_pay_existed boolean := false; v_exp_existed boolean := false;
  v_new numeric := coalesce((p_payment ->> 'amount_in_debt_unit')::numeric, (p_payment ->> 'amount')::numeric);
  v_total numeric; v_paid numeric; v_cleared boolean := false;
  v_pay_date date := coalesce((p_payment ->> 'payment_date')::date, CURRENT_DATE);
BEGIN
  IF p_user_id IS NULL OR p_sms_log_id IS NULL THEN
    RAISE EXCEPTION 'user and sms log are required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.sms_parse_log WHERE id = p_sms_log_id AND user_id = p_user_id) THEN
    RAISE EXCEPTION 'sms log not found or not owned';
  END IF;

  SELECT * INTO v_debt FROM public.debts WHERE id = v_debt_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR v_debt.user_id <> p_user_id THEN
    RAISE EXCEPTION 'Debt not found or not owned by user';
  END IF;
  PERFORM public.assert_payment_method_owned(NULLIF(p_payment ->> 'payment_method_id', '')::uuid, p_user_id);
  PERFORM public.assert_payment_method_owned(NULLIF(p_expense ->> 'payment_method_id', '')::uuid, p_user_id);

  SELECT id INTO v_pay_id FROM public.debt_payments
   WHERE sms_log_id = p_sms_log_id AND user_id = p_user_id AND deleted_at IS NULL;
  v_pay_existed := v_pay_id IS NOT NULL;
  SELECT id INTO v_exp_id FROM public.expenses
   WHERE sms_log_id = p_sms_log_id AND user_id = p_user_id AND deleted_at IS NULL AND description IS DISTINCT FROM 'Transfer fee';
  v_exp_existed := v_exp_id IS NOT NULL;

  IF NOT v_pay_existed THEN
    IF v_debt.debt_type <> 'credit_card' THEN
      v_total := coalesce(v_debt.starting_balance, v_debt.amount);
      SELECT coalesce(sum(coalesce(amount_in_debt_unit, amount)), 0) INTO v_paid
        FROM public.debt_payments WHERE debt_id = v_debt_id AND deleted_at IS NULL;
      IF v_total IS NOT NULL AND v_total > 0 AND v_paid + v_new > v_total + 0.01 THEN
        RETURN jsonb_build_object('outcome', 'overpay', 'remaining', greatest(v_total - v_paid, 0));
      END IF;
    END IF;

    v_pay_id := coalesce(NULLIF(p_payment ->> 'id', '')::uuid, gen_random_uuid());
    INSERT INTO public.debt_payments (
      id, user_id, debt_id, payment_method_id, amount, currency, payment_date, occurred_at, notes,
      amount_in_debt_unit, original_amount, original_currency, amount_in_base, rate_at_entry, sms_log_id
    ) VALUES (
      v_pay_id, p_user_id, v_debt_id, NULLIF(p_payment ->> 'payment_method_id', '')::uuid,
      (p_payment ->> 'amount')::numeric, (p_payment ->> 'currency')::public.currency_code, v_pay_date,
      NULLIF(p_payment ->> 'occurred_at', '')::timestamptz, p_payment ->> 'notes',
      (p_payment ->> 'amount_in_debt_unit')::numeric, (p_payment ->> 'original_amount')::numeric,
      NULLIF(p_payment ->> 'original_currency', '')::public.currency_code,
      (p_payment ->> 'amount_in_base')::numeric, (p_payment ->> 'rate_at_entry')::numeric, p_sms_log_id
    );
  END IF;

  IF NOT v_exp_existed THEN
    v_exp_id := coalesce(NULLIF(p_expense ->> 'id', '')::uuid, gen_random_uuid());
    INSERT INTO public.expenses (
      id, user_id, description, category, amount, currency, expense_date, occurred_at, payment_method_id,
      is_debt_payment, linked_debt_id, linked_debt_payment_id, notes, sms_log_id
    ) VALUES (
      v_exp_id, p_user_id,
      coalesce(p_expense ->> 'description', 'Debt payment: ' || v_debt.name),
      (p_expense ->> 'category')::public.expense_category,
      (p_expense ->> 'amount')::numeric, (p_expense ->> 'currency')::public.currency_code,
      coalesce((p_expense ->> 'expense_date')::date, v_pay_date),
      NULLIF(p_expense ->> 'occurred_at', '')::timestamptz,
      NULLIF(p_expense ->> 'payment_method_id', '')::uuid,
      true, v_debt_id, v_pay_id, p_expense ->> 'notes', p_sms_log_id
    );
  END IF;

  IF v_debt.debt_type <> 'credit_card' AND v_debt.status = 'active' THEN
    v_total := coalesce(v_debt.starting_balance, v_debt.amount);
    SELECT coalesce(sum(coalesce(amount_in_debt_unit, amount)), 0) INTO v_paid
      FROM public.debt_payments WHERE debt_id = v_debt_id AND deleted_at IS NULL;
    IF v_total IS NOT NULL AND v_total > 0 AND v_paid >= v_total - 0.005 THEN
      UPDATE public.debts SET status = 'cleared', cleared_at = v_pay_date::timestamptz, updated_at = now()
       WHERE id = v_debt_id;
      v_cleared := true;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'outcome', CASE WHEN v_pay_existed AND v_exp_existed THEN 'replayed' ELSE 'created' END,
    'debt_payment_id', v_pay_id, 'expense_id', v_exp_id, 'debt_cleared', v_cleared);
END $function$
;
CREATE OR REPLACE FUNCTION public.add_subscription_with_recurring_expense(p_subscription jsonb, p_recurring_expense jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_sub_id uuid := COALESCE((p_subscription ->> 'id')::uuid, gen_random_uuid());
  v_re_id uuid := COALESCE((p_recurring_expense ->> 'id')::uuid, gen_random_uuid());
BEGIN
  PERFORM public.assert_payment_method_owned(NULLIF(p_subscription ->> 'payment_method_id','')::uuid, v_user);
  PERFORM public.assert_payment_method_owned(NULLIF(p_recurring_expense ->> 'payment_method_id','')::uuid, v_user);

  INSERT INTO public.recurring_expenses (
    id, user_id, description, category, amount, currency, frequency, day_of_month,
    next_due_date, is_active, payment_method_id, linked_subscription_id, notes
  ) VALUES (
    v_re_id, v_user,
    p_recurring_expense ->> 'description',
    COALESCE(p_recurring_expense ->> 'category', 'Enjoyment')::public.expense_category,
    (p_recurring_expense ->> 'amount')::numeric,
    (p_recurring_expense ->> 'currency')::public.currency_code,
    COALESCE(p_recurring_expense ->> 'frequency', 'monthly')::public.recurring_frequency,
    NULLIF(p_recurring_expense ->> 'day_of_month','')::int,
    NULLIF(p_recurring_expense ->> 'next_due_date','')::date,
    COALESCE((p_recurring_expense ->> 'is_active')::boolean, true),
    NULLIF(p_recurring_expense ->> 'payment_method_id','')::uuid,
    v_sub_id,
    p_recurring_expense ->> 'notes'
  );

  INSERT INTO public.subscriptions (
    id, user_id, name, brand_key, plan_name, amount, currency,
    billing_cycle, billing_day, start_date, next_billing_date,
    payment_method_id, expense_category, linked_recurring_expense_id,
    status, notes
  ) VALUES (
    v_sub_id, v_user,
    p_subscription ->> 'name',
    p_subscription ->> 'brand_key',
    p_subscription ->> 'plan_name',
    (p_subscription ->> 'amount')::numeric,
    (p_subscription ->> 'currency')::public.currency_code,
    COALESCE(p_subscription ->> 'billing_cycle', 'monthly')::public.subscription_billing_cycle,
    COALESCE((p_subscription ->> 'billing_day')::int, 1),
    COALESCE((p_subscription ->> 'start_date')::date, CURRENT_DATE),
    NULLIF(p_subscription ->> 'next_billing_date','')::date,
    NULLIF(p_subscription ->> 'payment_method_id','')::uuid,
    COALESCE(p_subscription ->> 'expense_category', 'Enjoyment')::public.expense_category,
    v_re_id,
    COALESCE(p_subscription ->> 'status', 'active')::public.subscription_status,
    p_subscription ->> 'notes'
  );

  RETURN jsonb_build_object('subscription_id', v_sub_id, 'recurring_expense_id', v_re_id);
END $function$
;
CREATE OR REPLACE FUNCTION public.adjust_pocket_balance(p_user uuid, p_pocket uuid, p_delta numeric, p_kind savings_transaction_kind, p_group uuid, p_payment_method uuid DEFAULT NULL::uuid, p_date date DEFAULT CURRENT_DATE, p_note text DEFAULT NULL::text, p_source text DEFAULT 'server'::text)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE bal numeric; cur currency_code;
BEGIN
  IF p_group IS NOT NULL THEN
    -- Serialise concurrent runs of the same (pocket, group) key; the unique index is the backstop.
    PERFORM pg_advisory_xact_lock(hashtextextended(p_pocket::text || ':' || p_group::text, 0));
    -- Tombstones count: a move the user deleted is not re-posted by a cron retry.
    SELECT balance_after INTO bal FROM savings_transactions
      WHERE user_id = p_user AND account_id = p_pocket AND transfer_group_id = p_group
      ORDER BY (deleted_at IS NOT NULL), created_at LIMIT 1;
    IF FOUND THEN RETURN bal; END IF;
  END IF;
  IF p_payment_method IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM payment_methods WHERE id = p_payment_method AND user_id = p_user
  ) THEN RAISE EXCEPTION 'payment method not owned'; END IF;
  IF p_delta = 0 THEN
    SELECT current_balance INTO bal FROM savings_accounts WHERE id = p_pocket AND user_id = p_user AND deleted_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'pocket not found'; END IF;
    RETURN bal;
  END IF;
  IF private.savings_delta_enabled() AND p_kind IN ('deposit', 'withdraw', 'withdrawal') THEN
    -- Delta mode: this function only writes the ledger row; trg_savings_tx_delta moves the balance (exactly once).
    IF (p_kind = 'deposit') <> (p_delta > 0) THEN RAISE EXCEPTION 'delta sign does not match kind %', p_kind; END IF;
    SELECT current_balance, currency INTO bal, cur FROM savings_accounts
      WHERE id = p_pocket AND user_id = p_user AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'pocket not found'; END IF;
    bal := COALESCE(bal, 0) + p_delta;
    IF p_delta < 0 AND bal < 0 THEN RAISE EXCEPTION 'insufficient pocket balance'; END IF;
    INSERT INTO savings_transactions (user_id, account_id, kind, amount, currency, balance_after, transaction_date, notes, transfer_group_id, payment_method_id, occurred_at, source)
      VALUES (p_user, p_pocket, p_kind, abs(p_delta), cur, bal, p_date, p_note, p_group, p_payment_method, now(), p_source);
    RETURN bal;
  END IF;
  UPDATE savings_accounts SET current_balance = COALESCE(current_balance, 0) + p_delta
    WHERE id = p_pocket AND user_id = p_user AND deleted_at IS NULL
    RETURNING current_balance, currency INTO bal, cur;
  IF NOT FOUND THEN RAISE EXCEPTION 'pocket not found'; END IF;
  IF p_delta < 0 AND bal < 0 THEN RAISE EXCEPTION 'insufficient pocket balance'; END IF;
  INSERT INTO savings_transactions (user_id, account_id, kind, amount, currency, balance_after, transaction_date, notes, transfer_group_id, payment_method_id, occurred_at, source)
    VALUES (p_user, p_pocket, p_kind, abs(p_delta), cur, bal, p_date, p_note, p_group, p_payment_method, now(), p_source);
  RETURN bal;
END $function$
;
CREATE OR REPLACE FUNCTION public.admin_activity_series(p_days integer DEFAULT 30)
 RETURNS TABLE(day date, active_users integer, sessions integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH w AS (SELECT LEAST(GREATEST(p_days, 1), 365) AS n)
  SELECT d::date, COALESCE(a.users, 0)::integer, COALESCE(a.sessions, 0)::integer
  FROM w, generate_series((current_date - (w.n - 1))::timestamp, current_date::timestamp, interval '1 day') d
  LEFT JOIN (
    SELECT v.day, count(DISTINCT v.user_id) AS users, sum(v.sessions) AS sessions
    FROM app_activity_days v, w WHERE v.day >= current_date - (w.n - 1) GROUP BY 1
  ) a ON a.day = d::date
  ORDER BY 1;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_adjust_loyalty_points(p_user uuid, p_delta integer, p_reason text, p_actor uuid)
 RETURNS TABLE(balance integer, tier text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_balance integer;
begin
  insert into public.loyalty_accounts (user_id) values (p_user) on conflict (user_id) do nothing;
  select points_balance + p_delta into v_balance from public.loyalty_accounts where user_id = p_user for update;
  if v_balance < 0 then raise exception 'insufficient_points'; end if;
  update public.loyalty_accounts set points_balance = v_balance, lifetime_points = lifetime_points + greatest(p_delta, 0), updated_at = now() where user_id = p_user;
  insert into public.loyalty_ledger (user_id, delta, reason, actor_id) values (p_user, p_delta, left(p_reason, 200), p_actor);
  return query select v_balance, public.loyalty_refresh_tier(p_user);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_ai_cost_daily(p_days integer DEFAULT 30)
 RETURNS TABLE(day date, model text, feature text, calls bigint, in_tokens bigint, out_tokens bigint, cost_usd_micro bigint, active_users bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select (created_at at time zone 'UTC')::date, model, feature, count(*), sum(in_tokens)::bigint, sum(out_tokens)::bigint,
         coalesce(sum(cost_usd_micro), 0)::bigint, count(distinct user_id)
  from ai_usage_events
  where created_at >= now() - make_interval(days => least(greatest(p_days, 1), 90))
  group by 1, 2, 3 order by 1 desc, 7 desc
$function$
;
CREATE OR REPLACE FUNCTION public.admin_audit_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN RAISE EXCEPTION 'The audit log is append-only'; END $function$
;
CREATE OR REPLACE FUNCTION public.admin_billing_counts(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'trialsPerDay', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'count', granted) order by day desc) from public.admin_trial_grants_daily(p_days)), '[]'::jsonb),
    'paywallViewsPerDay', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'count', c) order by d desc) from (select (viewed_at at time zone 'UTC')::date d, count(*) c from public.paywall_views where viewed_at >= now() - make_interval(days => greatest(p_days, 1)) group by 1) q), '[]'::jsonb),
    'paywallViewsByCountry', coalesce((select jsonb_agg(jsonb_build_object('country', coalesce(country, 'unknown'), 'count', c) order by c desc) from (select country, count(*) c from public.paywall_views where viewed_at >= now() - make_interval(days => greatest(p_days, 1)) group by 1) q), '[]'::jsonb)
  )
$function$
;
CREATE OR REPLACE FUNCTION public.admin_email_status_counts(p_template text DEFAULT NULL::text, p_locale text DEFAULT NULL::text, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone, p_q text DEFAULT NULL::text)
 RETURNS TABLE(status text, n integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT status, count(*)::int FROM email_log
   WHERE (p_template IS NULL OR template_key = p_template) AND (p_locale IS NULL OR locale = p_locale)
     AND (p_from IS NULL OR created_at >= p_from) AND (p_to IS NULL OR created_at <= p_to)
     AND (p_q IS NULL OR to_email ILIKE '%' || p_q || '%')
   GROUP BY 1;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_entitlement_counts()
 RETURNS TABLE(plan_key text, status text, n integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT plan_key, status, count(*)::int FROM user_entitlements GROUP BY 1, 2;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_feature_adoption()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
  SELECT jsonb_build_object(
    'total_users',   (SELECT count(*) FROM auth.users),
    'expenses',      (SELECT count(DISTINCT user_id) FROM expenses WHERE deleted_at IS NULL),
    'income',        (SELECT count(DISTINCT user_id) FROM income_sources WHERE deleted_at IS NULL),
    'budgets',       (SELECT count(DISTINCT user_id) FROM budget_plans WHERE deleted_at IS NULL),
    'debts',         (SELECT count(DISTINCT user_id) FROM debts WHERE deleted_at IS NULL),
    'subscriptions', (SELECT count(DISTINCT user_id) FROM subscriptions WHERE deleted_at IS NULL),
    'goals',         (SELECT count(DISTINCT user_id) FROM goals WHERE deleted_at IS NULL),
    'savings',       (SELECT count(DISTINCT user_id) FROM savings_accounts WHERE deleted_at IS NULL),
    'receipts',      (SELECT count(DISTINCT user_id) FROM receipts WHERE deleted_at IS NULL),
    'sms',           (SELECT count(DISTINCT user_id) FROM sms_parse_log WHERE parsed_ok),
    'push',          (SELECT count(DISTINCT user_id) FROM push_tokens),
    'biometric',     (SELECT count(DISTINCT user_id) FROM biometric_devices),
    'two_factor',    (SELECT count(*) FROM user_settings WHERE two_factor_email_enabled),
    'ai_enabled',    (SELECT count(*) FROM user_settings WHERE enable_ai)
  );
$function$
;
CREATE OR REPLACE FUNCTION public.admin_founder_candidates()
 RETURNS TABLE(user_id uuid, qualified_at timestamp with time zone, proposed_at timestamp with time zone, provider text, account_created timestamp with time zone, action_days integer, record_count integer, sms_on boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select c.user_id, c.qualified_at, c.proposed_at,
         coalesce(u.raw_app_meta_data ->> 'provider', 'unknown'),
         u.created_at,
         (select count(distinct a.day)::integer from public.loyalty_action_days a where a.user_id = c.user_id),
         (select count(*)::integer from public.loyalty_action_days a where a.user_id = c.user_id and a.source in ('expense', 'income', 'savings', 'sms_confirmed')),
         coalesce((select us.sms_tracking_enabled from public.user_settings us where us.user_id = c.user_id), false)
  from public.founder_candidates c join auth.users u on u.id = c.user_id
  where c.decision is null
  order by c.qualified_at, u.created_at
$function$
;
CREATE OR REPLACE FUNCTION public.admin_funnel(p_days integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH base AS (
    SELECT user_id FROM user_milestones
    WHERE milestone = 'signed_up' AND (p_days IS NULL OR first_at >= now() - make_interval(days => LEAST(GREATEST(p_days, 1), 365)))
  ), steps(ord, milestone) AS (
    VALUES (1, 'signed_up'), (2, 'onboarding_done'), (3, 'first_account'), (4, 'first_income'), (5, 'first_expense'),
           (6, 'sms_enabled'), (7, 'budget_created'), (8, 'goal_created')
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'milestone', s.milestone,
    'users', (SELECT count(*) FROM user_milestones m JOIN base b ON b.user_id = m.user_id WHERE m.milestone = s.milestone)
  ) ORDER BY s.ord), '[]'::jsonb) FROM steps s
$function$
;
CREATE OR REPLACE FUNCTION public.admin_granted_users(p_staff uuid, p_users uuid[])
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT u FROM unnest(p_users) AS u WHERE public.admin_has_grant(p_staff, u, 'financial');
$function$
;
CREATE OR REPLACE FUNCTION public.admin_guard_owner()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.role_key = 'owner' THEN RAISE EXCEPTION 'The owner account cannot be removed'; END IF;
    RETURN OLD;
  END IF;
  IF NEW.role_key = 'owner' AND lower(NEW.email) <> 'm.mousaofficial@gmail.com' THEN
    RAISE EXCEPTION 'Only m.mousaofficial@gmail.com can hold the owner role';
  END IF;
  IF TG_OP = 'INSERT' AND NEW.role_key = 'owner' AND NEW.denied_permissions <> '{}' THEN
    RAISE EXCEPTION 'The owner account is immutable';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.role_key = 'owner' THEN
    IF NEW.role_key <> 'owner' OR NEW.status <> 'active' OR lower(NEW.email) <> lower(OLD.email)
       OR NEW.extra_permissions <> OLD.extra_permissions
       OR NEW.denied_permissions <> OLD.denied_permissions
       OR (OLD.user_id IS NOT NULL AND NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
      RAISE EXCEPTION 'The owner account is immutable';
    END IF;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.admin_guard_system_roles()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_system THEN RAISE EXCEPTION 'System roles cannot be deleted'; END IF;
    RETURN OLD;
  END IF;
  IF OLD.key = 'owner' THEN RAISE EXCEPTION 'The owner role is immutable'; END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.admin_has_grant(p_staff uuid, p_user uuid, p_scope text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (SELECT 1 FROM admin_staff s WHERE s.id = p_staff AND s.role_key = 'owner' AND s.status = 'active')
      OR (
        NOT EXISTS (SELECT 1 FROM admin_financial_exclusions x WHERE x.user_id = p_user)
        AND EXISTS (
          SELECT 1 FROM admin_access_grants g
          JOIN admin_staff a ON a.id = g.approved_by AND a.role_key = 'owner'
          JOIN admin_staff me ON me.id = g.staff_id AND me.status = 'active'
          WHERE g.staff_id = p_staff AND g.target_user_id = p_user AND g.scope = p_scope
            AND g.approved_at IS NOT NULL AND g.revoked_at IS NULL AND g.denied_at IS NULL
            AND (g.expires_at IS NULL AND g.mode = 'permanent' OR g.expires_at > now())
        )
      );
$function$
;
CREATE OR REPLACE FUNCTION public.admin_loyalty_summary()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT jsonb_build_object(
    'by_tier', COALESCE((SELECT jsonb_object_agg(t, c) FROM (SELECT COALESCE(tier_key, 'none') AS t, count(*)::int AS c FROM loyalty_accounts GROUP BY 1) x), '{}'::jsonb),
    'members', (SELECT count(*) FROM loyalty_accounts),
    'outstanding', COALESCE((SELECT sum(points_balance) FROM loyalty_accounts), 0));
$function$
;
CREATE OR REPLACE FUNCTION public.admin_onboarding_funnel(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH ev AS (
    SELECT user_id, event_type, metadata
    FROM app_analytics_events
    WHERE event_type LIKE 'onboarding\_%' AND created_at > now() - make_interval(days => GREATEST(1, LEAST(p_days, 180)))
  )
  SELECT jsonb_build_object(
    'started',   (SELECT count(DISTINCT user_id) FROM ev WHERE event_type = 'onboarding_started'),
    'completed', (SELECT count(DISTINCT user_id) FROM ev WHERE event_type = 'onboarding_completed'),
    'left',      (SELECT count(DISTINCT user_id) FROM ev WHERE event_type = 'onboarding_skipped'),
    'steps', (SELECT COALESCE(jsonb_agg(jsonb_build_object('step', step, 'viewed', viewed, 'completed', done) ORDER BY ord), '[]'::jsonb)
              FROM (
                SELECT s.step, s.ord,
                       (SELECT count(DISTINCT user_id) FROM ev WHERE event_type = 'onboarding_step_view'     AND metadata->>'step' = s.step) AS viewed,
                       (SELECT count(DISTINCT user_id) FROM ev WHERE event_type = 'onboarding_step_complete' AND metadata->>'step' = s.step) AS done
                FROM (VALUES ('about', 1), ('goals', 2), ('accounts', 3), ('income', 4), ('automate', 5), ('budget', 6)) AS s(step, ord)
              ) x),
    'permissions', (SELECT COALESCE(jsonb_agg(jsonb_build_object('kind', kind, 'granted', granted, 'users', n)), '[]'::jsonb)
                    FROM (SELECT metadata->>'kind' AS kind, CASE WHEN metadata->>'granted' IN ('true', 'false') THEN (metadata->>'granted')::boolean END AS granted, count(DISTINCT user_id) AS n
                          FROM ev WHERE event_type = 'onboarding_permission' GROUP BY 1, 2) p)
  );
$function$
;
CREATE OR REPLACE FUNCTION public.admin_overview()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
  SELECT jsonb_build_object(
    'users_total',  (SELECT count(*) FROM auth.users),
    'users_new_7d', (SELECT count(*) FROM auth.users WHERE created_at > now() - interval '7 days'),
    'users_prev_7d',(SELECT count(*) FROM auth.users WHERE created_at BETWEEN now() - interval '14 days' AND now() - interval '7 days'),
    'users_new_30d',(SELECT count(*) FROM auth.users WHERE created_at > now() - interval '30 days'),
    'users_banned', (SELECT count(*) FROM auth.users WHERE banned_until IS NOT NULL AND banned_until > now()),
    'dau', (SELECT count(DISTINCT user_id) FROM app_activity_days WHERE day >= current_date),
    'wau', (SELECT count(DISTINCT user_id) FROM app_activity_days WHERE day >= current_date - 6),
    'mau', (SELECT count(DISTINCT user_id) FROM app_activity_days WHERE day >= current_date - 29),
    'expenses_total',    (SELECT count(*) FROM expenses WHERE deleted_at IS NULL),
    'expenses_7d',       (SELECT count(*) FROM expenses WHERE deleted_at IS NULL AND created_at > now() - interval '7 days'),
    'sms_enabled_users', (SELECT count(*) FROM user_settings WHERE sms_tracking_enabled),
    'push_devices',      (SELECT count(*) FROM push_tokens),
    'platforms', (SELECT COALESCE(jsonb_object_agg(platform, c), '{}'::jsonb)
                  FROM (SELECT COALESCE(platform, 'unknown') AS platform, count(DISTINCT user_id) AS c FROM push_tokens GROUP BY 1) x),
    'sms_24h', (SELECT jsonb_build_object(
                  'total', count(*), 'parsed', count(*) FILTER (WHERE parsed_ok),
                  'failed', count(*) FILTER (WHERE status IN ('failed', 'add_failed')),
                  'rejected', count(*) FILTER (WHERE status = 'rejected'),
                  'pending', count(*) FILTER (WHERE status = 'processing'))
                FROM sms_parse_log WHERE received_at > now() - interval '1 day'),
    'sms_7d', (SELECT jsonb_build_object(
                  'total', count(*), 'parsed', count(*) FILTER (WHERE parsed_ok),
                  'failed', count(*) FILTER (WHERE status IN ('failed', 'add_failed')))
                FROM sms_parse_log WHERE received_at > now() - interval '7 days'),
    'tickets', (SELECT jsonb_build_object(
                  'open', count(*) FILTER (WHERE status = 'open'), 'pending', count(*) FILTER (WHERE status = 'pending'),
                  'urgent', count(*) FILTER (WHERE status IN ('open', 'pending') AND priority = 'urgent'),
                  'unassigned', count(*) FILTER (WHERE status IN ('open', 'pending') AND assignee_id IS NULL))
                FROM support_tickets),
    'plans', (SELECT COALESCE(jsonb_agg(jsonb_build_object('plan', plan_key, 'status', status, 'users', c)), '[]'::jsonb)
              FROM (SELECT plan_key, status, count(*) AS c FROM user_entitlements GROUP BY 1, 2) p)
  );
$function$
;
CREATE OR REPLACE FUNCTION public.admin_push_platform_counts()
 RETURNS TABLE(platform text, n integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(platform, 'unknown'), count(*)::int FROM push_tokens GROUP BY 1;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rate_hit(p_key text, p_window_seconds integer, p_max_hits integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_bucket timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into public.api_rate_limits(key, window_start, hits) values (p_key, v_bucket, 1)
  on conflict (key, window_start) do update set hits = api_rate_limits.hits + 1 returning hits into v_hits;
  return v_hits <= p_max_hits;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_refresh_metrics()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
  INSERT INTO admin_metrics_cache (key, value) VALUES
    ('overview', admin_overview()),
    ('feature_adoption', admin_feature_adoption()),
    ('sms_health_7', admin_sms_health(7)),
    ('retention_10', admin_retention(10)),
    ('signup_series_30', COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM admin_signup_series(30) s), '[]'::jsonb)),
    ('activity_series_30', COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM admin_activity_series(30) s), '[]'::jsonb)),
    ('funnel_30', admin_funnel(30)),
    ('retention_days', admin_retention_days(90))
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, computed_at = now();
  DELETE FROM admin_metrics_cache WHERE key IN ('retention_8', 'funnel_all');
END $function$
;
CREATE OR REPLACE FUNCTION public.admin_refresh_metrics_if_stale(p_max_age interval DEFAULT '00:15:00'::interval)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('admin_refresh_metrics')) THEN RETURN false; END IF;
  IF (SELECT count(*) FROM admin_metrics_cache WHERE computed_at > now() - p_max_age) >= 8 THEN RETURN false; END IF;
  PERFORM public.admin_refresh_metrics();
  RETURN true;
END $function$
;
CREATE OR REPLACE FUNCTION public.admin_retention(p_weeks integer DEFAULT 8)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
  WITH w AS (SELECT LEAST(GREATEST(p_weeks, 2), 26) AS n),
  cohorts AS (
    SELECT date_trunc('week', now() - (g || ' weeks')::interval)::date AS cohort_week
    FROM w, generate_series(0, w.n - 1) g
  ), members AS (
    SELECT u.id, date_trunc('week', u.created_at)::date AS cohort_week
    FROM auth.users u WHERE u.created_at >= (SELECT min(cohort_week) FROM cohorts)
  ), activity AS (
    SELECT DISTINCT e.user_id, date_trunc('week', e.day)::date AS wk
    FROM members m JOIN app_activity_days e ON e.user_id = m.id AND e.day >= m.cohort_week
  ), grid AS (
    SELECT m.cohort_week, ((a.wk - m.cohort_week) / 7) AS offset_wk, count(*) AS active
    FROM members m JOIN activity a ON a.user_id = m.id GROUP BY 1, 2
  ), sizes AS (SELECT cohort_week, count(*) AS size FROM members GROUP BY 1)
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'cohort_week', c.cohort_week, 'size', COALESCE(s.size, 0),
    'active', (SELECT COALESCE(jsonb_object_agg(g.offset_wk, g.active), '{}'::jsonb) FROM grid g WHERE g.cohort_week = c.cohort_week)
  ) ORDER BY c.cohort_week), '[]'::jsonb)
  FROM cohorts c LEFT JOIN sizes s ON s.cohort_week = c.cohort_week;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_retention_days(p_signup_days integer DEFAULT 90)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
  WITH n(d) AS (VALUES (1), (7), (30)), cohort AS (
    SELECT u.id, (u.created_at AT TIME ZONE 'UTC')::date AS signup_day FROM auth.users u
    WHERE u.created_at >= now() - make_interval(days => LEAST(GREATEST(p_signup_days, 7), 365))
  )
  SELECT COALESCE(jsonb_object_agg('d' || n.d, jsonb_build_object(
    'eligible', (SELECT count(*) FROM cohort c WHERE c.signup_day + n.d < (now() AT TIME ZONE 'UTC')::date),
    'retained', (SELECT count(*) FROM cohort c WHERE c.signup_day + n.d < (now() AT TIME ZONE 'UTC')::date
                 AND EXISTS (SELECT 1 FROM app_analytics_daily a WHERE a.user_id = c.id AND a.day = c.signup_day + n.d))
  )), '{}'::jsonb) FROM n
$function$
;
CREATE OR REPLACE FUNCTION public.admin_signup_series(p_days integer DEFAULT 30)
 RETURNS TABLE(day date, signups integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
  SELECT d::date, COALESCE(c.n, 0)::integer
  FROM generate_series((current_date - (LEAST(GREATEST(p_days, 1), 365) - 1))::timestamp, current_date::timestamp, interval '1 day') d
  LEFT JOIN (SELECT created_at::date AS day, count(*) AS n FROM auth.users GROUP BY 1) c ON c.day = d::date
  ORDER BY 1;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_sms_health(p_days integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH w AS (
    SELECT * FROM sms_parse_log WHERE received_at > now() - (LEAST(GREATEST(p_days, 1), 90) || ' days')::interval
  )
  SELECT jsonb_build_object(
    'total',  (SELECT count(*) FROM w),
    'parsed', (SELECT count(*) FROM w WHERE parsed_ok),
    'failed', (SELECT count(*) FROM w WHERE status IN ('failed', 'add_failed')),
    'rejected', (SELECT count(*) FROM w WHERE status = 'rejected'),
    'undelivered', (SELECT count(*) FROM w WHERE status IN ('logged', 'notified') AND received_at < now() - interval '2 minutes'),
    'users', (SELECT count(DISTINCT user_id) FROM w),
    'by_method', (SELECT COALESCE(jsonb_object_agg(m, c), '{}'::jsonb) FROM (SELECT COALESCE(parse_method, 'none') AS m, count(*) AS c FROM w GROUP BY 1) x),
    'by_status', (SELECT COALESCE(jsonb_object_agg(status, c), '{}'::jsonb) FROM (SELECT COALESCE(status, 'unknown') AS status, count(*) AS c FROM w GROUP BY 1) x),
    'failure_codes', (SELECT COALESCE(jsonb_agg(jsonb_build_object('code', code, 'count', c) ORDER BY c DESC), '[]'::jsonb)
                      FROM (SELECT failure_code AS code, count(*) AS c FROM w WHERE failure_code IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 10) x),
    'top_failing_senders', (SELECT COALESCE(jsonb_agg(jsonb_build_object('sender', sender, 'failed', f, 'total', t) ORDER BY f DESC), '[]'::jsonb)
                      FROM (SELECT sender, count(*) FILTER (WHERE NOT parsed_ok AND status <> 'rejected') AS f, count(*) AS t
                            FROM w WHERE sender IS NOT NULL GROUP BY 1 HAVING count(*) FILTER (WHERE NOT parsed_ok AND status <> 'rejected') > 0
                            ORDER BY 2 DESC LIMIT 10) x),
    'daily', (SELECT COALESCE(jsonb_agg(jsonb_build_object('day', day, 'total', t, 'parsed', p, 'failed', f) ORDER BY day), '[]'::jsonb)
              FROM (SELECT received_at::date AS day, count(*) AS t, count(*) FILTER (WHERE parsed_ok) AS p,
                           count(*) FILTER (WHERE status IN ('failed', 'add_failed')) AS f FROM w GROUP BY 1) x)
  );
$function$
;
CREATE OR REPLACE FUNCTION public.admin_ticket_counts()
 RETURNS TABLE(status text, priority text, assignee_id uuid, n integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT status, priority, assignee_id, count(*)::int FROM support_tickets GROUP BY 1, 2, 3;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN NEW.updated_at = now(); RETURN NEW; END $function$
;
CREATE OR REPLACE FUNCTION public.admin_trial_grants_daily(p_days integer DEFAULT 30)
 RETURNS TABLE(day date, granted bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select (claimed_at at time zone 'UTC')::date as day, count(*) as granted
  from public.trial_claims
  where claimed_at >= now() - make_interval(days => greatest(p_days, 1))
  group by 1 order by 1 desc
$function$
;
CREATE OR REPLACE FUNCTION public.admin_user_financial_snapshot(p_staff uuid, p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT admin_has_grant(p_staff, p_user, 'financial') THEN
    RAISE EXCEPTION 'No active access grant' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'accounts', (SELECT COALESCE(jsonb_agg(jsonb_build_object('name', name, 'type', type, 'currency', currency, 'opening_balance', opening_balance, 'closed', closed_at IS NOT NULL) ORDER BY created_at), '[]'::jsonb)
                 FROM (SELECT * FROM payment_methods WHERE user_id = p_user AND deleted_at IS NULL ORDER BY created_at LIMIT 30) a),
    'expenses', (SELECT COALESCE(jsonb_agg(jsonb_build_object('date', expense_date, 'description', description, 'category', category, 'amount', amount, 'currency', currency) ORDER BY expense_date DESC), '[]'::jsonb)
                 FROM (SELECT * FROM expenses WHERE user_id = p_user AND deleted_at IS NULL ORDER BY expense_date DESC LIMIT 30) e),
    'income', (SELECT COALESCE(jsonb_agg(jsonb_build_object('date', received_date, 'name', name, 'amount', amount, 'currency', currency, 'status', status) ORDER BY received_date DESC), '[]'::jsonb)
               FROM (SELECT * FROM income_events WHERE user_id = p_user AND deleted_at IS NULL ORDER BY received_date DESC LIMIT 10) i),
    'debts', (SELECT COALESCE(jsonb_agg(jsonb_build_object('name', name, 'type', debt_type, 'direction', direction, 'starting_balance', starting_balance, 'currency', currency, 'status', status)), '[]'::jsonb)
              FROM (SELECT * FROM debts WHERE user_id = p_user AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 20) d),
    'goals', (SELECT COALESCE(jsonb_agg(jsonb_build_object('name', name, 'target_amount', target_amount, 'currency', currency, 'target_date', target_date, 'status', status)), '[]'::jsonb)
              FROM (SELECT * FROM goals WHERE user_id = p_user AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 20) g),
    'plan', (SELECT jsonb_build_object('name', name, 'status', status) FROM budget_plans WHERE user_id = p_user AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1)
  );
END $function$
;
CREATE OR REPLACE FUNCTION public.admin_user_overview(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
  SELECT jsonb_build_object(
    'auth', (SELECT jsonb_build_object(
               'id', u.id, 'email', u.email, 'phone', u.phone, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
               'email_confirmed_at', u.email_confirmed_at, 'banned_until', u.banned_until,
               'providers', COALESCE((SELECT jsonb_agg(DISTINCT i.provider) FROM auth.identities i WHERE i.user_id = u.id), '[]'::jsonb))
             FROM auth.users u WHERE u.id = p_user),
    'profile', (SELECT jsonb_build_object(
               'name', COALESCE(NULLIF(btrim(p.display_name), ''), NULLIF(btrim(p.name), ''), (SELECT NULLIF(btrim(COALESCE(m.raw_user_meta_data->>'full_name', m.raw_user_meta_data->>'name')), '') FROM auth.users m WHERE m.id = p_user)), 'city', p.city, 'country', p.country,
               'base_currency', p.base_currency, 'secondary_currency', p.secondary_currency, 'phone', p.phone, 'created_at', p.created_at)
             FROM profiles p WHERE p.id = p_user),
    'settings', (SELECT jsonb_build_object(
               'language', s.language, 'theme', s.theme, 'enable_ai', s.enable_ai, 'sms_tracking_enabled', s.sms_tracking_enabled,
               'two_factor_email_enabled', s.two_factor_email_enabled, 'month_start_day', s.month_start_day)
             FROM user_settings s WHERE s.user_id = p_user),
    'counts', jsonb_build_object(
      'expenses',      (SELECT count(*) FROM expenses WHERE user_id = p_user AND deleted_at IS NULL),
      'income_sources',(SELECT count(*) FROM income_sources WHERE user_id = p_user AND deleted_at IS NULL),
      'budget_plans',  (SELECT count(*) FROM budget_plans WHERE user_id = p_user AND deleted_at IS NULL),
      'debts',         (SELECT count(*) FROM debts WHERE user_id = p_user AND deleted_at IS NULL),
      'subscriptions', (SELECT count(*) FROM subscriptions WHERE user_id = p_user AND deleted_at IS NULL),
      'goals',         (SELECT count(*) FROM goals WHERE user_id = p_user AND deleted_at IS NULL),
      'savings',       (SELECT count(*) FROM savings_accounts WHERE user_id = p_user AND deleted_at IS NULL),
      'receipts',      (SELECT count(*) FROM receipts WHERE user_id = p_user AND deleted_at IS NULL),
      'sms_total',     (SELECT count(*) FROM sms_parse_log WHERE user_id = p_user),
      'sms_failed',    (SELECT count(*) FROM sms_parse_log WHERE user_id = p_user AND status IN ('failed', 'add_failed')),
      'notifications_unread', (SELECT count(*) FROM notifications WHERE user_id = p_user AND NOT is_read),
      'tickets',       (SELECT count(*) FROM support_tickets WHERE user_id = p_user)),
    'devices', jsonb_build_object(
      'push', COALESCE((SELECT jsonb_agg(jsonb_build_object('platform', platform, 'app_version', app_version, 'device_model', device_model, 'locale', locale, 'updated_at', updated_at) ORDER BY updated_at DESC)
                        FROM push_tokens WHERE user_id = p_user), '[]'::jsonb),
      'sms_tokens_active', (SELECT count(*) FROM sms_ingest_tokens WHERE user_id = p_user AND is_active),
      'trusted', (SELECT count(*) FROM trusted_devices WHERE user_id = p_user),
      'biometric', (SELECT count(*) FROM biometric_devices WHERE user_id = p_user)),
    'activity', jsonb_build_object(
      'last_event_at', (SELECT max(last_event_at) FROM app_activity_days WHERE user_id = p_user),
      'sessions_30d', (SELECT COALESCE(sum(sessions), 0) FROM app_activity_days WHERE user_id = p_user AND day > current_date - 30),
      'active_days_30d', (SELECT count(DISTINCT day) FROM app_activity_days WHERE user_id = p_user AND day > current_date - 30)),
    'entitlement', (SELECT to_jsonb(e) FROM user_entitlements e WHERE e.user_id = p_user),
    'loyalty', (SELECT to_jsonb(l) FROM loyalty_accounts l WHERE l.user_id = p_user)
  );
$function$
;
CREATE OR REPLACE FUNCTION public.advisor_gate(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ent public.user_entitlements%rowtype; L jsonb := public.ai_effective_limits(p_user);
  v_in_plan boolean := false; v_total numeric; v_used integer := 0; tz text; v_month timestamptz;
begin
  if not public.billing_enabled() then return jsonb_build_object('entitled', true, 'free_left', 0, 'free_total', 0); end if;
  select * into v_ent from public.user_entitlements where user_id = p_user;
  if found and public.entitlement_grants(v_ent.status, v_ent.trial_ends_at, v_ent.current_period_end, v_ent.grace_ends_at, now()) then
    select 'buddgy_advisor' = any(p.features) into v_in_plan from public.plans p where p.key = v_ent.plan_key;
    if coalesce(v_ent.feature_overrides -> 'buddgy_advisor', 'true'::jsonb) = 'false'::jsonb then v_in_plan := false; end if;
  end if;
  if coalesce(v_in_plan, false) then return jsonb_build_object('entitled', true, 'free_left', 0, 'free_total', 0); end if;
  v_total := coalesce((L ->> 'advisor_free_per_month')::numeric, 0);
  select coalesce(nullif(timezone, ''), 'UTC') into tz from public.user_settings where user_id = p_user;
  tz := coalesce(tz, 'UTC');
  begin v_month := date_trunc('month', now() at time zone tz) at time zone tz; exception when others then v_month := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'; end;
  select count(*) into v_used from public.advisor_free_uses where user_id = p_user and used_at >= v_month;
  return jsonb_build_object('entitled', false, 'free_left', greatest(v_total - v_used, 0), 'free_total', v_total);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_cost_usd_micro(p_model text, p_in integer, p_cached integer, p_out integer)
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(round((
    greatest(p_in - p_cached, 0) * b.in_usd_per_mtok + p_cached * b.cached_usd_per_mtok + p_out * b.out_usd_per_mtok
  ))::bigint, 0)
  from (select 1) x left join public.ai_price_book b on b.model = p_model and b.effective_to is null
$function$
;
CREATE OR REPLACE FUNCTION public.ai_cost_usd_micro(p_model text, p_in integer, p_cached integer, p_out integer, p_audio_seconds integer, p_extra_micro bigint)
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(public.ai_cost_usd_micro(p_model, p_in, p_cached, p_out), 0)
    + coalesce((select round(greatest(p_audio_seconds, 0) / 60.0 * b.audio_usd_per_min * 1000000)::bigint from public.ai_price_book b where b.model = p_model and b.effective_to is null and b.audio_usd_per_min is not null), 0)
    + greatest(coalesce(p_extra_micro, 0), 0)
$function$
;
CREATE OR REPLACE FUNCTION public.ai_credit_windows(p_user uuid, p_t timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  tz text; wsd smallint; ws date;
  wk_start timestamptz; wk_end timestamptz; s_start timestamptz; s_cut timestamptz; w_cut timestamptz;
  s_used numeric := 0; w_used numeric;
begin
  select timezone, week_start_day into tz, wsd from public.user_settings where user_id = p_user;
  tz := coalesce(nullif(tz, ''), 'UTC');
  begin perform now() at time zone tz; exception when others then tz := 'UTC'; end;
  ws := public.loyalty_week_start(public.loyalty_local_day(p_t, tz), wsd);
  wk_start := ws::timestamp at time zone tz;
  wk_end := (ws + 7)::timestamp at time zone tz;
  select session_start into s_start from public.ai_credit_sessions where user_id = p_user;
  if s_start is not null and s_start + interval '5 hours' <= p_t then s_start := null; end if;
  w_cut := greatest(wk_start, coalesce((select max(created_at) from public.ai_credit_resets where user_id = p_user and scope = 'week'), '-infinity'));
  select coalesce(sum(cost_usd_micro), 0) / 1000.0 into w_used from public.ai_usage_events
    where user_id = p_user and feature <> 'sms' and not credits_exempt and created_at >= w_cut;
  if s_start is not null then
    s_cut := greatest(s_start, coalesce((select max(created_at) from public.ai_credit_resets where user_id = p_user and scope = 'session'), '-infinity'));
    select coalesce(sum(cost_usd_micro), 0) / 1000.0 into s_used from public.ai_usage_events
      where user_id = p_user and feature <> 'sms' and not credits_exempt and created_at >= s_cut;
  end if;
  return jsonb_build_object('session_used', s_used, 'session_start', s_start, 'session_reset', s_start + interval '5 hours',
    'week_used', w_used, 'week_start', wk_start, 'week_reset', wk_end, 'timezone', tz);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_default_limits()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'ai_chat_units_soft', 30000, 'ai_chat_units_hard', 60000, 'ai_chat_turns', 40, 'ai_chats_per_hour', 30, 'ai_chats_per_day', 100,
    'ai_units_5h', 600000, 'ai_units_24h', 1500000, 'ai_units_7d', 6000000, 'ai_req_per_min', 30, 'ai_idle_minutes', 30,
    'ai_chat_per_day', null, 'receipt_scans_per_month', null, 'voice_entries_per_day', null, 'grounded_per_day', 3,
    'sparks_per_month', 0, 'sms_ai_calls_per_day', 30, 'sms_ai_calls_per_month', 150, 'sms_accounts_max', null, 'budget_plans_max', null, 'seats', 1,
    'ai_credits_session', 6, 'ai_credits_week', 15, 'balance_views_per_month', 10, 'advisor_free_per_month', 1
  )
$function$
;
CREATE OR REPLACE FUNCTION public.ai_effective_limits(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  d jsonb := public.ai_default_limits();
  merged jsonb := public.ai_default_limits();
  v_ent public.user_entitlements%rowtype;
  v_limits jsonb;
  v_over jsonb;
  v_feat jsonb;
  v_disabled jsonb := '[]'::jsonb;
  v_region jsonb;
  layer jsonb;
  k text;
  v jsonb;
  mapped text;
begin
  select * into v_ent from public.user_entitlements where user_id = p_user;
  if v_ent.user_id is not null then
    if public.entitlement_grants(v_ent.status, v_ent.trial_ends_at, v_ent.current_period_end, v_ent.grace_ends_at, now()) then
      select p.limits into v_limits from public.plans p where p.key = v_ent.plan_key;
      if v_limits is not null and v_ent.plan_key in ('plus', 'plus_trial')
         and (upper(coalesce(v_ent.store_country, '')) = 'EG' or exists (select 1 from public.profiles pr where pr.id = p_user and pr.base_currency::text = 'EGP')) then
        select value -> 'EG' into v_region from public.platform_settings where key = 'pro_regional_limits';
        if v_region is not null and jsonb_typeof(v_region) = 'object' then
          for k, v in select * from jsonb_each(v_region) loop
            if jsonb_typeof(v) = 'number' then
              v_limits := v_limits || jsonb_build_object(k,
                case when jsonb_typeof(v_limits -> k) = 'number' then least((v_limits ->> k)::numeric, (v #>> '{}')::numeric) else (v #>> '{}')::numeric end);
            end if;
          end loop;
        end if;
      end if;
    end if;
    v_over := v_ent.limit_overrides;
    v_feat := v_ent.feature_overrides;
  end if;
  if v_limits is null then
    select p.limits into v_limits from public.plans p where p.is_default order by p.created_at limit 1;
  end if;

  foreach layer in array array[v_limits, v_over] loop
    if layer is not null and jsonb_typeof(layer) = 'object' then
      for k, v in select * from jsonb_each(layer) loop
        if d ? k and (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric >= 0)) then
          merged := merged || jsonb_build_object(k, v);
        end if;
      end loop;
    end if;
  end loop;

  if v_feat is not null and jsonb_typeof(v_feat) = 'object' then
    for k, v in select * from jsonb_each(v_feat) loop
      if v = 'false'::jsonb then
        mapped := case k
          when 'ai_assistant' then 'chat'
          when 'receipt_scanning' then 'receipt'
          when 'sms_tracking' then 'sms'
          when 'ai_voice' then 'voice'
          when 'ai_budget' then 'budget'
          else case when k like 'ai\_tool\_%' then 'tool:' || substr(k, 9) else null end
        end;
        if mapped is not null then v_disabled := v_disabled || to_jsonb(mapped); end if;
        if k = 'ai_assistant' then v_disabled := v_disabled || to_jsonb('proxy'::text); end if;
      end if;
    end loop;
  end if;

  return merged || jsonb_build_object('disabled', v_disabled);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_quota_release(p_reservation uuid, p_user uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update public.ai_reservations set settled = true where id = p_reservation and user_id = p_user;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_quota_reserve(p_user uuid, p_chat uuid, p_feature text, p_est numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  L jsonb := public.ai_effective_limits(p_user);
  t timestamptz := now();
  v_hop boolean := p_feature = 'chat_hop';
  v_base text := case when p_feature = 'chat_hop' then 'chat' else p_feature end;
  v_chat public.ai_chats%rowtype;
  v_chat_id uuid;
  v_new boolean := false;
  v_rolled boolean := false;
  v_soft boolean := false;
  v_cnt numeric;
  v_first timestamptz;
  v_used numeric;
  v_res uuid;
  w record;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));

  if jsonb_exists(L -> 'disabled', v_base) then
    return jsonb_build_object('allowed', false, 'layer', 'feature_disabled');
  end if;

  select count(*), min(x.created_at) into v_cnt, v_first from (
    select created_at from public.ai_usage_events where user_id = p_user and created_at > t - interval '60 seconds'
    union all
    select created_at from public.ai_reservations where user_id = p_user and not settled and created_at > t - interval '60 seconds'
  ) x;
  if v_cnt >= (L ->> 'ai_req_per_min')::numeric then
    return jsonb_build_object('allowed', false, 'layer', 'rate', 'reset_at', v_first + interval '60 seconds');
  end if;

  -- Per-feature counters from the plan catalog (null = unlimited).
  if p_feature = 'chat' and (L ->> 'ai_chat_per_day') is not null then
    select count(*), min(x.created_at) into v_cnt, v_first from (
      select created_at from public.ai_usage_events where user_id = p_user and feature = 'chat' and status = 'ok' and created_at > t - interval '24 hours'
      union all
      select created_at from public.ai_reservations where user_id = p_user and feature = 'chat' and not settled and expires_at > t
    ) x;
    if v_cnt >= (L ->> 'ai_chat_per_day')::numeric then
      return jsonb_build_object('allowed', false, 'layer', 'chat_messages_day', 'reset_at', v_first + interval '24 hours');
    end if;
  end if;
  if p_feature = 'receipt' and (L ->> 'receipt_scans_per_month') is not null then
    select count(*), min(created_at) into v_cnt, v_first
    from public.ai_usage_events where user_id = p_user and feature = 'receipt' and status = 'ok' and created_at > t - interval '30 days';
    if v_cnt >= (L ->> 'receipt_scans_per_month')::numeric then
      return jsonb_build_object('allowed', false, 'layer', 'receipts_month', 'reset_at', v_first + interval '30 days');
    end if;
  end if;
  if p_feature = 'voice' and (L ->> 'voice_entries_per_day') is not null then
    select count(*), min(created_at) into v_cnt, v_first
    from public.ai_usage_events where user_id = p_user and feature = 'voice' and status = 'ok' and created_at > t - interval '24 hours';
    if v_cnt >= (L ->> 'voice_entries_per_day')::numeric then
      return jsonb_build_object('allowed', false, 'layer', 'voice_day', 'reset_at', v_first + interval '24 hours');
    end if;
  end if;

  if v_base = 'chat' then
    if p_chat is not null then
      select * into v_chat from public.ai_chats where chat_id = p_chat and user_id = p_user;
    end if;

    if v_hop then
      -- A tool-loop hop only continues a live chat: it never opens one and never outruns the hard cap.
      if v_chat.chat_id is null
         or v_chat.closed
         or v_chat.last_at < t - interval '10 minutes'
         or v_chat.units >= (L ->> 'ai_chat_units_hard')::numeric * 1.5 then
        return jsonb_build_object('allowed', false, 'layer', 'rate', 'reset_at', t + interval '60 seconds');
      end if;
      v_chat_id := v_chat.chat_id;
    else
      if v_chat.chat_id is null
         or v_chat.closed
         or v_chat.last_at < t - ((L ->> 'ai_idle_minutes')::float8 * interval '1 minute') then
        v_new := true;
      elsif v_chat.turns >= (L ->> 'ai_chat_turns')::numeric
         or v_chat.units >= (L ->> 'ai_chat_units_hard')::numeric then
        update public.ai_chats set closed = true where chat_id = v_chat.chat_id;
        v_new := true;
        v_rolled := true;
      else
        v_chat_id := v_chat.chat_id;
        v_soft := v_chat.units >= (L ->> 'ai_chat_units_soft')::numeric;
      end if;

      if v_new then
        select count(*), min(started_at) into v_cnt, v_first
        from public.ai_chats where user_id = p_user and started_at > t - interval '1 hour';
        if v_cnt >= (L ->> 'ai_chats_per_hour')::numeric then
          return jsonb_build_object('allowed', false, 'layer', 'chats_hour', 'reset_at', v_first + interval '1 hour');
        end if;
        select count(*), min(started_at) into v_cnt, v_first
        from public.ai_chats where user_id = p_user and started_at > t - interval '24 hours';
        if v_cnt >= (L ->> 'ai_chats_per_day')::numeric then
          return jsonb_build_object('allowed', false, 'layer', 'chats_day', 'reset_at', v_first + interval '24 hours');
        end if;
      end if;
    end if;
  end if;

  for w in
    select * from (values
      ('window_5h', interval '5 hours', 'ai_units_5h'),
      ('window_24h', interval '24 hours', 'ai_units_24h'),
      ('window_7d', interval '7 days', 'ai_units_7d')
    ) as v(layer, span, limit_key)
  loop
    select coalesce(sum(x.units), 0), min(x.created_at) into v_used, v_first from (
      select units, created_at from public.ai_usage_events
        where user_id = p_user and created_at > t - w.span
      union all
      select est_units, created_at from public.ai_reservations
        where user_id = p_user and not settled and expires_at > t and created_at > t - w.span
    ) x;
    if v_used >= (L ->> w.limit_key)::numeric then
      return jsonb_build_object('allowed', false, 'layer', w.layer, 'reset_at', v_first + w.span);
    end if;
  end loop;

  if v_new then
    insert into public.ai_chats (user_id) values (p_user) returning chat_id into v_chat_id;
  end if;

  insert into public.ai_reservations (user_id, chat_id, feature, est_units, expires_at)
  values (p_user, v_chat_id, p_feature, greatest(p_est, 0), t + interval '3 minutes')
  returning id into v_res;

  return jsonb_build_object(
    'allowed', true,
    'reservation_id', v_res,
    'chat_id', v_chat_id,
    'new_chat', v_new,
    'rolled', v_rolled,
    'soft', v_soft,
    'disabled', L -> 'disabled'
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_quota_reserve_v2_core(p_user uuid, p_chat uuid, p_feature text, p_est numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  L jsonb := public.ai_effective_limits(p_user);
  t timestamptz := now();
  v_hop boolean := p_feature = 'chat_hop';
  v_base text := case when p_feature = 'chat_hop' then 'chat' else p_feature end;
  v_chat public.ai_chats%rowtype;
  v_chat_id uuid;
  v_new boolean := false;
  v_rolled boolean := false;
  v_soft boolean := false;
  v_cnt numeric;
  v_first timestamptz;
  v_used numeric;
  v_res uuid;
  w record;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));

  if jsonb_exists(L -> 'disabled', v_base) then
    return jsonb_build_object('allowed', false, 'layer', 'feature_disabled');
  end if;

  select count(*), min(x.created_at) into v_cnt, v_first from (
    select created_at from public.ai_usage_events where user_id = p_user and feature <> 'sms' and created_at > t - interval '60 seconds'
    union all
    select created_at from public.ai_reservations where user_id = p_user and feature <> 'sms' and not settled and created_at > t - interval '60 seconds'
  ) x;
  if p_feature <> 'sms' and v_cnt >= (L ->> 'ai_req_per_min')::numeric then
    return jsonb_build_object('allowed', false, 'layer', 'rate', 'reset_at', v_first + interval '60 seconds');
  end if;

  if p_feature = 'sms' then
    if (L ->> 'sms_ai_calls_per_day') is not null then
      select count(*), min(x.created_at) into v_cnt, v_first from (
        select created_at from public.ai_usage_events where user_id = p_user and feature = 'sms' and created_at > t - interval '24 hours'
        union all
        select created_at from public.ai_reservations where user_id = p_user and feature = 'sms' and not settled and expires_at > t
      ) x;
      if v_cnt >= (L ->> 'sms_ai_calls_per_day')::numeric then
        return jsonb_build_object('allowed', false, 'layer', 'sms_day', 'reset_at', v_first + interval '24 hours');
      end if;
    end if;
    if (L ->> 'sms_ai_calls_per_month') is not null then
      select count(*), min(x.created_at) into v_cnt, v_first from (
        select created_at from public.ai_usage_events where user_id = p_user and feature = 'sms' and created_at > t - interval '30 days'
        union all
        select created_at from public.ai_reservations where user_id = p_user and feature = 'sms' and not settled and expires_at > t
      ) x;
      if v_cnt >= (L ->> 'sms_ai_calls_per_month')::numeric then
        return jsonb_build_object('allowed', false, 'layer', 'sms_month', 'reset_at', v_first + interval '30 days');
      end if;
    end if;
  end if;

  if p_feature = 'chat' and (L ->> 'ai_chat_per_day') is not null then
    select count(*), min(x.created_at) into v_cnt, v_first from (
      select created_at from public.ai_usage_events where user_id = p_user and feature = 'chat' and status = 'ok' and created_at > t - interval '24 hours'
      union all
      select created_at from public.ai_reservations where user_id = p_user and feature = 'chat' and not settled and expires_at > t
    ) x;
    if v_cnt >= (L ->> 'ai_chat_per_day')::numeric then
      return jsonb_build_object('allowed', false, 'layer', 'chat_messages_day', 'reset_at', v_first + interval '24 hours');
    end if;
  end if;
  if p_feature = 'receipt' and (L ->> 'receipt_scans_per_month') is not null then
    select count(*), min(x.created_at) into v_cnt, v_first from (
      select created_at from public.ai_usage_events where user_id = p_user and feature = 'receipt' and status = 'ok' and created_at > t - interval '30 days'
      union all
      select created_at from public.ai_reservations where user_id = p_user and feature = 'receipt' and not settled and expires_at > t
    ) x;
    if v_cnt >= (L ->> 'receipt_scans_per_month')::numeric then
      return jsonb_build_object('allowed', false, 'layer', 'receipts_month', 'reset_at', v_first + interval '30 days');
    end if;
  end if;
  if p_feature = 'voice' and (L ->> 'voice_entries_per_day') is not null then
    select count(*), min(x.created_at) into v_cnt, v_first from (
      select created_at from public.ai_usage_events where user_id = p_user and feature = 'voice' and status = 'ok' and created_at > t - interval '24 hours'
      union all
      select created_at from public.ai_reservations where user_id = p_user and feature = 'voice' and not settled and expires_at > t
    ) x;
    if v_cnt >= (L ->> 'voice_entries_per_day')::numeric then
      return jsonb_build_object('allowed', false, 'layer', 'voice_day', 'reset_at', v_first + interval '24 hours');
    end if;
  end if;

  if v_base = 'chat' then
    if p_chat is not null then
      select * into v_chat from public.ai_chats where chat_id = p_chat and user_id = p_user;
    end if;

    if v_hop then
      if v_chat.chat_id is null
         or v_chat.closed
         or v_chat.last_at < t - interval '10 minutes'
         or v_chat.units >= (L ->> 'ai_chat_units_hard')::numeric * 1.5
         or (select count(*) from (select 1 from public.ai_usage_events where chat_id = v_chat.chat_id and feature = 'chat_hop' union all select 1 from public.ai_reservations where chat_id = v_chat.chat_id and feature = 'chat_hop' and not settled and expires_at > t) h) >= (v_chat.turns + 1) * 3 -- chat_hop cap
         then
        return jsonb_build_object('allowed', false, 'layer', 'rate', 'reset_at', t + interval '60 seconds');
      end if;
      v_chat_id := v_chat.chat_id;
    else
      if v_chat.chat_id is null
         or v_chat.closed
         or v_chat.last_at < t - ((L ->> 'ai_idle_minutes')::float8 * interval '1 minute') then
        v_new := true;
      elsif v_chat.turns >= (L ->> 'ai_chat_turns')::numeric
         or v_chat.units >= (L ->> 'ai_chat_units_hard')::numeric then
        update public.ai_chats set closed = true where chat_id = v_chat.chat_id;
        v_new := true;
        v_rolled := true;
      else
        v_chat_id := v_chat.chat_id;
        v_soft := v_chat.units >= (L ->> 'ai_chat_units_soft')::numeric;
      end if;

      if v_new then
        select count(*), min(started_at) into v_cnt, v_first
        from public.ai_chats where user_id = p_user and started_at > t - interval '1 hour';
        if v_cnt >= (L ->> 'ai_chats_per_hour')::numeric then
          return jsonb_build_object('allowed', false, 'layer', 'chats_hour', 'reset_at', v_first + interval '1 hour');
        end if;
        select count(*), min(started_at) into v_cnt, v_first
        from public.ai_chats where user_id = p_user and started_at > t - interval '24 hours';
        if v_cnt >= (L ->> 'ai_chats_per_day')::numeric then
          return jsonb_build_object('allowed', false, 'layer', 'chats_day', 'reset_at', v_first + interval '24 hours');
        end if;
      end if;
    end if;
  end if;

  if p_feature <> 'sms' then
    for w in
      select * from (values
        ('window_5h', interval '5 hours', 'ai_units_5h'),
        ('window_24h', interval '24 hours', 'ai_units_24h'),
        ('window_7d', interval '7 days', 'ai_units_7d')
      ) as v(layer, span, limit_key)
    loop
      select coalesce(sum(x.units), 0), min(x.created_at) into v_used, v_first from (
        select units, created_at from public.ai_usage_events
          where user_id = p_user and feature <> 'sms' and created_at > t - w.span
        union all
        select est_units, created_at from public.ai_reservations
          where user_id = p_user and feature <> 'sms' and not settled and expires_at > t and created_at > t - w.span
      ) x;
      if v_used >= (L ->> w.limit_key)::numeric then
        return jsonb_build_object('allowed', false, 'layer', w.layer, 'reset_at', v_first + w.span);
      end if;
    end loop;
  end if;

  if v_new then
    insert into public.ai_chats (user_id) values (p_user) returning chat_id into v_chat_id;
  end if;

  insert into public.ai_reservations (user_id, chat_id, feature, est_units, expires_at)
  values (p_user, v_chat_id, p_feature, greatest(p_est, 0), t + interval '3 minutes')
  returning id into v_res;

  return jsonb_build_object(
    'allowed', true,
    'reservation_id', v_res,
    'chat_id', v_chat_id,
    'new_chat', v_new,
    'rolled', v_rolled,
    'soft', v_soft,
    'disabled', L -> 'disabled'
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_quota_settle_core(p_reservation uuid, p_user uuid, p_units numeric, p_in integer, p_cached integer, p_out integer, p_model text, p_tier text, p_latency integer, p_status text, p_audio_seconds integer DEFAULT 0, p_extra_cost_micro bigint DEFAULT 0)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.ai_reservations%rowtype; v_cost bigint;
  v_fail boolean := coalesce(p_status in ('error', 'aborted_empty'), false);
  v_free boolean;
  v_units numeric;
begin
  select * into r from public.ai_reservations where id = p_reservation and user_id = p_user and not settled for update;
  if not found then return 0; end if;
  v_cost := public.ai_cost_usd_micro(p_model, p_in, p_cached, p_out, p_audio_seconds, p_extra_cost_micro);
  if v_fail and v_cost > 0 and (
    select count(*) from (
      select 1 from public.ai_usage_events
      where user_id = p_user and created_at > now() - interval '1 hour'
        and credits_exempt and status in ('error', 'aborted_empty') and cost_usd_micro > 0
      limit 5) f) >= 5
  then v_fail := false; end if;
  v_free := v_fail or r.free_rerun;
  v_units := case when v_free then 0 else p_units end;
  update public.ai_reservations set settled = true where id = p_reservation;
  insert into public.ai_usage_events (user_id, chat_id, feature, model, tier, in_tokens, cached_tokens, out_tokens, units, latency_ms, status, cost_usd_micro, credits_exempt, turn_id)
  values (p_user, r.chat_id, r.feature, p_model, p_tier, p_in, p_cached, p_out, v_units, p_latency, p_status, v_cost, r.advisor_free or v_free, r.turn_id);
  if r.chat_id is not null then
    update public.ai_chats set units = units + v_units, turns = turns + case when r.feature = 'chat' and p_status = 'ok' and not r.free_rerun then 1 else 0 end, last_at = now()
      where chat_id = r.chat_id;
  end if;
  return v_cost;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_quota_status(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  L jsonb := public.ai_effective_limits(p_user);
  t timestamptz := now();
  c public.ai_chats%rowtype;
  r record;
  v_used numeric;
  v_first timestamptz;
  w jsonb := '{}'::jsonb;
  v_chat jsonb := null;
  v_cnt integer;
  v_cfirst timestamptz;
begin
  select * into c from public.ai_chats
  where user_id = p_user and not closed
    and last_at > t - ((L ->> 'ai_idle_minutes')::float8 * interval '1 minute')
  order by last_at desc limit 1;
  if c.chat_id is not null then
    v_chat := jsonb_build_object('units', c.units, 'hard', L -> 'ai_chat_units_hard', 'turns', c.turns, 'max_turns', L -> 'ai_chat_turns');
  end if;

  for r in select * from (values
    ('h5', interval '5 hours', 'ai_units_5h'),
    ('d1', interval '24 hours', 'ai_units_24h'),
    ('d7', interval '7 days', 'ai_units_7d')
  ) as v(k, span, lim) loop
    select coalesce(sum(units), 0), min(created_at) into v_used, v_first
    from public.ai_usage_events where user_id = p_user and created_at > t - r.span;
    w := w || jsonb_build_object(r.k, jsonb_build_object(
      'used', v_used, 'limit', L -> r.lim,
      'reset_at', case when v_first is null then null else v_first + r.span end));
  end loop;

  select count(*), min(started_at) into v_cnt, v_cfirst from public.ai_chats where user_id = p_user and started_at > t - interval '24 hours';

  return jsonb_build_object(
    'chat', v_chat,
    'windows', w,
    'chats_today', jsonb_build_object('used', v_cnt, 'limit', L -> 'ai_chats_per_day', 'reset_at', case when v_cfirst is null then null else v_cfirst + interval '24 hours' end)
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_spend_today()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'costMicro', coalesce((select sum(cost_usd_micro) from ai_usage_events where created_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'), 0),
    'capUsd', (select (value ->> 'dailyCapUsd')::numeric from platform_settings where key = 'ai_spend_guard')
  )
$function$
;
CREATE OR REPLACE FUNCTION public.ai_usage_state(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  L jsonb := public.ai_effective_limits(p_user); w jsonb := public.ai_credit_windows(p_user, now());
  s_lim numeric := (L ->> 'ai_credits_session')::numeric; w_lim numeric := (L ->> 'ai_credits_week')::numeric;
  tz text := w ->> 'timezone'; v_month timestamptz; v_next timestamptz; v_views integer; v_vlim numeric := (L ->> 'balance_views_per_month')::numeric;
begin
  begin v_month := date_trunc('month', now() at time zone tz) at time zone tz; v_next := (date_trunc('month', now() at time zone tz) + interval '1 month') at time zone tz;
  exception when others then v_month := date_trunc('month', now()); v_next := v_month + interval '1 month'; end;
  select count(*) into v_views from public.balance_views where user_id = p_user and viewed_at >= v_month;
  return jsonb_build_object(
    'session', jsonb_build_object('used', round((w ->> 'session_used')::numeric, 2), 'limit', s_lim, 'resetAt', w -> 'session_reset',
      'pct', case when s_lim is null or s_lim = 0 then null else least(100, round((w ->> 'session_used')::numeric / s_lim * 100)) end),
    'week', jsonb_build_object('used', round((w ->> 'week_used')::numeric, 2), 'limit', w_lim, 'resetAt', w -> 'week_reset',
      'pct', case when w_lim is null or w_lim = 0 then null else least(100, round((w ->> 'week_used')::numeric / w_lim * 100)) end),
    'byFeature', coalesce((select jsonb_object_agg(feature, c) from (
        select feature, round(sum(cost_usd_micro) / 1000.0, 2) c from public.ai_usage_events
        where user_id = p_user and feature <> 'sms' and not credits_exempt and created_at >= (w ->> 'week_start')::timestamptz group by feature) x), '{}'::jsonb),
    'sparksLeft', public.spark_available(p_user, now()),
    'balanceViews', jsonb_build_object('used', v_views, 'limit', v_vlim, 'resetAt', v_next),
    'plans', jsonb_build_object('used', (select count(*) from public.budget_plans where user_id = p_user and deleted_at is null), 'limit', (L ->> 'budget_plans_max')::numeric),
    'advisor', public.advisor_gate(p_user),
    'resetsUnseen', coalesce((select jsonb_agg(scope order by created_at desc) from public.ai_credit_resets where user_id = p_user and seen_at is null), '[]'::jsonb),
    'interest', coalesce((select jsonb_agg(feature) from public.coming_soon_interest where user_id = p_user), '[]'::jsonb)
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.analytics_rollup()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE n integer;
BEGIN
  WITH del AS (
    DELETE FROM app_analytics_events WHERE created_at < date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
    RETURNING user_id, event_type, metadata, created_at
  ), per_path AS (
    SELECT (created_at AT TIME ZONE 'UTC')::date AS day, user_id, metadata->>'path' AS path, count(*)::int AS c
    FROM del WHERE user_id IS NOT NULL AND metadata->>'path' IS NOT NULL GROUP BY 1, 2, 3
  ), paths AS (
    SELECT day, user_id, jsonb_object_agg(path, c) AS p FROM (SELECT * FROM per_path ORDER BY c DESC) x GROUP BY 1, 2
  ), agg AS (
    SELECT (created_at AT TIME ZONE 'UTC')::date AS day, user_id,
           (count(*) FILTER (WHERE event_type = 'session_start'))::int AS sessions,
           (count(*) FILTER (WHERE event_type = 'visibility_visible'))::int AS visibility_events,
           (count(*) FILTER (WHERE event_type = 'heartbeat'))::int AS heartbeats,
           COALESCE(sum(CASE WHEN event_type = 'heartbeat' AND (metadata->>'seconds') ~ '^[0-9]+$' THEN (metadata->>'seconds')::int END), 0)::int AS active_seconds,
           min(created_at) AS first_at, max(created_at) AS last_at
    FROM del WHERE user_id IS NOT NULL GROUP BY 1, 2
  )
  INSERT INTO app_analytics_daily AS d (day, user_id, sessions, visibility_events, heartbeats, active_seconds, first_event_at, last_event_at, paths)
  SELECT a.day, a.user_id, a.sessions, a.visibility_events, a.heartbeats, a.active_seconds, a.first_at, a.last_at, COALESCE(p.p, '{}'::jsonb)
  FROM agg a LEFT JOIN paths p ON p.day = a.day AND p.user_id = a.user_id
  ON CONFLICT (day, user_id) DO UPDATE SET
    sessions = d.sessions + EXCLUDED.sessions, visibility_events = d.visibility_events + EXCLUDED.visibility_events,
    heartbeats = d.heartbeats + EXCLUDED.heartbeats, active_seconds = d.active_seconds + EXCLUDED.active_seconds,
    first_event_at = LEAST(d.first_event_at, EXCLUDED.first_event_at), last_event_at = GREATEST(d.last_event_at, EXCLUDED.last_event_at),
    paths = jsonb_counts_add(d.paths, EXCLUDED.paths);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.analytics_touch(p_seconds integer DEFAULT 0, p_sessions integer DEFAULT 0, p_paths jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  uid uuid := auth.uid();
  clean jsonb;
BEGIN
  IF uid IS NULL THEN RETURN; END IF;
  IF NOT public.api_rate_hit('analytics_touch:' || uid::text, 3600, 120) THEN RETURN; END IF;

  SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) INTO clean
  FROM (
    SELECT left(key, 80) AS k, LEAST(sum(value::int), 1000) AS v
    FROM jsonb_each_text(CASE WHEN jsonb_typeof(p_paths) = 'object' THEN p_paths ELSE '{}'::jsonb END)
    WHERE value ~ '^[0-9]{1,4}$' AND key <> ''
    GROUP BY left(key, 80)
    ORDER BY sum(value::int) DESC
    LIMIT 30
  ) s;

  INSERT INTO app_analytics_daily AS d (day, user_id, sessions, visibility_events, heartbeats, active_seconds, first_event_at, last_event_at, paths)
  VALUES ((now() AT TIME ZONE 'UTC')::date, uid, LEAST(GREATEST(COALESCE(p_sessions, 0), 0), 5), 0, 1,
          LEAST(GREATEST(COALESCE(p_seconds, 0), 0), 900), now(), now(), public.jsonb_counts_add(NULL, clean))
  ON CONFLICT (day, user_id) DO UPDATE SET
    sessions       = LEAST(d.sessions + EXCLUDED.sessions, 200),
    heartbeats     = d.heartbeats + 1,
    active_seconds = LEAST(d.active_seconds + EXCLUDED.active_seconds, 86400),
    last_event_at  = now(),
    paths          = public.jsonb_counts_add(d.paths, EXCLUDED.paths);
END $function$
;
CREATE OR REPLACE FUNCTION public.api_rate_hit(p_key text, p_window_seconds integer, p_max_hits integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_bucket timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into public.api_rate_limits(key, window_start, hits)
  values (p_key, v_bucket, 1)
  on conflict (key, window_start) do update set hits = api_rate_limits.hits + 1
  returning hits into v_hits;
  return v_hits <= p_max_hits;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.app_version_below(p_version text, p_min text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE a int[]; b int[]; i int; d int;
BEGIN
  IF p_min IS NULL OR p_min = '' THEN RETURN false; END IF;
  a := string_to_array(coalesce(nullif(p_version, ''), '0'), '.')::int[];
  b := string_to_array(p_min, '.')::int[];
  FOR i IN 1..greatest(coalesce(array_length(a, 1), 0), coalesce(array_length(b, 1), 0)) LOOP
    d := coalesce(a[i], 0) - coalesce(b[i], 0);
    IF d <> 0 THEN RETURN d < 0; END IF;
  END LOOP;
  RETURN false;
EXCEPTION WHEN others THEN RETURN false;
END $function$
;
CREATE OR REPLACE FUNCTION public.assert_debt_owned(p_debt uuid, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF p_debt IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.debts WHERE id = p_debt AND user_id = p_user) THEN
    RAISE EXCEPTION 'debt not found or not owned by caller';
  END IF;
END $function$
;
CREATE OR REPLACE FUNCTION public.assert_payment_method_owned(p_pm uuid, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF p_pm IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.payment_methods WHERE id = p_pm AND user_id = p_user) THEN
    RAISE EXCEPTION 'payment method not found or not owned by caller';
  END IF;
END $function$
;
CREATE OR REPLACE FUNCTION public.balance_view(p_payment_method uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  u uuid := auth.uid(); tz text; v_month timestamptz; v_next timestamptz; v_limit numeric; v_used integer; v_counted boolean := false; v_reports jsonb;
begin
  if u is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.payment_methods where id = p_payment_method and user_id = u) then return jsonb_build_object('status', 'not_found'); end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.reported_at desc), '[]'::jsonb) into v_reports from (
    select balance, currency, reported_at, source from public.account_balance_reports where user_id = u and payment_method_id = p_payment_method order by reported_at desc limit 2) x;
  if jsonb_array_length(v_reports) = 0 then return jsonb_build_object('status', 'empty'); end if;
  perform pg_advisory_xact_lock(hashtextextended('bview:' || u::text, 0));
  select coalesce(nullif(timezone, ''), 'UTC') into tz from public.user_settings where user_id = u;
  tz := coalesce(tz, 'UTC');
  begin v_month := date_trunc('month', now() at time zone tz) at time zone tz; v_next := (date_trunc('month', now() at time zone tz) + interval '1 month') at time zone tz;
  exception when others then v_month := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'; v_next := (date_trunc('month', now() at time zone 'UTC') + interval '1 month') at time zone 'UTC'; end;
  v_limit := case when public.billing_enabled() then (public.ai_effective_limits(u) ->> 'balance_views_per_month')::numeric else null end;
  select count(*) into v_used from public.balance_views where user_id = u and viewed_at >= v_month;
  if not exists (select 1 from public.balance_views where user_id = u and payment_method_id = p_payment_method and viewed_at > now() - interval '24 hours') then
    if v_limit is not null and v_used >= v_limit then
      return jsonb_build_object('status', 'limit', 'used', v_used, 'limit', v_limit, 'reset_at', v_next);
    end if;
    insert into public.balance_views (user_id, payment_method_id) values (u, p_payment_method);
    v_used := v_used + 1; v_counted := true;
  end if;
  return jsonb_build_object('status', 'ok', 'counted', v_counted, 'used', v_used, 'limit', v_limit, 'reset_at', v_next, 'reports', v_reports);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.billing_apply(p_user uuid, p_event_id text, p_type text, p_event_ms bigint, p_effect jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_at timestamptz := to_timestamp(p_event_ms / 1000.0);
  v_n integer; v_last timestamptz; v_granted integer;
  e jsonb := p_effect -> 'entitlement';
  s jsonb := p_effect -> 'sparks';
  pk jsonb := p_effect -> 'pack';
  rc jsonb := p_effect -> 'receipt';
  v_from uuid;
begin
  insert into public.billing_events (provider, event_id, type, user_id, event_at, store, product_id, price_micros, currency)
  values ('revenuecat', p_event_id, p_type, p_user, v_at, rc ->> 'store', rc ->> 'product_id', (rc ->> 'price_micros')::bigint, rc ->> 'currency')
  on conflict (provider, event_id) do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then return 'duplicate'; end if;

  perform pg_advisory_xact_lock(hashtextextended('billing:' || p_user::text, 0));

  if pk is not null then
    if pk ->> 'action' = 'purchase' then
      v_granted := public.spark_pack_grant(p_user, pk ->> 'store', pk ->> 'store_txn', pk ->> 'product_id', (pk ->> 'price_micros')::bigint, pk ->> 'currency', v_at);
    elsif pk ->> 'action' = 'refund' then
      perform public.spark_pack_refund(pk ->> 'store_txn');
    end if;
    update public.billing_events set outcome = 'applied' where provider = 'revenuecat' and event_id = p_event_id;
    return 'applied';
  end if;

  select last_event_at into v_last from public.user_entitlements where user_id = p_user;
  if v_last is not null and v_at < v_last then
    update public.billing_events set outcome = 'stale' where provider = 'revenuecat' and event_id = p_event_id;
    return 'stale';
  end if;

  if (p_effect -> 'transfer') is not null then
    for v_from in select (jsonb_array_elements_text(p_effect -> 'transfer' -> 'from'))::uuid loop
      if v_from <> p_user then
        update public.user_entitlements set status = 'expired', will_renew = false, store_original_txn = null, last_event_at = v_at, updated_at = now() where user_id = v_from;
      end if;
    end loop;
  end if;

  if e is not null then
    insert into public.user_entitlements as ue (user_id, plan_key, status, source, trial_ends_at, current_period_end, canceled_at, will_renew, product_id, store, store_original_txn, grace_ends_at, last_event_at)
    values (p_user, e ->> 'plan_key', e ->> 'status', e ->> 'source', (e ->> 'trial_ends_at')::timestamptz, (e ->> 'current_period_end')::timestamptz,
            (e ->> 'canceled_at')::timestamptz, (e ->> 'will_renew')::boolean, e ->> 'product_id', e ->> 'store', e ->> 'store_original_txn', (e ->> 'grace_ends_at')::timestamptz, v_at)
    on conflict (user_id) do update set
      plan_key = excluded.plan_key, status = excluded.status, source = excluded.source, trial_ends_at = excluded.trial_ends_at,
      current_period_end = excluded.current_period_end, canceled_at = excluded.canceled_at, will_renew = excluded.will_renew,
      product_id = excluded.product_id, store = excluded.store, store_original_txn = excluded.store_original_txn,
      grace_ends_at = excluded.grace_ends_at, last_event_at = v_at, updated_at = now();
  end if;
  if nullif(p_effect ->> 'country', '') is not null then
    update public.user_entitlements set store_country = upper(left(p_effect ->> 'country', 2)) where user_id = p_user;
  end if;

  if coalesce((p_effect ->> 'endTrial')::boolean, false) then
    update public.spark_allowances set period_end = greatest(period_start, now())
      where user_id = p_user and kind = 'trial' and period_start <= now() and period_end > now();
  end if;

  if s is not null then
    case s ->> 'action'
      when 'open' then
        v_granted := coalesce((s ->> 'granted')::integer, (select (limits ->> 'sparks_per_month')::integer from public.plans where key = 'plus'), 0);
        if v_granted > 0 then perform public.spark_open_plan_period(p_user, (s ->> 'start')::timestamptz, (s ->> 'end')::timestamptz, v_granted, s ->> 'ref'); end if;
      when 'end' then perform public.spark_end_plan_period(p_user, v_at);
      when 'restore' then perform public.spark_restore_plan_period(p_user);
      else null;
    end case;
  end if;

  update public.billing_events set outcome = 'applied' where provider = 'revenuecat' and event_id = p_event_id;
  return 'applied';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.billing_enabled()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select (value ->> 'enabled')::boolean from public.platform_settings where key = 'billing'), false)
$function$
;
CREATE OR REPLACE FUNCTION public.billing_note(p_user uuid, p_event_id text, p_type text, p_event_ms bigint)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into public.billing_events (provider, event_id, type, user_id, event_at, outcome)
  values ('revenuecat', p_event_id, p_type, p_user, to_timestamp(p_event_ms / 1000.0), 'ignored')
  on conflict (provider, event_id) do nothing
$function$
;
CREATE OR REPLACE FUNCTION public.budget_plans_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_max numeric; v_count integer;
begin
  if new.deleted_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.deleted_at is null then return new; end if;
  if not public.billing_enabled() then return new; end if;
  v_max := (public.ai_effective_limits(new.user_id) ->> 'budget_plans_max')::numeric;
  if v_max is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('plans:' || new.user_id::text, 0));
  select count(*) into v_count from public.budget_plans p where p.user_id = new.user_id and p.deleted_at is null and p.id <> new.id;
  if v_count >= v_max then
    raise exception 'budget_plans_max' using errcode = '23514', detail = 'The plan limit of this account is reached.';
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.bump_sms_keyword(p_keyword text, p_lang text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  insert into public.sms_keyword_pool (keyword, lang)
  values (p_keyword, p_lang)
  on conflict (keyword) do update
    set hit_count = public.sms_keyword_pool.hit_count + 1,
        last_seen = now(),
        lang = coalesce(public.sms_keyword_pool.lang, excluded.lang);
$function$
;
CREATE OR REPLACE FUNCTION public.bump_sms_sender(p_sender text, p_is_txn boolean)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  insert into public.sms_sender_pool (sender, txn_count)
  values (p_sender, case when p_is_txn then 1 else 0 end)
  on conflict (sender) do update
    set hit_count = public.sms_sender_pool.hit_count + 1,
        txn_count = public.sms_sender_pool.txn_count + (case when p_is_txn then 1 else 0 end),
        last_seen = now();
$function$
;
CREATE OR REPLACE FUNCTION public.bump_sms_template_failure(p_template_id uuid, p_hard boolean DEFAULT false, p_reason text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
begin
  return public.bump_sms_template_failure_v2(p_template_id, p_hard, p_reason, null);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.bump_sms_template_failure_v2(p_template_id uuid, p_hard boolean DEFAULT false, p_reason text DEFAULT NULL::text, p_user_id uuid DEFAULT NULL::uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare t record; cfg record; rate numeric; should_quarantine boolean := false; v_users int;
  v_system boolean := coalesce(p_reason, '') like 'zero_variance%';
begin
  select * into t from sms_tracking_templates_ai where id = p_template_id;
  if not found then return 'not_found'; end if;

  if t.status <> 'active' then
    update sms_tracking_templates_ai set failure_count = failure_count + 1, updated_at = now()
     where id = p_template_id;
    return t.status;
  end if;

  update sms_tracking_templates_ai
     set failure_count = failure_count + 1, hard_fail = hard_fail or p_hard, updated_at = now()
   where id = p_template_id returning * into t;

  if p_hard then
    if v_system or t.user_id is not null then
      should_quarantine := true;
    else
      if p_user_id is not null then
        insert into sms_template_hard_signals (template_id, user_id, reason)
        values (p_template_id, p_user_id, left(p_reason, 200))
        on conflict (template_id, user_id) do update set created_at = now(), reason = excluded.reason;
      end if;
      select count(*) into v_users from sms_template_hard_signals
       where template_id = p_template_id and created_at > now() - interval '30 days';
      should_quarantine := v_users >= 2;
    end if;
  else
    select * into cfg from sms_promotion_config where id = 1;
    if found and t.match_count >= cfg.min_matches_before_retire then
      rate := t.failure_count::numeric / greatest(t.match_count, 1)::numeric;
      should_quarantine := rate > cfg.max_failure_rate;
    end if;
  end if;

  if should_quarantine then
    update sms_tracking_templates_ai
       set status = 'quarantined', hard_fail = hard_fail or p_hard, prev_tier = tier,
           quarantined_at = now(), updated_at = now()
     where id = p_template_id;
    return 'quarantined';
  end if;
  return 'active';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.cancel_subscription(p_subscription_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_sub public.subscriptions;
BEGIN
  SELECT * INTO v_sub FROM public.subscriptions WHERE id = p_subscription_id;
  IF v_sub IS NULL OR v_sub.user_id <> v_user THEN
    RAISE EXCEPTION 'Subscription not found or not owned by caller';
  END IF;

  UPDATE public.subscriptions
  SET status = 'cancelled', cancelled_at = now()
  WHERE id = p_subscription_id;

  IF v_sub.linked_recurring_expense_id IS NOT NULL THEN
    UPDATE public.recurring_expenses SET is_active = false
    WHERE id = v_sub.linked_recurring_expense_id;
  END IF;
END $function$
;
CREATE OR REPLACE FUNCTION public.cast_feedback_vote(p_user uuid, p_ticket uuid, p_value integer, p_threshold integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE t support_tickets%ROWTYPE; score integer; queued boolean := false;
BEGIN
  SELECT * INTO t FROM support_tickets WHERE id = p_ticket AND board_state <> 'hidden' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF p_value = 0 THEN DELETE FROM feedback_votes WHERE ticket_id = p_ticket AND user_id = p_user;
  ELSE INSERT INTO feedback_votes (ticket_id, user_id, value) VALUES (p_ticket, p_user, p_value)
       ON CONFLICT (ticket_id, user_id) DO UPDATE SET value = EXCLUDED.value; END IF;
  SELECT coalesce(sum(value), 0) INTO score FROM feedback_votes WHERE ticket_id = p_ticket;
  UPDATE support_tickets SET votes = score WHERE id = p_ticket;
  IF score >= p_threshold AND t.linear_issue_id IS NULL THEN
    INSERT INTO integration_outbox (kind, ticket_id, idempotency_key, payload)
    VALUES ('linear.issue', p_ticket, 'ticket:' || p_ticket::text,
            jsonb_build_object('number', t.number, 'kind', 'feature', 'area', t.area, 'severity', 'normal',
                               'subject', left(coalesce(t.board_title, t.subject), 200), 'platform', t.platform, 'version', t.app_version))
    ON CONFLICT (idempotency_key) DO NOTHING;
    queued := FOUND;
  END IF;
  RETURN jsonb_build_object('votes', score, 'queued', queued);
END $function$
;
CREATE OR REPLACE FUNCTION public.check_email_exists(p_email text)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select exists (
    select 1 from auth.users where lower(email) = lower(p_email) limit 1
  );
$function$
;
CREATE OR REPLACE FUNCTION public.check_email_status(p_email text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select jsonb_build_object(
    'exists', exists(select 1 from auth.users where lower(email) = lower(p_email)),
    'verified', exists(
      select 1 from auth.users
      where lower(email) = lower(p_email)
        and email_confirmed_at is not null
    )
  );
$function$
;
CREATE OR REPLACE FUNCTION public.check_sms_promotion_eligibility()
 RETURNS TABLE(template_id uuid, sender text, match_count integer, unique_user_count integer, age_days integer, failure_rate numeric, avg_ai_confidence numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
begin
  return query
  select t.id, t.sender, t.match_count, t.unique_user_count,
    extract(day from now() - t.created_at)::int,
    coalesce((select count(case when l.parsed_ok = false then 1 end)::numeric / nullif(count(*)::numeric, 0)
              from sms_parse_log l where l.sender = t.sender and l.created_at > t.created_at), 0),
    coalesce(t.avg_ai_confidence, 1.0)
  from sms_tracking_templates_ai t, sms_promotion_config c
  where t.tier = 'template' and t.status = 'active' and t.merged_into is null and t.ai_enabled = true
    and coalesce(t.failure_count, 0) = 0 and coalesce(t.hard_fail, false) = false
    and t.match_count >= c.min_match_count
    -- Two distinct users is the floor for promotion without staff; a single-user template is a candidate (below).
    and t.unique_user_count >= greatest(c.min_unique_users, 2)
    and extract(day from now() - t.created_at) >= greatest(c.min_age_days, 7)
    and coalesce(t.avg_ai_confidence, 1.0) >= c.min_avg_confidence
    and coalesce((select count(case when l.parsed_ok = false then 1 end)::numeric / nullif(count(*)::numeric, 0)
                  from sms_parse_log l where l.sender = t.sender and l.created_at > t.created_at), 0) <= c.max_failure_rate;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.cleanup_abandoned_anon_users()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'private', 'pg_temp'
AS $function$
declare
  v_deleted int := 0;
  v_id uuid;
begin
  if coalesce((select value from public.platform_settings where key = 'anon_cleanup_enabled'), 'false'::jsonb) <> 'true'::jsonb then
    return 0;
  end if;
  for v_id in
    select id from private.anon_cleanup_candidates where would_delete order by created_at limit 50
  loop
    begin
      delete from auth.users where id = v_id and is_anonymous;
      v_deleted := v_deleted + 1;
    exception when others then
      raise warning 'cleanup_abandoned_anon_users: skipped % (%)', v_id, sqlerrm;
    end;
  end loop;
  return v_deleted;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.cleanup_expired_trusted_devices()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with deleted as (
    delete from public.trusted_devices
    where last_used_at < now() - interval '180 days'
    returning 1
  )
  select count(*)::int from deleted;
$function$
;
CREATE OR REPLACE FUNCTION public.client_crash_stamp_resolved()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.status = 'resolved' AND OLD.status IS DISTINCT FROM 'resolved' THEN
    NEW.resolved_at := now();
    NEW.resolved_build := NEW.build;
  ELSIF NEW.status <> 'resolved' AND OLD.status = 'resolved' THEN
    NEW.resolved_at := NULL;
    NEW.resolved_build := NULL;
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.coming_soon_notify(p_feature text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into public.coming_soon_interest (user_id, feature) values (auth.uid(), p_feature) on conflict do nothing;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.correct_savings_balance(p_account_id uuid, p_new_balance numeric, p_notes text DEFAULT NULL::text, p_transaction_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_tx_id uuid := COALESCE(p_transaction_id, gen_random_uuid());
  v_acc public.savings_accounts;
  v_delta numeric;
BEGIN
  SELECT * INTO v_acc FROM public.savings_accounts WHERE id = p_account_id;
  IF v_acc IS NULL OR v_acc.user_id <> v_user THEN
    RAISE EXCEPTION 'Savings account not found or not owned by caller';
  END IF;

  v_delta := p_new_balance - v_acc.current_balance;

  INSERT INTO public.savings_transactions (id, user_id, account_id, kind, amount, currency, transaction_date, balance_after, notes)
  VALUES (v_tx_id, v_user, p_account_id, 'correct', ABS(v_delta), v_acc.currency, CURRENT_DATE, p_new_balance, p_notes);

  UPDATE public.savings_accounts
  SET current_balance = p_new_balance
  WHERE id = p_account_id;
  RETURN v_tx_id;
END $function$
;
CREATE OR REPLACE FUNCTION public.correct_savings_balance_v2(p_account_id uuid, p_new_balance numeric, p_local_date date, p_transaction_id uuid, p_notes text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_acc public.savings_accounts;
  v_ex public.savings_transactions;
  v_rows int;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF p_new_balance IS NULL OR NOT (p_new_balance >= 0 AND p_new_balance < 1e16) THEN RAISE EXCEPTION 'balance must be zero or positive'; END IF;
  IF p_local_date IS NULL OR p_transaction_id IS NULL THEN RAISE EXCEPTION 'local date and transaction id are required'; END IF;
  SELECT * INTO v_acc FROM public.savings_accounts WHERE id = p_account_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Savings account not found or not owned by caller'; END IF;
  SELECT * INTO v_ex FROM public.savings_transactions WHERE id = p_transaction_id;
  IF FOUND THEN
    IF v_ex.user_id <> v_user OR v_ex.account_id <> p_account_id OR v_ex.kind <> 'correct' THEN
      RAISE EXCEPTION 'transaction id already used';
    END IF;
    RETURN v_ex.id;
  END IF;
  IF v_acc.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Savings account is deleted'; END IF;
  INSERT INTO public.savings_transactions (id, user_id, account_id, kind, amount, currency, transaction_date, balance_after, notes, occurred_at)
  VALUES (p_transaction_id, v_user, p_account_id, 'correct', ABS(p_new_balance - COALESCE(v_acc.current_balance, 0)), v_acc.currency, p_local_date, p_new_balance, p_notes, now())
  ON CONFLICT (id) DO NOTHING;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN RAISE EXCEPTION 'transaction id already used'; END IF;
  UPDATE public.savings_accounts SET current_balance = p_new_balance WHERE id = p_account_id;
  RETURN p_transaction_id;
END $function$
;
CREATE OR REPLACE FUNCTION public.db_retention()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE n integer := 0; m integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.app_analytics_daily WHERE day < current_date - 400 LIMIT 1)
     AND NOT EXISTS (SELECT 1 FROM public.sms_parse_log WHERE status = 'rejected' AND received_at < now() - interval '365 days' LIMIT 1)
     AND NOT EXISTS (SELECT 1 FROM public.paywall_views WHERE viewed_at < now() - interval '400 days' LIMIT 1) THEN
    RETURN 0;
  END IF;
  DELETE FROM public.app_analytics_daily WHERE day < current_date - 400;
  GET DIAGNOSTICS m = ROW_COUNT; n := n + m;
  DELETE FROM public.paywall_views WHERE viewed_at < now() - interval '400 days';
  GET DIAGNOSTICS m = ROW_COUNT; n := n + m;
  WITH d AS (
    DELETE FROM public.sms_parse_log l
     WHERE l.id IN (SELECT id FROM public.sms_parse_log
                     WHERE status = 'rejected' AND received_at < now() - interval '365 days'
                       AND expense_id IS NULL AND income_id IS NULL AND debt_payment_id IS NULL AND savings_transaction_id IS NULL
                       AND paired_log_id IS NULL AND discard_requested_at IS NULL
                     LIMIT 2000)
       AND NOT EXISTS (SELECT 1 FROM public.expenses e WHERE e.sms_log_id = l.id)
       AND NOT EXISTS (SELECT 1 FROM public.income_events i WHERE i.sms_log_id = l.id)
       AND NOT EXISTS (SELECT 1 FROM public.sms_parse_log o WHERE o.paired_log_id = l.id)
    RETURNING 1)
  SELECT count(*) INTO m FROM d; n := n + m;
  RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.debt_payments_autolink_expense()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.deleted_at IS NULL AND NOT EXISTS (
    SELECT 1 FROM public.expenses WHERE linked_debt_payment_id = NEW.id AND deleted_at IS NULL) THEN
    UPDATE public.expenses SET linked_debt_payment_id = NEW.id
    WHERE id = (
      SELECT e.id FROM public.expenses e
      WHERE e.user_id = NEW.user_id AND e.is_debt_payment AND e.linked_debt_payment_id IS NULL
        AND e.deleted_at IS NULL AND e.linked_debt_id = NEW.debt_id
        AND e.expense_date = NEW.payment_date
        AND e.payment_method_id IS NOT DISTINCT FROM NEW.payment_method_id
        AND (abs(e.amount - NEW.amount) < 0.01
             OR abs(COALESCE((to_jsonb(NEW) ->> 'amount_in_base')::numeric, -1) - e.amount) < 0.01
             OR abs(COALESCE((to_jsonb(NEW) ->> 'original_amount')::numeric, -1) - e.amount) < 0.01)
      ORDER BY e.created_at, e.id
      LIMIT 1);
  END IF;
  RETURN NULL;
END $function$
;
CREATE OR REPLACE FUNCTION public.deposit_to_savings(p_account_id uuid, p_amount numeric, p_currency currency_code, p_notes text DEFAULT NULL::text, p_date date DEFAULT CURRENT_DATE, p_transaction_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_tx_id uuid := COALESCE(p_transaction_id, gen_random_uuid());
  v_acc public.savings_accounts;
BEGIN
  SELECT * INTO v_acc FROM public.savings_accounts WHERE id = p_account_id;
  IF v_acc IS NULL OR v_acc.user_id <> v_user THEN
    RAISE EXCEPTION 'Savings account not found or not owned by caller';
  END IF;
  IF p_amount <= 0 THEN RAISE EXCEPTION 'Deposit amount must be positive'; END IF;

  INSERT INTO public.savings_transactions (id, user_id, account_id, kind, amount, currency, transaction_date, notes)
  VALUES (v_tx_id, v_user, p_account_id, 'deposit', p_amount, p_currency, p_date, p_notes);

  IF NOT private.savings_delta_enabled() THEN
    UPDATE public.savings_accounts
    SET current_balance = current_balance + p_amount
    WHERE id = p_account_id;
  END IF;
  RETURN v_tx_id;
END $function$
;
CREATE OR REPLACE FUNCTION public.deposit_to_savings_v2(p_account_id uuid, p_amount numeric, p_currency currency_code, p_local_date date, p_transaction_id uuid, p_notes text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_acc public.savings_accounts;
  v_ex public.savings_transactions;
  v_new numeric;
  v_rows int;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF p_amount IS NULL OR NOT (p_amount > 0 AND p_amount < 1e16) THEN RAISE EXCEPTION 'Deposit amount must be positive'; END IF;
  IF p_local_date IS NULL OR p_transaction_id IS NULL THEN RAISE EXCEPTION 'local date and transaction id are required'; END IF;

  SELECT * INTO v_acc FROM public.savings_accounts
    WHERE id = p_account_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Savings account not found or not owned by caller'; END IF;

  SELECT * INTO v_ex FROM public.savings_transactions WHERE id = p_transaction_id;
  IF FOUND THEN
    IF v_ex.user_id <> v_user OR v_ex.account_id <> p_account_id OR v_ex.kind <> 'deposit' THEN
      RAISE EXCEPTION 'transaction id already used';
    END IF;
    RETURN v_ex.id;
  END IF;

  IF v_acc.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Savings account is deleted'; END IF;
  IF p_currency IS DISTINCT FROM v_acc.currency THEN RAISE EXCEPTION 'currency mismatch: pocket is %', v_acc.currency; END IF;

  v_new := COALESCE(v_acc.current_balance, 0) + p_amount;
  INSERT INTO public.savings_transactions (id, user_id, account_id, kind, amount, currency, transaction_date, balance_after, notes, occurred_at)
  VALUES (p_transaction_id, v_user, p_account_id, 'deposit', p_amount, v_acc.currency, p_local_date, v_new, p_notes, now())
  ON CONFLICT (id) DO NOTHING;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN RAISE EXCEPTION 'transaction id already used'; END IF;

  -- Delta mode: the insert above already moved the balance through trg_savings_tx_delta.
  IF NOT private.savings_delta_enabled() THEN
    UPDATE public.savings_accounts SET current_balance = v_new WHERE id = p_account_id;
  END IF;
  RETURN p_transaction_id;
END $function$
;
CREATE OR REPLACE FUNCTION public.detect_zero_variance_templates(p_min_matches integer DEFAULT 4)
 RETURNS TABLE(template_id uuid, distinct_bodies integer, amount numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT l.matched_template_id, count(DISTINCT l.sms_hash)::int, min(l.amount)
    FROM sms_parse_log l JOIN sms_tracking_templates_ai t ON t.id = l.matched_template_id
   WHERE l.matched_template_id IS NOT NULL AND l.amount IS NOT NULL AND l.sms_hash IS NOT NULL
     AND l.received_at > now() - interval '90 days' AND t.status = 'active' AND t.hard_fail = false
   GROUP BY l.matched_template_id
  HAVING count(DISTINCT l.sms_hash) >= p_min_matches AND count(DISTINCT l.amount) = 1;
$function$
;
CREATE OR REPLACE FUNCTION public.entitlement_grants(p_status text, p_trial_ends timestamp with time zone, p_period_end timestamp with time zone, p_grace_ends timestamp with time zone, p_now timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case p_status
    when 'trialing' then p_trial_ends is null or p_trial_ends > p_now
    when 'active' then p_period_end is null or p_period_end > p_now
    when 'canceled' then p_period_end is not null and p_period_end > p_now
    when 'past_due' then coalesce(p_grace_ends, p_period_end + interval '3 days') is null or coalesce(p_grace_ends, p_period_end + interval '3 days') > p_now
    else false
  end
$function$
;
CREATE OR REPLACE FUNCTION public.expense_inherit_exclusion()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.spend_exclusion IS NULL AND NEW.payment_method_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM payment_methods m
    WHERE m.id = NEW.payment_method_id
      AND (m.excluded OR EXISTS (SELECT 1 FROM payment_methods p WHERE p.id = m.parent_id AND p.excluded))
  ) THEN
    NEW.spend_exclusion := 'method';
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.expenses_autolink_debt_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.linked_debt_payment_id IS NULL AND NEW.is_debt_payment AND NEW.linked_debt_id IS NOT NULL
     AND NEW.deleted_at IS NULL THEN
    NEW.linked_debt_payment_id := public.find_unclaimed_debt_payment(
      NEW.user_id, NEW.linked_debt_id, NEW.expense_date, NEW.amount, NEW.payment_method_id, NEW.id);
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.find_unclaimed_debt_payment(p_user uuid, p_debt uuid, p_date date, p_amount numeric, p_pm uuid, p_expense_id uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT p.id FROM public.debt_payments p
  WHERE p.user_id = p_user AND p.debt_id = p_debt AND p.deleted_at IS NULL
    AND p.payment_date = p_date
    AND p.payment_method_id IS NOT DISTINCT FROM p_pm
    AND (abs(p.amount - p_amount) < 0.01
         OR abs(COALESCE((to_jsonb(p) ->> 'amount_in_base')::numeric, -1) - p_amount) < 0.01
         OR abs(COALESCE((to_jsonb(p) ->> 'original_amount')::numeric, -1) - p_amount) < 0.01)
    AND NOT EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.linked_debt_payment_id = p.id AND e.deleted_at IS NULL AND e.id <> p_expense_id)
  ORDER BY p.created_at, p.id
  LIMIT 1
$function$
;
CREATE OR REPLACE FUNCTION public.get_sms_keyword_pool(top_n integer DEFAULT 200)
 RETURNS TABLE(keyword text, lang text, hit_count integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select keyword, lang, hit_count
  from public.sms_keyword_pool
  order by hit_count desc
  limit least(greatest(1, top_n), 1000);
$function$
;
CREATE OR REPLACE FUNCTION public.guard_profile_server_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.welcome_email_sent_at := null;
      new.data_reset_at := null;
    else
      new.welcome_email_sent_at := old.welcome_email_sent_at;
      new.data_reset_at := old.data_reset_at;
    end if;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.member_numbers (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.loyalty_accounts (user_id, tier_key) values (new.id, 'silver') on conflict (user_id) do nothing;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.housekeeping(p_analytics_days integer DEFAULT 120)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r jsonb := '{}'::jsonb;
  n integer; total integer; t text; k integer;
BEGIN
  PERFORM analytics_rollup();

  DELETE FROM ai_reservations WHERE created_at < now() - interval '7 days' AND (settled OR expires_at < now());
  GET DIAGNOSTICS n = ROW_COUNT;
  r := r || jsonb_build_object('ai_reservations', n);

  total := 0;
  FOR k IN 1..20 LOOP
    WITH d AS (
      DELETE FROM ai_usage_events WHERE id IN (SELECT id FROM ai_usage_events WHERE created_at < now() - interval '90 days' ORDER BY id LIMIT 20000)
      RETURNING user_id, feature, model, in_tokens, cached_tokens, out_tokens, units, latency_ms, status, created_at
    ), a AS (
      SELECT (created_at AT TIME ZONE 'UTC')::date AS day, user_id, feature, COALESCE(model, 'unknown') AS model,
             count(*)::int AS calls, (count(*) FILTER (WHERE status <> 'ok'))::int AS failed,
             COALESCE(sum(in_tokens), 0) AS s_in, COALESCE(sum(cached_tokens), 0) AS s_cached, COALESCE(sum(out_tokens), 0) AS s_out,
             COALESCE(sum(units), 0) AS s_units, COALESCE(sum(latency_ms), 0) AS s_lat
      FROM d GROUP BY 1, 2, 3, 4
    )
    INSERT INTO ai_usage_daily AS x (day, user_id, feature, model, calls, failed_calls, in_tokens, cached_tokens, out_tokens, units, latency_ms_total)
    SELECT day, user_id, feature, model, calls, failed, s_in, s_cached, s_out, s_units, s_lat FROM a
    ON CONFLICT (day, user_id, feature, model) DO UPDATE SET
      calls = x.calls + EXCLUDED.calls, failed_calls = x.failed_calls + EXCLUDED.failed_calls, in_tokens = x.in_tokens + EXCLUDED.in_tokens,
      cached_tokens = x.cached_tokens + EXCLUDED.cached_tokens, out_tokens = x.out_tokens + EXCLUDED.out_tokens,
      units = x.units + EXCLUDED.units, latency_ms_total = x.latency_ms_total + EXCLUDED.latency_ms_total;
    GET DIAGNOSTICS n = ROW_COUNT;
    EXIT WHEN n = 0;
    total := total + n;
  END LOOP;
  r := r || jsonb_build_object('ai_usage_rolled', total);

  DELETE FROM ai_chats WHERE last_at < now() - interval '90 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  r := r || jsonb_build_object('ai_chats', n);

  DELETE FROM notifications WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  r := r || jsonb_build_object('notifications', n);

  DELETE FROM email_log WHERE created_at < now() - interval '180 days' AND status NOT IN ('bounced', 'complained');
  DELETE FROM email_log WHERE created_at < now() - interval '365 days';
  DELETE FROM admin_sessions WHERE COALESCE(revoked_at, expires_at) < now() - interval '30 days';

  total := 0;
  FOREACH t IN ARRAY ARRAY[
    'expenses','income_events','income_sources','debts','debt_payments','goals','budget_plans','budget_categories','budget_subcategories',
    'budget_plan_activations','payment_methods','receipts','recurring_debt_payments','recurring_expenses','recurring_savings_deposits',
    'savings_accounts','savings_holdings','savings_transactions','subscriptions','buddgy_memories','account_adjustments','planner_answers'
  ] LOOP
    FOR k IN 1..20 LOOP
      EXECUTE format('DELETE FROM public.%I WHERE id IN (SELECT id FROM public.%I WHERE deleted_at < now() - interval ''90 days'' ' || private.tombstone_purge_guard(t) || ' LIMIT 2000)', t, t);
      GET DIAGNOSTICS n = ROW_COUNT;
      EXIT WHEN n = 0;
      total := total + n;
    END LOOP;
  END LOOP;
  r := r || jsonb_build_object('tombstones', total);

  DELETE FROM account_balance_reports WHERE reported_at < now() - interval '14 days';
  RETURN r;
END $function$
;
CREATE OR REPLACE FUNCTION public.increment_sms_template_match_count(p_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  update public.sms_tracking_templates_ai
  set match_count = match_count + 1, last_matched_at = now(), updated_at = now()
  where id = p_id;
$function$
;
CREATE OR REPLACE FUNCTION public.integration_outbox_claim(p_limit integer)
 RETURNS SETOF integration_outbox
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  UPDATE integration_outbox o
  SET attempts = o.attempts + 1,
      next_attempt_at = now() + (interval '1 minute' * power(2, least(o.attempts, 8))::int)
  WHERE o.id IN (
    SELECT id FROM integration_outbox
    WHERE status IN ('pending', 'failed') AND next_attempt_at <= now()
    ORDER BY next_attempt_at
    LIMIT GREATEST(1, LEAST(p_limit, 20))
    FOR UPDATE SKIP LOCKED
  )
  RETURNING o.*;
$function$
;
CREATE OR REPLACE FUNCTION public.jsonb_counts_add(a jsonb, b jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) FROM (
    SELECT k, sum(v)::int AS v FROM (
      SELECT key AS k, value::int AS v FROM jsonb_each_text(CASE WHEN jsonb_typeof(a) = 'object' THEN a ELSE '{}'::jsonb END) WHERE value ~ '^[0-9]{1,9}$'
      UNION ALL
      SELECT key, value::int FROM jsonb_each_text(CASE WHEN jsonb_typeof(b) = 'object' THEN b ELSE '{}'::jsonb END) WHERE value ~ '^[0-9]{1,9}$'
    ) s GROUP BY k ORDER BY sum(v) DESC LIMIT 40
  ) t
$function$
;
CREATE OR REPLACE FUNCTION public.latest_balance_reports()
 RETURNS SETOF account_balance_reports
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT r.id, r.user_id, r.payment_method_id, r.balance, r.currency, r.reported_at, r.source, r.sms_parse_log_id, r.created_at
  FROM (
    SELECT t.*, row_number() OVER (PARTITION BY t.payment_method_id ORDER BY t.reported_at DESC) AS rn
    FROM public.account_balance_reports t WHERE t.user_id = (SELECT auth.uid())
  ) r WHERE r.rn <= 2
$function$
;
CREATE OR REPLACE FUNCTION public.learn_sms_sender_currency(p_user uuid, p_sender text, p_currency currency_code, p_confirmed boolean)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  insert into public.sms_sender_currency (user_id, sender, currency, confirmed)
  values (p_user, p_sender, p_currency, p_confirmed)
  on conflict (user_id, sender) do update
    set hit_count = public.sms_sender_currency.hit_count + 1,
        updated_at = now(),
        -- A confirmed mapping is sticky; only overwrite currency when confirming,
        -- or while still unconfirmed (refine the guess).
        currency = case
          when p_confirmed then p_currency
          when public.sms_sender_currency.confirmed then public.sms_sender_currency.currency
          else p_currency end,
        confirmed = public.sms_sender_currency.confirmed or p_confirmed;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_award(p_user uuid, p_points integer, p_reason text, p_ref text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_n integer;
begin
  if p_points <= 0 then return 0; end if;
  insert into public.loyalty_ledger (user_id, delta, reason, ref, actor_id) values (p_user, p_points, left(p_reason, 200), p_ref, null)
  on conflict (user_id, reason, ref) where actor_id is null and ref is not null do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then return 0; end if;
  insert into public.loyalty_accounts (user_id) values (p_user) on conflict (user_id) do nothing;
  update public.loyalty_accounts set points_balance = points_balance + p_points, lifetime_points = lifetime_points + p_points, updated_at = now() where user_id = p_user;
  perform public.loyalty_refresh_tier(p_user);
  return p_points;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_credits()
 RETURNS TABLE(number smallint, credit_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select f.number, case when f.credit_name_status = 'approved' then f.credit_name end
  from public.founders f
  where f.retired_at is null
    and (exists (select 1 from public.founders me where me.user_id = auth.uid()) or exists (select 1 from public.beta_testers b where b.user_id = auth.uid()))
  order by f.number
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_decide_credit_name(p_user uuid, p_approve boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare f public.founders%rowtype;
begin
  select * into f from public.founders where user_id = p_user for update;
  if not found or f.credit_name_status <> 'pending' then raise exception 'not_pending'; end if;
  if p_approve then
    update public.founders set credit_name = credit_name_requested, credit_name_status = 'approved' where user_id = p_user;
    return 'approved';
  end if;
  update public.founders set credit_name_status = 'rejected' where user_id = p_user;
  return 'rejected';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_decide_founder(p_user uuid, p_actor uuid, p_approve boolean, p_credit_name text DEFAULT NULL::text)
 RETURNS smallint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.loyalty_program%rowtype;
  c public.founder_candidates%rowtype;
  v_number smallint;
begin
  perform pg_advisory_xact_lock(hashtextextended('founders', 0));
  select * into c from public.founder_candidates where user_id = p_user for update;
  if not found or c.decision is not null then raise exception 'not_pending'; end if;
  if not p_approve then
    update public.founder_candidates set decision = 'rejected', decided_at = now(), decided_by = p_actor where user_id = p_user;
    return null;
  end if;
  select * into p from public.loyalty_program;
  if not found then raise exception 'program_closed'; end if;
  if exists (select 1 from public.admin_staff s where s.user_id = p_user) then raise exception 'staff'; end if;
  select coalesce(max(number), 0) + 1 into v_number from public.founders;
  if v_number > p.founder_cap then raise exception 'cap_reached'; end if;
  insert into public.founders (number, user_id, cohort, qualified_at, credit_name)
  values (v_number, p_user, case when exists (select 1 from public.beta_testers b where b.user_id = p_user) then 'beta' else 'public' end, c.qualified_at, nullif(left(btrim(coalesce(p_credit_name, '')), 60), ''));
  update public.founder_candidates set decision = 'approved', decided_at = now(), decided_by = p_actor where user_id = p_user;
  insert into public.loyalty_events (user_id, kind, period_key, meta) values (p_user, 'founder_granted', v_number::text, '{}'::jsonb) on conflict do nothing;
  return v_number;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_grant_founders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p public.loyalty_program%rowtype; n integer; v_since timestamptz := now() - interval '3 days'; v_ids uuid[];
begin
  select * into p from public.loyalty_program;
  if not found or now() < p.founder_window_opens or now() > p.founder_window_closes then return 0; end if;
  perform pg_advisory_xact_lock(hashtextextended('founders', 0));
  if (select count(*) from public.founders) >= p.founder_cap then return 0; end if;
  select coalesce(array_agg(x.user_id), '{}') into v_ids from (
    select e.user_id from public.expenses e where e.updated_at >= v_since
    union select i.user_id from public.income_events i where i.updated_at >= v_since
    union select s.user_id from public.savings_transactions s where s.updated_at >= v_since
    union select l.user_id from public.sms_parse_log l where l.user_confirmed_at >= v_since
  ) x
  where not exists (select 1 from public.founders f where f.user_id = x.user_id)
    and not exists (select 1 from public.founder_candidates fc where fc.user_id = x.user_id);
  if cardinality(v_ids) = 0 then return 0; end if;
  insert into public.founder_candidates (user_id, qualified_at)
  select b.user_id, b.qualified_at from public.loyalty_founder_bar(v_ids) b
  where exists (select 1 from public.loyalty_action_days a where a.user_id = b.user_id and a.day >= p.founder_window_opens::date)
  on conflict (user_id) do nothing;
  get diagnostics n = row_count;
  return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.loyalty_local_day(p_ts timestamp with time zone, p_tz text)
 RETURNS date
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
begin
  return (p_ts at time zone coalesce(nullif(p_tz, ''), 'UTC'))::date;
exception when others then
  return (p_ts at time zone 'UTC')::date;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_next_founder_number()
 RETURNS smallint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when p.founder_cap is null then null
              when coalesce((select max(number) from public.founders), 0) + 1 > p.founder_cap then null
              else (coalesce((select max(number) from public.founders), 0) + 1)::smallint end
  from (select (select founder_cap from public.loyalty_program limit 1) as founder_cap) p
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_record_week_check(p_week text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  u uuid := auth.uid();
  v_tz text; v_wsd smallint; v_today date; v_this date; v_w date;
  v_acc public.loyalty_accounts%rowtype;
  v_records integer; v_needed integer; v_streak integer; v_step smallint; v_freezes smallint; v_total integer;
  v_every integer; v_event bigint; v_points integer; v_gift integer;
begin
  if u is null then raise exception 'not_authenticated'; end if;
  begin v_w := p_week::date; exception when others then return jsonb_build_object('status', 'invalid_week'); end;
  select timezone, week_start_day into v_tz, v_wsd from public.user_settings where user_id = u;
  v_today := public.loyalty_local_day(now(), v_tz);
  v_this := public.loyalty_week_start(v_today, v_wsd);
  if v_w <> v_this and not (v_w = v_this - 7 and v_today <= v_this + 2) then return jsonb_build_object('status', 'out_of_window'); end if;

  insert into public.loyalty_accounts (user_id) values (u) on conflict (user_id) do nothing;
  select * into v_acc from public.loyalty_accounts where user_id = u for update;
  if v_acc.last_kept_week is not null and (v_w - v_acc.last_kept_week::date) < 5 then
    return jsonb_build_object('status', case when v_acc.last_kept_week::date = v_w then 'already_kept' else 'too_soon' end);
  end if;
  if exists (select 1 from public.sms_parse_log l where l.user_id = u and l.awaiting_confirmation
             and l.received_at >= v_w::timestamp - interval '2 days'
             and public.loyalty_local_day(l.created_at, v_tz) between v_w and v_w + 6) then
    return jsonb_build_object('status', 'unconfirmed_items');
  end if;

  v_records := (select count(*) from public.expenses e where e.user_id = u and e.deleted_at is null and e.expense_date between v_w and v_w + 6)
             + (select count(*) from public.income_events x where x.user_id = u and x.deleted_at is null and x.received_date between v_w and v_w + 6);
  if v_records < 3 then return jsonb_build_object('status', 'too_few_records', 'records', v_records, 'needed', 3); end if;

  insert into public.loyalty_events (user_id, kind, period_key, meta) values (u, 'week_kept', v_w::text, jsonb_build_object('records', v_records))
  on conflict do nothing returning id into v_event;
  if v_event is null then return jsonb_build_object('status', 'already_kept'); end if;

  v_freezes := v_acc.freezes_banked;
  v_step := v_acc.multiplier_step;
  if v_acc.last_kept_week is null then
    v_streak := 1;
  else
    v_needed := public.loyalty_gap_uncovered(u, v_acc.last_kept_week::date + 7, v_w - 7);
    if v_needed = 0 then
      v_streak := v_acc.streak_weeks + 1;
    elsif v_needed <= v_freezes then
      insert into public.loyalty_events (user_id, kind, period_key, meta)
      select u, 'week_frozen', g.w::date::text, '{"source": "bank"}'::jsonb
      from generate_series(v_acc.last_kept_week::date + 7, v_w - 7, interval '7 days') g(w)
      on conflict do nothing;
      v_freezes := v_freezes - v_needed;
      v_streak := v_acc.streak_weeks + 1;
    else
      v_streak := 1;
      v_step := greatest(0, v_step - v_needed);
    end if;
  end if;
  v_step := greatest(v_step, case when v_streak >= 8 then 2 when v_streak >= 4 then 1 else 0 end);
  v_total := v_acc.kept_weeks_total + 1;
  v_every := case when coalesce((select t.sort_order from public.loyalty_tiers t where t.key = v_acc.tier_key), 0) >= 1 then 4 else 8 end;
  if v_total % v_every = 0 then v_freezes := least(2, v_freezes + 1); end if;
  update public.loyalty_accounts
    set streak_weeks = v_streak, streak_best = greatest(streak_best, v_streak), freezes_banked = v_freezes, kept_weeks_total = v_total,
        last_kept_week = v_w::text, multiplier_step = v_step, updated_at = now()
    where user_id = u;
  v_points := public.loyalty_award(u, case v_step when 2 then 20 when 1 then 15 else 10 end, 'week_kept', v_event::text);
  v_gift := case v_streak when 12 then 10 when 26 then 20 when 52 then 40 else 0 end;
  if v_gift > 0 then v_gift := public.spark_grant_reward(u, v_gift, 'streak:' || v_streak, v_streak || '-week streak'); end if;
  return jsonb_build_object('status', 'kept', 'streak', v_streak, 'points', v_points, 'freezes', v_freezes,
    'multiplier', case v_step when 2 then 2 when 1 then 1.5 else 1 end, 'sparksGift', v_gift);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_request_credit_name(p_name text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  u uuid := auth.uid();
  v_name text := nullif(left(btrim(coalesce(p_name, '')), 60), '');
begin
  if u is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.founders where user_id = u and retired_at is null) then return 'not_founder'; end if;
  if v_name is null then
    update public.founders set credit_name_requested = null, credit_name_status = 'none', credit_name = null where user_id = u;
    return 'cleared';
  end if;
  update public.founders set credit_name_requested = v_name, credit_name_status = 'pending', credit_name = null where user_id = u;
  return 'pending';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_week_start(p_day date, p_week_start smallint)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select p_day - ((extract(dow from p_day)::int - coalesce(p_week_start, 1) + 7) % 7) $function$
;
CREATE OR REPLACE FUNCTION public.loyalty_week_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  u uuid := auth.uid(); v_tz text; v_wsd smallint; v_today date; v_this date; v_last date; v_acc public.loyalty_accounts%rowtype;
begin
  if u is null then raise exception 'not_authenticated'; end if;
  select timezone, week_start_day into v_tz, v_wsd from public.user_settings where user_id = u;
  v_today := public.loyalty_local_day(now(), v_tz);
  v_this := public.loyalty_week_start(v_today, v_wsd);
  v_last := v_this - 7;
  select * into v_acc from public.loyalty_accounts where user_id = u;
  return jsonb_build_object(
    'thisWeek', v_this, 'lastWeek', v_last,
    'lastWeekOpen', v_today <= v_this + 2,
    'thisWeekKept', coalesce(v_acc.last_kept_week = v_this::text, false),
    'lastWeekKept', coalesce(v_acc.last_kept_week = v_last::text, false),
    'unconfirmedThisWeek', (select count(*) from public.sms_parse_log l where l.user_id = u and l.awaiting_confirmation and l.received_at >= now() - interval '16 days' and public.loyalty_local_day(l.created_at, v_tz) between v_this and v_this + 6),
    'unconfirmedLastWeek', (select count(*) from public.sms_parse_log l where l.user_id = u and l.awaiting_confirmation and l.received_at >= now() - interval '16 days' and public.loyalty_local_day(l.created_at, v_tz) between v_last and v_last + 6),
    'recordsThisWeek', (select count(*) from public.expenses e where e.user_id = u and e.deleted_at is null and e.expense_date between v_this and v_this + 6)
                     + (select count(*) from public.income_events x where x.user_id = u and x.deleted_at is null and x.received_date between v_this and v_this + 6),
    'recordsLastWeek', (select count(*) from public.expenses e where e.user_id = u and e.deleted_at is null and e.expense_date between v_last and v_last + 6)
                     + (select count(*) from public.income_events x where x.user_id = u and x.deleted_at is null and x.received_date between v_last and v_last + 6),
    'recordsNeeded', 3,
    'multiplier', case coalesce(v_acc.multiplier_step, 0) when 2 then 2 when 1 then 1.5 else 1 end,
    'streakWeeks', coalesce(v_acc.streak_weeks, 0), 'freezesBanked', coalesce(v_acc.freezes_banked, 0), 'keptWeeksTotal', coalesce(v_acc.kept_weeks_total, 0)
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.notification_candidate_users()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(array_agg(u), '{}'::uuid[]) FROM (
    SELECT user_id AS u FROM recurring_debt_payments WHERE is_active AND deleted_at IS NULL
    UNION SELECT user_id FROM subscriptions WHERE deleted_at IS NULL AND status IN ('active', 'trial')
    UNION SELECT user_id FROM goals WHERE deleted_at IS NULL AND status = 'active' AND funding_mode <> 'manual'
    UNION SELECT user_id FROM debts WHERE deleted_at IS NULL AND status = 'active' AND direction = 'i_owe' AND goal ? 'targetDate'
  ) x;
$function$
;
CREATE OR REPLACE FUNCTION public.notification_due_users(p_now timestamp with time zone DEFAULT now(), p_after uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 500)
 RETURNS TABLE(user_id uuid, language text, timezone text, month_start_day integer, sub_due_reminders boolean, sub_price_alerts boolean, goal_alerts boolean, is_candidate boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH cand AS (SELECT unnest(public.notification_candidate_users()) AS u),
  base AS (
    SELECT us.user_id, us.language::text AS language, us.timezone, us.month_start_day, us.sub_due_reminders, us.sub_price_alerts, us.goal_alerts,
           (p_now AT TIME ZONE public.sms_safe_tz(us.timezone)) AS local_ts,
           GREATEST(LEAST(COALESCE(us.month_start_day, 1), 28), 1) AS d
      FROM user_settings us
     WHERE p_after IS NULL OR us.user_id > p_after
  ),
  win AS (
    SELECT b.*, b.local_ts::date AS l,
           make_date(extract(year FROM b.local_ts)::int, extract(month FROM b.local_ts)::int, b.d) AS this_start
      FROM base b
     WHERE extract(hour FROM b.local_ts) >= 9 AND extract(hour FROM b.local_ts) < 21
  ),
  due AS (
    SELECT w.*, (w.user_id IN (SELECT u FROM cand)) AS is_cand,
           ((CASE WHEN w.l >= w.this_start THEN w.this_start ELSE (w.this_start - interval '1 month')::date END) + interval '1 month')::date - 1 AS period_end
      FROM win w
  )
  SELECT due.user_id, due.language, due.timezone, due.month_start_day, due.sub_due_reminders, due.sub_price_alerts, due.goal_alerts, due.is_cand
    FROM due
   WHERE due.is_cand OR (due.period_end - due.l) BETWEEN 0 AND 6
   ORDER BY due.user_id
   LIMIT p_limit;
$function$
;
CREATE OR REPLACE FUNCTION public.notifications_tick()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.notification_due_users(now(), NULL, 1)) THEN RETURN false; END IF;
  PERFORM net.http_post(
    url := 'https://my.buddget.app/api/cron/notifications',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')),
    timeout_milliseconds := 55000
  );
  RETURN true;
END $function$
;
CREATE OR REPLACE FUNCTION public.payment_methods_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.payment_methods p
    WHERE p.id = NEW.parent_id AND p.user_id = NEW.user_id AND p.type IN ('cash', 'bank_account', 'wallet')
  ) THEN
    NEW.parent_id := NULL;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL
     AND NEW.type IN ('cash', 'bank_account', 'wallet')
     AND (EXISTS (SELECT 1 FROM public.expenses e WHERE e.payment_method_id = NEW.id AND e.deleted_at IS NULL)
       OR EXISTS (SELECT 1 FROM public.expenses e WHERE e.to_payment_method_id = NEW.id AND e.deleted_at IS NULL)
       OR EXISTS (SELECT 1 FROM public.income_events i WHERE i.payment_method_id = NEW.id AND i.deleted_at IS NULL)
       OR EXISTS (SELECT 1 FROM public.debt_payments d WHERE d.payment_method_id = NEW.id AND d.deleted_at IS NULL)) THEN
    NEW.deleted_at := NULL;
    NEW.closed_at := COALESCE(NEW.closed_at, now());
  END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.payment_methods_sms_cap()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_max numeric;
  v_count integer;
begin
  if new.track_sms is not true then return new; end if;
  if tg_op = 'UPDATE' and old.track_sms is true then return new; end if;
  if new.parent_id is not null or new.type = 'cash' or new.deleted_at is not null or new.closed_at is not null then return new; end if;
  if not public.billing_enabled() then return new; end if;
  v_max := (public.ai_effective_limits(new.user_id) ->> 'sms_accounts_max')::numeric;
  if v_max is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('smscap:' || new.user_id::text, 0));
  select count(*) into v_count from public.payment_methods p
    where p.user_id = new.user_id and p.id <> new.id and p.track_sms and p.type <> 'cash'
      and p.deleted_at is null and p.closed_at is null and p.parent_id is null;
  if v_count >= v_max then new.track_sms := false; end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.publish_email_template(p_key text, p_locale text, p_staff uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE d email_templates%ROWTYPE;
BEGIN
  SELECT * INTO d FROM email_templates WHERE key = p_key AND locale = p_locale AND status = 'draft' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO email_template_versions (key, locale, version, subject, preheader, html, mode, blocks, published_by)
  VALUES (d.key, d.locale, d.version, d.subject, d.preheader, d.html, d.mode, d.blocks, p_staff)
  ON CONFLICT (key, locale, version) DO UPDATE SET subject = EXCLUDED.subject, preheader = EXCLUDED.preheader, html = EXCLUDED.html,
    mode = EXCLUDED.mode, blocks = EXCLUDED.blocks, published_by = EXCLUDED.published_by, published_at = now();
  DELETE FROM email_templates WHERE key = p_key AND locale = p_locale AND status = 'published';
  UPDATE email_templates SET status = 'published', updated_by = p_staff, updated_at = now() WHERE id = d.id;
  RETURN d.version;
END $function$
;
CREATE OR REPLACE FUNCTION public.push_token_sweep()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  n_stale integer; n_legacy integer; n_shadowed integer; n_revoked integer;
BEGIN
  DELETE FROM push_tokens WHERE updated_at < now() - interval '90 days';
  GET DIAGNOSTICS n_stale = ROW_COUNT;

  DELETE FROM push_tokens WHERE device_id IS NULL AND updated_at < now() - interval '60 days';
  GET DIAGNOSTICS n_legacy = ROW_COUNT;

  DELETE FROM push_tokens n WHERE n.device_id IS NULL AND n.updated_at < now() - interval '7 days' AND EXISTS (
    SELECT 1 FROM push_tokens k
    WHERE k.user_id = n.user_id AND k.platform = n.platform AND k.device_id IS NOT NULL AND k.updated_at > n.updated_at);
  GET DIAGNOSTICS n_shadowed = ROW_COUNT;

  DELETE FROM push_tokens t USING user_devices d
  WHERE d.user_id = t.user_id AND d.device_id = t.device_id AND d.revoked_at IS NOT NULL;
  GET DIAGNOSTICS n_revoked = ROW_COUNT;

  RETURN jsonb_build_object('stale', n_stale, 'legacy_no_device', n_legacy, 'shadowed_no_device', n_shadowed, 'revoked_device', n_revoked);
END $function$
;
CREATE OR REPLACE FUNCTION public.reactivate_subscription(p_subscription_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_sub public.subscriptions;
BEGIN
  SELECT * INTO v_sub FROM public.subscriptions WHERE id = p_subscription_id;
  IF v_sub IS NULL OR v_sub.user_id <> v_user THEN
    RAISE EXCEPTION 'Subscription not found or not owned by caller';
  END IF;

  UPDATE public.subscriptions
  SET status = 'active', cancelled_at = NULL
  WHERE id = p_subscription_id;

  IF v_sub.linked_recurring_expense_id IS NOT NULL THEN
    UPDATE public.recurring_expenses SET is_active = true
    WHERE id = v_sub.linked_recurring_expense_id;
  END IF;
END $function$
;
CREATE OR REPLACE FUNCTION public.record_client_crash(p_fingerprint text, p_release text, p_title text, p_level text, p_culprit text, p_stack text, p_platform text, p_build text, p_device_id text, p_user_id uuid, p_sentry_issue_id text, p_sentry_url text, p_seen timestamp with time zone)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  INSERT INTO client_crashes AS c (fingerprint, release, title, level, culprit, stack, platform, build, device_id, user_id, sentry_issue_id, sentry_url, first_seen, last_seen)
  VALUES (p_fingerprint, COALESCE(p_release, ''), p_title, p_level, p_culprit, p_stack, p_platform, p_build, p_device_id, p_user_id, p_sentry_issue_id, p_sentry_url, p_seen, p_seen)
  ON CONFLICT (fingerprint, release) DO UPDATE SET
    occurrences = c.occurrences + 1,
    last_seen = GREATEST(c.last_seen, EXCLUDED.last_seen),
    status = CASE WHEN c.status = 'resolved' THEN 'new' ELSE c.status END,
    device_id = COALESCE(EXCLUDED.device_id, c.device_id),
    user_id = COALESCE(EXCLUDED.user_id, c.user_id);
$function$
;
CREATE OR REPLACE FUNCTION public.record_client_crash_v2(p_fingerprint text, p_release text, p_title text, p_level text, p_culprit text, p_stack text, p_platform text, p_build text, p_device_id text, p_user_id uuid, p_sentry_issue_id text, p_sentry_url text, p_seen timestamp with time zone, p_event_id text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_id uuid;
  v_status text;
  v_build_n bigint;
  v_row_build_n bigint;
  v_resolved_build_n bigint;
  v_resolved_at timestamptz;
  v_last_seen timestamptz;
  v_reopen boolean;
BEGIN
  INSERT INTO client_crashes (fingerprint, release, title, level, culprit, stack, platform, build, device_id, user_id, sentry_issue_id, sentry_url, first_seen, last_seen)
  VALUES (p_fingerprint, COALESCE(p_release, ''), p_title, p_level, p_culprit, p_stack, p_platform, p_build, p_device_id, p_user_id, p_sentry_issue_id, p_sentry_url, p_seen, p_seen)
  ON CONFLICT (fingerprint, release) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NOT NULL THEN
    IF p_event_id IS NOT NULL THEN
      INSERT INTO client_crash_events (crash_id, event_id) VALUES (v_id, p_event_id) ON CONFLICT DO NOTHING;
    END IF;
    RETURN;
  END IF;

  SELECT id, status, resolved_at, last_seen,
         NULLIF(regexp_replace(COALESCE(build, ''), '\D', '', 'g'), '')::bigint,
         NULLIF(regexp_replace(COALESCE(resolved_build, ''), '\D', '', 'g'), '')::bigint
    INTO v_id, v_status, v_resolved_at, v_last_seen, v_row_build_n, v_resolved_build_n
    FROM client_crashes WHERE fingerprint = p_fingerprint AND release = COALESCE(p_release, '') FOR UPDATE;
  IF v_id IS NULL THEN RETURN; END IF;

  IF p_event_id IS NOT NULL THEN
    INSERT INTO client_crash_events (crash_id, event_id) VALUES (v_id, p_event_id) ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN RETURN; END IF;
  END IF;

  v_build_n := NULLIF(regexp_replace(COALESCE(p_build, ''), '\D', '', 'g'), '')::bigint;
  v_reopen := v_status = 'resolved' AND (
    (v_build_n IS NOT NULL AND v_build_n > COALESCE(v_resolved_build_n, v_row_build_n, 0))
    OR p_seen > COALESCE(v_resolved_at, v_last_seen) + interval '24 hours'
  );

  UPDATE client_crashes SET
    occurrences = occurrences + 1,
    last_seen = GREATEST(last_seen, p_seen),
    status = CASE WHEN v_reopen THEN 'new' ELSE status END,
    build = CASE WHEN v_build_n IS NOT NULL AND v_build_n > COALESCE(v_row_build_n, 0) THEN p_build ELSE build END,
    device_id = COALESCE(p_device_id, device_id),
    user_id = COALESCE(p_user_id, user_id)
  WHERE id = v_id;
END $function$
;
CREATE OR REPLACE FUNCTION public.record_paywall_view(p_user uuid, p_platform text, p_source text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into public.paywall_views (user_id, country, platform, source)
  select p_user, (select country from public.profiles where id = p_user),
         case when p_platform in ('ios', 'android', 'web') then p_platform end, left(p_source, 40)
$function$
;
CREATE OR REPLACE FUNCTION public.record_second_factor(p_session uuid, p_user uuid, p_method text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'private', 'public', 'pg_temp'
AS $function$
  insert into private.session_second_factor (session_id, user_id, method)
  select s.id, s.user_id, p_method from auth.sessions s where s.id = p_session and s.user_id = p_user
  on conflict (session_id) do update set method = excluded.method, verified_at = now();
$function$
;
CREATE OR REPLACE FUNCTION public.record_sms_template_shadow(p_template_id uuid, p_agreed boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare t record; cfg record; agreements int;
begin
  select * into t from sms_tracking_templates_ai where id = p_template_id;
  if not found or t.status <> 'quarantined' then return 'skipped'; end if;

  if not p_agreed then
    update sms_tracking_templates_ai
       set status = 'retired', retired_at = now(), ai_enabled = false, updated_at = now()
     where id = p_template_id;
    return 'retired';
  end if;

  select * into cfg from sms_promotion_config where id = 1;
  agreements := coalesce(t.shadow_agreements, 0) + 1;
  update sms_tracking_templates_ai set shadow_agreements = agreements, updated_at = now()
   where id = p_template_id;

  if agreements >= coalesce(cfg.quarantine_exonerate_after, 3) then
    update sms_tracking_templates_ai
       set status = 'active', tier = coalesce(prev_tier, tier), prev_tier = null,
           shadow_agreements = 0, failure_count = 0, hard_fail = false,
           quarantined_at = null, updated_at = now()
     where id = p_template_id;
    return 'exonerated';
  end if;
  return 'quarantined';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.record_sms_template_signal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.refresh_user_milestones()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
  INSERT INTO user_milestones (user_id, milestone, first_at)
  SELECT u.id, 'signed_up', u.created_at FROM auth.users u
  ON CONFLICT DO NOTHING;

  INSERT INTO user_milestones (user_id, milestone, first_at)
  SELECT p.id, 'onboarding_done', (p.financial_profile -> 'onboarding' ->> 'doneAt')::timestamptz
  FROM profiles p
  WHERE (p.financial_profile -> 'onboarding' ->> 'doneAt') ~ '^\d{4}-'
  ON CONFLICT DO NOTHING;

  INSERT INTO user_milestones (user_id, milestone, first_at)
  SELECT u.id, 'first_account', x.t FROM auth.users u
  CROSS JOIN LATERAL (SELECT min(created_at) AS t FROM payment_methods WHERE user_id = u.id) x
  WHERE x.t IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_milestones m WHERE m.user_id = u.id AND m.milestone = 'first_account')
  ON CONFLICT DO NOTHING;

  INSERT INTO user_milestones (user_id, milestone, first_at)
  SELECT u.id, 'first_income', x.t FROM auth.users u
  CROSS JOIN LATERAL (SELECT min(created_at) AS t FROM income_events WHERE user_id = u.id) x
  WHERE x.t IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_milestones m WHERE m.user_id = u.id AND m.milestone = 'first_income')
  ON CONFLICT DO NOTHING;

  INSERT INTO user_milestones (user_id, milestone, first_at)
  SELECT u.id, 'first_expense', x.t FROM auth.users u
  CROSS JOIN LATERAL (SELECT min(created_at) AS t FROM expenses WHERE user_id = u.id) x
  WHERE x.t IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_milestones m WHERE m.user_id = u.id AND m.milestone = 'first_expense')
  ON CONFLICT DO NOTHING;

  INSERT INTO user_milestones (user_id, milestone, first_at)
  SELECT u.id, 'sms_enabled', x.t FROM auth.users u
  CROSS JOIN LATERAL (SELECT min(created_at) AS t FROM sms_ingest_tokens WHERE user_id = u.id) x
  WHERE x.t IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_milestones m WHERE m.user_id = u.id AND m.milestone = 'sms_enabled')
  ON CONFLICT DO NOTHING;

  INSERT INTO user_milestones (user_id, milestone, first_at)
  SELECT u.id, 'budget_created', x.t FROM auth.users u
  CROSS JOIN LATERAL (SELECT min(created_at) AS t FROM budget_plans WHERE user_id = u.id) x
  WHERE x.t IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_milestones m WHERE m.user_id = u.id AND m.milestone = 'budget_created')
  ON CONFLICT DO NOTHING;

  INSERT INTO user_milestones (user_id, milestone, first_at)
  SELECT u.id, 'goal_created', x.t FROM auth.users u
  CROSS JOIN LATERAL (SELECT min(created_at) AS t FROM goals WHERE user_id = u.id) x
  WHERE x.t IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_milestones m WHERE m.user_id = u.id AND m.milestone = 'goal_created')
  ON CONFLICT DO NOTHING;
END $function$
;
CREATE OR REPLACE FUNCTION public.remember_merchant_category_on_edit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  key text;
  v_cat text;
  v_top int;
  v_second int;
  v_non_spend text[] := array['Savings','ATM Cash Withdrawal','Transfer','Currency Exchange','CC Payoff','Top up','Installment'];
begin
  if auth.uid() is null then return new; end if;
  if new.sms_log_id is null then return new; end if;
  if new.category is not distinct from old.category then return new; end if;
  if new.category = 'Other' then return new; end if;
  if new.category::text = any (v_non_spend) then return new; end if;
  -- Only a purchase has a merchant. On a transfer, a cash withdrawal or a wallet movement the description is a
  -- person, a machine or the user's own wallet: nothing is learned from it and no key derived from it is stored.
  if not exists (select 1 from sms_parse_log l
                  where l.id = new.sms_log_id and l.user_id = auth.uid()
                    and l.kind in ('purchase', 'online_purchase')) then
    return new;
  end if;
  key := regexp_replace(lower(coalesce(new.description, '')), '[^a-z0-9]', '', 'g');
  if length(key) < 3 then return new; end if;

  insert into merchant_category_overrides (user_id, merchant_key, category, updated_at)
  values (auth.uid(), key, new.category, now())
  on conflict (user_id, merchant_key) do update set category = excluded.category, updated_at = now();

  insert into merchant_category_votes (merchant_key, user_id, category, voted_at)
  values (key, auth.uid(), new.category, now())
  on conflict (merchant_key, user_id) do update set category = excluded.category, voted_at = now();

  with tally as (
    select v.category::text as category, count(*)::int as n, row_number() over (order by count(*) desc, v.category::text) as rn
      from merchant_category_votes v
      join auth.users u on u.id = v.user_id and u.created_at < now() - interval '7 days'
     where v.merchant_key = key
     group by v.category
  )
  select max(category) filter (where rn = 1), coalesce(max(n) filter (where rn = 1), 0), coalesce(max(n) filter (where rn = 2), 0)
    into v_cat, v_top, v_second from tally;
  if v_cat is null or v_top < 5 or v_top <= v_second then return new; end if;

  insert into merchant_categories (merchant_key, category, source, sample_merchant, hit_count, updated_at)
  values (key, v_cat::expense_category, 'user', key, 1, now())
  on conflict (merchant_key) do update
    set category = excluded.category, source = 'user',
        sample_merchant = excluded.sample_merchant,
        hit_count = merchant_categories.hit_count + 1, updated_at = now()
    where merchant_categories.source <> 'seed';
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.revoke_auth_session(p_user uuid, p_session uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE n integer;
BEGIN
  DELETE FROM auth.sessions WHERE id = p_session AND user_id = p_user;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.savings_balance_drift()
 RETURNS TABLE(id uuid, current_balance numeric, ledger_expected numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT * FROM private.savings_balance_drift()
$function$
;
CREATE OR REPLACE FUNCTION public.second_factor_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  uid uuid := auth.uid();
  cfg jsonb;
  has2fa boolean;
begin
  select value into cfg from public.platform_settings where key = 'enforce_2fa_gate';
  select coalesce(two_factor_email_enabled, false) into has2fa from public.user_settings where user_id = uid;
  return jsonb_build_object(
    'mode', coalesce(cfg->>'mode', 'off'),
    'twoFactor', coalesce(has2fa, false),
    'verified', private.session_second_factor_ok(nullif(claims->>'session_id', '')::uuid, 'report', cfg, claims)
  );
end $function$
;
CREATE OR REPLACE FUNCTION public.second_factor_verified(p_user uuid, p_session uuid, p_amr jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  cfg jsonb; mode text; has2fa boolean;
begin
  select value into cfg from public.platform_settings where key = 'enforce_2fa_gate';
  mode := coalesce(cfg->>'mode', 'off');
  if mode <> 'enforce' then return true; end if;
  if jsonb_typeof(cfg->'only_users') = 'array' and not ((cfg->'only_users') ? p_user::text) then return true; end if;
  select coalesce(two_factor_email_enabled, false) into has2fa from public.user_settings where user_id = p_user;
  if not coalesce(has2fa, false) then return true; end if;
  return private.session_second_factor_ok(p_session, mode, cfg, jsonb_build_object('amr', coalesce(p_amr, '[]'::jsonb)));
end $function$
;
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.site_stat_bump(p_path text, p_locale text, p_event text, p_ref text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  INSERT INTO public.site_stats (day, path, locale, event, ref, n)
  VALUES ((now() AT TIME ZONE 'UTC')::date, p_path, p_locale, p_event, p_ref, 1)
  ON CONFLICT (day, path, locale, event, ref) DO UPDATE SET n = public.site_stats.n + 1;
$function$
;
CREATE OR REPLACE FUNCTION public.sms_coverage_by_bank()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT private.sms_coverage_by_bank() $function$
;
CREATE OR REPLACE FUNCTION public.sms_discard_after_confirm(p_user_id uuid, p_log_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  IF p_user_id IS NULL OR p_log_id IS NULL THEN
    RAISE EXCEPTION 'user and sms log are required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('sms_try_pair:' || p_user_id::text, 0));

  -- Only a message an undo has already finished is reopened; anything else is an ordinary undo's job.
  UPDATE public.sms_parse_log SET status = 'tapped'
   WHERE id = p_log_id AND user_id = p_user_id AND status = 'undone';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false, 'nothing_to_do', true);
  END IF;

  v_result := public.sms_discard_message(p_user_id, p_log_id);

  -- The discard leaves the status alone when it found nothing to reverse: the message is undone either way.
  UPDATE public.sms_parse_log
     SET expense_id = NULL, income_id = NULL, debt_payment_id = NULL, awaiting_confirmation = false,
         parsed_ok = false, status = 'undone'
   WHERE id = p_log_id AND status <> 'undone';

  RETURN v_result;
END
$function$
;
CREATE OR REPLACE FUNCTION public.sms_discard_message(p_user_id uuid, p_log_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_log public.sms_parse_log;
  v_sib public.sms_parse_log;
  v_debt public.debts;
  r record;
  v_exp_ids uuid[] := '{}';
  v_inc_ids uuid[] := '{}';
  v_pay_ids uuid[] := '{}';
  v_pm_ids uuid[] := '{}';
  v_restored uuid;
  v_total numeric; v_paid numeric;
  v_sib_body text;
  v_n_exp int := 0; v_n_inc int := 0; v_n_pay int := 0;
  v_reopened int := 0; v_left_cleared int := 0;
  v_stamps int := 0; v_restored_rows int := 0; v_retagged int := 0; v_fees int := 0; v_backfill int := 0;
  v_subs int := 0; v_reports int := 0; v_accounts int := 0; v_withdrawals int := 0; v_held int := 0; v_placeholders int := 0;
  v_rows int;
  v_changed int;
  v_had_work boolean;
BEGIN
  IF p_user_id IS NULL OR p_log_id IS NULL THEN
    RAISE EXCEPTION 'user and sms log are required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('sms_try_pair:' || p_user_id::text, 0));

  SELECT * INTO v_log FROM public.sms_parse_log WHERE id = p_log_id AND user_id = p_user_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false, 'nothing_to_do', true);
  END IF;
  -- An undone message is finished. Returning before any write means a later run can never delete a row the user
  -- re-created for it.
  IF v_log.status = 'undone' THEN
    RETURN jsonb_build_object('found', true, 'nothing_to_do', true);
  END IF;

  PERFORM set_config('sms.discarding', '1', true);

  -- 1. Rows this message owns, including its transfer fee row. No marker: this is the user's own decision.
  -- The snapshot also holds a row the app has just deleted (that is what fires the trigger), so the steps below can
  -- still follow its debt payment, subscription and account. Only rows still live are deleted here.
  SELECT coalesce(array_agg(id), '{}') INTO v_exp_ids
    FROM public.expenses WHERE user_id = p_user_id AND sms_log_id = p_log_id AND retracted_by_sms_log_id IS NULL;
  SELECT coalesce(array_agg(id), '{}') INTO v_inc_ids
    FROM public.income_events WHERE user_id = p_user_id AND sms_log_id = p_log_id AND retracted_by_sms_log_id IS NULL;
  UPDATE public.expenses SET deleted_at = now() WHERE id = ANY (v_exp_ids) AND deleted_at IS NULL;
  GET DIAGNOSTICS v_n_exp = ROW_COUNT;
  UPDATE public.income_events SET deleted_at = now() WHERE id = ANY (v_inc_ids) AND deleted_at IS NULL;
  GET DIAGNOSTICS v_n_inc = ROW_COUNT;

  -- 2. The debt payment this message booked, and the debt it cleared. A payment with another message's id is not ours.
  SELECT coalesce(array_agg(DISTINCT dp.id), '{}') INTO v_pay_ids
    FROM public.debt_payments dp
   WHERE dp.user_id = p_user_id AND dp.deleted_at IS NULL
     AND (dp.sms_log_id = p_log_id
          OR (dp.sms_log_id IS NULL
              AND (dp.id = v_log.debt_payment_id
                   OR dp.id IN (SELECT e.linked_debt_payment_id FROM public.expenses e WHERE e.id = ANY (v_exp_ids)))));
  UPDATE public.debt_payments SET deleted_at = now() WHERE id = ANY (v_pay_ids);
  GET DIAGNOSTICS v_n_pay = ROW_COUNT;

  UPDATE public.savings_transactions st SET deleted_at = now()
   WHERE st.user_id = p_user_id AND st.deleted_at IS NULL AND st.kind IN ('withdraw', 'withdrawal')
     AND st.id IN (SELECT funded_from_savings_tx_id FROM public.debt_payments WHERE id = ANY (v_pay_ids) AND funded_from_savings_tx_id IS NOT NULL)
     AND NOT EXISTS (SELECT 1 FROM public.debt_payments x WHERE x.funded_from_savings_tx_id = st.id AND x.deleted_at IS NULL)
     AND NOT EXISTS (SELECT 1 FROM public.expenses x WHERE x.funded_from_savings_tx_id = st.id AND x.deleted_at IS NULL);
  GET DIAGNOSTICS v_withdrawals = ROW_COUNT;

  -- The booking marks a fully paid non-card debt cleared with cleared_at = the payment date (0210). Reopen it only when
  -- the debt is cleared, is no longer fully paid without this payment, and its cleared_at matches that payment's date
  -- (within a day, the cast depends on the session time zone). A debt the user cleared by hand some other day is left.
  FOR r IN SELECT id, debt_id, payment_date FROM public.debt_payments WHERE id = ANY (v_pay_ids) LOOP
    SELECT * INTO v_debt FROM public.debts WHERE id = r.debt_id AND user_id = p_user_id AND deleted_at IS NULL FOR UPDATE;
    IF FOUND AND v_debt.status = 'cleared' AND v_debt.debt_type <> 'credit_card' THEN
      v_total := coalesce(v_debt.starting_balance, v_debt.amount);
      SELECT coalesce(sum(coalesce(amount_in_debt_unit, amount)), 0) INTO v_paid
        FROM public.debt_payments WHERE debt_id = r.debt_id AND deleted_at IS NULL;
      IF v_total IS NOT NULL AND v_total > 0 AND v_paid < v_total - 0.005
         AND v_debt.cleared_at IS NOT NULL AND r.payment_date IS NOT NULL
         AND abs(v_debt.cleared_at::date - r.payment_date) <= 1 THEN
        UPDATE public.debts SET status = 'active', cleared_at = NULL WHERE id = r.debt_id;
        v_reopened := v_reopened + 1;
      ELSE
        v_left_cleared := v_left_cleared + 1;
      END IF;
    END IF;
  END LOOP;

  -- 3. Refund stamps this message placed on other rows.
  UPDATE public.expenses
     SET refunded_at = NULL, refund_kind = NULL, refund_sms_log_id = NULL, refunded_amount = NULL
   WHERE user_id = p_user_id AND refund_sms_log_id = p_log_id AND sms_log_id IS DISTINCT FROM p_log_id;
  GET DIAGNOSTICS v_stamps = ROW_COUNT;

  -- 3b. A refund placeholder this message's arrival retracted (the purchase completed an earlier unmatched refund)
  -- comes back, and the refund message's log points at it again. Only the placeholder of a refund with no other live row.
  FOR r IN SELECT e.id, e.sms_log_id FROM public.expenses e
            WHERE e.user_id = p_user_id AND e.retracted_by_sms_log_id = p_log_id AND e.deleted_at IS NOT NULL
              AND e.sms_log_id IS NOT NULL AND e.refund_sms_log_id = e.sms_log_id
              AND NOT EXISTS (SELECT 1 FROM public.expenses x WHERE x.sms_log_id = e.sms_log_id AND x.deleted_at IS NULL AND x.description IS DISTINCT FROM 'Transfer fee') LOOP
    UPDATE public.expenses SET deleted_at = NULL, retracted_by_sms_log_id = NULL WHERE id = r.id;
    UPDATE public.sms_parse_log SET expense_id = r.id WHERE id = r.sms_log_id AND user_id = p_user_id;
    v_placeholders := v_placeholders + 1;
  END LOOP;

  -- 4. The pair. The sibling is the log this one points at, or the one pointing at this one.
  IF v_log.paired_log_id IS NOT NULL THEN
    SELECT * INTO v_sib FROM public.sms_parse_log WHERE id = v_log.paired_log_id AND user_id = p_user_id;
  END IF;
  IF v_sib.id IS NULL THEN
    SELECT * INTO v_sib FROM public.sms_parse_log WHERE user_id = p_user_id AND paired_log_id = p_log_id AND id <> p_log_id LIMIT 1;
  END IF;

  IF v_sib.id IS NOT NULL THEN
    -- The fee row was computed from the two legs together; with one gone it no longer describes anything. Whatever the
    -- kind of the pair, and before anything below asks whether the sibling still has a row.
    UPDATE public.expenses SET deleted_at = now()
     WHERE user_id = p_user_id AND sms_log_id = v_sib.id AND deleted_at IS NULL AND description = 'Transfer fee';
    GET DIAGNOSTICS v_fees = ROW_COUNT;

    -- The sibling's own row that the pairing retracted: restored only when the marker names this pair, and only when
    -- the sibling has no live row of that kind (the unique index allows one).
    SELECT e.id INTO v_restored FROM public.expenses e
     WHERE e.user_id = p_user_id AND e.sms_log_id = v_sib.id AND e.deleted_at IS NOT NULL
       AND e.retracted_by_sms_log_id IN (p_log_id, v_sib.id) AND e.description IS DISTINCT FROM 'Transfer fee'
       AND NOT EXISTS (SELECT 1 FROM public.expenses x WHERE x.sms_log_id = v_sib.id AND x.deleted_at IS NULL AND x.description IS DISTINCT FROM 'Transfer fee')
     ORDER BY e.deleted_at DESC LIMIT 1;
    IF v_restored IS NOT NULL THEN
      UPDATE public.expenses SET deleted_at = NULL, retracted_by_sms_log_id = NULL WHERE id = v_restored;
      UPDATE public.sms_parse_log SET expense_id = v_restored WHERE id = v_sib.id AND expense_id IS NULL;
      v_restored_rows := v_restored_rows + 1;
    END IF;

    v_restored := NULL;
    SELECT i.id INTO v_restored FROM public.income_events i
     WHERE i.user_id = p_user_id AND i.sms_log_id = v_sib.id AND i.deleted_at IS NOT NULL
       AND i.retracted_by_sms_log_id IN (p_log_id, v_sib.id)
       AND NOT EXISTS (SELECT 1 FROM public.income_events x WHERE x.sms_log_id = v_sib.id AND x.deleted_at IS NULL)
       AND NOT EXISTS (SELECT 1 FROM public.expenses x WHERE x.sms_log_id = v_sib.id AND x.deleted_at IS NULL AND x.description IS DISTINCT FROM 'Transfer fee')
     ORDER BY i.deleted_at DESC LIMIT 1;
    IF v_restored IS NOT NULL THEN
      UPDATE public.income_events SET deleted_at = NULL, retracted_by_sms_log_id = NULL WHERE id = v_restored;
      UPDATE public.sms_parse_log SET income_id = v_restored WHERE id = v_sib.id AND income_id IS NULL;
      v_restored_rows := v_restored_rows + 1;
    END IF;

    -- A transfer-out the pairing retagged as Transfer goes back to what a plain transfer out gets
    -- (the same rule as mapKindToCategory and isEgyptianInstapay in createSmsExpense.ts).
    IF v_sib.kind = 'instant_transfer_out' THEN
      v_sib_body := coalesce(v_sib.raw_body, v_sib.masked_body);
      UPDATE public.expenses
         SET category = (CASE WHEN v_sib_body ~* '\mIPN\M|تحويل\s+لحظ[يى]|instapay' THEN 'Instapay' ELSE 'Remittance' END)::public.expense_category
       WHERE user_id = p_user_id AND sms_log_id = v_sib.id AND deleted_at IS NULL
         AND category = 'Transfer' AND description IS DISTINCT FROM 'Transfer fee';
      GET DIAGNOSTICS v_retagged = ROW_COUNT;
    END IF;

    -- This message was the funding leg: it had filled the repayment's funding account in. Take that back, but only
    -- where the account is still the one this message supplied.
    IF v_sib.kind = 'cc_payoff' AND v_log.payment_method_id IS NOT NULL THEN
      UPDATE public.expenses SET payment_method_id = NULL
       WHERE user_id = p_user_id AND sms_log_id = v_sib.id AND deleted_at IS NULL
         AND description IS DISTINCT FROM 'Transfer fee' AND payment_method_id = v_log.payment_method_id;
      GET DIAGNOSTICS v_backfill = ROW_COUNT;
      IF v_sib.debt_payment_id IS NOT NULL THEN
        UPDATE public.debt_payments SET payment_method_id = NULL
         WHERE id = v_sib.debt_payment_id AND user_id = p_user_id AND payment_method_id = v_log.payment_method_id;
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        v_backfill := v_backfill + v_rows;
      END IF;
    END IF;

    IF v_sib.status <> 'undone' AND v_sib.parsed_ok
       AND NOT EXISTS (SELECT 1 FROM public.expenses WHERE user_id = p_user_id AND deleted_at IS NULL AND description IS DISTINCT FROM 'Transfer fee' AND (sms_log_id = v_sib.id OR id = v_sib.expense_id))
       AND NOT EXISTS (SELECT 1 FROM public.income_events WHERE user_id = p_user_id AND deleted_at IS NULL AND (sms_log_id = v_sib.id OR id = v_sib.income_id))
       AND NOT EXISTS (SELECT 1 FROM public.debt_payments WHERE user_id = p_user_id AND deleted_at IS NULL AND (sms_log_id = v_sib.id OR id = v_sib.debt_payment_id)) THEN
      UPDATE public.sms_parse_log
         SET awaiting_confirmation = true, parsed_ok = true, status = 'logged', failure_code = 'pair_undone',
             expense_id = NULL, income_id = NULL, debt_payment_id = NULL
       WHERE id = v_sib.id;
      v_held := 1;
    ELSIF v_sib.status = 'paired' THEN
      UPDATE public.sms_parse_log SET status = 'confirmed' WHERE id = v_sib.id;
    END IF;
  END IF;

  -- Unpair both logs (and any other log still pointing here), and clear an open or settled own-transfer verdict.
  UPDATE public.sms_parse_log
     SET paired_log_id = NULL,
         own_transfer_verdict = CASE WHEN own_transfer_verdict = 'settle' THEN 'undone'
                                     WHEN own_transfer_verdict IN ('ask', 'ask_account') THEN 'none'
                                     ELSE own_transfer_verdict END,
         own_transfer_candidate = CASE WHEN own_transfer_verdict IN ('ask', 'ask_account', 'settle') THEN NULL
                                       ELSE own_transfer_candidate END
   WHERE user_id = p_user_id
     AND (id = p_log_id OR id = v_sib.id OR paired_log_id = p_log_id);

  -- 5. A subscription's pending plan change. Nothing stored ties it to a message, so it is cleared only when it
  -- matches the discarded charge exactly (the day and the amount dispatch wrote).
  UPDATE public.subscriptions s
     SET pending_plan_id = NULL, pending_amount = NULL, pending_plan_from = NULL
    FROM public.expenses e
   WHERE e.id = ANY (v_exp_ids) AND e.linked_subscription_id = s.id AND s.user_id = p_user_id
     AND s.pending_plan_from = e.expense_date AND s.pending_amount = e.amount;
  GET DIAGNOSTICS v_subs = ROW_COUNT;

  -- 6. The balance report this message wrote (the table links it by sms_parse_log_id and has no soft delete).
  DELETE FROM public.account_balance_reports WHERE sms_parse_log_id = p_log_id AND user_id = p_user_id;
  GET DIAGNOSTICS v_reports = ROW_COUNT;

  -- 7. A provisional account the discarded rows pointed at, when nothing else of the user's points at it.
  SELECT coalesce(array_agg(DISTINCT c.pm), '{}') INTO v_pm_ids FROM (
    SELECT payment_method_id AS pm FROM public.expenses WHERE id = ANY (v_exp_ids)
    UNION SELECT to_payment_method_id FROM public.expenses WHERE id = ANY (v_exp_ids)
    UNION SELECT payment_method_id FROM public.income_events WHERE id = ANY (v_inc_ids)
    UNION SELECT payment_method_id FROM public.debt_payments WHERE id = ANY (v_pay_ids)
    UNION SELECT v_log.payment_method_id
  ) c WHERE c.pm IS NOT NULL;
  FOR r IN SELECT id FROM public.payment_methods
            WHERE id = ANY (v_pm_ids) AND user_id = p_user_id AND provisional AND deleted_at IS NULL LOOP
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE user_id = p_user_id AND deleted_at IS NULL AND (payment_method_id = r.id OR to_payment_method_id = r.id))
       AND NOT EXISTS (SELECT 1 FROM public.income_events WHERE user_id = p_user_id AND deleted_at IS NULL AND payment_method_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM public.debt_payments WHERE user_id = p_user_id AND deleted_at IS NULL AND payment_method_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM public.sms_parse_log WHERE user_id = p_user_id AND id <> p_log_id AND payment_method_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM public.debts WHERE user_id = p_user_id AND deleted_at IS NULL AND linked_payment_method_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM public.subscriptions WHERE user_id = p_user_id AND deleted_at IS NULL AND payment_method_id = r.id) THEN
      UPDATE public.payment_methods SET deleted_at = now() WHERE id = r.id;
      v_accounts := v_accounts + 1;
    END IF;
  END LOOP;

  -- 8. The log. A log that held nothing and was waiting for nothing keeps its status: there was nothing to undo.
  v_changed := v_n_exp + v_n_inc + v_n_pay + v_withdrawals + v_stamps + v_placeholders + v_restored_rows + v_retagged + v_fees + v_backfill + v_subs + v_reports + v_accounts;
  v_had_work := v_changed > 0 OR v_sib.id IS NOT NULL OR v_log.expense_id IS NOT NULL OR v_log.income_id IS NOT NULL
                OR v_log.debt_payment_id IS NOT NULL OR v_log.awaiting_confirmation;
  IF v_had_work THEN
    -- parsed_ok = false keeps sms_try_pair (which claims only parsed_ok rows) and the confirm claim off a discarded leg.
    UPDATE public.sms_parse_log
       SET expense_id = NULL, income_id = NULL, debt_payment_id = NULL, awaiting_confirmation = false,
           parsed_ok = false, discard_requested_at = NULL, status = 'undone'
     WHERE id = p_log_id;
  END IF;

  PERFORM set_config('sms.discarding', '', true);

  RETURN jsonb_build_object(
    'found', true,
    'nothing_to_do', NOT v_had_work,
    'sibling_id', v_sib.id,
    'expenses_deleted', v_n_exp,
    'income_deleted', v_n_inc,
    'debt_payments_deleted', v_n_pay,
    'debts_reopened', v_reopened,
    'debts_left_cleared', v_left_cleared,
    'refund_stamps_cleared', v_stamps,
    'sibling_rows_restored', v_restored_rows,
    'sibling_retagged', v_retagged,
    'fee_rows_deleted', v_fees,
    'funding_account_cleared', v_backfill,
    'subscriptions_cleared', v_subs,
    'balance_reports_deleted', v_reports,
    'accounts_removed', v_accounts,
    'savings_withdrawals_reversed', v_withdrawals,
    'sibling_held', v_held,
    'refund_placeholders_restored', v_placeholders);
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_heal_stuck()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE n integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM sms_parse_log WHERE status = 'processing') THEN RETURN 0; END IF;
  UPDATE sms_parse_log SET status = 'failed', failure_code = 'timed_out'
   WHERE status = 'processing' AND coalesce(parsed_at, created_at) < now() - interval '2 minutes';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_last4_match(a text, b text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'pg_temp'
AS $function$
  SELECT a IS NOT NULL AND b IS NOT NULL
     AND least(length(a), length(b)) >= 3
     AND right(a, least(length(a), length(b))) = right(b, least(length(a), length(b)))
$function$
;
CREATE OR REPLACE FUNCTION public.sms_leg_direction(p_kind text, p_leg_direction text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'pg_temp'
AS $function$
  SELECT CASE
    WHEN p_kind IN ('instant_transfer_in', 'cc_payoff') THEN 'credit'
    WHEN p_kind = 'instant_transfer_out' THEN 'debit'
    ELSE p_leg_direction
  END
$function$
;
CREATE OR REPLACE FUNCTION public.sms_legacy_harvest_pending()
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT private.sms_legacy_harvest_pending() $function$
;
CREATE OR REPLACE FUNCTION public.sms_mark_acked(p_log_id uuid, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.sms_parse_log SET
    acked_at     = COALESCE(acked_at, now()),
    parsed_ok    = true,
    status       = 'confirmed',
    confirmed_at = COALESCE(confirmed_at, now())
  WHERE id = p_log_id AND user_id = p_user_id
    AND status IN ('logged','notified','rendered');
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_mark_pushed(p_log_id uuid, p_result jsonb, p_delivered boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.sms_parse_log SET
    push_result  = p_result,
    pushed_at    = CASE WHEN p_delivered THEN COALESCE(pushed_at, now()) ELSE pushed_at END,
    status       = CASE WHEN status IN ('add_failed','confirmed','tapped') THEN status
                        WHEN NOT p_delivered THEN status
                        WHEN acked_at IS NOT NULL THEN 'confirmed' ELSE 'notified' END,
    confirmed_at = CASE WHEN p_delivered AND acked_at IS NOT NULL
                        THEN COALESCE(confirmed_at, now()) ELSE confirmed_at END
  WHERE id = p_log_id
    AND status IN ('logged','notified','rendered','add_failed','confirmed');
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_pair_guards_ok(p_self sms_parse_log, p_sib sms_parse_log, p_self_kind text, p_self_direction text, p_self_currency text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_kind text := coalesce(p_self_kind, p_self.kind);
  v_sib_direction text := public.sms_leg_direction(p_sib.kind, p_sib.leg_direction);
  v_self_is_card boolean := coalesce(v_kind, '') = 'cc_payoff';
  v_sib_is_card boolean := coalesce(p_sib.kind, '') = 'cc_payoff';
  v_funding_digits text;
  v_funding_hash text;
  v_funding_is_self boolean;
  v_card_digits text;
BEGIN
  IF p_self_kind IS NOT DISTINCT FROM 'currency_exchange' THEN
    RETURN true;
  END IF;

  IF p_self.account_last4 IS NOT NULL AND p_sib.account_last4 IS NOT NULL
     AND public.sms_last4_match(p_sib.account_last4, p_self.account_last4) THEN
    RETURN false;
  END IF;

  IF p_self_currency IS NOT NULL AND p_sib.currency IS NOT NULL
     AND upper(p_self_currency) <> upper(p_sib.currency) THEN
    RETURN false;
  END IF;

  IF p_self_direction IS NOT NULL AND v_sib_direction IS NOT NULL AND p_self_direction = v_sib_direction THEN
    RETURN false;
  END IF;

  IF v_self_is_card <> v_sib_is_card THEN
    IF v_self_is_card THEN
      v_funding_digits := p_sib.counterparty_last4;
      v_funding_hash := p_sib.counterparty_hash;
      v_funding_is_self := p_sib.counterparty_is_self;
      v_card_digits := p_self.account_last4;
    ELSE
      v_funding_digits := p_self.counterparty_last4;
      v_funding_hash := p_self.counterparty_hash;
      v_funding_is_self := p_self.counterparty_is_self;
      v_card_digits := p_sib.account_last4;
    END IF;
    IF coalesce(length(v_funding_digits), 0) >= 3 AND coalesce(length(v_card_digits), 0) >= 3
       AND NOT public.sms_last4_match(v_funding_digits, v_card_digits) THEN
      RETURN false;
    END IF;
    IF v_funding_hash IS NOT NULL AND v_funding_is_self = false THEN
      RETURN false;
    END IF;
  END IF;

  RETURN true;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.sms_promotion_candidates()
 RETURNS TABLE(template_id uuid, sender text, match_count integer, unique_user_count integer, age_days integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select t.id, t.sender, t.match_count, t.unique_user_count, extract(day from now() - t.created_at)::int
  from sms_tracking_templates_ai t
  where t.tier = 'template' and t.status = 'active' and t.merged_into is null and t.ai_enabled = true
    and t.unique_user_count < 2 and t.match_count >= 15
    and coalesce(t.failure_count, 0) = 0 and coalesce(t.hard_fail, false) = false
    and extract(day from now() - t.created_at) >= 14
  order by t.match_count desc;
$function$
;
CREATE OR REPLACE FUNCTION public.sms_repayment_fee_proven(p_self sms_parse_log, p_sib sms_parse_log, p_self_kind text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_self_is_card boolean := coalesce(coalesce(p_self_kind, p_self.kind), '') = 'cc_payoff';
  v_sib_is_card boolean := coalesce(p_sib.kind, '') = 'cc_payoff';
  v_funding_digits text;
  v_card_digits text;
BEGIN
  IF v_self_is_card = v_sib_is_card THEN
    RETURN false;
  END IF;
  IF v_self_is_card THEN
    v_funding_digits := p_sib.counterparty_last4;
    v_card_digits := p_self.account_last4;
  ELSE
    v_funding_digits := p_self.counterparty_last4;
    v_card_digits := p_sib.account_last4;
  END IF;
  RETURN (coalesce(length(v_funding_digits), 0) >= 3 AND coalesce(length(v_card_digits), 0) >= 3
          AND public.sms_last4_match(v_funding_digits, v_card_digits))
      OR (p_self.reference_hash IS NOT NULL AND p_self.reference_hash = p_sib.reference_hash);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.sms_retention()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_rej_days int := private.sms_setting_num('sms_raw_keep_days_rejected', 7)::int;
  v_parsed_days int := private.sms_setting_num('sms_raw_keep_days_parsed', 30)::int;
  v_cap_days int := private.sms_setting_num('sms_raw_hard_cap_days', 60)::int;
  v_corpus_days int := private.sms_setting_num('sms_corpus_keep_days', 180)::int;
  v_failed_days int := private.sms_setting_num('sms_failed_keep_days', 35)::int;
  v_min_version numeric := private.sms_setting_num('sms_masked_version_min', 1);
  v_held boolean := false;
  v_rej int := 0; v_rej_cap int := 0; v_parsed int := 0; v_never int := 0;
  v_fail_blank int := 0; v_fail_del int := 0; v_corpus int := 0; v_expl int := 0;
BEGIN
  IF NOT coalesce((SELECT value = 'true'::jsonb FROM platform_settings WHERE key = 'sms_retention_enabled'), false) THEN
    RETURN 0;
  END IF;
  IF NOT private.sms_leak_scan_ok() THEN
    INSERT INTO sms_retention_audit (outcome) VALUES ('blocked_leak_scan');
    RETURN 0;
  END IF;

  WITH t AS (SELECT id FROM sms_parse_log WHERE raw_body IS NOT NULL AND raw_expires_at <= now() LIMIT 5000 FOR UPDATE SKIP LOCKED),
       u AS (UPDATE sms_parse_log l SET raw_body = NULL, push_result = NULL FROM t WHERE l.id = t.id RETURNING 1)
  SELECT count(*) INTO v_expl FROM u;

  WITH t AS (SELECT id FROM sms_parse_log
              WHERE status = 'rejected' AND raw_body IS NOT NULL
                AND (learned_at IS NOT NULL OR received_at < now() - make_interval(days => v_rej_days))
              LIMIT 5000 FOR UPDATE SKIP LOCKED),
       u AS (UPDATE sms_parse_log l SET raw_body = NULL, push_result = NULL FROM t WHERE l.id = t.id RETURNING l.learned_at)
  SELECT count(*), count(*) FILTER (WHERE learned_at IS NULL) INTO v_rej, v_rej_cap FROM u;

  WITH t AS (SELECT id FROM sms_parse_log
              WHERE status = 'failed' AND raw_body IS NOT NULL AND received_at < now() - make_interval(days => v_rej_days)
              LIMIT 5000 FOR UPDATE SKIP LOCKED),
       u AS (UPDATE sms_parse_log l SET raw_body = NULL, push_result = NULL FROM t WHERE l.id = t.id RETURNING 1)
  SELECT count(*) INTO v_fail_blank FROM u;
  WITH d AS (DELETE FROM sms_parse_log
              WHERE id IN (SELECT id FROM sms_parse_log
                            WHERE status = 'failed' AND received_at < now() - make_interval(days => v_failed_days)
                              AND expense_id IS NULL AND income_id IS NULL AND debt_payment_id IS NULL
                              AND savings_transaction_id IS NULL AND paired_log_id IS NULL AND NOT EXISTS (SELECT 1 FROM expenses x WHERE x.sms_log_id = sms_parse_log.id) AND NOT EXISTS (SELECT 1 FROM income_events x WHERE x.sms_log_id = sms_parse_log.id) AND NOT EXISTS (SELECT 1 FROM debt_payments x WHERE x.sms_log_id = sms_parse_log.id)
                            LIMIT 5000)
              RETURNING 1)
  SELECT count(*) INTO v_fail_del FROM d;

  WITH t AS (SELECT id FROM sms_parse_log
              WHERE status NOT IN ('rejected', 'failed', 'processing') AND raw_body IS NOT NULL
                AND coalesce(awaiting_confirmation, false) = false
                AND received_at < now() - make_interval(days => v_parsed_days)
                AND learned_at IS NOT NULL AND masked_body IS NOT NULL AND coalesce(masked_version, 0) >= v_min_version
              LIMIT 5000 FOR UPDATE SKIP LOCKED),
       u AS (UPDATE sms_parse_log l SET raw_body = NULL, push_result = NULL FROM t WHERE l.id = t.id RETURNING 1)
  SELECT count(*) INTO v_parsed FROM u;
  SELECT EXISTS (SELECT 1 FROM sms_parse_log
                  WHERE status NOT IN ('rejected', 'failed', 'processing') AND raw_body IS NOT NULL
                    AND received_at < now() - make_interval(days => v_parsed_days)) INTO v_held;

  WITH t AS (SELECT id FROM sms_parse_log
              WHERE status NOT IN ('rejected', 'failed', 'processing') AND raw_body IS NOT NULL
                AND received_at < now() - make_interval(days => v_cap_days)
              LIMIT 5000 FOR UPDATE SKIP LOCKED),
       u AS (UPDATE sms_parse_log l SET raw_body = NULL, push_result = NULL FROM t WHERE l.id = t.id RETURNING 1)
  SELECT count(*) INTO v_never FROM u;

  WITH t AS (SELECT id FROM sms_parse_log
              WHERE kind IN ('instant_transfer_out', 'instant_transfer_in', 'own_transfer')
                AND (clean_title IS NOT NULL OR merchant IS NOT NULL OR merchant_normalized IS NOT NULL OR raw_sms_summary IS NOT NULL)
                AND coalesce(awaiting_confirmation, false) = false
                AND received_at < now() - make_interval(days => v_parsed_days)
              LIMIT 5000 FOR UPDATE SKIP LOCKED)
  UPDATE sms_parse_log l SET clean_title = NULL, merchant = NULL, merchant_normalized = NULL, raw_sms_summary = NULL FROM t WHERE l.id = t.id;

  DELETE FROM sms_corpus WHERE seen_count < 3 AND last_seen < now() - make_interval(days => v_corpus_days);
  GET DIAGNOSTICS v_corpus = ROW_COUNT;

  INSERT INTO sms_retention_audit (outcome, rejected_purged, rejected_cap_fired, parsed_masked, parsed_held,
                                   never_learned_purged, failed_blanked, failed_deleted, corpus_dropped, explicit_expired)
  VALUES ('ran', v_rej, v_rej_cap, v_parsed, v_held, v_never, v_fail_blank, v_fail_del, v_corpus, v_expl);

  RETURN v_rej + v_parsed + v_never + v_fail_blank + v_expl;
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_review_pack(period_start date, period_end date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT private.sms_review_pack(period_start, period_end) $function$
;
CREATE OR REPLACE FUNCTION public.sms_run_my_pending_discards()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RETURN 0; END IF;
  RETURN public.sms_run_pending_discards(auth.uid());
EXCEPTION WHEN OTHERS THEN
  RETURN 0;
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_run_pending_discards(p_user uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r record;
  v_done int := 0;
BEGIN
  FOR r IN SELECT id, user_id FROM public.sms_parse_log
            WHERE discard_requested_at IS NOT NULL AND discard_requested_at <= now() - interval '30 seconds'
              AND (p_user IS NULL OR user_id = p_user)
            ORDER BY discard_requested_at LIMIT 200 FOR UPDATE SKIP LOCKED LOOP
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE sms_log_id = r.id AND deleted_at IS NULL AND description IS DISTINCT FROM 'Transfer fee')
         AND NOT EXISTS (SELECT 1 FROM public.income_events WHERE sms_log_id = r.id AND deleted_at IS NULL) THEN
        PERFORM public.sms_discard_message(r.user_id, r.id);
        v_done := v_done + 1;
      END IF;
      UPDATE public.sms_parse_log SET discard_requested_at = NULL WHERE id = r.id;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'sms_run_pending_discards: log % failed: %', r.id, SQLERRM;
      UPDATE public.sms_parse_log SET discard_requested_at = NULL WHERE id = r.id;
    END;
  END LOOP;
  RETURN v_done;
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_s3_apply(p_batch text, p_repair_type text, p_log_ids uuid[], p_expected jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  lid uuid; ex jsonb; tbl text; r jsonb; uid uuid; cnt int; aid bigint;
  patch jsonb; act text; reason text; src jsonb; marker uuid; pair uuid; ln jsonb;
  applied jsonb := '[]'; refused jsonb := '[]'; datecol text; newday text;
begin
  if p_repair_type not in ('T1', 'T2a', 'T2b', 'T3', 'T4', 'T5', 'T8', 'T9', 'T11', 'T15') then
    raise exception 's3: unknown repair type %', p_repair_type;
  end if;
  perform set_config('sms.discarding', '1', true);

  foreach lid in array p_log_ids loop
    reason := null; patch := null; aid := null;
    <<per_row>>
    begin
      ex := p_expected -> lid::text;
      if ex is null then reason := 'no_expected'; exit per_row; end if;
      tbl := ex ->> 'table';
      if tbl not in ('expenses', 'income_events') then reason := 'bad_table'; exit per_row; end if;
      datecol := case when tbl = 'expenses' then 'expense_date' else 'received_date' end;

      execute format('select count(*), (array_agg(to_jsonb(t)))[1] from public.%I t where t.sms_log_id = $1 and t.deleted_at is null', tbl)
        into cnt, r using lid;
      if cnt = 0 then reason := 'no_live_row'; exit per_row; end if;
      if cnt > 1 then reason := 'ambiguous_rows'; exit per_row; end if;
      uid := (r ->> 'user_id')::uuid;

      if r ->> 'notes' is not null then reason := 'user_notes'; exit per_row; end if;
      if coalesce(r ->> 'spend_exclusion', r ->> 'exclusion') is not null then reason := 'user_exclusion'; exit per_row; end if;
      if jsonb_array_length(coalesce(nullif(r -> 'sms_flags_ack', 'null'::jsonb), '[]'::jsonb)) > 0 then reason := 'user_flag_answer'; exit per_row; end if;
      if r ->> 'category_source' is not null then reason := 'user_category'; exit per_row; end if;
      if exists (select 1 from sms_parse_log where id = lid and (user_id <> uid or status = 'tapped')) then reason := 'log_mismatch_or_tapped'; exit per_row; end if;

      if (r ->> 'amount')::numeric is distinct from (ex ->> 'amount')::numeric then reason := 'amount_differs'; exit per_row; end if;
      if r ->> 'currency' is distinct from ex ->> 'currency' then reason := 'currency_differs'; exit per_row; end if;
      if r ->> datecol is distinct from ex ->> 'day' then reason := 'day_differs'; exit per_row; end if;
      if tbl = 'expenses' then
        if r ->> 'category' is distinct from ex ->> 'category' then reason := 'category_differs'; exit per_row; end if;
        if left(r ->> 'refund_sms_log_id', 8) is distinct from ex ->> 'refund_by'
           or (r ->> 'refund_kind' is null) is distinct from (ex ->> 'refund_by' is null) then reason := 'refund_stamp_differs'; exit per_row; end if;
      end if;
      if coalesce(nullif(r -> 'sms_flags', 'null'::jsonb), '[]'::jsonb) is distinct from coalesce(ex -> 'flags', '[]'::jsonb) then reason := 'flags_differ'; exit per_row; end if;

      act := 'update';
      case p_repair_type
        when 'T1', 'T2a' then
          if r ->> 'refunded_at' is null then reason := 'not_stamped'; exit per_row; end if;
          patch := jsonb_build_object('refunded_at', null, 'refund_kind', null, 'refund_sms_log_id', null);
        when 'T2b' then
          if r ->> 'refunded_at' is not null then reason := 'already_stamped'; exit per_row; end if;
          select old_values into src from sms_repair_audit
           where batch = p_batch and repair_type = 'T2a' and sms_log_id = (ex ->> 'stamp_from_log')::uuid and reverted_at is null;
          if src is null or src ->> 'refunded_at' is null then reason := 'stamp_source_missing'; exit per_row; end if;
          patch := jsonb_build_object('refunded_at', src -> 'refunded_at', 'refund_kind', src -> 'refund_kind', 'refund_sms_log_id', src -> 'refund_sms_log_id');
        when 'T3', 'T8', 'T4', 'T9' then
          if p_repair_type = 'T4' and tbl = 'expenses' then
            if jsonb_array_length(coalesce(ex -> 'flags_add', '[]'::jsonb)) = 0 then reason := 'no_flags_add'; exit per_row; end if;
            patch := jsonb_build_object('category', 'Transfer', 'sms_flags', coalesce(nullif(r -> 'sms_flags', 'null'::jsonb), '[]'::jsonb) || (ex -> 'flags_add'));
          else
            if tbl <> 'income_events' then reason := 'soft_delete_needs_income'; exit per_row; end if;
            marker := coalesce((ex ->> 'marker_log')::uuid, lid);
            patch := jsonb_build_object('deleted_at', now(), 'retracted_by_sms_log_id', marker);
            act := 'soft_delete';
          end if;
        when 'T5' then
          if jsonb_array_length(coalesce(ex -> 'flags_add', '[]'::jsonb)) = 0 then reason := 'no_flags_add'; exit per_row; end if;
          patch := jsonb_build_object('sms_flags', coalesce(nullif(r -> 'sms_flags', 'null'::jsonb), '[]'::jsonb) || (ex -> 'flags_add'));
        when 'T11' then
          if tbl <> 'expenses' or r ->> 'category' = 'Transfer' then reason := 'not_a_purchase'; exit per_row; end if;
          patch := jsonb_build_object('category', 'Transfer',
                     'sms_flags', coalesce(nullif(r -> 'sms_flags', 'null'::jsonb), '[]'::jsonb) || jsonb_build_array('topup_repaired', 'topup_prev:' || (r ->> 'category')));
        when 'T15' then
          newday := ex ->> 'new_day';
          if newday is null or left(newday, 7) <> left(ex ->> 'day', 7) then reason := 'day_shift_crosses_month'; exit per_row; end if;
          patch := jsonb_build_object(datecol, newday);
      end case;

      insert into sms_repair_audit (batch, repair_type, user_id, sms_log_id, table_name, row_id, action, old_values, new_values)
      values (p_batch, p_repair_type, uid, lid, tbl, (r ->> 'id')::uuid, act, r, patch)
      on conflict (batch, table_name, row_id, repair_type) do nothing
      returning id into aid;
      if aid is null then reason := 'already_applied'; exit per_row; end if;

      perform private.s3_set(tbl, (r ->> 'id')::uuid, patch);

      execute format('select to_jsonb(t) from public.%I t where t.id = $1', tbl) into src using (r ->> 'id')::uuid;
      if exists (select 1 from jsonb_each(patch) p where src -> p.key is distinct from p.value and p.key <> 'deleted_at') then
        raise exception 's3: write did not take for %', left(lid::text, 8);
      end if;

      if p_repair_type = 'T9' and ex ->> 'pair_log' is not null then
        pair := (ex ->> 'pair_log')::uuid;
        for ln in select to_jsonb(l) from sms_parse_log l where l.id in (lid, pair) and l.user_id = uid and l.paired_log_id is null loop
          insert into sms_repair_audit (batch, repair_type, user_id, sms_log_id, table_name, row_id, action, old_values, new_values)
          values (p_batch, p_repair_type, uid, (ln ->> 'id')::uuid, 'sms_parse_log', (ln ->> 'id')::uuid, 'relink',
                  jsonb_build_object('paired_log_id', null), jsonb_build_object('paired_log_id', case when (ln ->> 'id')::uuid = lid then pair else lid end))
          on conflict do nothing;
          update sms_parse_log set paired_log_id = case when id = lid then pair else lid end where id = (ln ->> 'id')::uuid;
        end loop;
      end if;
    end;

    if reason is null then
      applied := applied || jsonb_build_object('log', left(lid::text, 8), 'type', p_repair_type);
    else
      refused := refused || jsonb_build_object('log', left(lid::text, 8), 'reason', reason);
    end if;
  end loop;
  return jsonb_build_object('applied', applied, 'refused', refused);
end $function$
;
CREATE OR REPLACE FUNCTION public.sms_s3_record_insert(p_batch text, p_repair_type text, p_log_id uuid, p_table text, p_row_id uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r jsonb; aid bigint; l jsonb; ptr text;
begin
  if p_table not in ('expenses', 'income_events') then raise exception 's3: bad table'; end if;
  execute format('select to_jsonb(t) from public.%I t where t.id = $1 and t.sms_log_id = $2', p_table) into r using p_row_id, p_log_id;
  if r is null then raise exception 's3: inserted row not found'; end if;
  insert into sms_repair_audit (batch, repair_type, user_id, sms_log_id, table_name, row_id, action, old_values, new_values)
  values (p_batch, p_repair_type, (r ->> 'user_id')::uuid, p_log_id, p_table, p_row_id, 'insert', null, r)
  on conflict (batch, table_name, row_id, repair_type) do nothing returning id into aid;
  ptr := case p_table when 'expenses' then 'expense_id' else 'income_id' end;
  select to_jsonb(x) into l from sms_parse_log x where x.id = p_log_id;
  if aid is not null and l ->> ptr is null then
    insert into sms_repair_audit (batch, repair_type, user_id, sms_log_id, table_name, row_id, action, old_values, new_values)
    values (p_batch, p_repair_type, (r ->> 'user_id')::uuid, p_log_id, 'sms_parse_log', p_log_id, 'relink',
            jsonb_build_object(ptr, null), jsonb_build_object(ptr, p_row_id))
    on conflict do nothing;
    perform private.s3_set('sms_parse_log', p_log_id, jsonb_build_object(ptr, p_row_id));
  end if;
  return aid;
end $function$
;
CREATE OR REPLACE FUNCTION public.sms_s3_revert(p_batch text, p_repair_type text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  a sms_repair_audit; live jsonb; restore jsonb; note text; reverted int := 0; skipped jsonb := '[]';
  snap_keys text[] := array['amount', 'currency', 'category', 'expense_date', 'received_date', 'payment_method_id', 'to_payment_method_id', 'notes', 'name'];
begin
  perform set_config('sms.discarding', '1', true);
  for a in select * from sms_repair_audit where batch = p_batch and reverted_at is null and (p_repair_type is null or repair_type = p_repair_type) order by id desc loop
    note := null;
    execute format('select to_jsonb(t) from public.%I t where t.id = $1', a.table_name) into live using a.row_id;
    if live is null then
      note := 'row_gone';
    elsif a.action = 'insert' then
      if live ->> 'deleted_at' is not null then note := 'already_deleted';
      elsif exists (select 1 from unnest(snap_keys) k where live -> k is distinct from a.new_values -> k) then note := 'edited_after_apply';
      else
        perform private.s3_set(a.table_name, a.row_id, jsonb_build_object('deleted_at', now(), 'retracted_by_sms_log_id', a.sms_log_id));
      end if;
    else
      select coalesce(jsonb_object_agg(k, a.old_values -> k) filter (where live -> k is not distinct from a.new_values -> k), '{}'::jsonb)
        into restore from jsonb_object_keys(a.new_values) k;
      if restore = '{}'::jsonb then note := 'edited_after_apply';
      else
        perform private.s3_set(a.table_name, a.row_id, restore);
        if (select count(*) from jsonb_object_keys(restore)) < (select count(*) from jsonb_object_keys(a.new_values)) then note := 'partly_edited_after_apply'; end if;
      end if;
    end if;
    update sms_repair_audit set reverted_at = now(), revert_note = note where id = a.id;
    if note is null then reverted := reverted + 1;
    else skipped := skipped || jsonb_build_object('audit', a.id, 'log', left(a.sms_log_id::text, 8), 'type', a.repair_type, 'note', note); end if;
  end loop;
  return jsonb_build_object('reverted', reverted, 'skipped', skipped);
end $function$
;
CREATE OR REPLACE FUNCTION public.sms_safe_tz(p text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_temp'
AS $function$
BEGIN
  IF p IS NULL OR p = '' THEN RETURN 'Africa/Cairo'; END IF;
  PERFORM now() AT TIME ZONE p;
  RETURN p;
EXCEPTION WHEN OTHERS THEN
  RETURN 'Africa/Cairo';
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_stats_drain(p_limit integer DEFAULT 5000)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE n integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM sms_stats_outbox LIMIT 1) THEN RETURN 0; END IF;
  CREATE TEMP TABLE _b ON COMMIT DROP AS
    WITH d AS (
      DELETE FROM sms_stats_outbox WHERE id IN (SELECT id FROM sms_stats_outbox ORDER BY id LIMIT p_limit FOR UPDATE SKIP LOCKED)
      RETURNING *
    ) SELECT * FROM d;
  SELECT count(*) INTO n FROM _b;

  INSERT INTO sms_sender_pool AS p (sender, hit_count, txn_count)
  SELECT sender, count(*)::int, (count(*) FILTER (WHERE is_txn))::int FROM _b WHERE sender IS NOT NULL GROUP BY sender
  ON CONFLICT (sender) DO UPDATE SET hit_count = p.hit_count + EXCLUDED.hit_count, txn_count = p.txn_count + EXCLUDED.txn_count, last_seen = now();

  INSERT INTO sms_keyword_pool AS k (keyword, lang, hit_count)
  SELECT w, (array_agg(l))[1], count(*)::int
  FROM (SELECT unnest(kw) AS w, unnest(kw_lang) AS l FROM _b) x GROUP BY w
  ON CONFLICT (keyword) DO UPDATE SET hit_count = k.hit_count + EXCLUDED.hit_count, last_seen = now(), lang = COALESCE(k.lang, EXCLUDED.lang);

  UPDATE sms_tracking_templates_ai t SET match_count = t.match_count + x.c, updated_at = now()
  FROM (SELECT template_id, count(*)::int AS c FROM _b WHERE template_id IS NOT NULL AND bump_match GROUP BY template_id) x
  WHERE t.id = x.template_id;

  INSERT INTO sms_template_users (template_id, user_id)
  SELECT DISTINCT template_id, user_id FROM _b WHERE template_id IS NOT NULL AND user_id IS NOT NULL
  ON CONFLICT DO NOTHING;

  UPDATE sms_tracking_templates_ai t SET unique_user_count = GREATEST((SELECT count(*) FROM sms_template_users u WHERE u.template_id = t.id), 1)
  WHERE t.id IN (SELECT DISTINCT template_id FROM _b WHERE template_id IS NOT NULL AND user_id IS NOT NULL);

  INSERT INTO sms_sender_currency AS c (user_id, sender, currency, confirmed, hit_count)
  SELECT user_id, ccy_sender, (array_agg(ccy_currency ORDER BY id DESC))[1], bool_or(ccy_confirmed), count(*)::int
  FROM _b WHERE user_id IS NOT NULL AND ccy_sender IS NOT NULL AND ccy_currency IS NOT NULL GROUP BY user_id, ccy_sender
  ON CONFLICT (user_id, sender) DO UPDATE SET
    hit_count = c.hit_count + EXCLUDED.hit_count, updated_at = now(),
    currency = CASE WHEN EXCLUDED.confirmed THEN EXCLUDED.currency WHEN c.confirmed THEN c.currency ELSE EXCLUDED.currency END,
    confirmed = c.confirmed OR EXCLUDED.confirmed;

  INSERT INTO sms_corpus AS c (skeleton_key, sender_key, redacted_body, kind, parse_method, currency, matched_template_id, seen_count, ok_count)
  SELECT skeleton_key, max(sender_key), (array_agg(redacted_body ORDER BY id))[1], (array_agg(kind ORDER BY id DESC))[1],
         (array_agg(parse_method ORDER BY id DESC))[1], (array_agg(currency ORDER BY id DESC))[1],
         (array_agg(template_id ORDER BY id DESC) FILTER (WHERE template_id IS NOT NULL))[1],
         count(*)::int, (count(*) FILTER (WHERE parsed_ok))::int
  FROM _b WHERE skeleton_key IS NOT NULL AND redacted_body IS NOT NULL GROUP BY skeleton_key
  ON CONFLICT (skeleton_key) DO UPDATE SET
    seen_count = c.seen_count + EXCLUDED.seen_count, ok_count = c.ok_count + EXCLUDED.ok_count, last_seen = now(),
    kind = COALESCE(EXCLUDED.kind, c.kind), parse_method = COALESCE(EXCLUDED.parse_method, c.parse_method),
    currency = COALESCE(EXCLUDED.currency, c.currency), matched_template_id = COALESCE(EXCLUDED.matched_template_id, c.matched_template_id);

  RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_template_users_recount()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  update sms_tracking_templates_ai
     set unique_user_count = (select count(*)::int from sms_template_users where template_id = old.template_id)
   where id = old.template_id;
  return old;
end $function$
;
CREATE OR REPLACE FUNCTION public.sms_templates_awaiting_adjudication(p_undo_grace_seconds integer DEFAULT 120)
 RETURNS TABLE(template_id uuid, pending integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select s.template_id, count(*)::int as pending
    from sms_template_signals s, sms_promotion_config c
   where s.verdict is null
     and s.created_at < now() - make_interval(secs => p_undo_grace_seconds)
   group by s.template_id, c.signals_before_adjudication
  having count(*) >= coalesce(c.signals_before_adjudication, 2);
$function$
;
CREATE OR REPLACE FUNCTION public.sms_tick()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE n integer := 0;
BEGIN
  n := n + public.sms_heal_stuck();
  IF EXISTS (SELECT 1 FROM sms_stats_outbox LIMIT 1) THEN n := n + public.sms_stats_drain(); END IF;
  IF EXISTS (SELECT 1 FROM sms_parse_log WHERE discard_requested_at IS NOT NULL) THEN n := n + public.sms_run_pending_discards(NULL); END IF;
  RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.sms_try_pair(p_user_id uuid, p_log_id uuid, p_received_at timestamp with time zone, p_window_seconds integer, p_amount numeric, p_require_equal_amount boolean, p_match_kinds text[], p_amount_tolerance numeric DEFAULT 0, p_self_kind text DEFAULT NULL::text, p_reference text DEFAULT NULL::text, p_require_registered_sibling boolean DEFAULT false, p_direction text DEFAULT NULL::text, p_currency text DEFAULT NULL::text, p_sibling_id uuid DEFAULT NULL::uuid, p_fee_proven boolean DEFAULT false)
 RETURNS TABLE(sibling_id uuid, sibling_kind text, sibling_expense_id uuid, sibling_income_id uuid, sibling_status text)
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_sibling sms_parse_log%ROWTYPE;
  v_self sms_parse_log%ROWTYPE;
  v_self_direction text;
  v_self_currency text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('sms_try_pair:' || p_user_id::text, 0));

  SELECT * INTO v_self FROM sms_parse_log s WHERE s.id = p_log_id;
  IF v_self.paired_log_id IS NOT NULL THEN
    RETURN;
  END IF;

  v_self_direction := coalesce(p_direction, public.sms_leg_direction(v_self.kind, v_self.leg_direction));
  v_self_currency := coalesce(p_currency, v_self.currency);

  SELECT * INTO v_sibling
  FROM sms_parse_log s
  WHERE s.user_id = p_user_id
    AND s.id <> p_log_id
    AND s.paired_log_id IS NULL
    AND s.parsed_ok = true
    AND s.kind = ANY(p_match_kinds)
    AND coalesce(s.is_duplicate, false) = false
    AND coalesce(s.status, '') NOT IN ('failed', 'rejected')
    AND (coalesce(s.awaiting_confirmation, false) = false OR s.failure_code = 'top_up_source')
    AND (p_sibling_id IS NULL OR s.id = p_sibling_id)
    AND s.received_at BETWEEN p_received_at - make_interval(secs => p_window_seconds)
                          AND p_received_at + make_interval(secs => p_window_seconds)
    AND (
      (p_reference IS NOT NULL AND coalesce(s.raw_body, '') ILIKE '%' || p_reference || '%')
      OR (p_reference IS NULL AND (
        NOT p_require_equal_amount
        OR abs(s.amount - p_amount) <= CASE
             WHEN p_require_registered_sibling OR p_fee_proven THEN COALESCE(p_amount_tolerance, 0)
             WHEN public.sms_repayment_fee_proven(v_self, s, p_self_kind) THEN COALESCE(p_amount_tolerance, 0)
             ELSE 0
           END
      ))
    )
    AND (
      NOT p_require_registered_sibling
      OR (
        SELECT count(*) FROM payment_methods pm
        WHERE pm.user_id = p_user_id
          AND public.sms_last4_match(pm.last4, s.account_last4)
          AND pm.deleted_at IS NULL
      ) = 1
    )
    AND (
      p_self_kind IS DISTINCT FROM 'currency_exchange'
      OR (
        p_direction IS NOT NULL AND s.leg_direction IS NOT NULL AND s.leg_direction <> p_direction
        AND p_currency IS NOT NULL AND s.currency IS NOT NULL AND upper(s.currency) <> upper(p_currency)
      )
    )
    AND public.sms_pair_guards_ok(v_self, s, p_self_kind, v_self_direction, v_self_currency)
  ORDER BY abs(extract(epoch FROM (s.received_at - p_received_at)))
  FOR UPDATE
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE sms_parse_log SET paired_log_id = v_sibling.id WHERE id = p_log_id;
  UPDATE sms_parse_log SET paired_log_id = p_log_id WHERE id = v_sibling.id;

  sibling_id := v_sibling.id;
  sibling_kind := v_sibling.kind;
  sibling_expense_id := v_sibling.expense_id;
  sibling_income_id := v_sibling.income_id;
  sibling_status := v_sibling.status;
  RETURN NEXT;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.sms_zero_variance_sweep()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE r record; n integer := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM sms_tracking_templates_ai WHERE status = 'active' AND hard_fail = false) THEN RETURN 0; END IF;
  FOR r IN SELECT * FROM detect_zero_variance_templates(4) LOOP
    PERFORM bump_sms_template_failure(r.template_id, true, 'zero_variance_amount: ' || r.amount || ' across ' || r.distinct_bodies || ' distinct bodies');
    n := n + 1;
  END LOOP;
  RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.spark_available(p_user uuid, p_t timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select (
    coalesce((select sum(granted - used) from public.spark_allowances where user_id = p_user and period_start <= p_t and period_end > p_t), 0)
    + coalesce((select sum(remaining) from public.spark_purchases where user_id = p_user and refunded_at is null), 0)
    - coalesce((select sum(sparks) from public.ai_reservations where user_id = p_user and not settled and expires_at > p_t), 0)
  )::integer
$function$
;
CREATE OR REPLACE FUNCTION public.spark_charge(p_user uuid, p_sparks integer, p_reservation uuid, p_feature text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  need integer := p_sparks;
  take integer;
  a record;
begin
  for a in
    select id, granted - used as left_over from public.spark_allowances
    where user_id = p_user and period_start <= now() and period_end > now() and granted > used
    order by period_end, created_at
    for update
  loop
    exit when need <= 0;
    take := least(need, a.left_over);
    update public.spark_allowances set used = used + take where id = a.id;
    insert into public.spark_spend (user_id, reservation_id, feature, sparks, allowance_id) values (p_user, p_reservation, p_feature, take, a.id);
    need := need - take;
  end loop;
  for a in
    select id, remaining as left_over from public.spark_purchases
    where user_id = p_user and refunded_at is null and remaining > 0
    order by purchased_at
    for update
  loop
    exit when need <= 0;
    take := least(need, a.left_over);
    update public.spark_purchases set remaining = remaining - take where id = a.id;
    insert into public.spark_spend (user_id, reservation_id, feature, sparks, purchase_id) values (p_user, p_reservation, p_feature, take, a.id);
    need := need - take;
  end loop;
  return p_sparks - need;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.spark_end_plan_period(p_user uuid, p_at timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n integer;
begin
  update public.spark_allowances
    set original_period_end = period_end, period_end = greatest(period_start, p_at)
    where user_id = p_user and kind = 'plan' and ref like 'store:%' and original_period_end is null
      and period_start <= p_at and period_end > p_at;
  get diagnostics n = row_count;
  return n;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.spark_ensure_allowance(p_user uuid, p_t timestamp with time zone, p_granted integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ent public.user_entitlements%rowtype;
  v_last public.spark_allowances%rowtype;
  v_start timestamptz;
  i integer := 0;
begin
  if exists (
    select 1 from public.spark_allowances
    where user_id = p_user and kind in ('plan', 'trial') and period_start <= p_t and period_end > p_t
  ) then return; end if;

  select * into v_ent from public.user_entitlements where user_id = p_user;
  if found and v_ent.store is not null and v_ent.product_id like 'pro_annual%'
     and public.entitlement_grants(v_ent.status, v_ent.trial_ends_at, v_ent.current_period_end, v_ent.grace_ends_at, p_t) then
    select * into v_last from public.spark_allowances
      where user_id = p_user and kind = 'plan' and ref = 'store:annual' and original_period_end is null
      order by period_start desc limit 1;
    if found then
      v_start := v_last.period_end;
      while v_start <= p_t and i < 12 loop
        if v_ent.current_period_end is not null and v_start >= v_ent.current_period_end then exit; end if;
        insert into public.spark_allowances (user_id, kind, granted, period_start, period_end, ref)
        values (p_user, 'plan', v_last.granted, v_start, least(v_start + interval '1 month', coalesce(v_ent.current_period_end, v_start + interval '1 month')), 'store:annual')
        on conflict (user_id, kind, period_start) do nothing;
        v_start := v_start + interval '1 month';
        i := i + 1;
      end loop;
      if exists (select 1 from public.spark_allowances where user_id = p_user and kind = 'plan' and period_start <= p_t and period_end > p_t) then return; end if;
    end if;
  end if;

  insert into public.spark_allowances (user_id, kind, granted, period_start, period_end, ref)
  values (
    p_user, 'plan', greatest(p_granted, 0),
    date_trunc('month', p_t at time zone 'UTC') at time zone 'UTC',
    (date_trunc('month', p_t at time zone 'UTC') + interval '1 month') at time zone 'UTC',
    'monthly'
  )
  on conflict (user_id, kind, period_start) do nothing;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.spark_open_plan_period(p_user uuid, p_start timestamp with time zone, p_end timestamp with time zone, p_granted integer, p_ref text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n integer;
begin
  update public.spark_allowances
    set period_end = greatest(period_start, now())
    where user_id = p_user and kind = 'plan' and ref = 'monthly' and period_start <= now() and period_end > now();
  insert into public.spark_allowances (user_id, kind, granted, period_start, period_end, ref)
  values (p_user, 'plan', greatest(p_granted, 0), p_start, p_end, p_ref)
  on conflict (user_id, kind, period_start) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.spark_open_trial(p_user uuid, p_start timestamp with time zone, p_end timestamp with time zone, p_granted integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n integer;
begin
  update public.spark_allowances
    set period_end = greatest(period_start, now())
    where user_id = p_user and kind = 'plan' and ref = 'monthly' and period_start <= now() and period_end > now();
  insert into public.spark_allowances (user_id, kind, granted, period_start, period_end, ref)
  values (p_user, 'trial', greatest(p_granted, 0), p_start, p_end, 'trial')
  on conflict (user_id, kind, period_start) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.spark_pack_grant(p_user uuid, p_store text, p_txn text, p_product text, p_price_micros bigint, p_currency text, p_at timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_sparks integer; v_bonus integer; v_n integer;
begin
  select sparks into v_sparks from public.spark_products where product_id = p_product and active;
  if v_sparks is null then return 0; end if;
  v_bonus := floor(v_sparks * public.spark_pack_bonus_percent(p_user, p_at) / 100.0)::integer;
  insert into public.spark_purchases (user_id, store, store_txn, product_id, sparks, remaining, bonus_sparks, price_micros, currency, purchased_at)
  values (p_user, p_store, p_txn, p_product, v_sparks + v_bonus, v_sparks + v_bonus, v_bonus, p_price_micros, p_currency, p_at)
  on conflict (store_txn) do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then return 0; end if;
  return v_sparks + v_bonus;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.spark_pack_refund(p_store_txn text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_left integer;
begin
  select remaining into v_left from public.spark_purchases where store_txn = p_store_txn and refunded_at is null for update;
  if not found then return 0; end if;
  update public.spark_purchases set refunded_at = now(), remaining = 0 where store_txn = p_store_txn;
  return v_left;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.spark_restore_plan_period(p_user uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n integer;
begin
  update public.spark_allowances
    set period_end = original_period_end, original_period_end = null
    where id = (
      select id from public.spark_allowances
      where user_id = p_user and kind = 'plan' and ref like 'store:%' and original_period_end is not null
      order by period_start desc limit 1
    ) and original_period_end > now();
  get diagnostics n = row_count;
  return n;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.stable_uuid(p_user_id uuid, p_legacy text)
 RETURNS uuid
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions'
AS $function$
  SELECT extensions.uuid_generate_v5(
    extensions.uuid_ns_url(),
    p_user_id::text || '|' || COALESCE(p_legacy, '')
  );
$function$
;
CREATE OR REPLACE FUNCTION public.support_submit(p_user uuid, p_email text, p_kind text, p_subject text, p_body text, p_area text, p_severity text, p_state text, p_confidence real, p_platform text, p_version text, p_context jsonb, p_to_linear boolean)
 RETURNS TABLE(ticket_id uuid, ticket_number bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  t_id uuid; t_no bigint; cat text; prio text; first_due interval;
BEGIN
  cat := CASE p_kind WHEN 'bug' THEN 'bug' WHEN 'feature' THEN 'feature' WHEN 'billing' THEN 'billing' WHEN 'account' THEN 'account' WHEN 'support' THEN 'general' ELSE 'other' END;
  prio := CASE p_severity WHEN 'critical' THEN 'urgent' WHEN 'high' THEN 'high' WHEN 'low' THEN 'low' ELSE 'normal' END;
  first_due := CASE WHEN prio = 'urgent' THEN interval '4 hours' ELSE interval '24 hours' END;
  INSERT INTO support_tickets (user_id, requester_email, subject, category, priority, source, kind, area, severity, triage_state,
                               triage_confidence, app_version, platform, context, sla_first_response_due, sla_resolution_due)
  VALUES (p_user, NULLIF(p_email, ''), left(p_subject, 200), cat, prio, 'in_app', p_kind, NULLIF(p_area, ''), p_severity, p_state,
          p_confidence, NULLIF(p_version, ''), NULLIF(p_platform, ''), COALESCE(p_context, '{}'::jsonb), now() + first_due, now() + interval '5 days')
  RETURNING support_tickets.id, support_tickets.number INTO t_id, t_no;
  INSERT INTO support_ticket_messages (ticket_id, author_type, author_label, body) VALUES (t_id, 'user', 'Customer', left(p_body, 10000));
  IF p_to_linear THEN
    INSERT INTO integration_outbox (kind, ticket_id, idempotency_key, payload)
    VALUES ('linear.issue', t_id, 'ticket:' || t_id::text,
            jsonb_build_object('number', t_no, 'kind', p_kind, 'area', NULLIF(p_area, ''), 'severity', p_severity, 'subject', left(p_subject, 200),
                               'platform', NULLIF(p_platform, ''), 'version', NULLIF(p_version, '')));
  END IF;
  RETURN QUERY SELECT t_id, t_no;
END $function$
;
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
    'recurring_savings_deposits','goals','buddgy_memories','account_adjustments','planner_answers',
    'budget_plans','budget_categories','budget_subcategories','budget_plan_activations'
  ] LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I t WHERE t.user_id = $1 AND t.updated_at > $2)', t) INTO hit USING uid, win;
    IF hit THEN RETURN true; END IF;
  END LOOP;
  RETURN false;
END $function$
;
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
    'recurring_savings_deposits','goals','buddgy_memories','account_adjustments','planner_answers'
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
END $function$
;
CREATE OR REPLACE FUNCTION public.sync_pull_v2(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF p_since IS NOT NULL AND p_since < now() - interval '60 days' THEN
    RETURN jsonb_build_object('needs_full', true, 'cursor', now());
  END IF;
  PERFORM public.sms_run_my_pending_discards();
  RETURN public.sync_pull(p_since);
END $function$
;
CREATE OR REPLACE FUNCTION public.sync_staff_claim()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.user_id IS NOT NULL
     AND (TG_OP = 'DELETE' OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.status <> 'active') THEN
    UPDATE auth.users SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'is_staff' WHERE id = OLD.user_id;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.user_id IS NOT NULL AND NEW.status = 'active' THEN
    UPDATE auth.users SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"is_staff": true}'::jsonb
    WHERE id = NEW.user_id AND coalesce(raw_app_meta_data->>'is_staff', '') <> 'true';
  END IF;
  RETURN NULL;
END $function$
;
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
    'recurring_savings_deposits','goals','buddgy_memories','account_adjustments','planner_answers'
  ]) THEN RAISE EXCEPTION 'table not synced: %', p_table; END IF;
  EXECUTE format(
    'SELECT COALESCE(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) FROM public.%I t WHERE t.user_id = (SELECT auth.uid()) AND %s',
    p_table,
    CASE WHEN p_win IS NULL THEN 't.deleted_at IS NULL' ELSE format('t.updated_at > %L', p_win) END
  ) INTO r;
  RETURN r;
END $function$
;
CREATE OR REPLACE FUNCTION public.touch_income_events_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
begin new.updated_at := now(); return new; end; $function$
;
CREATE OR REPLACE FUNCTION public.touch_income_sources_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
begin
  new.updated_at := now();
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.update_subscription_and_re(p_subscription_id uuid, p_subscription_updates jsonb, p_recurring_expense_updates jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_sub public.subscriptions;
BEGIN
  SELECT * INTO v_sub FROM public.subscriptions WHERE id = p_subscription_id;
  IF v_sub IS NULL OR v_sub.user_id <> v_user THEN
    RAISE EXCEPTION 'Subscription not found or not owned by caller';
  END IF;
  PERFORM public.assert_payment_method_owned(NULLIF(p_subscription_updates ->> 'payment_method_id','')::uuid, v_user);
  PERFORM public.assert_payment_method_owned(NULLIF(p_recurring_expense_updates ->> 'payment_method_id','')::uuid, v_user);

  UPDATE public.subscriptions SET
    name = COALESCE(p_subscription_updates ->> 'name', name),
    brand_key = COALESCE(p_subscription_updates ->> 'brand_key', brand_key),
    plan_name = COALESCE(p_subscription_updates ->> 'plan_name', plan_name),
    amount = COALESCE((p_subscription_updates ->> 'amount')::numeric, amount),
    currency = COALESCE((p_subscription_updates ->> 'currency')::public.currency_code, currency),
    billing_cycle = COALESCE((p_subscription_updates ->> 'billing_cycle')::public.subscription_billing_cycle, billing_cycle),
    billing_day = COALESCE((p_subscription_updates ->> 'billing_day')::int, billing_day),
    start_date = COALESCE((p_subscription_updates ->> 'start_date')::date, start_date),
    next_billing_date = COALESCE(NULLIF(p_subscription_updates ->> 'next_billing_date','')::date, next_billing_date),
    payment_method_id = COALESCE(NULLIF(p_subscription_updates ->> 'payment_method_id','')::uuid, payment_method_id),
    expense_category = COALESCE((p_subscription_updates ->> 'expense_category')::public.expense_category, expense_category),
    notes = COALESCE(p_subscription_updates ->> 'notes', notes)
  WHERE id = p_subscription_id;

  IF v_sub.linked_recurring_expense_id IS NOT NULL THEN
    UPDATE public.recurring_expenses SET
      description = COALESCE(p_recurring_expense_updates ->> 'description', description),
      amount = COALESCE((p_recurring_expense_updates ->> 'amount')::numeric, amount),
      currency = COALESCE((p_recurring_expense_updates ->> 'currency')::public.currency_code, currency),
      day_of_month = COALESCE((p_recurring_expense_updates ->> 'day_of_month')::int, day_of_month),
      payment_method_id = COALESCE(NULLIF(p_recurring_expense_updates ->> 'payment_method_id','')::uuid, payment_method_id),
      category = COALESCE((p_recurring_expense_updates ->> 'category')::public.expense_category, category),
      notes = COALESCE(p_recurring_expense_updates ->> 'notes', notes)
    WHERE id = v_sub.linked_recurring_expense_id;
  END IF;
END $function$
;
CREATE OR REPLACE FUNCTION public.upsert_merchant_category(p_key text, p_category expense_category, p_source text, p_sample text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if p_category::text in ('Savings','ATM Cash Withdrawal','Transfer','Currency Exchange','CC Payoff','Top up','Installment') then
    return;
  end if;
  insert into merchant_categories (merchant_key, category, source, sample_merchant, hit_count, updated_at)
  values (p_key, p_category, p_source, p_sample, 1, now())
  on conflict (merchant_key) do update set
    category = case when merchant_categories.source in ('user', 'seed') and excluded.source not in ('user', 'seed')
                    then merchant_categories.category else excluded.category end,
    source   = case when merchant_categories.source in ('user', 'seed') and excluded.source not in ('user', 'seed')
                    then merchant_categories.source else excluded.source end,
    sample_merchant = case when merchant_categories.source in ('user', 'seed') and excluded.source not in ('user', 'seed')
                    then merchant_categories.sample_merchant else excluded.sample_merchant end,
    hit_count = merchant_categories.hit_count + 1,
    updated_at = now();
end $function$
;
CREATE OR REPLACE FUNCTION public.usage_reset(p_user uuid, p_scope text, p_actor uuid, p_reason text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into public.ai_credit_resets (user_id, scope, granted_by, reason) values (p_user, p_scope, p_actor, left(p_reason, 200))
$function$
;
CREATE OR REPLACE FUNCTION public.usage_resets_seen(p_user uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update public.ai_credit_resets set seen_at = now() where user_id = p_user and seen_at is null
$function$
;
CREATE OR REPLACE FUNCTION public.user_id_by_email(p_email text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'auth', 'pg_temp'
AS $function$
  SELECT id FROM auth.users WHERE lower(email) = lower(p_email) LIMIT 1;
$function$
;
CREATE OR REPLACE FUNCTION public.user_settings_sms_first_on()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.sms_first_enabled_at := case when tg_op = 'UPDATE' then old.sms_first_enabled_at else null end;
  if new.sms_first_enabled_at is null and new.sms_tracking_enabled is true then new.sms_first_enabled_at := now(); end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.withdraw_from_savings(p_account_id uuid, p_amount numeric, p_currency currency_code, p_notes text DEFAULT NULL::text, p_date date DEFAULT CURRENT_DATE, p_transaction_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_tx_id uuid := COALESCE(p_transaction_id, gen_random_uuid());
  v_acc public.savings_accounts;
BEGIN
  SELECT * INTO v_acc FROM public.savings_accounts WHERE id = p_account_id;
  IF v_acc IS NULL OR v_acc.user_id <> v_user THEN
    RAISE EXCEPTION 'Savings account not found or not owned by caller';
  END IF;
  IF p_amount <= 0 THEN RAISE EXCEPTION 'Withdraw amount must be positive'; END IF;

  INSERT INTO public.savings_transactions (id, user_id, account_id, kind, amount, currency, transaction_date, notes)
  VALUES (v_tx_id, v_user, p_account_id, 'withdrawal', p_amount, p_currency, p_date, p_notes);

  IF NOT private.savings_delta_enabled() THEN
    UPDATE public.savings_accounts
    SET current_balance = current_balance - p_amount
    WHERE id = p_account_id;
  END IF;
  RETURN v_tx_id;
END $function$
;
CREATE OR REPLACE FUNCTION public.withdraw_from_savings_v2(p_account_id uuid, p_amount numeric, p_currency currency_code, p_local_date date, p_transaction_id uuid, p_notes text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_acc public.savings_accounts;
  v_ex public.savings_transactions;
  v_new numeric;
  v_rows int;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF p_amount IS NULL OR NOT (p_amount > 0 AND p_amount < 1e16) THEN RAISE EXCEPTION 'Withdraw amount must be positive'; END IF;
  IF p_local_date IS NULL OR p_transaction_id IS NULL THEN RAISE EXCEPTION 'local date and transaction id are required'; END IF;

  SELECT * INTO v_acc FROM public.savings_accounts
    WHERE id = p_account_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Savings account not found or not owned by caller'; END IF;

  SELECT * INTO v_ex FROM public.savings_transactions WHERE id = p_transaction_id;
  IF FOUND THEN
    IF v_ex.user_id <> v_user OR v_ex.account_id <> p_account_id OR v_ex.kind <> 'withdrawal' THEN
      RAISE EXCEPTION 'transaction id already used';
    END IF;
    RETURN v_ex.id;
  END IF;

  IF v_acc.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Savings account is deleted'; END IF;
  IF p_currency IS DISTINCT FROM v_acc.currency THEN RAISE EXCEPTION 'currency mismatch: pocket is %', v_acc.currency; END IF;

  v_new := COALESCE(v_acc.current_balance, 0) - p_amount;
  IF v_new < 0 THEN RAISE EXCEPTION 'insufficient balance'; END IF;

  INSERT INTO public.savings_transactions (id, user_id, account_id, kind, amount, currency, transaction_date, balance_after, notes, occurred_at)
  VALUES (p_transaction_id, v_user, p_account_id, 'withdrawal', p_amount, v_acc.currency, p_local_date, v_new, p_notes, now())
  ON CONFLICT (id) DO NOTHING;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN RAISE EXCEPTION 'transaction id already used'; END IF;

  IF NOT private.savings_delta_enabled() THEN
    UPDATE public.savings_accounts SET current_balance = v_new WHERE id = p_account_id;
  END IF;
  RETURN p_transaction_id;
END $function$
;
CREATE OR REPLACE FUNCTION public.spark_grant_reward(p_user uuid, p_sparks integer, p_ref text, p_reason text, p_gift boolean DEFAULT true)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_n integer; v_t timestamptz := clock_timestamp();
begin
  if p_sparks <= 0 or p_ref is null then return 0; end if;
  if p_gift and not coalesce((select (value ->> 'enabled')::boolean from public.platform_settings where key = 'spark_gifts'), true) then return 0; end if;
  insert into public.spark_allowances (user_id, kind, granted, period_start, period_end, ref, reason)
  values (p_user, 'reward', p_sparks, v_t, v_t + interval '12 months', p_ref, left(p_reason, 200))
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return case when v_n > 0 then p_sparks else 0 end;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.spark_pack_bonus_percent(p_user uuid, p_at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ent record; s jsonb; v_rank integer; v_min integer;
begin
  select plan_key, status, trial_ends_at, current_period_end, grace_ends_at into v_ent from public.user_entitlements where user_id = p_user;
  if not found or v_ent.plan_key <> 'plus' or not public.entitlement_grants(v_ent.status, v_ent.trial_ends_at, v_ent.current_period_end, v_ent.grace_ends_at, p_at) then
    return 0;
  end if;
  select value into s from public.platform_settings where key = 'sparks_bonus';
  select t.sort_order into v_rank from public.loyalty_accounts a join public.loyalty_tiers t on t.key = a.tier_key where a.user_id = p_user;
  select t.sort_order into v_min from public.loyalty_tiers t where t.key = coalesce(s ->> 'loyalMinTier', 'diamond');
  return greatest(coalesce((s ->> 'proPercent')::integer, 0),
                  case when v_rank is not null and v_min is not null and v_rank >= v_min then coalesce((s ->> 'loyalProPercent')::integer, 0) else 0 end);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_tier_key(p_lifetime integer, p_pro boolean, p_founder boolean)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select t.key from public.loyalty_tiers t
  where t.status = 'active' and t.min_points <= coalesce(p_lifetime, 0)
    and (not t.requires_pro or coalesce(p_pro, false)) and (not t.requires_founder or coalesce(p_founder, false))
  order by t.sort_order desc limit 1
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_pro_active(p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select e.plan_key in ('plus', 'plus_trial') and public.entitlement_grants(e.status, e.trial_ends_at, e.current_period_end, e.grace_ends_at, now())
                   from public.user_entitlements e where e.user_id = p_user), false)
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_tiers_enabled()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select (value ->> 'enabled')::boolean from public.platform_settings where key = 'tiers'), true)
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_refresh_tier(p_user uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; v_new text; v_rank smallint; g record;
begin
  select tier_key, tier_locked, lifetime_points, gifted_rank into a from public.loyalty_accounts where user_id = p_user;
  if not found then return null; end if;
  if a.tier_locked then return a.tier_key; end if;
  v_new := case when public.loyalty_tiers_enabled() then public.loyalty_tier_key(a.lifetime_points, public.loyalty_pro_active(p_user),
                  exists (select 1 from public.founders f where f.user_id = p_user and f.retired_at is null)) end;
  select least(t.sort_order, 3) into v_rank from public.loyalty_tiers t where t.key = v_new;
  if v_new is not distinct from a.tier_key and (v_rank is null or v_rank <= a.gifted_rank) then return v_new; end if;

  select tier_key, tier_locked, lifetime_points, gifted_rank into a from public.loyalty_accounts where user_id = p_user for update;
  if not found then return null; end if;
  if a.tier_locked then return a.tier_key; end if;
  v_new := case when public.loyalty_tiers_enabled() then public.loyalty_tier_key(a.lifetime_points, public.loyalty_pro_active(p_user),
                  exists (select 1 from public.founders f where f.user_id = p_user and f.retired_at is null)) end;
  if v_new is distinct from a.tier_key then
    update public.loyalty_accounts set tier_key = v_new, updated_at = now() where user_id = p_user;
  end if;
  select least(t.sort_order, 3) into v_rank from public.loyalty_tiers t where t.key = v_new;
  if v_rank is not null and v_rank > a.gifted_rank then
    for g in select key, sparks_gift from public.loyalty_tiers where sort_order > a.gifted_rank and sort_order <= v_rank and sparks_gift > 0 and status = 'active' loop
      perform public.spark_grant_reward(p_user, g.sparks_gift, 'tier:' || g.key, 'Reached ' || g.key);
    end loop;
    update public.loyalty_accounts set gifted_rank = v_rank where user_id = p_user;
  end if;
  return v_new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_tier_on_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op in ('INSERT', 'UPDATE') and new.user_id is not null then perform public.loyalty_refresh_tier(new.user_id); end if;
  if tg_op in ('UPDATE', 'DELETE') and old.user_id is not null and (tg_op = 'DELETE' or old.user_id is distinct from new.user_id) then perform public.loyalty_refresh_tier(old.user_id); end if;
  return null;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_gap_uncovered(p_user uuid, p_from date, p_to date)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when p_to < p_from then 0
              when (p_to - p_from) / 7 > 60 then ((p_to - p_from) / 7 + 1)
              else (select count(*)::integer from generate_series(p_from, p_to, interval '7 days') g(w)
                    where not exists (select 1 from public.loyalty_events e where e.user_id = p_user and e.kind = 'week_frozen' and e.period_key = g.w::date::text)
                      and not exists (select 1 from public.loyalty_seasonal_freezes s where s.starts_on <= g.w::date + 6 and s.ends_on >= g.w::date))
         end
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_repairable_week(p_user uuid)
 RETURNS date
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_tz text; v_wsd smallint; v_today date; v_this date; v_w date; a record;
begin
  select timezone, week_start_day into v_tz, v_wsd from public.user_settings where user_id = p_user;
  v_today := public.loyalty_local_day(now(), v_tz);
  v_this := public.loyalty_week_start(v_today, v_wsd);
  v_w := v_this - 7;
  if v_today <= v_this + 2 or v_today > v_this + 4 then return null; end if;
  select last_kept_week, freezes_banked into a from public.loyalty_accounts where user_id = p_user;
  if a.last_kept_week is null or a.last_kept_week::date >= v_w then return null; end if;
  if public.loyalty_gap_uncovered(p_user, v_w, v_w) = 0 then return null; end if;
  if public.loyalty_gap_uncovered(p_user, a.last_kept_week::date + 7, v_w - 7) > a.freezes_banked then return null; end if;
  return v_w;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_shop_buy(p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid := auth.uid(); it public.loyalty_shop_items%rowtype; a public.loyalty_accounts%rowtype; v_week date;
begin
  if u is null then raise exception 'not_authenticated'; end if;
  select * into it from public.loyalty_shop_items where key = p_item and active;
  if not found then return jsonb_build_object('status', 'unknown_item'); end if;
  insert into public.loyalty_accounts (user_id) values (u) on conflict (user_id) do nothing;
  select * into a from public.loyalty_accounts where user_id = u for update;
  if a.points_balance < it.cost then return jsonb_build_object('status', 'insufficient_points', 'balance', a.points_balance); end if;
  case it.kind
    when 'freeze' then
      if a.freezes_banked >= 2 then return jsonb_build_object('status', 'freezes_full'); end if;
      update public.loyalty_accounts set freezes_banked = freezes_banked + 1 where user_id = u;
    when 'repair' then
      v_week := public.loyalty_repairable_week(u);
      if v_week is null then return jsonb_build_object('status', 'nothing_to_repair'); end if;
      insert into public.loyalty_events (user_id, kind, period_key, meta) values (u, 'week_frozen', v_week::text, '{"source": "repair"}'::jsonb) on conflict do nothing;
    else
      insert into public.loyalty_owned_items (user_id, kind, item_key, source) values (u, it.kind, it.item_key, 'shop') on conflict do nothing;
      if not found then return jsonb_build_object('status', 'already_owned'); end if;
  end case;
  update public.loyalty_accounts set points_balance = points_balance - it.cost, updated_at = now() where user_id = u;
  insert into public.loyalty_ledger (user_id, delta, reason, ref) values (u, -it.cost, 'shop:' || it.key, null);
  return jsonb_build_object('status', 'ok', 'balance', a.points_balance - it.cost, 'week', v_week);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_apply_cosmetic(p_kind text, p_key text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not_authenticated'; end if;
  if p_kind not in ('card_finish', 'buddgy_look') or p_key is null then return 'invalid'; end if;
  if not ((p_kind = 'card_finish' and p_key = 'standard') or (p_kind = 'buddgy_look' and p_key = 'classic')
          or exists (select 1 from public.loyalty_owned_items o where o.user_id = u and o.kind = p_kind and o.item_key = p_key)) then
    return 'not_owned';
  end if;
  insert into public.loyalty_accounts (user_id) values (u) on conflict (user_id) do nothing;
  if p_kind = 'card_finish' then update public.loyalty_accounts set card_finish = p_key, updated_at = now() where user_id = u;
  else update public.loyalty_accounts set buddgy_look = p_key, updated_at = now() where user_id = u; end if;
  return 'ok';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_refresh_pro_tiers()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_min integer; n integer;
begin
  if not public.loyalty_tiers_enabled() then return 0; end if;
  select min(min_points) into v_min from public.loyalty_tiers where requires_pro and status = 'active';
  if v_min is null then return 0; end if;
  update public.loyalty_accounts a set tier_key = x.k, updated_at = now()
  from (select a2.user_id, public.loyalty_tier_key(a2.lifetime_points, public.loyalty_pro_active(a2.user_id),
                 exists (select 1 from public.founders f where f.user_id = a2.user_id and f.retired_at is null)) k
        from public.loyalty_accounts a2 where a2.lifetime_points >= v_min and not a2.tier_locked) x
  where a.user_id = x.user_id and a.tier_key is distinct from x.k;
  get diagnostics n = row_count;
  return n;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.referrals_enabled()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select (value ->> 'enabled')::boolean from public.platform_settings where key = 'referrals'), false)
$function$
;
CREATE OR REPLACE FUNCTION public.referral_ensure_code(p_user uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_code text; v_prefix text; v_alpha text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; v_suffix text; i integer; j integer;
begin
  select code into v_code from public.referral_codes where user_id = p_user;
  if v_code is not null then return v_code; end if;
  select left(regexp_replace(upper(coalesce(nullif(split_part(btrim(coalesce(nullif(p.display_name, ''), p.name)), ' ', 1), ''), '')), '[^A-Z]', '', 'g'), 6)
    into v_prefix from public.profiles p where p.id = p_user;
  if coalesce(length(v_prefix), 0) < 2 then v_prefix := 'BUDDY'; end if;
  for i in 1..12 loop
    v_suffix := '';
    for j in 1..(case when i <= 8 then 3 else 5 end) loop
      v_suffix := v_suffix || substr(v_alpha, 1 + floor(random() * length(v_alpha))::integer, 1);
    end loop;
    insert into public.referral_codes (user_id, code) values (p_user, v_prefix || '-' || v_suffix) on conflict do nothing;
    select code into v_code from public.referral_codes where user_id = p_user;
    if v_code is not null then return v_code; end if;
  end loop;
  raise exception 'code_exhausted';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.promo_apply_banked(p_user uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_days integer; e record; v_grants boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('billing:' || p_user::text, 0));
  select coalesce(sum(days), 0) into v_days from public.pro_promo_grants where user_id = p_user and started_at is null and revoked_at is null;
  if v_days = 0 then return 0; end if;
  select plan_key, status, source, trial_ends_at, current_period_end, grace_ends_at into e from public.user_entitlements where user_id = p_user;
  v_grants := found and e.plan_key <> 'free' and public.entitlement_grants(e.status, e.trial_ends_at, e.current_period_end, e.grace_ends_at, now());
  if v_grants and not (e.plan_key = 'plus' and e.source = 'promo' and e.status = 'active') then return 0; end if;
  if v_grants then
    update public.user_entitlements set current_period_end = current_period_end + make_interval(days => v_days), updated_at = now()
      where user_id = p_user;
  else
    insert into public.user_entitlements (user_id, plan_key, status, source, trial_ends_at, current_period_end, canceled_at, note)
    values (p_user, 'plus', 'active', 'promo', null, now() + make_interval(days => v_days), null, 'Banked Pro weeks')
    on conflict (user_id) do update set plan_key = 'plus', status = 'active', source = 'promo', trial_ends_at = null,
      current_period_end = now() + make_interval(days => v_days), canceled_at = null, grace_ends_at = null, will_renew = null, note = 'Banked Pro weeks', updated_at = now();
  end if;
  update public.pro_promo_grants set started_at = now() where user_id = p_user and started_at is null and revoked_at is null;
  return v_days;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.referral_reward(p_id bigint, p_force boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.referrals%rowtype; v_month integer; v_year integer; v_act integer; e record; v_store boolean;
begin
  select * into r from public.referrals where id = p_id for update;
  if not found then return 'not_found'; end if;
  if r.inviter_id is null or r.invitee_id is null then return r.status; end if;
  if not (r.status = 'activated' or (p_force and r.status in ('capped', 'rejected', 'pending', 'expired'))) then return r.status; end if;
  perform pg_advisory_xact_lock(hashtextextended('referral:' || r.inviter_id::text, 0));

  if not p_force then
    if not exists (select 1 from public.user_devices d where d.user_id = r.invitee_id and d.platform in ('ios', 'android') and d.revoked_at is null) then
      if now() >= r.invitee_created_at + interval '30 days' then
        update public.referrals set status = 'expired', reason = 'no_native_device', ended_at = now() where id = p_id;
        return 'expired';
      end if;
      if r.reason is distinct from 'awaiting_native' then update public.referrals set reason = 'awaiting_native' where id = p_id; end if;
      return 'held';
    end if;
    if exists (select 1 from public.user_devices a join public.user_devices b on b.device_id = a.device_id where a.user_id = r.inviter_id and b.user_id = r.invitee_id) then
      update public.referrals set status = 'rejected', reason = 'self_device', ended_at = now() where id = p_id;
      return 'rejected';
    end if;
    if exists (select 1 from public.user_devices d join public.referrals o on o.device_id = d.device_id
               where d.user_id = r.invitee_id and o.id <> r.id and o.status in ('activated', 'rewarded', 'capped'))
       or exists (select 1 from public.user_devices d join public.user_devices d2 on d2.device_id = d.device_id and d2.user_id <> d.user_id
                  join public.referrals o on o.invitee_id = d2.user_id
                  where d.user_id = r.invitee_id and o.id <> r.id and o.status in ('activated', 'rewarded', 'capped')) then
      update public.referrals set status = 'rejected', reason = 'device_used', ended_at = now() where id = p_id;
      return 'rejected';
    end if;
    if cardinality(r.review_signals) > 0 then
      if r.reason is distinct from 'review' then update public.referrals set reason = 'review' where id = p_id; end if;
      return 'held';
    end if;
  end if;

  if r.status = 'activated' or (p_force and r.status in ('pending', 'expired')) then
    update public.referral_codes set activated_count = activated_count + 1 where user_id = r.inviter_id returning activated_count into v_act;
    if r.activated_at is null then update public.referrals set activated_at = now() where id = p_id; end if;
    if v_act = 3 then perform public.loyalty_award(r.inviter_id, 50, 'referral_milestone', '3'); end if;
    if v_act = 5 then perform public.loyalty_award(r.inviter_id, 100, 'referral_milestone', '5'); end if;
    if v_act = 10 then insert into public.loyalty_owned_items (user_id, kind, item_key, source) values (r.inviter_id, 'card_finish', 'connector', 'milestone') on conflict do nothing; end if;
  end if;

  if not p_force then
    select count(*) filter (where rewarded_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'), count(*)
      into v_month, v_year
      from public.referrals where inviter_id = r.inviter_id and status = 'rewarded' and rewarded_at >= date_trunc('year', now() at time zone 'UTC') at time zone 'UTC';
    if v_month >= 4 or v_year >= 12 then
      update public.referrals set status = 'capped', reason = case when v_year >= 12 then 'year_cap' else 'month_cap' end where id = p_id;
      return 'capped';
    end if;
  end if;

  select plan_key, status, source, trial_ends_at, current_period_end, grace_ends_at into e from public.user_entitlements where user_id = r.inviter_id;
  v_store := found and e.plan_key = 'plus' and e.source in ('apple', 'google') and e.status <> 'trialing'
             and public.entitlement_grants(e.status, e.trial_ends_at, e.current_period_end, e.grace_ends_at, now());
  if v_store then
    perform public.spark_grant_reward(r.inviter_id, 500, 'referral:' || p_id, 'Invite reward', false);
  else
    insert into public.pro_promo_grants (user_id, days, source, referral_id) values (r.inviter_id, 7, 'referral', p_id);
    perform public.promo_apply_banked(r.inviter_id);
  end if;
  update public.referrals set status = 'rewarded', reason = null, rewarded_at = now(), reward_kind = case when v_store then 'sparks' else 'pro_week' end where id = p_id;
  update public.referral_codes set rewards_count = rewards_count + 1 where user_id = r.inviter_id;
  return 'rewarded';
end $function$
;
CREATE OR REPLACE FUNCTION public.referral_clawback(p_id bigint, p_status text DEFAULT 'clawed_back'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.referrals%rowtype; g record;
begin
  select * into r from public.referrals where id = p_id for update;
  if not found then return 'not_found'; end if;
  if r.status = 'rewarded' and r.inviter_id is not null then
    for g in select id, days, started_at from public.pro_promo_grants where referral_id = p_id and revoked_at is null loop
      update public.pro_promo_grants set revoked_at = now() where id = g.id;
      if g.started_at is not null then
        update public.user_entitlements set current_period_end = greatest(now(), current_period_end - make_interval(days => g.days)), updated_at = now()
          where user_id = r.inviter_id and plan_key = 'plus' and source = 'promo' and current_period_end is not null;
      end if;
    end loop;
    update public.spark_allowances set granted = used, period_end = greatest(period_start, now())
      where user_id = r.inviter_id and kind = 'reward' and ref = 'referral:' || p_id;
    update public.referral_codes set rewards_count = greatest(0, rewards_count - 1) where user_id = r.inviter_id;
  end if;
  update public.referrals set status = p_status, ended_at = now() where id = p_id;
  return p_status;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.referrals_on_invitee_deleted()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if old.invitee_id is not null and new.invitee_id is null then
    if old.status = 'rewarded' and now() < old.invitee_created_at + interval '30 days' then
      perform public.referral_clawback(new.id, 'clawed_back');
    elsif old.status in ('pending', 'activated') then
      update public.referrals set status = 'revoked', reason = 'account_deleted', ended_at = now() where id = new.id;
    end if;
  end if;
  return null;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.referral_evaluate(p_invitee uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 500)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ids bigint[]; v_held bigint[]; v_id bigint;
begin
  if not public.referrals_enabled() then return 0; end if;
  if p_invitee is null and not pg_try_advisory_xact_lock(hashtextextended('referral_evaluate:bulk', 0)) then return 0; end if;
  with c as (
    select r.id, r.invitee_id, r.invitee_created_at, r.active_days, r.tx_count, coalesce(nullif(us.timezone, ''), 'UTC') tz
    from public.referrals r left join public.user_settings us on us.user_id = r.invitee_id
    where r.status = 'pending' and r.invitee_id is not null and (p_invitee is null or r.invitee_id = p_invitee)
    order by r.id limit p_limit
    for update of r skip locked
  ), recs as (
    select c.id, e.created_at from c join public.expenses e on e.user_id = c.invitee_id and e.deleted_at is null
      and e.created_at < c.invitee_created_at + interval '14 days'
    union all
    select c.id, i.created_at from c join public.income_events i on i.user_id = c.invitee_id and i.deleted_at is null
      and i.created_at < c.invitee_created_at + interval '14 days'
  ), s as (
    select c.id, c.active_days, c.tx_count, count(recs.created_at)::integer tx,
           count(distinct public.loyalty_local_day(recs.created_at, c.tz))::integer days,
           now() >= c.invitee_created_at + interval '14 days' as closed
    from c left join recs on recs.id = c.id group by c.id, c.active_days, c.tx_count, c.tz, c.invitee_created_at
  ), n as (
    select s.*, case when s.days >= 3 and s.tx >= 5 then 'activated' when s.closed then 'expired' else 'pending' end as next_status from s
  ), u as (
    update public.referrals r set
      active_days = least(n.days, 32767), tx_count = least(n.tx, 32767), status = n.next_status,
      activated_at = case when n.next_status = 'activated' then now() else r.activated_at end,
      ended_at = case when n.next_status = 'expired' then now() else r.ended_at end
    from n where r.id = n.id and r.status = 'pending' and (n.next_status <> 'pending' or n.days <> n.active_days or n.tx <> n.tx_count)
    returning r.id, r.status
  )
  select coalesce(array_agg(id), '{}') into v_ids from u where status = 'activated';

  select coalesce(array_agg(h.id), '{}') into v_held from (
    select r.id from public.referrals r
    where r.status = 'activated' and r.reason = 'awaiting_native' and (p_invitee is null or r.invitee_id = p_invitee)
    order by r.id limit p_limit
    for update skip locked) h;

  foreach v_id in array v_ids || v_held loop
    perform public.referral_reward(v_id, false);
  end loop;

  if p_invitee is null then
    update public.referrals set invitee_net = null where invitee_net is not null and created_at < now() - interval '90 days';
  end if;
  return coalesce(array_length(v_ids, 1), 0);
end $function$
;
CREATE OR REPLACE FUNCTION public.referral_my_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid := auth.uid(); v_code text; rc public.referral_codes%rowtype; v_month integer; v_year integer; v_net text;
begin
  if u is null then raise exception 'not_authenticated'; end if;
  v_code := public.referral_ensure_code(u);
  v_net := private.net_key(private.request_ip());
  if v_net is not null then update public.referral_codes set owner_net = v_net where user_id = u and owner_net is distinct from v_net; end if;
  select * into rc from public.referral_codes where user_id = u;
  select count(*) filter (where rewarded_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'), count(*) into v_month, v_year
    from public.referrals where inviter_id = u and status = 'rewarded' and rewarded_at >= date_trunc('year', now() at time zone 'UTC') at time zone 'UTC';
  return jsonb_build_object(
    'enabled', public.referrals_enabled(),
    'code', v_code,
    'link', 'https://buddget.app/i/' || v_code,
    'counts', jsonb_build_object('invited', rc.invited_count, 'activated', rc.activated_count, 'rewarded', rc.rewards_count),
    'caps', jsonb_build_object('month', 4, 'year', 12, 'monthUsed', v_month, 'yearUsed', v_year),
    'rewards', jsonb_build_object(
      'proDaysEarned', coalesce((select sum(days) from public.pro_promo_grants where user_id = u and source = 'referral' and revoked_at is null), 0),
      'proDaysBanked', coalesce((select sum(days) from public.pro_promo_grants where user_id = u and started_at is null and revoked_at is null), 0),
      'sparksEarned', coalesce((select sum(granted) from public.spark_allowances where user_id = u and kind = 'reward' and ref like 'referral:%'), 0)),
    'milestones', jsonb_build_array(
      jsonb_build_object('friends', 3, 'kind', 'points', 'amount', 50, 'reached', rc.activated_count >= 3),
      jsonb_build_object('friends', 5, 'kind', 'points', 'amount', 100, 'reached', rc.activated_count >= 5),
      jsonb_build_object('friends', 10, 'kind', 'card_finish', 'item', 'connector', 'reached', rc.activated_count >= 10)),
    'friends', coalesce((select jsonb_agg(f order by f.joined_at desc) from (
      select r.id, nullif(split_part(btrim(coalesce(nullif(p.display_name, ''), p.name, '')), ' ', 1), '') as name, r.created_at as joined_at, r.status,
             r.active_days, 3 as active_days_needed, r.tx_count as transactions, 5 as transactions_needed,
             r.invitee_created_at + interval '14 days' as window_ends_at, r.reward_kind,
             case when r.status = 'activated' and r.reason in ('awaiting_native', 'review') then r.reason end as held
      from public.referrals r left join public.profiles p on p.id = r.invitee_id
      where r.inviter_id = u order by r.created_at desc limit 50) f), '[]'::jsonb)
  );
end $function$
;
CREATE OR REPLACE FUNCTION public.rewards_touch(p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if exists (select 1 from public.referrals where invitee_id = p_user
             and (status = 'pending' or (status = 'activated' and reason = 'awaiting_native'))) then
    perform public.referral_evaluate(p_user, 1);
  end if;
  if exists (select 1 from public.pro_promo_grants where user_id = p_user and started_at is null and revoked_at is null) then
    perform public.promo_apply_banked(p_user);
  end if;
  perform public.loyalty_refresh_tier(p_user);
end $function$
;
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
$function$
;
CREATE OR REPLACE FUNCTION public.rewards_daily(p_budget_ms integer DEFAULT 20000)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_start timestamptz := clock_timestamp(); v_act integer := 0; v_started integer := 0; v_tiers integer := 0; u uuid;
begin
  v_act := public.referral_evaluate(null, 500);
  for u in select distinct g.user_id from public.pro_promo_grants g where g.started_at is null and g.revoked_at is null
             and not public.loyalty_pro_active(g.user_id) limit 500 loop
    exit when clock_timestamp() - v_start > make_interval(secs => p_budget_ms / 1000.0);
    if public.promo_apply_banked(u) > 0 then v_started := v_started + 1; end if;
  end loop;
  if clock_timestamp() - v_start <= make_interval(secs => p_budget_ms / 1000.0) then v_tiers := public.loyalty_refresh_pro_tiers(); end if;
  return jsonb_build_object('activated', v_act, 'promosStarted', v_started, 'tiersChanged', v_tiers);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.rewards_admin_audit(p_actor uuid, p_action text, p_user uuid, p_summary text, p_meta jsonb DEFAULT '{}'::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record;
begin
  select id, email into s from public.admin_staff where user_id = p_actor and status = 'active';
  if not found then raise exception 'not_staff'; end if;
  insert into public.admin_audit_log (actor_id, actor_email, action, target_type, target_id, summary, metadata)
  values (p_actor, s.email, p_action, 'user', p_user::text, left(p_summary, 500), coalesce(p_meta, '{}'::jsonb));
  return s.id;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_pro_grant(p_actor uuid, p_user uuid, p_ends_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_staff uuid;
begin
  v_staff := public.rewards_admin_audit(p_actor, 'billing.grant_pro', p_user, coalesce(p_note, 'Pro granted'), jsonb_build_object('endsAt', p_ends_at));
  insert into public.user_entitlements (user_id, plan_key, status, source, trial_ends_at, current_period_end, note, granted_by)
  values (p_user, 'plus', 'active', 'promo', null, p_ends_at, coalesce(p_note, 'Granted by staff'), v_staff)
  on conflict (user_id) do update set plan_key = 'plus', status = 'active', source = 'promo', trial_ends_at = null, current_period_end = p_ends_at,
    canceled_at = null, grace_ends_at = null, note = coalesce(p_note, 'Granted by staff'), granted_by = v_staff, updated_at = now();
  return jsonb_build_object('status', 'ok');
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_pro_remove(p_actor uuid, p_user uuid, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_staff uuid;
begin
  v_staff := public.rewards_admin_audit(p_actor, 'billing.remove_pro', p_user, coalesce(p_note, 'Pro removed'));
  update public.user_entitlements set plan_key = 'free', status = 'active', source = 'default', trial_ends_at = null, current_period_end = null,
    canceled_at = null, grace_ends_at = null, note = coalesce(p_note, 'Removed by staff'), granted_by = v_staff, updated_at = now()
  where user_id = p_user;
  return jsonb_build_object('status', case when found then 'ok' else 'no_plan' end);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_trial_start(p_actor uuid, p_user uuid, p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_staff uuid; v_end timestamptz := now() + make_interval(days => greatest(1, least(coalesce(p_days, 30), 90)));
begin
  v_staff := public.rewards_admin_audit(p_actor, 'billing.start_trial', p_user, 'Trial started', jsonb_build_object('days', p_days));
  insert into public.user_entitlements (user_id, plan_key, status, source, trial_ends_at, note, granted_by)
  values (p_user, 'plus_trial', 'trialing', 'default', v_end, 'Trial by staff', v_staff)
  on conflict (user_id) do update set plan_key = 'plus_trial', status = 'trialing', source = 'default', trial_ends_at = v_end, current_period_end = null,
    canceled_at = null, grace_ends_at = null, note = 'Trial by staff', granted_by = v_staff, updated_at = now();
  return jsonb_build_object('status', 'ok', 'trialEndsAt', v_end);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_trial_end(p_actor uuid, p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_staff uuid;
begin
  v_staff := public.rewards_admin_audit(p_actor, 'billing.end_trial', p_user, 'Trial ended');
  update public.user_entitlements set plan_key = 'free', status = 'active', source = 'default', trial_ends_at = now(), note = 'Trial ended by staff',
    granted_by = v_staff, updated_at = now()
  where user_id = p_user and status = 'trialing';
  if found then perform public.promo_apply_banked(p_user); end if;
  return jsonb_build_object('status', case when found then 'ok' else 'not_trialing' end);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_bank_pro_days(p_actor uuid, p_user uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_staff uuid;
begin
  if p_days is null or p_days <= 0 or p_days > 366 then return jsonb_build_object('status', 'invalid'); end if;
  v_staff := public.rewards_admin_audit(p_actor, 'billing.bank_pro_days', p_user, p_days || ' Pro days banked', jsonb_build_object('days', p_days));
  insert into public.pro_promo_grants (user_id, days, source, granted_by) values (p_user, p_days, 'admin', v_staff);
  return jsonb_build_object('status', 'ok', 'startedDays', public.promo_apply_banked(p_user));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_sparks_adjust(p_actor uuid, p_user uuid, p_amount integer, p_bucket text, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_need integer; r record; v_take integer;
begin
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000 or p_bucket not in ('reward', 'purchased') or coalesce(btrim(p_reason), '') = '' then
    return jsonb_build_object('status', 'invalid');
  end if;
  perform public.rewards_admin_audit(p_actor, 'sparks.adjust', p_user, p_reason, jsonb_build_object('amount', p_amount, 'bucket', p_bucket));
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  if p_amount > 0 then
    if p_bucket = 'reward' then
      perform public.spark_grant_reward(p_user, p_amount, 'admin:' || gen_random_uuid(), p_reason, false);
    else
      insert into public.spark_purchases (user_id, store, store_txn, product_id, sparks, remaining, purchased_at)
      values (p_user, 'admin', 'admin:' || gen_random_uuid(), 'admin_grant', p_amount, p_amount, now());
    end if;
  else
    v_need := -p_amount;
    for r in select id, granted - used as left_over from public.spark_allowances
             where user_id = p_user and kind = 'reward' and period_start <= now() and period_end > now() and granted > used order by period_end for update loop
      exit when v_need <= 0;
      v_take := least(v_need, r.left_over);
      update public.spark_allowances set granted = granted - v_take where id = r.id;
      v_need := v_need - v_take;
    end loop;
    for r in select id, remaining from public.spark_purchases where user_id = p_user and refunded_at is null and remaining > 0 order by purchased_at for update loop
      exit when v_need <= 0;
      v_take := least(v_need, r.remaining);
      update public.spark_purchases set remaining = remaining - v_take where id = r.id;
      v_need := v_need - v_take;
    end loop;
  end if;
  return jsonb_build_object('status', 'ok', 'available', public.spark_available(p_user, now()));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_sparks_ledger(p_user uuid, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'available', public.spark_available(p_user, now()),
    'allowances', coalesce((select jsonb_agg(x order by x.period_end desc) from (select id, kind, granted, used, period_start, period_end, ref, reason
        from public.spark_allowances where user_id = p_user order by period_end desc limit least(p_limit, 200)) x), '[]'::jsonb),
    'purchases', coalesce((select jsonb_agg(x order by x.purchased_at desc) from (select id, store, product_id, sparks, bonus_sparks, remaining, price_micros, currency, purchased_at, refunded_at
        from public.spark_purchases where user_id = p_user order by purchased_at desc limit least(p_limit, 200)) x), '[]'::jsonb),
    'spend', coalesce((select jsonb_agg(x order by x.created_at desc) from (select feature, sparks, allowance_id, purchase_id, created_at
        from public.spark_spend where user_id = p_user order by created_at desc limit least(p_limit, 200)) x), '[]'::jsonb))
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_set_tier(p_actor uuid, p_user uuid, p_tier text, p_locked boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_tier is not null and not exists (select 1 from public.loyalty_tiers where key = p_tier) then return jsonb_build_object('status', 'unknown_tier'); end if;
  perform public.rewards_admin_audit(p_actor, 'loyalty.set_tier', p_user, 'Tier ' || coalesce(p_tier, 'none') || case when p_locked then ' (locked)' else ' (unlocked)' end,
    jsonb_build_object('tier', p_tier, 'locked', p_locked));
  insert into public.loyalty_accounts (user_id) values (p_user) on conflict (user_id) do nothing;
  if p_locked then
    update public.loyalty_accounts set tier_key = p_tier, tier_locked = true, updated_at = now() where user_id = p_user;
  else
    update public.loyalty_accounts set tier_locked = false, updated_at = now() where user_id = p_user;
    perform public.loyalty_refresh_tier(p_user);
  end if;
  return jsonb_build_object('status', 'ok', 'tier', (select tier_key from public.loyalty_accounts where user_id = p_user));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_add_freezes(p_actor uuid, p_user uuid, p_count integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v integer;
begin
  perform public.rewards_admin_audit(p_actor, 'loyalty.add_freezes', p_user, p_count || ' freezes', jsonb_build_object('count', p_count));
  insert into public.loyalty_accounts (user_id) values (p_user) on conflict (user_id) do nothing;
  update public.loyalty_accounts set freezes_banked = least(2, greatest(0, freezes_banked + coalesce(p_count, 0))), updated_at = now() where user_id = p_user
    returning freezes_banked into v;
  return jsonb_build_object('status', 'ok', 'freezes', v);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_set_streak(p_actor uuid, p_user uuid, p_weeks integer, p_step smallint DEFAULT NULL::smallint, p_last_kept_week date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_tz text; v_wsd smallint; v_last date;
begin
  if p_weeks is null or p_weeks < 0 or p_weeks > 520 or (p_step is not null and p_step not between 0 and 2) then return jsonb_build_object('status', 'invalid'); end if;
  perform public.rewards_admin_audit(p_actor, 'loyalty.set_streak', p_user, 'Streak ' || p_weeks, jsonb_build_object('weeks', p_weeks, 'step', p_step));
  select timezone, week_start_day into v_tz, v_wsd from public.user_settings where user_id = p_user;
  v_last := coalesce(p_last_kept_week, public.loyalty_week_start(public.loyalty_local_day(now(), v_tz), v_wsd) - 7);
  insert into public.loyalty_accounts (user_id) values (p_user) on conflict (user_id) do nothing;
  update public.loyalty_accounts set streak_weeks = p_weeks, streak_best = greatest(streak_best, p_weeks),
    multiplier_step = coalesce(p_step, case when p_weeks >= 8 then 2 when p_weeks >= 4 then 1 else 0 end),
    last_kept_week = case when p_weeks = 0 then null else v_last::text end, updated_at = now()
  where user_id = p_user;
  return jsonb_build_object('status', 'ok');
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_founder_set(p_actor uuid, p_user uuid, p_number smallint DEFAULT NULL::smallint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_number smallint; v_cap smallint;
begin
  perform pg_advisory_xact_lock(hashtextextended('founders', 0));
  select coalesce(founder_cap, 100) into v_cap from public.loyalty_program;
  v_number := coalesce(p_number, (select coalesce(max(number), 0) + 1 from public.founders));
  if v_number < 1 or v_number > coalesce(v_cap, 100) then return jsonb_build_object('status', 'cap_reached'); end if;
  if exists (select 1 from public.founders where number = v_number and user_id is distinct from p_user) then return jsonb_build_object('status', 'number_taken'); end if;
  perform public.rewards_admin_audit(p_actor, 'loyalty.founder_set', p_user, 'Founder #' || v_number, jsonb_build_object('number', v_number));
  if exists (select 1 from public.founders where user_id = p_user) then
    update public.founders set number = v_number, retired_at = null, retired_reason = null where user_id = p_user;
  else
    insert into public.founders (number, user_id, cohort, qualified_at)
    values (v_number, p_user, case when exists (select 1 from public.beta_testers b where b.user_id = p_user) then 'beta' else 'public' end, now());
    insert into public.loyalty_events (user_id, kind, period_key) values (p_user, 'founder_granted', v_number::text) on conflict do nothing;
  end if;
  return jsonb_build_object('status', 'ok', 'number', v_number);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_founder_remove(p_actor uuid, p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.rewards_admin_audit(p_actor, 'loyalty.founder_remove', p_user, 'Founder removed');
  update public.founders set retired_at = now(), retired_reason = 'removed' where user_id = p_user and retired_at is null;
  return jsonb_build_object('status', case when found then 'ok' else 'not_founder' end);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_loyalty_reset(p_actor uuid, p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.rewards_admin_audit(p_actor, 'loyalty.reset', p_user, 'Loyalty reset');
  delete from public.loyalty_events where user_id = p_user and kind <> 'founder_granted';
  delete from public.loyalty_ledger where user_id = p_user;
  delete from public.loyalty_owned_items where user_id = p_user;
  update public.loyalty_accounts set points_balance = 0, lifetime_points = 0, tier_key = null, tier_locked = false, streak_weeks = 0, streak_best = 0,
    freezes_banked = 0, kept_weeks_total = 0, last_kept_week = null, multiplier_step = 0, gifted_rank = 0, card_finish = 'standard', buddgy_look = 'classic', updated_at = now()
  where user_id = p_user;
  perform public.loyalty_refresh_tier(p_user);
  return jsonb_build_object('status', 'ok');
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_referrals_for(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'code', (select to_jsonb(c) from public.referral_codes c where c.user_id = p_user),
    'invites', coalesce((select jsonb_agg(x order by x.created_at desc) from (select id, invitee_id, status, reason, active_days, tx_count, reward_kind,
        created_at, activated_at, rewarded_at, ended_at, device_id from public.referrals where inviter_id = p_user order by created_at desc limit 50) x), '[]'::jsonb),
    'invitedBy', (select to_jsonb(r) from public.referrals r where r.invitee_id = p_user),
    'promoGrants', coalesce((select jsonb_agg(g order by g.created_at desc) from (select id, days, source, referral_id, created_at, started_at, revoked_at
        from public.pro_promo_grants where user_id = p_user order by created_at desc limit 50) g), '[]'::jsonb))
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_referral_approve(p_actor uuid, p_referral bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_inviter uuid;
begin
  select inviter_id into v_inviter from public.referrals where id = p_referral;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  perform public.rewards_admin_audit(p_actor, 'referrals.approve', v_inviter, 'Referral ' || p_referral || ' approved', jsonb_build_object('referral', p_referral));
  return jsonb_build_object('status', public.referral_reward(p_referral, true));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_referral_revoke(p_actor uuid, p_referral bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_inviter uuid;
begin
  select inviter_id into v_inviter from public.referrals where id = p_referral;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  perform public.rewards_admin_audit(p_actor, 'referrals.revoke', v_inviter, 'Referral ' || p_referral || ' revoked', jsonb_build_object('referral', p_referral));
  return jsonb_build_object('status', public.referral_clawback(p_referral, 'revoked'));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_referral_mark_activated(p_actor uuid, p_referral bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_inviter uuid;
begin
  select inviter_id into v_inviter from public.referrals where id = p_referral and status in ('pending', 'expired');
  if not found then return jsonb_build_object('status', 'not_pending'); end if;
  perform public.rewards_admin_audit(p_actor, 'referrals.mark_activated', v_inviter, 'Referral ' || p_referral || ' marked activated', jsonb_build_object('referral', p_referral));
  update public.referrals set status = 'activated', activated_at = now(), ended_at = null where id = p_referral;
  return jsonb_build_object('status', public.referral_reward(p_referral, false));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_platform_switch(p_actor uuid, p_key text, p_enabled boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_staff uuid; s record;
begin
  if p_key not in ('billing', 'tiers', 'referrals', 'spark_gifts') or p_enabled is null then return jsonb_build_object('status', 'invalid'); end if;
  select id, email into s from public.admin_staff where user_id = p_actor and status = 'active';
  if not found then raise exception 'not_staff'; end if;
  insert into public.admin_audit_log (actor_id, actor_email, action, target_type, target_id, summary, metadata)
  values (p_actor, s.email, 'platform.switch', 'platform_setting', p_key, p_key || case when p_enabled then ' on' else ' off' end, jsonb_build_object('enabled', p_enabled));
  insert into public.platform_settings (key, value, updated_by) values (p_key, jsonb_build_object('enabled', p_enabled), s.id)
  on conflict (key) do update set value = coalesce(public.platform_settings.value, '{}'::jsonb) || jsonb_build_object('enabled', p_enabled), updated_by = s.id, updated_at = now();
  if p_key = 'tiers' then
    update public.loyalty_accounts a set tier_key = case when p_enabled then public.loyalty_tier_key(a.lifetime_points, public.loyalty_pro_active(a.user_id),
        exists (select 1 from public.founders f where f.user_id = a.user_id and f.retired_at is null)) end, updated_at = now()
    where not a.tier_locked;
  end if;
  return jsonb_build_object('status', 'ok', 'key', p_key, 'enabled', p_enabled);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_rewards_unbank_pro_days(p_actor uuid, p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_days integer;
begin
  perform public.rewards_admin_audit(p_actor, 'billing.unbank_pro_days', p_user, 'Banked Pro days removed');
  with revoked as (
    update public.pro_promo_grants set revoked_at = now()
    where user_id = p_user and started_at is null and revoked_at is null
    returning days
  )
  select coalesce(sum(days), 0) into v_days from revoked;
  return jsonb_build_object('status', case when v_days > 0 then 'ok' else 'nothing_banked' end, 'removedDays', v_days);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.stay_offer_state(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'status', e.status,
    'source', e.source,
    'product_id', e.product_id,
    'redeemed_at', e.stay_offer_redeemed_at,
    'lapsed_recently', exists (
      select 1 from public.billing_events b
      where b.user_id = p_user and b.type = 'EXPIRATION' and b.event_at > now() - interval '30 days'))
  from public.user_entitlements e
  where e.user_id = p_user
$function$
;
CREATE OR REPLACE FUNCTION public.trial_claim(p_user uuid, p_email_key text, p_legacy_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_days integer; v_end timestamptz; v_cap integer; v_n integer; v_ent public.user_entitlements%rowtype; v_ref bigint;
  v_key text; v_legacy text;
begin
  if p_email_key is null or length(p_email_key) < 3 then return jsonb_build_object('status', 'invalid_email'); end if;
  if not public.billing_enabled() then return jsonb_build_object('status', 'billing_off'); end if;
  v_key := case when p_email_key like '%@%' then encode(extensions.digest(p_email_key, 'sha256'), 'hex') else p_email_key end;
  v_legacy := case when p_legacy_key like '%@%' then encode(extensions.digest(p_legacy_key, 'sha256'), 'hex') end;
  perform pg_advisory_xact_lock(hashtextextended('trial:' || p_user::text, 0));
  if v_legacy is not null and v_legacy <> v_key then
    update public.trial_claims set email_key = v_key
    where email_key = v_legacy and not exists (select 1 from public.trial_claims where email_key = v_key);
  end if;
  select * into v_ent from public.user_entitlements where user_id = p_user;
  if found and v_ent.source <> 'default' and (
       (v_ent.status = 'active' and (v_ent.current_period_end is null or v_ent.current_period_end > now()))
    or (v_ent.status = 'trialing' and (v_ent.trial_ends_at is null or v_ent.trial_ends_at > now()))
    or v_ent.status in ('canceled', 'past_due', 'paused')
  ) then return jsonb_build_object('status', 'already_entitled'); end if;
  -- Owner, 2026-11-19: the trial is offered once per person, ever. A store plan (current or lapsed) or any Pro store event
  -- counts as used; only staff (admin_rewards_trial_start) can give another trial.
  if (v_ent.user_id is not null and (v_ent.source in ('apple', 'google') or v_ent.store_original_txn is not null))
     or exists (select 1 from public.billing_events b where b.user_id = p_user and b.product_id like 'pro%') then
    return jsonb_build_object('status', 'already_claimed');
  end if;
  -- S8a B-17: one trial per account too, so a new email on the same account is not a new person.
  if exists (select 1 from public.trial_claims where user_id = p_user) then
    return jsonb_build_object('status', 'already_claimed');
  end if;
  select coalesce((value ->> 'dailyCap')::integer, 200) into v_cap from public.platform_settings where key = 'trial_limits';
  select count(*) into v_n from public.trial_claims t join auth.users u on u.id = t.user_id
  where t.claimed_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' and lower(u.email) not like '%.test';
  if v_n >= coalesce(v_cap, 200) then return jsonb_build_object('status', 'daily_cap'); end if;
  insert into public.trial_claims (email_key, user_id) values (v_key, p_user) on conflict (email_key) do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then return jsonb_build_object('status', 'already_claimed'); end if;
  select trial_days into v_days from public.plans where key = 'plus_trial';
  select id into v_ref from public.referrals where invitee_id = p_user and not trial_bonus_applied and status in ('pending', 'activated', 'rewarded', 'capped');
  v_end := now() + make_interval(days => coalesce(v_days, 30) + case when v_ref is not null then 7 else 0 end);
  if v_ref is not null then update public.referrals set trial_bonus_applied = true where id = v_ref; end if;
  insert into public.user_entitlements (user_id, plan_key, status, source, trial_ends_at, current_period_end, note)
  values (p_user, 'plus_trial', 'trialing', 'default', v_end, null, 'S6: 30-day trial')
  on conflict (user_id) do update
    set plan_key = 'plus_trial', status = 'trialing', source = 'default', trial_ends_at = v_end, current_period_end = null,
        canceled_at = null, note = 'S6: 30-day trial', updated_at = now();
  return jsonb_build_object('status', 'granted', 'trial_ends_at', v_end, 'invited', v_ref is not null);
end $function$
;
CREATE OR REPLACE FUNCTION public.stay_offer_claim(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.user_entitlements set stay_offer_claimed_at = now() where user_id = p_user and stay_offer_redeemed_at is null;
  update public.user_entitlements set stay_offer_redeemed_at = now()
  where user_id = p_user and stay_offer_redeemed_at is null
    and exists (select 1 from public.billing_events b where b.user_id = p_user and b.event_at > now() - interval '1 hour'
                and b.type in ('INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE'));
  return jsonb_build_object('redeemed', found);
end $function$
;
CREATE OR REPLACE FUNCTION public.session_is_live(p_session uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from auth.sessions where id = p_session)
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_founder_bar(p_users uuid[])
 RETURNS TABLE(user_id uuid, qualified_at timestamp with time zone, action_days integer, weeks integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with d as (select distinct a.user_id, a.day from public.loyalty_action_days a where a.user_id = any(p_users)),
  ranked as (select d.user_id, d.day, row_number() over (partition by d.user_id order by d.day) rn, date_trunc('week', d.day::timestamp) wk from d)
  select r.user_id,
         (min(r.day) filter (where r.rn = 7))::timestamptz,
         count(*)::integer,
         count(distinct r.wk)::integer
  from ranked r
  where not exists (select 1 from public.admin_staff s where s.user_id = r.user_id)
  group by r.user_id
  having count(*) >= 7 and count(distinct r.wk) >= 2
$function$
;
CREATE OR REPLACE FUNCTION public.loyalty_close_periods(p_user uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_paid integer; v_more integer;
begin
  with due as (
    select c.user_id, to_char(c.start, 'YYYY-MM') key from private.loyalty_cycles(p_user) c
    where c.today >= c.start + 7
      and exists (select 1 from public.budget_plan_activations b where b.user_id = c.user_id and b.deleted_at is null and b.effective_from <= c.start + 6)
      and exists (select 1 from public.budget_plan_activations b where b.user_id = c.user_id and b.deleted_at is null
                  and public.loyalty_local_day(greatest(b.created_at, coalesce(b.edited_at, b.created_at)), c.tz) between c.prev and c.start + 27)
  ), ins as (
    insert into public.loyalty_events (user_id, kind, period_key) select due.user_id, 'budget_set', due.key from due
    on conflict do nothing returning id, user_id
  )
  select coalesce(sum(public.loyalty_award(ins.user_id, 10, 'budget_set', ins.id::text)), 0) into v_paid from ins;

  with due as (
    select c.user_id, to_char(c.prev, 'YYYY-MM') key from private.loyalty_cycles(p_user) c
    where exists (select 1 from public.loyalty_events e where e.user_id = c.user_id and e.kind = 'budget_set' and e.period_key = to_char(c.prev, 'YYYY-MM'))
      and (select count(*) from public.loyalty_events e where e.user_id = c.user_id and e.kind in ('week_kept', 'week_frozen')
           and e.period_key >= to_char(c.prev, 'YYYY-MM-DD') and e.period_key < to_char(c.start, 'YYYY-MM-DD')) >= 3
      and not exists (select 1 from public.sms_parse_log l where l.user_id = c.user_id and l.awaiting_confirmation
                      and l.created_at >= c.prev - interval '1 day' and l.created_at < c.start + interval '1 day'
                      and public.loyalty_local_day(l.created_at, c.tz) >= c.prev and public.loyalty_local_day(l.created_at, c.tz) < c.start)
  ), ins as (
    insert into public.loyalty_events (user_id, kind, period_key) select due.user_id, 'month_tracked', due.key from due
    on conflict do nothing returning id, user_id
  )
  select coalesce(sum(public.loyalty_award(ins.user_id, 40, 'month_tracked', ins.id::text)), 0) into v_more from ins;
  return v_paid + v_more;
end $function$
;
CREATE OR REPLACE FUNCTION public.ai_turn_close_charged(p_user uuid, p_turn uuid, p_reservation uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t public.ai_turns%rowtype;
begin
  update public.ai_turns set state = 'charged', closed_at = now()
    where user_id = p_user and turn_id = p_turn and state = 'open'
    returning * into t;
  if found and t.use_sparks and t.spark_cost_micro > 0 then
    perform public.spark_charge(p_user, greatest(1, ceil(t.spark_cost_micro / 1000.0)::integer), p_reservation, 'chat');
  end if;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_quota_reserve_v2(p_user uuid, p_chat uuid, p_feature text, p_est numeric, p_advisor_free boolean DEFAULT false, p_turn uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  L jsonb; w jsonb; r jsonb; t timestamptz := now();
  v_hop boolean := p_feature = 'chat_hop';
  v_credit boolean;
  s_lim numeric; w_lim numeric; s_over boolean := false; w_over boolean := false;
  v_use_sparks boolean := false;
  v_reset timestamptz;
  tr public.ai_turns%rowtype;
  v_turn uuid;
  v_rerun boolean := false;
  o record;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  if p_turn is not null and p_feature in ('chat', 'chat_hop') then
    select * into tr from public.ai_turns where user_id = p_user and turn_id = p_turn for update;
    if v_hop then
      -- A hop belongs to an open turn of this user, or to its free re-run; any other hop is billed per request, as before.
      if tr.turn_id is not null and tr.state = 'open' then v_turn := p_turn; v_use_sparks := tr.use_sparks;
      elsif tr.turn_id is not null and tr.rerun_open then v_turn := p_turn; v_rerun := true;
      end if;
    else
      -- A new message closes this user's other open turns as charged and forgets closed ones after two days.
      for o in select turn_id from public.ai_turns where user_id = p_user and state = 'open' and turn_id <> p_turn limit 20 loop
        perform public.ai_turn_close_charged(p_user, o.turn_id, null);
      end loop;
      update public.ai_turns set rerun_open = false where user_id = p_user and rerun_open and turn_id <> p_turn;
      delete from public.ai_turns where user_id = p_user and state <> 'open' and created_at < t - interval '2 days';
      v_turn := p_turn;
      -- The same message again (Retry). An attempt left open is charged as it stands, then the retry is the free re-run.
      -- The turn row itself is written only once the call is allowed, so a refused retry keeps its free re-run.
      if tr.turn_id is not null and tr.state = 'open' then
        perform public.ai_turn_close_charged(p_user, p_turn, null);
        tr.state := 'charged';
      end if;
      v_rerun := tr.turn_id is not null and tr.state = 'charged' and tr.reruns = 0;
    end if;
  end if;
  L := public.ai_effective_limits(p_user);
  v_credit := p_feature <> 'sms' and not coalesce(p_advisor_free, false) and not v_rerun and not (v_hop and v_turn is not null) and public.billing_enabled();
  if v_credit then
    w := public.ai_credit_windows(p_user, t);
    s_lim := (L ->> 'ai_credits_session')::numeric;
    w_lim := (L ->> 'ai_credits_week')::numeric;
    s_over := s_lim is not null and (w ->> 'session_used')::numeric >= s_lim;
    w_over := w_lim is not null and (w ->> 'week_used')::numeric >= w_lim;
    if s_over or w_over then
      if public.spark_available(p_user, t) >= 1 then
        v_use_sparks := true;
      elsif not v_hop then
        v_reset := case when s_over and w_over then greatest((w ->> 'session_reset')::timestamptz, (w ->> 'week_reset')::timestamptz)
                        when w_over then (w ->> 'week_reset')::timestamptz else (w ->> 'session_reset')::timestamptz end;
        return jsonb_build_object('allowed', false, 'layer', case when w_over then 'week' else 'session' end, 'reset_at', v_reset);
      end if;
    end if;
  end if;
  r := public.ai_quota_reserve_v2_core(p_user, p_chat, p_feature, p_est);
  if not (r ->> 'allowed')::boolean then return r; end if;
  update public.ai_reservations
    set use_sparks = v_use_sparks, sparks = case when v_use_sparks then 1 else 0 end, advisor_free = coalesce(p_advisor_free, false),
        turn_id = v_turn, free_rerun = v_rerun
    where id = (r ->> 'reservation_id')::uuid;
  if v_turn is not null and not v_hop then
    if v_rerun then
      update public.ai_turns set rerun_open = true, rerun_seen = false where user_id = p_user and turn_id = v_turn;
    else
      -- A first attempt, or a paid one after a free attempt or a used re-run: the turn starts over.
      insert into public.ai_turns (user_id, turn_id, chat_id, use_sparks) values (p_user, v_turn, (r ->> 'chat_id')::uuid, v_use_sparks)
      on conflict (user_id, turn_id) do update
        set state = 'open', closed_at = null, spark_cost_micro = 0, visible = false, rerun_open = false, chat_id = excluded.chat_id, use_sparks = excluded.use_sparks;
    end if;
  end if;
  if v_credit and not v_use_sparks then
    insert into public.ai_credit_sessions (user_id, session_start) values (p_user, t)
    on conflict (user_id) do update set session_start = excluded.session_start
      where public.ai_credit_sessions.session_start + interval '5 hours' <= t;
  end if;
  return r;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_quota_settle(p_reservation uuid, p_user uuid, p_units numeric, p_in integer, p_cached integer, p_out integer, p_model text, p_tier text, p_latency integer, p_status text, p_audio_seconds integer DEFAULT 0, p_extra_cost_micro bigint DEFAULT 0, p_provisional boolean DEFAULT false, p_visible boolean DEFAULT NULL::boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.ai_reservations%rowtype; v_cost bigint; tr public.ai_turns%rowtype;
  v_free boolean := coalesce(p_status in ('error', 'aborted_empty'), false);
  v_freed numeric;
begin
  select * into r from public.ai_reservations where id = p_reservation and user_id = p_user and not settled for update;
  if not found then return; end if;
  v_cost := public.ai_quota_settle_core(p_reservation, p_user, p_units, p_in, p_cached, p_out, p_model, p_tier, p_latency, p_status, p_audio_seconds, p_extra_cost_micro);
  if r.turn_id is null then
    if r.use_sparks and (p_status = 'ok' or (p_status = 'aborted' and coalesce(p_out, 0) > 0)) then
      perform public.spark_charge(p_user, greatest(1, ceil(v_cost / 1000.0)::integer), p_reservation, r.feature);
    end if;
  elsif not r.free_rerun then
    update public.ai_turns
      set spark_cost_micro = spark_cost_micro + case when v_free then 0 else v_cost end,
          visible = visible or (not v_free and (not coalesce(p_provisional, false) or coalesce(p_visible, false)))
      where user_id = p_user and turn_id = r.turn_id and state = 'open'
      returning * into tr;
    if found then
      if v_free and not tr.visible then
        -- Nothing was shown in the whole turn: its tool steps are free too.
        with old as (
          select id, units from public.ai_usage_events
          where user_id = p_user and turn_id = r.turn_id and not credits_exempt for update
        ), upd as (
          update public.ai_usage_events e set credits_exempt = true, units = 0 from old where e.id = old.id
        )
        select coalesce(sum(units), 0) into v_freed from old;
        if r.chat_id is not null and v_freed > 0 then
          update public.ai_chats set units = greatest(0, units - v_freed) where chat_id = r.chat_id;
        end if;
        update public.ai_turns set state = 'free', closed_at = now() where user_id = p_user and turn_id = r.turn_id;
      elsif v_free or p_status = 'aborted' or not coalesce(p_provisional, false) then
        perform public.ai_turn_close_charged(p_user, r.turn_id, p_reservation);
      end if;
    end if;
  else
    -- A step of the free re-run. Its final call ends the re-run, which is used up only if it showed something.
    update public.ai_turns
      set rerun_seen = rerun_seen or (not v_free and (not coalesce(p_provisional, false) or coalesce(p_visible, false)))
      where user_id = p_user and turn_id = r.turn_id and rerun_open
      returning * into tr;
    if found and (v_free or p_status = 'aborted' or not coalesce(p_provisional, false)) then
      update public.ai_turns set rerun_open = false, reruns = reruns + case when tr.rerun_seen then 1 else 0 end
        where user_id = p_user and turn_id = r.turn_id;
    end if;
  end if;
  if r.advisor_free and r.feature = 'chat' and p_status = 'ok' and not r.free_rerun then
    insert into public.advisor_free_uses (user_id) values (p_user);
  end if;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.ai_chat_error_check()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  cfg jsonb := coalesce((SELECT value FROM platform_settings WHERE key = 'ai_chat_error_alert'), '{}'::jsonb);
  max_share numeric := coalesce((cfg ->> 'maxErrorShare')::numeric, 0.25);
  min_calls integer := coalesce((cfg ->> 'minCalls')::integer, 10);
  all_min integer := coalesce((cfg ->> 'allFailedMinCalls')::integer, 3);
  n integer;
BEGIN
  WITH per_model AS (
    SELECT e.model,
           count(*)::integer AS calls,
           count(*) FILTER (WHERE e.status = 'error')::integer AS errors,
           count(*) FILTER (WHERE e.status = 'aborted_empty')::integer AS empties
      FROM ai_usage_events e
     WHERE e.feature IN ('chat', 'chat_hop')
       AND e.created_at >= now() - interval '24 hours'
       AND e.model IS NOT NULL
     GROUP BY e.model
  ), tripped AS (
    SELECT p.*, (p.errors + p.empties)::numeric / p.calls AS share,
           CASE WHEN p.errors + p.empties = p.calls AND p.calls >= all_min THEN 'all_failed' ELSE 'share' END AS rule
      FROM per_model p
     WHERE (p.calls >= min_calls AND (p.errors + p.empties)::numeric / p.calls > max_share)
        OR (p.calls >= all_min AND p.errors + p.empties = p.calls)
  ), ins AS (
    INSERT INTO ai_model_alerts (alert_date, model, calls, errors, empties, failed_share, rule, thresholds)
    SELECT (now() AT TIME ZONE 'UTC')::date, t.model, t.calls, t.errors, t.empties, round(t.share, 4), t.rule,
           jsonb_build_object('maxErrorShare', max_share, 'minCalls', min_calls, 'allFailedMinCalls', all_min)
      FROM tripped t
    ON CONFLICT (model, alert_date) DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO n FROM ins;
  DELETE FROM ai_model_alerts WHERE alert_date < (now() AT TIME ZONE 'UTC')::date - 180;
  RETURN n;
END $function$
;
CREATE OR REPLACE FUNCTION public.referral_inviter_first_name(p_code text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if v_code !~ '^[A-Z0-9]{2,8}-[A-Z0-9]{3,5}$' or not public.referrals_enabled() then return null; end if;
  return (
    select nullif(left(split_part(regexp_replace(btrim(coalesce(nullif(p.display_name, ''), p.name, '')), '\s+', ' ', 'g'), ' ', 1), 40), '')
    from public.referral_codes c left join public.profiles p on p.id = c.user_id
    where c.code = v_code
  );
end $function$
;
CREATE OR REPLACE FUNCTION public.devices_supersede(p_user uuid, p_old text, p_new text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  o public.user_devices%rowtype;
begin
  if p_old = p_new then return false; end if;
  select * into o from public.user_devices where user_id = p_user and device_id = p_old and revoked_at is null for update;
  if not found then return false; end if;
  perform 1 from public.user_devices where user_id = p_user and device_id = p_new and revoked_at is null for update;
  if not found then return false; end if;

  update public.user_devices set is_main = false where user_id = p_user and device_id = p_old;
  update public.user_devices
     set name = coalesce(o.name, name),
         notify = o.notify,
         collects_sms = o.collects_sms,
         is_main = is_main or o.is_main
   where user_id = p_user and device_id = p_new;

  delete from public.push_tokens where user_id = p_user and device_id = p_old;
  delete from public.trusted_devices where user_id = p_user and device_id::text = p_old;
  update public.sms_ingest_tokens set is_active = false where user_id = p_user and device_id = p_old and is_active;
  delete from public.user_devices where user_id = p_user and device_id = p_old;

  update public.user_devices set install_key = coalesce(install_key, o.install_key) where user_id = p_user and device_id = p_new;
  return true;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.support_message_bump()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.internal OR NEW.author_type NOT IN ('user', 'staff') THEN
    RETURN NEW;
  END IF;
  UPDATE public.support_tickets
     SET last_message_at = NEW.created_at,
         last_message_from = NEW.author_type,
         last_message_preview = left(regexp_replace(NEW.body, '\s+', ' ', 'g'), 140)
   WHERE id = NEW.ticket_id
     AND (last_message_at IS NULL OR last_message_at <= NEW.created_at);
  RETURN NEW;
END
$function$
;
CREATE OR REPLACE FUNCTION public.admin_user_directory(p_search text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_order text DEFAULT 'created_desc'::text, p_plan text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_match_email boolean DEFAULT false, p_with_total boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  result jsonb;
  q text := NULLIF(btrim(p_search), '');
  qpat text := replace(replace(replace(NULLIF(btrim(p_search), ''), '\', '\\'), '%', '\%'), '_', '\_');
  lim integer := LEAST(GREATEST(p_limit, 1), 200);
  off integer := GREATEST(p_offset, 0);
BEGIN
  IF p_order IN ('active_desc', 'expenses_desc') OR p_state = 'inactive' THEN
    WITH base AS (
      SELECT u.id, u.email, u.created_at, u.last_sign_in_at, u.banned_until,
             (u.email_confirmed_at IS NOT NULL) AS confirmed,
             COALESCE(u.raw_app_meta_data->>'provider', 'email') AS provider,
             COALESCE(NULLIF(btrim(p.display_name), ''), NULLIF(btrim(p.name), ''), NULLIF(btrim(u.raw_user_meta_data->>'full_name'), ''), NULLIF(btrim(u.raw_user_meta_data->>'name'), '')) AS name, p.country, p.base_currency::text AS currency,
             COALESCE(e.plan_key, (SELECT key FROM plans WHERE is_default LIMIT 1)) AS plan_key,
             COALESCE(e.status, 'active') AS plan_status,
             (SELECT max(a.last_event_at) FROM app_activity_days a WHERE a.user_id = u.id) AS last_active_at,
             (SELECT count(*) FROM expenses x WHERE x.user_id = u.id AND x.deleted_at IS NULL) AS expenses,
             COALESCE(s.sms_tracking_enabled, false) AS sms_enabled,
             (SELECT string_agg(DISTINCT t.platform, ',') FROM push_tokens t WHERE t.user_id = u.id) AS platforms
      FROM auth.users u
      LEFT JOIN profiles p ON p.id = u.id
      LEFT JOIN user_entitlements e ON e.user_id = u.id
      LEFT JOIN user_settings s ON s.user_id = u.id
      WHERE (q IS NULL OR (CASE WHEN p_match_email THEN u.email ELSE private.mask_email(u.email) END) ILIKE '%' || qpat || '%' OR p.name ILIKE '%' || qpat || '%' OR p.display_name ILIKE '%' || qpat || '%' OR u.raw_user_meta_data->>'full_name' ILIKE '%' || qpat || '%' OR u.id::text = q)
        AND (p_plan IS NULL OR COALESCE(e.plan_key, (SELECT key FROM plans WHERE is_default LIMIT 1)) = p_plan)
    ), filtered AS (
      SELECT * FROM base
      WHERE (p_state IS NULL
        OR (p_state = 'banned' AND banned_until IS NOT NULL AND banned_until > now())
        OR (p_state = 'unconfirmed' AND NOT confirmed)
        OR (p_state = 'sms' AND sms_enabled)
        OR (p_state = 'inactive' AND (last_active_at IS NULL OR last_active_at < now() - interval '30 days')))
    ), page AS (
      SELECT * FROM filtered
      ORDER BY
        CASE WHEN p_order = 'active_desc'   THEN last_active_at END DESC NULLS LAST,
        CASE WHEN p_order = 'expenses_desc' THEN expenses END DESC,
        CASE WHEN p_order = 'created_asc'   THEN created_at END ASC,
        CASE WHEN p_order = 'email_asc'     THEN email END ASC,
        created_at DESC, id DESC
      LIMIT lim OFFSET off
    )
    SELECT jsonb_build_object(
      'total', CASE WHEN p_with_total THEN (SELECT count(*) FROM filtered) END,
      'rows', COALESCE((SELECT jsonb_agg(to_jsonb(page)) FROM page), '[]'::jsonb)
    ) INTO result;
  ELSE
    WITH cheap AS (
      SELECT u.id, u.email, u.created_at, u.last_sign_in_at, u.banned_until,
             (u.email_confirmed_at IS NOT NULL) AS confirmed,
             COALESCE(u.raw_app_meta_data->>'provider', 'email') AS provider,
             COALESCE(NULLIF(btrim(p.display_name), ''), NULLIF(btrim(p.name), ''), NULLIF(btrim(u.raw_user_meta_data->>'full_name'), ''), NULLIF(btrim(u.raw_user_meta_data->>'name'), '')) AS name, p.country, p.base_currency::text AS currency,
             COALESCE(e.plan_key, (SELECT key FROM plans WHERE is_default LIMIT 1)) AS plan_key,
             COALESCE(e.status, 'active') AS plan_status,
             COALESCE(s.sms_tracking_enabled, false) AS sms_enabled
      FROM auth.users u
      LEFT JOIN profiles p ON p.id = u.id
      LEFT JOIN user_entitlements e ON e.user_id = u.id
      LEFT JOIN user_settings s ON s.user_id = u.id
      WHERE (q IS NULL OR (CASE WHEN p_match_email THEN u.email ELSE private.mask_email(u.email) END) ILIKE '%' || qpat || '%' OR p.name ILIKE '%' || qpat || '%' OR p.display_name ILIKE '%' || qpat || '%' OR u.raw_user_meta_data->>'full_name' ILIKE '%' || qpat || '%' OR u.id::text = q)
        AND (p_plan IS NULL OR COALESCE(e.plan_key, (SELECT key FROM plans WHERE is_default LIMIT 1)) = p_plan)
        AND (p_state IS NULL
          OR (p_state = 'banned' AND u.banned_until IS NOT NULL AND u.banned_until > now())
          OR (p_state = 'unconfirmed' AND u.email_confirmed_at IS NULL)
          OR (p_state = 'sms' AND COALESCE(s.sms_tracking_enabled, false)))
    ), page AS (
      SELECT *, row_number() OVER (
        ORDER BY
          CASE WHEN p_order = 'created_asc' THEN created_at END ASC,
          CASE WHEN p_order = 'email_asc'   THEN email END ASC,
          created_at DESC, id DESC
      ) AS rn
      FROM cheap
      ORDER BY rn
      LIMIT lim OFFSET off
    )
    SELECT jsonb_build_object(
      'total', CASE WHEN p_with_total THEN (SELECT count(*) FROM cheap) END,
      'rows', COALESCE((
        SELECT jsonb_agg(to_jsonb(r) - 'rn' ORDER BY r.rn)
        FROM (
          SELECT page.*,
                 (SELECT max(a.last_event_at) FROM app_activity_days a WHERE a.user_id = page.id) AS last_active_at,
                 (SELECT count(*) FROM expenses x WHERE x.user_id = page.id AND x.deleted_at IS NULL) AS expenses,
                 (SELECT string_agg(DISTINCT t.platform, ',') FROM push_tokens t WHERE t.user_id = page.id) AS platforms
          FROM page
        ) r
      ), '[]'::jsonb)
    ) INTO result;
  END IF;
  RETURN result;
END $function$
;
CREATE OR REPLACE FUNCTION public.label_part(p_user uuid, p_part uuid, p_amount numeric, p_kind savings_transaction_kind, p_source text, p_key uuid, p_pair uuid DEFAULT NULL::uuid, p_date date DEFAULT CURRENT_DATE, p_note text DEFAULT NULL::text)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare bal numeric; cur public.currency_code;
begin
  if p_user is null or p_part is null or p_key is null then raise exception 'label_part: user, part and key are required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'label_part: amount must be positive'; end if;
  if not (
    (p_kind = 'deposit' and p_source in ('set_aside', 'opening', 'move_in', 'month_end'))
    or (p_kind = 'withdrawal' and p_source in ('move_out', 'month_end_undo', 'release', 'spent', 'close'))
  ) then raise exception 'label_part: source % does not match kind %', p_source, p_kind; end if;
  if not private.savings_delta_enabled() then raise exception 'label_part: savings delta mode is off'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_part::text || ':' || p_key::text, 0));
  select balance_after into bal from public.savings_transactions
    where user_id = p_user and account_id = p_part and idempotency_key = p_key
    order by (deleted_at is not null), created_at limit 1;
  if found then return bal; end if;
  select current_balance, currency into bal, cur from public.savings_accounts
    where id = p_part and user_id = p_user and deleted_at is null for update;
  if not found then raise exception 'label_part: part not found'; end if;
  bal := coalesce(bal, 0) + case when p_kind = 'deposit' then p_amount else -p_amount end;
  insert into public.savings_transactions (
    user_id, account_id, kind, amount, currency, balance_after, transaction_date, notes,
    transfer_group_id, payment_method_id, is_cash_flow, idempotency_key, pair_id, occurred_at, source)
  values (
    p_user, p_part, p_kind, p_amount, cur, bal, coalesce(p_date, current_date), p_note,
    null, null, false, p_key, p_pair, now(), p_source)
  returning balance_after into bal;
  return bal;
end $function$
;
CREATE OR REPLACE FUNCTION public.month_end_due_users(p_after uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 25, p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with page as materialized (
    select us.user_id, us.month_start_day, us.timezone, us.language::text as language
    from public.user_settings us
    where (p_user is null or us.user_id = p_user)
      and (p_after is null or us.user_id > p_after)
    order by us.user_id
    limit case when p_user is null then 2000 else 1 end
  ), facts as (
    select p.user_id, p.language,
           least(28, greatest(1, coalesce(p.month_start_day, 1))) as d,
           public.sms_safe_tz(p.timezone) as tz,
           (now() at time zone public.sms_safe_tz(p.timezone))::date as today,
           l.cycle_start as latest_start, l.cycle_end as latest_end
    from page p
    left join lateral (
      select s.cycle_start, s.cycle_end from public.savings_month_summary s
      where s.user_id = p.user_id and s.cycle_end is not null order by s.cycle_end desc limit 1) l on true
  ), judged as (
    select f.*,
           private.month_boundary_at_or_before(f.today, f.d) as closed_end,
           (private.month_boundary_at_or_before(f.today, f.d) - interval '1 month')::date as closed_start
    from facts f
  ), due as (
    select j.*,
           case
             when j.latest_end is not null then private.month_boundary_after(j.latest_end, j.d) <= j.today
             else not exists (
               select 1 from public.savings_month_summary s
               where s.user_id = j.user_id
                 and s.month_key in (to_char(j.closed_start, 'YYYY-MM-DD'), to_char(j.closed_start, 'YYYY-MM')))
           end as is_due
    from judged j
  ), picked as (
    select * from due where p_user is not null or is_due order by user_id limit greatest(1, least(coalesce(p_limit, 25), 100))
  )
  select jsonb_build_object(
    'users', (select coalesce(jsonb_agg(jsonb_build_object(
                'user_id', x.user_id, 'month_start_day', x.d, 'timezone', x.tz, 'language', x.language, 'today', x.today,
                'latest_start', x.latest_start, 'latest_end', x.latest_end, 'due', x.is_due,
                'due_start', case when x.latest_end is null then x.closed_start end,
                'due_end', case when x.latest_end is null then x.closed_end end) order by x.user_id), '[]'::jsonb) from picked x),
    'next_after', case
      when (select count(*) from picked) >= greatest(1, least(coalesce(p_limit, 25), 100)) then (select max(user_id::text)::uuid from picked)
      when (select count(*) from page) >= 2000 then (select max(user_id::text)::uuid from page)
    end)
$function$
;
CREATE OR REPLACE FUNCTION public.month_end_ledger(p_user uuid, p_cycle_start date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_limit constant int := 20000;
  v_floor date;
  v_cards uuid[];
  v_card_debts uuid[];
  v_tz text;
  r jsonb;
begin
  if p_user is null or p_cycle_start is null then raise exception 'month_end_ledger: user and cycle start are required'; end if;
  select public.sms_safe_tz(us.timezone) into v_tz from public.user_settings us where us.user_id = p_user;
  v_tz := coalesce(v_tz, 'Africa/Cairo');
  select least(p_cycle_start, coalesce(min(coalesce(a.at, (pm.opening_at at time zone v_tz)::date)), p_cycle_start)) - 1
    into v_floor
  from public.payment_methods pm
  left join lateral (
    select (max(j.occurred_at) at time zone v_tz)::date as at from public.account_adjustments j
    where j.user_id = p_user and j.payment_method_id = pm.id and j.deleted_at is null
      and j.anchor_balance is not null and j.occurred_at < p_cycle_start
  ) a on true
  where pm.user_id = p_user and pm.deleted_at is null and pm.opening_balance is not null;
  select coalesce(array_agg(id), '{}') into v_cards from public.payment_methods
    where user_id = p_user and type = 'credit_card';
  select coalesce(array_agg(id), '{}') into v_card_debts from public.debts
    where user_id = p_user and deleted_at is null and (debt_type = 'credit_card' or installment_provider = 'credit_card');
  select jsonb_build_object(
    'floor', v_floor,
    'profile', (select jsonb_build_object('base_currency', p.base_currency, 'created_at', p.created_at, 'savings_split', p.savings_split)
                from public.profiles p where p.id = p_user),
    'payment_methods', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.payment_methods where user_id = p_user and deleted_at is null limit 1000) x),
    'savings_accounts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.savings_accounts where user_id = p_user and deleted_at is null limit 5000) x),
    'goals', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.goals where user_id = p_user and deleted_at is null limit 1000) x),
    'debts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.debts where user_id = p_user and deleted_at is null limit 5000) x),
    'expenses', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.expenses
        where user_id = p_user and deleted_at is null
          and (expense_date >= v_floor or payment_method_id = any(v_cards) or linked_debt_id = any(v_card_debts))
        order by expense_date desc limit v_limit) x),
    'income_events', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.income_events
        where user_id = p_user and deleted_at is null and (received_date >= v_floor or occurrence_date >= v_floor)
        order by received_date desc limit v_limit) x),
    'debt_payments', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.debt_payments
        where user_id = p_user and deleted_at is null and (payment_date >= v_floor or debt_id = any(v_card_debts))
        order by payment_date desc limit v_limit) x),
    'savings_transactions', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.savings_transactions
        where user_id = p_user and deleted_at is null and transaction_date >= v_floor
        order by transaction_date desc limit v_limit) x),
    'account_adjustments', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.account_adjustments
        where user_id = p_user and deleted_at is null and occurred_at >= v_floor
        order by occurred_at desc limit v_limit) x),
    'held', (select coalesce(jsonb_agg(jsonb_build_object('held_in', h.held_in_payment_method_id, 'currency', h.currency, 'held', h.held)), '[]')
             from (select held_in_payment_method_id, currency, sum(current_balance) as held from public.savings_accounts
                   where user_id = p_user and deleted_at is null and held_in_payment_method_id is not null
                   group by held_in_payment_method_id, currency) h),
    'summaries', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
        select * from public.savings_month_summary where user_id = p_user order by created_at desc limit 6) x)
  ) into r;
  return r || jsonb_build_object('truncated',
    jsonb_array_length(r->'expenses') >= v_limit or jsonb_array_length(r->'income_events') >= v_limit
    or jsonb_array_length(r->'debt_payments') >= v_limit or jsonb_array_length(r->'savings_transactions') >= v_limit
    or jsonb_array_length(r->'account_adjustments') >= v_limit);
end $function$
;
CREATE OR REPLACE FUNCTION public.apply_month_end(p_user uuid, p_id uuid, p_version integer, p_lines jsonb, p_held jsonb, p_rates jsonb, p_capped jsonb DEFAULT '[]'::jsonb, p_by text DEFAULT 'user'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  s public.savings_month_summary;
  l jsonb;
  v_part uuid;
  v_goal uuid;
  v_acc uuid;
  v_amount numeric;
  v_achieved uuid[] := '{}';
  v_complete uuid[] := '{}';
  v_today date;
  v_applied jsonb := '[]'::jsonb;
  v_accounts uuid[];
  k text;
  v_held numeric;
  src public.savings_accounts;
begin
  if p_user is null or p_id is null then raise exception 'apply_month_end: user and id are required'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_typeof(p_held) <> 'object' then raise exception 'apply_month_end: bad lines or held'; end if;
  if p_by not in ('user', 'auto') then raise exception 'apply_month_end: bad applied_by'; end if;
  select * into s from public.savings_month_summary where id = p_id and user_id = p_user for update;
  if not found then return jsonb_build_object('outcome', 'not_found'); end if;
  if s.status <> 'proposed' or s.version <> p_version then
    return jsonb_build_object('outcome', 'conflict', 'status', s.status, 'version', s.version);
  end if;
  select (now() at time zone public.sms_safe_tz(us.timezone))::date into v_today from public.user_settings us where us.user_id = p_user;
  v_today := coalesce(v_today, (now() at time zone 'Africa/Cairo')::date);
  if exists (select 1 from jsonb_array_elements(p_lines) e where not (p_held ? (e->>'account_id'))) then
    raise exception 'apply_month_end: a line''s account is missing from p_held';
  end if;
  select coalesce(array_agg(distinct q.x::uuid), '{}') into v_accounts from (
    select jsonb_object_keys(p_held) as x
    union select e->>'account_id' from jsonb_array_elements(p_lines) e) q;
  perform 1 from public.savings_accounts
    where user_id = p_user and deleted_at is null and held_in_payment_method_id = any(v_accounts)
    order by id for update;
  for k in select jsonb_object_keys(p_held) loop
    select coalesce(sum(current_balance), 0) into v_held from public.savings_accounts
      where user_id = p_user and deleted_at is null and held_in_payment_method_id = k::uuid;
    if abs(v_held - coalesce((p_held->>k)::numeric, 0)) > 0.005 then
      return jsonb_build_object('outcome', 'stale');
    end if;
  end loop;
  for l in select * from jsonb_array_elements(p_lines) loop
    v_acc := (l->>'account_id')::uuid;
    v_amount := (l->>'amount')::numeric;
    if v_amount is null or v_amount <= 0 then continue; end if;
    if not exists (
      select 1 from public.payment_methods pm
      where pm.id = v_acc and pm.user_id = p_user and pm.deleted_at is null and pm.closed_at is null
        and pm.opening_balance is not null and pm.opening_at is not null and not pm.excluded and not pm.provisional
        and pm.type in ('cash', 'bank_account', 'wallet', 'prepaid_card') and pm.currency::text = l->>'currency'
    ) then raise exception 'apply_month_end: account % cannot hold parts', v_acc; end if;
    v_part := null;
    v_goal := nullif(l->>'target_id', '')::uuid;
    if l->>'kind' = 'pocket' then
      select id into v_part from public.savings_accounts
        where id = (l->>'part_id')::uuid and user_id = p_user and deleted_at is null and goal_id is null
          and not is_monthly_savings and held_in_payment_method_id = v_acc;
      if v_part is null then raise exception 'apply_month_end: pocket % not in account %', l->>'part_id', v_acc; end if;
    elsif l->>'kind' in ('goal', 'ms') then
      if l->>'kind' = 'goal' and not exists (
        select 1 from public.goals where id = v_goal and user_id = p_user and deleted_at is null and status = 'active'
      ) then raise exception 'apply_month_end: goal % is not active', v_goal; end if;
      select id into v_part from public.savings_accounts
        where user_id = p_user and deleted_at is null and held_in_payment_method_id = v_acc
          and case when l->>'kind' = 'goal' then goal_id = v_goal else is_monthly_savings end
        limit 1;
      if v_part is null then
        select * into src from public.savings_accounts
          where user_id = p_user and deleted_at is null
            and case when l->>'kind' = 'goal' then goal_id = v_goal else is_monthly_savings end
          order by created_at limit 1;
        insert into public.savings_accounts (
          id, user_id, name, category, type, icon, color, currency, current_balance, opening_balance,
          held_in_payment_method_id, goal_id, is_monthly_savings, is_emergency_cover)
        values (
          (l->>'part_id')::uuid, p_user,
          coalesce(src.name, case when l->>'kind' = 'goal' then (select name from public.goals where id = v_goal) else 'Monthly Savings' end),
          'savings', coalesce(src.type, 'vault'), src.icon, src.color, (l->>'currency')::public.currency_code, 0, 0,
          v_acc, case when l->>'kind' = 'goal' then v_goal end, l->>'kind' = 'ms', false)
        on conflict (id) do update set deleted_at = null, updated_at = now()
          where savings_accounts.user_id = p_user and savings_accounts.held_in_payment_method_id = v_acc
        returning id into v_part;
        if v_part is null then raise exception 'apply_month_end: part id % is taken', l->>'part_id'; end if;
        if l->>'kind' = 'goal' then
          update public.goals set linked_savings_account_ids = array_append(linked_savings_account_ids, v_part), updated_at = now()
            where id = v_goal and user_id = p_user and not (v_part = any(linked_savings_account_ids));
        end if;
      end if;
    else
      raise exception 'apply_month_end: bad line kind %', l->>'kind';
    end if;
    perform public.label_part(p_user, v_part, v_amount, 'deposit', 'month_end',
      md5(p_id::text || ':' || v_part::text)::uuid, null, v_today, 'Month end · ' || coalesce(s.cycle_start::text, s.month_key));
    v_applied := v_applied || jsonb_build_array(jsonb_set(l, '{part_id}', to_jsonb(v_part::text)));
    if l->>'kind' = 'goal' and coalesce((l->>'completes_goal')::boolean, false) and not (v_goal = any(v_complete)) then
      v_complete := v_complete || v_goal;
    end if;
  end loop;
  with done as (
    update public.goals set status = 'achieved', achieved_at = now(), updated_at = now()
    where id = any(v_complete) and user_id = p_user and status = 'active' and deleted_at is null
    returning id)
  select coalesce(array_agg(id), '{}') into v_achieved from done;
  update public.savings_month_summary set
    status = 'applied', version = s.version + 1, applied_lines = v_applied, capped = p_capped, rates_apply = p_rates,
    applied_at = now(), applied_by = p_by, achieved_by_proposal = v_achieved
  where id = p_id;
  return jsonb_build_object('outcome', 'applied', 'version', s.version + 1, 'achieved', to_jsonb(v_achieved));
end $function$
;
CREATE OR REPLACE FUNCTION public.undo_month_end(p_user uuid, p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  s public.savings_month_summary;
  l jsonb;
  v_part uuid;
  v_bal numeric;
  v_take numeric;
  v_parts uuid[];
  v_left jsonb := '[]'::jsonb;
  v_today date;
begin
  if p_user is null or p_id is null then raise exception 'undo_month_end: user and id are required'; end if;
  select (now() at time zone public.sms_safe_tz(us.timezone))::date into v_today from public.user_settings us where us.user_id = p_user;
  v_today := coalesce(v_today, (now() at time zone 'Africa/Cairo')::date);
  select * into s from public.savings_month_summary where id = p_id and user_id = p_user for update;
  if not found then return jsonb_build_object('outcome', 'not_found'); end if;
  if s.status <> 'applied' then return jsonb_build_object('outcome', 'not_applied', 'status', s.status); end if;
  select coalesce(array_agg((e->>'part_id')::uuid), '{}') into v_parts from jsonb_array_elements(coalesce(s.applied_lines, '[]'::jsonb)) e;
  if exists (
    select 1 from public.savings_transactions t
    where t.user_id = p_user and t.account_id = any(v_parts) and t.deleted_at is null
      and t.source in ('spent', 'move_out', 'close') and t.created_at > s.applied_at
  ) then return jsonb_build_object('outcome', 'blocked'); end if;
  perform set_config('buddget.month_end_undo', '1', true);
  for l in select e from jsonb_array_elements(coalesce(s.applied_lines, '[]'::jsonb)) e order by e->>'part_id' loop
    v_part := (l->>'part_id')::uuid;
    select current_balance into v_bal from public.savings_accounts
      where id = v_part and user_id = p_user and deleted_at is null for update;
    v_take := least((l->>'amount')::numeric, greatest(coalesce(v_bal, 0), 0));
    if v_take > 0 then
      perform public.label_part(p_user, v_part, v_take, 'withdrawal', 'month_end_undo',
        md5(p_id::text || ':' || v_part::text || ':undo')::uuid, null, v_today, 'Month end undone');
    end if;
    if (l->>'amount')::numeric - v_take > 0 then
      v_left := v_left || jsonb_build_array(jsonb_build_object('part_id', v_part, 'amount', (l->>'amount')::numeric - v_take, 'currency', l->>'currency'));
    end if;
  end loop;
  update public.goals set status = 'active', achieved_at = null, updated_at = now(), edited_at = now()
    where user_id = p_user and id = any(s.achieved_by_proposal) and status = 'achieved' and deleted_at is null;
  update public.savings_month_summary set status = 'undone', version = s.version + 1, undone_at = now() where id = p_id;
  return jsonb_build_object('outcome', 'undone', 'not_undone', v_left, 'reverted', to_jsonb(s.achieved_by_proposal));
end $function$
;
CREATE OR REPLACE FUNCTION public.waitlist_share_code()
 RETURNS text
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT 'W' || string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
  FROM generate_series(1, 7);
$function$
;
CREATE OR REPLACE FUNCTION public.waitlist_join(p_email text, p_locale text, p_name text DEFAULT NULL::text, p_country text DEFAULT NULL::text, p_platform text DEFAULT NULL::text, p_tracking_now text DEFAULT NULL::text, p_want_most text DEFAULT NULL::text, p_heard_from text DEFAULT NULL::text, p_referred_by text DEFAULT NULL::text, p_app_invite_code text DEFAULT NULL::text, p_utm_source text DEFAULT NULL::text, p_utm_medium text DEFAULT NULL::text, p_utm_campaign text DEFAULT NULL::text, p_utm_content text DEFAULT NULL::text, p_utm_term text DEFAULT NULL::text)
 RETURNS TABLE(share_code text, referrals integer, is_new boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_email text := lower(trim(p_email));
  v_ref text := upper(nullif(trim(p_referred_by), ''));
  v_code text;
  v_new boolean := false;
BEGIN
  IF v_ref IS NOT NULL AND NOT EXISTS (SELECT 1 FROM waitlist_signups w WHERE w.share_code = v_ref AND w.email <> v_email) THEN
    v_ref := NULL;
  END IF;
  FOR i IN 1..5 LOOP
    BEGIN
      INSERT INTO waitlist_signups AS w (email, name, country, platform, tracking_now, want_most, heard_from, share_code,
        referred_by, app_invite_code, utm_source, utm_medium, utm_campaign, utm_content, utm_term, locale)
      VALUES (v_email, p_name, p_country, p_platform, p_tracking_now, p_want_most, p_heard_from, waitlist_share_code(),
        v_ref, upper(nullif(trim(p_app_invite_code), '')), p_utm_source, p_utm_medium, p_utm_campaign, p_utm_content, p_utm_term, p_locale)
      ON CONFLICT (email) DO NOTHING
      RETURNING w.share_code INTO v_code;
      v_new := v_code IS NOT NULL;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF i = 5 THEN RAISE; END IF;
    END;
  END LOOP;
  IF v_code IS NULL THEN
    SELECT w.share_code INTO v_code FROM waitlist_signups w WHERE w.email = v_email;
  END IF;
  RETURN QUERY SELECT v_code, (SELECT count(*)::int FROM waitlist_signups w WHERE w.referred_by = v_code), v_new;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.referral_redeem(p_user uuid, p_code text, p_device_id text DEFAULT NULL::text, p_mailbox_key text DEFAULT NULL::text, p_legacy_key text DEFAULT NULL::text, p_ip text DEFAULT NULL::text, p_waitlist boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  u uuid := p_user; c record; v_created timestamptz; v_code text := upper(btrim(coalesce(p_code, ''))); v_id bigint; v_extended boolean := false;
  v_dev text := nullif(btrim(coalesce(p_device_id, '')), ''); v_mail text := private.mailbox_key(p_mailbox_key);
  v_legacy text := private.mailbox_key(p_legacy_key); v_net text; v_signals text[] := '{}';
begin
  if u is null then raise exception 'not_authenticated'; end if;
  if not public.referrals_enabled() then return jsonb_build_object('status', 'disabled'); end if;
  if length(v_code) > 40 then return jsonb_build_object('status', 'invalid_code'); end if;
  perform pg_advisory_xact_lock(hashtextextended('referral_redeem:' || u::text, 0));
  select user_id, created_at, owner_net into c from public.referral_codes where code = v_code;
  if not found then return jsonb_build_object('status', 'invalid_code'); end if;
  if c.user_id = u then return jsonb_build_object('status', 'self_invite'); end if;
  select created_at into v_created from auth.users where id = u;
  if v_created is null then raise exception 'not_authenticated'; end if;
  if p_waitlist then
    if not exists (
      select 1 from auth.users au
      join public.waitlist_signups w on w.email = lower(au.email)
      left join public.waitlist_signups inv on inv.share_code = w.referred_by
      left join auth.users iu on iu.email = inv.email
      where au.id = u and (w.app_invite_code = v_code or iu.id = c.user_id)
    ) then
      return jsonb_build_object('status', 'not_waitlisted');
    end if;
    if v_created < now() - interval '14 days' then return jsonb_build_object('status', 'account_too_old'); end if;
  elsif v_created < c.created_at or v_created < now() - interval '7 days' then
    return jsonb_build_object('status', 'account_too_old');
  end if;
  if exists (select 1 from public.referrals r where r.invitee_id = u)
     or (v_mail is not null and exists (select 1 from public.referrals r where r.invitee_mailbox in (v_mail, coalesce(v_legacy, v_mail)))) then
    return jsonb_build_object('status', 'already_redeemed');
  end if;
  if exists (select 1 from public.user_devices a join public.user_devices b on b.device_id = a.device_id where a.user_id = c.user_id and b.user_id = u)
     or (v_dev is not null and exists (select 1 from public.user_devices d where d.user_id = c.user_id and d.device_id = v_dev)) then
    return jsonb_build_object('status', 'self_invite');
  end if;
  if v_dev is not null and exists (select 1 from public.referrals r where r.device_id = v_dev and r.invitee_id is distinct from u) then
    insert into public.referrals (inviter_id, invitee_id, code, device_id, invitee_created_at, status, reason, ended_at, invitee_mailbox)
    values (c.user_id, u, v_code, v_dev, v_created, 'rejected', 'device_used', now(), v_mail);
    return jsonb_build_object('status', 'device_used');
  end if;
  v_net := private.net_key(p_ip);
  if v_net is not null then
    if c.owner_net = v_net then v_signals := v_signals || 'inviter_network'::text; end if;
    if (select count(*) from (select 1 from public.referrals r where r.inviter_id = c.user_id and r.invitee_net = v_net and r.created_at > now() - interval '30 days' limit 2) x) >= 2 then
      v_signals := v_signals || 'repeat_network'::text;
    end if;
  end if;
  insert into public.referrals (inviter_id, invitee_id, code, device_id, invitee_created_at, invitee_mailbox, invitee_net, review_signals)
  values (c.user_id, u, v_code, v_dev, v_created, v_mail, v_net, nullif(v_signals, '{}'))
  returning id into v_id;
  update public.referral_codes set invited_count = invited_count + 1 where user_id = c.user_id;
  update public.user_entitlements set trial_ends_at = trial_ends_at + interval '7 days', updated_at = now()
    where user_id = u and plan_key = 'plus_trial' and status = 'trialing' and trial_ends_at > now();
  v_extended := found;
  if v_extended then update public.referrals set trial_bonus_applied = true where id = v_id; end if;
  return jsonb_build_object('status', 'ok', 'trialExtended', v_extended);
exception when unique_violation then
  return jsonb_build_object('status', 'already_redeemed');
end $function$
;
CREATE OR REPLACE FUNCTION public.waitlist_referral_candidates(p_limit integer DEFAULT 200)
 RETURNS TABLE(waitlist_id uuid, invitee_id uuid, invitee_email text, inviter_id uuid, inviter_code text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT w.id, au.id, au.email::text, coalesce(app.user_id, iu.id), coalesce(app.code, rc.code)
  FROM public.waitlist_signups w
  JOIN auth.users au ON au.email = w.email AND au.email_confirmed_at IS NOT NULL AND NOT au.is_anonymous
    AND au.created_at > now() - interval '14 days'
  LEFT JOIN public.referral_codes app ON app.code = w.app_invite_code
  LEFT JOIN public.waitlist_signups inv ON inv.share_code = w.referred_by
  LEFT JOIN auth.users iu ON iu.email = inv.email
  LEFT JOIN public.referral_codes rc ON rc.user_id = iu.id
  WHERE w.referral_status IS NULL AND (w.referred_by IS NOT NULL OR w.app_invite_code IS NOT NULL)
    AND (app.code IS NOT NULL OR iu.id IS NOT NULL)
    AND NOT EXISTS (SELECT 1 FROM public.referrals r WHERE r.invitee_id = au.id)
  ORDER BY w.created_at
  LIMIT least(greatest(p_limit, 1), 500);
$function$
;
CREATE OR REPLACE FUNCTION public.referral_code_nowait(p_user uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_code text;
begin
  select code into v_code from public.referral_codes where user_id = p_user;
  if v_code is not null then return v_code; end if;
  -- ponytail: losers of the race get null for one response; the next read has the code.
  if not pg_try_advisory_xact_lock(hashtextextended('referral_code:' || p_user::text, 0)) then return null; end if;
  return public.referral_ensure_code(p_user);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_notify_tick()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_last timestamptz;
  v_quarter text := to_char(now() at time zone 'Africa/Cairo', 'YYYY"Q"Q');
BEGIN
  IF (SELECT value FROM platform_settings WHERE key = 'admin_notify_enabled') IS DISTINCT FROM 'true'::jsonb THEN RETURN false; END IF;
  PERFORM set_config('statement_timeout', '10s', true);
  IF NOT pg_try_advisory_xact_lock(hashtext('admin_notify_tick')) THEN RETURN false; END IF;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, ref_number, title, severity, due_at, next_remind_at)
  SELECT 'support.ticket_new', 'support.ticket_new:' || s.id, '', 'support_ticket', s.id::text, s.number, 'New support ticket #' || s.number,
         CASE s.priority WHEN 'urgent' THEN 'urgent' WHEN 'high' THEN 'high' ELSE 'normal' END, now() + interval '4 hours', now()
  FROM support_tickets s
  WHERE s.first_response_at IS NULL AND s.status IN ('open','pending') AND s.created_at > now() - interval '14 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'support.ticket_new:' || s.id AND t.source_gen = '')
  ORDER BY s.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, ref_number, title, severity, due_at, next_remind_at)
  SELECT 'support.unassigned', 'support.unassigned:' || s.id, '', 'support_ticket', s.id::text, s.number, 'Ticket #' || s.number || ' has no owner',
         'high', now() + interval '2 hours', now()
  FROM support_tickets s
  WHERE s.assignee_id IS NULL AND s.status IN ('open','pending') AND s.created_at < now() - interval '4 hours' AND s.created_at > now() - interval '14 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'support.unassigned:' || s.id AND t.source_gen = '')
  ORDER BY s.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, ref_number, title, severity, due_at, next_remind_at)
  SELECT 'support.awaiting_reply', 'support.awaiting_reply:' || s.id, extract(epoch FROM s.last_message_at)::bigint::text, 'support_ticket', s.id::text, s.number,
         'Ticket #' || s.number || ' waiting for a reply', 'high', now() + interval '4 hours', now()
  FROM support_tickets s
  WHERE s.status IN ('open','pending') AND s.last_message_from = 'user'
    AND s.last_message_at < now() - interval '8 hours' AND s.last_message_at > now() - interval '14 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'support.awaiting_reply:' || s.id AND t.source_gen = extract(epoch FROM s.last_message_at)::bigint::text)
  ORDER BY s.last_message_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, ref_number, title, severity, due_at, next_remind_at)
  SELECT 'feedback.new', 'feedback.new:' || s.id, '', 'support_ticket', s.id::text, s.number, 'New feature request #' || s.number,
         'low', now() + interval '72 hours', now()
  FROM support_tickets s
  WHERE s.category = 'feature' AND s.board_state = 'hidden' AND s.status IN ('open','pending') AND s.created_at > now() - interval '14 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'feedback.new:' || s.id AND t.source_gen = '')
  ORDER BY s.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'crash.new', 'crash.new:' || c.id, coalesce(extract(epoch FROM c.resolved_at)::bigint::text, ''), 'client_crash', c.id::text,
         'New app crash', 'high', now() + interval '24 hours', now()
  FROM client_crashes c
  WHERE c.status = 'new' AND c.last_seen > now() - interval '7 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'crash.new:' || c.id AND t.source_gen = coalesce(extract(epoch FROM c.resolved_at)::bigint::text, ''))
  ORDER BY c.last_seen LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'ai.model_alert', 'ai.model_alert:' || a.id, 'ai_model_alert', a.id::text, 'AI model alert', 'urgent', now() + interval '4 hours', now()
  FROM ai_model_alerts a
  WHERE a.alert_date >= current_date - 2
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'ai.model_alert:' || a.id AND t.source_gen = '')
  ORDER BY a.alert_date LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  v_last := (SELECT (value ->> 'at')::timestamptz FROM platform_settings WHERE key = 'notification_cron_last_run');
  IF v_last IS NULL OR v_last < now() - interval '36 hours' THEN
    INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
    VALUES ('ops.cron_stale', 'ops.cron_stale', 'cron', 'notifications', 'Notification cron is stale', 'urgent', now() + interval '2 hours', now())
    ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;
  ELSE
    UPDATE admin_todos SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
    WHERE status IN ('open','snoozed') AND source_type = 'cron' AND event_key = 'ops.cron_stale';
  END IF;

  IF extract(minute FROM now()) < 5 THEN
    INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, title, severity, due_at, next_remind_at)
    SELECT DISTINCT ON (j.jobname) 'ops.pg_cron_failed', 'ops.pg_cron_failed:' || j.jobname, to_char(current_date, 'YYYY-MM-DD'), 'pg_cron', left(j.jobname, 100),
           'A scheduled job failed', 'high', now() + interval '4 hours', now()
    FROM cron.job_run_details d JOIN cron.job j ON j.jobid = d.jobid
    WHERE d.status = 'failed' AND d.end_time > now() - interval '65 minutes'
      AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'ops.pg_cron_failed:' || j.jobname AND t.source_gen = to_char(current_date, 'YYYY-MM-DD'))
    ORDER BY j.jobname
    ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;
  END IF;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'billing.webhook_stuck', 'billing.webhook_stuck:' || b.id, 'billing_event', b.id::text, 'Payment webhook stuck', 'urgent', now() + interval '2 hours', now()
  FROM billing_events b
  WHERE b.outcome = 'received' AND b.received_at < now() - interval '1 hour' AND b.received_at > now() - interval '7 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'billing.webhook_stuck:' || b.id AND t.source_gen = '')
  ORDER BY b.received_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'sms.template_quarantined', 'sms.template_quarantined:' || m.id, extract(epoch FROM m.quarantined_at)::bigint::text, 'sms_template', m.id::text,
         'SMS template quarantined', 'normal', now() + interval '48 hours', now()
  FROM sms_tracking_templates_ai m
  WHERE m.status = 'quarantined' AND m.quarantined_at > now() - interval '30 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'sms.template_quarantined:' || m.id AND t.source_gen = extract(epoch FROM m.quarantined_at)::bigint::text)
  ORDER BY m.quarantined_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'sms.pattern_review', 'sms.pattern_review:' || r.id, 'sms_pattern_review', r.id::text, 'SMS pattern review due', 'normal', now() + interval '72 hours', now()
  FROM sms_pattern_reviews r
  WHERE r.status = 'pending' AND r.created_at > now() - interval '30 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'sms.pattern_review:' || r.id AND t.source_gen = '')
  ORDER BY r.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'access.financial_request', 'access.financial_request:' || g.id, 'access_grant', g.id::text, 'Financial access request', 'urgent', now() + interval '1 hour', now()
  FROM admin_access_grants g
  WHERE g.approved_at IS NULL AND g.denied_at IS NULL AND g.revoked_at IS NULL AND g.requested_at > now() - interval '30 days'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'access.financial_request:' || g.id AND t.source_gen = '')
  ORDER BY g.requested_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'leads.contact', 'leads.contact:' || l.id, 'site_lead', l.id::text, 'New website contact message', 'low', now() + interval '72 hours', now()
  FROM site_leads l
  WHERE l.created_at > now() - interval '7 days' AND l.kind = 'contact'
    AND NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'leads.contact:' || l.id AND t.source_gen = '')
  ORDER BY l.created_at LIMIT 500
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  INSERT INTO admin_todos (event_key, dedupe_key, source_gen, source_type, source_id, title, severity, due_at, next_remind_at)
  SELECT 'staff.access_review', 'staff.access_review', v_quarter, 'access_review', v_quarter, 'Quarterly access review due', 'normal', now() + interval '7 days', now()
  WHERE NOT EXISTS (SELECT 1 FROM admin_todos t WHERE t.dedupe_key = 'staff.access_review' AND t.source_gen = v_quarter)
  ON CONFLICT (dedupe_key) WHERE status IN ('open','snoozed') DO NOTHING;

  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM support_tickets s
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'support_ticket' AND s.id = t.source_uuid
    AND (s.status IN ('resolved','closed')
      OR (t.event_key = 'support.ticket_new' AND s.first_response_at IS NOT NULL)
      OR (t.event_key = 'support.unassigned' AND s.assignee_id IS NOT NULL)
      OR (t.event_key = 'support.awaiting_reply' AND s.last_message_from = 'staff')
      OR (t.event_key = 'feedback.new' AND s.board_state <> 'hidden'));
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM client_crashes c
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'client_crash' AND c.id = t.source_uuid AND c.status <> 'new';
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM billing_events b
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'billing_event' AND b.id = t.source_num AND b.outcome <> 'received';
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM sms_tracking_templates_ai m
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'sms_template' AND m.id = t.source_uuid AND m.status <> 'quarantined';
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM sms_pattern_reviews r
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'sms_pattern_review' AND r.id = t.source_uuid AND r.status <> 'pending';
  UPDATE admin_todos t SET status = 'auto_closed', closed_at = now(), close_reason = 'auto', next_remind_at = NULL, updated_at = now()
  FROM admin_access_grants g
  WHERE t.status IN ('open','snoozed') AND t.source_type = 'access_grant' AND g.id = t.source_uuid
    AND (g.approved_at IS NOT NULL OR g.denied_at IS NOT NULL OR g.revoked_at IS NOT NULL);

  UPDATE admin_todos SET status = 'open', snoozed_until = NULL, next_remind_at = now(), updated_at = now()
  WHERE status = 'snoozed' AND snoozed_until <= now();
  UPDATE admin_todos t SET assignee_staff_id = NULL, next_remind_at = now(), updated_at = now()
  FROM admin_staff s
  WHERE t.status IN ('open','snoozed') AND t.assignee_staff_id = s.id AND s.status <> 'active';

  IF EXISTS (SELECT 1 FROM admin_todos WHERE status = 'open' AND next_remind_at <= now())
     OR (extract(minute FROM now()) < 5 AND EXISTS (SELECT 1 FROM admin_notification_deliveries WHERE status = 'queued')) THEN
    PERFORM net.http_post(
      url := 'https://my.buddget.app/api/cron/admin-notify',
      headers := jsonb_build_object('Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')),
      timeout_milliseconds := 55000
    );
    RETURN true;
  END IF;
  RETURN false;
END $function$
;
CREATE OR REPLACE FUNCTION public.admin_todos_mark_notified(p jsonb)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH v AS (
    SELECT (e ->> 'id')::uuid AS id, (e ->> 'remind_count')::smallint AS remind_count, (e ->> 'next_remind_at')::timestamptz AS next_at,
           coalesce((e ->> 'escalated')::boolean, false) AS escalated, coalesce((e ->> 'backup')::boolean, false) AS backup
    FROM jsonb_array_elements(p) e
  ), u AS (
    UPDATE admin_todos t SET
      remind_count = v.remind_count,
      next_remind_at = v.next_at,
      last_notified_at = now(),
      escalated_at = CASE WHEN v.escalated AND t.escalated_at IS NULL THEN now() ELSE t.escalated_at END,
      escalated_count = CASE WHEN v.escalated AND t.escalated_at IS NULL THEN v.remind_count ELSE t.escalated_count END,
      backup_escalated_at = CASE WHEN v.backup AND t.backup_escalated_at IS NULL THEN now() ELSE t.backup_escalated_at END,
      updated_at = now()
    FROM v WHERE t.id = v.id AND t.status = 'open'
    RETURNING 1
  ) SELECT count(*)::int FROM u
$function$
;
CREATE OR REPLACE FUNCTION public.admin_deliveries_mark(p jsonb)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH v AS (
    SELECT (e ->> 'id')::bigint AS id, e ->> 'status' AS status, left(e ->> 'detail', 120) AS detail FROM jsonb_array_elements(p) e
  ), u AS (
    UPDATE admin_notification_deliveries d SET status = v.status, detail = v.detail,
      sent_at = CASE WHEN v.status IN ('sent','digested') THEN now() ELSE d.sent_at END
    FROM v WHERE d.id = v.id
    RETURNING 1
  ) SELECT count(*)::int FROM u
$function$
;
CREATE OR REPLACE FUNCTION public.admin_notify_retention()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM set_config('statement_timeout', '20s', true);
  DELETE FROM admin_notification_deliveries WHERE id IN (
    SELECT id FROM admin_notification_deliveries WHERE created_at < now() - interval '90 days' ORDER BY created_at LIMIT 5000);
  DELETE FROM admin_todos WHERE id IN (
    SELECT id FROM admin_todos WHERE status IN ('done','auto_closed','dismissed') AND closed_at < now() - interval '180 days' ORDER BY closed_at LIMIT 5000);
END $function$
;
CREATE OR REPLACE FUNCTION public.support_sla_hours(p_priority text, p_which text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case p_which
    when 'first' then case p_priority when 'urgent' then 4 when 'high' then 8 when 'low' then 48 else 24 end
    else case p_priority when 'urgent' then 24 when 'high' then 72 when 'low' then 240 else 120 end
  end
$function$
;
CREATE OR REPLACE FUNCTION public.support_transition(p_ticket uuid, p_to text, p_actor_type text, p_actor_user uuid, p_staff uuid)
 RETURNS SETOF support_tickets
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  t public.support_tickets;
  old_status text;
  ok boolean;
  reopening boolean;
  paused int := 0;
begin
  if p_actor_type not in ('user', 'staff', 'system') then raise exception 'invalid_actor'; end if;
  select * into t from public.support_tickets where id = p_ticket for update;
  if not found or (p_actor_type = 'user' and (p_actor_user is null or t.user_id is distinct from p_actor_user)) then
    raise exception 'not_found';
  end if;
  if t.status = p_to then return next t; return; end if;
  old_status := t.status;
  ok := case
    when p_actor_type = 'user' then
      (old_status = 'pending' and p_to = 'open') or (old_status = 'resolved' and p_to = 'open')
      or (old_status in ('open', 'in_progress', 'pending', 'resolved') and p_to = 'closed')
    else
      (old_status = 'open' and p_to in ('in_progress', 'pending', 'resolved', 'closed'))
      or (old_status = 'in_progress' and p_to in ('open', 'pending', 'resolved', 'closed'))
      or (old_status = 'pending' and p_to in ('open', 'in_progress', 'resolved', 'closed'))
      or (old_status = 'resolved' and p_to in ('open', 'in_progress', 'closed'))
      or (old_status = 'closed' and p_to = 'open')
  end;
  if not ok then raise exception 'invalid_transition'; end if;
  reopening := old_status in ('resolved', 'closed') and p_to in ('open', 'in_progress');
  if reopening and p_actor_type = 'user' and t.reopen_count >= 3 then raise exception 'reopen_limit'; end if;
  if old_status = 'pending' and t.sla_paused_at is not null then
    paused := greatest(0, extract(epoch from now() - t.sla_paused_at))::int;
  end if;
  update public.support_tickets s set
    status = p_to,
    resolved_at = case when p_to = 'resolved' then now() when p_to = 'closed' then coalesce(s.resolved_at, now()) else null end,
    closed_by = case when p_to = 'closed' then p_actor_type else null end,
    reopen_count = s.reopen_count + case when reopening then 1 else 0 end,
    sla_started_at = case when reopening then now() else coalesce(s.sla_started_at, s.created_at) end,
    sla_paused_seconds = case when reopening then 0 else s.sla_paused_seconds + paused end,
    sla_paused_at = case when p_to = 'pending' then now() else null end,
    sla_resolution_due = case
      when reopening then now() + make_interval(hours => public.support_sla_hours(s.priority, 'resolution'))
      else s.sla_resolution_due + make_interval(secs => paused) end
  where s.id = p_ticket
  returning * into t;
  insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
  values (p_ticket, case when reopening then 'reopened' else 'status' end, old_status, p_to, p_actor_type, p_staff);
  return next t;
end $function$
;
CREATE OR REPLACE FUNCTION public.support_set_priority(p_ticket uuid, p_priority text, p_staff uuid, p_accept boolean)
 RETURNS SETOF support_tickets
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare t public.support_tickets; old text;
begin
  if p_priority not in ('low', 'normal', 'high', 'urgent') then raise exception 'invalid_priority'; end if;
  select priority into old from public.support_tickets where id = p_ticket for update;
  if not found then raise exception 'not_found'; end if;
  update public.support_tickets s set
    priority = p_priority,
    priority_suggested = case when p_accept or s.priority_suggested = p_priority then null else s.priority_suggested end,
    sla_first_response_due = coalesce(s.sla_started_at, s.created_at) + make_interval(hours => public.support_sla_hours(p_priority, 'first')),
    sla_resolution_due = coalesce(s.sla_started_at, s.created_at) + make_interval(hours => public.support_sla_hours(p_priority, 'resolution'))
                         + make_interval(secs => s.sla_paused_seconds)
  where s.id = p_ticket
  returning * into t;
  if old is distinct from p_priority then
    insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
    values (p_ticket, 'priority', old, p_priority, 'staff', p_staff);
  end if;
  return next t;
end $function$
;
CREATE OR REPLACE FUNCTION public.support_assign(p_ticket uuid, p_target uuid, p_role text, p_actor uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare prev uuid; added uuid := null; n int;
begin
  if p_role not in ('owner', 'collaborator', 'remove') then raise exception 'invalid_role'; end if;
  if p_role <> 'remove' and p_target is not null
     and not exists (select 1 from public.admin_staff where id = p_target and status = 'active') then
    raise exception 'inactive_staff';
  end if;
  select assignee_id into prev from public.support_tickets where id = p_ticket for update;
  if not found then raise exception 'not_found'; end if;
  if p_role = 'owner' then
    if prev is not distinct from p_target then return null; end if;
    update public.support_tickets set assignee_id = p_target where id = p_ticket;
    if p_target is not null then
      delete from public.support_ticket_assignees where ticket_id = p_ticket and staff_id = p_target;
      added := p_target;
    end if;
    if prev is not null then
      insert into public.support_ticket_assignees (ticket_id, staff_id, added_by) values (p_ticket, prev, p_actor) on conflict do nothing;
    end if;
    insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
    values (p_ticket, 'assigned', 'owner:' || coalesce(prev::text, 'none'), 'owner:' || coalesce(p_target::text, 'none'), 'staff', p_actor);
  elsif p_role = 'collaborator' then
    if p_target is null or p_target is not distinct from prev then return null; end if;
    insert into public.support_ticket_assignees (ticket_id, staff_id, added_by) values (p_ticket, p_target, p_actor) on conflict do nothing;
    get diagnostics n = row_count;
    if n > 0 then
      added := p_target;
      insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
      values (p_ticket, 'assigned', null, 'collaborator:' || p_target::text, 'staff', p_actor);
    end if;
  else
    delete from public.support_ticket_assignees where ticket_id = p_ticket and staff_id = p_target;
    get diagnostics n = row_count;
    if n > 0 then
      insert into public.support_ticket_events (ticket_id, kind, from_value, to_value, actor_type, actor_staff_id)
      values (p_ticket, 'assigned', 'collaborator:' || p_target::text, 'none', 'staff', p_actor);
    end if;
  end if;
  return added;
end $function$
;
CREATE OR REPLACE FUNCTION public.support_submit_v2(p_user uuid, p_email text, p_kind text, p_subject text, p_body text, p_area text, p_severity text, p_state text, p_confidence real, p_platform text, p_version text, p_context jsonb, p_suggested text, p_reasons text[])
 RETURNS TABLE(ticket_id uuid, ticket_number bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare t_id uuid; t_no bigint; cat text;
begin
  cat := case p_kind when 'bug' then 'bug' when 'feature' then 'feature' when 'billing' then 'billing' when 'account' then 'account'
                     when 'support' then 'general' else 'other' end;
  insert into public.support_tickets (user_id, requester_email, subject, category, priority, source, kind, area, severity, triage_state,
                               triage_confidence, app_version, platform, context, sla_started_at, sla_first_response_due, sla_resolution_due,
                               priority_suggested, priority_reasons)
  values (p_user, nullif(p_email, ''), left(p_subject, 200), cat, 'normal', 'in_app', p_kind, nullif(p_area, ''), p_severity, p_state,
          p_confidence, nullif(p_version, ''), nullif(p_platform, ''), coalesce(p_context, '{}'::jsonb), now(),
          now() + make_interval(hours => public.support_sla_hours('normal', 'first')),
          now() + make_interval(hours => public.support_sla_hours('normal', 'resolution')),
          case when p_suggested in ('low', 'high', 'urgent') then p_suggested end, coalesce(p_reasons[1:5], '{}'))
  returning support_tickets.id, support_tickets.number into t_id, t_no;
  insert into public.support_ticket_messages (ticket_id, author_type, author_label, body) values (t_id, 'user', 'Customer', left(p_body, 10000));
  insert into public.support_ticket_events (ticket_id, kind, to_value, actor_type) values (t_id, 'created', 'open', 'user');
  return query select t_id, t_no;
end $function$
;
CREATE OR REPLACE FUNCTION public.support_attachment_usage(p_uid uuid)
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'storage', 'pg_temp'
AS $function$
  select coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id = 'support-attachments'
    and o.name collate "C" >= p_uid::text || '/' and o.name collate "C" < p_uid::text || '0'
    and o.created_at > now() - interval '30 days'
$function$
;
CREATE OR REPLACE FUNCTION public.support_reserve_upload(p_uid uuid, p_path text, p_bytes bigint, p_quota bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'storage', 'pg_temp'
AS $function$
declare
  v_used bigint;
begin
  if p_uid is null or p_bytes is null or p_bytes <= 0 or p_quota is null or p_path is null
     or left(p_path, 37) <> p_uid::text || '/' then
    raise exception 'invalid reservation' using errcode = '22023';
  end if;
  -- One quota check at a time per user: a parallel call waits here, then sees the first one's row.
  perform pg_advisory_xact_lock(hashtextextended('support-upload:' || p_uid::text, 0));

  delete from public.support_upload_reservations where user_id = p_uid and expires_at <= now();

  select
    coalesce((
      select sum((o.metadata->>'size')::bigint)
      from storage.objects o
      where o.bucket_id = 'support-attachments'
        and o.name collate "C" >= p_uid::text || '/' and o.name collate "C" < p_uid::text || '0'
        and o.created_at > now() - interval '30 days'
    ), 0)
    + coalesce((
      select sum(r.bytes)
      from public.support_upload_reservations r
      where r.user_id = p_uid
        and r.expires_at > now()
        and not exists (select 1 from storage.objects o where o.bucket_id = 'support-attachments' and o.name = r.path)
    ), 0)
  into v_used;

  if v_used + p_bytes > p_quota then
    return false;
  end if;

  insert into public.support_upload_reservations (path, user_id, bytes, expires_at)
  values (p_path, p_uid, p_bytes, now() + interval '2 hours 5 minutes');
  return true;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.support_release_upload(p_uid uuid, p_path text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'storage', 'pg_temp'
AS $function$
  delete from public.support_upload_reservations r
  where r.path = p_path and r.user_id = p_uid
    and not exists (select 1 from storage.objects o where o.bucket_id = 'support-attachments' and o.name = r.path)
$function$
;
CREATE OR REPLACE FUNCTION public.sms_template_stamp_quarantine()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- Only on entering quarantine: a row that was already quarantined keeps whatever it had.
  IF TG_OP = 'UPDATE' AND OLD.status = 'quarantined' THEN
    RETURN NEW;
  END IF;
  NEW.quarantined_at := now();
  RETURN NEW;
END;
$function$
;
create view public.app_activity_days with (security_invoker=true) as
 SELECT app_analytics_daily.day,
    app_analytics_daily.user_id,
    app_analytics_daily.sessions,
    app_analytics_daily.active_seconds,
    app_analytics_daily.last_event_at
   FROM app_analytics_daily
UNION ALL
 SELECT ((app_analytics_events.created_at AT TIME ZONE 'UTC'::text))::date AS day,
    app_analytics_events.user_id,
    (count(*) FILTER (WHERE (app_analytics_events.event_type = 'session_start'::text)))::integer AS sessions,
    (COALESCE(sum(
        CASE
            WHEN ((app_analytics_events.event_type = 'heartbeat'::text) AND ((app_analytics_events.metadata ->> 'seconds'::text) ~ '^[0-9]+$'::text)) THEN ((app_analytics_events.metadata ->> 'seconds'::text))::integer
            ELSE NULL::integer
        END), (0)::bigint))::integer AS active_seconds,
    max(app_analytics_events.created_at) AS last_event_at
   FROM app_analytics_events
  WHERE (app_analytics_events.user_id IS NOT NULL)
  GROUP BY (((app_analytics_events.created_at AT TIME ZONE 'UTC'::text))::date), app_analytics_events.user_id;
create view public.gate3_preview_monthly as
 WITH sms AS (
         SELECT e.user_id,
            (date_trunc('month'::text, e.created_at))::date AS month,
            count(DISTINCT e.payment_method_id) AS sms_accounts_receiving
           FROM expenses e
          WHERE ((e.sms_log_id IS NOT NULL) AND (e.payment_method_id IS NOT NULL))
          GROUP BY e.user_id, ((date_trunc('month'::text, e.created_at))::date)
        ), sp AS (
         SELECT spark_spend.user_id,
            (date_trunc('month'::text, spark_spend.created_at))::date AS month,
            (sum(spark_spend.sparks))::integer AS sparks_used
           FROM spark_spend
          GROUP BY spark_spend.user_id, ((date_trunc('month'::text, spark_spend.created_at))::date)
        )
 SELECT COALESCE(sms.user_id, sp.user_id) AS user_id,
    COALESCE(sms.month, sp.month) AS month,
    COALESCE(sms.sms_accounts_receiving, (0)::bigint) AS sms_accounts_receiving,
    COALESCE(sp.sparks_used, 0) AS sparks_used,
    (COALESCE(sms.sms_accounts_receiving, (0)::bigint) > 2) AS third_account_receiving,
    (COALESCE(sp.sparks_used, 0) > 0) AS used_sparks
   FROM (sms
     FULL JOIN sp ON (((sp.user_id = sms.user_id) AND (sp.month = sms.month))));
create view public.loyalty_action_days as
 SELECT e.user_id,
    loyalty_local_day(e.updated_at, us.timezone) AS day,
    'expense'::text AS source
   FROM (expenses e
     LEFT JOIN user_settings us ON ((us.user_id = e.user_id)))
  WHERE ((e.deleted_at IS NULL) AND (e.sms_log_id IS NULL) AND (NOT COALESCE(e.is_recurring, false)) AND (e.linked_subscription_id IS NULL))
UNION ALL
 SELECT i.user_id,
    loyalty_local_day(i.updated_at, us.timezone) AS day,
    'income'::text AS source
   FROM (income_events i
     LEFT JOIN user_settings us ON ((us.user_id = i.user_id)))
  WHERE ((i.deleted_at IS NULL) AND (i.sms_log_id IS NULL) AND (i.template_id IS NULL))
UNION ALL
 SELECT s.user_id,
    loyalty_local_day(s.updated_at, us.timezone) AS day,
    'savings'::text AS source
   FROM (savings_transactions s
     LEFT JOIN user_settings us ON ((us.user_id = s.user_id)))
  WHERE ((s.deleted_at IS NULL) AND (s.source IS NULL) AND (NOT COALESCE(s.is_auto_save, false)))
UNION ALL
 SELECT l.user_id,
    loyalty_local_day(l.user_confirmed_at, us.timezone) AS day,
    'sms_confirmed'::text AS source
   FROM (sms_parse_log l
     LEFT JOIN user_settings us ON ((us.user_id = l.user_id)))
  WHERE (l.user_confirmed_at IS NOT NULL);
create view public.sms_ai_today with (security_invoker=true) as
 WITH u AS (
         SELECT d.user_id,
            (date_trunc('day'::text, (now() AT TIME ZONE sms_safe_tz(us.timezone))) AT TIME ZONE sms_safe_tz(us.timezone)) AS day_start
           FROM (( SELECT DISTINCT sms_parse_log.user_id
                   FROM sms_parse_log
                  WHERE (sms_parse_log.received_at >= (now() - '2 days'::interval))) d
             LEFT JOIN user_settings us ON ((us.user_id = d.user_id)))
        )
 SELECT l.user_id,
    (count(*))::integer AS ai_count_today
   FROM (u
     JOIN sms_parse_log l ON (((l.user_id = u.user_id) AND (l.received_at >= u.day_start))))
  WHERE ((l.parsed_ok = true) OR ((l.parse_method = 'ai_new'::text) AND (l.status = 'rejected'::text)))
  GROUP BY l.user_id;
create view public.sms_parse_today with (security_invoker=true) as
 WITH u AS (
         SELECT d.user_id,
            (date_trunc('day'::text, (now() AT TIME ZONE sms_safe_tz(us.timezone))) AT TIME ZONE sms_safe_tz(us.timezone)) AS day_start
           FROM (( SELECT DISTINCT sms_parse_log.user_id
                   FROM sms_parse_log
                  WHERE (sms_parse_log.received_at >= (now() - '2 days'::interval))) d
             LEFT JOIN user_settings us ON ((us.user_id = d.user_id)))
        )
 SELECT l.user_id,
    (count(*))::integer AS parsed_count_today
   FROM (u
     JOIN sms_parse_log l ON (((l.user_id = u.user_id) AND (l.received_at >= u.day_start))))
  WHERE (l.parsed_ok = true)
  GROUP BY l.user_id;
CREATE INDEX idx_recurring_expenses_payment_method ON public.recurring_expenses USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX sms_parse_log_learn_template_idx ON public.sms_parse_log USING btree (learn_template_id) WHERE (learn_template_id IS NOT NULL);
CREATE INDEX idx_expenses_payment_method ON public.expenses USING btree (payment_method_id);
CREATE INDEX idx_income_events_user_received ON public.income_events USING btree (user_id, received_date) WHERE (deleted_at IS NULL);
CREATE UNIQUE INDEX income_events_sms_log_unique_idx ON public.income_events USING btree (sms_log_id) WHERE ((sms_log_id IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX user_entitlements_plan_idx ON public.user_entitlements USING btree (plan_key, status);
CREATE INDEX sms_parse_log_user_received_idx ON public.sms_parse_log USING btree (user_id, received_at DESC);
CREATE INDEX support_tickets_status_idx ON public.support_tickets USING btree (status, priority, created_at DESC);
CREATE INDEX idx_debt_payments_debt ON public.debt_payments USING btree (debt_id, payment_date DESC);
CREATE INDEX sms_parse_log_template_revoked ON public.sms_parse_log USING btree (matched_template_id) WHERE (template_revoked_at IS NOT NULL);
CREATE INDEX idx_expenses_funded_savings_tx_live ON public.expenses USING btree (funded_from_savings_tx_id) WHERE ((funded_from_savings_tx_id IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX idx_income_events_user_updated ON public.income_events USING btree (user_id, updated_at);
CREATE INDEX admin_notif_deliv_staff ON public.admin_notification_deliveries USING btree (staff_id, created_at DESC);
CREATE INDEX income_events_updated_brin ON public.income_events USING brin (updated_at);
CREATE INDEX idx_income_sources_shared_plan ON public.income_sources USING btree (shared_plan_id) WHERE (shared_plan_id IS NOT NULL);
CREATE UNIQUE INDEX loyalty_ledger_earn_once_uidx ON public.loyalty_ledger USING btree (user_id, reason, ref) WHERE ((actor_id IS NULL) AND (ref IS NOT NULL));
CREATE INDEX idx_income_sources_payment_method ON public.income_sources USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX loyalty_accounts_tier_idx ON public.loyalty_accounts USING btree (tier_key);
CREATE UNIQUE INDEX budget_plan_activations_cycle_uidx ON public.budget_plan_activations USING btree (user_id, effective_from) WHERE (deleted_at IS NULL);
CREATE INDEX idx_savings_holdings_live ON public.savings_holdings USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX idx_budget_categories_plan ON public.budget_categories USING btree (plan_id, sort_order);
CREATE INDEX idx_notifications_user_unread ON public.notifications USING btree (user_id, is_read, created_at DESC);
CREATE INDEX user_devices_device_idx ON public.user_devices USING btree (device_id);
CREATE INDEX idx_expenses_linked_debt ON public.expenses USING btree (linked_debt_id) WHERE (linked_debt_id IS NOT NULL);
CREATE INDEX savings_month_summary_pocket_idx ON public.savings_month_summary USING btree (pocket_id) WHERE (pocket_id IS NOT NULL);
CREATE INDEX idx_income_sources_linked_savings ON public.income_sources USING btree (linked_savings_account_id) WHERE (linked_savings_account_id IS NOT NULL);
CREATE INDEX idx_debts_linked_payment_method ON public.debts USING btree (linked_payment_method_id) WHERE (linked_payment_method_id IS NOT NULL);
CREATE INDEX trusted_devices_user_idx ON public.trusted_devices USING btree (user_id);
CREATE INDEX budget_plan_activations_user_idx ON public.budget_plan_activations USING btree (user_id, effective_from DESC);
CREATE UNIQUE INDEX waitlist_signups_email_key ON public.waitlist_signups USING btree (email);
CREATE INDEX savings_month_summary_due_idx ON public.savings_month_summary USING btree (auto_apply_at) WHERE (status = 'proposed'::text);
CREATE UNIQUE INDEX idx_sms_templates_sender_pattern ON public.sms_tracking_templates_ai USING btree (sender, md5(regex_pattern));
CREATE INDEX api_rate_limits_cleanup_idx ON public.api_rate_limits USING btree (window_start);
CREATE INDEX sms_pattern_reviews_pending_idx ON public.sms_pattern_reviews USING btree (created_at) WHERE (status = 'pending'::text);
CREATE INDEX idx_sms_templates_user_sender ON public.sms_tracking_templates_ai USING btree (user_id, sender) WHERE (ai_enabled = true);
CREATE INDEX support_tickets_feedback_hidden ON public.support_tickets USING btree (created_at) WHERE ((category = 'feature'::text) AND (board_state = 'hidden'::text) AND (status = ANY (ARRAY['open'::text, 'pending'::text])));
CREATE INDEX idx_debts_live ON public.debts USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX paywall_views_user_idx ON public.paywall_views USING btree (user_id);
CREATE INDEX profiles_display_name_trgm_idx ON public.profiles USING gin (display_name gin_trgm_ops);
CREATE INDEX idx_budget_subcategories_category ON public.budget_subcategories USING btree (category_id, sort_order);
CREATE INDEX support_tickets_unassigned_open ON public.support_tickets USING btree (created_at) WHERE ((assignee_id IS NULL) AND (status = ANY (ARRAY['open'::text, 'pending'::text])));
CREATE INDEX sms_stats_outbox_user_idx ON public.sms_stats_outbox USING btree (user_id);
CREATE INDEX idx_income_events_pm ON public.income_events USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX admin_user_notes_user_idx ON public.admin_user_notes USING btree (user_id, created_at DESC);
CREATE INDEX sms_template_hard_signals_user_idx ON public.sms_template_hard_signals USING btree (user_id);
CREATE INDEX support_tickets_duplicate_of_idx ON public.support_tickets USING btree (duplicate_of);
CREATE UNIQUE INDEX spark_allowances_reward_ref_uidx ON public.spark_allowances USING btree (user_id, ref) WHERE (kind = 'reward'::text);
CREATE INDEX ai_reservations_user_idx ON public.ai_reservations USING btree (user_id, created_at DESC);
CREATE INDEX pro_promo_grants_referral_idx ON public.pro_promo_grants USING btree (referral_id) WHERE (referral_id IS NOT NULL);
CREATE INDEX app_analytics_events_created_brin ON public.app_analytics_events USING brin (created_at);
CREATE INDEX idx_income_sources_live ON public.income_sources USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX merchant_category_votes_user_idx ON public.merchant_category_votes USING btree (user_id);
CREATE INDEX integration_outbox_ticket_id_idx ON public.integration_outbox USING btree (ticket_id);
CREATE INDEX ai_usage_events_user_cover_idx ON public.ai_usage_events USING btree (user_id, created_at DESC) INCLUDE (feature, units, cost_usd_micro, credits_exempt);
CREATE INDEX admin_todos_snoozed ON public.admin_todos USING btree (snoozed_until) WHERE (status = 'snoozed'::text);
CREATE INDEX balance_views_user_idx ON public.balance_views USING btree (user_id, viewed_at);
CREATE INDEX push_tokens_device_idx ON public.push_tokens USING btree (user_id, device_id) WHERE (device_id IS NOT NULL);
CREATE INDEX sms_parse_log_processing_idx ON public.sms_parse_log USING btree (status) WHERE (status = 'processing'::text);
CREATE UNIQUE INDEX user_devices_install_key_idx ON public.user_devices USING btree (user_id, install_key) WHERE ((revoked_at IS NULL) AND (install_key IS NOT NULL));
CREATE INDEX idx_sms_parse_log_income ON public.sms_parse_log USING btree (income_id) WHERE (income_id IS NOT NULL);
CREATE INDEX admin_todos_list ON public.admin_todos USING btree (status, created_at DESC, id);
CREATE INDEX idx_payment_methods_user ON public.payment_methods USING btree (user_id);
CREATE INDEX sms_parse_log_user_reference_idx ON public.sms_parse_log USING btree (user_id, reference_hash) WHERE (reference_hash IS NOT NULL);
CREATE INDEX user_entitlements_granted_by_idx ON public.user_entitlements USING btree (granted_by);
CREATE INDEX sms_parse_log_time_dedup_idx ON public.sms_parse_log USING btree (user_id, amount, currency, created_at DESC) WHERE ((parsed_ok = true) AND (is_duplicate = false));
CREATE INDEX admin_access_grants_target_idx ON public.admin_access_grants USING btree (target_user_id, requested_at DESC);
CREATE INDEX idx_debts_user_type ON public.debts USING btree (user_id, debt_type);
CREATE INDEX email_log_key_status_idx ON public.email_log USING btree (template_key, status, created_at DESC);
CREATE INDEX idx_savings_transactions_user_updated ON public.savings_transactions USING btree (user_id, updated_at);
CREATE INDEX buddgy_memories_user_idx ON public.buddgy_memories USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX idx_account_adjustments_pm_fk ON public.account_adjustments USING btree (payment_method_id);
CREATE INDEX idx_sms_parse_log_pm ON public.sms_parse_log USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX waitlist_signups_referral_open_idx ON public.waitlist_signups USING btree (created_at) WHERE ((referral_status IS NULL) AND ((referred_by IS NOT NULL) OR (app_invite_code IS NOT NULL)));
CREATE INDEX billing_events_received ON public.billing_events USING btree (received_at) WHERE (outcome = 'received'::text);
CREATE INDEX idx_sms_corrections_source_template ON public.sms_corrections USING btree (source_template_id) WHERE (source_template_id IS NOT NULL);
CREATE INDEX idx_sms_templates_promoted ON public.sms_tracking_templates_ai USING btree (sender, tier) WHERE (tier = 'promoted'::text);
CREATE INDEX sms_templates_quarantined_idx ON public.sms_tracking_templates_ai USING btree (quarantined_at) WHERE (status = 'quarantined'::text);
CREATE INDEX referrals_inviter_net_idx ON public.referrals USING btree (inviter_id, invitee_net, created_at) WHERE (invitee_net IS NOT NULL);
CREATE INDEX idx_savings_accounts_user ON public.savings_accounts USING btree (user_id);
CREATE INDEX spark_purchases_user_at_idx ON public.spark_purchases USING btree (user_id, purchased_at DESC);
CREATE INDEX idx_sms_templates_merged_into ON public.sms_tracking_templates_ai USING btree (merged_into) WHERE (merged_into IS NOT NULL);
CREATE INDEX user_milestones_milestone_idx ON public.user_milestones USING btree (milestone, first_at);
CREATE INDEX admin_staff_role_idx ON public.admin_staff USING btree (role_key);
CREATE INDEX advisor_free_uses_user_idx ON public.advisor_free_uses USING btree (user_id, used_at);
CREATE INDEX support_tickets_stale_resolved_idx ON public.support_tickets USING btree (resolved_at) WHERE (status = 'resolved'::text);
CREATE INDEX idx_recurring_debt_payments_payment_method ON public.recurring_debt_payments USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX idx_payment_methods_live ON public.payment_methods USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE UNIQUE INDEX plans_single_default ON public.plans USING btree ((true)) WHERE is_default;
CREATE INDEX receipts_user_id_idx ON public.receipts USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX sms_parse_log_paired_log_idx ON public.sms_parse_log USING btree (paired_log_id) WHERE (paired_log_id IS NOT NULL);
CREATE INDEX idx_recurring_savings_deposits_live ON public.recurring_savings_deposits USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX waitlist_signups_created_idx ON public.waitlist_signups USING btree (created_at DESC, id DESC);
CREATE INDEX idx_account_adjustments_pm ON public.account_adjustments USING btree (user_id, payment_method_id) WHERE (deleted_at IS NULL);
CREATE INDEX pro_promo_grants_user_idx ON public.pro_promo_grants USING btree (user_id, created_at DESC);
CREATE INDEX support_ticket_assignees_added_by_idx ON public.support_ticket_assignees USING btree (added_by) WHERE (added_by IS NOT NULL);
CREATE INDEX support_tickets_triage_idx ON public.support_tickets USING btree (triage_state, created_at DESC) WHERE (triage_state = ANY (ARRAY['new'::text, 'needs_human'::text]));
CREATE INDEX idx_goals_user_status ON public.goals USING btree (user_id, status, priority);
CREATE INDEX idx_debt_payments_debt_live ON public.debt_payments USING btree (debt_id) WHERE (deleted_at IS NULL);
CREATE INDEX spark_purchases_user_idx ON public.spark_purchases USING btree (user_id) WHERE (refunded_at IS NULL);
CREATE INDEX admin_access_grants_lookup_idx ON public.admin_access_grants USING btree (staff_id, target_user_id, scope, expires_at DESC);
CREATE UNIQUE INDEX sms_parse_log_hash_unique_idx ON public.sms_parse_log USING btree (user_id, sms_hash) WHERE (is_duplicate = false);
CREATE INDEX admin_sessions_user_idx ON public.admin_sessions USING btree (user_id, created_at DESC);
CREATE INDEX planner_answers_user_live ON public.planner_answers USING btree (user_id, id) WHERE (deleted_at IS NULL);
CREATE INDEX admin_access_grants_pending_idx ON public.admin_access_grants USING btree (requested_at DESC) WHERE ((approved_at IS NULL) AND (denied_at IS NULL) AND (revoked_at IS NULL));
CREATE UNIQUE INDEX uq_savings_parts_goal_home ON public.savings_accounts USING btree (goal_id, held_in_payment_method_id) WHERE ((goal_id IS NOT NULL) AND (held_in_payment_method_id IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX support_ticket_events_staff_idx ON public.support_ticket_events USING btree (actor_staff_id) WHERE (actor_staff_id IS NOT NULL);
CREATE INDEX idx_subscriptions_linked_recurring_live ON public.subscriptions USING btree (linked_recurring_expense_id) WHERE ((linked_recurring_expense_id IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX sms_templates_tier_status_idx ON public.sms_tracking_templates_ai USING btree (tier, status) WHERE (merged_into IS NULL);
CREATE INDEX ai_credit_resets_user_idx ON public.ai_credit_resets USING btree (user_id, scope, created_at DESC);
CREATE INDEX admin_todos_due_remind ON public.admin_todos USING btree (next_remind_at) WHERE (status = 'open'::text);
CREATE INDEX sms_parse_log_user_hash_idx ON public.sms_parse_log USING btree (user_id, sms_hash) WHERE (sms_hash IS NOT NULL);
CREATE INDEX savings_transactions_pair_id_idx ON public.savings_transactions USING btree (pair_id) WHERE (pair_id IS NOT NULL);
CREATE INDEX support_tickets_user_recent_idx ON public.support_tickets USING btree (user_id, last_message_at DESC NULLS LAST);
CREATE INDEX sms_parse_log_raw_purge_idx ON public.sms_parse_log USING btree (received_at) WHERE (raw_body IS NOT NULL);
CREATE INDEX admin_biometric_devices_user_idx ON public.admin_biometric_devices USING btree (user_id);
CREATE INDEX app_analytics_events_user_id_created_at_idx ON public.app_analytics_events USING btree (user_id, created_at DESC);
CREATE INDEX admin_audit_log_created_idx ON public.admin_audit_log USING btree (created_at DESC);
CREATE INDEX card_credit_rules_card_idx ON public.card_credit_rules USING btree (card_payment_method_id);
CREATE INDEX ai_reservations_turn_idx ON public.ai_reservations USING btree (user_id, turn_id) WHERE (turn_id IS NOT NULL);
CREATE INDEX idx_debt_payments_payment_method ON public.debt_payments USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX sms_template_signals_pending_idx ON public.sms_template_signals USING btree (template_id) WHERE (verdict IS NULL);
CREATE INDEX idx_savings_accounts_held_in ON public.savings_accounts USING btree (held_in_payment_method_id) WHERE (held_in_payment_method_id IS NOT NULL);
CREATE INDEX sms_template_signals_user_day_idx ON public.sms_template_signals USING btree (user_id, created_at DESC);
CREATE INDEX goal_allocation_runs_user_idx ON public.goal_allocation_runs USING btree (user_id);
CREATE INDEX profiles_active_budget_plan_idx ON public.profiles USING btree (active_budget_plan_id) WHERE (active_budget_plan_id IS NOT NULL);
CREATE INDEX idx_recurring_savings_deposits_user ON public.recurring_savings_deposits USING btree (user_id);
CREATE INDEX referrals_net_retention_idx ON public.referrals USING btree (created_at) WHERE (invitee_net IS NOT NULL);
CREATE INDEX idx_recurring_savings_deposits_account ON public.recurring_savings_deposits USING btree (account_id);
CREATE INDEX idx_recurring_expenses_live ON public.recurring_expenses USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX idx_budget_categories_live ON public.budget_categories USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX idx_debts_cc_lookup ON public.debts USING btree (user_id, debt_type, status) WHERE (deleted_at IS NULL);
CREATE UNIQUE INDEX sms_parse_log_same_capture_idx ON public.sms_parse_log USING btree (user_id, body_hash, captured_at) WHERE ((is_duplicate = false) AND (body_hash IS NOT NULL) AND (captured_at IS NOT NULL));
CREATE INDEX idx_goals_live ON public.goals USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX referrals_inviter_idx ON public.referrals USING btree (inviter_id, created_at DESC) WHERE (inviter_id IS NOT NULL);
CREATE INDEX admin_trusted_devices_user_idx ON public.admin_trusted_devices USING btree (user_id, expires_at);
CREATE INDEX spark_allowances_open_idx ON public.spark_allowances USING btree (user_id, period_end);
CREATE INDEX sms_parse_log_savings_tx_idx ON public.sms_parse_log USING btree (savings_transaction_id) WHERE (savings_transaction_id IS NOT NULL);
CREATE UNIQUE INDEX trial_claims_user_uidx ON public.trial_claims USING btree (user_id) WHERE (user_id IS NOT NULL);
CREATE INDEX idx_balance_reports_pm ON public.account_balance_reports USING btree (payment_method_id);
CREATE INDEX idx_recurring_debt_payments_live ON public.recurring_debt_payments USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE UNIQUE INDEX sms_template_signals_dedupe_idx ON public.sms_template_signals USING btree (template_id, sms_log_id, signal_kind) WHERE (sms_log_id IS NOT NULL);
CREATE INDEX budget_plan_activations_plan_idx ON public.budget_plan_activations USING btree (plan_id);
CREATE INDEX pro_promo_grants_banked_idx ON public.pro_promo_grants USING btree (user_id) WHERE ((started_at IS NULL) AND (revoked_at IS NULL));
CREATE INDEX admin_todos_closed_by ON public.admin_todos USING btree (closed_by);
CREATE INDEX idx_debt_payments_user_updated ON public.debt_payments USING btree (user_id, updated_at);
CREATE INDEX idx_debt_payments_funded_savings_tx_live ON public.debt_payments USING btree (funded_from_savings_tx_id) WHERE ((funded_from_savings_tx_id IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX admin_audit_log_actor_idx ON public.admin_audit_log USING btree (actor_id, created_at DESC);
CREATE UNIQUE INDEX expenses_matched_sms_log_key ON public.expenses USING btree (matched_sms_log_id) WHERE (matched_sms_log_id IS NOT NULL);
CREATE INDEX idx_income_events_template ON public.income_events USING btree (template_id) WHERE (template_id IS NOT NULL);
CREATE INDEX debts_default_payment_method_id_idx ON public.debts USING btree (default_payment_method_id) WHERE (default_payment_method_id IS NOT NULL);
CREATE UNIQUE INDEX admin_staff_single_owner ON public.admin_staff USING btree ((true)) WHERE (role_key = 'owner'::text);
CREATE INDEX support_ticket_events_ticket_idx ON public.support_ticket_events USING btree (ticket_id, created_at);
CREATE INDEX support_ticket_messages_author_staff_id_idx ON public.support_ticket_messages USING btree (author_staff_id);
CREATE INDEX idx_budget_subcategories_live ON public.budget_subcategories USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX income_events_retracted_by_sms_log_idx ON public.income_events USING btree (retracted_by_sms_log_id) WHERE (retracted_by_sms_log_id IS NOT NULL);
CREATE INDEX payment_methods_pays_from_idx ON public.payment_methods USING btree (pays_from_payment_method_id) WHERE (pays_from_payment_method_id IS NOT NULL);
CREATE INDEX feature_flags_updated_by_idx ON public.feature_flags USING btree (updated_by);
CREATE INDEX ai_usage_events_chat_id_idx ON public.ai_usage_events USING btree (chat_id);
CREATE INDEX support_tickets_assignee_idx ON public.support_tickets USING btree (assignee_id);
CREATE INDEX support_upload_reservations_user_expires_idx ON public.support_upload_reservations USING btree (user_id, expires_at);
CREATE INDEX sms_ingest_tokens_user_idx ON public.sms_ingest_tokens USING btree (user_id);
CREATE INDEX idx_expenses_receipt ON public.expenses USING btree (receipt_id) WHERE (receipt_id IS NOT NULL);
CREATE INDEX feedback_votes_user_idx ON public.feedback_votes USING btree (user_id);
CREATE UNIQUE INDEX debt_payments_sms_log_unique_idx ON public.debt_payments USING btree (sms_log_id) WHERE ((sms_log_id IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX account_adjustments_anchor_idx ON public.account_adjustments USING btree (payment_method_id, occurred_at) WHERE ((anchor_balance IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX admin_notify_routes_updated_by ON public.admin_notify_routes USING btree (updated_by);
CREATE INDEX ai_chats_user_started_idx ON public.ai_chats USING btree (user_id, started_at DESC);
CREATE INDEX planner_answers_user_updated ON public.planner_answers USING btree (user_id, updated_at);
CREATE INDEX ai_turns_open_idx ON public.ai_turns USING btree (user_id) WHERE (state = 'open'::text);
CREATE INDEX sms_parse_log_matched_template_idx ON public.sms_parse_log USING btree (matched_template_id) WHERE (matched_template_id IS NOT NULL);
CREATE UNIQUE INDEX income_events_template_occurrence_uniq ON public.income_events USING btree (template_id, occurrence_date) WHERE ((deleted_at IS NULL) AND (template_id IS NOT NULL) AND (occurrence_date IS NOT NULL));
CREATE INDEX spark_spend_allowance_idx ON public.spark_spend USING btree (allowance_id) WHERE (allowance_id IS NOT NULL);
CREATE INDEX profiles_name_trgm_idx ON public.profiles USING gin (name gin_trgm_ops);
CREATE INDEX sms_parse_log_device_idx ON public.sms_parse_log USING btree (user_id, device_id, received_at DESC) WHERE (device_id IS NOT NULL);
CREATE INDEX idx_expenses_refund_sms_log ON public.expenses USING btree (refund_sms_log_id) WHERE (refund_sms_log_id IS NOT NULL);
CREATE INDEX idx_budget_plans_user ON public.budget_plans USING btree (user_id);
CREATE INDEX idx_recurring_debt_payments_user ON public.recurring_debt_payments USING btree (user_id);
CREATE UNIQUE INDEX uq_savings_parts_ms_home ON public.savings_accounts USING btree (user_id, held_in_payment_method_id) WHERE (is_monthly_savings AND (deleted_at IS NULL));
CREATE INDEX client_crashes_user_idx ON public.client_crashes USING btree (user_id) WHERE (user_id IS NOT NULL);
CREATE INDEX idx_budget_subcategories_user ON public.budget_subcategories USING btree (user_id);
CREATE UNIQUE INDEX payment_methods_provisional_identity ON public.payment_methods USING btree (user_id, lower(name), currency) WHERE (provisional AND (deleted_at IS NULL));
CREATE INDEX support_tickets_board_idx ON public.support_tickets USING btree (votes DESC) WHERE (board_state <> 'hidden'::text);
CREATE INDEX admin_notify_routes_role ON public.admin_notify_routes USING btree (role_key);
CREATE INDEX sms_parse_log_received_idx ON public.sms_parse_log USING btree (received_at DESC);
CREATE INDEX email_log_provider_idx ON public.email_log USING btree (provider_message_id) WHERE (provider_message_id IS NOT NULL);
CREATE INDEX support_tickets_needs_reply_idx ON public.support_tickets USING btree (last_message_at) WHERE ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'pending'::text])) AND (last_message_from = 'user'::text));
CREATE INDEX sms_parse_log_masked_body_hash ON public.sms_parse_log USING hash (masked_body) WHERE (masked_body IS NOT NULL);
CREATE UNIQUE INDEX uq_balance_reports_sms ON public.account_balance_reports USING btree (sms_parse_log_id) WHERE (sms_parse_log_id IS NOT NULL);
CREATE INDEX idx_savings_accounts_live ON public.savings_accounts USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX referrals_held_idx ON public.referrals USING btree (id) WHERE ((status = 'activated'::text) AND (reason = 'awaiting_native'::text));
CREATE INDEX app_analytics_daily_user_id_idx ON public.app_analytics_daily USING btree (user_id);
CREATE UNIQUE INDEX loyalty_events_once_uidx ON public.loyalty_events USING btree (user_id, kind, period_key) WHERE (kind = ANY (ARRAY['week_kept'::text, 'week_frozen'::text, 'budget_set'::text, 'month_tracked'::text, 'founder_granted'::text]));
CREATE INDEX sms_parse_log_confirmed_brin ON public.sms_parse_log USING brin (user_confirmed_at);
CREATE UNIQUE INDEX sms_ingest_tokens_token_hash_key ON public.sms_ingest_tokens USING btree (token_hash);
CREATE INDEX idx_expenses_to_pm ON public.expenses USING btree (to_payment_method_id) WHERE (to_payment_method_id IS NOT NULL);
CREATE INDEX support_tickets_suggested_idx ON public.support_tickets USING btree (created_at DESC) WHERE (priority_suggested IS NOT NULL);
CREATE INDEX email_log_created_idx ON public.email_log USING btree (created_at DESC);
CREATE INDEX platform_settings_updated_by_idx ON public.platform_settings USING btree (updated_by);
CREATE UNIQUE INDEX waitlist_signups_share_code_key ON public.waitlist_signups USING btree (share_code);
CREATE INDEX sms_corpus_sender_idx ON public.sms_corpus USING btree (sender_key, last_seen DESC);
CREATE INDEX idx_sms_templates_sender ON public.sms_tracking_templates_ai USING btree (sender);
CREATE INDEX idx_savings_holdings_user ON public.savings_holdings USING btree (user_id);
CREATE INDEX idx_expenses_linked_debt_payment ON public.expenses USING btree (linked_debt_payment_id) WHERE (linked_debt_payment_id IS NOT NULL);
CREATE INDEX support_tickets_new_unanswered ON public.support_tickets USING btree (created_at) WHERE ((first_response_at IS NULL) AND (status = ANY (ARRAY['open'::text, 'pending'::text])));
CREATE INDEX idx_savings_tx_pm ON public.savings_transactions USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX idx_income_events_live_user_id ON public.income_events USING btree (user_id, id) WHERE (deleted_at IS NULL);
CREATE INDEX billing_events_user_at_idx ON public.billing_events USING btree (user_id, event_at DESC) WHERE (user_id IS NOT NULL);
CREATE INDEX email_log_user_idx ON public.email_log USING btree (user_id);
CREATE INDEX idx_debt_payments_live ON public.debt_payments USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX admin_todos_assignee ON public.admin_todos USING btree (assignee_staff_id, created_at DESC) WHERE (status = ANY (ARRAY['open'::text, 'snoozed'::text]));
CREATE INDEX waitlist_signups_referred_by_idx ON public.waitlist_signups USING btree (referred_by) WHERE (referred_by IS NOT NULL);
CREATE INDEX sms_parse_log_user_tail ON public.sms_parse_log USING btree (user_id, account_last4) WHERE (account_last4 IS NOT NULL);
CREATE INDEX admin_todos_open_source ON public.admin_todos USING btree (source_type, event_key) WHERE (status = ANY (ARRAY['open'::text, 'snoozed'::text]));
CREATE INDEX support_ticket_messages_ticket_idx ON public.support_ticket_messages USING btree (ticket_id, created_at);
CREATE INDEX referrals_device_idx ON public.referrals USING btree (device_id) WHERE (device_id IS NOT NULL);
CREATE INDEX client_crashes_new_idx ON public.client_crashes USING btree (last_seen) WHERE (status = 'new'::text);
CREATE UNIQUE INDEX email_templates_one_published ON public.email_templates USING btree (key, locale) WHERE (status = 'published'::text);
CREATE INDEX idx_sms_corrections_source_signal ON public.sms_corrections USING btree (source_signal_id) WHERE (source_signal_id IS NOT NULL);
CREATE INDEX trial_claims_day_idx ON public.trial_claims USING btree (claimed_at);
CREATE INDEX idx_expenses_user_date ON public.expenses USING btree (user_id, expense_date DESC);
CREATE INDEX idx_debts_linked_credit_card_debt ON public.debts USING btree (linked_credit_card_debt_id) WHERE (linked_credit_card_debt_id IS NOT NULL);
CREATE INDEX admin_notif_deliv_created ON public.admin_notification_deliveries USING btree (created_at);
CREATE INDEX admin_access_grants_approved_by_idx ON public.admin_access_grants USING btree (approved_by);
CREATE UNIQUE INDEX user_devices_one_main_idx ON public.user_devices USING btree (user_id) WHERE (is_main AND (revoked_at IS NULL));
CREATE INDEX sms_parse_log_format_key ON public.sms_parse_log USING btree (format_key) WHERE (format_key IS NOT NULL);
CREATE INDEX idx_savings_transactions_account ON public.savings_transactions USING btree (account_id, transaction_date DESC);
CREATE INDEX sms_parse_log_merchant_norm_idx ON public.sms_parse_log USING btree (user_id, merchant_normalized) WHERE ((merchant_normalized IS NOT NULL) AND (parsed_ok = true));
CREATE INDEX idx_expenses_subscription ON public.expenses USING btree (linked_subscription_id);
CREATE INDEX idx_subscriptions_user_status ON public.subscriptions USING btree (user_id, status);
CREATE INDEX idx_income_sources_user_created ON public.income_sources USING btree (user_id, created_at DESC);
CREATE INDEX idx_recurring_debt_payments_debt ON public.recurring_debt_payments USING btree (debt_id);
CREATE INDEX sms_template_users_user_idx ON public.sms_template_users USING btree (user_id);
CREATE INDEX savings_transactions_updated_brin ON public.savings_transactions USING brin (updated_at);
CREATE INDEX idx_income_events_savings ON public.income_events USING btree (linked_savings_account_id) WHERE (linked_savings_account_id IS NOT NULL);
CREATE UNIQUE INDEX referrals_invitee_mailbox_key ON public.referrals USING btree (invitee_mailbox) WHERE (invitee_mailbox IS NOT NULL);
CREATE UNIQUE INDEX ai_price_book_current ON public.ai_price_book USING btree (model) WHERE (effective_to IS NULL);
CREATE INDEX admin_todos_closed_at ON public.admin_todos USING btree (closed_at) WHERE (status = ANY (ARRAY['done'::text, 'auto_closed'::text, 'dismissed'::text]));
CREATE UNIQUE INDEX notifications_user_dedupe_uq ON public.notifications USING btree (user_id, dedupe_key) WHERE (dedupe_key IS NOT NULL);
CREATE INDEX savings_accounts_linked_pm_idx ON public.savings_accounts USING btree (linked_payment_method_id) WHERE (linked_payment_method_id IS NOT NULL);
CREATE INDEX sms_corrections_shape_idx ON public.sms_corrections USING btree (body_shape_key) WHERE (revoked_at IS NULL);
CREATE INDEX spark_spend_purchase_idx ON public.spark_spend USING btree (purchase_id) WHERE (purchase_id IS NOT NULL);
CREATE UNIQUE INDEX uq_savings_tx_idempotency ON public.savings_transactions USING btree (user_id, account_id, idempotency_key) WHERE ((idempotency_key IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX ai_usage_events_chat_created_idx ON public.ai_usage_events USING btree (created_at) INCLUDE (model, status) WHERE (feature = ANY (ARRAY['chat'::text, 'chat_hop'::text]));
CREATE INDEX sms_parse_log_discard_requested_idx ON public.sms_parse_log USING btree (discard_requested_at) WHERE (discard_requested_at IS NOT NULL);
CREATE INDEX idx_receipts_payment_method ON public.receipts USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX admin_financial_exclusions_excluded_by_idx ON public.admin_financial_exclusions USING btree (excluded_by);
CREATE INDEX client_crashes_last_seen_idx ON public.client_crashes USING btree (last_seen DESC);
CREATE INDEX admin_todos_created_by ON public.admin_todos USING btree (created_by);
CREATE INDEX idx_payment_methods_parent ON public.payment_methods USING btree (parent_id) WHERE (parent_id IS NOT NULL);
CREATE UNIQUE INDEX user_entitlements_store_txn_uidx ON public.user_entitlements USING btree (store_original_txn) WHERE (store_original_txn IS NOT NULL);
CREATE INDEX budget_feedback_plan_id_idx ON public.budget_feedback USING btree (plan_id);
CREATE INDEX idx_receipts_user_updated ON public.receipts USING btree (user_id, updated_at);
CREATE INDEX idx_sms_parse_log_pairing ON public.sms_parse_log USING btree (user_id, received_at) WHERE (paired_log_id IS NULL);
CREATE INDEX idx_budget_plans_live ON public.budget_plans USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX sms_ingest_tokens_user_device_idx ON public.sms_ingest_tokens USING btree (user_id, device_id) WHERE (is_active = true);
CREATE INDEX loyalty_ledger_actor_id_idx ON public.loyalty_ledger USING btree (actor_id);
CREATE INDEX sms_parse_log_shape_key ON public.sms_parse_log USING btree (shape_key) WHERE (shape_key IS NOT NULL);
CREATE INDEX ai_reservations_chat_id_idx ON public.ai_reservations USING btree (chat_id);
CREATE UNIQUE INDEX expenses_sms_log_unique_idx ON public.expenses USING btree (sms_log_id, ((description = 'Transfer fee'::text))) WHERE ((sms_log_id IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX biometric_devices_user_id_idx ON public.biometric_devices USING btree (user_id);
CREATE INDEX paywall_views_day_idx ON public.paywall_views USING btree (viewed_at);
CREATE INDEX support_ticket_assignees_staff_idx ON public.support_ticket_assignees USING btree (staff_id);
CREATE INDEX ai_model_alerts_date_idx ON public.ai_model_alerts USING btree (alert_date DESC);
CREATE INDEX idx_expenses_user_updated ON public.expenses USING btree (user_id, updated_at);
CREATE UNIQUE INDEX sms_template_signals_null_tpl_dedupe_idx ON public.sms_template_signals USING btree (sms_log_id, signal_kind) WHERE ((template_id IS NULL) AND (sms_log_id IS NOT NULL));
CREATE INDEX integration_outbox_due_idx ON public.integration_outbox USING btree (next_attempt_at) WHERE (status = ANY (ARRAY['pending'::text, 'failed'::text]));
CREATE INDEX idx_subscriptions_live ON public.subscriptions USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX loyalty_ledger_user_idx ON public.loyalty_ledger USING btree (user_id, created_at DESC);
CREATE UNIQUE INDEX admin_todos_open_dedupe ON public.admin_todos USING btree (dedupe_key) WHERE (status = ANY (ARRAY['open'::text, 'snoozed'::text]));
CREATE INDEX idx_recurring_expenses_user ON public.recurring_expenses USING btree (user_id);
CREATE INDEX idx_sms_templates_match_count ON public.sms_tracking_templates_ai USING btree (user_id, match_count DESC);
CREATE INDEX idx_budget_categories_user ON public.budget_categories USING btree (user_id);
CREATE INDEX idx_sms_parse_log_expense ON public.sms_parse_log USING btree (expense_id) WHERE (expense_id IS NOT NULL);
CREATE INDEX support_tickets_linear_idx ON public.support_tickets USING btree (linear_issue_id) WHERE (linear_issue_id IS NOT NULL);
CREATE INDEX idx_subscriptions_payment_method ON public.subscriptions USING btree (payment_method_id) WHERE (payment_method_id IS NOT NULL);
CREATE INDEX profiles_default_carry_pocket_idx ON public.profiles USING btree (default_carry_pocket_id) WHERE (default_carry_pocket_id IS NOT NULL);
CREATE INDEX sms_parse_log_debt_payment_idx ON public.sms_parse_log USING btree (debt_payment_id) WHERE (debt_payment_id IS NOT NULL);
CREATE INDEX email_suppressions_expires_idx ON public.email_suppressions USING btree (expires_at);
CREATE INDEX expenses_updated_brin ON public.expenses USING brin (updated_at);
CREATE INDEX idx_recurring_expenses_subscription ON public.recurring_expenses USING btree (linked_subscription_id);
CREATE INDEX merchant_category_votes_key_cat_idx ON public.merchant_category_votes USING btree (merchant_key, category);
CREATE INDEX ai_usage_events_turn_idx ON public.ai_usage_events USING btree (user_id, turn_id) WHERE (turn_id IS NOT NULL);
CREATE UNIQUE INDEX email_templates_one_draft ON public.email_templates USING btree (key, locale) WHERE (status = 'draft'::text);
CREATE INDEX loyalty_accounts_lifetime_idx ON public.loyalty_accounts USING btree (lifetime_points);
CREATE INDEX idx_expenses_live_user_id ON public.expenses USING btree (user_id, id) WHERE (deleted_at IS NULL);
CREATE INDEX sms_parse_log_user_body_idx ON public.sms_parse_log USING btree (user_id, body_hash, received_at) WHERE (body_hash IS NOT NULL);
CREATE UNIQUE INDEX site_leads_waitlist_email_key ON public.site_leads USING btree (lower(email)) WHERE (kind = 'waitlist'::text);
CREATE INDEX spark_spend_user_idx ON public.spark_spend USING btree (user_id, created_at);
CREATE INDEX idx_balance_reports_latest ON public.account_balance_reports USING btree (user_id, payment_method_id, reported_at DESC);
CREATE INDEX expenses_retracted_by_sms_log_idx ON public.expenses USING btree (retracted_by_sms_log_id) WHERE (retracted_by_sms_log_id IS NOT NULL);
CREATE INDEX idx_income_sources_linked_debt ON public.income_sources USING btree (linked_debt_id) WHERE (linked_debt_id IS NOT NULL);
CREATE INDEX admin_staff_invited_by_idx ON public.admin_staff USING btree (invited_by);
CREATE INDEX idx_debts_principal_payment_method ON public.debts USING btree (principal_payment_method_id) WHERE (principal_payment_method_id IS NOT NULL);
CREATE INDEX savings_accounts_goal_id_idx ON public.savings_accounts USING btree (goal_id) WHERE (goal_id IS NOT NULL);
CREATE INDEX admin_todos_dedupe_gen ON public.admin_todos USING btree (dedupe_key, source_gen);
CREATE INDEX sms_parse_log_zero_variance_idx ON public.sms_parse_log USING btree (matched_template_id, received_at) INCLUDE (sms_hash, amount) WHERE ((matched_template_id IS NOT NULL) AND (amount IS NOT NULL) AND (sms_hash IS NOT NULL));
CREATE UNIQUE INDEX admin_staff_email_key ON public.admin_staff USING btree (lower(email));
CREATE INDEX idx_savings_transactions_live ON public.savings_transactions USING btree (user_id) WHERE (deleted_at IS NULL);
CREATE INDEX site_leads_created_at_idx ON public.site_leads USING btree (created_at DESC);
CREATE INDEX admin_notif_deliv_queued ON public.admin_notification_deliveries USING btree (created_at) WHERE (status = 'queued'::text);
CREATE INDEX referrals_inviter_rewarded_idx ON public.referrals USING btree (inviter_id, rewarded_at) WHERE (rewarded_at IS NOT NULL);
CREATE INDEX buddgy_memories_plan_id_idx ON public.buddgy_memories USING btree (plan_id) WHERE (plan_id IS NOT NULL);
CREATE UNIQUE INDEX uq_savings_tx_live_group ON public.savings_transactions USING btree (user_id, account_id, transfer_group_id) WHERE ((transfer_group_id IS NOT NULL) AND (deleted_at IS NULL));
CREATE INDEX admin_audit_log_target_idx ON public.admin_audit_log USING btree (target_type, target_id, created_at DESC);
CREATE INDEX support_tickets_stale_pending_idx ON public.support_tickets USING btree (last_message_at) WHERE (status = 'pending'::text);
CREATE INDEX ai_usage_daily_user_idx ON public.ai_usage_daily USING btree (user_id);
CREATE INDEX idx_savings_holdings_account ON public.savings_holdings USING btree (account_id);
CREATE INDEX idx_income_events_debt ON public.income_events USING btree (linked_debt_id) WHERE (linked_debt_id IS NOT NULL);
CREATE INDEX budget_feedback_user_created ON public.budget_feedback USING btree (user_id, created_at DESC);
CREATE INDEX referrals_pending_idx ON public.referrals USING btree (id) WHERE (status = 'pending'::text);
CREATE INDEX admin_user_notes_staff_id_idx ON public.admin_user_notes USING btree (staff_id);
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.payment_methods FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.payment_methods FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.payment_methods FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER b_payment_methods_guard BEFORE INSERT OR UPDATE ON public.payment_methods FOR EACH ROW EXECUTE FUNCTION payment_methods_guard();
CREATE TRIGGER link_guard_payment_methods BEFORE INSERT OR UPDATE ON public.payment_methods FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('parent_id', 'payment_methods', 'pays_from_payment_method_id', 'payment_methods');
CREATE TRIGGER payment_methods_sms_cap BEFORE INSERT OR UPDATE ON public.payment_methods FOR EACH ROW EXECUTE FUNCTION payment_methods_sms_cap();
CREATE TRIGGER trg_payment_methods_updated_at BEFORE UPDATE ON public.payment_methods FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.receipts FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.receipts FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER link_guard_receipts BEFORE INSERT OR UPDATE ON public.receipts FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('payment_method_id', 'payment_methods');
CREATE TRIGGER trg_receipts_updated_at BEFORE UPDATE ON public.receipts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a1_pin_profile_email BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.pin_profile_email();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER b_guard_profile_server_columns BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION guard_profile_server_columns();
CREATE TRIGGER link_guard_profiles BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('active_budget_plan_id', 'budget_plans', 'default_carry_pocket_id', 'savings_accounts');
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.income_sources FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.income_sources FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.income_sources FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_income_sources BEFORE INSERT OR UPDATE ON public.income_sources FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('linked_debt_id', 'debts', 'linked_savings_account_id', 'savings_accounts', 'payment_method_id', 'payment_methods');
CREATE TRIGGER trg_income_sources_updated_at BEFORE UPDATE ON public.income_sources FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER support_tickets_touch BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION admin_touch_updated_at();
CREATE TRIGGER trg_savings_month_summary_updated_at BEFORE UPDATE ON public.savings_month_summary FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.account_adjustments FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.account_adjustments FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.account_adjustments FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_account_adjustments BEFORE INSERT OR UPDATE ON public.account_adjustments FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('payment_method_id', 'payment_methods');
CREATE TRIGGER trg_account_adjustments_updated_at BEFORE UPDATE ON public.account_adjustments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.user_settings FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER guard_two_factor_flag BEFORE UPDATE OF two_factor_email_enabled ON public.user_settings FOR EACH ROW EXECUTE FUNCTION private.guard_two_factor_flag();
CREATE TRIGGER trg_user_settings_updated_at BEFORE UPDATE ON public.user_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER user_settings_sms_first_on BEFORE INSERT OR UPDATE ON public.user_settings FOR EACH ROW EXECUTE FUNCTION user_settings_sms_first_on();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.buddgy_memories FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.buddgy_memories FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER link_guard_buddgy_memories BEFORE INSERT OR UPDATE ON public.buddgy_memories FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('plan_id', 'budget_plans');
CREATE TRIGGER trg_buddgy_memories_updated_at BEFORE UPDATE ON public.buddgy_memories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.goals FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER goal_achieved_final BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION private.keep_goal_achieved();
CREATE TRIGGER link_array_guard_goals BEFORE INSERT OR UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION private.assert_link_array_owner('linked_savings_account_ids', 'savings_accounts', 'linked_debt_ids', 'debts');
CREATE TRIGGER trg_goals_updated_at BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER admin_audit_log_immutable BEFORE DELETE OR UPDATE ON public.admin_audit_log FOR EACH ROW EXECUTE FUNCTION admin_audit_immutable();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.budget_categories FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.budget_categories FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.budget_categories FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_array_guard_budget_categories BEFORE INSERT OR UPDATE ON public.budget_categories FOR EACH ROW EXECUTE FUNCTION private.assert_link_array_owner('link_ids', 'debts', 'link_ids', 'goals');
CREATE TRIGGER link_guard_budget_categories BEFORE INSERT OR UPDATE ON public.budget_categories FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('plan_id', 'budget_plans');
CREATE TRIGGER trg_budget_categories_updated_at BEFORE UPDATE ON public.budget_categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.budget_subcategories FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.budget_subcategories FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.budget_subcategories FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_budget_subcategories BEFORE INSERT OR UPDATE ON public.budget_subcategories FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('category_id', 'budget_categories');
CREATE TRIGGER trg_budget_subcategories_updated_at BEFORE UPDATE ON public.budget_subcategories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER link_guard_budget_feedback BEFORE INSERT OR UPDATE ON public.budget_feedback FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('plan_id', 'budget_plans');
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.budget_plan_activations FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.budget_plan_activations FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER link_guard_budget_plan_activations BEFORE INSERT OR UPDATE ON public.budget_plan_activations FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('plan_id', 'budget_plans');
CREATE TRIGGER trg_budget_plan_activations_updated_at BEFORE UPDATE ON public.budget_plan_activations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER admin_roles_guard BEFORE DELETE OR UPDATE ON public.admin_roles FOR EACH ROW EXECUTE FUNCTION admin_guard_system_roles();
CREATE TRIGGER admin_roles_touch BEFORE UPDATE ON public.admin_roles FOR EACH ROW EXECUTE FUNCTION admin_touch_updated_at();
CREATE TRIGGER trg_push_tokens_updated_at BEFORE UPDATE ON public.push_tokens FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER admin_credentials_touch BEFORE UPDATE ON public.admin_credentials FOR EACH ROW EXECUTE FUNCTION admin_touch_updated_at();
CREATE TRIGGER sms_template_stamp_quarantine BEFORE INSERT OR UPDATE OF status ON public.sms_tracking_templates_ai FOR EACH ROW WHEN (((new.status = 'quarantined'::text) AND (new.quarantined_at IS NULL))) EXECUTE FUNCTION sms_template_stamp_quarantine();
CREATE TRIGGER trg_merchant_category_overrides_updated_at BEFORE UPDATE ON public.merchant_category_overrides FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER founders_loyalty_tier AFTER INSERT OR DELETE OR UPDATE OF user_id, retired_at ON public.founders FOR EACH ROW EXECUTE FUNCTION loyalty_tier_on_change();
CREATE TRIGGER loyalty_accounts_touch BEFORE UPDATE ON public.loyalty_accounts FOR EACH ROW EXECUTE FUNCTION admin_touch_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.income_events FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.income_events FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.income_events FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_income_events BEFORE INSERT OR UPDATE ON public.income_events FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('template_id', 'income_sources', 'linked_debt_id', 'debts', 'linked_savings_account_id', 'savings_accounts', 'payment_method_id', 'payment_methods', 'sms_log_id', 'sms_parse_log', 'retracted_by_sms_log_id', 'sms_parse_log');
CREATE TRIGGER sms_discard_on_income_delete AFTER UPDATE OF deleted_at ON public.income_events FOR EACH ROW WHEN (((old.deleted_at IS NULL) AND (new.deleted_at IS NOT NULL) AND (new.sms_log_id IS NOT NULL) AND (new.retracted_by_sms_log_id IS NULL))) EXECUTE FUNCTION private.sms_discard_on_row_delete();
CREATE TRIGGER sms_discard_on_income_revive AFTER UPDATE OF deleted_at ON public.income_events FOR EACH ROW WHEN (((old.deleted_at IS NOT NULL) AND (new.deleted_at IS NULL) AND (new.sms_log_id IS NOT NULL))) EXECUTE FUNCTION private.sms_discard_on_row_revive();
CREATE TRIGGER sms_signal_on_income_update AFTER UPDATE ON public.income_events FOR EACH ROW WHEN (((new.sms_log_id IS NOT NULL) AND ((old.amount IS DISTINCT FROM new.amount) OR (old.currency IS DISTINCT FROM new.currency) OR (old.received_date IS DISTINCT FROM new.received_date) OR (old.payment_method_id IS DISTINCT FROM new.payment_method_id) OR (old.deleted_at IS DISTINCT FROM new.deleted_at)))) EXECUTE FUNCTION record_sms_template_signal();
CREATE TRIGGER trg_income_events_updated BEFORE UPDATE ON public.income_events FOR EACH ROW EXECUTE FUNCTION touch_income_events_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.savings_accounts FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.savings_accounts FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_balance_guard BEFORE INSERT OR UPDATE ON public.savings_accounts FOR EACH ROW EXECUTE FUNCTION private.guard_savings_balance();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.savings_accounts FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_savings_accounts BEFORE INSERT OR UPDATE ON public.savings_accounts FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('linked_payment_method_id', 'payment_methods', 'held_in_payment_method_id', 'payment_methods', 'goal_id', 'goals');
CREATE TRIGGER trg_savings_accounts_updated_at BEFORE UPDATE ON public.savings_accounts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.expenses FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER expenses_autolink_debt_payment BEFORE INSERT ON public.expenses FOR EACH ROW EXECUTE FUNCTION expenses_autolink_debt_payment();
CREATE TRIGGER expenses_inherit_exclusion BEFORE INSERT ON public.expenses FOR EACH ROW EXECUTE FUNCTION expense_inherit_exclusion();
CREATE TRIGGER link_guard_expenses BEFORE INSERT OR UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('payment_method_id', 'payment_methods', 'linked_debt_id', 'debts', 'linked_debt_payment_id', 'debt_payments', 'to_payment_method_id', 'payment_methods', 'linked_subscription_id', 'subscriptions', 'receipt_id', 'receipts', 'refund_sms_log_id', 'sms_parse_log', 'sms_log_id', 'sms_parse_log', 'retracted_by_sms_log_id', 'sms_parse_log', 'funded_from_savings_tx_id', 'savings_transactions');
CREATE TRIGGER sms_discard_on_expense_delete AFTER UPDATE OF deleted_at ON public.expenses FOR EACH ROW WHEN (((old.deleted_at IS NULL) AND (new.deleted_at IS NOT NULL) AND (new.sms_log_id IS NOT NULL) AND (new.retracted_by_sms_log_id IS NULL))) EXECUTE FUNCTION private.sms_discard_on_row_delete();
CREATE TRIGGER sms_discard_on_expense_revive AFTER UPDATE OF deleted_at ON public.expenses FOR EACH ROW WHEN (((old.deleted_at IS NOT NULL) AND (new.deleted_at IS NULL) AND (new.sms_log_id IS NOT NULL))) EXECUTE FUNCTION private.sms_discard_on_row_revive();
CREATE TRIGGER sms_signal_on_expense_update AFTER UPDATE ON public.expenses FOR EACH ROW WHEN (((new.sms_log_id IS NOT NULL) AND ((old.amount IS DISTINCT FROM new.amount) OR (old.currency IS DISTINCT FROM new.currency) OR (old.expense_date IS DISTINCT FROM new.expense_date) OR (old.payment_method_id IS DISTINCT FROM new.payment_method_id) OR (old.deleted_at IS DISTINCT FROM new.deleted_at)))) EXECUTE FUNCTION record_sms_template_signal();
CREATE TRIGGER trg_expenses_updated_at BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_remember_merchant_category AFTER UPDATE OF category ON public.expenses FOR EACH ROW WHEN (((old.category IS DISTINCT FROM new.category) AND (new.sms_log_id IS NOT NULL))) EXECUTE FUNCTION remember_merchant_category_on_edit();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.debts FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.debts FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.debts FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_debts BEFORE INSERT OR UPDATE ON public.debts FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('linked_credit_card_debt_id', 'debts', 'linked_payment_method_id', 'payment_methods', 'principal_payment_method_id', 'payment_methods');
CREATE TRIGGER trg_debts_updated_at BEFORE UPDATE ON public.debts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.savings_transactions FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.savings_transactions FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.savings_transactions FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER label_withdrawal_clamp BEFORE INSERT ON public.savings_transactions FOR EACH ROW EXECUTE FUNCTION private.clamp_label_withdrawal();
CREATE TRIGGER link_guard_savings_transactions BEFORE INSERT OR UPDATE ON public.savings_transactions FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('account_id', 'savings_accounts', 'payment_method_id', 'payment_methods');
CREATE TRIGGER trg_savings_transactions_updated_at BEFORE UPDATE ON public.savings_transactions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_savings_tx_delta AFTER INSERT OR DELETE OR UPDATE OF amount, kind, account_id, deleted_at ON public.savings_transactions FOR EACH ROW EXECUTE FUNCTION private.apply_savings_tx_delta();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.budget_plans FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.budget_plans FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.budget_plans FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER budget_plans_limit BEFORE INSERT OR UPDATE OF deleted_at ON public.budget_plans FOR EACH ROW EXECUTE FUNCTION budget_plans_limit();
CREATE TRIGGER budget_plans_tombstone_activations AFTER UPDATE OF deleted_at ON public.budget_plans FOR EACH ROW EXECUTE FUNCTION private.tombstone_plan_activations();
CREATE TRIGGER trg_budget_plans_updated_at BEFORE UPDATE ON public.budget_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.debt_payments FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.debt_payments FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.debt_payments FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER card_credit_unpair AFTER UPDATE OF deleted_at ON public.debt_payments FOR EACH ROW WHEN (((old.deleted_at IS NULL) AND (new.deleted_at IS NOT NULL) AND (new.credit_pair_category IS NOT NULL))) EXECUTE FUNCTION private.card_credit_unpair();
CREATE TRIGGER debt_payments_autolink_expense AFTER INSERT ON public.debt_payments FOR EACH ROW EXECUTE FUNCTION debt_payments_autolink_expense();
CREATE TRIGGER link_guard_debt_payments BEFORE INSERT OR UPDATE ON public.debt_payments FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('debt_id', 'debts', 'payment_method_id', 'payment_methods', 'sms_log_id', 'sms_parse_log', 'funded_from_savings_tx_id', 'savings_transactions');
CREATE TRIGGER trg_debt_payments_updated_at BEFORE UPDATE ON public.debt_payments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER support_message_bump AFTER INSERT ON public.support_ticket_messages FOR EACH ROW EXECUTE FUNCTION support_message_bump();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.planner_answers FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.planner_answers FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.planner_answers FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER trg_planner_answers_updated_at BEFORE UPDATE ON public.planner_answers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_notifications_updated_at BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER user_entitlements_loyalty_tier AFTER INSERT OR DELETE OR UPDATE OF plan_key, status, trial_ends_at, current_period_end, grace_ends_at ON public.user_entitlements FOR EACH ROW EXECUTE FUNCTION loyalty_tier_on_change();
CREATE TRIGGER user_entitlements_touch BEFORE UPDATE ON public.user_entitlements FOR EACH ROW EXECUTE FUNCTION admin_touch_updated_at();
CREATE TRIGGER admin_staff_guard_owner BEFORE INSERT OR DELETE OR UPDATE ON public.admin_staff FOR EACH ROW EXECUTE FUNCTION admin_guard_owner();
CREATE TRIGGER admin_staff_touch BEFORE UPDATE ON public.admin_staff FOR EACH ROW EXECUTE FUNCTION admin_touch_updated_at();
CREATE TRIGGER trg_admin_staff_claim AFTER INSERT OR DELETE OR UPDATE OF user_id, status ON public.admin_staff FOR EACH ROW EXECUTE FUNCTION sync_staff_claim();
CREATE TRIGGER client_crashes_stamp_resolved BEFORE UPDATE OF status ON public.client_crashes FOR EACH ROW EXECUTE FUNCTION client_crash_stamp_resolved();
CREATE TRIGGER plans_touch BEFORE UPDATE ON public.plans FOR EACH ROW EXECUTE FUNCTION admin_touch_updated_at();
CREATE TRIGGER platform_settings_validate BEFORE INSERT OR UPDATE ON public.platform_settings FOR EACH ROW EXECUTE FUNCTION private.validate_platform_setting();
CREATE TRIGGER trg_sms_template_users_recount AFTER DELETE ON public.sms_template_users FOR EACH ROW EXECUTE FUNCTION sms_template_users_recount();
CREATE TRIGGER feature_flags_touch BEFORE UPDATE ON public.feature_flags FOR EACH ROW EXECUTE FUNCTION admin_touch_updated_at();
CREATE TRIGGER referrals_invitee_deleted AFTER UPDATE OF invitee_id ON public.referrals FOR EACH ROW EXECUTE FUNCTION referrals_on_invitee_deleted();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.recurring_debt_payments FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.recurring_debt_payments FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.recurring_debt_payments FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_recurring_debt_payments BEFORE INSERT OR UPDATE ON public.recurring_debt_payments FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('debt_id', 'debts', 'payment_method_id', 'payment_methods');
CREATE TRIGGER trg_recurring_debt_payments_updated_at BEFORE UPDATE ON public.recurring_debt_payments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.recurring_expenses FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.recurring_expenses FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.recurring_expenses FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_recurring_expenses BEFORE INSERT OR UPDATE ON public.recurring_expenses FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('payment_method_id', 'payment_methods', 'linked_subscription_id', 'subscriptions');
CREATE TRIGGER trg_recurring_expenses_updated_at BEFORE UPDATE ON public.recurring_expenses FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.recurring_savings_deposits FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.recurring_savings_deposits FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.recurring_savings_deposits FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_recurring_savings_deposits BEFORE INSERT OR UPDATE ON public.recurring_savings_deposits FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('account_id', 'savings_accounts');
CREATE TRIGGER trg_recurring_savings_deposits_updated_at BEFORE UPDATE ON public.recurring_savings_deposits FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.savings_holdings FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.savings_holdings FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.savings_holdings FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_savings_holdings BEFORE INSERT OR UPDATE ON public.savings_holdings FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('account_id', 'savings_accounts');
CREATE TRIGGER trg_savings_holdings_updated_at BEFORE UPDATE ON public.savings_holdings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER a0_reject_stale_write BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION private.reject_stale_write();
CREATE TRIGGER a0_stamp_insert BEFORE INSERT ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION private.stamp_insert();
CREATE TRIGGER a_suppress_noop_updates BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();
CREATE TRIGGER link_guard_subscriptions BEFORE INSERT OR UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION private.assert_link_owner('payment_method_id', 'payment_methods', 'linked_recurring_expense_id', 'recurring_expenses');
CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
alter table public.admin_trusted_devices enable row level security;
alter table public.admin_todos enable row level security;
alter table public.admin_notification_deliveries enable row level security;
alter table public.admin_notify_routes enable row level security;
alter table public.ai_turns enable row level security;
alter table public.payment_methods enable row level security;
alter table public.receipts enable row level security;
alter table public.profiles enable row level security;
alter table public.income_sources enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_ticket_events enable row level security;
alter table public.support_ticket_assignees enable row level security;
alter table public.savings_month_summary enable row level security;
alter table public.card_credit_rules enable row level security;
alter table public.ai_model_alerts enable row level security;
alter table public.pro_promo_grants enable row level security;
alter table public.account_adjustments enable row level security;
alter table public.trusted_devices enable row level security;
alter table public.sms_ingest_tokens enable row level security;
alter table public.user_settings enable row level security;
alter table public.biometric_devices enable row level security;
alter table public.account_balance_reports enable row level security;
alter table public.sms_parse_log enable row level security;
alter table public.buddgy_memories enable row level security;
alter table public.goals enable row level security;
alter table public.ai_chats enable row level security;
alter table public.app_analytics_events enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.budget_categories enable row level security;
alter table public.budget_subcategories enable row level security;
alter table public.budget_feedback enable row level security;
alter table public.budget_plan_activations enable row level security;
alter table public.live_market_data enable row level security;
alter table public.ai_usage_events enable row level security;
alter table public.admin_roles enable row level security;
alter table public.push_tokens enable row level security;
alter table public.sms_template_signals enable row level security;
alter table public.admin_biometric_devices enable row level security;
alter table public.admin_credentials enable row level security;
alter table public.sms_tracking_templates_ai enable row level security;
alter table public.merchant_category_overrides enable row level security;
alter table public.asset_prices enable row level security;
alter table public.merchant_categories enable row level security;
alter table public.goal_allocation_runs enable row level security;
alter table public.spark_prices enable row level security;
alter table public.spark_allowances enable row level security;
alter table public.spark_purchases enable row level security;
alter table public.spark_spend enable row level security;
alter table public.loyalty_seasonal_freezes enable row level security;
alter table public.founders enable row level security;
alter table public.beta_testers enable row level security;
alter table public.waitlist_signups enable row level security;
alter table public.loyalty_events enable row level security;
alter table public.loyalty_accounts enable row level security;
alter table public.loyalty_ledger enable row level security;
alter table public.income_events enable row level security;
alter table public.member_numbers enable row level security;
alter table public.savings_accounts enable row level security;
alter table public.expenses enable row level security;
alter table public.debts enable row level security;
alter table public.savings_transactions enable row level security;
alter table public.budget_plans enable row level security;
alter table public.debt_payments enable row level security;
alter table public.support_ticket_messages enable row level security;
alter table public.planner_answers enable row level security;
alter table public.coming_soon_interest enable row level security;
alter table public.referral_codes enable row level security;
alter table public.net_worth_snapshots enable row level security;
alter table public.loyalty_shop_items enable row level security;
alter table public.loyalty_owned_items enable row level security;
alter table public.api_rate_limits enable row level security;
alter table public.support_upload_reservations enable row level security;
alter table public.notifications enable row level security;
alter table public.user_entitlements enable row level security;
alter table public.sms_own_transfer_answers enable row level security;
alter table public.sms_corrections enable row level security;
alter table public.sms_keyword_pool enable row level security;
alter table public.sms_promotion_config enable row level security;
alter table public.sms_sender_currency enable row level security;
alter table public.sms_sender_pool enable row level security;
alter table public.app_analytics_daily enable row level security;
alter table public.admin_metrics_cache enable row level security;
alter table public.sms_corpus enable row level security;
alter table public.sms_stats_outbox enable row level security;
alter table public.ai_usage_daily enable row level security;
alter table public.admin_access_grants enable row level security;
alter table public.integration_outbox enable row level security;
alter table public.admin_staff enable row level security;
alter table public.feedback_votes enable row level security;
alter table public.user_milestones enable row level security;
alter table public.client_crashes enable row level security;
alter table public.admin_financial_exclusions enable row level security;
alter table public.admin_sessions enable row level security;
alter table public.admin_user_notes enable row level security;
alter table public.ai_price_book enable row level security;
alter table public.client_crash_events enable row level security;
alter table public.plans enable row level security;
alter table public.platform_settings enable row level security;
alter table public.sms_template_users enable row level security;
alter table public.merchant_category_votes enable row level security;
alter table public.email_suppressions enable row level security;
alter table public.sms_pattern_reviews enable row level security;
alter table public.sms_retention_audit enable row level security;
alter table public.sms_template_hard_signals enable row level security;
alter table public.site_leads enable row level security;
alter table public.site_stats enable row level security;
alter table public.sms_repair_audit enable row level security;
alter table public.trial_claims enable row level security;
alter table public.billing_events enable row level security;
alter table public.paywall_views enable row level security;
alter table public.loyalty_program enable row level security;
alter table public.founder_candidates enable row level security;
alter table public.loyalty_tiers enable row level security;
alter table public.ai_credit_sessions enable row level security;
alter table public.ai_reservations enable row level security;
alter table public.user_devices enable row level security;
alter table public.ai_credit_resets enable row level security;
alter table public.advisor_free_uses enable row level security;
alter table public.balance_views enable row level security;
alter table public.spark_products enable row level security;
alter table public.email_log enable row level security;
alter table public.email_scenarios enable row level security;
alter table public.email_template_versions enable row level security;
alter table public.email_templates enable row level security;
alter table public.feature_flags enable row level security;
alter table public.referrals enable row level security;
alter table public.recurring_debt_payments enable row level security;
alter table public.recurring_expenses enable row level security;
alter table public.recurring_savings_deposits enable row level security;
alter table public.savings_holdings enable row level security;
alter table public.subscriptions enable row level security;
create policy payment_methods_delete_own on public.payment_methods as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy payment_methods_insert_own on public.payment_methods as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy payment_methods_select_own on public.payment_methods as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy payment_methods_update_own on public.payment_methods as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy receipts_delete_own on public.receipts as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy receipts_insert_own on public.receipts as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy receipts_select_own on public.receipts as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy receipts_update_own on public.receipts as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy profiles_insert_own on public.profiles as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = id));
create policy profiles_select_own on public.profiles as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = id));
create policy profiles_update_own on public.profiles as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = id)) with check ((( SELECT auth.uid() AS uid) = id));
create policy income_sources_delete_own on public.income_sources as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy income_sources_insert_own on public.income_sources as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy income_sources_select_own on public.income_sources as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy income_sources_update_own on public.income_sources as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_month_summary_select on public.savings_month_summary as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy pro_promo_grants_own on public.pro_promo_grants as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy account_adjustments_delete_own on public.account_adjustments as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy account_adjustments_insert_own on public.account_adjustments as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy account_adjustments_select_own on public.account_adjustments as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy account_adjustments_update_own on public.account_adjustments as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy trusted_devices_self_delete on public.trusted_devices as PERMISSIVE for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy trusted_devices_self_select on public.trusted_devices as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy sms_ingest_tokens_select_own on public.sms_ingest_tokens as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy user_settings_insert_own on public.user_settings as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy user_settings_select_own on public.user_settings as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy user_settings_update_own on public.user_settings as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy "own biometric device delete" on public.biometric_devices as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy "own biometric device read" on public.biometric_devices as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy account_balance_reports_select_own on public.account_balance_reports as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy sms_parse_log_select_own on public.sms_parse_log as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy buddgy_memories_own on public.buddgy_memories as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy goals_delete_own on public.goals as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy goals_insert_own on public.goals as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy goals_select_own on public.goals as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy goals_update_own on public.goals as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy ai_chats_select_own on public.ai_chats as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy analytics_insert_own on public.app_analytics_events as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_categories_delete_own on public.budget_categories as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_categories_insert_own on public.budget_categories as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_categories_select_own on public.budget_categories as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_categories_update_own on public.budget_categories as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_subcategories_delete_own on public.budget_subcategories as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_subcategories_insert_own on public.budget_subcategories as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_subcategories_select_own on public.budget_subcategories as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_subcategories_update_own on public.budget_subcategories as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_feedback_own on public.budget_feedback as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_plan_activations_own on public.budget_plan_activations as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy live_market_data_select_authenticated on public.live_market_data as PERMISSIVE for SELECT to authenticated using (true);
create policy ai_usage_events_select_own on public.ai_usage_events as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy push_tokens_select_own on public.push_tokens as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy "own signals readable" on public.sms_template_signals as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy service_role_only on public.sms_tracking_templates_ai as PERMISSIVE for ALL to authenticated using (false);
create policy merchant_category_overrides_delete_own on public.merchant_category_overrides as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy merchant_category_overrides_select_own on public.merchant_category_overrides as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy asset_prices_select on public.asset_prices as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy merchant_categories_read on public.merchant_categories as PERMISSIVE for SELECT to public using (true);
create policy goal_allocation_runs_read on public.goal_allocation_runs as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy spark_prices_read on public.spark_prices as PERMISSIVE for SELECT to authenticated using (true);
create policy spark_allowances_own on public.spark_allowances as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy spark_purchases_own on public.spark_purchases as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy spark_spend_own on public.spark_spend as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy loyalty_seasonal_freezes_read on public.loyalty_seasonal_freezes as PERMISSIVE for SELECT to authenticated using (true);
create policy founders_own on public.founders as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy beta_testers_own on public.beta_testers as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy loyalty_events_own on public.loyalty_events as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy loyalty_accounts_own on public.loyalty_accounts as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy loyalty_ledger_own on public.loyalty_ledger as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy income_events_delete_own on public.income_events as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy income_events_insert_own on public.income_events as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy income_events_select_own on public.income_events as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy income_events_update_own on public.income_events as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy member_numbers_own on public.member_numbers as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy savings_accounts_delete_own on public.savings_accounts as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_accounts_insert_own on public.savings_accounts as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_accounts_select_own on public.savings_accounts as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_accounts_update_own on public.savings_accounts as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy expenses_delete_own on public.expenses as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy expenses_insert_own on public.expenses as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy expenses_select_own on public.expenses as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy expenses_update_own on public.expenses as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy debts_delete_own on public.debts as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy debts_insert_own on public.debts as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy debts_select_own on public.debts as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy debts_update_own on public.debts as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_transactions_delete_own on public.savings_transactions as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_transactions_insert_own on public.savings_transactions as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_transactions_select_own on public.savings_transactions as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_transactions_update_own on public.savings_transactions as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_plans_delete_own on public.budget_plans as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_plans_insert_own on public.budget_plans as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_plans_select_own on public.budget_plans as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy budget_plans_update_own on public.budget_plans as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy debt_payments_delete_own on public.debt_payments as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy debt_payments_insert_own on public.debt_payments as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy debt_payments_select_own on public.debt_payments as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy debt_payments_update_own on public.debt_payments as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy planner_answers_insert_own on public.planner_answers as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy planner_answers_select_own on public.planner_answers as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy planner_answers_update_own on public.planner_answers as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy coming_soon_interest_own on public.coming_soon_interest as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy referral_codes_own on public.referral_codes as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy net_worth_snapshots_delete_own on public.net_worth_snapshots as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy net_worth_snapshots_insert_own on public.net_worth_snapshots as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy net_worth_snapshots_select_own on public.net_worth_snapshots as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy net_worth_snapshots_update_own on public.net_worth_snapshots as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy loyalty_shop_items_read on public.loyalty_shop_items as PERMISSIVE for SELECT to authenticated using (active);
create policy loyalty_owned_items_own on public.loyalty_owned_items as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy api_rate_limits_client_denied on public.api_rate_limits as PERMISSIVE for ALL to anon,authenticated using (false) with check (false);
create policy notifications_delete_own on public.notifications as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy notifications_insert_own on public.notifications as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy notifications_select_own on public.notifications as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy notifications_update_own on public.notifications as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy service_role_only on public.sms_promotion_config as PERMISSIVE for ALL to service_role using ((( SELECT auth.role() AS role) = 'service_role'::text));
create policy service_role_only on public.sms_template_users as PERMISSIVE for ALL to service_role using ((( SELECT auth.role() AS role) = 'service_role'::text));
create policy rdp_delete_own on public.recurring_debt_payments as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy rdp_insert_own on public.recurring_debt_payments as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy rdp_select_own on public.recurring_debt_payments as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy rdp_update_own on public.recurring_debt_payments as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy recurring_expenses_delete_own on public.recurring_expenses as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy recurring_expenses_insert_own on public.recurring_expenses as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy recurring_expenses_select_own on public.recurring_expenses as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy recurring_expenses_update_own on public.recurring_expenses as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy rsd_delete_own on public.recurring_savings_deposits as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy rsd_insert_own on public.recurring_savings_deposits as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy rsd_select_own on public.recurring_savings_deposits as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy rsd_update_own on public.recurring_savings_deposits as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_holdings_delete_own on public.savings_holdings as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_holdings_insert_own on public.savings_holdings as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_holdings_select_own on public.savings_holdings as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy savings_holdings_update_own on public.savings_holdings as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy subscriptions_delete_own on public.subscriptions as PERMISSIVE for DELETE to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy subscriptions_insert_own on public.subscriptions as PERMISSIVE for INSERT to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy subscriptions_select_own on public.subscriptions as PERMISSIVE for SELECT to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy subscriptions_update_own on public.subscriptions as PERMISSIVE for UPDATE to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
revoke all on function analytics_rollup() from public, anon, authenticated, service_role; grant execute on function analytics_rollup() to service_role;
revoke all on function admin_refresh_metrics_if_stale(interval) from public, anon, authenticated, service_role; grant execute on function admin_refresh_metrics_if_stale(interval) to service_role;
revoke all on function admin_feature_adoption() from public, anon, authenticated, service_role; grant execute on function admin_feature_adoption() to service_role;
revoke all on function admin_user_financial_snapshot(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function admin_user_financial_snapshot(uuid,uuid) to service_role;
revoke all on function admin_rewards_set_tier(uuid,uuid,text,boolean) from public, anon, authenticated, service_role; grant execute on function admin_rewards_set_tier(uuid,uuid,text,boolean) to service_role;
revoke all on function admin_refresh_metrics() from public, anon, authenticated, service_role; grant execute on function admin_refresh_metrics() to service_role;
revoke all on function ai_quota_reserve(uuid,uuid,text,numeric) from public, anon, authenticated, service_role; grant execute on function ai_quota_reserve(uuid,uuid,text,numeric) to service_role;
revoke all on function admin_notify_retention() from public, anon, authenticated, service_role; grant execute on function admin_notify_retention() to service_role;
revoke all on function support_attachment_usage(uuid) from public, anon, authenticated, service_role; grant execute on function support_attachment_usage(uuid) to service_role;
revoke all on function cleanup_expired_trusted_devices() from public, anon, authenticated, service_role; grant execute on function cleanup_expired_trusted_devices() to service_role;
revoke all on function admin_overview() from public, anon, authenticated, service_role; grant execute on function admin_overview() to service_role;
revoke all on function loyalty_gap_uncovered(uuid,date,date) from public, anon, authenticated, service_role; grant execute on function loyalty_gap_uncovered(uuid,date,date) to service_role;
revoke all on function guard_profile_server_columns() from public, anon, authenticated, service_role; grant execute on function guard_profile_server_columns() to service_role;
revoke all on function add_subscription_with_recurring_expense(jsonb,jsonb) from public, anon, authenticated, service_role; grant execute on function add_subscription_with_recurring_expense(jsonb,jsonb) to service_role;
revoke all on function expense_inherit_exclusion() from public, anon, authenticated, service_role; grant execute on function expense_inherit_exclusion() to service_role;
revoke all on function sms_leg_direction(text,text) from public, anon, authenticated, service_role; grant execute on function sms_leg_direction(text,text) to authenticated; grant execute on function sms_leg_direction(text,text) to service_role;
revoke all on function admin_funnel(integer) from public, anon, authenticated, service_role; grant execute on function admin_funnel(integer) to service_role;
revoke all on function assert_payment_method_owned(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function assert_payment_method_owned(uuid,uuid) to service_role;
revoke all on function admin_billing_counts(integer) from public, anon, authenticated, service_role; grant execute on function admin_billing_counts(integer) to service_role;
revoke all on function apply_month_end(uuid,uuid,integer,jsonb,jsonb,jsonb,jsonb,text) from public, anon, authenticated, service_role; grant execute on function apply_month_end(uuid,uuid,integer,jsonb,jsonb,jsonb,jsonb,text) to service_role;
revoke all on function admin_rewards_sparks_adjust(uuid,uuid,integer,text,text) from public, anon, authenticated, service_role; grant execute on function admin_rewards_sparks_adjust(uuid,uuid,integer,text,text) to service_role;
revoke all on function sms_run_my_pending_discards() from public, anon, authenticated, service_role; grant execute on function sms_run_my_pending_discards() to service_role; grant execute on function sms_run_my_pending_discards() to authenticated;
revoke all on function loyalty_tiers_enabled() from public, anon, authenticated, service_role; grant execute on function loyalty_tiers_enabled() to service_role;
revoke all on function sms_safe_tz(text) from public, anon, authenticated, service_role; grant execute on function sms_safe_tz(text) to authenticated; grant execute on function sms_safe_tz(text) to service_role;
revoke all on function spark_grant_reward(uuid,integer,text,text,boolean) from public, anon, authenticated, service_role; grant execute on function spark_grant_reward(uuid,integer,text,text,boolean) to service_role;
revoke all on function sms_template_users_recount() from public, anon, authenticated, service_role; grant execute on function sms_template_users_recount() to service_role;
revoke all on function admin_rewards_pro_grant(uuid,uuid,timestamp with time zone,text) from public, anon, authenticated, service_role; grant execute on function admin_rewards_pro_grant(uuid,uuid,timestamp with time zone,text) to service_role;
revoke all on function analytics_touch(integer,integer,jsonb) from public, anon, authenticated, service_role; grant execute on function analytics_touch(integer,integer,jsonb) to service_role; grant execute on function analytics_touch(integer,integer,jsonb) to authenticated;
revoke all on function add_debt_payment_with_expense(jsonb,jsonb) from public, anon, authenticated, service_role; grant execute on function add_debt_payment_with_expense(jsonb,jsonb) to service_role;
revoke all on function ai_quota_release(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function ai_quota_release(uuid,uuid) to service_role;
revoke all on function sms_retention() from public, anon, authenticated, service_role; grant execute on function sms_retention() to service_role;
revoke all on function stable_uuid(uuid,text) from public, anon, authenticated, service_role; grant execute on function stable_uuid(uuid,text) to authenticated; grant execute on function stable_uuid(uuid,text) to service_role;
revoke all on function admin_loyalty_summary() from public, anon, authenticated, service_role; grant execute on function admin_loyalty_summary() to service_role;
revoke all on function spark_ensure_allowance(uuid,timestamp with time zone,integer) from public, anon, authenticated, service_role; grant execute on function spark_ensure_allowance(uuid,timestamp with time zone,integer) to service_role;
revoke all on function admin_rewards_referral_mark_activated(uuid,bigint) from public, anon, authenticated, service_role; grant execute on function admin_rewards_referral_mark_activated(uuid,bigint) to service_role;
revoke all on function advisor_gate(uuid) from public, anon, authenticated, service_role; grant execute on function advisor_gate(uuid) to service_role;
revoke all on function ai_turn_close_charged(uuid,uuid,uuid) from public, anon, authenticated, service_role; grant execute on function ai_turn_close_charged(uuid,uuid,uuid) to service_role;
revoke all on function undo_month_end(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function undo_month_end(uuid,uuid) to service_role;
revoke all on function spark_pack_bonus_percent(uuid,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function spark_pack_bonus_percent(uuid,timestamp with time zone) to service_role;
revoke all on function loyalty_award(uuid,integer,text,text) from public, anon, authenticated, service_role; grant execute on function loyalty_award(uuid,integer,text,text) to service_role;
revoke all on function admin_founder_candidates() from public, anon, authenticated, service_role; grant execute on function admin_founder_candidates() to service_role;
revoke all on function waitlist_referral_candidates(integer) from public, anon, authenticated, service_role; grant execute on function waitlist_referral_candidates(integer) to service_role;
revoke all on function loyalty_week_start(date,smallint) from public, anon, authenticated, service_role; grant execute on function loyalty_week_start(date,smallint) to authenticated; grant execute on function loyalty_week_start(date,smallint) to service_role;
revoke all on function record_sms_template_shadow(uuid,boolean) from public, anon, authenticated, service_role; grant execute on function record_sms_template_shadow(uuid,boolean) to service_role;
revoke all on function admin_rewards_platform_switch(uuid,text,boolean) from public, anon, authenticated, service_role; grant execute on function admin_rewards_platform_switch(uuid,text,boolean) to service_role;
revoke all on function sms_templates_awaiting_adjudication(integer) from public, anon, authenticated, service_role; grant execute on function sms_templates_awaiting_adjudication(integer) to service_role;
revoke all on function admin_ai_cost_daily(integer) from public, anon, authenticated, service_role; grant execute on function admin_ai_cost_daily(integer) to service_role;
revoke all on function sms_discard_after_confirm(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function sms_discard_after_confirm(uuid,uuid) to service_role;
revoke all on function admin_rewards_trial_start(uuid,uuid,integer) from public, anon, authenticated, service_role; grant execute on function admin_rewards_trial_start(uuid,uuid,integer) to service_role;
revoke all on function loyalty_decide_founder(uuid,uuid,boolean,text) from public, anon, authenticated, service_role; grant execute on function loyalty_decide_founder(uuid,uuid,boolean,text) to service_role;
revoke all on function rewards_daily(integer) from public, anon, authenticated, service_role; grant execute on function rewards_daily(integer) to service_role;
revoke all on function get_sms_keyword_pool(integer) from public, anon, authenticated, service_role; grant execute on function get_sms_keyword_pool(integer) to authenticated; grant execute on function get_sms_keyword_pool(integer) to service_role;
revoke all on function balance_view(uuid) from public, anon, authenticated, service_role; grant execute on function balance_view(uuid) to authenticated; grant execute on function balance_view(uuid) to service_role;
revoke all on function ai_credit_windows(uuid,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function ai_credit_windows(uuid,timestamp with time zone) to service_role;
revoke all on function admin_todos_mark_notified(jsonb) from public, anon, authenticated, service_role; grant execute on function admin_todos_mark_notified(jsonb) to service_role;
revoke all on function spark_end_plan_period(uuid,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function spark_end_plan_period(uuid,timestamp with time zone) to service_role;
revoke all on function sms_stats_drain(integer) from public, anon, authenticated, service_role; grant execute on function sms_stats_drain(integer) to service_role;
revoke all on function admin_activity_series(integer) from public, anon, authenticated, service_role; grant execute on function admin_activity_series(integer) to service_role;
revoke all on function second_factor_status() from public, anon, authenticated, service_role; grant execute on function second_factor_status() to service_role; grant execute on function second_factor_status() to authenticated;
revoke all on function revoke_auth_session(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function revoke_auth_session(uuid,uuid) to service_role;
revoke all on function sms_s3_record_insert(text,text,uuid,text,uuid) from public, anon, authenticated, service_role; grant execute on function sms_s3_record_insert(text,text,uuid,text,uuid) to service_role;
revoke all on function add_income_with_debt(jsonb,jsonb) from public, anon, authenticated, service_role; grant execute on function add_income_with_debt(jsonb,jsonb) to service_role;
revoke all on function deposit_to_savings(uuid,numeric,currency_code,text,date,uuid) from public, anon, authenticated, service_role; grant execute on function deposit_to_savings(uuid,numeric,currency_code,text,date,uuid) to service_role;
revoke all on function app_version_below(text,text) from public, anon, authenticated, service_role; grant execute on function app_version_below(text,text) to authenticated; grant execute on function app_version_below(text,text) to service_role;
revoke all on function admin_touch_updated_at() from public, anon, authenticated, service_role; grant execute on function admin_touch_updated_at() to service_role;
revoke all on function spark_open_plan_period(uuid,timestamp with time zone,timestamp with time zone,integer,text) from public, anon, authenticated, service_role; grant execute on function spark_open_plan_period(uuid,timestamp with time zone,timestamp with time zone,integer,text) to service_role;
revoke all on function loyalty_local_day(timestamp with time zone,text) from public, anon, authenticated, service_role; grant execute on function loyalty_local_day(timestamp with time zone,text) to authenticated; grant execute on function loyalty_local_day(timestamp with time zone,text) to service_role;
revoke all on function check_email_exists(text) from public, anon, authenticated, service_role; grant execute on function check_email_exists(text) to service_role;
revoke all on function label_part(uuid,uuid,numeric,savings_transaction_kind,text,uuid,uuid,date,text) from public, anon, authenticated, service_role; grant execute on function label_part(uuid,uuid,numeric,savings_transaction_kind,text,uuid,uuid,date,text) to service_role;
revoke all on function handle_new_user() from public, anon, authenticated, service_role; grant execute on function handle_new_user() to service_role;
revoke all on function sync_changed_since(timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function sync_changed_since(timestamp with time zone) to authenticated; grant execute on function sync_changed_since(timestamp with time zone) to service_role;
revoke all on function admin_adjust_loyalty_points(uuid,integer,text,uuid) from public, anon, authenticated, service_role; grant execute on function admin_adjust_loyalty_points(uuid,integer,text,uuid) to service_role;
revoke all on function admin_rewards_referrals_for(uuid) from public, anon, authenticated, service_role; grant execute on function admin_rewards_referrals_for(uuid) to service_role;
revoke all on function sms_mark_pushed(uuid,jsonb,boolean) from public, anon, authenticated, service_role; grant execute on function sms_mark_pushed(uuid,jsonb,boolean) to service_role;
revoke all on function referral_code_nowait(uuid) from public, anon, authenticated, service_role; grant execute on function referral_code_nowait(uuid) to service_role;
revoke all on function spark_pack_grant(uuid,text,text,text,bigint,text,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function spark_pack_grant(uuid,text,text,text,bigint,text,timestamp with time zone) to service_role;
revoke all on function loyalty_grant_founders() from public, anon, authenticated, service_role; grant execute on function loyalty_grant_founders() to service_role;
revoke all on function admin_rewards_bank_pro_days(uuid,uuid,integer) from public, anon, authenticated, service_role; grant execute on function admin_rewards_bank_pro_days(uuid,uuid,integer) to service_role;
revoke all on function ai_usage_state(uuid) from public, anon, authenticated, service_role; grant execute on function ai_usage_state(uuid) to service_role;
revoke all on function sms_legacy_harvest_pending() from public, anon, authenticated, service_role; grant execute on function sms_legacy_harvest_pending() to service_role;
revoke all on function notification_candidate_users() from public, anon, authenticated, service_role; grant execute on function notification_candidate_users() to service_role;
revoke all on function admin_onboarding_funnel(integer) from public, anon, authenticated, service_role; grant execute on function admin_onboarding_funnel(integer) to service_role;
revoke all on function ai_cost_usd_micro(text,integer,integer,integer) from public, anon, authenticated, service_role; grant execute on function ai_cost_usd_micro(text,integer,integer,integer) to authenticated; grant execute on function ai_cost_usd_micro(text,integer,integer,integer) to service_role;
revoke all on function loyalty_repairable_week(uuid) from public, anon, authenticated, service_role; grant execute on function loyalty_repairable_week(uuid) to service_role;
revoke all on function sms_zero_variance_sweep() from public, anon, authenticated, service_role; grant execute on function sms_zero_variance_sweep() to service_role;
revoke all on function admin_rewards_add_freezes(uuid,uuid,integer) from public, anon, authenticated, service_role; grant execute on function admin_rewards_add_freezes(uuid,uuid,integer) to service_role;
revoke all on function session_is_live(uuid) from public, anon, authenticated, service_role; grant execute on function session_is_live(uuid) to service_role;
revoke all on function site_stat_bump(text,text,text,text) from public, anon, authenticated, service_role; grant execute on function site_stat_bump(text,text,text,text) to service_role;
revoke all on function withdraw_from_savings_v2(uuid,numeric,currency_code,date,uuid,text) from public, anon, authenticated, service_role; grant execute on function withdraw_from_savings_v2(uuid,numeric,currency_code,date,uuid,text) to service_role; grant execute on function withdraw_from_savings_v2(uuid,numeric,currency_code,date,uuid,text) to authenticated;
revoke all on function month_end_ledger(uuid,date) from public, anon, authenticated, service_role; grant execute on function month_end_ledger(uuid,date) to service_role;
revoke all on function admin_rewards_referral_approve(uuid,bigint) from public, anon, authenticated, service_role; grant execute on function admin_rewards_referral_approve(uuid,bigint) to service_role;
revoke all on function update_subscription_and_re(uuid,jsonb,jsonb) from public, anon, authenticated, service_role; grant execute on function update_subscription_and_re(uuid,jsonb,jsonb) to service_role;
revoke all on function sms_discard_message(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function sms_discard_message(uuid,uuid) to service_role;
revoke all on function referral_ensure_code(uuid) from public, anon, authenticated, service_role; grant execute on function referral_ensure_code(uuid) to service_role;
revoke all on function usage_resets_seen(uuid) from public, anon, authenticated, service_role; grant execute on function usage_resets_seen(uuid) to service_role;
revoke all on function rewards_touch(uuid) from public, anon, authenticated, service_role; grant execute on function rewards_touch(uuid) to service_role;
revoke all on function month_end_due_users(uuid,integer,uuid) from public, anon, authenticated, service_role; grant execute on function month_end_due_users(uuid,integer,uuid) to service_role;
revoke all on function deposit_to_savings_v2(uuid,numeric,currency_code,date,uuid,text) from public, anon, authenticated, service_role; grant execute on function deposit_to_savings_v2(uuid,numeric,currency_code,date,uuid,text) to service_role; grant execute on function deposit_to_savings_v2(uuid,numeric,currency_code,date,uuid,text) to authenticated;
revoke all on function ai_chat_error_check() from public, anon, authenticated, service_role; grant execute on function ai_chat_error_check() to service_role;
revoke all on function ai_quota_settle(uuid,uuid,numeric,integer,integer,integer,text,text,integer,text,integer,bigint,boolean,boolean) from public, anon, authenticated, service_role; grant execute on function ai_quota_settle(uuid,uuid,numeric,integer,integer,integer,text,text,integer,text,integer,bigint,boolean,boolean) to service_role;
revoke all on function payment_methods_guard() from public, anon, authenticated, service_role; grant execute on function payment_methods_guard() to service_role;
revoke all on function admin_audit_immutable() from public, anon, authenticated, service_role; grant execute on function admin_audit_immutable() to service_role;
revoke all on function billing_enabled() from public, anon, authenticated, service_role; grant execute on function billing_enabled() to service_role;
revoke all on function support_reserve_upload(uuid,text,bigint,bigint) from public, anon, authenticated, service_role; grant execute on function support_reserve_upload(uuid,text,bigint,bigint) to service_role;
revoke all on function sms_mark_acked(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function sms_mark_acked(uuid,uuid) to service_role;
revoke all on function support_transition(uuid,text,text,uuid,uuid) from public, anon, authenticated, service_role; grant execute on function support_transition(uuid,text,text,uuid,uuid) to service_role;
revoke all on function sync_table_delta(text,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function sync_table_delta(text,timestamp with time zone) to authenticated; grant execute on function sync_table_delta(text,timestamp with time zone) to service_role;
revoke all on function sms_template_stamp_quarantine() from public, anon, authenticated, service_role; grant execute on function sms_template_stamp_quarantine() to service_role;
revoke all on function sms_coverage_by_bank() from public, anon, authenticated, service_role; grant execute on function sms_coverage_by_bank() to service_role;
revoke all on function record_client_crash_v2(text,text,text,text,text,text,text,text,text,uuid,text,text,timestamp with time zone,text) from public, anon, authenticated, service_role; grant execute on function record_client_crash_v2(text,text,text,text,text,text,text,text,text,uuid,text,text,timestamp with time zone,text) to service_role;
revoke all on function support_release_upload(uuid,text) from public, anon, authenticated, service_role; grant execute on function support_release_upload(uuid,text) to service_role;
revoke all on function admin_ticket_counts() from public, anon, authenticated, service_role; grant execute on function admin_ticket_counts() to service_role;
revoke all on function find_unclaimed_debt_payment(uuid,uuid,date,numeric,uuid,uuid) from public, anon, authenticated, service_role; grant execute on function find_unclaimed_debt_payment(uuid,uuid,date,numeric,uuid,uuid) to service_role;
revoke all on function touch_income_events_updated_at() from public, anon, authenticated, service_role; grant execute on function touch_income_events_updated_at() to service_role;
revoke all on function loyalty_tier_on_change() from public, anon, authenticated, service_role; grant execute on function loyalty_tier_on_change() to service_role;
revoke all on function sms_run_pending_discards(uuid) from public, anon, authenticated, service_role; grant execute on function sms_run_pending_discards(uuid) to service_role;
revoke all on function sms_promotion_candidates() from public, anon, authenticated, service_role; grant execute on function sms_promotion_candidates() to service_role;
revoke all on function correct_savings_balance_v2(uuid,numeric,date,uuid,text) from public, anon, authenticated, service_role; grant execute on function correct_savings_balance_v2(uuid,numeric,date,uuid,text) to service_role; grant execute on function correct_savings_balance_v2(uuid,numeric,date,uuid,text) to authenticated;
revoke all on function loyalty_apply_cosmetic(text,text) from public, anon, authenticated, service_role; grant execute on function loyalty_apply_cosmetic(text,text) to authenticated; grant execute on function loyalty_apply_cosmetic(text,text) to service_role;
revoke all on function loyalty_credits() from public, anon, authenticated, service_role; grant execute on function loyalty_credits() to authenticated; grant execute on function loyalty_credits() to service_role;
revoke all on function spark_open_trial(uuid,timestamp with time zone,timestamp with time zone,integer) from public, anon, authenticated, service_role; grant execute on function spark_open_trial(uuid,timestamp with time zone,timestamp with time zone,integer) to service_role;
revoke all on function client_crash_stamp_resolved() from public, anon, authenticated, service_role; grant execute on function client_crash_stamp_resolved() to service_role;
revoke all on function referral_inviter_first_name(text) from public, anon, authenticated, service_role; grant execute on function referral_inviter_first_name(text) to service_role;
revoke all on function coming_soon_notify(text) from public, anon, authenticated, service_role; grant execute on function coming_soon_notify(text) to authenticated; grant execute on function coming_soon_notify(text) to service_role;
revoke all on function referral_evaluate(uuid,integer) from public, anon, authenticated, service_role; grant execute on function referral_evaluate(uuid,integer) to service_role;
revoke all on function cleanup_abandoned_anon_users() from public, anon, authenticated, service_role; grant execute on function cleanup_abandoned_anon_users() to service_role;
revoke all on function stay_offer_claim(uuid) from public, anon, authenticated, service_role; grant execute on function stay_offer_claim(uuid) to service_role;
revoke all on function sms_try_pair(uuid,uuid,timestamp with time zone,integer,numeric,boolean,text[],numeric,text,text,boolean,text,text,uuid,boolean) from public, anon, authenticated, service_role; grant execute on function sms_try_pair(uuid,uuid,timestamp with time zone,integer,numeric,boolean,text[],numeric,text,text,boolean,text,text,uuid,boolean) to service_role;
revoke all on function admin_rewards_set_streak(uuid,uuid,integer,smallint,date) from public, anon, authenticated, service_role; grant execute on function admin_rewards_set_streak(uuid,uuid,integer,smallint,date) to service_role;
revoke all on function bump_sms_keyword(text,text) from public, anon, authenticated, service_role; grant execute on function bump_sms_keyword(text,text) to authenticated; grant execute on function bump_sms_keyword(text,text) to service_role;
revoke all on function referrals_on_invitee_deleted() from public, anon, authenticated, service_role; grant execute on function referrals_on_invitee_deleted() to service_role;
revoke all on function budget_plans_limit() from public, anon, authenticated, service_role; grant execute on function budget_plans_limit() to service_role;
revoke all on function housekeeping(integer) from public, anon, authenticated, service_role; grant execute on function housekeeping(integer) to service_role;
revoke all on function latest_balance_reports() from public, anon, authenticated, service_role; grant execute on function latest_balance_reports() to authenticated; grant execute on function latest_balance_reports() to service_role;
revoke all on function record_client_crash(text,text,text,text,text,text,text,text,text,uuid,text,text,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function record_client_crash(text,text,text,text,text,text,text,text,text,uuid,text,text,timestamp with time zone) to service_role;
revoke all on function ai_quota_reserve_v2_core(uuid,uuid,text,numeric) from public, anon, authenticated, service_role; grant execute on function ai_quota_reserve_v2_core(uuid,uuid,text,numeric) to service_role;
revoke all on function admin_rate_hit(text,integer,integer) from public, anon, authenticated, service_role; grant execute on function admin_rate_hit(text,integer,integer) to service_role;
revoke all on function promo_apply_banked(uuid) from public, anon, authenticated, service_role; grant execute on function promo_apply_banked(uuid) to service_role;
revoke all on function support_message_bump() from public, anon, authenticated, service_role; grant execute on function support_message_bump() to service_role;
revoke all on function sms_s3_apply(text,text,uuid[],jsonb) from public, anon, authenticated, service_role; grant execute on function sms_s3_apply(text,text,uuid[],jsonb) to service_role;
revoke all on function rls_auto_enable() from public, anon, authenticated, service_role; grant execute on function rls_auto_enable() to service_role;
revoke all on function waitlist_share_code() from public, anon, authenticated, service_role; grant execute on function waitlist_share_code() to service_role;
revoke all on function second_factor_verified(uuid,uuid,jsonb) from public, anon, authenticated, service_role; grant execute on function second_factor_verified(uuid,uuid,jsonb) to service_role;
revoke all on function cast_feedback_vote(uuid,uuid,integer,integer) from public, anon, authenticated, service_role; grant execute on function cast_feedback_vote(uuid,uuid,integer,integer) to service_role;
revoke all on function admin_push_platform_counts() from public, anon, authenticated, service_role; grant execute on function admin_push_platform_counts() to service_role;
revoke all on function admin_rewards_trial_end(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function admin_rewards_trial_end(uuid,uuid) to service_role;
revoke all on function bump_sms_template_failure(uuid,boolean,text) from public, anon, authenticated, service_role; grant execute on function bump_sms_template_failure(uuid,boolean,text) to service_role;
revoke all on function learn_sms_sender_currency(uuid,text,currency_code,boolean) from public, anon, authenticated, service_role; grant execute on function learn_sms_sender_currency(uuid,text,currency_code,boolean) to authenticated; grant execute on function learn_sms_sender_currency(uuid,text,currency_code,boolean) to service_role;
revoke all on function loyalty_tier_key(integer,boolean,boolean) from public, anon, authenticated, service_role; grant execute on function loyalty_tier_key(integer,boolean,boolean) to service_role;
revoke all on function upsert_merchant_category(text,expense_category,text,text) from public, anon, authenticated, service_role; grant execute on function upsert_merchant_category(text,expense_category,text,text) to service_role;
revoke all on function referral_clawback(bigint,text) from public, anon, authenticated, service_role; grant execute on function referral_clawback(bigint,text) to service_role;
revoke all on function support_sla_hours(text,text) from public, anon, authenticated, service_role; grant execute on function support_sla_hours(text,text) to service_role;
revoke all on function record_sms_template_signal() from public, anon, authenticated, service_role; grant execute on function record_sms_template_signal() to service_role;
revoke all on function ai_cost_usd_micro(text,integer,integer,integer,integer,bigint) from public, anon, authenticated, service_role; grant execute on function ai_cost_usd_micro(text,integer,integer,integer,integer,bigint) to authenticated; grant execute on function ai_cost_usd_micro(text,integer,integer,integer,integer,bigint) to service_role;
revoke all on function spark_available(uuid,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function spark_available(uuid,timestamp with time zone) to service_role;
revoke all on function payment_methods_sms_cap() from public, anon, authenticated, service_role; grant execute on function payment_methods_sms_cap() to service_role;
revoke all on function support_submit(uuid,text,text,text,text,text,text,text,real,text,text,jsonb,boolean) from public, anon, authenticated, service_role; grant execute on function support_submit(uuid,text,text,text,text,text,text,text,real,text,text,jsonb,boolean) to service_role;
revoke all on function db_retention() from public, anon, authenticated, service_role; grant execute on function db_retention() to service_role;
revoke all on function cancel_subscription(uuid) from public, anon, authenticated, service_role; grant execute on function cancel_subscription(uuid) to service_role;
revoke all on function admin_rewards_sparks_ledger(uuid,integer) from public, anon, authenticated, service_role; grant execute on function admin_rewards_sparks_ledger(uuid,integer) to service_role;
revoke all on function touch_income_sources_updated_at() from public, anon, authenticated, service_role; grant execute on function touch_income_sources_updated_at() to service_role;
revoke all on function push_token_sweep() from public, anon, authenticated, service_role; grant execute on function push_token_sweep() to service_role;
revoke all on function record_paywall_view(uuid,text,text) from public, anon, authenticated, service_role; grant execute on function record_paywall_view(uuid,text,text) to service_role;
revoke all on function adjust_pocket_balance(uuid,uuid,numeric,savings_transaction_kind,uuid,uuid,date,text,text) from public, anon, authenticated, service_role; grant execute on function adjust_pocket_balance(uuid,uuid,numeric,savings_transaction_kind,uuid,uuid,date,text,text) to service_role;
revoke all on function trial_claim(uuid,text,text) from public, anon, authenticated, service_role; grant execute on function trial_claim(uuid,text,text) to service_role;
revoke all on function assert_debt_owned(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function assert_debt_owned(uuid,uuid) to service_role;
revoke all on function admin_deliveries_mark(jsonb) from public, anon, authenticated, service_role; grant execute on function admin_deliveries_mark(jsonb) to service_role;
revoke all on function sms_repayment_fee_proven(sms_parse_log,sms_parse_log,text) from public, anon, authenticated, service_role; grant execute on function sms_repayment_fee_proven(sms_parse_log,sms_parse_log,text) to authenticated; grant execute on function sms_repayment_fee_proven(sms_parse_log,sms_parse_log,text) to service_role;
revoke all on function integration_outbox_claim(integer) from public, anon, authenticated, service_role; grant execute on function integration_outbox_claim(integer) to service_role;
revoke all on function sms_pair_guards_ok(sms_parse_log,sms_parse_log,text,text,text) from public, anon, authenticated, service_role; grant execute on function sms_pair_guards_ok(sms_parse_log,sms_parse_log,text,text,text) to authenticated; grant execute on function sms_pair_guards_ok(sms_parse_log,sms_parse_log,text,text,text) to service_role;
revoke all on function admin_user_overview(uuid) from public, anon, authenticated, service_role; grant execute on function admin_user_overview(uuid) to service_role;
revoke all on function bump_sms_template_failure_v2(uuid,boolean,text,uuid) from public, anon, authenticated, service_role; grant execute on function bump_sms_template_failure_v2(uuid,boolean,text,uuid) to service_role;
revoke all on function ai_spend_today() from public, anon, authenticated, service_role; grant execute on function ai_spend_today() to service_role;
revoke all on function admin_rewards_pro_remove(uuid,uuid,text) from public, anon, authenticated, service_role; grant execute on function admin_rewards_pro_remove(uuid,uuid,text) to service_role;
revoke all on function waitlist_join(text,text,text,text,text,text,text,text,text,text,text,text,text,text,text) from public, anon, authenticated, service_role; grant execute on function waitlist_join(text,text,text,text,text,text,text,text,text,text,text,text,text,text,text) to service_role;
revoke all on function sync_pull(timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function sync_pull(timestamp with time zone) to authenticated; grant execute on function sync_pull(timestamp with time zone) to service_role;
revoke all on function devices_supersede(uuid,text,text) from public, anon, authenticated, service_role; grant execute on function devices_supersede(uuid,text,text) to service_role;
revoke all on function admin_signup_series(integer) from public, anon, authenticated, service_role; grant execute on function admin_signup_series(integer) to service_role;
revoke all on function reactivate_subscription(uuid) from public, anon, authenticated, service_role; grant execute on function reactivate_subscription(uuid) to service_role;
revoke all on function sms_tick() from public, anon, authenticated, service_role; grant execute on function sms_tick() to service_role;
revoke all on function rewards_admin_audit(uuid,text,uuid,text,jsonb) from public, anon, authenticated, service_role; grant execute on function rewards_admin_audit(uuid,text,uuid,text,jsonb) to service_role;
revoke all on function increment_sms_template_match_count(uuid) from public, anon, authenticated, service_role; grant execute on function increment_sms_template_match_count(uuid) to service_role;
revoke all on function admin_rewards_founder_remove(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function admin_rewards_founder_remove(uuid,uuid) to service_role;
revoke all on function referral_my_summary() from public, anon, authenticated, service_role; grant execute on function referral_my_summary() to authenticated; grant execute on function referral_my_summary() to service_role;
revoke all on function admin_sms_health(integer) from public, anon, authenticated, service_role; grant execute on function admin_sms_health(integer) to service_role;
revoke all on function admin_rewards_loyalty_reset(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function admin_rewards_loyalty_reset(uuid,uuid) to service_role;
revoke all on function admin_rewards_unbank_pro_days(uuid,uuid) from public, anon, authenticated, service_role; grant execute on function admin_rewards_unbank_pro_days(uuid,uuid) to service_role;
revoke all on function support_set_priority(uuid,text,uuid,boolean) from public, anon, authenticated, service_role; grant execute on function support_set_priority(uuid,text,uuid,boolean) to service_role;
revoke all on function publish_email_template(text,text,uuid) from public, anon, authenticated, service_role; grant execute on function publish_email_template(text,text,uuid) to service_role;
revoke all on function usage_reset(uuid,text,uuid,text) from public, anon, authenticated, service_role; grant execute on function usage_reset(uuid,text,uuid,text) to service_role;
revoke all on function ai_quota_status(uuid) from public, anon, authenticated, service_role; grant execute on function ai_quota_status(uuid) to service_role;
revoke all on function support_submit_v2(uuid,text,text,text,text,text,text,text,real,text,text,jsonb,text,text[]) from public, anon, authenticated, service_role; grant execute on function support_submit_v2(uuid,text,text,text,text,text,text,text,real,text,text,jsonb,text,text[]) to service_role;
revoke all on function admin_email_status_counts(text,text,timestamp with time zone,timestamp with time zone,text) from public, anon, authenticated, service_role; grant execute on function admin_email_status_counts(text,text,timestamp with time zone,timestamp with time zone,text) to service_role;
revoke all on function jsonb_counts_add(jsonb,jsonb) from public, anon, authenticated, service_role; grant execute on function jsonb_counts_add(jsonb,jsonb) to authenticated; grant execute on function jsonb_counts_add(jsonb,jsonb) to service_role;
revoke all on function add_sms_debt_payment_with_expense(uuid,uuid,jsonb,jsonb) from public, anon, authenticated, service_role; grant execute on function add_sms_debt_payment_with_expense(uuid,uuid,jsonb,jsonb) to service_role;
revoke all on function user_settings_sms_first_on() from public, anon, authenticated, service_role; grant execute on function user_settings_sms_first_on() to service_role;
revoke all on function api_rate_hit(text,integer,integer) from public, anon, authenticated, service_role; grant execute on function api_rate_hit(text,integer,integer) to service_role;
revoke all on function sms_review_pack(date,date) from public, anon, authenticated, service_role; grant execute on function sms_review_pack(date,date) to service_role;
revoke all on function admin_guard_system_roles() from public, anon, authenticated, service_role; grant execute on function admin_guard_system_roles() to service_role;
revoke all on function referral_redeem(uuid,text,text,text,text,text,boolean) from public, anon, authenticated, service_role; grant execute on function referral_redeem(uuid,text,text,text,text,text,boolean) to service_role;
revoke all on function notification_due_users(timestamp with time zone,uuid,integer) from public, anon, authenticated, service_role; grant execute on function notification_due_users(timestamp with time zone,uuid,integer) to service_role;
revoke all on function refresh_user_milestones() from public, anon, authenticated, service_role; grant execute on function refresh_user_milestones() to service_role;
revoke all on function notifications_tick() from public, anon, authenticated, service_role; grant execute on function notifications_tick() to service_role;
revoke all on function admin_retention_days(integer) from public, anon, authenticated, service_role; grant execute on function admin_retention_days(integer) to service_role;
revoke all on function withdraw_from_savings(uuid,numeric,currency_code,text,date,uuid) from public, anon, authenticated, service_role; grant execute on function withdraw_from_savings(uuid,numeric,currency_code,text,date,uuid) to service_role;
revoke all on function referral_reward(bigint,boolean) from public, anon, authenticated, service_role; grant execute on function referral_reward(bigint,boolean) to service_role;
revoke all on function billing_apply(uuid,text,text,bigint,jsonb) from public, anon, authenticated, service_role; grant execute on function billing_apply(uuid,text,text,bigint,jsonb) to service_role;
revoke all on function user_id_by_email(text) from public, anon, authenticated, service_role; grant execute on function user_id_by_email(text) to service_role;
revoke all on function remember_merchant_category_on_edit() from public, anon, authenticated, service_role; grant execute on function remember_merchant_category_on_edit() to service_role;
revoke all on function sync_staff_claim() from public, anon, authenticated, service_role; grant execute on function sync_staff_claim() to service_role;
revoke all on function loyalty_refresh_tier(uuid) from public, anon, authenticated, service_role; grant execute on function loyalty_refresh_tier(uuid) to service_role;
revoke all on function bump_sms_sender(text,boolean) from public, anon, authenticated, service_role; grant execute on function bump_sms_sender(text,boolean) to authenticated; grant execute on function bump_sms_sender(text,boolean) to service_role;
revoke all on function correct_savings_balance(uuid,numeric,text,uuid) from public, anon, authenticated, service_role; grant execute on function correct_savings_balance(uuid,numeric,text,uuid) to service_role;
revoke all on function admin_has_grant(uuid,uuid,text) from public, anon, authenticated, service_role; grant execute on function admin_has_grant(uuid,uuid,text) to service_role;
revoke all on function admin_user_directory(text,integer,integer,text,text,text,boolean,boolean) from public, anon, authenticated, service_role; grant execute on function admin_user_directory(text,integer,integer,text,text,text,boolean,boolean) to service_role;
revoke all on function admin_notify_tick() from public, anon, authenticated, service_role; grant execute on function admin_notify_tick() to service_role;
revoke all on function ai_quota_reserve_v2(uuid,uuid,text,numeric,boolean,uuid) from public, anon, authenticated, service_role; grant execute on function ai_quota_reserve_v2(uuid,uuid,text,numeric,boolean,uuid) to service_role;
revoke all on function expenses_autolink_debt_payment() from public, anon, authenticated, service_role; grant execute on function expenses_autolink_debt_payment() to service_role;
revoke all on function admin_entitlement_counts() from public, anon, authenticated, service_role; grant execute on function admin_entitlement_counts() to service_role;
revoke all on function loyalty_shop_buy(text) from public, anon, authenticated, service_role; grant execute on function loyalty_shop_buy(text) to authenticated; grant execute on function loyalty_shop_buy(text) to service_role;
revoke all on function sms_s3_revert(text,text) from public, anon, authenticated, service_role; grant execute on function sms_s3_revert(text,text) to service_role;
revoke all on function entitlement_grants(text,timestamp with time zone,timestamp with time zone,timestamp with time zone,timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function entitlement_grants(text,timestamp with time zone,timestamp with time zone,timestamp with time zone,timestamp with time zone) to authenticated; grant execute on function entitlement_grants(text,timestamp with time zone,timestamp with time zone,timestamp with time zone,timestamp with time zone) to service_role;
revoke all on function sync_pull_v2(timestamp with time zone) from public, anon, authenticated, service_role; grant execute on function sync_pull_v2(timestamp with time zone) to authenticated; grant execute on function sync_pull_v2(timestamp with time zone) to service_role;
revoke all on function stay_offer_state(uuid) from public, anon, authenticated, service_role; grant execute on function stay_offer_state(uuid) to service_role;
revoke all on function support_assign(uuid,uuid,text,uuid) from public, anon, authenticated, service_role; grant execute on function support_assign(uuid,uuid,text,uuid) to service_role;
revoke all on function spark_charge(uuid,integer,uuid,text) from public, anon, authenticated, service_role; grant execute on function spark_charge(uuid,integer,uuid,text) to service_role;
revoke all on function spark_restore_plan_period(uuid) from public, anon, authenticated, service_role; grant execute on function spark_restore_plan_period(uuid) to service_role;
revoke all on function sms_last4_match(text,text) from public, anon, authenticated, service_role; grant execute on function sms_last4_match(text,text) to authenticated; grant execute on function sms_last4_match(text,text) to service_role;
revoke all on function loyalty_record_week_check(text) from public, anon, authenticated, service_role; grant execute on function loyalty_record_week_check(text) to authenticated; grant execute on function loyalty_record_week_check(text) to service_role;
revoke all on function billing_note(uuid,text,text,bigint) from public, anon, authenticated, service_role; grant execute on function billing_note(uuid,text,text,bigint) to service_role;
revoke all on function loyalty_pro_active(uuid) from public, anon, authenticated, service_role; grant execute on function loyalty_pro_active(uuid) to service_role;
revoke all on function sms_heal_stuck() from public, anon, authenticated, service_role; grant execute on function sms_heal_stuck() to service_role;
revoke all on function referrals_enabled() from public, anon, authenticated, service_role; grant execute on function referrals_enabled() to service_role;
revoke all on function loyalty_decide_credit_name(uuid,boolean) from public, anon, authenticated, service_role; grant execute on function loyalty_decide_credit_name(uuid,boolean) to service_role;
revoke all on function ai_effective_limits(uuid) from public, anon, authenticated, service_role; grant execute on function ai_effective_limits(uuid) to service_role;
revoke all on function debt_payments_autolink_expense() from public, anon, authenticated, service_role; grant execute on function debt_payments_autolink_expense() to service_role;
revoke all on function loyalty_close_periods(uuid) from public, anon, authenticated, service_role; grant execute on function loyalty_close_periods(uuid) to service_role;
revoke all on function entitlements_state(uuid) from public, anon, authenticated, service_role; grant execute on function entitlements_state(uuid) to service_role;
revoke all on function ai_quota_settle_core(uuid,uuid,numeric,integer,integer,integer,text,text,integer,text,integer,bigint) from public, anon, authenticated, service_role; grant execute on function ai_quota_settle_core(uuid,uuid,numeric,integer,integer,integer,text,text,integer,text,integer,bigint) to service_role;
revoke all on function record_second_factor(uuid,uuid,text) from public, anon, authenticated, service_role; grant execute on function record_second_factor(uuid,uuid,text) to service_role;
revoke all on function check_email_status(text) from public, anon, authenticated, service_role; grant execute on function check_email_status(text) to service_role;
revoke all on function loyalty_request_credit_name(text) from public, anon, authenticated, service_role; grant execute on function loyalty_request_credit_name(text) to authenticated; grant execute on function loyalty_request_credit_name(text) to service_role;
revoke all on function admin_granted_users(uuid,uuid[]) from public, anon, authenticated, service_role; grant execute on function admin_granted_users(uuid,uuid[]) to service_role;
revoke all on function admin_trial_grants_daily(integer) from public, anon, authenticated, service_role; grant execute on function admin_trial_grants_daily(integer) to service_role;
revoke all on function loyalty_week_summary() from public, anon, authenticated, service_role; grant execute on function loyalty_week_summary() to authenticated; grant execute on function loyalty_week_summary() to service_role;
revoke all on function admin_rewards_founder_set(uuid,uuid,smallint) from public, anon, authenticated, service_role; grant execute on function admin_rewards_founder_set(uuid,uuid,smallint) to service_role;
revoke all on function savings_balance_drift() from public, anon, authenticated, service_role; grant execute on function savings_balance_drift() to service_role;
revoke all on function spark_pack_refund(text) from public, anon, authenticated, service_role; grant execute on function spark_pack_refund(text) to service_role;
revoke all on function admin_rewards_referral_revoke(uuid,bigint) from public, anon, authenticated, service_role; grant execute on function admin_rewards_referral_revoke(uuid,bigint) to service_role;
revoke all on function loyalty_founder_bar(uuid[]) from public, anon, authenticated, service_role; grant execute on function loyalty_founder_bar(uuid[]) to service_role;
revoke all on function loyalty_refresh_pro_tiers() from public, anon, authenticated, service_role; grant execute on function loyalty_refresh_pro_tiers() to service_role;
revoke all on function admin_retention(integer) from public, anon, authenticated, service_role; grant execute on function admin_retention(integer) to service_role;
revoke all on function detect_zero_variance_templates(integer) from public, anon, authenticated, service_role; grant execute on function detect_zero_variance_templates(integer) to service_role;
revoke all on function set_updated_at() from public, anon, authenticated, service_role; grant execute on function set_updated_at() to service_role;
revoke all on function ai_default_limits() from public, anon, authenticated, service_role; grant execute on function ai_default_limits() to authenticated; grant execute on function ai_default_limits() to service_role;
revoke all on function check_sms_promotion_eligibility() from public, anon, authenticated, service_role; grant execute on function check_sms_promotion_eligibility() to service_role;
revoke all on function loyalty_next_founder_number() from public, anon, authenticated, service_role; grant execute on function loyalty_next_founder_number() to service_role;
revoke all on function admin_guard_owner() from public, anon, authenticated, service_role; grant execute on function admin_guard_owner() to service_role;
revoke all on public.admin_trusted_devices from anon, authenticated, service_role; grant INSERT on public.admin_trusted_devices to service_role; grant SELECT on public.admin_trusted_devices to service_role; grant UPDATE on public.admin_trusted_devices to service_role; grant DELETE on public.admin_trusted_devices to service_role; grant TRUNCATE on public.admin_trusted_devices to service_role; grant REFERENCES on public.admin_trusted_devices to service_role; grant TRIGGER on public.admin_trusted_devices to service_role;
revoke all on public.admin_todos from anon, authenticated, service_role; grant INSERT on public.admin_todos to service_role; grant SELECT on public.admin_todos to service_role; grant UPDATE on public.admin_todos to service_role; grant DELETE on public.admin_todos to service_role; grant TRUNCATE on public.admin_todos to service_role; grant REFERENCES on public.admin_todos to service_role; grant TRIGGER on public.admin_todos to service_role;
revoke all on public.admin_notification_deliveries from anon, authenticated, service_role; grant INSERT on public.admin_notification_deliveries to service_role; grant SELECT on public.admin_notification_deliveries to service_role; grant UPDATE on public.admin_notification_deliveries to service_role; grant DELETE on public.admin_notification_deliveries to service_role; grant TRUNCATE on public.admin_notification_deliveries to service_role; grant REFERENCES on public.admin_notification_deliveries to service_role; grant TRIGGER on public.admin_notification_deliveries to service_role;
revoke all on public.admin_notify_routes from anon, authenticated, service_role; grant INSERT on public.admin_notify_routes to service_role; grant SELECT on public.admin_notify_routes to service_role; grant UPDATE on public.admin_notify_routes to service_role; grant DELETE on public.admin_notify_routes to service_role; grant TRUNCATE on public.admin_notify_routes to service_role; grant REFERENCES on public.admin_notify_routes to service_role; grant TRIGGER on public.admin_notify_routes to service_role;
revoke all on public.ai_turns from anon, authenticated, service_role; grant INSERT on public.ai_turns to service_role; grant SELECT on public.ai_turns to service_role; grant UPDATE on public.ai_turns to service_role; grant DELETE on public.ai_turns to service_role; grant TRUNCATE on public.ai_turns to service_role; grant REFERENCES on public.ai_turns to service_role; grant TRIGGER on public.ai_turns to service_role;
revoke all on public.payment_methods from anon, authenticated, service_role; grant INSERT on public.payment_methods to authenticated; grant SELECT on public.payment_methods to authenticated; grant UPDATE on public.payment_methods to authenticated; grant DELETE on public.payment_methods to authenticated; grant INSERT on public.payment_methods to service_role; grant SELECT on public.payment_methods to service_role; grant UPDATE on public.payment_methods to service_role; grant DELETE on public.payment_methods to service_role; grant TRUNCATE on public.payment_methods to service_role; grant REFERENCES on public.payment_methods to service_role; grant TRIGGER on public.payment_methods to service_role;
revoke all on public.receipts from anon, authenticated, service_role; grant INSERT on public.receipts to authenticated; grant SELECT on public.receipts to authenticated; grant UPDATE on public.receipts to authenticated; grant DELETE on public.receipts to authenticated; grant INSERT on public.receipts to service_role; grant SELECT on public.receipts to service_role; grant UPDATE on public.receipts to service_role; grant DELETE on public.receipts to service_role; grant TRUNCATE on public.receipts to service_role; grant REFERENCES on public.receipts to service_role; grant TRIGGER on public.receipts to service_role;
revoke all on public.profiles from anon, authenticated, service_role; grant INSERT on public.profiles to authenticated; grant SELECT on public.profiles to authenticated; grant UPDATE on public.profiles to authenticated; grant INSERT on public.profiles to service_role; grant SELECT on public.profiles to service_role; grant UPDATE on public.profiles to service_role; grant DELETE on public.profiles to service_role; grant TRUNCATE on public.profiles to service_role; grant REFERENCES on public.profiles to service_role; grant TRIGGER on public.profiles to service_role;
revoke all on public.income_sources from anon, authenticated, service_role; grant INSERT on public.income_sources to authenticated; grant SELECT on public.income_sources to authenticated; grant UPDATE on public.income_sources to authenticated; grant DELETE on public.income_sources to authenticated; grant INSERT on public.income_sources to service_role; grant SELECT on public.income_sources to service_role; grant UPDATE on public.income_sources to service_role; grant DELETE on public.income_sources to service_role; grant TRUNCATE on public.income_sources to service_role; grant REFERENCES on public.income_sources to service_role; grant TRIGGER on public.income_sources to service_role;
revoke all on public.support_tickets from anon, authenticated, service_role; grant INSERT on public.support_tickets to service_role; grant SELECT on public.support_tickets to service_role; grant UPDATE on public.support_tickets to service_role; grant DELETE on public.support_tickets to service_role; grant TRUNCATE on public.support_tickets to service_role; grant REFERENCES on public.support_tickets to service_role; grant TRIGGER on public.support_tickets to service_role;
revoke all on public.support_ticket_events from anon, authenticated, service_role; grant INSERT on public.support_ticket_events to service_role; grant SELECT on public.support_ticket_events to service_role; grant UPDATE on public.support_ticket_events to service_role; grant DELETE on public.support_ticket_events to service_role; grant TRUNCATE on public.support_ticket_events to service_role; grant REFERENCES on public.support_ticket_events to service_role; grant TRIGGER on public.support_ticket_events to service_role;
revoke all on public.support_ticket_assignees from anon, authenticated, service_role; grant INSERT on public.support_ticket_assignees to service_role; grant SELECT on public.support_ticket_assignees to service_role; grant UPDATE on public.support_ticket_assignees to service_role; grant DELETE on public.support_ticket_assignees to service_role; grant TRUNCATE on public.support_ticket_assignees to service_role; grant REFERENCES on public.support_ticket_assignees to service_role; grant TRIGGER on public.support_ticket_assignees to service_role;
revoke all on public.savings_month_summary from anon, authenticated, service_role; grant SELECT on public.savings_month_summary to authenticated; grant INSERT on public.savings_month_summary to service_role; grant SELECT on public.savings_month_summary to service_role; grant UPDATE on public.savings_month_summary to service_role; grant DELETE on public.savings_month_summary to service_role; grant TRUNCATE on public.savings_month_summary to service_role; grant REFERENCES on public.savings_month_summary to service_role; grant TRIGGER on public.savings_month_summary to service_role;
revoke all on public.card_credit_rules from anon, authenticated, service_role; grant INSERT on public.card_credit_rules to service_role; grant SELECT on public.card_credit_rules to service_role; grant UPDATE on public.card_credit_rules to service_role; grant DELETE on public.card_credit_rules to service_role; grant TRUNCATE on public.card_credit_rules to service_role; grant REFERENCES on public.card_credit_rules to service_role; grant TRIGGER on public.card_credit_rules to service_role;
revoke all on public.ai_model_alerts from anon, authenticated, service_role; grant INSERT on public.ai_model_alerts to service_role; grant SELECT on public.ai_model_alerts to service_role; grant UPDATE on public.ai_model_alerts to service_role; grant DELETE on public.ai_model_alerts to service_role; grant TRUNCATE on public.ai_model_alerts to service_role; grant REFERENCES on public.ai_model_alerts to service_role; grant TRIGGER on public.ai_model_alerts to service_role;
revoke all on public.pro_promo_grants from anon, authenticated, service_role; grant INSERT on public.pro_promo_grants to service_role; grant SELECT on public.pro_promo_grants to service_role; grant UPDATE on public.pro_promo_grants to service_role; grant DELETE on public.pro_promo_grants to service_role; grant TRUNCATE on public.pro_promo_grants to service_role; grant REFERENCES on public.pro_promo_grants to service_role; grant TRIGGER on public.pro_promo_grants to service_role; grant SELECT on public.pro_promo_grants to authenticated;
revoke all on public.loyalty_action_days from anon, authenticated, service_role; grant INSERT on public.loyalty_action_days to service_role; grant SELECT on public.loyalty_action_days to service_role; grant UPDATE on public.loyalty_action_days to service_role; grant DELETE on public.loyalty_action_days to service_role; grant TRUNCATE on public.loyalty_action_days to service_role; grant REFERENCES on public.loyalty_action_days to service_role; grant TRIGGER on public.loyalty_action_days to service_role;
revoke all on public.gate3_preview_monthly from anon, authenticated, service_role; grant INSERT on public.gate3_preview_monthly to service_role; grant SELECT on public.gate3_preview_monthly to service_role; grant UPDATE on public.gate3_preview_monthly to service_role; grant DELETE on public.gate3_preview_monthly to service_role; grant TRUNCATE on public.gate3_preview_monthly to service_role; grant REFERENCES on public.gate3_preview_monthly to service_role; grant TRIGGER on public.gate3_preview_monthly to service_role;
revoke all on public.account_adjustments from anon, authenticated, service_role; grant INSERT on public.account_adjustments to authenticated; grant SELECT on public.account_adjustments to authenticated; grant UPDATE on public.account_adjustments to authenticated; grant DELETE on public.account_adjustments to authenticated; grant INSERT on public.account_adjustments to service_role; grant SELECT on public.account_adjustments to service_role; grant UPDATE on public.account_adjustments to service_role; grant DELETE on public.account_adjustments to service_role; grant TRUNCATE on public.account_adjustments to service_role; grant REFERENCES on public.account_adjustments to service_role; grant TRIGGER on public.account_adjustments to service_role;
revoke all on public.trusted_devices from anon, authenticated, service_role; grant DELETE on public.trusted_devices to authenticated; grant INSERT on public.trusted_devices to service_role; grant SELECT on public.trusted_devices to service_role; grant UPDATE on public.trusted_devices to service_role; grant DELETE on public.trusted_devices to service_role; grant TRUNCATE on public.trusted_devices to service_role; grant REFERENCES on public.trusted_devices to service_role; grant TRIGGER on public.trusted_devices to service_role;
revoke all on public.sms_ingest_tokens from anon, authenticated, service_role; grant SELECT on public.sms_ingest_tokens to authenticated; grant INSERT on public.sms_ingest_tokens to service_role; grant SELECT on public.sms_ingest_tokens to service_role; grant UPDATE on public.sms_ingest_tokens to service_role; grant DELETE on public.sms_ingest_tokens to service_role; grant TRUNCATE on public.sms_ingest_tokens to service_role; grant REFERENCES on public.sms_ingest_tokens to service_role; grant TRIGGER on public.sms_ingest_tokens to service_role;
revoke all on public.user_settings from anon, authenticated, service_role; grant INSERT on public.user_settings to authenticated; grant SELECT on public.user_settings to authenticated; grant UPDATE on public.user_settings to authenticated; grant INSERT on public.user_settings to service_role; grant SELECT on public.user_settings to service_role; grant UPDATE on public.user_settings to service_role; grant DELETE on public.user_settings to service_role; grant TRUNCATE on public.user_settings to service_role; grant REFERENCES on public.user_settings to service_role; grant TRIGGER on public.user_settings to service_role;
revoke all on public.biometric_devices from anon, authenticated, service_role; grant DELETE on public.biometric_devices to authenticated; grant INSERT on public.biometric_devices to service_role; grant SELECT on public.biometric_devices to service_role; grant UPDATE on public.biometric_devices to service_role; grant DELETE on public.biometric_devices to service_role; grant TRUNCATE on public.biometric_devices to service_role; grant REFERENCES on public.biometric_devices to service_role; grant TRIGGER on public.biometric_devices to service_role;
revoke all on public.account_balance_reports from anon, authenticated, service_role; grant SELECT on public.account_balance_reports to authenticated; grant INSERT on public.account_balance_reports to service_role; grant SELECT on public.account_balance_reports to service_role; grant UPDATE on public.account_balance_reports to service_role; grant DELETE on public.account_balance_reports to service_role; grant TRUNCATE on public.account_balance_reports to service_role; grant REFERENCES on public.account_balance_reports to service_role; grant TRIGGER on public.account_balance_reports to service_role;
revoke all on public.sms_parse_log from anon, authenticated, service_role; grant SELECT on public.sms_parse_log to authenticated; grant INSERT on public.sms_parse_log to service_role; grant SELECT on public.sms_parse_log to service_role; grant UPDATE on public.sms_parse_log to service_role; grant DELETE on public.sms_parse_log to service_role; grant TRUNCATE on public.sms_parse_log to service_role; grant REFERENCES on public.sms_parse_log to service_role; grant TRIGGER on public.sms_parse_log to service_role;
revoke all on public.buddgy_memories from anon, authenticated, service_role; grant INSERT on public.buddgy_memories to authenticated; grant SELECT on public.buddgy_memories to authenticated; grant UPDATE on public.buddgy_memories to authenticated; grant DELETE on public.buddgy_memories to authenticated; grant INSERT on public.buddgy_memories to service_role; grant SELECT on public.buddgy_memories to service_role; grant UPDATE on public.buddgy_memories to service_role; grant DELETE on public.buddgy_memories to service_role; grant TRUNCATE on public.buddgy_memories to service_role; grant REFERENCES on public.buddgy_memories to service_role; grant TRIGGER on public.buddgy_memories to service_role;
revoke all on public.goals from anon, authenticated, service_role; grant INSERT on public.goals to authenticated; grant SELECT on public.goals to authenticated; grant UPDATE on public.goals to authenticated; grant DELETE on public.goals to authenticated; grant INSERT on public.goals to service_role; grant SELECT on public.goals to service_role; grant UPDATE on public.goals to service_role; grant DELETE on public.goals to service_role; grant TRUNCATE on public.goals to service_role; grant REFERENCES on public.goals to service_role; grant TRIGGER on public.goals to service_role;
revoke all on public.ai_chats from anon, authenticated, service_role; grant SELECT on public.ai_chats to authenticated; grant INSERT on public.ai_chats to service_role; grant SELECT on public.ai_chats to service_role; grant UPDATE on public.ai_chats to service_role; grant DELETE on public.ai_chats to service_role; grant TRUNCATE on public.ai_chats to service_role; grant REFERENCES on public.ai_chats to service_role; grant TRIGGER on public.ai_chats to service_role;
revoke all on public.app_analytics_events from anon, authenticated, service_role; grant INSERT on public.app_analytics_events to authenticated; grant SELECT on public.app_analytics_events to authenticated; grant INSERT on public.app_analytics_events to service_role; grant SELECT on public.app_analytics_events to service_role; grant UPDATE on public.app_analytics_events to service_role; grant DELETE on public.app_analytics_events to service_role; grant TRUNCATE on public.app_analytics_events to service_role; grant REFERENCES on public.app_analytics_events to service_role; grant TRIGGER on public.app_analytics_events to service_role;
revoke all on public.admin_audit_log from anon, authenticated, service_role; grant INSERT on public.admin_audit_log to service_role; grant SELECT on public.admin_audit_log to service_role; grant UPDATE on public.admin_audit_log to service_role; grant DELETE on public.admin_audit_log to service_role; grant TRUNCATE on public.admin_audit_log to service_role; grant REFERENCES on public.admin_audit_log to service_role; grant TRIGGER on public.admin_audit_log to service_role;
revoke all on public.budget_categories from anon, authenticated, service_role; grant INSERT on public.budget_categories to authenticated; grant SELECT on public.budget_categories to authenticated; grant UPDATE on public.budget_categories to authenticated; grant DELETE on public.budget_categories to authenticated; grant INSERT on public.budget_categories to service_role; grant SELECT on public.budget_categories to service_role; grant UPDATE on public.budget_categories to service_role; grant DELETE on public.budget_categories to service_role; grant TRUNCATE on public.budget_categories to service_role; grant REFERENCES on public.budget_categories to service_role; grant TRIGGER on public.budget_categories to service_role;
revoke all on public.budget_subcategories from anon, authenticated, service_role; grant INSERT on public.budget_subcategories to authenticated; grant SELECT on public.budget_subcategories to authenticated; grant UPDATE on public.budget_subcategories to authenticated; grant DELETE on public.budget_subcategories to authenticated; grant INSERT on public.budget_subcategories to service_role; grant SELECT on public.budget_subcategories to service_role; grant UPDATE on public.budget_subcategories to service_role; grant DELETE on public.budget_subcategories to service_role; grant TRUNCATE on public.budget_subcategories to service_role; grant REFERENCES on public.budget_subcategories to service_role; grant TRIGGER on public.budget_subcategories to service_role;
revoke all on public.budget_feedback from anon, authenticated, service_role; grant INSERT on public.budget_feedback to authenticated; grant SELECT on public.budget_feedback to authenticated; grant UPDATE on public.budget_feedback to authenticated; grant DELETE on public.budget_feedback to authenticated; grant INSERT on public.budget_feedback to service_role; grant SELECT on public.budget_feedback to service_role; grant UPDATE on public.budget_feedback to service_role; grant DELETE on public.budget_feedback to service_role; grant TRUNCATE on public.budget_feedback to service_role; grant REFERENCES on public.budget_feedback to service_role; grant TRIGGER on public.budget_feedback to service_role;
revoke all on public.budget_plan_activations from anon, authenticated, service_role; grant INSERT on public.budget_plan_activations to authenticated; grant SELECT on public.budget_plan_activations to authenticated; grant UPDATE on public.budget_plan_activations to authenticated; grant DELETE on public.budget_plan_activations to authenticated; grant INSERT on public.budget_plan_activations to service_role; grant SELECT on public.budget_plan_activations to service_role; grant UPDATE on public.budget_plan_activations to service_role; grant DELETE on public.budget_plan_activations to service_role; grant TRUNCATE on public.budget_plan_activations to service_role; grant REFERENCES on public.budget_plan_activations to service_role; grant TRIGGER on public.budget_plan_activations to service_role;
revoke all on public.live_market_data from anon, authenticated, service_role; grant INSERT on public.live_market_data to authenticated; grant SELECT on public.live_market_data to authenticated; grant UPDATE on public.live_market_data to authenticated; grant DELETE on public.live_market_data to authenticated; grant INSERT on public.live_market_data to service_role; grant SELECT on public.live_market_data to service_role; grant UPDATE on public.live_market_data to service_role; grant DELETE on public.live_market_data to service_role; grant TRUNCATE on public.live_market_data to service_role; grant REFERENCES on public.live_market_data to service_role; grant TRIGGER on public.live_market_data to service_role;
revoke all on public.ai_usage_events from anon, authenticated, service_role; grant INSERT on public.ai_usage_events to authenticated; grant SELECT on public.ai_usage_events to authenticated; grant UPDATE on public.ai_usage_events to authenticated; grant DELETE on public.ai_usage_events to authenticated; grant INSERT on public.ai_usage_events to service_role; grant SELECT on public.ai_usage_events to service_role; grant UPDATE on public.ai_usage_events to service_role; grant DELETE on public.ai_usage_events to service_role; grant TRUNCATE on public.ai_usage_events to service_role; grant REFERENCES on public.ai_usage_events to service_role; grant TRIGGER on public.ai_usage_events to service_role;
revoke all on public.admin_roles from anon, authenticated, service_role; grant INSERT on public.admin_roles to service_role; grant SELECT on public.admin_roles to service_role; grant UPDATE on public.admin_roles to service_role; grant DELETE on public.admin_roles to service_role; grant TRUNCATE on public.admin_roles to service_role; grant REFERENCES on public.admin_roles to service_role; grant TRIGGER on public.admin_roles to service_role;
revoke all on public.push_tokens from anon, authenticated, service_role; grant INSERT on public.push_tokens to authenticated; grant SELECT on public.push_tokens to authenticated; grant UPDATE on public.push_tokens to authenticated; grant DELETE on public.push_tokens to authenticated; grant INSERT on public.push_tokens to service_role; grant SELECT on public.push_tokens to service_role; grant UPDATE on public.push_tokens to service_role; grant DELETE on public.push_tokens to service_role; grant TRUNCATE on public.push_tokens to service_role; grant REFERENCES on public.push_tokens to service_role; grant TRIGGER on public.push_tokens to service_role;
revoke all on public.sms_template_signals from anon, authenticated, service_role; grant INSERT on public.sms_template_signals to authenticated; grant SELECT on public.sms_template_signals to authenticated; grant UPDATE on public.sms_template_signals to authenticated; grant DELETE on public.sms_template_signals to authenticated; grant INSERT on public.sms_template_signals to service_role; grant SELECT on public.sms_template_signals to service_role; grant UPDATE on public.sms_template_signals to service_role; grant DELETE on public.sms_template_signals to service_role; grant TRUNCATE on public.sms_template_signals to service_role; grant REFERENCES on public.sms_template_signals to service_role; grant TRIGGER on public.sms_template_signals to service_role;
revoke all on public.admin_biometric_devices from anon, authenticated, service_role; grant INSERT on public.admin_biometric_devices to service_role; grant SELECT on public.admin_biometric_devices to service_role; grant UPDATE on public.admin_biometric_devices to service_role; grant DELETE on public.admin_biometric_devices to service_role; grant TRUNCATE on public.admin_biometric_devices to service_role; grant REFERENCES on public.admin_biometric_devices to service_role; grant TRIGGER on public.admin_biometric_devices to service_role;
revoke all on public.admin_credentials from anon, authenticated, service_role; grant INSERT on public.admin_credentials to service_role; grant SELECT on public.admin_credentials to service_role; grant UPDATE on public.admin_credentials to service_role; grant DELETE on public.admin_credentials to service_role; grant TRUNCATE on public.admin_credentials to service_role; grant REFERENCES on public.admin_credentials to service_role; grant TRIGGER on public.admin_credentials to service_role;
revoke all on public.sms_tracking_templates_ai from anon, authenticated, service_role; grant INSERT on public.sms_tracking_templates_ai to authenticated; grant SELECT on public.sms_tracking_templates_ai to authenticated; grant UPDATE on public.sms_tracking_templates_ai to authenticated; grant DELETE on public.sms_tracking_templates_ai to authenticated; grant INSERT on public.sms_tracking_templates_ai to service_role; grant SELECT on public.sms_tracking_templates_ai to service_role; grant UPDATE on public.sms_tracking_templates_ai to service_role; grant DELETE on public.sms_tracking_templates_ai to service_role; grant TRUNCATE on public.sms_tracking_templates_ai to service_role; grant REFERENCES on public.sms_tracking_templates_ai to service_role; grant TRIGGER on public.sms_tracking_templates_ai to service_role;
revoke all on public.merchant_category_overrides from anon, authenticated, service_role; grant INSERT on public.merchant_category_overrides to service_role; grant SELECT on public.merchant_category_overrides to service_role; grant UPDATE on public.merchant_category_overrides to service_role; grant DELETE on public.merchant_category_overrides to service_role; grant TRUNCATE on public.merchant_category_overrides to service_role; grant REFERENCES on public.merchant_category_overrides to service_role; grant TRIGGER on public.merchant_category_overrides to service_role; grant SELECT on public.merchant_category_overrides to authenticated; grant DELETE on public.merchant_category_overrides to authenticated;
revoke all on public.asset_prices from anon, authenticated, service_role; grant SELECT on public.asset_prices to authenticated; grant INSERT on public.asset_prices to service_role; grant SELECT on public.asset_prices to service_role; grant UPDATE on public.asset_prices to service_role; grant DELETE on public.asset_prices to service_role; grant TRUNCATE on public.asset_prices to service_role; grant REFERENCES on public.asset_prices to service_role; grant TRIGGER on public.asset_prices to service_role; grant SELECT on public.asset_prices to anon;
revoke all on public.merchant_categories from anon, authenticated, service_role; grant INSERT on public.merchant_categories to service_role; grant SELECT on public.merchant_categories to service_role; grant UPDATE on public.merchant_categories to service_role; grant DELETE on public.merchant_categories to service_role; grant TRUNCATE on public.merchant_categories to service_role; grant REFERENCES on public.merchant_categories to service_role; grant TRIGGER on public.merchant_categories to service_role;
revoke all on public.goal_allocation_runs from anon, authenticated, service_role; grant SELECT on public.goal_allocation_runs to authenticated; grant INSERT on public.goal_allocation_runs to service_role; grant SELECT on public.goal_allocation_runs to service_role; grant UPDATE on public.goal_allocation_runs to service_role; grant DELETE on public.goal_allocation_runs to service_role; grant TRUNCATE on public.goal_allocation_runs to service_role; grant REFERENCES on public.goal_allocation_runs to service_role; grant TRIGGER on public.goal_allocation_runs to service_role;
revoke all on public.spark_prices from anon, authenticated, service_role; grant INSERT on public.spark_prices to service_role; grant SELECT on public.spark_prices to service_role; grant UPDATE on public.spark_prices to service_role; grant DELETE on public.spark_prices to service_role; grant TRUNCATE on public.spark_prices to service_role; grant REFERENCES on public.spark_prices to service_role; grant TRIGGER on public.spark_prices to service_role; grant SELECT on public.spark_prices to authenticated;
revoke all on public.spark_allowances from anon, authenticated, service_role; grant INSERT on public.spark_allowances to service_role; grant SELECT on public.spark_allowances to service_role; grant UPDATE on public.spark_allowances to service_role; grant DELETE on public.spark_allowances to service_role; grant TRUNCATE on public.spark_allowances to service_role; grant REFERENCES on public.spark_allowances to service_role; grant TRIGGER on public.spark_allowances to service_role; grant SELECT on public.spark_allowances to authenticated;
revoke all on public.spark_purchases from anon, authenticated, service_role; grant INSERT on public.spark_purchases to service_role; grant SELECT on public.spark_purchases to service_role; grant UPDATE on public.spark_purchases to service_role; grant DELETE on public.spark_purchases to service_role; grant TRUNCATE on public.spark_purchases to service_role; grant REFERENCES on public.spark_purchases to service_role; grant TRIGGER on public.spark_purchases to service_role; grant SELECT on public.spark_purchases to authenticated;
revoke all on public.spark_spend from anon, authenticated, service_role; grant INSERT on public.spark_spend to service_role; grant SELECT on public.spark_spend to service_role; grant UPDATE on public.spark_spend to service_role; grant DELETE on public.spark_spend to service_role; grant TRUNCATE on public.spark_spend to service_role; grant REFERENCES on public.spark_spend to service_role; grant TRIGGER on public.spark_spend to service_role; grant SELECT on public.spark_spend to authenticated;
revoke all on public.loyalty_seasonal_freezes from anon, authenticated, service_role; grant INSERT on public.loyalty_seasonal_freezes to service_role; grant SELECT on public.loyalty_seasonal_freezes to service_role; grant UPDATE on public.loyalty_seasonal_freezes to service_role; grant DELETE on public.loyalty_seasonal_freezes to service_role; grant TRUNCATE on public.loyalty_seasonal_freezes to service_role; grant REFERENCES on public.loyalty_seasonal_freezes to service_role; grant TRIGGER on public.loyalty_seasonal_freezes to service_role; grant SELECT on public.loyalty_seasonal_freezes to authenticated;
revoke all on public.founders from anon, authenticated, service_role; grant INSERT on public.founders to service_role; grant SELECT on public.founders to service_role; grant UPDATE on public.founders to service_role; grant DELETE on public.founders to service_role; grant TRUNCATE on public.founders to service_role; grant REFERENCES on public.founders to service_role; grant TRIGGER on public.founders to service_role; grant SELECT on public.founders to authenticated;
revoke all on public.beta_testers from anon, authenticated, service_role; grant INSERT on public.beta_testers to service_role; grant SELECT on public.beta_testers to service_role; grant UPDATE on public.beta_testers to service_role; grant DELETE on public.beta_testers to service_role; grant TRUNCATE on public.beta_testers to service_role; grant REFERENCES on public.beta_testers to service_role; grant TRIGGER on public.beta_testers to service_role; grant SELECT on public.beta_testers to authenticated;
revoke all on public.waitlist_signups from anon, authenticated, service_role; grant INSERT on public.waitlist_signups to service_role; grant SELECT on public.waitlist_signups to service_role; grant UPDATE on public.waitlist_signups to service_role; grant DELETE on public.waitlist_signups to service_role; grant TRUNCATE on public.waitlist_signups to service_role; grant REFERENCES on public.waitlist_signups to service_role; grant TRIGGER on public.waitlist_signups to service_role;
revoke all on public.loyalty_events from anon, authenticated, service_role; grant INSERT on public.loyalty_events to service_role; grant SELECT on public.loyalty_events to service_role; grant UPDATE on public.loyalty_events to service_role; grant DELETE on public.loyalty_events to service_role; grant TRUNCATE on public.loyalty_events to service_role; grant REFERENCES on public.loyalty_events to service_role; grant TRIGGER on public.loyalty_events to service_role; grant SELECT on public.loyalty_events to authenticated;
revoke all on public.loyalty_accounts from anon, authenticated, service_role; grant INSERT on public.loyalty_accounts to service_role; grant SELECT on public.loyalty_accounts to service_role; grant UPDATE on public.loyalty_accounts to service_role; grant DELETE on public.loyalty_accounts to service_role; grant TRUNCATE on public.loyalty_accounts to service_role; grant REFERENCES on public.loyalty_accounts to service_role; grant TRIGGER on public.loyalty_accounts to service_role; grant SELECT on public.loyalty_accounts to authenticated;
revoke all on public.loyalty_ledger from anon, authenticated, service_role; grant INSERT on public.loyalty_ledger to service_role; grant SELECT on public.loyalty_ledger to service_role; grant UPDATE on public.loyalty_ledger to service_role; grant DELETE on public.loyalty_ledger to service_role; grant TRUNCATE on public.loyalty_ledger to service_role; grant REFERENCES on public.loyalty_ledger to service_role; grant TRIGGER on public.loyalty_ledger to service_role; grant SELECT on public.loyalty_ledger to authenticated;
revoke all on public.income_events from anon, authenticated, service_role; grant INSERT on public.income_events to authenticated; grant SELECT on public.income_events to authenticated; grant UPDATE on public.income_events to authenticated; grant DELETE on public.income_events to authenticated; grant INSERT on public.income_events to service_role; grant SELECT on public.income_events to service_role; grant UPDATE on public.income_events to service_role; grant DELETE on public.income_events to service_role; grant TRUNCATE on public.income_events to service_role; grant REFERENCES on public.income_events to service_role; grant TRIGGER on public.income_events to service_role;
revoke all on public.member_numbers from anon, authenticated, service_role; grant INSERT on public.member_numbers to service_role; grant SELECT on public.member_numbers to service_role; grant UPDATE on public.member_numbers to service_role; grant DELETE on public.member_numbers to service_role; grant TRUNCATE on public.member_numbers to service_role; grant REFERENCES on public.member_numbers to service_role; grant TRIGGER on public.member_numbers to service_role; grant SELECT on public.member_numbers to authenticated;
revoke all on public.savings_accounts from anon, authenticated, service_role; grant INSERT on public.savings_accounts to authenticated; grant SELECT on public.savings_accounts to authenticated; grant UPDATE on public.savings_accounts to authenticated; grant DELETE on public.savings_accounts to authenticated; grant INSERT on public.savings_accounts to service_role; grant SELECT on public.savings_accounts to service_role; grant UPDATE on public.savings_accounts to service_role; grant DELETE on public.savings_accounts to service_role; grant TRUNCATE on public.savings_accounts to service_role; grant REFERENCES on public.savings_accounts to service_role; grant TRIGGER on public.savings_accounts to service_role;
revoke all on public.expenses from anon, authenticated, service_role; grant INSERT on public.expenses to authenticated; grant SELECT on public.expenses to authenticated; grant UPDATE on public.expenses to authenticated; grant DELETE on public.expenses to authenticated; grant INSERT on public.expenses to service_role; grant SELECT on public.expenses to service_role; grant UPDATE on public.expenses to service_role; grant DELETE on public.expenses to service_role; grant TRUNCATE on public.expenses to service_role; grant REFERENCES on public.expenses to service_role; grant TRIGGER on public.expenses to service_role;
revoke all on public.debts from anon, authenticated, service_role; grant INSERT on public.debts to authenticated; grant SELECT on public.debts to authenticated; grant UPDATE on public.debts to authenticated; grant DELETE on public.debts to authenticated; grant INSERT on public.debts to service_role; grant SELECT on public.debts to service_role; grant UPDATE on public.debts to service_role; grant DELETE on public.debts to service_role; grant TRUNCATE on public.debts to service_role; grant REFERENCES on public.debts to service_role; grant TRIGGER on public.debts to service_role;
revoke all on public.savings_transactions from anon, authenticated, service_role; grant INSERT on public.savings_transactions to authenticated; grant SELECT on public.savings_transactions to authenticated; grant UPDATE on public.savings_transactions to authenticated; grant DELETE on public.savings_transactions to authenticated; grant INSERT on public.savings_transactions to service_role; grant SELECT on public.savings_transactions to service_role; grant UPDATE on public.savings_transactions to service_role; grant DELETE on public.savings_transactions to service_role; grant TRUNCATE on public.savings_transactions to service_role; grant REFERENCES on public.savings_transactions to service_role; grant TRIGGER on public.savings_transactions to service_role;
revoke all on public.budget_plans from anon, authenticated, service_role; grant INSERT on public.budget_plans to authenticated; grant SELECT on public.budget_plans to authenticated; grant UPDATE on public.budget_plans to authenticated; grant DELETE on public.budget_plans to authenticated; grant INSERT on public.budget_plans to service_role; grant SELECT on public.budget_plans to service_role; grant UPDATE on public.budget_plans to service_role; grant DELETE on public.budget_plans to service_role; grant TRUNCATE on public.budget_plans to service_role; grant REFERENCES on public.budget_plans to service_role; grant TRIGGER on public.budget_plans to service_role;
revoke all on public.debt_payments from anon, authenticated, service_role; grant INSERT on public.debt_payments to authenticated; grant SELECT on public.debt_payments to authenticated; grant UPDATE on public.debt_payments to authenticated; grant DELETE on public.debt_payments to authenticated; grant INSERT on public.debt_payments to service_role; grant SELECT on public.debt_payments to service_role; grant UPDATE on public.debt_payments to service_role; grant DELETE on public.debt_payments to service_role; grant TRUNCATE on public.debt_payments to service_role; grant REFERENCES on public.debt_payments to service_role; grant TRIGGER on public.debt_payments to service_role;
revoke all on public.support_ticket_messages from anon, authenticated, service_role; grant INSERT on public.support_ticket_messages to service_role; grant SELECT on public.support_ticket_messages to service_role; grant UPDATE on public.support_ticket_messages to service_role; grant DELETE on public.support_ticket_messages to service_role; grant TRUNCATE on public.support_ticket_messages to service_role; grant REFERENCES on public.support_ticket_messages to service_role; grant TRIGGER on public.support_ticket_messages to service_role;
revoke all on public.planner_answers from anon, authenticated, service_role; grant INSERT on public.planner_answers to authenticated; grant SELECT on public.planner_answers to authenticated; grant UPDATE on public.planner_answers to authenticated; grant INSERT on public.planner_answers to service_role; grant SELECT on public.planner_answers to service_role; grant UPDATE on public.planner_answers to service_role; grant DELETE on public.planner_answers to service_role;
revoke all on public.coming_soon_interest from anon, authenticated, service_role; grant INSERT on public.coming_soon_interest to service_role; grant SELECT on public.coming_soon_interest to service_role; grant UPDATE on public.coming_soon_interest to service_role; grant DELETE on public.coming_soon_interest to service_role; grant TRUNCATE on public.coming_soon_interest to service_role; grant REFERENCES on public.coming_soon_interest to service_role; grant TRIGGER on public.coming_soon_interest to service_role; grant SELECT on public.coming_soon_interest to authenticated;
revoke all on public.referral_codes from anon, authenticated, service_role; grant INSERT on public.referral_codes to service_role; grant SELECT on public.referral_codes to service_role; grant UPDATE on public.referral_codes to service_role; grant DELETE on public.referral_codes to service_role; grant TRUNCATE on public.referral_codes to service_role; grant REFERENCES on public.referral_codes to service_role; grant TRIGGER on public.referral_codes to service_role; grant SELECT on public.referral_codes to authenticated;
revoke all on public.net_worth_snapshots from anon, authenticated, service_role; grant INSERT on public.net_worth_snapshots to authenticated; grant SELECT on public.net_worth_snapshots to authenticated; grant UPDATE on public.net_worth_snapshots to authenticated; grant DELETE on public.net_worth_snapshots to authenticated; grant INSERT on public.net_worth_snapshots to service_role; grant SELECT on public.net_worth_snapshots to service_role; grant UPDATE on public.net_worth_snapshots to service_role; grant DELETE on public.net_worth_snapshots to service_role; grant TRUNCATE on public.net_worth_snapshots to service_role; grant REFERENCES on public.net_worth_snapshots to service_role; grant TRIGGER on public.net_worth_snapshots to service_role;
revoke all on public.loyalty_shop_items from anon, authenticated, service_role; grant INSERT on public.loyalty_shop_items to service_role; grant SELECT on public.loyalty_shop_items to service_role; grant UPDATE on public.loyalty_shop_items to service_role; grant DELETE on public.loyalty_shop_items to service_role; grant TRUNCATE on public.loyalty_shop_items to service_role; grant REFERENCES on public.loyalty_shop_items to service_role; grant TRIGGER on public.loyalty_shop_items to service_role; grant SELECT on public.loyalty_shop_items to authenticated;
revoke all on public.loyalty_owned_items from anon, authenticated, service_role; grant INSERT on public.loyalty_owned_items to service_role; grant SELECT on public.loyalty_owned_items to service_role; grant UPDATE on public.loyalty_owned_items to service_role; grant DELETE on public.loyalty_owned_items to service_role; grant TRUNCATE on public.loyalty_owned_items to service_role; grant REFERENCES on public.loyalty_owned_items to service_role; grant TRIGGER on public.loyalty_owned_items to service_role; grant SELECT on public.loyalty_owned_items to authenticated;
revoke all on public.api_rate_limits from anon, authenticated, service_role; grant INSERT on public.api_rate_limits to authenticated; grant SELECT on public.api_rate_limits to authenticated; grant UPDATE on public.api_rate_limits to authenticated; grant DELETE on public.api_rate_limits to authenticated; grant INSERT on public.api_rate_limits to service_role; grant SELECT on public.api_rate_limits to service_role; grant UPDATE on public.api_rate_limits to service_role; grant DELETE on public.api_rate_limits to service_role; grant TRUNCATE on public.api_rate_limits to service_role; grant REFERENCES on public.api_rate_limits to service_role; grant TRIGGER on public.api_rate_limits to service_role;
revoke all on public.support_upload_reservations from anon, authenticated, service_role; grant INSERT on public.support_upload_reservations to service_role; grant SELECT on public.support_upload_reservations to service_role; grant UPDATE on public.support_upload_reservations to service_role; grant DELETE on public.support_upload_reservations to service_role; grant TRUNCATE on public.support_upload_reservations to service_role; grant REFERENCES on public.support_upload_reservations to service_role; grant TRIGGER on public.support_upload_reservations to service_role;
revoke all on public.notifications from anon, authenticated, service_role; grant INSERT on public.notifications to authenticated; grant SELECT on public.notifications to authenticated; grant UPDATE on public.notifications to authenticated; grant DELETE on public.notifications to authenticated; grant INSERT on public.notifications to service_role; grant SELECT on public.notifications to service_role; grant UPDATE on public.notifications to service_role; grant DELETE on public.notifications to service_role; grant TRUNCATE on public.notifications to service_role; grant REFERENCES on public.notifications to service_role; grant TRIGGER on public.notifications to service_role;
revoke all on public.sms_ai_today from anon, authenticated, service_role; grant INSERT on public.sms_ai_today to service_role; grant SELECT on public.sms_ai_today to service_role; grant UPDATE on public.sms_ai_today to service_role; grant DELETE on public.sms_ai_today to service_role; grant TRUNCATE on public.sms_ai_today to service_role; grant REFERENCES on public.sms_ai_today to service_role; grant TRIGGER on public.sms_ai_today to service_role;
revoke all on public.sms_parse_today from anon, authenticated, service_role; grant INSERT on public.sms_parse_today to service_role; grant SELECT on public.sms_parse_today to service_role; grant UPDATE on public.sms_parse_today to service_role; grant DELETE on public.sms_parse_today to service_role; grant TRUNCATE on public.sms_parse_today to service_role; grant REFERENCES on public.sms_parse_today to service_role; grant TRIGGER on public.sms_parse_today to service_role; grant SELECT on public.sms_parse_today to authenticated;
revoke all on public.app_activity_days from anon, authenticated, service_role; grant INSERT on public.app_activity_days to service_role; grant SELECT on public.app_activity_days to service_role; grant UPDATE on public.app_activity_days to service_role; grant DELETE on public.app_activity_days to service_role; grant TRUNCATE on public.app_activity_days to service_role; grant REFERENCES on public.app_activity_days to service_role; grant TRIGGER on public.app_activity_days to service_role;
revoke all on public.user_entitlements from anon, authenticated, service_role; grant INSERT on public.user_entitlements to service_role; grant SELECT on public.user_entitlements to service_role; grant UPDATE on public.user_entitlements to service_role; grant DELETE on public.user_entitlements to service_role; grant TRUNCATE on public.user_entitlements to service_role; grant REFERENCES on public.user_entitlements to service_role; grant TRIGGER on public.user_entitlements to service_role;
revoke all on public.sms_own_transfer_answers from anon, authenticated, service_role; grant INSERT on public.sms_own_transfer_answers to service_role; grant SELECT on public.sms_own_transfer_answers to service_role; grant UPDATE on public.sms_own_transfer_answers to service_role; grant DELETE on public.sms_own_transfer_answers to service_role; grant TRUNCATE on public.sms_own_transfer_answers to service_role; grant REFERENCES on public.sms_own_transfer_answers to service_role; grant TRIGGER on public.sms_own_transfer_answers to service_role;
revoke all on public.sms_corrections from anon, authenticated, service_role; grant INSERT on public.sms_corrections to service_role; grant SELECT on public.sms_corrections to service_role; grant UPDATE on public.sms_corrections to service_role; grant DELETE on public.sms_corrections to service_role; grant TRUNCATE on public.sms_corrections to service_role; grant REFERENCES on public.sms_corrections to service_role; grant TRIGGER on public.sms_corrections to service_role;
revoke all on public.sms_keyword_pool from anon, authenticated, service_role; grant INSERT on public.sms_keyword_pool to service_role; grant SELECT on public.sms_keyword_pool to service_role; grant UPDATE on public.sms_keyword_pool to service_role; grant DELETE on public.sms_keyword_pool to service_role; grant TRUNCATE on public.sms_keyword_pool to service_role; grant REFERENCES on public.sms_keyword_pool to service_role; grant TRIGGER on public.sms_keyword_pool to service_role;
revoke all on public.sms_promotion_config from anon, authenticated, service_role; grant INSERT on public.sms_promotion_config to service_role; grant SELECT on public.sms_promotion_config to service_role; grant UPDATE on public.sms_promotion_config to service_role; grant DELETE on public.sms_promotion_config to service_role; grant TRUNCATE on public.sms_promotion_config to service_role; grant REFERENCES on public.sms_promotion_config to service_role; grant TRIGGER on public.sms_promotion_config to service_role;
revoke all on public.sms_sender_currency from anon, authenticated, service_role; grant INSERT on public.sms_sender_currency to service_role; grant SELECT on public.sms_sender_currency to service_role; grant UPDATE on public.sms_sender_currency to service_role; grant DELETE on public.sms_sender_currency to service_role; grant TRUNCATE on public.sms_sender_currency to service_role; grant REFERENCES on public.sms_sender_currency to service_role; grant TRIGGER on public.sms_sender_currency to service_role;
revoke all on public.sms_sender_pool from anon, authenticated, service_role; grant INSERT on public.sms_sender_pool to service_role; grant SELECT on public.sms_sender_pool to service_role; grant UPDATE on public.sms_sender_pool to service_role; grant DELETE on public.sms_sender_pool to service_role; grant TRUNCATE on public.sms_sender_pool to service_role; grant REFERENCES on public.sms_sender_pool to service_role; grant TRIGGER on public.sms_sender_pool to service_role;
revoke all on public.app_analytics_daily from anon, authenticated, service_role; grant INSERT on public.app_analytics_daily to service_role; grant SELECT on public.app_analytics_daily to service_role; grant UPDATE on public.app_analytics_daily to service_role; grant DELETE on public.app_analytics_daily to service_role; grant TRUNCATE on public.app_analytics_daily to service_role; grant REFERENCES on public.app_analytics_daily to service_role; grant TRIGGER on public.app_analytics_daily to service_role;
revoke all on public.admin_metrics_cache from anon, authenticated, service_role; grant INSERT on public.admin_metrics_cache to service_role; grant SELECT on public.admin_metrics_cache to service_role; grant UPDATE on public.admin_metrics_cache to service_role; grant DELETE on public.admin_metrics_cache to service_role; grant TRUNCATE on public.admin_metrics_cache to service_role; grant REFERENCES on public.admin_metrics_cache to service_role; grant TRIGGER on public.admin_metrics_cache to service_role;
revoke all on public.sms_corpus from anon, authenticated, service_role; grant INSERT on public.sms_corpus to service_role; grant SELECT on public.sms_corpus to service_role; grant UPDATE on public.sms_corpus to service_role; grant DELETE on public.sms_corpus to service_role; grant TRUNCATE on public.sms_corpus to service_role; grant REFERENCES on public.sms_corpus to service_role; grant TRIGGER on public.sms_corpus to service_role;
revoke all on public.sms_stats_outbox from anon, authenticated, service_role; grant INSERT on public.sms_stats_outbox to service_role; grant SELECT on public.sms_stats_outbox to service_role; grant UPDATE on public.sms_stats_outbox to service_role; grant DELETE on public.sms_stats_outbox to service_role; grant TRUNCATE on public.sms_stats_outbox to service_role; grant REFERENCES on public.sms_stats_outbox to service_role; grant TRIGGER on public.sms_stats_outbox to service_role;
revoke all on public.ai_usage_daily from anon, authenticated, service_role; grant INSERT on public.ai_usage_daily to service_role; grant SELECT on public.ai_usage_daily to service_role; grant UPDATE on public.ai_usage_daily to service_role; grant DELETE on public.ai_usage_daily to service_role; grant TRUNCATE on public.ai_usage_daily to service_role; grant REFERENCES on public.ai_usage_daily to service_role; grant TRIGGER on public.ai_usage_daily to service_role;
revoke all on public.admin_access_grants from anon, authenticated, service_role; grant INSERT on public.admin_access_grants to service_role; grant SELECT on public.admin_access_grants to service_role; grant UPDATE on public.admin_access_grants to service_role; grant DELETE on public.admin_access_grants to service_role; grant TRUNCATE on public.admin_access_grants to service_role; grant REFERENCES on public.admin_access_grants to service_role; grant TRIGGER on public.admin_access_grants to service_role;
revoke all on public.integration_outbox from anon, authenticated, service_role; grant INSERT on public.integration_outbox to service_role; grant SELECT on public.integration_outbox to service_role; grant UPDATE on public.integration_outbox to service_role; grant DELETE on public.integration_outbox to service_role; grant TRUNCATE on public.integration_outbox to service_role; grant REFERENCES on public.integration_outbox to service_role; grant TRIGGER on public.integration_outbox to service_role;
revoke all on public.admin_staff from anon, authenticated, service_role; grant INSERT on public.admin_staff to service_role; grant SELECT on public.admin_staff to service_role; grant UPDATE on public.admin_staff to service_role; grant DELETE on public.admin_staff to service_role; grant TRUNCATE on public.admin_staff to service_role; grant REFERENCES on public.admin_staff to service_role; grant TRIGGER on public.admin_staff to service_role;
revoke all on public.feedback_votes from anon, authenticated, service_role; grant INSERT on public.feedback_votes to service_role; grant SELECT on public.feedback_votes to service_role; grant UPDATE on public.feedback_votes to service_role; grant DELETE on public.feedback_votes to service_role; grant TRUNCATE on public.feedback_votes to service_role; grant REFERENCES on public.feedback_votes to service_role; grant TRIGGER on public.feedback_votes to service_role;
revoke all on public.user_milestones from anon, authenticated, service_role; grant INSERT on public.user_milestones to service_role; grant SELECT on public.user_milestones to service_role; grant UPDATE on public.user_milestones to service_role; grant DELETE on public.user_milestones to service_role; grant TRUNCATE on public.user_milestones to service_role; grant REFERENCES on public.user_milestones to service_role; grant TRIGGER on public.user_milestones to service_role;
revoke all on public.client_crashes from anon, authenticated, service_role; grant INSERT on public.client_crashes to service_role; grant SELECT on public.client_crashes to service_role; grant UPDATE on public.client_crashes to service_role; grant DELETE on public.client_crashes to service_role; grant TRUNCATE on public.client_crashes to service_role; grant REFERENCES on public.client_crashes to service_role; grant TRIGGER on public.client_crashes to service_role;
revoke all on public.admin_financial_exclusions from anon, authenticated, service_role; grant INSERT on public.admin_financial_exclusions to service_role; grant SELECT on public.admin_financial_exclusions to service_role; grant UPDATE on public.admin_financial_exclusions to service_role; grant DELETE on public.admin_financial_exclusions to service_role; grant TRUNCATE on public.admin_financial_exclusions to service_role; grant REFERENCES on public.admin_financial_exclusions to service_role; grant TRIGGER on public.admin_financial_exclusions to service_role;
revoke all on public.admin_sessions from anon, authenticated, service_role; grant INSERT on public.admin_sessions to service_role; grant SELECT on public.admin_sessions to service_role; grant UPDATE on public.admin_sessions to service_role; grant DELETE on public.admin_sessions to service_role; grant TRUNCATE on public.admin_sessions to service_role; grant REFERENCES on public.admin_sessions to service_role; grant TRIGGER on public.admin_sessions to service_role;
revoke all on public.admin_user_notes from anon, authenticated, service_role; grant INSERT on public.admin_user_notes to service_role; grant SELECT on public.admin_user_notes to service_role; grant UPDATE on public.admin_user_notes to service_role; grant DELETE on public.admin_user_notes to service_role; grant TRUNCATE on public.admin_user_notes to service_role; grant REFERENCES on public.admin_user_notes to service_role; grant TRIGGER on public.admin_user_notes to service_role;
revoke all on public.ai_price_book from anon, authenticated, service_role; grant INSERT on public.ai_price_book to service_role; grant SELECT on public.ai_price_book to service_role; grant UPDATE on public.ai_price_book to service_role; grant DELETE on public.ai_price_book to service_role; grant TRUNCATE on public.ai_price_book to service_role; grant REFERENCES on public.ai_price_book to service_role; grant TRIGGER on public.ai_price_book to service_role;
revoke all on public.client_crash_events from anon, authenticated, service_role; grant INSERT on public.client_crash_events to service_role; grant SELECT on public.client_crash_events to service_role; grant UPDATE on public.client_crash_events to service_role; grant DELETE on public.client_crash_events to service_role; grant TRUNCATE on public.client_crash_events to service_role; grant REFERENCES on public.client_crash_events to service_role; grant TRIGGER on public.client_crash_events to service_role;
revoke all on public.plans from anon, authenticated, service_role; grant INSERT on public.plans to service_role; grant SELECT on public.plans to service_role; grant UPDATE on public.plans to service_role; grant DELETE on public.plans to service_role; grant TRUNCATE on public.plans to service_role; grant REFERENCES on public.plans to service_role; grant TRIGGER on public.plans to service_role;
revoke all on public.platform_settings from anon, authenticated, service_role; grant INSERT on public.platform_settings to service_role; grant SELECT on public.platform_settings to service_role; grant UPDATE on public.platform_settings to service_role; grant DELETE on public.platform_settings to service_role; grant TRUNCATE on public.platform_settings to service_role; grant REFERENCES on public.platform_settings to service_role; grant TRIGGER on public.platform_settings to service_role;
revoke all on public.sms_template_users from anon, authenticated, service_role; grant INSERT on public.sms_template_users to service_role; grant SELECT on public.sms_template_users to service_role; grant UPDATE on public.sms_template_users to service_role; grant DELETE on public.sms_template_users to service_role; grant TRUNCATE on public.sms_template_users to service_role; grant REFERENCES on public.sms_template_users to service_role; grant TRIGGER on public.sms_template_users to service_role;
revoke all on public.merchant_category_votes from anon, authenticated, service_role; grant INSERT on public.merchant_category_votes to service_role; grant SELECT on public.merchant_category_votes to service_role; grant UPDATE on public.merchant_category_votes to service_role; grant DELETE on public.merchant_category_votes to service_role; grant TRUNCATE on public.merchant_category_votes to service_role; grant REFERENCES on public.merchant_category_votes to service_role; grant TRIGGER on public.merchant_category_votes to service_role;
revoke all on public.email_suppressions from anon, authenticated, service_role; grant INSERT on public.email_suppressions to service_role; grant SELECT on public.email_suppressions to service_role; grant UPDATE on public.email_suppressions to service_role; grant DELETE on public.email_suppressions to service_role; grant TRUNCATE on public.email_suppressions to service_role; grant REFERENCES on public.email_suppressions to service_role; grant TRIGGER on public.email_suppressions to service_role;
revoke all on public.sms_pattern_reviews from anon, authenticated, service_role; grant INSERT on public.sms_pattern_reviews to service_role; grant SELECT on public.sms_pattern_reviews to service_role; grant UPDATE on public.sms_pattern_reviews to service_role; grant DELETE on public.sms_pattern_reviews to service_role; grant TRUNCATE on public.sms_pattern_reviews to service_role; grant REFERENCES on public.sms_pattern_reviews to service_role; grant TRIGGER on public.sms_pattern_reviews to service_role;
revoke all on public.sms_retention_audit from anon, authenticated, service_role; grant INSERT on public.sms_retention_audit to service_role; grant SELECT on public.sms_retention_audit to service_role; grant UPDATE on public.sms_retention_audit to service_role; grant DELETE on public.sms_retention_audit to service_role; grant TRUNCATE on public.sms_retention_audit to service_role; grant REFERENCES on public.sms_retention_audit to service_role; grant TRIGGER on public.sms_retention_audit to service_role;
revoke all on public.sms_template_hard_signals from anon, authenticated, service_role; grant INSERT on public.sms_template_hard_signals to service_role; grant SELECT on public.sms_template_hard_signals to service_role; grant UPDATE on public.sms_template_hard_signals to service_role; grant DELETE on public.sms_template_hard_signals to service_role; grant TRUNCATE on public.sms_template_hard_signals to service_role; grant REFERENCES on public.sms_template_hard_signals to service_role; grant TRIGGER on public.sms_template_hard_signals to service_role;
revoke all on public.site_leads from anon, authenticated, service_role; grant INSERT on public.site_leads to service_role; grant SELECT on public.site_leads to service_role; grant UPDATE on public.site_leads to service_role; grant DELETE on public.site_leads to service_role; grant TRUNCATE on public.site_leads to service_role; grant REFERENCES on public.site_leads to service_role; grant TRIGGER on public.site_leads to service_role;
revoke all on public.site_stats from anon, authenticated, service_role; grant INSERT on public.site_stats to service_role; grant SELECT on public.site_stats to service_role; grant UPDATE on public.site_stats to service_role; grant DELETE on public.site_stats to service_role; grant TRUNCATE on public.site_stats to service_role; grant REFERENCES on public.site_stats to service_role; grant TRIGGER on public.site_stats to service_role;
revoke all on public.sms_repair_audit from anon, authenticated, service_role; grant INSERT on public.sms_repair_audit to service_role; grant SELECT on public.sms_repair_audit to service_role; grant UPDATE on public.sms_repair_audit to service_role; grant DELETE on public.sms_repair_audit to service_role; grant TRUNCATE on public.sms_repair_audit to service_role; grant REFERENCES on public.sms_repair_audit to service_role; grant TRIGGER on public.sms_repair_audit to service_role;
revoke all on public.trial_claims from anon, authenticated, service_role; grant INSERT on public.trial_claims to service_role; grant SELECT on public.trial_claims to service_role; grant UPDATE on public.trial_claims to service_role; grant DELETE on public.trial_claims to service_role; grant TRUNCATE on public.trial_claims to service_role; grant REFERENCES on public.trial_claims to service_role; grant TRIGGER on public.trial_claims to service_role;
revoke all on public.billing_events from anon, authenticated, service_role; grant INSERT on public.billing_events to service_role; grant SELECT on public.billing_events to service_role; grant UPDATE on public.billing_events to service_role; grant DELETE on public.billing_events to service_role; grant TRUNCATE on public.billing_events to service_role; grant REFERENCES on public.billing_events to service_role; grant TRIGGER on public.billing_events to service_role;
revoke all on public.paywall_views from anon, authenticated, service_role; grant INSERT on public.paywall_views to service_role; grant SELECT on public.paywall_views to service_role; grant UPDATE on public.paywall_views to service_role; grant DELETE on public.paywall_views to service_role; grant TRUNCATE on public.paywall_views to service_role; grant REFERENCES on public.paywall_views to service_role; grant TRIGGER on public.paywall_views to service_role;
revoke all on public.loyalty_program from anon, authenticated, service_role; grant INSERT on public.loyalty_program to service_role; grant SELECT on public.loyalty_program to service_role; grant UPDATE on public.loyalty_program to service_role; grant DELETE on public.loyalty_program to service_role; grant TRUNCATE on public.loyalty_program to service_role; grant REFERENCES on public.loyalty_program to service_role; grant TRIGGER on public.loyalty_program to service_role;
revoke all on public.founder_candidates from anon, authenticated, service_role; grant INSERT on public.founder_candidates to service_role; grant SELECT on public.founder_candidates to service_role; grant UPDATE on public.founder_candidates to service_role; grant DELETE on public.founder_candidates to service_role; grant TRUNCATE on public.founder_candidates to service_role; grant REFERENCES on public.founder_candidates to service_role; grant TRIGGER on public.founder_candidates to service_role;
revoke all on public.loyalty_tiers from anon, authenticated, service_role; grant INSERT on public.loyalty_tiers to service_role; grant SELECT on public.loyalty_tiers to service_role; grant UPDATE on public.loyalty_tiers to service_role; grant DELETE on public.loyalty_tiers to service_role; grant TRUNCATE on public.loyalty_tiers to service_role; grant REFERENCES on public.loyalty_tiers to service_role; grant TRIGGER on public.loyalty_tiers to service_role;
revoke all on public.ai_credit_sessions from anon, authenticated, service_role; grant INSERT on public.ai_credit_sessions to service_role; grant SELECT on public.ai_credit_sessions to service_role; grant UPDATE on public.ai_credit_sessions to service_role; grant DELETE on public.ai_credit_sessions to service_role; grant TRUNCATE on public.ai_credit_sessions to service_role; grant REFERENCES on public.ai_credit_sessions to service_role; grant TRIGGER on public.ai_credit_sessions to service_role;
revoke all on public.ai_reservations from anon, authenticated, service_role; grant INSERT on public.ai_reservations to service_role; grant SELECT on public.ai_reservations to service_role; grant UPDATE on public.ai_reservations to service_role; grant DELETE on public.ai_reservations to service_role; grant TRUNCATE on public.ai_reservations to service_role; grant REFERENCES on public.ai_reservations to service_role; grant TRIGGER on public.ai_reservations to service_role;
revoke all on public.user_devices from anon, authenticated, service_role; grant INSERT on public.user_devices to service_role; grant SELECT on public.user_devices to service_role; grant UPDATE on public.user_devices to service_role; grant DELETE on public.user_devices to service_role; grant TRUNCATE on public.user_devices to service_role; grant REFERENCES on public.user_devices to service_role; grant TRIGGER on public.user_devices to service_role;
revoke all on public.ai_credit_resets from anon, authenticated, service_role; grant INSERT on public.ai_credit_resets to service_role; grant SELECT on public.ai_credit_resets to service_role; grant UPDATE on public.ai_credit_resets to service_role; grant DELETE on public.ai_credit_resets to service_role; grant TRUNCATE on public.ai_credit_resets to service_role; grant REFERENCES on public.ai_credit_resets to service_role; grant TRIGGER on public.ai_credit_resets to service_role;
revoke all on public.advisor_free_uses from anon, authenticated, service_role; grant INSERT on public.advisor_free_uses to service_role; grant SELECT on public.advisor_free_uses to service_role; grant UPDATE on public.advisor_free_uses to service_role; grant DELETE on public.advisor_free_uses to service_role; grant TRUNCATE on public.advisor_free_uses to service_role; grant REFERENCES on public.advisor_free_uses to service_role; grant TRIGGER on public.advisor_free_uses to service_role;
revoke all on public.balance_views from anon, authenticated, service_role; grant INSERT on public.balance_views to service_role; grant SELECT on public.balance_views to service_role; grant UPDATE on public.balance_views to service_role; grant DELETE on public.balance_views to service_role; grant TRUNCATE on public.balance_views to service_role; grant REFERENCES on public.balance_views to service_role; grant TRIGGER on public.balance_views to service_role;
revoke all on public.spark_products from anon, authenticated, service_role; grant INSERT on public.spark_products to service_role; grant SELECT on public.spark_products to service_role; grant UPDATE on public.spark_products to service_role; grant DELETE on public.spark_products to service_role; grant TRUNCATE on public.spark_products to service_role; grant REFERENCES on public.spark_products to service_role; grant TRIGGER on public.spark_products to service_role;
revoke all on public.email_log from anon, authenticated, service_role; grant INSERT on public.email_log to service_role; grant SELECT on public.email_log to service_role; grant UPDATE on public.email_log to service_role; grant DELETE on public.email_log to service_role; grant TRUNCATE on public.email_log to service_role; grant REFERENCES on public.email_log to service_role; grant TRIGGER on public.email_log to service_role;
revoke all on public.email_scenarios from anon, authenticated, service_role; grant INSERT on public.email_scenarios to service_role; grant SELECT on public.email_scenarios to service_role; grant UPDATE on public.email_scenarios to service_role; grant DELETE on public.email_scenarios to service_role; grant TRUNCATE on public.email_scenarios to service_role; grant REFERENCES on public.email_scenarios to service_role; grant TRIGGER on public.email_scenarios to service_role;
revoke all on public.email_template_versions from anon, authenticated, service_role; grant INSERT on public.email_template_versions to service_role; grant SELECT on public.email_template_versions to service_role; grant UPDATE on public.email_template_versions to service_role; grant DELETE on public.email_template_versions to service_role; grant TRUNCATE on public.email_template_versions to service_role; grant REFERENCES on public.email_template_versions to service_role; grant TRIGGER on public.email_template_versions to service_role;
revoke all on public.email_templates from anon, authenticated, service_role; grant INSERT on public.email_templates to service_role; grant SELECT on public.email_templates to service_role; grant UPDATE on public.email_templates to service_role; grant DELETE on public.email_templates to service_role; grant TRUNCATE on public.email_templates to service_role; grant REFERENCES on public.email_templates to service_role; grant TRIGGER on public.email_templates to service_role;
revoke all on public.feature_flags from anon, authenticated, service_role; grant INSERT on public.feature_flags to service_role; grant SELECT on public.feature_flags to service_role; grant UPDATE on public.feature_flags to service_role; grant DELETE on public.feature_flags to service_role; grant TRUNCATE on public.feature_flags to service_role; grant REFERENCES on public.feature_flags to service_role; grant TRIGGER on public.feature_flags to service_role;
revoke all on public.referrals from anon, authenticated, service_role; grant INSERT on public.referrals to service_role; grant SELECT on public.referrals to service_role; grant UPDATE on public.referrals to service_role; grant DELETE on public.referrals to service_role; grant TRUNCATE on public.referrals to service_role; grant REFERENCES on public.referrals to service_role; grant TRIGGER on public.referrals to service_role;
revoke all on public.recurring_debt_payments from anon, authenticated, service_role; grant INSERT on public.recurring_debt_payments to authenticated; grant SELECT on public.recurring_debt_payments to authenticated; grant UPDATE on public.recurring_debt_payments to authenticated; grant DELETE on public.recurring_debt_payments to authenticated; grant INSERT on public.recurring_debt_payments to service_role; grant SELECT on public.recurring_debt_payments to service_role; grant UPDATE on public.recurring_debt_payments to service_role; grant DELETE on public.recurring_debt_payments to service_role; grant TRUNCATE on public.recurring_debt_payments to service_role; grant REFERENCES on public.recurring_debt_payments to service_role; grant TRIGGER on public.recurring_debt_payments to service_role;
revoke all on public.recurring_expenses from anon, authenticated, service_role; grant INSERT on public.recurring_expenses to authenticated; grant SELECT on public.recurring_expenses to authenticated; grant UPDATE on public.recurring_expenses to authenticated; grant DELETE on public.recurring_expenses to authenticated; grant INSERT on public.recurring_expenses to service_role; grant SELECT on public.recurring_expenses to service_role; grant UPDATE on public.recurring_expenses to service_role; grant DELETE on public.recurring_expenses to service_role; grant TRUNCATE on public.recurring_expenses to service_role; grant REFERENCES on public.recurring_expenses to service_role; grant TRIGGER on public.recurring_expenses to service_role;
revoke all on public.recurring_savings_deposits from anon, authenticated, service_role; grant INSERT on public.recurring_savings_deposits to authenticated; grant SELECT on public.recurring_savings_deposits to authenticated; grant UPDATE on public.recurring_savings_deposits to authenticated; grant DELETE on public.recurring_savings_deposits to authenticated; grant INSERT on public.recurring_savings_deposits to service_role; grant SELECT on public.recurring_savings_deposits to service_role; grant UPDATE on public.recurring_savings_deposits to service_role; grant DELETE on public.recurring_savings_deposits to service_role; grant TRUNCATE on public.recurring_savings_deposits to service_role; grant REFERENCES on public.recurring_savings_deposits to service_role; grant TRIGGER on public.recurring_savings_deposits to service_role;
revoke all on public.savings_holdings from anon, authenticated, service_role; grant INSERT on public.savings_holdings to authenticated; grant SELECT on public.savings_holdings to authenticated; grant UPDATE on public.savings_holdings to authenticated; grant DELETE on public.savings_holdings to authenticated; grant INSERT on public.savings_holdings to service_role; grant SELECT on public.savings_holdings to service_role; grant UPDATE on public.savings_holdings to service_role; grant DELETE on public.savings_holdings to service_role; grant TRUNCATE on public.savings_holdings to service_role; grant REFERENCES on public.savings_holdings to service_role; grant TRIGGER on public.savings_holdings to service_role;
revoke all on public.subscriptions from anon, authenticated, service_role; grant INSERT on public.subscriptions to authenticated; grant SELECT on public.subscriptions to authenticated; grant UPDATE on public.subscriptions to authenticated; grant DELETE on public.subscriptions to authenticated; grant INSERT on public.subscriptions to service_role; grant SELECT on public.subscriptions to service_role; grant UPDATE on public.subscriptions to service_role; grant DELETE on public.subscriptions to service_role; grant TRUNCATE on public.subscriptions to service_role; grant REFERENCES on public.subscriptions to service_role; grant TRIGGER on public.subscriptions to service_role;
