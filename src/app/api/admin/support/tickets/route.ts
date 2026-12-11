import { readValidated, ticketCreateBody } from '@/lib/server/admin/bodySchemas'
import { bad, guardAdmin, json, maskIf } from '@/lib/server/admin/guard'
import { UUID_RE } from '@/lib/server/admin/targets'
import { isUnreadForStaff, needsReply as needsReplyRule } from '@/lib/support/conversation'

const STATUSES = ['open', 'in_progress', 'pending', 'resolved', 'closed']
const ACTIVE = ['open', 'in_progress', 'pending']
const STALE_DAYS = 7
const PRIORITY_RANK: Readonly<Record<string, number>> = { urgent: 0, high: 1, normal: 2, low: 3 }
const PRIORITIES = ['low', 'normal', 'high', 'urgent']
const CATEGORIES = ['general', 'bug', 'sms', 'sync', 'billing', 'account', 'feature', 'other']

export async function GET(req: Request) {
  const g = await guardAdmin(req, { permission: 'support.view' })
  if (!g.ok) return g.res
  const { ctx } = g
  const url = new URL(req.url)
  const view = url.searchParams.get('view') ?? 'needs_reply'
  const assignee = url.searchParams.get('assignee')
  const priority = url.searchParams.get('priority')
  const search = url.searchParams.get('q')?.trim()

  let q = ctx.service
    .from('support_tickets')
    .select('id, number, user_id, requester_email, subject, category, priority, priority_suggested, priority_reasons, status, assignee_id, source, tags, kind, severity, triage_state, linear_issue_id, linear_issue_url, sla_first_response_due, sla_resolution_due, sla_paused_at, reopen_count, created_at, updated_at, first_response_at, resolved_at, last_message_at, last_message_from, last_message_preview, staff_last_read_at, csat_rating')
    .limit(200)
  // Needs reply: the user spoke last on an open conversation, longest waiting first (partial index). Others: newest first.
  q = view === 'needs_reply' ? q.order('last_message_at', { ascending: true }) : q.order('created_at', { ascending: false })
  if (view === 'needs_reply') q = q.in('status', ACTIVE).eq('last_message_from', 'user')
  else if (view === 'active') q = q.in('status', ACTIVE)
  else if (view === 'mine') {
    // Mine = owner or collaborator.
    const { data: helping } = await ctx.service.from('support_ticket_assignees').select('ticket_id').eq('staff_id', ctx.staff.id).limit(200)
    const ids = (helping ?? []).map((r) => r.ticket_id).filter((x) => UUID_RE.test(x))
    q = q.in('status', ACTIVE).or(ids.length ? `assignee_id.eq.${ctx.staff.id},id.in.(${ids.join(',')})` : `assignee_id.eq.${ctx.staff.id}`)
  } else if (view === 'unassigned') q = q.in('status', ACTIVE).is('assignee_id', null)
  // Needs triage: a rules suggestion nobody accepted yet (urgent first, sorted below), or the old needs-human flag.
  else if (view === 'triage') q = q.in('status', ACTIVE).or('priority_suggested.not.is.null,triage_state.eq.needs_human')
  // Stale: waiting on the user, or resolved, for a week. Closed by hand until the follow-up jobs ship.
  else if (view === 'stale') {
    const before = new Date(Date.now() - STALE_DAYS * 86_400_000).toISOString()
    q = q.or(`and(status.eq.pending,last_message_at.lt.${before}),and(status.eq.resolved,resolved_at.lt.${before})`)
  }
  else if (STATUSES.includes(view)) q = q.eq('status', view)
  if (assignee && UUID_RE.test(assignee)) q = q.eq('assignee_id', assignee)
  if (priority && PRIORITIES.includes(priority)) q = q.eq('priority', priority)
  if (search) q = q.or(`subject.ilike.%${search.replace(/[%,()]/g, '')}%,requester_email.ilike.%${search.replace(/[%,()]/g, '')}%`)

  const [tickets, staff, counts, needsReply] = await Promise.all([
    q,
    ctx.service.from('admin_staff').select('id, display_name, email').eq('status', 'active'),
    ctx.service.rpc('admin_ticket_counts'),
    ctx.service.from('support_tickets').select('id', { count: 'exact', head: true }).in('status', ACTIVE).eq('last_message_from', 'user'),
  ])
  if (tickets.error) return bad('Could not load tickets.', 500)

  const rows = counts.data ?? []
  const sum = (pred: (r: (typeof rows)[number]) => boolean) => rows.filter(pred).reduce((a, r) => a + r.n, 0)
  const isOpen = (r: (typeof rows)[number]) => ACTIVE.includes(r.status)
  const list = tickets.data ?? []
  if (view === 'triage') list.sort((a, b) => (PRIORITY_RANK[a.priority_suggested ?? a.priority] ?? 2) - (PRIORITY_RANK[b.priority_suggested ?? b.priority] ?? 2))
  return json({
    tickets: list.map((t) => ({
      ...t,
      requester_email: maskIf(ctx, t.requester_email),
      unread: isUnreadForStaff(t),
      needs_reply: needsReplyRule(t),
      waiting_since: needsReplyRule(t) ? t.last_message_at : null,
    })),
    staff: (staff.data ?? []).map((s) => ({ id: s.id, name: s.display_name ?? s.email })),
    counts: {
      needsReply: needsReply.count ?? 0,
      active: sum(isOpen),
      mine: sum((r) => isOpen(r) && r.assignee_id === ctx.staff.id),
      unassigned: sum((r) => isOpen(r) && !r.assignee_id),
      urgent: sum((r) => isOpen(r) && r.priority === 'urgent'),
      resolved: sum((r) => r.status === 'resolved'),
    },
    me: ctx.staff.id,
  })
}

