import 'server-only'
import { appOrigin } from '@/lib/apiBase'
import { adminOriginFor } from '@/lib/admin/host'
import { notifyEvent } from '@/lib/admin/notifyEvents'
import { BATCH_PUSH_OVER, alertEmailVars, batchPushContent, digestEmailVars, pushContent, type MessageTodo } from '@/lib/admin/notifyMessages'
import { resolveRecipients, type RoutingStaff } from '@/lib/admin/notifyRouting'
import { nextReminderAt, planStep, type Phase } from '@/lib/admin/todoSchedule'
import { sendTemplatedEmail } from '@/lib/server/email/send'
import { sendNativePush } from '@/lib/server/sendNativePush'
import type { Json } from '@/lib/supabase/database.types'
import type { ServiceClient } from '@/lib/supabase/service'
import { TODO_COLUMNS, loadRoutes, loadRoutingStaff, type TodoRow } from './todos'

/** Most admin emails one person gets in a day; past it, alerts wait in the next day's digest. */
export const DAILY_EMAIL_CAP = 30
const DUE_LIMIT = 200
const CHUNK = 25
const BUDGET_MS = 45_000

interface Delivery { id: number; todo_id: string; staff_id: string; channel: 'push' | 'email'; step: number }
interface Mark { id: number; status: 'sent' | 'failed' | 'skipped' | 'digested'; detail?: string }

export interface DispatchResult { enabled: boolean; todos: number; pushes: number; emails: number; digests: number; partial: boolean }

const toMessage = (t: TodoRow): MessageTodo => ({ id: t.id, number: t.number, eventKey: t.event_key, refNumber: t.ref_number, severity: t.severity, dueAt: t.due_at })

const immediateEmail = (t: TodoRow, phase: Phase) => t.severity === 'urgent' || t.severity === 'high' || phase === 'escalate' || phase === 'backup'

/** Emails already sent to each person today (UTC), a digest counting once. */
async function emailsToday(service: ServiceClient, staffIds: string[], now: number): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  if (!staffIds.length) return out
  const since = new Date(now - (now % 86_400_000)).toISOString()
  const { data } = await service
    .from('admin_notification_deliveries')
    .select('staff_id, status, detail')
    .in('staff_id', staffIds)
    .eq('channel', 'email')
    .in('status', ['sent', 'digested'])
    .gte('created_at', new Date(now - 2 * 86_400_000).toISOString())
    .gte('sent_at', since)
    .limit(5000)
  const digests = new Map<string, Set<string>>()
  for (const r of data ?? []) {
    if (r.status === 'sent') out.set(r.staff_id, (out.get(r.staff_id) ?? 0) + 1)
    else {
      const set = digests.get(r.staff_id) ?? new Set<string>()
      set.add(r.detail ?? '')
      digests.set(r.staff_id, set)
    }
  }
  for (const [id, set] of digests) out.set(id, (out.get(id) ?? 0) + set.size)
  return out
}

async function markDeliveries(service: ServiceClient, marks: Mark[]): Promise<void> {
  for (let i = 0; i < marks.length; i += 500) {
    const { error } = await service.rpc('admin_deliveries_mark', { p: marks.slice(i, i + 500) as unknown as Json })
    if (error) console.error('[admin/notify] mark deliveries failed', error.message)
  }
}

function pushStatus(res: { ok: boolean; sent?: number; error?: string }): Pick<Mark, 'status' | 'detail'> {
  if (!res.ok) return { status: 'failed', detail: (res.error ?? 'push_failed').slice(0, 120) }
  return res.sent ? { status: 'sent' } : { status: 'skipped', detail: 'no_device' }
}

/**
 * Sends what is due: one pass over at most DUE_LIMIT to-dos, in chunks, within a time budget. Delivery rows are
 * inserted with ON CONFLICT DO NOTHING before anything is sent, and only newly inserted rows are sent, so a re-run
 * never sends a step twice. Then the schedule (reminder count, next reminder, escalation) is written in one call.
 */
