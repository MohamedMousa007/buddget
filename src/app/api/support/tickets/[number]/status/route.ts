import { NextResponse } from 'next/server'
import { z } from 'zod'
import { gateOutdatedClient } from '@/lib/server/clientGate'
import { resolveApiUserId } from '@/lib/auth/resolveApiUser'
import { emitAdminEvent } from '@/lib/server/adminEvents'
import { ownTicket } from '@/lib/server/supportOwnTicket'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { checkTransition, isTicketStatus, transitionError } from '@/lib/support/transitions'

type Params = { params: Promise<{ number: string }> }

const bodySchema = z.object({ action: z.enum(['close', 'reopen']) })

/**
 * The user closes their own conversation ("This solved it", or Close from the menu) or reopens a resolved one
 * ("Still need help"). support_transition re-checks ownership and the rules under a row lock.
 */
export async function POST(request: Request, { params }: Params) {
  const outdated = await gateOutdatedClient(request)
  if (outdated) return outdated
  const uid = await resolveApiUserId(request)
  if (!uid) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const ticket = await ownTicket(uid, (await params).number)
  if (!ticket || !isTicketStatus(ticket.status)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

  const to = parsed.data.action === 'close' ? 'closed' : 'open'
  // "Still need help" applies only to a resolved ticket; anywhere else it would be a silent no-op or a wrong move.
  if (parsed.data.action === 'reopen' && ticket.status !== 'resolved') return NextResponse.json({ error: 'invalid_transition' }, { status: 409 })
  if (ticket.status === to) return NextResponse.json({ ok: true, stage: to })
  const check = checkTransition(ticket.status, to, 'user', ticket.reopen_count ?? 0)
  if (!check.ok) return NextResponse.json({ error: check.reason }, { status: 409 })

  const { data, error } = await createServiceRoleClient().rpc('support_transition', { p_ticket: ticket.id, p_to: to, p_actor_type: 'user', p_actor_user: uid, p_staff: null })
  if (error) {
    const e = transitionError(error.message)
    return NextResponse.json({ error: e.error }, { status: e.status })
  }
  if (check.reopening) await emitAdminEvent('support.reopened', ticket.id)
  return NextResponse.json({ ok: true, stage: data?.[0]?.status ?? to })
}
