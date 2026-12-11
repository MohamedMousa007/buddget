/**
 * Staff-facing watch over the on-device SMS queues. A queue that sits for a day, a phone that evicted messages, or a
 * phone that has gone quiet after receiving SMS is a user losing transactions without any error anywhere, so each one
 * is a finding. Pure: the route feeds it rows, the admin panel renders what it returns.
 */
export const STUCK_AFTER_MS = 24 * 3600_000
export const SILENT_AFTER_MS = 7 * 24 * 3600_000
/** A phone drains its queue only when the app opens: not opened for this long, waiting messages simply have not had a chance. */
export const INACTIVE_AFTER_MS = 3 * 24 * 3600_000
/** The canary runs daily: no result for this long means the canary itself is down. */
export const CANARY_STALE_AFTER_MS = 36 * 3600_000

export interface WatchDevice {
  user_id: string
  device_id: string
  platform: string
  name: string | null
  collects_sms: boolean
  last_seen_at: string
  last_sms_at: string | null
  sms_queue_pending: number
  sms_queue_oldest_at: string | null
  sms_last_result: string | null
  sms_evicted_count: number
  sms_queue_reported_at: string | null
  /** Migration 0409: queued SMS by owner, and the iPhone background run. Null until the phone sends them. */
  sms_queue_own_count?: number | null
  sms_queue_other_count?: number | null
  sms_queue_unowned_count?: number | null
  sms_bg_result?: string | null
  sms_bg_at?: string | null
}

export type FindingKind = 'evicted' | 'stuck' | 'silent'

/**
 * Why a queue is waiting, so staff can tell a real in-app error from a phone that is simply not being used.
 * stale_report: the phone has delivered SMS since its last queue report, so the numbers are out of date.
 * inactive: the app has not been opened for days (the queue only drains on open).
 * sign_in: the server refused the phone's session or token. network: the phone could not reach the server.
 * refused: the server rejected that message (a parse or validation error). in_progress: the server was still working on it.
 * other_account: none of the waiting SMS belong to the account signed in on the phone (another account's, or caught with
 * no account signed in), so no drain here sends them until that account signs in again.
 */
export type StuckReason = 'stale_report' | 'other_account' | 'inactive' | 'sign_in' | 'network' | 'refused' | 'in_progress' | 'unknown'

/** Queued SMS by owner, when the phone reported it (app builds from Dec 11 on). */
export type QueueSplit = { own: number; other: number; unowned: number }

export function queueSplit(d: Pick<WatchDevice, 'sms_queue_own_count' | 'sms_queue_other_count' | 'sms_queue_unowned_count'>): QueueSplit | null {
  const { sms_queue_own_count: own, sms_queue_other_count: other, sms_queue_unowned_count: unowned } = d
  return own == null || other == null || unowned == null ? null : { own, other, unowned }
}

export interface WatchFinding {
  kind: FindingKind
  userId: string
  deviceId: string
  platform: string
  name: string | null
  pending: number
  evicted: number
  lastResult: string | null
  /** The timestamp the finding is measured from: oldest queued SMS, or the phone's last sign of life. */
  since: string | null
  /** When the phone last reported its queue; the numbers above are as of then. */
  reportedAt: string | null
  /** The phone delivered SMS after this report, so the queue numbers are out of date. */
  reportStale: boolean
  /** Only for a stuck queue. */
  reason: StuckReason | null
  /** Who the waiting SMS belong to, as of reportedAt; null from builds that do not send it. */
  split: QueueSplit | null
  /** iPhone background run's own result and time; null on Android and older builds. */
  bgResult: string | null
  bgAt: string | null
}

const RANK: Record<FindingKind, number> = { evicted: 0, stuck: 1, silent: 2 }
const ms = (iso: string | null) => (iso ? Date.parse(iso) : NaN)
const latest = (a: string | null, b: string | null) => (ms(b) > ms(a) || Number.isNaN(ms(a)) ? b : a)

/** True when the phone has delivered an SMS after its last queue report: what it reported has been overtaken. */
export function isReportStale(d: Pick<WatchDevice, 'last_sms_at' | 'sms_queue_reported_at'>): boolean {
  return ms(d.last_sms_at) > ms(d.sms_queue_reported_at)
}

export function stuckReason(d: WatchDevice, now = Date.now()): StuckReason {
  if (isReportStale(d)) return 'stale_report'
  const split = queueSplit(d)
  if (split && split.own === 0 && split.other + split.unowned > 0) return 'other_account'
  if (now - ms(d.last_seen_at) > INACTIVE_AFTER_MS) return 'inactive'
  const r = d.sms_last_result ?? ''
  if (/http_40[13]|no_token/.test(r)) return 'sign_in'
  if (/claim_in_progress/.test(r)) return 'in_progress'
  // A refusal is recorded as queued_http_4xx too, so test it before the generic queued/network match.
  if (/http_4\d\d/.test(r)) return 'refused'
  if (/network|queued/.test(r)) return 'network'
  return 'unknown'
}

export function watchFindings(devices: WatchDevice[], now = Date.now()): WatchFinding[] {
  const out: WatchFinding[] = []
  for (const d of devices) {
    const reportStale = d.sms_queue_reported_at !== null && isReportStale(d)
    const base = { userId: d.user_id, deviceId: d.device_id, platform: d.platform, name: d.name, pending: d.sms_queue_pending, evicted: d.sms_evicted_count, lastResult: d.sms_last_result, reportedAt: d.sms_queue_reported_at, reportStale, reason: null, split: queueSplit(d), bgResult: d.sms_bg_result ?? null, bgAt: d.sms_bg_at ?? null }
    if (d.sms_evicted_count > 0) out.push({ ...base, kind: 'evicted', since: d.sms_queue_oldest_at })
    if (d.sms_queue_pending > 0 && now - ms(d.sms_queue_oldest_at) > STUCK_AFTER_MS) out.push({ ...base, kind: 'stuck', since: d.sms_queue_oldest_at, reason: stuckReason(d, now) })
    // Silent = no sign of life at all: neither an app open nor a delivered SMS. A phone that keeps delivering SMS is not quiet.
    const lastSign = latest(d.last_seen_at, d.last_sms_at)
    if (d.collects_sms && d.last_sms_at && now - ms(lastSign) > SILENT_AFTER_MS) out.push({ ...base, kind: 'silent', since: lastSign })
  }
  // An out-of-date report sorts after real findings of the same kind: its numbers may already be gone.
  const age = (f: WatchFinding) => ms(f.since) || now
  return out.sort((a, b) => RANK[a.kind] - RANK[b.kind] || Number(a.reason === 'stale_report') - Number(b.reason === 'stale_report') || age(a) - age(b))
}

export interface CanaryResult {
  at: string
  ok: boolean
  checks: Array<{ name: string; ok: boolean; detail: string }>
}

export type CanaryState = 'ok' | 'failing' | 'stale' | 'unknown'

export function canaryState(result: CanaryResult | null, now = Date.now()): CanaryState {
  if (!result || Number.isNaN(ms(result.at))) return 'unknown'
  if (now - ms(result.at) > CANARY_STALE_AFTER_MS) return 'stale'
  return result.ok ? 'ok' : 'failing'
}
