// The `__planner` QA hook (document 26, section 5, shadow run): runs the engine over the store it is handed and returns
// counts and invariant results only, never an amount, a name or an answer, so it can run over real records safely.
import { buildPlannerPlan, liveAmountsOf, type PlannerState } from './profile/fromState'
import { unitOf } from './money'
import { toBudgetPlan } from './toBudgetPlan'

export interface PlannerQaReport {
  ok: boolean
  /** The plan's status word (`ok`, `shortfall`, `needs_info`, `timing_gap`). */
  status: string
  counts: { incomes: number; accounts: number; cards: number; debts: number; goals: number; lines: number; categories: number; warnings: number; questions: number }
  invariants: Record<'moneyAddsUp' | 'amountsExact' | 'categoriesMatchLines' | 'noNaN' | 'noLinkDrift', boolean>
  error?: string
}

const LINK_TYPES = new Set(['debts', 'goal', 'subscriptions'])

export function runPlannerQa(s: PlannerState, now: Date, newId: () => string): PlannerQaReport {
  try {
    const { read, plan } = buildPlannerPlan(s, now)
    const live = liveAmountsOf(s, now)
    const mapped = toBudgetPlan(plan, { newId, snapshot: read.market, live })
    const unit = unitOf(plan.cur)
    const funded = plan.alloc.lines.reduce((t, l) => t + l.funded, 0)
    const stored = mapped.categories.reduce((t, c) => t + Math.round(c.amount * unit), 0)
    // A linked line must equal what the app reads live for its record, so it never shows drift the day it is saved.
    const drift = mapped.categories.some((c) => {
      if (!LINK_TYPES.has(c.linkType ?? 'none')) return false
      const got = Math.round(c.amount * unit)
      if (c.linkType === 'subscriptions') return live.subscriptions !== got
      const ids = c.linkIds ?? []
      const map = c.linkType === 'debts' ? live.debts : live.goals
      return ids.length === 0 || ids.reduce((t, id) => t + (map.get(id) ?? 0), 0) !== got
    })
    const invariants = {
      moneyAddsUp: plan.alloc.income === funded + plan.alloc.free + plan.alloc.undistributed,
      amountsExact: mapped.categories.every((c) => Number.isInteger(Math.round(c.amount * unit)) && Math.abs(c.amount * unit - Math.round(c.amount * unit)) < 1e-6),
      categoriesMatchLines: stored === funded,
      noNaN: mapped.categories.every((c) => Number.isFinite(c.amount)) && Number.isFinite(mapped.fields.incomeOverride ?? 0),
      noLinkDrift: !drift,
    }
    const p = read.profile
    return {
      ok: Object.values(invariants).every(Boolean), status: plan.status, invariants,
      counts: {
        incomes: p.incomes?.length ?? 0, accounts: p.accounts?.length ?? 0, cards: p.cards?.length ?? 0, debts: p.debts?.length ?? 0, goals: p.goals?.length ?? 0,
        lines: plan.alloc.lines.length, categories: mapped.categories.length, warnings: plan.warnings.length, questions: plan.questions.length,
      },
    }
  } catch (e) {
    return {
      ok: false, status: 'error', error: e instanceof Error ? e.name : 'Error',
      counts: { incomes: 0, accounts: 0, cards: 0, debts: 0, goals: 0, lines: 0, categories: 0, warnings: 0, questions: 0 },
      invariants: { moneyAddsUp: false, amountsExact: false, categoriesMatchLines: false, noNaN: false, noLinkDrift: false },
    }
  }
}
