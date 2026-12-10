-- Rollback for 0407. Drops the nonce: outstanding linear.new drafts then link nothing (they can be linked by id).
alter table public.support_tickets drop column if exists linear_marker_nonce;
