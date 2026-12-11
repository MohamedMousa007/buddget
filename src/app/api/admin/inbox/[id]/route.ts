import { can } from '@/lib/admin/permissions'
import { snoozeUntil } from '@/lib/admin/todoSchedule'
import { bad, guardAdmin, json } from '@/lib/server/admin/guard'
import { inboxItemBody, readValidated } from '@/lib/server/admin/bodySchemas'
import { inboxContext, toItem } from '@/lib/server/admin/inbox'
import { UUID_RE } from '@/lib/server/admin/targets'
import { TODO_COLUMNS, canViewTodo, sourceStillOpen, type TodoRow } from '@/lib/server/admin/todos'

type Params = { params: Promise<{ id: string }> }

const OPEN = ['open', 'snoozed']

async function load(req: Request, id: string) {
  const g = await guardAdmin(req)
  if (!g.ok) return { res: g.res } as const
  if (!UUID_RE.test(id)) return { res: bad('Not found.', 404) } as const
  const { ctx } = g
  const ic = await inboxContext(ctx)
  const { data } = await ctx.service.from('admin_todos').select(TODO_COLUMNS).eq('id', id).maybeSingle()
  const todo = data as TodoRow | null
  // Same answer for "missing" and "not yours", so ids cannot be probed.
  if (!todo || !canViewTodo(todo, ic.me, ic.routes)) return { res: bad('Not found.', 404) } as const
  return { ctx, ic, todo } as const
}

/** GET: one to-do, its delivery trail and history. Visible only if routed to the caller or they may open its source. */
export async function GET(req: Request, { params }: Params) {
  const r = await load(req, (await params).id)
  if ('res' in r) return r.res
  const { ctx, ic, todo } = r
  const [{ data: deliveries }, { data: history }, sourceOpen] = await Promise.all([
    ctx.service.from('admin_notification_deliveries').select('staff_id, channel, step, status, created_at, sent_at').eq('todo_id', todo.id).order('created_at', { ascending: false }).limit(100),
    ctx.service.from('admin_audit_log').select('action, summary, actor_id, created_at').eq('target_type', 'admin_todo').eq('target_id', todo.id).order('created_at', { ascending: false }).limit(50),
    ['open', 'snoozed'].includes(todo.status) ? sourceStillOpen(ctx.service, todo) : Promise.resolve(false),
  ])
  return json({
    item: { ...toItem(todo, ic.me), body: todo.body, snoozeReason: todo.snooze_reason, refNumber: todo.ref_number, sourceId: todo.source_id },
    deliveries: deliveries ?? [],
    history: (history ?? []).map((h) => ({ action: h.action, summary: h.summary, staffId: ic.staff.find((s) => s.userId === h.actor_id)?.id ?? null, createdAt: h.created_at })),
    names: Object.fromEntries(ic.names),
    canManage: can(ctx.permissions, 'todos.manage'),
    sourceOpen,
  })
}