export async function dispatchAdminNotifications(service: ServiceClient, opts: { now?: number; digest?: boolean } = {}): Promise<DispatchResult> {
  const started = Date.now()
  const now = opts.now ?? started
  const result: DispatchResult = { enabled: false, todos: 0, pushes: 0, emails: 0, digests: 0, partial: false }

  const { data: settings } = await service.from('platform_settings').select('key, value').in('key', ['admin_notify_enabled', 'admin_notify_escalation_backup_role'])
  const setting = (k: string) => settings?.find((s) => s.key === k)?.value
  if (setting('admin_notify_enabled') !== true) return result
  result.enabled = true
  const backupRoleKey = typeof setting('admin_notify_escalation_backup_role') === 'string' ? (setting('admin_notify_escalation_backup_role') as string) || null : null

  const [{ data: dueRows }, { staff, emails }, routes] = await Promise.all([
    service.from('admin_todos').select(TODO_COLUMNS).eq('status', 'open').lte('next_remind_at', new Date(now).toISOString()).order('next_remind_at').limit(DUE_LIMIT),
    loadRoutingStaff(service),
    loadRoutes(service),
  ])
  const due = (dueRows ?? []) as TodoRow[]
  const byId = new Map(staff.map((s) => [s.id, s]))
  const origin = adminOriginFor(appOrigin())
  const sentToday = await emailsToday(service, staff.map((s) => s.id), now)

  for (let i = 0; i < due.length; i += CHUNK) {
    if (Date.now() - started > BUDGET_MS) { result.partial = true; break }
    const chunk = due.slice(i, i + CHUNK)
    const plans = new Map<string, { phase: Phase; step: number; remindCount: number }>()
    const rows: Array<{ todo_id: string; staff_id: string; channel: 'push' | 'email'; step: number }> = []
    for (const t of chunk) {
      const ev = notifyEvent(t.event_key)
      const plan = planStep(t, now, { hasBackup: !!backupRoleKey && !ev.forcedPermission })
      plans.set(t.id, plan)
      const recipients = resolveRecipients({ todo: { eventKey: t.event_key, severity: t.severity, assigneeStaffId: t.assignee_staff_id }, staff, routes, phase: plan.phase, backupRoleKey })
      for (const r of recipients) {
        if (r.push) rows.push({ todo_id: t.id, staff_id: r.staffId, channel: 'push', step: plan.step })
        if (r.email) rows.push({ todo_id: t.id, staff_id: r.staffId, channel: 'email', step: plan.step })
      }
    }
    const { data: inserted, error } = rows.length
      ? await service.from('admin_notification_deliveries').upsert(rows, { onConflict: 'todo_id,staff_id,channel,step', ignoreDuplicates: true }).select('id, todo_id, staff_id, channel, step')
      : { data: [] as Delivery[], error: null }
    if (error) {
      console.error('[admin/notify] delivery insert failed', error.message)
      result.partial = true
      break
    }
    const fresh = (inserted ?? []) as Delivery[]
    const todoById = new Map(chunk.map((t) => [t.id, t]))
    const marks: Mark[] = []

    // Push: one per to-do, or one "N items need you" when more than BATCH_PUSH_OVER are due for one person.
    const pushByStaff = new Map<string, Delivery[]>()
    for (const d of fresh.filter((d) => d.channel === 'push')) pushByStaff.set(d.staff_id, [...(pushByStaff.get(d.staff_id) ?? []), d])
    for (const [staffId, list] of pushByStaff) {
      const s = byId.get(staffId)
      if (!s?.userId) { for (const d of list) marks.push({ id: d.id, status: 'skipped', detail: 'no_phone' }); continue }
      if (list.length > BATCH_PUSH_OVER) {
        const res = await sendNativePush({ userId: s.userId, ...batchPushContent(list.length), data: { kind: 'admin_todo', todoId: '' }, collapseKey: 'admin:batch', audience: 'all_devices', kind: 'admin' })
        for (const d of list) marks.push({ id: d.id, ...pushStatus(res) })
        if (res.ok && res.sent) result.pushes += 1
        continue
      }
      for (const d of list) {
        const t = todoById.get(d.todo_id)!
        const res = await sendNativePush({ userId: s.userId, ...pushContent(toMessage(t), now, plans.get(t.id)!.phase), data: { kind: 'admin_todo', todoId: t.id }, collapseKey: `admin:${t.id}`, audience: 'all_devices', kind: 'admin' })
        marks.push({ id: d.id, ...pushStatus(res) })
        if (res.ok && res.sent) result.pushes += 1
      }
    }

    // Email: urgent, high and escalations go now (within the daily cap); the rest stay queued for the hourly digest.
    for (const d of fresh.filter((d) => d.channel === 'email')) {
      const t = todoById.get(d.todo_id)!
      const phase = plans.get(t.id)!.phase
      const address = emails.get(d.staff_id)
      const s = byId.get(d.staff_id)
      if (!address || !s) { marks.push({ id: d.id, status: 'skipped', detail: 'no_email' }); continue }
      if (!immediateEmail(t, phase) || (sentToday.get(d.staff_id) ?? 0) >= DAILY_EMAIL_CAP) continue
      const res = await sendTemplatedEmail('admin_alert', { email: address, id: s.userId, locale: 'en' }, alertEmailVars(toMessage(t), now, origin, phase), { service, source: 'system', idempotencyKey: `admin-notify-${d.id}` })
      marks.push(res.ok ? { id: d.id, status: 'sent' } : { id: d.id, status: 'failed', detail: res.error.slice(0, 120) })
      if (res.ok) { result.emails += 1; sentToday.set(d.staff_id, (sentToday.get(d.staff_id) ?? 0) + 1) }
    }
    await markDeliveries(service, marks)

    const schedule = chunk.map((t) => {
      const plan = plans.get(t.id)!
      const escalated = plan.phase === 'escalate'
      const next = nextReminderAt({ ...t, escalated_at: t.escalated_at ?? (escalated ? new Date(now).toISOString() : null) }, now)
      return { id: t.id, remind_count: plan.remindCount, next_remind_at: next.toISOString(), escalated, backup: plan.phase === 'backup' }
    })
    const { error: markError } = await service.rpc('admin_todos_mark_notified', { p: schedule as unknown as Json })
    if (markError) console.error('[admin/notify] schedule update failed', markError.message)
    result.todos += chunk.length
  }

  if (opts.digest || new Date(now).getUTCMinutes() < 5) result.digests = await sendDigests(service, { staff: byId, emails, sentToday, origin, started })
  return result
}

