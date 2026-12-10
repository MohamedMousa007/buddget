import { NextResponse } from 'next/server'
import { freshTimestamp, parseIssueEvent, staleReopen, ticketStatusFor, validSignature } from '@/lib/integrations/linearWebhook'
import { emitNotification } from '@/lib/server/emitNotification'
import { createServiceRoleClient, type ServiceClient } from '@/lib/supabase/service'
import { renderServerCopy } from '@/lib/notifications/serverCopy'
import { getUserDictionary } from '@/lib/server/userDictionary'
import { linearIssueUrl, parseIssueCreate } from '@/lib/support/linearLink'
import { verifiedTicketMarker } from '@/lib/integrations/linearMarker'

/**
 * Linear tells us an issue was created or moved. A new issue whose description carries a server-signed
 * `buddget-ticket: N.<tag>` links that ticket, only if it is not linked yet, so a replay or a second issue never steals
 * the link; unsigned or forged markers link nothing. A moved issue moves the matching ticket through support_transition,
 * and the user hears when it is resolved.
 */
export async function POST(request: Request) {
  const secret = process.env.LINEAR_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: 'Not configured' }, { status: 503 })
  const raw = await request.text()
  if (!validSignature(raw, request.headers.get('linear-signature'), secret)) return NextResponse.json({ error: 'Bad signature' }, { status: 401 })
  let body: { webhookTimestamp?: number }
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  if (!freshTimestamp(body.webhookTimestamp, Date.now())) return NextResponse.json({ error: 'Stale' }, { status: 400 })

  const service = createServiceRoleClient()
  const created = parseIssueCreate(body)
  if (created) {
    const marker = verifiedTicketMarker(created.description, secret)
    if (marker) await linkCreatedIssue(service, created.identifier, marker)
    return NextResponse.json({ ok: true })
  }

  const event = parseIssueEvent(body)
  const status = event && ticketStatusFor(event.stateType)
  if (!event || !status) return NextResponse.json({ ok: true })

  const { data: tickets } = await service.from('support_tickets').select('id, number, user_id, subject, status, resolved_at').eq('linear_issue_id', event.identifier).limit(20)
  for (const ticket of tickets ?? []) {
    if (ticket.status === status || ticket.status === 'closed' || staleReopen(status, event.updatedAt, ticket.resolved_at)) continue
    const { error } = await service.rpc('support_transition', { p_ticket: ticket.id, p_to: status, p_actor_type: 'system', p_actor_user: null, p_staff: null })
    if (error) continue
    await service.from('support_ticket_messages').insert({ ticket_id: ticket.id, author_type: 'system', author_label: 'Linear', body: `Engineering marked this ${status === 'resolved' ? 'done' : 'in progress'}.`, internal: true })
    if (status === 'resolved' && ticket.user_id) {
      await emitNotification(service, {
        userId: ticket.user_id,
        category: 'support_resolved',
        severity: 'success',
        dedupeKey: `ticket:${ticket.id}:resolved`,
        ...renderServerCopy(await getUserDictionary(service, ticket.user_id), { kind: 'support_resolved', subject: ticket.subject, number: ticket.number }),
        metadata: { ticketNumber: ticket.number },
        push: { data: { kind: 'support_resolved', ticketNumber: String(ticket.number) } },
      })
    }
  }
  return NextResponse.json({ ok: true })
}

async function linkCreatedIssue(service: ServiceClient, identifier: string, marker: { number: number; nonce: string }) {
  // One conditional update: the nonce must still be the ticket's live one, and linking clears it (single use).
  const { data: linked } = await service
    .from('support_tickets')
    .update({ linear_issue_id: identifier, linear_issue_url: linearIssueUrl(identifier, process.env.LINEAR_WORKSPACE || undefined), linear_marker_nonce: null })
    .eq('number', marker.number)
    .eq('linear_marker_nonce', marker.nonce)
    .is('linear_issue_id', null)
    .select('id')
  const ticketId = linked?.[0]?.id
  if (!ticketId) return
  await service.from('support_ticket_events').insert({ ticket_id: ticketId, kind: 'linked', to_value: identifier, actor_type: 'system' })
  await service.from('support_ticket_messages').insert({ ticket_id: ticketId, author_type: 'system', author_label: 'Linear', body: `Linked to ${identifier}.`, internal: true })
}
