import { resolvePermissions } from '@/lib/admin/permissions'
import { notifyEvent, type Severity } from '@/lib/admin/notifyEvents'
import { isRoutedTo, type RouteRow, type RoutingStaff } from '@/lib/admin/notifyRouting'
import type { ServiceClient } from '@/lib/supabase/service'

/**
 * Server helpers for admin to-dos. The tick (migration 0390) does the bulk raising and closing in SQL; these are for
 * in-request producers (manual create, a ticket answered, closed or assigned from the support desk).
 */

export const TODO_COLUMNS =
  'id, number, event_key, source_type, source_id, ref_number, title, body, severity, status, assignee_staff_id, created_by, due_at, next_remind_at, last_notified_at, remind_count, escalated_at, escalated_count, backup_escalated_at, snoozed_until, snooze_reason, closed_at, closed_by, close_reason, created_at, updated_at'

export interface TodoRow {
  id: string
  number: number
  event_key: string
  source_type: string | null
  source_id: string | null
  ref_number: number | null
  title: string
  body: string | null
  severity: Severity
  status: 'open' | 'snoozed' | 'done' | 'auto_closed' | 'dismissed'
  assignee_staff_id: string | null
  created_by: string | null
  due_at: string
  next_remind_at: string | null
  last_notified_at: string | null
  remind_count: number
  escalated_at: string | null
  escalated_count: number | null
  backup_escalated_at: string | null
  snoozed_until: string | null
  snooze_reason: string | null
  closed_at: string | null
  closed_by: string | null
  close_reason: string | null
  created_at: string
  updated_at: string
}

export const OPEN_STATUSES = ['open', 'snoozed'] as const

/** Active and suspended staff with effective permissions, for routing and visibility. Two small reads. */
export async function loadRoutingStaff(service: ServiceClient): Promise<{ staff: RoutingStaff[]; roles: Array<{ key: string; name: string; rank: number; permissions: string[] }>; emails: Map<string, string> }> {
  const [staffRes, rolesRes] = await Promise.all([
    service.from('admin_staff').select('id, email, user_id, role_key, status, notify_email, extra_permissions, denied_permissions').limit(500),
    service.from('admin_roles').select('key, name, rank, permissions').limit(200),
  ])
  const roles = rolesRes.data ?? []
  const byKey = new Map(roles.map((r) => [r.key, r]))
  const staff = (staffRes.data ?? []).map((s) => ({
    id: s.id,
    userId: s.user_id,
    roleKey: s.role_key,
    status: s.status,
    notifyEmail: s.notify_email,
    permissions: resolvePermissions(s.role_key, byKey.get(s.role_key)?.permissions ?? [], s.extra_permissions, s.denied_permissions),
  }))
  return { staff, roles, emails: new Map((staffRes.data ?? []).map((s) => [s.id, s.email])) }
}

export async function loadRoutes(service: ServiceClient): Promise<RouteRow[]> {
  const { data } = await service.from('admin_notify_routes').select('event_key, role_key, push, email').limit(5000)
  return data ?? []
}

/** May this staff member open the to-do? Routed to them, assigned to them, created by them, or they can see the source. */
export function canViewTodo(todo: Pick<TodoRow, 'event_key' | 'severity' | 'assignee_staff_id' | 'created_by'>, me: RoutingStaff, routes: readonly RouteRow[]): boolean {
  if (me.status !== 'active') return false
  const perms = me.permissions
  const ev = notifyEvent(todo.event_key)
  if (ev.forcedPermission) return perms.has('*') || perms.has(ev.forcedPermission)
  if (perms.has('*') || perms.has('todos.manage')) return true
  if (todo.assignee_staff_id === me.id || todo.created_by === me.id) return true
  if (ev.viewPermission && perms.has(ev.viewPermission)) return true
  return isRoutedTo({ eventKey: todo.event_key, severity: todo.severity, assigneeStaffId: todo.assignee_staff_id }, me, routes)
}

/** Is the record behind a to-do still unresolved? Mirrors the tick's auto-close rules (migration 0390). */
export function isSourceOpen(eventKey: string, row: Record<string, unknown> | null): boolean {
  if (!row) return false
  switch (eventKey) {
    case 'support.ticket_new': return !['resolved', 'closed'].includes(String(row.status)) && row.first_response_at == null
    case 'support.unassigned': return !['resolved', 'closed'].includes(String(row.status)) && row.assignee_id == null
    case 'support.awaiting_reply': return !['resolved', 'closed'].includes(String(row.status)) && row.last_message_from === 'user'
    case 'feedback.new': return !['resolved', 'closed'].includes(String(row.status)) && row.board_state === 'hidden'
    case 'crash.new': return row.status === 'new'
    case 'billing.webhook_stuck': return row.outcome === 'received'
    case 'sms.template_quarantined': return row.status === 'quarantined'
    case 'sms.pattern_review': return row.status === 'pending'
    case 'access.financial_request': return row.approved_at == null && row.denied_at == null && row.revoked_at == null
    case 'ops.cron_stale': return row.stale === true
    default: return false
  }
}