/** One email per person for their queued (normal and low) alerts. */
async function sendDigests(
  service: ServiceClient,
  ctx: { staff: Map<string, RoutingStaff>; emails: Map<string, string>; sentToday: Map<string, number>; origin: string; started: number },
): Promise<number> {
  const { data } = await service.from('admin_notification_deliveries').select('id, staff_id').eq('status', 'queued').eq('channel', 'email').order('created_at').limit(2000)
  const byStaff = new Map<string, number[]>()
  for (const r of data ?? []) byStaff.set(r.staff_id, [...(byStaff.get(r.staff_id) ?? []), r.id])
  let sent = 0
  const marks: Mark[] = []
  for (const [staffId, ids] of byStaff) {
    if (Date.now() - ctx.started > BUDGET_MS) break
    const s = ctx.staff.get(staffId)
    const address = ctx.emails.get(staffId)
    if (!s || s.status !== 'active' || !address || !s.notifyEmail) { for (const id of ids) marks.push({ id, status: 'skipped', detail: 'not_deliverable' }); continue }
    if ((ctx.sentToday.get(staffId) ?? 0) >= DAILY_EMAIL_CAP) continue
    const batch = `digest-${staffId.slice(0, 8)}-${ids[0]}`
    const res = await sendTemplatedEmail('admin_alert', { email: address, id: s.userId, locale: 'en' }, digestEmailVars(ids.length, ctx.origin), { service, source: 'system', idempotencyKey: `admin-${batch}` })
    for (const id of ids) marks.push(res.ok ? { id, status: 'digested', detail: batch } : { id, status: 'failed', detail: res.error.slice(0, 120) })
    if (res.ok) { sent += 1; ctx.sentToday.set(staffId, (ctx.sentToday.get(staffId) ?? 0) + 1) }
  }
  await markDeliveries(service, marks)
  return sent
}
