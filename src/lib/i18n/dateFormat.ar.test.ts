import { describe, expect, it } from 'vitest'
import { formatLocalized } from './dateFormat'

describe('Arabic dates read in Arabic order (device round 4, finding 19)', () => {
  const d = new Date(2026, 11, 10)
  it('day before month, Arabic comma', () => {
    expect(formatLocalized(d, 'EEE, MMM d', 'ar')).toBe('الخميس، 10 ديسمبر')
    expect(formatLocalized(d, 'MMM d', 'ar')).toBe('10 ديسمبر')
    expect(formatLocalized(d, 'EEE, MMM d, yyyy', 'ar')).toBe('الخميس، 10 ديسمبر 2026')
  })
  it('English unchanged', () => {
    expect(formatLocalized(d, 'EEE, MMM d', 'en')).toBe('Thu, Dec 10')
  })
})
