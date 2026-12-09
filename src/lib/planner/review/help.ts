// What the review can offer a person whose month does not fit: trims, who is paid first, and the order to clear debts
// in. Read from the engine's plan only (the engine never orders what is owed by itself, and nothing here makes up a
// figure), so the headline can promise "what would help" exactly when there is something below to show.
import type { Loose, Plan } from '../types'
import { offeredTrims, rankMatters } from './choices'

export interface DebtStep { id: string; label: string; date: string | null; months: number | null; interest: number | null }

/**
 * The debts still owed, in the order Buddgy proposes clearing them (D44: legal risk first, then the highest effective
 * rate). A suggestion to read, never applied: what is paid when money is short is still the person's own ranking.
 */
export function debtOrderOf(plan: Plan): DebtStep[] {
  const owed = (plan.debts.perDebt as Loose[]).filter((d) => d.balance === null || d.balance > 0)
  const at = (id: string) => { const k = ((plan.debts.proposedOrder ?? []) as string[]).indexOf(id); return k < 0 ? Infinity : k }
  return owed
    .map((d, k) => ({ d, k }))
    .sort((a, b) => at(a.d.id) - at(b.d.id) || a.k - b.k)
    .map(({ d }) => ({ id: d.id, label: d.label, date: d.date ?? null, months: d.months ?? null, interest: d.interest ?? null }))
}

export interface Help { trims: Loose[]; rank: boolean; order: DebtStep[]; any: boolean }

/** What would help, by section; `any` is false when every section is empty and nothing should be promised. */
export function helpOf(plan: Plan, declined: readonly string[], chosen: Record<string, number>): Help {
  const trims = offeredTrims(plan, declined, chosen)
  const rank = rankMatters(plan)
  const all = debtOrderOf(plan)
  const order = all.length > 1 ? all : []
  return { trims, rank, order, any: trims.length > 0 || rank || order.length > 0 }
}
