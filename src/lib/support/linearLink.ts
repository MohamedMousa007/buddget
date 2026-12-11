/**
 * Linking tickets to Linear without storing a Linear token (DECISIONS.md item 11). Staff create the issue as themselves
 * on linear.new; the webhook links it back by the marker, or staff paste the issue id.
 * No user text goes into a URL: only facts and the marker. The summary is copied after PII scrubbing.
 */

const ID_RE = /^([A-Z][A-Z0-9]{1,6})-(\d{1,7})$/
const URL_RE = /^https:\/\/linear\.app\/([a-z0-9-]{1,40})\/issue\/([A-Za-z][A-Za-z0-9]{1,6}-\d{1,7})(?:\/[a-z0-9-]*)?\/?$/

export const DEFAULT_LINEAR_WORKSPACE = 'buddget'
export const TICKET_MARKER = 'buddget-ticket:'

/** `BUD-123` or a linear.app issue URL, to a validated identifier (and the workspace when the URL names one). */
export function parseLinearRef(input: string): { identifier: string; workspace: string | null } | null {
  const s = input.trim()
  const id = s.toUpperCase()
  if (ID_RE.test(id)) return { identifier: id, workspace: null }
  const m = URL_RE.exec(s)
  return m ? { identifier: m[2]!.toUpperCase(), workspace: m[1]! } : null
}

/** The link we show, built from validated parts only (never a stored raw URL). */
export function linearIssueUrl(identifier: string, workspace = DEFAULT_LINEAR_WORKSPACE): string | null {
  if (!ID_RE.test(identifier) || !/^[a-z0-9-]{1,40}$/.test(workspace)) return null
  return `https://linear.app/${workspace}/issue/${identifier}`
}

export interface DraftFacts {
  number: number
  category: string
  priority: string
  area: string | null
  platform: string | null
  version: string | null
  reopenCount: number
}

const LINEAR_PRIORITY: Readonly<Record<string, string>> = { urgent: 'urgent', high: 'high', normal: 'medium', low: 'low' }

export function draftTitle(f: Pick<DraftFacts, 'number' | 'category'>): string {
  return `Ticket #${f.number}: ${f.category}`
}

/** `marker` is the server-signed `buddget-ticket: N.<tag>` (lib/integrations/linearMarker.ts); only it links back. */
export function draftDescription(f: DraftFacts, marker: string, portalUrl = 'https://admin.buddget.app'): string {
  const facts = [
    `- Ticket: #${f.number}`,
    `- Priority: ${f.priority}`,
    f.area ? `- Area: ${f.area}` : null,
    f.platform ? `- Platform: ${f.platform}` : null,
    f.version ? `- App version: ${f.version}` : null,
    f.reopenCount ? `- Reopened: ${f.reopenCount}x` : null,
  ].filter(Boolean)
  return [
    '## Summary',
    '(paste the summary copied from the portal)',
    '',
    '## Facts',
    ...facts,
    '',
    `Full conversation: ${portalUrl}/?section=support (ticket #${f.number})`,
    '',
    marker,
  ].join('\n')
}

/**
 * linear.new prefilled with title, facts and the signed marker. Parameter names and priority values follow Linear's
 * "Create issues using linear.new" (title, description, priority = urgent|high|medium|low; the team is only settable in
 * the path, so the issue lands in the staff member's default team). Checked 2026-12-10.
 */
export function linearNewUrl(f: DraftFacts, marker: string, portalUrl?: string): string {
  const q = new URLSearchParams({ title: draftTitle(f), description: draftDescription(f, marker, portalUrl), priority: LINEAR_PRIORITY[f.priority] ?? 'medium' })
  return `https://linear.new?${q.toString()}`
}

/** Removes what could identify a person: emails, phone numbers, long digit runs (cards, accounts, ids). EN and AR digits. */
export function scrubPii(text: string, names: readonly string[] = []): string {
  let s = text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, (m) => (m.replace(/\D/g, '').length >= 6 ? '[redacted]' : m))
    .replace(/\d{6,}/g, '[redacted]')
  for (const n of names) {
    const name = n.trim()
    if (name.length >= 2) s = s.split(name).join('[redacted]')
  }
  return s.slice(0, 2000)
}

/** Webhook: an issue was created carrying a marker. The route checks the marker's signature before linking. */
export function parseIssueCreate(body: unknown): { identifier: string; description: string } | null {
  const b = body as { type?: string; action?: string; data?: { identifier?: string; description?: string } } | null
  if (b?.type !== 'Issue' || b.action !== 'create') return null
  const identifier = b.data?.identifier?.toUpperCase()
  const description = b.data?.description ?? ''
  if (!identifier || !ID_RE.test(identifier) || !description.toLowerCase().includes(TICKET_MARKER)) return null
  return { identifier, description }
}
