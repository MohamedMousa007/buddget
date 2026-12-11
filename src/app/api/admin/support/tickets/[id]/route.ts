import { contentDedupeKey } from '@/lib/server/notificationDedupe'
import { emitNotification } from '@/lib/server/emitNotification'
import { can } from '@/lib/admin/permissions'
import { readValidated, ticketUpdateBody } from '@/lib/server/admin/bodySchemas'
import { bad, guardAdmin, json, maskIf } from '@/lib/server/admin/guard'
import { UUID_RE } from '@/lib/server/admin/targets'
import { assignAdminTodos, resolveAdminTodos } from '@/lib/server/admin/todos'
import { supportRecipient } from '@/lib/server/supportRecipient'
import { getUserDictionary } from '@/lib/server/userDictionary'
import { renderServerCopy } from '@/lib/notifications/serverCopy'
import { signThreadAttachments } from '@/lib/server/supportAttachments'
import { emitAdminEvent } from '@/lib/server/adminEvents'
import { applyMacroVars, nextReadMark, staffFirstName } from '@/lib/support/conversation'
import { SUPPORT_REPLY_KIND, supportReplyPush } from '@/lib/support/pushCopy'
import { assignmentAllowed } from '@/lib/support/assignment'
import { parseMentions, stripMentions } from '@/lib/support/mentions'
import { isTicketStatus, transitionError, type TicketStatus } from '@/lib/support/transitions'
import { linearIssueUrl, parseLinearRef } from '@/lib/support/linearLink'
import { newMarkerNonce, signedLinearDraftUrl } from '@/lib/integrations/linearMarker'
import { readAttachments, SUPPORT_BUCKET } from '@/lib/support/attachments'
import type { ServiceClient } from '@/lib/supabase/service'

type Params = { params: Promise<{ id: string }> }

const PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const
const CATEGORIES = ['general', 'bug', 'sms', 'sync', 'billing', 'account', 'feature', 'other'] as const
const AFTER_REPLY: Readonly<Record<'wait' | 'progress' | 'resolve', TicketStatus>> = { wait: 'pending', progress: 'in_progress', resolve: 'resolved' }
const STAFF_LIMIT = 100

export async function GET(req: Request, { params }: Params) {
  const { id } = await params
  if (!UUID_RE.test(id)) return bad('Invalid ticket.')
  const g = await guardAdmin(req, { permission: 'support.view' })
  if (!g.ok) return g.res
  const { ctx } = g

  const [ticket, messages, collaborators, events, staff] = await Promise.all([
    ctx.service.from('support_tickets').select('*').eq('id', id).maybeSingle(),
    ctx.service.from('support_ticket_messages').select('id, author_type, author_label, body, internal, created_at, attachments').eq('ticket_id', id).order('created_at'),
    ctx.service.from('support_ticket_assignees').select('staff_id').eq('ticket_id', id).limit(50),
    ctx.service.from('support_ticket_events').select('kind, from_value, to_value, actor_type, actor_staff_id, created_at').eq('ticket_id', id).order('created_at').limit(200),
    // Active staff for the owner, collaborator and mention pickers (replaces loading the active queue just for names).
    ctx.service.from('admin_staff').select('id, display_name, email').eq('status', 'active').order('display_name').limit(STAFF_LIMIT),
  ])
  if (!ticket.data) return bad('Ticket not found.', 404)
  const t = ticket.data
  const list = messages.data ?? []
  // A teammate opening the ticket reads it for the desk: the "new reply" dot clears up to the newest message shown.
  const mark = nextReadMark(list, ticket.data.staff_last_read_at)
  if (mark) await ctx.service.from('support_tickets').update({ staff_last_read_at: mark }).eq('id', id)
  // The marker nonce stays server-side; the draft link is issued per click by the `linear_draft` op.
  const { linear_marker_nonce: _nonce, ...shown } = t
  return json({
    ticket: { ...shown, requester_email: maskIf(ctx, t.requester_email) },
    messages: await signThreadAttachments(ctx.service, list),
    collaborators: (collaborators.data ?? []).map((c) => c.staff_id),
    events: events.data ?? [],
    staff: (staff.data ?? []).map((s) => ({ id: s.id, name: s.display_name || s.email })),
    me: ctx.staff.id,
    linearDraftAvailable: Boolean(process.env.LINEAR_WEBHOOK_SECRET),
  })
}

/** Moves the status through support_transition; null when it worked, else the response to return. */
async function transition(service: ServiceClient, ticketId: string, to: TicketStatus, staffId: string): Promise<Response | null> {
  const { error } = await service.rpc('support_transition', { p_ticket: ticketId, p_to: to, p_actor_type: 'staff', p_actor_user: null, p_staff: staffId })
  if (!error) return null
  const e = transitionError(error.message)
  return bad(e.status === 409 ? 'That status change is not allowed from here.' : e.error, e.status)
}

