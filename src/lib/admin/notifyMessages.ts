import { SEVERITY_LABEL, notifyEvent, type Severity } from './notifyEvents'
import type { Phase } from './todoSchedule'

/**
 * The text of every admin push and email, built only from the catalogue, the severity, the due time and numbers.
 * A to-do's stored title and body are never read here: manual titles are free text and may name a person.
 */

export interface MessageTodo {
  id: string
  number: number
  eventKey: string
  refNumber: number | null
  severity: Severity
  dueAt: string
}

export function dueLabel(dueAt: string, now: number): string {
  const ms = Date.parse(dueAt) - now
  const abs = Math.abs(ms)
  const span = abs < 3_600_000 ? `${Math.max(1, Math.round(abs / 60_000))}m` : abs < 86_400_000 ? `${Math.round(abs / 3_600_000)}h` : `${Math.round(abs / 86_400_000)}d`
  return ms >= 0 ? `due in ${span}` : `overdue by ${span}`
}

export function todoTitle(t: Pick<MessageTodo, 'eventKey' | 'refNumber'>): string {
  return notifyEvent(t.eventKey).title(t.refNumber)
}

export function pushContent(t: MessageTodo, now: number, phase: Phase): { title: string; body: string } {
  const lead = phase === 'escalate' || phase === 'backup' ? 'Escalated · ' : ''
  return { title: todoTitle(t), body: `${lead}${SEVERITY_LABEL[t.severity]} · ${dueLabel(t.dueAt, now)} · to-do #${t.number}` }
}

/** One push in place of several when more than BATCH_PUSH_OVER items are due for one person in the same run. */
export const BATCH_PUSH_OVER = 3

export function batchPushContent(count: number): { title: string; body: string } {
  return { title: `${count} items need you`, body: 'Open the admin Inbox to see them' }
}

export function inboxLink(origin: string, todoId?: string): string {
  return todoId ? `${origin}/admin?s=inbox&todo=${encodeURIComponent(todoId)}` : `${origin}/admin?s=inbox`
}

export function alertEmailVars(t: MessageTodo, now: number, origin: string, phase: Phase): Record<'alert_title' | 'alert_severity' | 'alert_due' | 'alert_count' | 'link', string> {
  return {
    alert_title: (phase === 'escalate' || phase === 'backup' ? 'Escalated: ' : '') + todoTitle(t),
    alert_severity: SEVERITY_LABEL[t.severity],
    alert_due: `${dueLabel(t.dueAt, now)} · to-do #${t.number}`,
    alert_count: '1',
    link: inboxLink(origin, t.id),
  }
}

export function digestEmailVars(count: number, origin: string): Record<'alert_title' | 'alert_severity' | 'alert_due' | 'alert_count' | 'link', string> {
  return {
    alert_title: `${count} item${count === 1 ? '' : 's'} in your admin Inbox`,
    alert_severity: 'Digest',
    alert_due: 'Normal and low priority items from the last hour',
    alert_count: String(count),
    link: inboxLink(origin),
  }
}
