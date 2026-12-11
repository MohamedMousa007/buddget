import { describe, expect, it } from 'vitest'
import { draftDescription, linearIssueUrl, linearNewUrl, parseIssueCreate, parseLinearRef, scrubPii, TICKET_MARKER } from './linearLink'

const MARKER = `${'buddget-ticket:'} 124.0123456789abcdef0123456789abcdef`
const facts = { number: 124, category: 'bug', priority: 'high', area: 'sms', platform: 'ios', version: '1.0.3', reopenCount: 0 }

describe('parseLinearRef', () => {
  it('accepts an identifier or a linear.app issue URL', () => {
    expect(parseLinearRef('BUD-412')).toEqual({ identifier: 'BUD-412', workspace: null })
    expect(parseLinearRef(' bud-412 ')).toEqual({ identifier: 'BUD-412', workspace: null })
    expect(parseLinearRef('https://linear.app/buddget/issue/BUD-412/sms-from-cib-not-added')).toEqual({ identifier: 'BUD-412', workspace: 'buddget' })
  })
  it('refuses anything else, including look-alike hosts and scripts', () => {
    for (const bad of ['', 'BUD', '412', 'https://evil.app/buddget/issue/BUD-1', 'https://linear.app.evil.com/x/issue/BUD-1', 'javascript:alert(1)', 'http://linear.app/buddget/issue/BUD-1', 'BUD-1<script>']) {
      expect(parseLinearRef(bad)).toBeNull()
    }
  })
  it('the stored link is built from the validated parts only', () => {
    expect(linearIssueUrl('BUD-412')).toBe('https://linear.app/buddget/issue/BUD-412')
    expect(linearIssueUrl('BUD-412', 'Evil/..')).toBeNull()
  })
})

describe('linear.new draft', () => {
  it('carries facts and the given signed marker, never user text', () => {
    const url = new URL(linearNewUrl(facts, MARKER))
    expect(url.origin).toBe('https://linear.new')
    expect(url.searchParams.get('title')).toBe('Ticket #124: bug')
    expect(url.searchParams.get('priority')).toBe('high')
    const d = url.searchParams.get('description')!
    expect(d.endsWith(MARKER)).toBe(true)
    expect(d).toContain('Area: sms')
    expect(url.toString().length).toBeLessThan(7000)
  })
  it('maps normal to Linear medium', () => {
    expect(new URL(linearNewUrl({ ...facts, priority: 'normal' }, MARKER)).searchParams.get('priority')).toBe('medium')
  })
  it('uses only the parameters Linear documents for linear.new, with its priority values', () => {
    const url = new URL(linearNewUrl(facts, MARKER))
    expect([...url.searchParams.keys()].sort()).toEqual(['description', 'priority', 'title'])
    for (const p of ['urgent', 'high', 'normal', 'low']) expect(['urgent', 'high', 'medium', 'low']).toContain(new URL(linearNewUrl({ ...facts, priority: p }, MARKER)).searchParams.get('priority'))
  })
  it('notes a reopened ticket', () => expect(draftDescription({ ...facts, reopenCount: 2 }, MARKER)).toContain('Reopened: 2x'))
})

describe('scrubPii', () => {
  it('removes emails, phone numbers, card and account digits, in EN and AR digits', () => {
    const out = scrubPii('Mail me at sara.k@example.com or +20 100 123 4567. Card 4111111111111111, ref ٠١٢٣٤٥٦٧٨٩.')
    expect(out).not.toMatch(/example\.com|4111|0123456789|100 123/)
    expect(out).toContain('[redacted]')
  })
  it("removes the user's own name and keeps the rest", () => {
    expect(scrubPii('Hi, Sara Kamal here. The SMS from CIB was not added.', ['Sara Kamal'])).toBe('Hi, [redacted] here. The SMS from CIB was not added.')
  })
  it('keeps short numbers (amounts, versions)', () => {
    expect(scrubPii('Paid 250 EGP on v1.0.3')).toBe('Paid 250 EGP on v1.0.3')
  })
})

describe('parseIssueCreate (webhook)', () => {
  const body = (over: object = {}) => ({ type: 'Issue', action: 'create', data: { identifier: 'BUD-412', description: `stuff\n\n${TICKET_MARKER} 124` }, ...over })
  it('hands a marked description to the route, which verifies the signature', () => expect(parseIssueCreate(body())).toEqual({ identifier: 'BUD-412', description: `stuff\n\n${TICKET_MARKER} 124` }))
  it('ignores updates, other types, missing markers and bad identifiers', () => {
    expect(parseIssueCreate(body({ action: 'update' }))).toBeNull()
    expect(parseIssueCreate(body({ type: 'Comment' }))).toBeNull()
    expect(parseIssueCreate({ type: 'Issue', action: 'create', data: { identifier: 'BUD-1', description: 'no marker' } })).toBeNull()
    expect(parseIssueCreate({ type: 'Issue', action: 'create', data: { identifier: 'nope', description: `${TICKET_MARKER} 1` } })).toBeNull()
  })
})
