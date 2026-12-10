-- 0407: single-use nonce for the signed Linear ticket marker (DECISIONS.md item 11).
--
-- Before: the marker `buddget-ticket: N.<tag>` was signed per ticket number only, so a real marker copied into a second
-- Linear issue could still link its own ticket while that ticket was unlinked (for example after an unlink).
-- Now: each "Create in Linear" click stores a fresh nonce here and signs it into the marker (`N.<nonce>.<tag>`). The
-- webhook links only while the stored nonce matches and clears it in the same UPDATE, so every marker links at most
-- once, and a later click retires older markers. A manual link also clears it.
--
-- Additive, nullable, no default: no rewrite and no backfill. No index: the webhook filters on `number` (unique) and
-- the admin route on `id`. The column is never sent to the user API (the user routes select named columns) and the
-- admin GET drops it; it is not a secret on its own (the tag needs LINEAR_WEBHOOK_SECRET).
-- PRE-CHECK (read only): select count(*) from public.support_tickets where linear_issue_id is null;
-- AFTER APPLY: regenerate database.types.ts (column already added by hand on the branch), get_advisors.
-- SAFE TO RE-RUN. ROLLBACK: supabase/migrations/rollback/0407_rollback.sql

alter table public.support_tickets add column if not exists linear_marker_nonce text;

comment on column public.support_tickets.linear_marker_nonce is
  'Single-use nonce in the signed Linear marker; set per Create-in-Linear click, cleared on the first link.';
