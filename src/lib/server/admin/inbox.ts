import { notifyEvent } from '@/lib/admin/notifyEvents'
import { todoTitle } from '@/lib/admin/notifyMessages'
import type { RouteRow, RoutingStaff } from '@/lib/admin/notifyRouting'
import type { AdminContext } from './guard'
import { formatTimeIdCursor, parseTimeIdCursor, timeIdBefore } from './timeIdCursor'
import { OPEN_STATUSES, TODO_COLUMNS, canViewTodo, loadRoutes, loadRoutingStaff, type TodoRow } from './todos'

export const INBOX_TABS = ['mine', 'unclaimed', 'all', 'done'] as const
export type InboxTab = (typeof INBOX_TABS)[number]

/** Open to-dos are few (each source has at most one), so the open tabs read them all, bounded. */
const OPEN_LIMIT = 300
const PAGE = 50

export interface InboxItem {
  id: string
  number: number
  eventKey: string
  area: string
  title: string
  severity: TodoRow['severity']
  status: TodoRow['status']
  assigneeStaffId: string | null
  dueAt: string
  remindCount: number
  escalatedAt: string | null
  snoozedUntil: string | null
  createdAt: string
  closedAt: string | null
  closeReason: string | null
  canOpenSource: boolean
  section: string | null
}

export interface InboxContext {
  me: RoutingStaff
  staff: RoutingStaff[]
  routes: RouteRow[]
  names: Map<string, string>
}

export async function inboxContext(ctx: AdminContext): Promise<InboxContext> {
  const [{ staff }, routes, { data: people }] = await Promise.all([
    loadRoutingStaff(ctx.service),
    loadRoutes(ctx.service),
    ctx.service.from('admin_staff').select('id, display_name, email').limit(500),
  ])
  const me = staff.find((s) => s.id === ctx.staff.id) ?? { id: ctx.staff.id, userId: ctx.staff.user_id, roleKey: ctx.role.key, status: ctx.staff.status, notifyEmail: true, permissions: ctx.permissions }
  // Names for the assignee column: staff see each other's names in Team & roles already; never user data.
  const names = new Map((people ?? []).map((p) => [p.id, p.display_name?.trim() || p.email.split('@')[0]!]))
  return { me: { ...me, permissions: ctx.permissions }, staff, routes, names }
}

export function toItem(t: TodoRow, me: RoutingStaff): InboxItem {
  const ev = notifyEvent(t.event_key)
  const perms = me.permissions
  return {
    id: t.id,
    number: t.number,
    eventKey: t.event_key,
    area: ev.area,
    // System to-dos show the catalogue title; manual ones show what their author typed (portal only, never sent).
    title: ev.key === 'manual' ? t.title : todoTitle({ eventKey: t.event_key, refNumber: t.ref_number }),
    severity: t.severity,
    status: t.status,
    assigneeStaffId: t.assignee_staff_id,
    dueAt: t.due_at,
    remindCount: t.remind_count,
    escalatedAt: t.escalated_at,
    snoozedUntil: t.snoozed_until,
    createdAt: t.created_at,
    closedAt: t.closed_at,
    closeReason: t.close_reason,
    canOpenSource: !ev.viewPermission || perms.has('*') || perms.has(ev.viewPermission),
    section: ev.section ?? null,
  }
}

/** The open to-dos this person may see, newest first. */
export async function visibleOpen(ctx: AdminContext, ic: InboxContext): Promise<TodoRow[]> {
  const { data } = await ctx.service.from('admin_todos').select(TODO_COLUMNS).in('status', [...OPEN_STATUSES]).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(OPEN_LIMIT)
  return ((data ?? []) as TodoRow[]).filter((t) => canViewTodo(t, ic.me, ic.routes))
}

export function openCounts(rows: readonly TodoRow[], ic: InboxContext, now: number) {
  const manage = ic.me.permissions.has('*') || ic.me.permissions.has('todos.manage')
  return {
    mine: rows.filter((t) => t.assignee_staff_id === ic.me.id).length,
    unclaimed: rows.filter((t) => !t.assignee_staff_id).length,
    all: manage ? rows.length : null,
    overdue: rows.filter((t) => t.status === 'open' && Date.parse(t.due_at) < now).length,
  }
}

export function filterTab(rows: readonly TodoRow[], tab: Exclude<InboxTab, 'done'>, ic: InboxContext): TodoRow[] {
  if (tab === 'mine') return rows.filter((t) => t.assignee_staff_id === ic.me.id)
  if (tab === 'unclaimed') return rows.filter((t) => !t.assignee_staff_id)
  return [...rows]
}

/** Closed to-dos, keyset-paged by (closed_at, id). */
export async function donePage(ctx: AdminContext, ic: InboxContext, cursorRaw: string | null): Promise<{ rows: TodoRow[]; next: string | null }> {
  let q = ctx.service.from('admin_todos').select(TODO_COLUMNS).in('status', ['done', 'auto_closed', 'dismissed']).order('closed_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE)
  const cursor = parseTimeIdCursor(cursorRaw)
  if (cursor) q = q.or(timeIdBefore('closed_at', cursor))
  const { data } = await q
  const page = (data ?? []) as TodoRow[]
  const last = page[page.length - 1]
  return { rows: page.filter((t) => canViewTodo(t, ic.me, ic.routes)), next: page.length === PAGE && last?.closed_at ? formatTimeIdCursor(last.closed_at, last.id) : null }
}

/** Escalated items whose every escalation delivery failed: the Inbox shows a banner on them to everyone (anti-limbo rule 5). */
export async function failedEscalations(ctx: AdminContext, rows: readonly TodoRow[]): Promise<Set<string>> {
  const ids = rows.filter((t) => t.escalated_at).map((t) => t.id)
  if (!ids.length) return new Set()
  const { data } = await ctx.service.from('admin_notification_deliveries').select('todo_id, status').in('todo_id', ids.slice(0, 100)).eq('step', -1).limit(1000)
  const byTodo = new Map<string, string[]>()
  for (const d of data ?? []) byTodo.set(d.todo_id, [...(byTodo.get(d.todo_id) ?? []), d.status])
  return new Set([...byTodo].filter(([, s]) => s.length > 0 && s.every((x) => x === 'failed' || x === 'skipped')).map(([id]) => id))
}
