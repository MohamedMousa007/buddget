// What a plan does not know. A question left open (skipped, or never reached) produces no line, so the block it would
// have filled reads as 0 in every total. It is unknown, not zero: this names the blocks that are in that state, so the
// totals built from the plan's categories can say so instead of passing 0 off as an amount.
import type { BudgetBlock } from '@/lib/store/types'
import type { Loose } from '../types'

/**
 * The questions whose answer is an amount in a block, by question family. Questions that only check or place a line that
 * already exists (plausible, estimate.confirm, schedule.check) are not here: the line is in the plan whatever they say.
 */
const AMOUNT_OF: Record<string, BudgetBlock> = {
  'food.groceries': 'everyday', 'transport.any': 'everyday', 'personal.any': 'everyday', lifestyle: 'everyday', 'health.any': 'everyday',
  'children.costs': 'everyday', 'car.fuel': 'everyday',
  'utilities.bills': 'bills', 'housing.cost': 'bills',
  'debts.any': 'debts',
  'subs.any': 'subscriptions',
}

const familyOf = (id: unknown) => String(id ?? '').split(':')[0]

/** The blocks whose amounts the plan does not know, from the questions still open when it was built. */
export function unknownBlocks(questions: readonly Loose[]): BudgetBlock[] {
  const out = new Set<BudgetBlock>()
  for (const q of questions) {
    const block = AMOUNT_OF[familyOf(q?.id)]
    if (block) out.add(block)
  }
  return [...out].sort()
}

/**
 * The unknown blocks a stored plan still stands on. A plan the person changed after approval is no longer the one the
 * builder made, so what it did not know then says nothing about it now.
 */
export function unknownBlocksOf(plan: { planner?: { unknownBlocks?: BudgetBlock[]; edited?: boolean } | null }): BudgetBlock[] {
  const p = plan.planner
  return p && p.edited !== true ? p.unknownBlocks ?? [] : []
}