export async function POST(req: Request) {
  const g = await guardAdmin(req, { permission: 'support.reply' })
  if (!g.ok) return g.res
  const { ctx } = g
  const body = await readValidated(req, ticketCreateBody)
  const subject = body?.subject?.trim()
  const message = body?.message?.trim()
  if (!subject || subject.length < 3) return bad('Give the ticket a subject.')
  if (!message) return bad('Describe the issue.')

  let userId: string | null = null
  let email = body?.email?.trim() || null
  if (body?.userId) {
    if (!UUID_RE.test(body.userId)) return bad('Invalid user.')
    const { data: u } = await ctx.service.auth.admin.getUserById(body.userId)
    if (!u.user) return bad('User not found.', 404)
    userId = u.user.id
    email = u.user.email ?? email
  }

  const { data: ticket, error } = await ctx.service
    .from('support_tickets')
    .insert({
      user_id: userId,
      requester_email: email,
      subject: subject.slice(0, 200),
      category: (CATEGORIES.includes(body?.category ?? '') ? body!.category! : 'general') as 'general',
      priority: (PRIORITIES.includes(body?.priority ?? '') ? body!.priority! : 'normal') as 'normal',
      source: 'admin',
      assignee_id: ctx.staff.id,
    })
    .select('id, number, priority')
    .single()
  if (error || !ticket) return bad('Could not create the ticket.', 500)
  // Staff-created tickets get SLA due times too (they had none before v1).
  await ctx.service.rpc('support_set_priority', { p_ticket: ticket.id, p_priority: ticket.priority, p_staff: ctx.staff.id, p_accept: false })
  await ctx.service.from('support_ticket_events').insert({ ticket_id: ticket.id, kind: 'created', to_value: 'open', actor_type: 'staff', actor_staff_id: ctx.staff.id })
  await ctx.service.from('support_ticket_messages').insert({ ticket_id: ticket.id, author_type: 'staff', author_staff_id: ctx.staff.id, author_label: ctx.staff.display_name ?? ctx.staff.email, body: message.slice(0, 10000), internal: true })
  await ctx.audit('support.ticket_create', { targetType: 'ticket', targetId: ticket.id, summary: `Created ticket #${ticket.number}` })
  return json({ ok: true, id: ticket.id, number: ticket.number })
}
