// iOS round 8: on a short plan, a line with nothing planned and nothing spent is named once, never "0 left of 0".
import { describe, expect, it } from 'vitest'
import { isUnfunded } from './BudgetLinesList'

describe('isUnfunded', () => {
  it('only a line with 0 planned and 0 spent', () => {
    expect(isUnfunded({ amount: 0, spent: 0 })).toBe(true)
    expect(isUnfunded({ amount: 0, spent: 120 })).toBe(false)
    expect(isUnfunded({ amount: 500, spent: 0 })).toBe(false)
  })
})
