/**
 * The one place support raises a staff alert. Keys follow the PR #216 catalogue (`src/lib/admin/notifyEvents.ts` on
 * that branch) so its merge needs no remapping.
 *
 * TODO(claude/admin-notify-roles): that branch is not on this base yet. When it lands, call its to-do raise here
 * (one `admin_todos` row per dedupe key, PII-free payload: event key and ticket number only) and delete this note.
 * Until then this is a no-op on purpose: support must not grow a second notification system.
 */
export type AdminEventKind =
  | 'support.ticket_new'
  | 'support.awaiting_reply'
  | 'support.reopened'
  | 'support.assigned'
  | 'support.mentioned'
  | 'support.csat_negative'

export async function emitAdminEvent(_kind: AdminEventKind, _refId: string, _staffId?: string): Promise<void> {}
