// The engine's number text no longer asks the runtime's locale data; it must still print exactly what the prototype
// printed with toLocaleString('en-US').
import type { Loose } from '../types'
import { describe, expect, test } from 'vitest'
import { fmt, fmtAmount, formatNumber, toMinor, unitOf } from '../money'
import { addMonths, occurrences } from '../schedule'

describe('money and dates', () => {
  test('formatNumber matches toLocaleString en-US over integers, fractions, halves, negatives and large values', () => {
    let seed = 7
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
    const xs = [0, -0, 0.5, 1.5, 2.5, -2.5, 1.005, 1.0005, 0.1 + 0.2, 999.9995, 1234567.891, 1e21, 1.5e22, 1e-7, 123456789012, -0.0004]
    for (let i = 0; i < 4000; i++) xs.push(Math.round((rnd() - 0.3) * 10 ** Math.floor(rnd() * 10)) / 10 ** Math.floor(rnd() * 5))
    for (const x of xs) {
      expect(formatNumber(x), String(x)).toBe(x.toLocaleString('en-US'))
      for (const d of [0, 2, 3]) expect(formatNumber(x, d, d), `${x} ${d}`).toBe(x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }))
    }
  })

  test('display digits per currency: EGP whole pounds, KWD three decimals, JPY none', () => {
    expect(fmt(2919900, 'EGP')).toBe('EGP 29,199')
    expect(unitOf('KWD')).toBe(1000)
    expect(unitOf('JPY')).toBe(1)
    expect(fmtAmount(toMinor('12.3456', 'KWD'), 'KWD')).toBe((12.346).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 }))
    expect(toMinor('10.005', 'EGP')).toBe(1001)
    expect(toMinor(-0.004, 'EGP')).toBe(0)
  })

  test('dates are UTC strings: month ends clamp and pay days do not drift', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(occurrences({ type: 'monthly', day: 31 }, '2026-12-01', '2027-03-01')).toEqual(['2026-12-31', '2027-01-31', '2027-02-28'])
  })
})
