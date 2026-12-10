import { can } from '@/lib/admin/permissions'
import { bad, guardAdmin, json } from '@/lib/server/admin/guard'
import { inboxBody, readValidated } from '@/lib/server/admin/bodySchemas'
import { INBOX_TABS, donePage, failedEscalations, filterTab, inboxContext, openCounts, toItem, visibleOpen, type InboxTab } from '@/lib/server/admin/inbox'
import { raiseAdminTodo } from '@/lib/server/admin/todos'
import { UUID_RE } from '@/lib/server/admin/targets'

/** GET ?tab=mine|unclaimed|all|done&cursor= : the Inbox. Any staff member; each sees only what is routed to them or what they may open. */
export async function GET(req: Request) {
  const g = await guardAdmin(req)
  if (!g.ok) return g.res
  const { ctx } = g
  const url = new URL(req.url)
  const tab = (INBOX_TABS as readonly string[]).includes(url.searchParams.get('tab') ?? '') ? (url.searchParams.get('tab') as InboxTab) : 'mine'
  const manage = can(ctx.permissions, 'todos.manage')
  if (tab === 'all' && !manage) return bad('Your role does not allow this.', 403)

  const ic = await inboxContext(ctx)
  const now = Date.now()
  const open = await visibleOpen(ctx, ic)
  const counts = openCounts(open, ic, now)
  if (tab === 'done') {
    const page = await donePage(ctx, ic, url.searchParams.get('cursor'))
    return json({ tab, items: page.rows.map((t) => toItem(t, ic.me)), next: page.next, counts, names: Object.fromEntries(ic.names), canManage: manage, canCreate: can(ctx.permissions, 'todos.create') })
  }
  const rows = filterTab(open, tab, ic)
  const failed = await failedEscalations(ctx, rows)
  return json({
    tab,
    items: rows.map((t) => ({ ...toItem(t, ic.me), deliveryFailed: failed.has(t.id) })),
    next: null,
    counts,
    names: Object.fromEntries(ic.names),
    canManage: manage,
    canCreate: can(ctx.permissions, 'todos.create'),
  })
}

/** POST {op:'create'}: a manual to-do. Its title stays in the portal; the push and email say only "New to-do #N". */
export async function POST(req: Request) {
  const g = await guardAdmin(req, { permission: 'todos.create' })
  if (!g.ok) return g.res
  const { ctx } = g
  const body = await readValidated(req, inboxBody)
  if (!body || !body.title.trim()) return bad('Give the to-do a title.')
  let assignee: string | null = null
  if (body.assigneeStaffId) {
    if (!UUID_RE.test(body.assigneeStaffId)) return bad('Unknown teammate.')
    if (body.assigneeStaffId !== ctx.staff.id && !can(ctx.permissions, 'todos.manage')) return bad('Only staff who manage to-dos can assign someone else.', 403)
    const { data: target } = await ctx.service.from('admin_staff').select('id, status').eq('id', body.assigneeStaffId).maybeSingle()
    if (!target || target.status !== 'active') return bad('That teammate is not active.')
    assignee = target.id
  }
  const raised = await raiseAdminTodo(ctx.service, {
    eventKey: 'manual',
    title: body.title,
    body: body.body ?? null,
    severity: body.severity,
    dueAt: new Date(Date.now() + body.dueHours * 3_600_000),
    assigneeStaffId: assignee,
    createdBy: ctx.staff.id,
  })
  if (!raised) return bad('Could not create the to-do.', 500)
  await ctx.audit('todo.create', { targetType: 'admin_todo', targetId: raised.id, summary: 'Created a to-do', metadata: { severity: body.severity, assignee } })
  return json({ ok: true, id: raised.id })
}
