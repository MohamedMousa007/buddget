// The steps of a v3 plan as the review shows them: the order money reaches them, their colour slot, and the figures
// behind the split bar and the step rows. Pure: everything is read from the engine's plan, in minor units.
import type { Loose, Plan } from '../types'
import { displayDigitsOf, unitOf } from '../money'

export const STEP_KEYS = ['needs', 'known', 'owed', 'living', 'catchup', 'starter', 'costly', 'reserve', 'goals', 'longterm'] as const
export type StepKey = (typeof STEP_KEYS)[number]

export type CatSlot = 1 | 2 | 3 | 4 | 5 | 6

/** Each step's colour slot (`--color-cat-N`). */
export const STEP_CAT: Record<string, CatSlot> = { needs: 1, known: 2, owed: 3, living: 4, catchup: 2, starter: 5, costly: 3, reserve: 5, goals: 6, longterm: 6, held: 4, free: 1 }

export interface StepPart { tier: string; amount: number; share: number; cat: CatSlot }

/** What each step takes, as a share of the income (or of what is asked, when that is more). Steps with nothing funded are left out. */
export function stepParts(plan: Plan): StepPart[] {
  const by = new Map<string, number>()
  for (const p of plan.alloc.parts) by.set(p.tier, (by.get(p.tier) ?? 0) + p.funded)
  const total = [...by.values()].reduce((x, y) => x + y, 0)
  const denom = Math.max(plan.alloc.income, total) || 1
  return [...by].filter(([, v]) => v > 0).map(([tier, amount]) => ({ tier, amount, share: amount / denom, cat: STEP_CAT[tier] ?? 1 }))
}

/** What a step takes in all, or the held and free amounts for those two rows. */
export function stepTotal(plan: Plan, step: string): number {
  if (step === 'free') return plan.alloc.free
  if (step === 'held') return plan.alloc.undistributed
  return plan.alloc.lines.filter((l) => l.tier === step && l.funded > 0).reduce((t, l) => t + l.funded, 0)
}

/** A share of the income as a whole percent; 0 when there is no income, never NaN. */
export const shareOf = (amount: number, income: number): number => (income > 0 ? Math.round((100 * amount) / income) : 0)

/** What must be paid whatever else happens: needs, dated costs set aside, and what is owed. */
export const mustOf = (plan: Plan): number => plan.alloc.parts.filter((p) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((t, p) => t + p.want, 0)

/** Income less what must be paid; negative when the must-pay is more than comes in. */
export const leftOf = (plan: Plan): number => plan.alloc.income - mustOf(plan)

/** The lines of the plan grouped by kind of cost, only those that ask for money. */
export function groupsOf(plan: Plan): [string, Loose[]][] {
  const groups = new Map<string, Loose[]>()
  for (const l of plan.alloc.lines) if (l.want > 0) groups.set(l.group, [...(groups.get(l.group) ?? []), l])
  return [...groups]
}

/**
 * Council rule 8: the column as the screen shows it, in whole display units (half up). The plan keeps piastres; free on
 * screen is the income less the shown steps, so the column adds up. When the plan's own free is not negative, the
 * shown free is never below 0: the difference comes off the lifestyle step (or the largest step without one).
 */
export function shownColumn(plan: Plan): { steps: StepPart[]; held: number; free: number } {
  const unit = unitOf(plan.cur) / 10 ** displayDigitsOf(plan.cur)
  const round = (x: number) => Math.round(x / unit) * unit
  const steps = stepParts(plan).map((x) => ({ ...x, amount: round(x.amount) }))
  const held = round(plan.alloc.undistributed ?? 0)
  let free = round(plan.alloc.income) - steps.reduce((t, x) => t + x.amount, 0) - held
  if (plan.alloc.free >= 0 && free < 0 && steps.length) {
    const from = steps.find((x) => x.tier === 'living') ?? steps.reduce((m, x) => (x.amount > m.amount ? x : m))
    from.amount += free
    free = 0
  }
  return { steps, held, free }
}
