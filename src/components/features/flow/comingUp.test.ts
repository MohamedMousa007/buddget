import { describe, expect, it } from 'vitest'
import { comingUp, type ComingUpItem } from './useComingUp'

const item = (key: string, date: string, income = false): ComingUpItem => ({ key, name: key, date, amount: 1, currency: 'EGP', income })

describe('comingUp', () => {
  it('keeps today..until, soonest first, income before a bill on the same day, capped', () => {
    const out = comingUp([
      item('past', '2026-11-27'),
      item('bill', '2026-12-01'),
      item('salary', '2026-12-01', true),
      item('today', '2026-11-28'),
      item('late', '2026-12-29'),
      item('a', '2026-12-05'), item('b', '2026-12-06'), item('c', '2026-12-07'),
    ], '2026-11-28', '2026-12-28')
    expect(out.map((i) => i.key)).toEqual(['today', 'salary', 'bill', 'a', 'b'])
  })
})
