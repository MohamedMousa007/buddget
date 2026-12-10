import type { Severity } from './notifyEvents'

/**
 * Reminder cadence, escalation and snooze for admin to-dos (DECISIONS Q4, Q6). Pure, so every rule is table-tested.
 * Reminders never stop until the item is done, auto-closed or dismissed.
 */

const HOUR = 3_600_000
export const DAY = 24 * HOUR
const CADENCE_HOURS: Record<Severity, number> = { urgent: 1, high: 4, normal: 24, low: 72 }
const ONE_UP: Record<Severity, Severity> = { urgent: 'urgent', high: 'urgent', normal: 'high', low: 'normal' }

/** Reminders sent without a resolution before the owner is told. */
export const ESCALATE_AFTER_REMINDERS = 3
/** Further reminders after the escalation before the backup role is told as well. */
export const BACKUP_AFTER_REMINDERS = 2
export const SNOOZE_MAX_MS = 7 * DAY

export interface ScheduleTodo {
  severity: Severity
  created_at: string
  due_at: string
  remind_count: number
  last_notified_at: string | null
  escalated_at: string | null
  escalated_count: number | null
  backup_escalated_at: string | null
}

const t = (iso: string) => Date.parse(iso)

export function isOverdue(todo: Pick<ScheduleTodo, 'due_at'>, now: number): boolean {
  return now > t(todo.due_at)
}

/** Hours until the next reminder. Overdue moves one severity up; after escalation urgent stays hourly, the rest go daily. */
export function cadenceHours(todo: ScheduleTodo, now: number): number {
  if (todo.escalated_at) return todo.severity === 'urgent' ? 1 : 24
  return CADENCE_HOURS[isOverdue(todo, now) ? ONE_UP[todo.severity] : todo.severity]
}

export function nextReminderAt(todo: ScheduleTodo, now: number): Date {
  return new Date(now + cadenceHours(todo, now) * HOUR)
}

export type Phase = 'raise' | 'remind' | 'escalate' | 'backup'

export interface StepPlan {
  /** 0 raised, n reminder n, -1 escalation to the owner, -2 escalation to the backup role. */
  step: number
  phase: Phase
  /** The value remind_count takes once this step is sent. */
  remindCount: number
}

/**
 * What a due to-do sends now. Escalation happens once, after ESCALATE_AFTER_REMINDERS reminders or once the item is
 * past twice its SLA; the backup role hears once, BACKUP_AFTER_REMINDERS reminders after that (never for an event with
 * no backup, such as a financial request only the owner can approve).
 */
export function planStep(todo: ScheduleTodo, now: number, opts: { hasBackup: boolean }): StepPlan {
  if (!todo.last_notified_at) return { step: 0, phase: 'raise', remindCount: 0 }
  const remindCount = todo.remind_count + 1
  if (!todo.escalated_at) {
    const sla = t(todo.due_at) - t(todo.created_at)
    const twicePast = sla > 0 && now - t(todo.created_at) >= 2 * sla
    if (todo.remind_count >= ESCALATE_AFTER_REMINDERS || twicePast) return { step: -1, phase: 'escalate', remindCount }
  } else if (opts.hasBackup && !todo.backup_escalated_at && todo.remind_count >= (todo.escalated_count ?? todo.remind_count) + BACKUP_AFTER_REMINDERS) {
    return { step: -2, phase: 'backup', remindCount }
  }
  return { step: remindCount, phase: 'remind', remindCount }
}

export const SNOOZE_OPTIONS = ['1h', '4h', 'tomorrow', 'next_week', 'custom'] as const
export type SnoozeOption = (typeof SNOOZE_OPTIONS)[number]

/** Minutes Cairo is ahead of UTC at `now` (handles DST through Intl). */
function cairoOffsetMs(now: number): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(now))
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))
  return Math.round((wall - Math.floor(now / 60_000) * 60_000) / 60_000) * 60_000
}

/** 09:00 Cairo, `days` days after today in Cairo. */
function cairoNine(now: number, days: number): number {
  const off = cairoOffsetMs(now)
  const wall = new Date(now + off)
  const nine = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + days, 9, 0)
  return nine - cairoOffsetMs(nine - off)
}

/** When a snooze ends, capped at 7 days. Null for a custom time that is missing, invalid or not in the future. */
export function snoozeUntil(option: SnoozeOption, now: number, custom?: string | null): Date | null {
  let at: number
  if (option === '1h') at = now + HOUR
  else if (option === '4h') at = now + 4 * HOUR
  else if (option === 'tomorrow') at = cairoNine(now, 1)
  else if (option === 'next_week') at = cairoNine(now, 7)
  else {
    at = custom ? Date.parse(custom) : NaN
    if (!Number.isFinite(at) || at <= now) return null
  }
  return new Date(Math.min(at, now + SNOOZE_MAX_MS))
}
