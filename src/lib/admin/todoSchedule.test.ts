import { describe, expect, it } from 'vitest'
import { cadenceHours, nextReminderAt, planStep, snoozeUntil, SNOOZE_MAX_MS, type ScheduleTodo } from './todoSchedule'

const H = 3_600_000
const NOW = Date.parse('2026-12-10T10:00:00Z')
const todo = (over: Partial<ScheduleTodo> = {}): ScheduleTodo => ({
  severity: 'high', created_at: new Date(NOW - H).toISOString(), due_at: new Date(NOW + 3 * H).toISOString(),
  remind_count: 0, last_notified_at: null, escalated_at: null, escalated_count: null, backup_escalated_at: null, ...over,
})

describe('cadence', () => {
  it.each([['urgent', 1], ['high', 4], ['normal', 24], ['low', 72]] as const)('%s reminds every %ih', (severity, h) => {
    expect(cadenceHours(todo({ severity }), NOW)).toBe(h)
    expect(nextReminderAt(todo({ severity }), NOW).getTime()).toBe(NOW + h * H)
  })
  it.each([['urgent', 1], ['high', 1], ['normal', 4], ['low', 24]] as const)('overdue %s moves one severity up (%ih)', (severity, h) => {
    expect(cadenceHours(todo({ severity, due_at: new Date(NOW - 1).toISOString() }), NOW)).toBe(h)
  })
  it.each([['urgent', 1], ['high', 24], ['normal', 24], ['low', 24]] as const)('after escalation %s reminds every %ih', (severity, h) => {
    expect(cadenceHours(todo({ severity, escalated_at: new Date(NOW).toISOString(), due_at: new Date(NOW - H).toISOString() }), NOW)).toBe(h)
  })
})

describe('planStep', () => {
  const sent = new Date(NOW - H).toISOString()
  it('raises first, then counts reminders', () => {
    expect(planStep(todo(), NOW, { hasBackup: true })).toEqual({ step: 0, phase: 'raise', remindCount: 0 })
    expect(planStep(todo({ last_notified_at: sent, remind_count: 0 }), NOW, { hasBackup: true })).toEqual({ step: 1, phase: 'remind', remindCount: 1 })
    expect(planStep(todo({ last_notified_at: sent, remind_count: 2 }), NOW, { hasBackup: true })).toEqual({ step: 3, phase: 'remind', remindCount: 3 })
  })
  it('escalates once after three reminders', () => {
    expect(planStep(todo({ last_notified_at: sent, remind_count: 3 }), NOW, { hasBackup: true })).toMatchObject({ step: -1, phase: 'escalate', remindCount: 4 })
    expect(planStep(todo({ last_notified_at: sent, remind_count: 4, escalated_at: sent, escalated_count: 4 }), NOW, { hasBackup: true })).toMatchObject({ phase: 'remind', step: 5 })
  })
  it('escalates when past twice the SLA, even with few reminders', () => {
    const t = todo({ last_notified_at: sent, remind_count: 1, created_at: new Date(NOW - 5 * H).toISOString(), due_at: new Date(NOW - 3 * H).toISOString() })
    expect(planStep(t, NOW, { hasBackup: true }).phase).toBe('escalate')
  })
  it('tells the backup role two reminders after the escalation, once', () => {
    const esc = { last_notified_at: sent, escalated_at: sent, escalated_count: 4 }
    expect(planStep(todo({ ...esc, remind_count: 5 }), NOW, { hasBackup: true }).phase).toBe('remind')
    expect(planStep(todo({ ...esc, remind_count: 6 }), NOW, { hasBackup: true })).toMatchObject({ phase: 'backup', step: -2 })
    expect(planStep(todo({ ...esc, remind_count: 7, backup_escalated_at: sent }), NOW, { hasBackup: true }).phase).toBe('remind')
    expect(planStep(todo({ ...esc, remind_count: 6 }), NOW, { hasBackup: false }).phase).toBe('remind')
  })
})

describe('snoozeUntil', () => {
  it('1h and 4h', () => {
    expect(snoozeUntil('1h', NOW)!.getTime()).toBe(NOW + H)
    expect(snoozeUntil('4h', NOW)!.getTime()).toBe(NOW + 4 * H)
  })
  it('tomorrow is 09:00 Cairo', () => {
    const at = snoozeUntil('tomorrow', NOW)!
    expect(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', day: '2-digit' }).format(at)).toBe('11, 09:00')
  })
  it('caps at 7 days and refuses a past or invalid custom time', () => {
    expect(snoozeUntil('custom', NOW, new Date(NOW + 30 * 24 * H).toISOString())!.getTime()).toBe(NOW + SNOOZE_MAX_MS)
    expect(snoozeUntil('next_week', NOW)!.getTime()).toBeLessThanOrEqual(NOW + SNOOZE_MAX_MS)
    expect(snoozeUntil('custom', NOW, new Date(NOW - 1).toISOString())).toBeNull()
    expect(snoozeUntil('custom', NOW, 'nope')).toBeNull()
  })
})
