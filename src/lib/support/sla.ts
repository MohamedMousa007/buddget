/**
 * Support SLA: due times by priority and the inbox pill. The hours mirror `support_sla_hours` (migration 0395), which
 * writes the due columns; this side only reads them, so there is one clock.
 */

export type Priority = 'low' | 'normal' | 'high' | 'urgent'

export const SLA_HOURS: Readonly<Record<Priority, { first: number; resolution: number }>> = {
  urgent: { first: 4, resolution: 24 },
  high: { first: 8, resolution: 72 },
  normal: { first: 24, resolution: 120 },
  low: { first: 48, resolution: 240 },
}

const H = 3_600_000
const hoursFor = (priority: string) => SLA_HOURS[(priority in SLA_HOURS ? priority : 'normal') as Priority]

/** Due times from the clock start, plus the time spent waiting on the user. Same formula as support_set_priority. */
export function slaDue(startedAt: string, priority: string, pausedSeconds = 0): { first: string; resolution: string } {
  const start = Date.parse(startedAt)
  const h = hoursFor(priority)
  return { first: new Date(start + h.first * H).toISOString(), resolution: new Date(start + h.resolution * H + pausedSeconds * 1000).toISOString() }
}

export interface SlaTicket {
  status: string
  priority: string
  first_response_at: string | null
  sla_first_response_due: string | null
  sla_resolution_due: string | null
  sla_paused_at?: string | null
}

export type SlaPill =
  | { tone: 'none' }
  | { tone: 'paused' }
  | { tone: 'ok' | 'warn' | 'breach'; which: 'first' | 'resolution'; dueAt: string; msLeft: number }

/**
 * The clock that matters now: first response until someone answers, then resolution. Waiting on the user pauses it.
 * Amber under 25% of the window left, red once past due.
 */
export function slaPill(t: SlaTicket, now: number): SlaPill {
  if (t.status === 'resolved' || t.status === 'closed') return { tone: 'none' }
  if (t.status === 'pending') return { tone: 'paused' }
  const which = t.first_response_at ? 'resolution' : 'first'
  const due = which === 'first' ? t.sla_first_response_due : t.sla_resolution_due
  if (!due) return { tone: 'none' }
  const msLeft = Date.parse(due) - now
  const window = hoursFor(t.priority)[which] * H
  const tone = msLeft <= 0 ? 'breach' : msLeft < window * 0.25 ? 'warn' : 'ok'
  return { tone, which, dueAt: due, msLeft }
}

/** "3h 20m" / "2d 4h" for the pill; always positive (the tone says early or late). */
export function formatDuration(ms: number): string {
  const m = Math.max(0, Math.round(Math.abs(ms) / 60_000))
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 48) return `${h}h${m % 60 ? ` ${m % 60}m` : ''}`
  return `${Math.floor(h / 24)}d${h % 24 ? ` ${h % 24}h` : ''}`
}
