-- Rollback for 0390_admin_notify_todos.sql. Stops the schedules first; the tables are additive and could also stay.
select cron.unschedule('admin-notify-tick') where exists (select 1 from cron.job where jobname = 'admin-notify-tick');
select cron.unschedule('admin-notify-retention') where exists (select 1 from cron.job where jobname = 'admin-notify-retention');
drop function if exists public.admin_notify_tick();
drop function if exists public.admin_notify_retention();
drop function if exists public.admin_todos_mark_notified(jsonb);
drop function if exists public.admin_deliveries_mark(jsonb);
drop table if exists public.admin_notification_deliveries;
drop table if exists public.admin_notify_routes;
drop table if exists public.admin_todos;
delete from public.platform_settings where key in ('admin_notify_enabled', 'admin_notify_escalation_backup_role');
update public.admin_roles set permissions = array_remove(permissions, 'todos.create') where is_system;
drop index if exists public.support_tickets_new_unanswered, public.support_tickets_unassigned_open, public.support_tickets_feedback_hidden,
  public.client_crashes_new_idx, public.billing_events_received, public.sms_templates_quarantined_idx, public.sms_pattern_reviews_pending_idx;
-- Restore the pre-0390 admin_guard_owner (without the denied_permissions check) before dropping the column.
create or replace function public.admin_guard_owner() returns trigger
language plpgsql set search_path to 'public', 'pg_temp' as $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.role_key = 'owner' THEN RAISE EXCEPTION 'The owner account cannot be removed'; END IF;
    RETURN OLD;
  END IF;
  IF NEW.role_key = 'owner' AND lower(NEW.email) <> 'm.mousaofficial@gmail.com' THEN
    RAISE EXCEPTION 'Only m.mousaofficial@gmail.com can hold the owner role';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.role_key = 'owner' THEN
    IF NEW.role_key <> 'owner' OR NEW.status <> 'active' OR lower(NEW.email) <> lower(OLD.email)
       OR NEW.extra_permissions <> OLD.extra_permissions
       OR (OLD.user_id IS NOT NULL AND NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
      RAISE EXCEPTION 'The owner account is immutable';
    END IF;
  END IF;
  RETURN NEW;
END $$;
alter table public.admin_staff drop column if exists notify_email, drop column if exists denied_permissions;
alter table public.admin_roles drop column if exists color;
