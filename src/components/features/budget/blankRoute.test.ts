// BO-01 / P-14: Blank tapped before /api/flags answered opened the old builder, which writes a draft on open.
import { describe, expect, it } from 'vitest'
import { blankRoute } from './useBudgetTakeover'

describe('blankRoute', () => {
  it('waits while planner_v3 is still loading, never opening the old builder', () => {
    expect(blankRoute(null)).toBe('wait')
  })
  it('opens the new lines page when planner_v3 is on, the old builder only when it is off', () => {
    expect(blankRoute(true)).toBe('planner')
    expect(blankRoute(false)).toBe('legacy')
  })
})
