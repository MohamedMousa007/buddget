-- 0385_planner_answers.sql  (Budget Builder S3, data layer; NOT APPLIED: the lead applies it through the gated process)
-- A new synced table: one row per planner answer (an append-only log). A changed answer tombstones its row and inserts a
-- new one, so two devices answering different questions both survive newest-edit-wins. Replay order: answered_at, then id.
-- Rows stay a few hundred per user. Account deletion cascades through the user_id FK.
--
--   q           the question id, or 'record:<id>' for a planner-only record fact, or 'prefs'
--   body        { values?, facts?, estimate?, remove?, leaveout? } as applyAnswers reads it, at most 4096 bytes
--   answered_at the device time of the answer (replay order)
--
-- Sync registration (patched IN PLACE from the live definitions, the 0152/0251 pattern, so nothing else in them can drift):
--   sync_table_delta   allow-list gains 'planner_answers' (without it sync_pull would raise "table not synced" for every user)
--   sync_pull          the lists loop gains 'planner_answers' (delta pull: live rows, or changed rows incl. tombstones)
--   sync_changed_since the probe gains 'planner_answers' (reads user_id + updated_at: index planner_answers_user_updated)
--   housekeeping       the 90-day tombstone purge gains 'planner_answers' (keyset by id, LIMIT 2000, unchanged shape)
-- Each patch raises if its anchor text is missing, so a changed live body stops the migration instead of being half-patched.
--
-- Triggers, as on every synced table (0232/0241/0152): a0_reject_stale_write, a0_stamp_insert, a_suppress_noop_updates,
-- trg_planner_answers_updated_at (a tombstone must bump updated_at or it never reaches the other devices).
-- Grants (0315/0316): nothing for anon; authenticated select/insert/update (no delete: tombstones); service_role all four
-- (data reset and account deletion delete through it). New table, so no EXECUTE grants are involved.
--
-- PRE-CHECK (read only):   select to_regclass('public.planner_answers');   -- null before this runs
-- AFTER APPLY: regenerate database.types.ts, run get_advisors, EXPLAIN (no ANALYZE) on live:
--   select * from public.planner_answers where user_id = '<uuid>' and deleted_at is null order by id limit 1000;   -- planner_answers_user_live
--   select exists (select 1 from public.planner_answers t where t.user_id = '<uuid>' and t.updated_at > now() - interval '1 day');   -- planner_answers_user_updated
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0385_rollback.sql

-- 1. Table ---------------------------------------------------------------------------------------------------------
create table if not exists public.planner_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  q text not null check (char_length(q) between 1 and 120),
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) <= 4096),
  answered_at timestamptz not null,
  v smallint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  edited_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- The fetchLive keyset (user_id = $1 and deleted_at is null order by id) and the FK to auth.users.
create index if not exists planner_answers_user_live on public.planner_answers (user_id, id) where deleted_at is null;
-- The delta pull and the sync_changed_since probe (user_id = $1 and updated_at > $2), tombstones included.
create index if not exists planner_answers_user_updated on public.planner_answers (user_id, updated_at);

-- 2. Triggers (same set as account_adjustments) ----------------------------------------------------------------------
drop trigger if exists a0_stamp_insert on public.planner_answers;
create trigger a0_stamp_insert before insert on public.planner_answers
  for each row execute function private.stamp_insert();
drop trigger if exists a0_reject_stale_write on public.planner_answers;
create trigger a0_reject_stale_write before update on public.planner_answers
  for each row execute function private.reject_stale_write();
drop trigger if exists a_suppress_noop_updates on public.planner_answers;
create trigger a_suppress_noop_updates before update on public.planner_answers
  for each row execute function suppress_redundant_updates_trigger();
drop trigger if exists trg_planner_answers_updated_at on public.planner_answers;
create trigger trg_planner_answers_updated_at before update on public.planner_answers
  for each row execute function public.set_updated_at();

-- 3. Row security and grants ----------------------------------------------------------------------------------------
alter table public.planner_answers enable row level security;
drop policy if exists planner_answers_select_own on public.planner_answers;
drop policy if exists planner_answers_insert_own on public.planner_answers;
drop policy if exists planner_answers_update_own on public.planner_answers;
create policy planner_answers_select_own on public.planner_answers
  for select to authenticated using ((select auth.uid()) = user_id);
create policy planner_answers_insert_own on public.planner_answers
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy planner_answers_update_own on public.planner_answers
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.planner_answers from public, anon, authenticated, service_role;
grant select, insert, update on public.planner_answers to authenticated;
grant select, insert, update, delete on public.planner_answers to service_role;

-- 4. Sync registration: patch the live definitions in place --------------------------------------------------------
do $do$
declare
  fn regprocedure;
  d text;
  marker constant text := $q$'buddgy_memories','account_adjustments'$q$;
begin
  foreach fn in array array[
    'public.sync_table_delta(text, timestamptz)'::regprocedure,
    'public.sync_pull(timestamptz)'::regprocedure,
    'public.sync_changed_since(timestamptz)'::regprocedure,
    'public.housekeeping(integer)'::regprocedure
  ] loop
    d := pg_get_functiondef(fn);
    if position($q$'planner_answers'$q$ in d) > 0 then continue; end if;
    if position(marker in d) = 0 then raise exception '%: anchor % not found', fn, marker; end if;
    if (length(d) - length(replace(d, marker, ''))) / length(marker) <> 1 then raise exception '%: anchor found more than once', fn; end if;
    execute replace(d, marker, $q$'buddgy_memories','account_adjustments','planner_answers'$q$);
  end loop;
end
$do$;
