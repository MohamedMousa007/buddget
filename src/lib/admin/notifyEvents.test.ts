import { describe, expect, it } from 'vitest'
import { builtinTemplate } from '@/lib/email/defaults'
import { renderBlocks } from '@/lib/email/blocks'
import { renderTemplate, withDefaults } from '@/lib/email/render'
import { NOTIFY_EVENTS, SEVERITIES, notifyEvent } from './notifyEvents'
import { alertEmailVars, batchPushContent, digestEmailVars, pushContent } from './notifyMessages'
import { isPermission } from './permissions'

/** Catalogue lint (DECISIONS Q3): no push or email can carry an email, a phone number, a name variable or an amount. */
const PII = [/[^\s@]+@[^\s@]+\.[^\s@]+/, /\+?\d[\d\s-]{7,}\d/, /\d{7,}/, /\{\{\s*(first_name|full_name|email|new_email|old_email|inviter_name)\s*\}\}/]
const leaks = (text: string) => PII.filter((re) => re.test(text)).map(String)

const NOW = Date.parse('2026-12-10T10:00:00Z')
const ORIGIN = 'https://admin.buddget.app'
const UUID = '7d2f7f0e-1111-4c2b-9a51-0e6f0e9b1c2a'

function renderAlert(vars: Record<string, string>): string {
  const t = builtinTemplate('admin_alert', 'en')!
  const html = renderBlocks(t.blocks, { locale: 'en', subject: t.subject, preheader: t.preheader })
  const out = renderTemplate({ subject: t.subject, preheader: t.preheader, html }, withDefaults(vars, 'en'))
  // The rendered copy without the link and the footer's support address, which are ours.
  return `${out.subject}\n${out.html}`.replaceAll(vars.link!, '').replaceAll(vars.link!.replaceAll('&', '&amp;'), '').replaceAll('support@buddget.app', '')
}

describe('admin event catalogue', () => {
  it('has unique keys and real view permissions', () => {
    expect(new Set(NOTIFY_EVENTS.map((e) => e.key)).size).toBe(NOTIFY_EVENTS.length)
    for (const e of NOTIFY_EVENTS) {
      if (e.viewPermission) expect(isPermission(e.viewPermission)).toBe(true)
      if (e.forcedPermission) expect(isPermission(e.forcedPermission)).toBe(true)
      expect(SEVERITIES).toContain(e.severity)
    }
  })

  it.each(NOTIFY_EVENTS.map((e) => [e.key] as const))('%s: push, email and digest carry no personal data', (key) => {
    // A manual to-do whose stored title names a person: the outgoing text never reads the stored title.
    const t = { id: UUID, number: 214, eventKey: key, refNumber: 812, severity: notifyEvent(key).severity, dueAt: new Date(NOW + 3_600_000).toISOString(), title: 'Call sara.ahmed@example.com +20 100 123 4567' }
    for (const phase of ['raise', 'remind', 'escalate', 'backup'] as const) {
      const push = pushContent(t, NOW, phase)
      expect(leaks(`${push.title}\n${push.body}`)).toEqual([])
      expect(`${push.title}${push.body}`).not.toContain('sara')
      const email = renderAlert(alertEmailVars(t, NOW, ORIGIN, phase))
      expect(leaks(email)).toEqual([])
      expect(email).not.toContain('sara')
    }
    expect(notifyEvent(key).title(812).length).toBeLessThanOrEqual(160)
  })

  it('the batch push and the digest are fixed text and counts', () => {
    const b = batchPushContent(5)
    expect(leaks(`${b.title}${b.body}`)).toEqual([])
    expect(leaks(renderAlert(digestEmailVars(5, ORIGIN)))).toEqual([])
  })

  it('the lint itself catches an email, a phone number and a long digit run', () => {
    expect(leaks('a@b.co')).not.toEqual([])
    expect(leaks('+20 100 123 4567')).not.toEqual([])
    expect(leaks('EGP 12500000')).not.toEqual([])
    expect(leaks('Ticket #812 waiting for a reply')).toEqual([])
  })

  it('unknown keys fall back to the manual entry', () => {
    expect(notifyEvent('nope').key).toBe('manual')
  })
})
