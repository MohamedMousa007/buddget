import { computeMonthlyStats, type MonthlyStatsInput } from './monthlyStats'

type Stats = ReturnType<typeof computeMonthlyStats>

let last: { input: MonthlyStatsInput; day: string; result: Stats } | null = null

function sameInput(a: MonthlyStatsInput, b: MonthlyStatsInput): boolean {
  const keys = Object.keys(a) as (keyof MonthlyStatsInput)[]
  return keys.length === Object.keys(b).length && keys.every((k) => Object.is(a[k], b[k]))
}

/**
 * Hook instances on one screen (page + useNetWorth + useFlowBand...) share identical inputs,
 * so the last result is reused instead of recomputing the whole ledger per instance. The stats read today's date
 * (days left, pace), so `day` is part of the key: a new day recomputes even when no input changed.
 */
export function computeMonthlyStatsShared(input: MonthlyStatsInput, day: string): Stats {
  if (last && last.day === day && sameInput(last.input, input)) return last.result
  const result = computeMonthlyStats(input)
  last = { input, day, result }
  return result
}
