// What a plan does not know. A question left open (skipped, or never reached) produces no line, so the block it would
// have filled reads as 0 in every total. It is unknown, not zero: this names the blocks that are in that state, so the
// totals built from the plan's categories can say so instead of passing 0 off as an amount.
import type { UnknownBlock } from '@/lib/store/types'
import type { Loose } from '../types'

/** Question families whose answer is an amount, by exact family. Questions that only check or place a line that already exists (plausible, estimate.confirm, schedule.check) are not here: the line is in the plan whatever they say. */
const EXACT: Record<string, UnknownBlock> = {
  'income.any': 'income', 'income.net': 'income', 'income.low': 'income', 'household.partner': 'income',
  'food.groceries': 'everyday', 'transport.any': 'everyday', 'personal.any': 'everyday', lifestyle: 'everyday', 'health.any': 'everyday',
  'children.costs': 'everyday', 'car.fuel': 'everyday',
  'utilities.bills': 'bills', 'housing.cost': 'bills', 'bills.other': 'bills', 'support.family': 'bills', 'household.allowance': 'bills',
  'irregular.any': 'bills', 'car.car_service': 'bills', 'car.car_licence': 'bills', 'car.car_insurance': 'bills',
  'debts.any': 'debts', 'debts.more': 'debts', 'debt.more': 'debts', 'car.instalment': 'debts', 'debt.balance': 'debts', 'debt.payment': 'debts', 'card.balance': 'debts',
  'subs.any': 'subscriptions',
  'savings.any': 'safety', 'stock.any': 'safety', 'owed.to.you': 'safety', 'gameya.any': 'safety', 'gameya.payout': 'safety',
  'account.overdraft': 'safety', 'account.matures': 'safety',
  'goals.any': 'goals', 'goals.order': 'goals', 'goal.details': 'goals', 'goal.earmark': 'goals', 'events.coming': 'bills',
}
/** Families that are an amount about any record: they take the block of the question's own domain. */
const BY_DOMAIN = new Set(['mentioned', 'schedule', 'event.details'])
const DOMAIN_BLOCK: Record<string, UnknownBlock> = { income: 'income', household: 'everyday', housing: 'bills', utilities: 'bills', irregular: 'bills', debts: 'debts', savings: 'safety', goals: 'goals' }

const familyOf = (id: unknown) => String(id ?? '').split(':')[0]
const blockOf = (q: Loose): UnknownBlock | null => {
  const family = familyOf(q?.id)
  return EXACT[family] ?? (BY_DOMAIN.has(family) ? DOMAIN_BLOCK[String(q?.domain)] ?? null : null)
}

/** The blocks whose amounts the plan does not know, from the questions still open when it was built. */
export function unknownBlocks(questions: readonly Loose[]): UnknownBlock[] {
  const out = new Set<UnknownBlock>()
  for (const q of questions) {
    const block = blockOf(q)
    if (block) out.add(block)
  }
  return [...out].sort()
}

/**
 * The unknown blocks a stored plan still stands on. A plan the person changed after approval is no longer the one the
 * builder made, so what it did not know then says nothing about it now.
 */
export function unknownBlocksOf(plan: { planner?: { unknownBlocks?: UnknownBlock[]; edited?: boolean } | null }): UnknownBlock[] {
  const p = plan.planner
  return p && p.edited !== true ? p.unknownBlocks ?? [] : []
}
