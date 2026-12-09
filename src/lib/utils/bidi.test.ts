import { describe, expect, it } from 'vitest'
import { isolateChildren, isolateNegatives } from './bidi'
import { formatAmount } from './formatters'

const wrap = (s: string) => `⁦${s}⁩`

describe('isolateNegatives', () => {
  it('isolates a negative amount with its code, with either minus', () => {
    expect(isolateNegatives(formatAmount(-5500, 'EGP', false))).toBe(wrap('-5,500 EGP'))
    expect(isolateNegatives('−619.99')).toBe(wrap('−619.99'))
    expect(isolateNegatives('-Dh 1,234')).toBe(wrap('-Dh 1,234'))
  })

  it('isolates inside an Arabic sentence and leaves the final period out', () => {
    expect(isolateNegatives('الرصيد -40 EGP.')).toBe(`الرصيد ${wrap('-40 EGP')}.`)
    expect(isolateNegatives('التغيير −12%')).toBe(`التغيير ${wrap('−12%')}`)
  })

  it('leaves positives, zero, dates and ranges alone, and never wraps twice', () => {
    for (const s of ['5,500 EGP', '0 EGP', '+40 EGP', '2026-12-01', '5-10', 'Top-up 3', '10 - 20']) expect(isolateNegatives(s)).toBe(s)
    expect(isolateNegatives(isolateNegatives('-5 EGP'))).toBe(wrap('-5 EGP'))
  })

  it('joins split JSX text before isolating', () => {
    expect(isolateChildren(['−', '40', ' EGP'])).toBe(wrap('−40 EGP'))
  })
})
