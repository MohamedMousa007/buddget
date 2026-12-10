/**
 * Who may move a support ticket from one status to another. The SQL function `support_transition` (migration 0395)
 * enforces the same table; this copy lets routes answer early and keeps the rule readable and tested.
 */

export const TICKET_STATUSES = ['open', 'in_progress', 'pending', 'resolved', 'closed'] as const
export type TicketStatus = (typeof TICKET_STATUSES)[number]
export type Actor = 'user' | 'staff' | 'system'

/** "Still need help" reopens a resolved ticket at most this many times; then the user starts a new conversation. */
export const REOPEN_LIMIT = 3

const STAFF: Record<TicketStatus, readonly TicketStatus[]> = {
  open: ['in_progress', 'pending', 'resolved', 'closed'],
  in_progress: ['open', 'pending', 'resolved', 'closed'],
  pending: ['open', 'in_progress', 'resolved', 'closed'],
  resolved: ['open', 'in_progress', 'closed'],
  closed: ['open'],
}

const USER: Record<TicketStatus, readonly TicketStatus[]> = {
  open: ['closed'],
  in_progress: ['closed'],
  pending: ['open', 'closed'],
  resolved: ['open', 'closed'],
  closed: [],
}

export const isTicketStatus = (s: unknown): s is TicketStatus => (TICKET_STATUSES as readonly unknown[]).includes(s)

export type TransitionCheck = { ok: true; reopening: boolean } | { ok: false; reason: 'invalid_transition' | 'reopen_limit' }

export function checkTransition(from: TicketStatus, to: TicketStatus, actor: Actor, reopenCount = 0): TransitionCheck {
  const reopening = (from === 'resolved' || from === 'closed') && (to === 'open' || to === 'in_progress')
  if (from === to) return { ok: true, reopening: false }
  const allowed = (actor === 'user' ? USER : STAFF)[from]
  if (!allowed.includes(to)) return { ok: false, reason: 'invalid_transition' }
  if (reopening && actor === 'user' && reopenCount >= REOPEN_LIMIT) return { ok: false, reason: 'reopen_limit' }
  return { ok: true, reopening }
}

/** Where a user's reply moves the ticket: the team's turn again. `in_progress` stays put; a closed ticket cannot take replies. */
export function statusAfterUserReply(status: TicketStatus): TicketStatus | null {
  if (status === 'closed') return null
  return status === 'pending' || status === 'resolved' ? 'open' : status
}

/** Status for a client that predates `in_progress` (installed native builds bundle the old code). */
export const legacyStatus = (s: string): string => (s === 'in_progress' ? 'open' : s)

/** Maps the SQL function's raised errors to HTTP answers. */
export function transitionError(message: string | undefined): { status: number; error: string } {
  if (message?.includes('not_found')) return { status: 404, error: 'Not found' }
  if (message?.includes('reopen_limit')) return { status: 409, error: 'reopen_limit' }
  if (message?.includes('invalid_transition')) return { status: 409, error: 'invalid_transition' }
  return { status: 500, error: 'Could not update the ticket' }
}
