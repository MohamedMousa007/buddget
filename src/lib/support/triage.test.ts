import { describe, expect, it } from 'vitest'
import { normalizeArabic, suggestPriority, triage } from './triage'

describe('triage', () => {
  it('trusts the chosen type and routes a clear bug to Linear', () => {
    const t = triage({ chosen: 'bug', title: 'Budget screen crashes', body: 'The app crashes when I open the budget plan after the update.' })
    expect(t).toMatchObject({ kind: 'bug', area: 'budget', severity: 'critical', state: 'auto_triaged', toLinear: true })
  })
  it('an idea is a low-severity feature request and never goes to Linear by itself', () => {
    const t = triage({ chosen: 'idea', title: 'Dark mode for charts', body: 'It would be great to have it.' })
    expect(t).toMatchObject({ kind: 'feature', severity: 'low', toLinear: false })
  })
  it('a question about billing or login becomes billing or account', () => {
    expect(triage({ chosen: 'question', title: 'Charged twice', body: 'I was charged twice for my subscription this month, please refund.' }).kind).toBe('billing')
    expect(triage({ chosen: 'question', title: 'Locked out', body: 'I cannot log in, password reset email never arrives.' }).kind).toBe('account')
  })
  it('a bug report stays a bug even when it mentions billing words', () => {
    expect(triage({ chosen: 'bug', title: 'Wrong invoice screen', body: 'The invoice screen shows an error when I open it from settings.' }).kind).toBe('bug')
  })
  it('vague, short reports go to a human instead of being routed on a guess', () => {
    const t = triage({ chosen: 'bug', title: 'Not good', body: 'broken' })
    expect(t).toMatchObject({ state: 'needs_human', toLinear: false })
    expect(t.confidence).toBeLessThan(0.7)
  })
  it('a serious bug still reaches engineering even when we are unsure of the area', () => {
    const t = triage({ chosen: 'bug', title: 'Please help', body: 'The app crashes on launch every time since yesterday and nothing helps me at all.' })
    expect(t.severity).toBe('critical')
    expect(t.toLinear).toBe(true)
  })
  it('reads Arabic reports too', () => {
    const t = triage({ chosen: 'question', title: 'مشكلة في تسجيل الدخول', body: 'لا أستطيع تسجيل الدخول منذ أمس' })
    expect(t.kind).toBe('account')
  })
})

describe('suggestPriority', () => {
  const s = (text: string, kind: Parameters<typeof suggestPriority>[0]['kind'] = 'support', isPro = false) => suggestPriority({ kind, text, isPro })

  it('money moved wrongly is urgent, with the reason', () => {
    expect(s('I was charged twice for Pro this month', 'billing')).toEqual({ priority: 'urgent', reasons: ['Money: charge or refund'] })
    expect(s('اتخصم مني مرتين؟ لا، خُصِمَ مرتين فعلاً').priority).toBe('urgent')
  })
  it('data loss is urgent, in English and Arabic', () => {
    expect(s('All my transactions disappeared after the update').priority).toBe('urgent')
    expect(s('اختفت بياناتي بعد التحديث').priority).toBe('urgent')
  })
  it("can't use the app is high", () => {
    expect(s('The app crashes on launch', 'bug')).toMatchObject({ priority: 'high', reasons: ["Can't use the app"] })
    expect(s('لا أستطيع تسجيل الدخول', 'account').priority).toBe('high')
    expect(s('wrong balance on my wallet').priority).toBe('high')
  })
  it('an idea is low and stays low for a Pro user', () => {
    expect(s('Dark mode for charts please', 'feature')).toEqual({ priority: 'low', reasons: ['Idea or praise'] })
    expect(s('Dark mode for charts please', 'feature', true).priority).toBe('low')
  })
  it('Pro bumps one step, capped at high: only the words make a ticket urgent', () => {
    expect(s('How do I export my data?', 'support', true)).toEqual({ priority: 'high', reasons: ['Pro subscriber'] })
    expect(s('The app crashes', 'bug', true).priority).toBe('high')
    expect(s('refund please', 'billing', true).priority).toBe('urgent')
  })
  it('a plain question stays normal with no reasons', () => {
    expect(s('How do I add a category?')).toEqual({ priority: 'normal', reasons: [] })
  })
  it('only reads the first 4,000 characters', () => {
    expect(s(`${'x'.repeat(4000)} charged twice`).priority).toBe('normal')
  })
  it('normalizes Arabic spelling variants', () => {
    expect(normalizeArabic('أإآ ى ة ـ َ')).toBe('ااا ي ه  ')
  })
})
