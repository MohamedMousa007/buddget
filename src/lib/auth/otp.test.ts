import { describe, expect, it } from 'vitest'

describe('single-input OTP (round 3)', () => {
  it('normalizeOtp keeps Latin digits, drops the rest, caps at 6', async () => {
    const { normalizeOtp } = await import('./otp')
    expect(normalizeOtp('٦١٦-132 9')).toBe('616132')
    expect(normalizeOtp('12a')).toBe('12')
  })
  it('six keystrokes fired without a render in between keep every digit and submit once', async () => {
    const { normalizeOtp, nextAutoSubmit } = await import('./otp')
    let value = ''
    let last: string | null = null
    const submits: string[] = []
    for (const d of '616132') {
      value = normalizeOtp(value + d)
      const r = nextAutoSubmit(value, last)
      last = r.last
      if (r.fire) submits.push(value)
    }
    expect(value).toBe('616132')
    expect(submits).toEqual(['616132'])
  })
  it('does not resubmit an unchanged failed code, resubmits after it changes', async () => {
    const { nextAutoSubmit } = await import('./otp')
    let r = nextAutoSubmit('616132', null)
    expect(r.fire).toBe(true)
    r = nextAutoSubmit('616132', r.last)
    expect(r.fire).toBe(false)
    r = nextAutoSubmit('61613', r.last)
    expect(r).toEqual({ fire: false, last: null })
    expect(nextAutoSubmit('616133', r.last).fire).toBe(true)
  })
})
