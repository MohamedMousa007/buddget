-- Rollback of 0395_support_tickets_v1.sql. Data loss: ticket history events and collaborators. Check first:
--   select count(*) from public.support_ticket_events; select count(*) from public.support_ticket_assignees;
--   select count(*) from public.support_tickets where status = 'in_progress';   -- must be 0 (move them to 'open' first)
drop function if exists public.support_attachment_usage(uuid);
drop function if exists public.support_submit_v2(uuid, text, text, text, text, text, text, text, real, text, text, jsonb, text, text[]);
drop function if exists public.support_assign(uuid, uuid, text, uuid);
drop function if exists public.support_set_priority(uuid, text, uuid, boolean);
drop function if exists public.support_transition(uuid, text, text, uuid, uuid);
drop function if exists public.support_sla_hours(text, text);
drop table if exists public.support_ticket_assignees;
drop table if exists public.support_ticket_events;
drop index if exists public.support_tickets_suggested_idx;
drop index if exists public.support_tickets_stale_pending_idx;
drop index if exists public.support_tickets_stale_resolved_idx;
drop index if exists public.support_tickets_linear_idx;
drop index if exists public.support_tickets_needs_reply_idx;
create index if not exists support_tickets_needs_reply_idx on public.support_tickets (last_message_at)
  where status in ('open', 'pending') and last_message_from = 'user';
alter table public.support_tickets
  drop column if exists reopen_count, drop column if exists closed_by, drop column if exists sla_started_at,
  drop column if exists sla_paused_at, drop column if exists sla_paused_seconds,
  drop column if exists priority_suggested, drop column if exists priority_reasons;
alter table public.support_tickets drop constraint if exists support_tickets_status_check;
alter table public.support_tickets add constraint support_tickets_status_check check (status in ('open', 'pending', 'resolved', 'closed'));
update storage.buckets set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
 where id = 'support-attachments';
