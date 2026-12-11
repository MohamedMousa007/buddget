import type { Permission } from './permissions'

/**
 * The admin event catalogue. Each to-do has an `event_key` from here. Titles are fixed text plus a ticket or to-do
 * number: no name, email, subject, amount or message text ever goes into a push or an email (the lint test enforces it).
 * Severities and due times are mirrored by the raise scans in migration 0390 (`admin_notify_tick`).
 */

export const SEVERITIES = ['urgent', 'high', 'normal', 'low'] as const
export type Severity = (typeof SEVERITIES)[number]

export const SEVERITY_LABEL: Record<Severity, string> = { urgent: 'Urgent', high: 'High', normal: 'Normal', low: 'Low' }

export interface NotifyArea { key: string; label: string }

export const NOTIFY_AREAS: readonly NotifyArea[] = [
  { key: 'support', label: 'Support' },
  { key: 'crashes', label: 'Crashes' },
  { key: 'ops', label: 'Platform & AI' },
  { key: 'billing', label: 'Billing' },
  { key: 'sms', label: 'SMS' },
  { key: 'access', label: 'Access' },
  { key: 'leads', label: 'Leads' },
  { key: 'staff', label: 'Team' },
  { key: 'manual', label: 'Manual' },
]

export interface NotifyEvent {
  key: string
  area: string
  /** What the routing matrix calls it. */
  label: string
  /** The push/email title. `ref` is a ticket number when the event has one. */
  title: (ref: number | null) => string
  severity: Severity
  dueHours: number
  /** Needed to open the details. Null = any staff member. */
  viewPermission: Permission | null
  /** Closed by the tick when the source resolves; Done is refused while it is still open. */
  autoClose: boolean
  /** Routed only to holders of this permission, whatever the role routes say. */
  forcedPermission?: Permission
  /** Where the details live in the portal. */
  section?: string
  /** Shown in the to-do sheet while the source is still open. */
  openHint?: (ref: number | null) => string
}

const ticket = (ref: number | null) => (ref ? `ticket #${ref}` : 'the ticket')
const Ticket = (ref: number | null) => (ref ? `Ticket #${ref}` : 'A ticket')

export const NOTIFY_EVENTS: readonly NotifyEvent[] = [
  { key: 'support.ticket_new', area: 'support', label: 'New ticket', title: (r) => (r ? `New support ticket #${r}` : 'New support ticket'), severity: 'normal', dueHours: 4, viewPermission: 'support.view', autoClose: true, section: 'support', openHint: (r) => `Reply to ${ticket(r)} to close this` },
  { key: 'support.unassigned', area: 'support', label: 'Ticket unassigned for 4h', title: (r) => `${Ticket(r)} has no owner`, severity: 'high', dueHours: 2, viewPermission: 'support.view', autoClose: true, section: 'support', openHint: (r) => `Assign ${ticket(r)} to close this` },
  { key: 'support.awaiting_reply', area: 'support', label: 'User waiting 8h for a reply', title: (r) => `${Ticket(r)} waiting for a reply`, severity: 'high', dueHours: 4, viewPermission: 'support.view', autoClose: true, section: 'support', openHint: (r) => `Reply to ${ticket(r)} to close this` },
  { key: 'feedback.new', area: 'support', label: 'New feature request', title: (r) => (r ? `New feature request #${r}` : 'New feature request'), severity: 'low', dueHours: 72, viewPermission: 'support.view', autoClose: true, section: 'support', openHint: () => 'Publish or close the request to close this' },
  { key: 'crash.new', area: 'crashes', label: 'New or reopened crash', title: () => 'New app crash', severity: 'high', dueHours: 24, viewPermission: 'crashes.view', autoClose: true, section: 'crashes', openHint: () => 'Acknowledge or resolve the crash to close this' },
  { key: 'ai.model_alert', area: 'ops', label: 'AI model alert', title: () => 'AI model alert', severity: 'urgent', dueHours: 4, viewPermission: 'platform.view', autoClose: false, section: 'platform' },
  { key: 'ops.cron_stale', area: 'ops', label: 'Notification cron stale', title: () => 'Notification cron is stale', severity: 'urgent', dueHours: 2, viewPermission: 'platform.view', autoClose: true, section: 'platform', openHint: () => 'This closes when the cron runs again' },
  { key: 'ops.pg_cron_failed', area: 'ops', label: 'Scheduled job failed', title: () => 'A scheduled job failed', severity: 'high', dueHours: 4, viewPermission: 'platform.view', autoClose: false, section: 'platform' },
  { key: 'billing.webhook_stuck', area: 'billing', label: 'Payment webhook stuck', title: () => 'Payment webhook stuck', severity: 'urgent', dueHours: 2, viewPermission: 'billing.view', autoClose: true, section: 'plans', openHint: () => 'This closes when the event is applied or ignored' },
  { key: 'sms.template_quarantined', area: 'sms', label: 'SMS template quarantined', title: () => 'SMS template quarantined', severity: 'normal', dueHours: 48, viewPermission: 'sms.view', autoClose: true, section: 'sms', openHint: () => 'Restore or retire the template to close this' },
  { key: 'sms.pattern_review', area: 'sms', label: 'SMS pattern review due', title: () => 'SMS pattern review due', severity: 'normal', dueHours: 72, viewPermission: 'sms.view', autoClose: true, section: 'sms', openHint: () => 'Sign off the review to close this' },
  { key: 'access.financial_request', area: 'access', label: 'Financial access request', title: () => 'Financial access request', severity: 'urgent', dueHours: 1, viewPermission: 'financial.approve', autoClose: true, forcedPermission: 'financial.approve', section: 'staff', openHint: () => 'Approve or deny the request to close this' },
  { key: 'leads.contact', area: 'leads', label: 'Website contact message', title: () => 'New website contact message', severity: 'low', dueHours: 72, viewPermission: 'leads.view', autoClose: false, section: 'leads' },
  { key: 'staff.access_review', area: 'staff', label: 'Quarterly access review', title: () => 'Quarterly access review due', severity: 'normal', dueHours: 168, viewPermission: 'staff.view', autoClose: false, section: 'staff' },
  { key: 'manual', area: 'manual', label: 'Manual to-do', title: () => 'New to-do', severity: 'normal', dueHours: 24, viewPermission: null, autoClose: false },
]

const BY_KEY = new Map(NOTIFY_EVENTS.map((e) => [e.key, e]))

export const NOTIFY_EVENT_KEYS = NOTIFY_EVENTS.map((e) => e.key)

/** Unknown keys fall back to the manual entry, so a stray row never breaks delivery or leaks its stored title. */
export function notifyEvent(key: string): NotifyEvent {
  return BY_KEY.get(key) ?? BY_KEY.get('manual')!
}

export const isNotifyEventKey = (key: string): boolean => BY_KEY.has(key)