async function notifyResolved(service: ServiceClient, ticket: { id: string; user_id: string | null; subject: string; number: number }) {
  if (!ticket.user_id) return
  // Resolving tells the person (and the thread then asks whether it is solved); the dedupe key makes it once per ticket.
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

export async function POST(req: Request, { params }: Params) {
  const { id } = await params
  if (!UUID_RE.test(id)) return bad('Invalid ticket.')
  const g = await guardAdmin(req, { permission: 'support.reply' })
  if (!g.ok) return g.res
  const { ctx } = g
  const body = await readValidated(req, ticketUpdateBody)
  const canManage = can(ctx.permissions, 'support.manage')

  const { data: ticket } = await ctx.service
    .from('support_tickets')
    .select('id, number, user_id, subject, status, priority, priority_suggested, category, created_at, first_response_at, assignee_id, linear_issue_id, kind, platform, app_version, reopen_count')
    .eq('id', id)
    .maybeSingle()
  if (!ticket) return bad('Ticket not found.', 404)
  const target = { targetType: 'ticket', targetId: id }

  /** Owner / collaborator changes, shared by the `assign` op and the legacy `update.assigneeId` field. */
  const assign = async (role: 'owner' | 'collaborator' | 'remove', targetId: string | null): Promise<Response | null> => {
    if (targetId !== null && !UUID_RE.test(targetId)) return bad('Invalid assignee.')
    const decision = assignmentAllowed({ actorId: ctx.staff.id, canManage, ownerId: ticket.assignee_id, role, targetId })
    if (!decision.ok) return bad(decision.reason, 403)
    const { data: added, error } = await ctx.service.rpc('support_assign', { p_ticket: id, p_target: targetId, p_role: role, p_actor: ctx.staff.id })
    if (error) return bad(error.message.includes('inactive_staff') ? 'That teammate is not active.' : 'Update failed.', error.message.includes('inactive_staff') ? 400 : 500)
    if (added && added !== ctx.staff.id) await emitAdminEvent('support.assigned', id, added)
    if (role === 'owner') await assignAdminTodos(ctx.service, 'support_ticket', id, targetId)
    await ctx.audit('support.assign', { ...target, summary: `${role === 'remove' ? 'Removed a collaborator from' : role === 'owner' ? (targetId ? 'Assigned' : 'Unassigned') : 'Added a collaborator to'} ticket #${ticket.number}`, metadata: { role, targetId } })
    return null
  }

  if (body?.op === 'reply') {
    const text = body.message?.trim()
    if (!text) return bad('Write a message first.')
    const internal = body.internal === true
    // A reply only reaches the person through an in-app notification: with no app account it would be saved and audited but never sent.
    if (!internal && !ticket.user_id) return bad('This ticket has no app account to notify. Save it as an internal note, or reply by email.', 409)
    const recipient = !internal && ticket.user_id ? await supportRecipient(ctx.service, ticket.user_id) : null
    // Mentions live only in internal notes; a public reply keeps the name and loses the staff id.
    const finalText = (internal ? text : stripMentions(applyMacroVars(text, { firstName: recipient?.firstName }))).slice(0, 10000)
    const { error: insertError } = await ctx.service.from('support_ticket_messages').insert({ ticket_id: id, author_type: 'staff', author_staff_id: ctx.staff.id, author_label: ctx.staff.display_name ?? ctx.staff.email, body: finalText, internal })
    if (insertError) return bad('Could not save the message.', 500)

    if (internal) {
      for (const staffId of parseMentions(finalText)) {
        if (staffId === ctx.staff.id) continue
        // A mention adds the person as a collaborator, under the same rules as adding one by hand; an unknown or inactive id raises nothing.
        if (!assignmentAllowed({ actorId: ctx.staff.id, canManage, ownerId: ticket.assignee_id, role: 'collaborator', targetId: staffId }).ok) continue
        const { error } = await ctx.service.rpc('support_assign', { p_ticket: id, p_target: staffId, p_role: 'collaborator', p_actor: ctx.staff.id })
        if (!error) await emitAdminEvent('support.mentioned', id, staffId)
      }
    } else {
      if (!ticket.first_response_at) await ctx.service.from('support_tickets').update({ first_response_at: new Date().toISOString() }).eq('id', id)
      const next = AFTER_REPLY[body.then ?? 'wait']
      if (isTicketStatus(ticket.status) && ticket.status !== next && ticket.status !== 'closed') {
        const failed = await transition(ctx.service, id, next, ctx.staff.id)
        if (failed) console.error('[admin/support] reply saved, status not moved', ticket.number)
        else if (next === 'resolved') await notifyResolved(ctx.service, ticket)
      }
      if (ticket.user_id) {
        const push = supportReplyPush({ locale: recipient?.locale, staffFirstName: staffFirstName(ctx.staff.display_name), number: ticket.number, message: finalText })
        await emitNotification(ctx.service, {
          userId: ticket.user_id,
          category: SUPPORT_REPLY_KIND,
          severity: 'info',
          dedupeKey: contentDedupeKey(`ticket:${id}`, ticket.subject, finalText, Date.now()),
          title: push.title,
          body: push.body,
          metadata: { ticketNumber: ticket.number },
          push: { data: push.data, collapseKey: `ticket-${ticket.number}` },
        })
      }
    }
    // Answering closes the ticket's "new" and "waiting for a reply" to-dos at once, not at the next tick.
    if (!internal) await resolveAdminTodos(ctx.service, 'support_ticket', id)
    await ctx.audit(internal ? 'support.note' : 'support.reply', { ...target, summary: `${internal ? 'Noted' : 'Replied on'} ticket #${ticket.number}` })
    return json({ ok: true })
  }

  if (body?.op === 'update') {
    // An empty update would still audit and clear the ticket's to-dos, so refuse it.
    if ([body.status, body.priority, body.assigneeId, body.category, body.tags].every((v) => v === undefined)) return bad('Nothing to update.')
    if (body.status !== undefined) {
      if (!isTicketStatus(body.status)) return bad('Invalid status.')
      if (body.status !== ticket.status) {
        const failed = await transition(ctx.service, id, body.status, ctx.staff.id)
        if (failed) return failed
        if (body.status === 'resolved') await notifyResolved(ctx.service, ticket)
      }
    }
    if (body.priority !== undefined && body.priority !== ticket.priority) {
      if (!(PRIORITIES as readonly string[]).includes(body.priority)) return bad('Invalid priority.')
      const { error } = await ctx.service.rpc('support_set_priority', { p_ticket: id, p_priority: body.priority, p_staff: ctx.staff.id, p_accept: false })
      if (error) return bad('Update failed.', 500)
    }
    if (body.assigneeId !== undefined) {
      const failed = await assign('owner', body.assigneeId)
      if (failed) return failed
    }
    const patch: { category?: string; tags?: string[] } = {}
    if (body.category !== undefined) {
      if (!(CATEGORIES as readonly string[]).includes(body.category)) return bad('Invalid category.')
      patch.category = body.category
    }
    if (body.tags !== undefined) patch.tags = body.tags.map((t) => String(t).trim().toLowerCase().slice(0, 30)).filter(Boolean).slice(0, 10)
    if (Object.keys(patch).length) {
      const { error } = await ctx.service.from('support_tickets').update(patch).eq('id', id)
      if (error) return bad('Update failed.', 500)
    }
    await resolveAdminTodos(ctx.service, 'support_ticket', id)
    await ctx.audit('support.ticket_update', { ...target, summary: `Updated ticket #${ticket.number}`, metadata: { status: body.status, priority: body.priority, category: body.category, tags: body.tags } })
    return json({ ok: true })
  }

  if (body?.op === 'assign') {
    if (!body.role) return bad('Choose what to change.')
    const failed = await assign(body.role, body.targetId ?? null)
    return failed ?? json({ ok: true })
  }

  if (body?.op === 'triage_accept') {
    if (!ticket.priority_suggested) return bad('There is no suggestion to accept.', 409)
    const { error } = await ctx.service.rpc('support_set_priority', { p_ticket: id, p_priority: ticket.priority_suggested, p_staff: ctx.staff.id, p_accept: true })
    if (error) return bad('Update failed.', 500)
    await ctx.audit('support.ticket_update', { ...target, summary: `Accepted the suggested priority on ticket #${ticket.number}`, metadata: { priority: ticket.priority_suggested } })
    return json({ ok: true })
  }

  if (body?.op === 'linear_draft') {
    // A fresh single-use nonce per click: the webhook links only with the latest one and consumes it on the first link.
    const secret = process.env.LINEAR_WEBHOOK_SECRET
    if (!secret) return bad('Linear webhook secret is not set. Link an existing issue instead.', 503)
    if (ticket.linear_issue_id) return bad('This ticket is already linked to Linear.', 409)
    const nonce = newMarkerNonce()
    const { data: issued, error } = await ctx.service.from('support_tickets').update({ linear_marker_nonce: nonce }).eq('id', id).is('linear_issue_id', null).select('id')
    if (error) return bad('Update failed.', 500)
    if (!issued?.length) return bad('This ticket is already linked to Linear.', 409)
    const url = signedLinearDraftUrl({ number: ticket.number, category: ticket.category, priority: ticket.priority, area: ticket.kind || null, platform: ticket.platform ?? null, version: ticket.app_version ?? null, reopenCount: ticket.reopen_count ?? 0 }, nonce, secret)
    return json({ ok: true, url })
  }

  if (body?.op === 'linear_link') {
    const ref = parseLinearRef(body.ref ?? '')
    if (!ref) return bad('Paste a Linear issue id like BUD-412, or its linear.app link.')
    // Re-pointing an existing link moves which issue drives the ticket: the same right as unlinking.
    if (ticket.linear_issue_id && !canManage) return bad('Your role does not allow this.', 403)
    const url = linearIssueUrl(ref.identifier, ref.workspace ?? process.env.LINEAR_WORKSPACE ?? undefined)
    // A manual link also retires any marker issued for this ticket.
    const { error } = await ctx.service.from('support_tickets').update({ linear_issue_id: ref.identifier, linear_issue_url: url, linear_marker_nonce: null }).eq('id', id)
    if (error) return bad('Update failed.', 500)
    await ctx.service.from('support_ticket_events').insert({ ticket_id: id, kind: 'linked', to_value: ref.identifier, actor_type: 'staff', actor_staff_id: ctx.staff.id })
    await ctx.audit('support.linear_link', { ...target, summary: `Linked ticket #${ticket.number} to ${ref.identifier}` })
    return json({ ok: true, identifier: ref.identifier, url })
  }

  if (body?.op === 'linear_unlink') {
    if (!canManage) return bad('Your role does not allow this.', 403)
    const { error } = await ctx.service.from('support_tickets').update({ linear_issue_id: null, linear_issue_url: null }).eq('id', id)
    if (error) return bad('Update failed.', 500)
    await ctx.service.from('support_ticket_events').insert({ ticket_id: id, kind: 'linked', to_value: 'none', actor_type: 'staff', actor_staff_id: ctx.staff.id })
    await ctx.audit('support.linear_unlink', { ...target, summary: `Unlinked ticket #${ticket.number} from Linear` })
    return json({ ok: true })
  }

  if (body?.op === 'board') {
    if (!canManage) return bad('Your role does not allow this.', 403)
    const state = String(body.boardState ?? '')
    if (!['hidden', 'published', 'planned', 'shipped'].includes(state)) return bad('Invalid board state.')
    const title = String(body.boardTitle ?? '').trim().slice(0, 100)
    if (state !== 'hidden' && title.length < 5) return bad('Write a short public title first. Users never see their own wording.')
    const summary = String(body.boardSummary ?? '').trim().slice(0, 400)
    const { error } = await ctx.service.from('support_tickets').update({ board_state: state, board_title: title || null, board_summary: summary || null }).eq('id', id)
    if (error) return bad('Update failed.', 500)
    await resolveAdminTodos(ctx.service, 'support_ticket', id)
    await ctx.audit('support.board', { ...target, summary: `Set ticket #${ticket.number} on the feedback board to ${state}` })
    return json({ ok: true })
  }

  if (body?.op === 'delete') {
    if (!canManage) return bad('Your role does not allow this.', 403)
    // A hard delete leaves no copy: the audit row keeps what was lost (no body text, no address).
    const { count } = await ctx.service.from('support_ticket_messages').select('id', { count: 'exact', head: true }).eq('ticket_id', id)
    // Its photos and videos go with it (SPEC 3.8); the bucket never keeps files no message points to.
    const { data: withMedia } = await ctx.service.from('support_ticket_messages').select('attachments').eq('ticket_id', id).limit(500)
    const paths = (withMedia ?? []).flatMap((m) => readAttachments(m.attachments).map((a) => a.path))
    if (paths.length) await ctx.service.storage.from(SUPPORT_BUCKET).remove(paths)
    await ctx.service.from('support_tickets').delete().eq('id', id)
    await resolveAdminTodos(ctx.service, 'support_ticket', id)
    await ctx.audit('support.ticket_delete', {
      ...target,
      summary: `Deleted ticket #${ticket.number}`,
      metadata: { number: ticket.number, subject: ticket.subject, status: ticket.status, priority: ticket.priority, category: ticket.category, createdAt: ticket.created_at, hadUser: !!ticket.user_id, messages: count ?? 0 },
    })
    return json({ ok: true })
  }

  return bad('Unknown action.')
}