/** POST {op}: claim, assign, snooze, done, reopen, dismiss, comment. Every op re-checks visibility (via load) and is audited. */
export async function POST(req: Request, { params }: Params) {
  const r = await load(req, (await params).id)
  if ('res' in r) return r.res
  const { ctx, ic, todo } = r
  const body = await readValidated(req, inboxItemBody)
  if (!body) return bad('Unknown action.')
  const manage = can(ctx.permissions, 'todos.manage')
  const now = new Date()
  const isOpen = OPEN.includes(todo.status)
  const audit = (action: string, summary: string, metadata: Record<string, unknown> = {}) =>
    ctx.audit(`todo.${action}`, { targetType: 'admin_todo', targetId: todo.id, summary, metadata: { number: todo.number, event: todo.event_key, ...metadata } })
  const update = async (patch: Record<string, unknown>) => {
    const { error } = await ctx.service.from('admin_todos').update({ ...patch, updated_at: now.toISOString() }).eq('id', todo.id).in('status', isOpen ? OPEN : [todo.status])
    return !error
  }

  switch (body.op) {
    case 'claim': {
      if (!isOpen) return bad('This to-do is closed.')
      if (todo.assignee_staff_id && todo.assignee_staff_id !== ic.me.id && !manage) return bad('Someone else has this one.', 409)
      if (!(await update({ assignee_staff_id: ic.me.id }))) return bad('Could not claim it.', 500)
      await audit('claim', `Claimed to-do #${todo.number}`)
      return json({ ok: true })
    }
    case 'assign': {
      if (!manage) return bad('Your role does not allow this.', 403)
      if (!isOpen) return bad('This to-do is closed.')
      let target: string | null = null
      if (body.staffId) {
        const s = ic.staff.find((x) => x.id === body.staffId)
        if (!s || s.status !== 'active') return bad('That teammate is not active.')
        if (!canViewTodo(todo, s, ic.routes)) return bad('That teammate cannot see this kind of to-do.')
        target = s.id
      }
      if (!(await update({ assignee_staff_id: target }))) return bad('Could not reassign it.', 500)
      await audit('assign', target ? `Assigned to-do #${todo.number}` : `Unassigned to-do #${todo.number}`, { from: todo.assignee_staff_id, to: target })
      return json({ ok: true })
    }
    case 'snooze': {
      if (todo.status !== 'open') return bad('Only open to-dos can be snoozed.')
      if (!body.snooze) return bad('Pick how long.')
      const until = snoozeUntil(body.snooze, now.getTime(), body.until)
      if (!until) return bad('Pick a time within the next 7 days.')
      if (!(await update({ status: 'snoozed', snoozed_until: until.toISOString(), snooze_reason: body.reason?.trim() || null, next_remind_at: null }))) return bad('Could not snooze it.', 500)
      await audit('snooze', `Snoozed to-do #${todo.number}`, { until: until.toISOString() })
      return json({ ok: true, until: until.toISOString() })
    }
    case 'done': {
      if (!isOpen) return bad('This to-do is closed.')
      if (await sourceStillOpen(ctx.service, todo)) return bad('Finish the item itself first; this closes on its own when it is resolved.', 409)
      if (!(await update({ status: 'done', closed_at: now.toISOString(), closed_by: ic.me.id, close_reason: 'done', next_remind_at: null }))) return bad('Could not close it.', 500)
      await audit('done', `Closed to-do #${todo.number}`)
      return json({ ok: true })
    }
    case 'dismiss': {
      if (!manage) return bad('Your role does not allow this.', 403)
      if (!isOpen) return bad('This to-do is closed.')
      const reason = body.reason?.trim()
      if (!reason) return bad('Say why it is being dismissed.')
      if (!(await update({ status: 'dismissed', closed_at: now.toISOString(), closed_by: ic.me.id, close_reason: reason.slice(0, 300), next_remind_at: null }))) return bad('Could not dismiss it.', 500)
      await audit('dismiss', `Dismissed to-do #${todo.number}`, { reason })
      return json({ ok: true })
    }
    case 'reopen': {
      if (isOpen) return bad('This to-do is already open.')
      if (todo.status === 'auto_closed') return bad('This closed on its own; if the item comes back, a new to-do is raised.')
      if (todo.closed_by !== ic.me.id && !manage) return bad('Your role does not allow this.', 403)
      // A source-bound to-do cannot reopen while another open one exists for the same source (one open per source).
      const { error } = await ctx.service.from('admin_todos').update({ status: 'open', closed_at: null, closed_by: null, close_reason: null, next_remind_at: now.toISOString(), updated_at: now.toISOString() }).eq('id', todo.id).eq('status', todo.status)
      if (error) return bad(error.code === '23505' ? 'A newer to-do for this item is already open.' : 'Could not reopen it.', error.code === '23505' ? 409 : 500)
      await audit('reopen', `Reopened to-do #${todo.number}`)
      return json({ ok: true })
    }
    case 'comment': {
      const note = body.note?.trim()
      if (!note) return bad('Write a note.')
      await audit('comment', note.slice(0, 500))
      return json({ ok: true })
    }
  }
}