async function loadSource(service: ServiceClient, todo: Pick<TodoRow, 'event_key' | 'source_type' | 'source_id'>): Promise<Record<string, unknown> | null> {
  const id = todo.source_id
  if (!id) return null
  switch (todo.source_type) {
    case 'support_ticket': return (await service.from('support_tickets').select('status, first_response_at, assignee_id, last_message_from, board_state').eq('id', id).maybeSingle()).data
    case 'client_crash': return (await service.from('client_crashes').select('status').eq('id', id).maybeSingle()).data
    case 'billing_event': return /^\d+$/.test(id) ? (await service.from('billing_events').select('outcome').eq('id', Number(id)).maybeSingle()).data : null
    case 'sms_template': return (await service.from('sms_tracking_templates_ai').select('status').eq('id', id).maybeSingle()).data
    case 'sms_pattern_review': return (await service.from('sms_pattern_reviews').select('status').eq('id', id).maybeSingle()).data
    case 'access_grant': return (await service.from('admin_access_grants').select('approved_at, denied_at, revoked_at').eq('id', id).maybeSingle()).data
    case 'cron': {
      const { data } = await service.from('platform_settings').select('value').eq('key', 'notification_cron_last_run').maybeSingle()
      const at = Date.parse(String((data?.value as { at?: string } | null)?.at ?? ''))
      return { stale: !Number.isFinite(at) || Date.now() - at > 36 * 3_600_000 }
    }
    default: return null
  }
}

/** For Done: true while the source still needs work, so the to-do cannot be closed by hand. */
export async function sourceStillOpen(service: ServiceClient, todo: Pick<TodoRow, 'event_key' | 'source_type' | 'source_id'>): Promise<boolean> {
  if (!notifyEvent(todo.event_key).autoClose) return false
  return isSourceOpen(todo.event_key, await loadSource(service, todo))
}

export interface RaiseArgs {
  eventKey: string
  sourceType?: string | null
  sourceId?: string | null
  refNumber?: number | null
  assigneeStaffId?: string | null
  createdBy?: string | null
  /** Manual to-dos only: shown in the portal, never sent in a push or email. */
  title?: string
  body?: string | null
  severity?: Severity
  dueAt?: Date
}

/** Raises a to-do, or returns the open one for the same source (one open to-do per source). */
export async function raiseAdminTodo(service: ServiceClient, a: RaiseArgs): Promise<{ id: string; created: boolean } | null> {
  const ev = notifyEvent(a.eventKey)
  const dedupe = a.sourceId ? `${ev.key}:${a.sourceId}` : `${ev.key}:${crypto.randomUUID()}`
  const now = Date.now()
  const { data, error } = await service
    .from('admin_todos')
    .insert({
      event_key: ev.key,
      dedupe_key: dedupe,
      source_type: a.sourceType ?? null,
      source_id: a.sourceId ?? null,
      ref_number: a.refNumber ?? null,
      title: (ev.key === 'manual' && a.title?.trim() ? a.title.trim() : ev.title(a.refNumber ?? null)).slice(0, 160),
      body: a.body?.slice(0, 500) ?? null,
      severity: a.severity ?? ev.severity,
      assignee_staff_id: a.assigneeStaffId ?? null,
      created_by: a.createdBy ?? null,
      due_at: (a.dueAt ?? new Date(now + ev.dueHours * 3_600_000)).toISOString(),
      next_remind_at: new Date(now).toISOString(),
    })
    .select('id')
    .single()
  if (data) return { id: data.id, created: true }
  if (error?.code === '23505') {
    const { data: open } = await service.from('admin_todos').select('id').eq('dedupe_key', dedupe).in('status', [...OPEN_STATUSES]).maybeSingle()
    return open ? { id: open.id, created: false } : null
  }
  console.error('[admin/todos] raise failed', error?.message)
  return null
}

/** Closes the open to-dos of a source whose rule says it is resolved (ticket answered or closed, crash resolved...). */
export async function resolveAdminTodos(service: ServiceClient, sourceType: string, sourceId: string): Promise<number> {
  const { data: open } = await service.from('admin_todos').select('id, event_key, source_type, source_id').eq('source_type', sourceType).eq('source_id', sourceId).in('status', [...OPEN_STATUSES]).limit(20)
  if (!open?.length) return 0
  const row = await loadSource(service, open[0]!)
  const done = open.filter((t) => notifyEvent(t.event_key).autoClose && !isSourceOpen(t.event_key, row)).map((t) => t.id)
  if (!done.length) return 0
  const now = new Date().toISOString()
  await service.from('admin_todos').update({ status: 'auto_closed', closed_at: now, close_reason: 'auto', next_remind_at: null, updated_at: now }).in('id', done).in('status', [...OPEN_STATUSES])
  return done.length
}

/** A ticket assigned in the support desk: its open to-dos follow the assignee. */
export async function assignAdminTodos(service: ServiceClient, sourceType: string, sourceId: string, staffId: string | null): Promise<void> {
  await service.from('admin_todos').update({ assignee_staff_id: staffId, updated_at: new Date().toISOString() }).eq('source_type', sourceType).eq('source_id', sourceId).in('status', [...OPEN_STATUSES])
}
