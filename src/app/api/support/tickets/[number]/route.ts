import { NextResponse } from 'next/server'
import { z } from 'zod'
import { gateOutdatedClient } from '@/lib/server/clientGate'
import { resolveApiUserId } from '@/lib/auth/resolveApiUser'
import { isRateLimited } from '@/lib/server/rateLimit'
import { signThreadAttachments, verifyAttachments } from '@/lib/server/supportAttachments'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { ownTicket } from '@/lib/server/supportOwnTicket'
import type { Json } from '@/lib/supabase/database.types'
import { ownAttachments } from '@/lib/support/attachments'
import { nextReadMark, staffFirstName, userFacingStatus } from '@/lib/support/conversation'
import { isTicketStatus, legacyStatus, REOPEN_LIMIT, statusAfterUserReply, transitionError } from '@/lib/support/transitions'
import { emitAdminEvent } from '@/lib/server/adminEvents'

type Params = { params: Promise<{ number: string }> }

const REPLIES_PER_HOUR = 20
const THREAD_LIMIT = 200
/** Status history the user may see: when it was received and every status change. Never who on staff did it. */
const PUBLIC_EVENTS = ['created', 'status', 'reopened'] as const
const replySchema = z.object({ message: z.string().trim().max(4000).default(''), attachments: z.unknown().optional() })

/**
 * One of the user's own requests with the public conversation. Internal staff notes are never returned, and a teammate
 * shows by first name only. Opening the thread moves the user's read mark to the newest message returned.
 */
export async function GET(request: Request, { params }: Params) {
  const outdated = await gateOutdatedClient(request)
  if (outdated) return outdated
  const uid = await resolveApiUserId(request)
  if (!uid) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const ticket = await ownTicket(uid, (await params).number)
  if (!ticket) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const service = createServiceRoleClient()
  const [{ data: rows }, { data: events }] = await Promise.all([
    service
      .from('support_ticket_messages')
      .select('id, author_type, author_label, body, created_at, attachments')
      .eq('ticket_id', ticket.id)
      .eq('internal', false)
      .order('created_at', { ascending: false })
      .limit(THREAD_LIMIT),
    service
      .from('support_ticket_events')
      .select('kind, to_value, created_at')
      .eq('ticket_id', ticket.id)
      .in('kind', [...PUBLIC_EVENTS])
      .order('created_at', { ascending: true })
      .limit(50),
  ])
  // The newest messages, shown oldest first: a long thread drops its oldest, never the reply the user came for.
  const messages = await signThreadAttachments(service, (rows ?? []).reverse())
  const mark = nextReadMark(ticket.last_message_at ? [...messages, { created_at: ticket.last_message_at }] : messages, ticket.user_last_read_at)
  if (mark) await service.from('support_tickets').update({ user_last_read_at: mark }).eq('id', ticket.id).eq('user_id', uid)
  // `status` and `display_status` keep their old domains for installed builds; `stage` carries the v1 status.
  const visible = {
    number: ticket.number,
    subject: ticket.subject,
    status: legacyStatus(ticket.status),
    stage: ticket.status,
    kind: ticket.kind,
    created_at: ticket.created_at,
    updated_at: ticket.updated_at,
    display_status: userFacingStatus(ticket),
    can_reply: ticket.status !== 'closed',
    can_rate: (ticket.status === 'resolved' || ticket.status === 'closed') && ticket.csat_rating === null,
    csat_rating: ticket.csat_rating,
    can_close: ticket.status !== 'closed',
    can_reopen: ticket.status === 'resolved' && (ticket.reopen_count ?? 0) < REOPEN_LIMIT,
    events: (events ?? []).map((e) => ({ kind: e.kind, to: e.to_value, at: e.created_at })),
  }
  return NextResponse.json(
    {
      ticket: visible,
      messages: messages.map((m) => ({ ...m, author_label: m.author_type === 'staff' ? 'buddget support' : 'You', author_name: m.author_type === 'staff' ? staffFirstName(m.author_label) : null })),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}

/**
 * The user adds to their own request. Waiting-on-you and resolved tickets go back to the team (a resolved one counts as a
 * reopen, at most REOPEN_LIMIT times); "We're on it" stays; a closed one takes no replies.
 */
export async function POST(request: Request, { params }: Params) {
  const outdated = await gateOutdatedClient(request)
  if (outdated) return outdated
  const uid = await resolveApiUserId(request)
  if (!uid) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const ticket = await ownTicket(uid, (await params).number)
  if (!ticket) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = replySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const attachments = ownAttachments(uid, parsed.data.attachments)
  if (!attachments) return NextResponse.json({ error: 'Invalid attachment' }, { status: 400 })
  if (!parsed.data.message && !attachments.length) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

  if (ticket.status === 'closed') return NextResponse.json({ error: 'This request is closed' }, { status: 409 })
  if (ticket.status === 'resolved' && (ticket.reopen_count ?? 0) >= REOPEN_LIMIT) return NextResponse.json({ error: 'reopen_limit' }, { status: 409 })

  const service = createServiceRoleClient()
  if (await isRateLimited(service, `support-reply:${uid}`, 3600, REPLIES_PER_HOUR)) return NextResponse.json({ error: 'Too many messages, try again later' }, { status: 429 })

  const verified = await verifyAttachments(service, attachments)
  if (!parsed.data.message && !verified.length) return NextResponse.json({ error: 'Invalid attachment' }, { status: 400 })
  const { data: inserted, error } = await service
    .from('support_ticket_messages')
    .insert({ ticket_id: ticket.id, author_type: 'user', author_label: 'Customer', body: parsed.data.message || '📷', attachments: verified as unknown as Json })
    .select('id, created_at')
    .single()
  if (error) return NextResponse.json({ error: 'Could not send your message' }, { status: 500 })
  const next = isTicketStatus(ticket.status) ? statusAfterUserReply(ticket.status) : null
  if (next && next !== ticket.status) {
    const { error: moveError } = await service.rpc('support_transition', { p_ticket: ticket.id, p_to: next, p_actor_type: 'user', p_actor_user: uid, p_staff: null })
    // The message is saved either way; the desk still sees the user spoke last.
    if (moveError) console.error('[support/reply] status not moved', transitionError(moveError.message).error)
  }
  await emitAdminEvent(ticket.status === 'resolved' ? 'support.reopened' : 'support.awaiting_reply', ticket.id)
  return NextResponse.json({ ok: true, message: inserted ?? null, ...(verified.length === attachments.length ? {} : { attachmentsSaved: false }) })
}
