// What the review lets a person decide, as pure moves over the engine's plan: who is paid first when money is short, which
// trims to accept, and the next three things to do on pay days. Nothing here writes; `prefs.ts` does.
import type { Loose, Plan } from '../types'

/** Whether who-is-paid-first matters in this plan: money is short for what is owed, or the person has already ranked it. */
export const rankMatters = (plan: Plan): boolean => Boolean(plan.alloc.rankNeeded || (plan.alloc.ranked && plan.alloc.ranked.length))

/** The order of what is owed as the person ranked it; what they left out follows Buddgy's suggestion (D44), then anything new as listed. */
export function rankOrder(plan: Plan, mine: readonly string[] | null | undefined): string[] {
  const ids = (plan.alloc.owed as Loose[]).map((o) => o.id as string)
  const own = (mine ?? []).filter((id) => ids.includes(id))
  const suggested = ((plan.alloc.suggestedOrder as string[] | undefined) ?? ids).filter((id) => ids.includes(id) && !own.includes(id))
  return [...own, ...suggested, ...ids.filter((id) => !own.includes(id) && !suggested.includes(id))]
}

/** `order` with `id` moved by `by` places (-1 up, 1 down); the same array when it cannot move. */
export function moveInOrder(order: readonly string[], id: string, by: number): readonly string[] {
  const from = order.indexOf(id)
  const to = from + by
  if (from < 0 || to < 0 || to >= order.length || by === 0) return order
  const next = [...order]
  next.splice(from, 1)
  next.splice(to, 0, id)
  return next
}

export interface ChosenTrim { id: string; by: number; label: string }

/** Trims the engine offers that the person has neither accepted nor declined. */
export const offeredTrims = (plan: Plan, declined: readonly string[], chosen: Record<string, number>): Loose[] =>
  plan.suggestions.filter((tx) => !declined.includes(tx.lineId) && !(chosen[tx.lineId] > 0))

/** The trims the person accepted, with the line each one comes from. */
export const chosenTrims = (plan: Plan, chosen: Record<string, number>): ChosenTrim[] =>
  Object.entries(chosen).filter(([, by]) => by > 0).map(([id, by]) => ({ id, by, label: (plan.alloc.lines.find((l) => l.id === id)?.label as string | undefined) ?? '' }))

/** `chosen` with one more trim accepted at the amount the engine suggested; unchanged when that line has no suggestion. */
export function withTrim(plan: Plan, chosen: Record<string, number>, lineId: string): Record<string, number> {
  const tx = plan.suggestions.find((x) => x.lineId === lineId)
  return tx && tx.by > 0 ? { ...chosen, [lineId]: tx.by } : chosen
}

/** `chosen` without a line's trim. */
export function withoutTrim(chosen: Record<string, number>, lineId: string): Record<string, number> {
  return Object.fromEntries(Object.entries(chosen).filter(([id]) => id !== lineId))
}

export interface Move { kind: 'pay' | 'move' | 'hold'; date: string; amount: number; label: string; /** Pay lands that day (the first period starts today, not on a pay day). */ onPayday?: boolean; /** Part of a move that catches up on what could not be moved before this pay. */ catchUp?: number }

/** "Your next three moves" from the dated ledger: what to pay, what to move on pay day, what to keep back. */
export function movesOf(plan: Plan): Move[] {
  const out: Move[] = []
  const periods = plan.cashflow.periods as Loose[]
  for (const [i, p] of periods.entries()) {
    for (const d of p.due as Loose[]) out.push({ kind: 'pay', date: d.date, amount: d.amount, label: d.label })
    if (p.transfer > 0) out.push({ kind: 'move', date: p.start, amount: p.transfer, label: '', onPayday: p.income > 0, ...(p.transfer > p.planned ? { catchUp: p.transfer - p.planned } : {}) })
    const hold = holdOf(periods, i, plan.alloc.mode === 'shortfall')
    if (hold > 0) out.push({ kind: 'hold', date: p.start, amount: hold, label: '' })
    if (out.length >= 3) break
  }
  return out.filter((m) => m.amount > 0).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).slice(0, 3)
}

/**
 * What to keep back after the pay that starts period `i`, for bills before the pay after it: never more than the cash
 * there is. In a month that is short (`short`), the ledger's figure carries every later month's shortage back and grows
 * to many months of income, so it is bounded by the next period's own shortage too.
 */
export function holdOf(periods: readonly Loose[], i: number, short: boolean): number {
  const p = periods[i]
  if (!p || !(p.holdForNext > 0)) return 0
  const next = periods[i + 1]
  const gap = short && next ? Math.max(0, next.dueTotal + next.spread - next.income - (next.repaid ?? 0)) : p.holdForNext
  return Math.max(0, Math.min(p.holdForNext, gap, p.endBalance))
}

/** The period of the dated ledger with the lowest balance at its end: the day a beginner should see coming. */
export const lowestPeriod = (plan: Plan): Loose | null =>
  (plan.cashflow.periods as Loose[]).slice(0, 8).reduce<Loose | null>((m, p) => (!m || p.endBalance < m.endBalance ? p : m), null)

export type WhatIf = { id: string; label: string; mode: string; shortfall: number; reduced: string[]; debtChange: number }

/** The what-if rows of a plan (income or prices moving), in the shape the screens read. */
export const whatIfsOf = (plan: Plan): WhatIf[] => ((plan.sensitivity ?? []) as Loose[]).map((x) => ({ id: x.id, label: x.label, mode: x.mode, shortfall: x.shortfall ?? 0, reduced: x.reduced ?? [], debtChange: x.debtChange ?? 0 }))

/** The card a line is paid with, when it is paid by one (D40). */
export const cardOfLine = (plan: Plan, lineId: string): Loose | null => ((plan.cards ?? []) as Loose[]).find((k) => (k.lineIds as string[] | undefined)?.includes(lineId)) ?? null

/** Whether the plan can be approved: there is income, and what is owed has been ranked when money is short (D44). */
export function canApprove(plan: Plan): boolean {
  return !plan.verdict?.empty && !plan.alloc.rankNeeded && plan.alloc.undistributed === 0
}
