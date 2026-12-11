import { describe, expect, it, vi } from 'vitest'

const compute = vi.fn((input: { monthFilter: string }) => ({ month: input.monthFilter }))
vi.mock('./monthlyStats', () => ({ computeMonthlyStats: compute }))

describe('computeMonthlyStatsShared', () => {
  it('computes once for shallow-equal inputs across callers, recomputes when any input ref changes', async () => {
    const { computeMonthlyStatsShared } = await import('./monthlyStatsShared')
    const expenses: unknown[] = []
    const base = { expenses, monthFilter: '2026-10' } as never
    const a = computeMonthlyStatsShared({ ...(base as object) } as never, 'Mon Oct 05 2026')
    const b = computeMonthlyStatsShared({ ...(base as object) } as never, 'Mon Oct 05 2026')
    expect(b).toBe(a)
    expect(compute).toHaveBeenCalledTimes(1)
    computeMonthlyStatsShared({ expenses: [], monthFilter: '2026-10' } as never, 'Mon Oct 05 2026')
    expect(compute).toHaveBeenCalledTimes(2)
  })

  it('recomputes on a new day even when every input is the same', async () => {
    const { computeMonthlyStatsShared } = await import('./monthlyStatsShared')
    const input = { expenses: [], monthFilter: '2026-11' } as never
    compute.mockClear()
    computeMonthlyStatsShared(input, 'Mon Nov 02 2026')
    computeMonthlyStatsShared(input, 'Mon Nov 02 2026')
    expect(compute).toHaveBeenCalledTimes(1)
    computeMonthlyStatsShared(input, 'Tue Nov 03 2026')
    expect(compute).toHaveBeenCalledTimes(2)
  })
})
