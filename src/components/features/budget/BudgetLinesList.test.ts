// iOS round 8: on a short plan, a line with nothing planned and nothing spent is named once, never "0 left of 0".
import { describe, expect, it } from 'vitest'
import { isUnfunded, lineName } from './BudgetLinesList'

describe('isUnfunded', () => {
  it('only a line with 0 planned and 0 spent', () => {
    expect(isUnfunded({ amount: 0, spent: 0 })).toBe(true)
    expect(isUnfunded({ amount: 0, spent: 120 })).toBe(false)
    expect(isUnfunded({ amount: 500, spent: 0 })).toBe(false)
  })
})

// iOS round 9: the Arabic "Not funded this month" named the Builder's lines in English.
describe('lineName', () => {
  const same = (s: string) => s
  it('gives the Builder-made lines their Arabic names, keeps the person\'s own words, and leaves English alone', () => {
    expect(lineName('ar', same, 'Safety net')).toBe('شبكة الأمان')
    expect(lineName('ar', same, 'Emergency fund')).toBe('صندوق الطوارئ')
    expect(lineName('ar', same, 'Extra to QNB Credit', true)).toBe('دفعة إضافية على QNB Credit')
    expect(lineName('ar', same, 'Repay Rent help', true)).toBe('سداد Rent help')
    expect(lineName('ar', same, 'Phone installment payment', true)).toBe('قسط Phone installment')
    expect(lineName('ar', same, 'Car payment')).toBe('Car payment')
    expect(lineName('ar', () => 'البقالة', 'Groceries')).toBe('البقالة')
    expect(lineName('en', same, 'Safety net')).toBe('Safety net')
  })
})
