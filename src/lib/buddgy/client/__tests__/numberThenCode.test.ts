import { describe, expect, it } from 'vitest'
import { numberThenCode } from '@/lib/buddgy/client/numberThenCode'

describe('numberThenCode', () => {
  it('puts the number first, in English and Arabic', () => {
    expect(numberThenCode('You spent EGP 2,400.')).toBe('You spent 2,400 EGP.')
    expect(numberThenCode('**EGP 41.50** and -USD 5')).toBe('**41.50 EGP** and -5 USD')
  })
  it('leaves correct amounts and other capitals alone', () => {
    for (const s of ['2,400 EGP', '100 USD, 2,000 EGP', '100 USD 2 times', 'ATM 500', 'in 2026']) expect(numberThenCode(s)).toBe(s)
  })
  it('handles every item of a list', () => {
    expect(numberThenCode('USD 10, EGP 500')).toBe('10 USD, 500 EGP')
    expect(numberThenCode('EGP 1.5k.')).toBe('1.5k EGP.')
  })
  it('leaves doubtful text as written', () => {
    for (const s of ['EGP 50%', 'USD/EGP 48.5', 'EGP 100-200', 'EGP 2026-12-10', 'EGP 1Bn', 'EGP 3x', 'EGP 1.5 million', 'EGP 2 400', 'ETH2 100']) expect(numberThenCode(s)).toBe(s)
  })
  it('holds the pair left-to-right in Arabic, with or without a prefix glued to the code', () => {
    const pair = '\u20662,400 EGP\u2069'
    const reply = 'أعلى فئة صرف لديك هذا الشهر هي البقالة بـ EGP 2,400.'
    expect(numberThenCode(reply)).toBe(`أعلى فئة صرف لديك هذا الشهر هي البقالة بـ ${pair}.`)
    for (const s of ['بEGP 2,400', 'بـEGP 2,400', 'لـ EGP 2,400', 'وEGP 2,400', 'بـ EGP\u200f 2,400', 'بـ 2,400 EGP']) expect(numberThenCode(s)).toContain(pair)
    expect(numberThenCode(numberThenCode(reply))).toBe(numberThenCode(reply))
    for (const s of ['سعر الصرف 48.5 USD/EGP', 'المبلغ 2 400 EGP']) expect(numberThenCode(s)).toBe(s)
  })
})
