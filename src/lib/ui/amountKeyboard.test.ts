import { describe, it, expect } from 'vitest'
import { amountKeyboardAttrs } from './amountKeyboard'

describe('amountKeyboardAttrs', () => {
  it('decimal money gets the decimal keypad and a pattern that allows one mark', () => {
    const a = amountKeyboardAttrs('decimal')
    expect(a.inputMode).toBe('decimal')
    const re = new RegExp(`^${a.pattern}$`)
    for (const ok of ['12', '12.5', '12,5', '٣٫٥', '']) expect(re.test(ok)).toBe(true)
    expect(re.test('1.2.3')).toBe(false)
    expect(re.test('abc')).toBe(false)
  })
  it('integers and pins get the numeric keypad', () => {
    for (const m of ['integer', 'pin'] as const) {
      const a = amountKeyboardAttrs(m)
      expect(a.inputMode).toBe('numeric')
      expect(new RegExp(`^${a.pattern}$`).test('1234')).toBe(true)
      expect(new RegExp(`^${a.pattern}$`).test('12.3')).toBe(false)
    }
  })
})
