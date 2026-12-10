// What the review can offer a person whose month does not fit: trims, who is paid first, and the order to clear debts
// in. Read from the engine's plan only (the engine never orders what is owed by itself, and nothing here makes up a
// figure), so the headline can promise "what would help" exactly when there is something below to show.
import type { Loose, Plan } from '../types'
import { offeredTrims, rankMatters } from './choices'

export interface DebtStep { id: string; label: string; date: string | null; months: number | null; interest: number | null }

/**
 * The debts still owed: first in the order the person confirmed (`chosen`, their ranking), then the rest in the order
 * Buddgy proposes (D44: legal risk first, then the highest effective rate). The proposal is a suggestion to read, never
 * applied: once the person ranks, their order is the one shown.
 */
export function debtOrderOf(plan: Plan, chosen: readonly string[] | null = null): DebtStep[] {
  const owed = (plan.debts.perDebt as Loose[]).filter((d) => d.balance === null || d.balance > 0)
  const at = (list: readonly string[], id: string) => { const k = list.indexOf(id); return k < 0 ? Infinity : k }
  const proposed = (plan.debts.proposedOrder ?? []) as string[]
  const mine = chosen ?? []
  return owed
    .map((d, k) => ({ d, k }))
    .sort((a, b) => at(mine, a.d.id) - at(mine, b.d.id) || at(proposed, a.d.id) - at(proposed, b.d.id) || a.k - b.k)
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
