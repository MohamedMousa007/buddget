-- Rollback of 0400_admin_roles_version.sql. No data loss beyond the stamps. Deploy the route without the version check first.
drop trigger if exists admin_roles_touch on public.admin_roles;
alter table public.admin_roles drop column if exists updated_at;
