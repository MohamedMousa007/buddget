import { describe, expect, it } from 'vitest'
import { ar } from './dictionaries/ar'

describe('ar seconds plural', () => {
  it('uses the right form per count', () => {
    const f = ar.auth.errorRateLimitWait
    expect(f(2)).toContain('ثانيتين')
    expect(f(5)).toContain('5 ثوانٍ')
    expect(f(30)).toContain('30 ثانية')
  })
})
