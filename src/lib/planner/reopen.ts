// Re-opening a stored v3 plan: what changed since it was built (document 26, sections 3.3 and 3.4). The plan is rebuilt
// on the market it was built on (stored whole in `planner.snapshot`) and on its own day, from the person's records and
// answers as they are now, so any difference is the person's own: a balance, a debt, an answer. A move of prices is a
// separate notice (D35), computed between the stored market and today's. Nothing is written and nothing is recalculated
// silently: the stored plan stays as it is until the person asks for the new one.
import type { BudgetPlan, PlannerPlanMeta } from '@/lib/store/types'
import { buildPlan, pricesUpdated } from './engine/plan'
import { unitOf } from './money'
import { groupLines } from './toBudgetPlan'
import type { Loose, Plan, Profile, Snapshot } from './types'

export interface LineAmounts { want: number; funded: number }
export interface LineChange { key: string; label: string; kind: 'added' | 'removed' | 'changed'; before: LineAmounts | null; after: LineAmounts | null }

export type Reopen =
  /** Not a v3 plan, or one the person changed after approval: nothing to re-derive; offer a new build. */
  | { state: 'not_derivable'; reason: 'not_planner' | 'edited' }
  | {
      state: 'unchanged' | 'changed'
      /** Any input differs from the one the plan was built on (a balance moved, an answer changed), shown or not. */
      inputsMoved: boolean
      /** The plan rules changed since it was built (POLICY.version), so a moved line may be the rules, not the person. */
      rules: { before: string; after: string } | null
      changes: LineChange[]
      status: { before: string; after: string } | null
      /** The income the plan is built on, minor units of the plan currency. */
      income: { before: number; after: number } | null
      /** "Prices updated": only when it is material (D35) or inflation left the plan's range. */
      prices: Loose | null
      /** The plan as it would be built now, on the stored market. */
      next: Plan
    }

export interface ReopenInput {
  /** The records and answers as they are now, read with `at` = the stored plan's day (`fromStore`). */
  profile: Profile
  /** Today's cut of the market; null = no check on prices. */
  market: Snapshot | null
}

export function reopenPlan(stored: BudgetPlan, input: ReopenInput): Reopen {
  const meta: PlannerPlanMeta | null | undefined = stored.planner
  if (!meta) return { state: 'not_derivable', reason: 'not_planner' }
  if (meta.edited) return { state: 'not_derivable', reason: 'edited' }
  const snap = meta.snapshot.snap as unknown as Snapshot
  const next = buildPlan(input.profile, snap, { asOf: meta.asOf, scenario: meta.scenario, sensitivity: false, options: false })
  const unit = unitOf(next.cur)

  const before = new Map<string, LineAmounts & { label: string }>()
  for (const [id, l] of Object.entries(meta.lines)) {
    const c = stored.categories.find((x) => x.id === id)
    if (c) before.set(l.key, { want: l.want, funded: Math.round(c.amount * unit), label: String(l.params.label ?? l.key) })
  }
  const after = new Map(groupLines(next).map((g) => [g.key, { want: g.want, funded: g.funded, label: g.label }]))
  const changes: LineChange[] = []
  for (const key of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    const b = before.get(key) ?? null
    const a = after.get(key) ?? null
    if (b && a && b.want === a.want && b.funded === a.funded) continue
    changes.push({ key, label: (a ?? b)!.label, kind: !b ? 'added' : !a ? 'removed' : 'changed', before: b && { want: b.want, funded: b.funded }, after: a && { want: a.want, funded: a.funded } })
  }
  const status = meta.status !== next.status ? { before: meta.status, after: next.status } : null
  const was = Math.round((stored.incomeOverride ?? 0) * unit)
  const income = was !== next.alloc.income ? { before: was, after: next.alloc.income } : null

  const prices = input.market && input.market.id !== snap.id ? pricesUpdated(input.profile, snap, input.market, { scenario: meta.scenario, asOf: meta.asOf }) : null
  const shown = prices && (prices.material || prices.replanPrompt) ? prices : null
  const moved = next.meta.inputHash !== meta.inputHash
  const rules = meta.policy !== next.meta.policy ? { before: meta.policy, after: next.meta.policy } : null
  return { state: changes.length || status || income ? 'changed' : 'unchanged', inputsMoved: moved, rules, changes, status, income, prices: shown, next }
}
