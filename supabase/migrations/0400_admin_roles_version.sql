-- 0400_admin_roles_version.sql  (PR #222 review: lost-update guard on role permission arrays)
-- The role editor loads a role, the actor edits it, then saves the whole permissions array. Two editors saving the same
-- role would silently overwrite each other. admin_roles gets an updated_at stamp, bumped on every update by the existing
-- admin_touch_updated_at() trigger function (already used by admin_staff). The staff route writes with
-- `... where key = $1 and updated_at = <stamp the editor loaded>` and returns 409 when no row matches.
--
-- No backfill UPDATE: admin_guard_system_roles raises on any update of the owner row, and the column default fills
-- existing rows. No new function, so no EXECUTE grants; the table's grants are unchanged (service_role only).
-- Writes filter on the primary key (key), so no new index is needed.
--
-- PRE-CHECK (read only):  select column_name from information_schema.columns
--                          where table_schema='public' and table_name='admin_roles' and column_name='updated_at';  -- none
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0400_rollback.sql

alter table public.admin_roles add column if not exists updated_at timestamptz not null default now();

drop trigger if exists admin_roles_touch on public.admin_roles;
create trigger admin_roles_touch before update on public.admin_roles
  for each row execute function public.admin_touch_updated_at();
