// A v3 plan to the stored `BudgetPlan` (document 26, section 3.3). The result is an ordinary plan with ordinary
// categories, so the Budget page, Flow, month close, `planView` and the line sheets read it unchanged; what only v3
// knows goes in `planner` (the `budget_plans.planner` column). Pure: the caller passes ids, names and the app's live
// amounts, and nothing is read from a store or a clock.
import type { BudgetBlock, BudgetLineConfidence, BudgetLinkType, BudgetPlan, BudgetPlanCategory, BudgetPlanIntent, PlannerPlanLine, PlannerPlanMeta } from '@/lib/store/types'
import { unitOf } from './money'
import { ledgerEntryOf } from './ledgerMap'
import { unknownBlocks } from './review/unknown'
import type { Intent, Loose, Plan, PlanLine } from './types'

/** What `planView` reads live for a record, in minor units of the plan currency (the caller converts and rounds). */
export interface LiveAmounts {
  /** Per debt row id: the minimum the app shows for it. */
  debts: ReadonlyMap<string, number>
  /** Per goal id: the monthly draw the app shows for it. */
  goals: ReadonlyMap<string, number>
  /** The total of every subscription, monthly; null = not known. */
  subscriptions: number | null
  /** A card's payment-method id to the debt row that holds its balance (the engine's card line refers to the card). */
  cardDebt?: ReadonlyMap<string, string>
}
const NOTHING: LiveAmounts = { debts: new Map(), goals: new Map(), subscriptions: null }

export interface MapContext {
  newId: () => string
  /** The market the plan was built on: stored whole so the plan can be rebuilt on it. */
  snapshot: { id: string; asOf: string } & Loose
  /** The app's live amounts. Omit when the plan currency is not the base currency: nothing is then linked. */
  live?: LiveAmounts
  /** The name a line is stored under, in the person's language. Defaults to the engine's label. */
  nameOf?: (group: LineGroup) => string
  /** The plan being replaced: a line keeps its category id, so a re-save changes nothing that did not change. */
  prior?: BudgetPlan | null
  /** A plan typed line by line (Blank): no question was skipped, so open questions are not gaps. */
  typedByHand?: boolean
}

/** One stored category's worth of engine lines. */
export interface LineGroup {
  key: string
  block: BudgetBlock
  lines: PlanLine[]
  /** Minor units. */
  want: number
  funded: number
  /** Library key of a spending line or known cost; null for the rest. */
  cat: string | null
  label: string
  /** The record the group plans for, when it is one. */
  ref: string | null
}

const SUBS = 'subscriptions.item'
const sum = (xs: readonly PlanLine[], k: 'want' | 'funded') => xs.reduce((t, l) => t + l[k], 0)

/** Which block a line belongs in, by what it is (kind and tier), never by the suffix of its id. */
export function blockOf(l: PlanLine): BudgetBlock {
  if (l.kind === 'spend') {
    if (l.cat === SUBS) return 'subscriptions'
    // Money sent to family and zakat are commitments to people: paid on a date, never optional.
    if (l.tier === 'owed' || (l.tier === 'needs' && (l.dated || l.need === 'fixed'))) return 'bills'
    return 'everyday'
  }
  switch (l.kind) {
    case 'known': case 'commitment': return 'bills'
    case 'debt_min': case 'debt_extra': case 'debt_flex': return 'debts'
    case 'reserve': return 'safety'
    case 'goal': return 'goals'
    case 'longterm': return 'grow'
    default: return 'everyday'
  }
}

/** The engine's lines gathered into the categories they are stored as: every subscription in one, both reserves in one. */
export function groupLines(plan: Plan): LineGroup[] {
  const out: LineGroup[] = []
  const merged = new Map<string, LineGroup>()
  for (const l of plan.alloc.lines) {
    if (l.want <= 0 && l.funded <= 0) continue
    const block = blockOf(l)
    const key = l.cat === SUBS ? 'subscriptions' : l.kind === 'reserve' ? 'reserve' : l.id
    const one = merged.get(key)
    if (one) { one.lines.push(l); continue }
    const g: LineGroup = { key, block, lines: [l], want: 0, funded: 0, cat: l.cat ?? null, label: l.label, ref: typeof l.ref === 'string' ? l.ref : l.kind === 'spend' ? l.id : null }
    if (key === 'subscriptions' || key === 'reserve') merged.set(key, g)
    out.push(g)
  }
  for (const g of out) { g.want = sum(g.lines, 'want'); g.funded = sum(g.lines, 'funded') }
  return out
}

const INTENT: Record<string, BudgetPlanIntent> = { save: 'saver', debt: 'debt_crusher', goal: 'balanced' }
export const intentOf = (v: Intent | null): BudgetPlanIntent => (v ? INTENT[v] : 'custom')

const dayOf = (iso: unknown) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? Number(iso.slice(8, 10)) : null)
const MERGED_NAME: Record<string, string> = { subscriptions: 'Subscriptions', reserve: 'Safety net' }

export interface MappedPlan {
  /** Plan-level fields to store with the categories. */
  fields: Pick<BudgetPlan, 'status' | 'origin' | 'intent' | 'engineVersion' | 'incomeOverride' | 'rationale' | 'planner'>
  categories: BudgetPlanCategory[]
}

export function toBudgetPlan(plan: Plan, ctx: MapContext): MappedPlan {
  const unit = unitOf(plan.cur)
  const live = ctx.live ?? NOTHING
  const reuse = new Map<string, string>()
  const prior = ctx.prior?.planner?.lines
  if (prior) for (const [id, l] of Object.entries(prior)) if (ctx.prior?.categories.some((c) => c.id === id)) reuse.set(l.key, id)
  const taken = new Set<string>()
  const names = new Set<string>()
  const lines: Record<string, PlannerPlanLine> = {}
  const categories: BudgetPlanCategory[] = []

  const linkOf = (g: LineGroup): { linkType: BudgetLinkType; linkIds: string[] } => {
    const none = { linkType: 'none' as const, linkIds: [] as string[] }
    const first = g.lines[0]
    if (g.key === 'subscriptions') return live.subscriptions !== null && live.subscriptions === g.funded ? { linkType: 'subscriptions', linkIds: [] } : none
    if (g.key === 'reserve') return { linkType: 'emergency', linkIds: [] }
    if ((first.kind === 'debt_min' && first.id === `${first.ref}#min`) || (first.kind === 'debt_flex' && first.id === `${first.ref}#flex`)) {
      const ref = String(first.ref)
      const id = live.cardDebt?.get(ref) ?? (live.debts.has(ref) ? ref : null)
      return id !== null && live.debts.get(id) === g.funded ? { linkType: 'debts', linkIds: [id] } : none
    }
    if (first.kind === 'goal') return live.goals.get(String(first.ref)) === g.funded ? { linkType: 'goal', linkIds: [String(first.ref)] } : none
    return none
  }

  for (const g of groupLines(plan)) {
    const first = g.lines[0]
    const ledger = ledgerEntryOf(g.key === 'subscriptions' ? SUBS : g.cat)
    const known = first.kind === 'known' ? plan.n.irregular?.find((x: Loose) => x.id === first.ref) : null
    const spend = first.kind === 'spend' ? plan.n.lines?.find((x: Loose) => x.id === first.id) : null
    const essential = g.block === 'bills' || g.block === 'everyday' ? (known ? known.essential === true : first.kind === 'commitment' || (first.kind === 'spend' && first.tier !== 'living')) : undefined
    const dueDay = g.block !== 'bills' ? null : known ? dayOf(known.due) : spend?.cadence?.type === 'monthly' && Number.isInteger(spend.cadence.day) ? spend.cadence.day : null
    const { linkType, linkIds } = linkOf(g)
    const estimated = g.lines.some((l) => l.prov?.status === 'estimate')
    const id = reuse.get(g.key) && !taken.has(reuse.get(g.key) as string) ? (reuse.get(g.key) as string) : ctx.newId()
    taken.add(id)
    let name = ctx.nameOf?.(g) ?? MERGED_NAME[g.key] ?? g.label
    for (let n = 2; names.has(name); n++) name = `${MERGED_NAME[g.key] ?? g.label} (${n})`
    names.add(name)
    const savings = g.block === 'safety' || g.block === 'goals' || g.block === 'grow'
    const confidence: BudgetLineConfidence | null = g.lines.some((l) => l.prov) ? (estimated ? 'estimated' : 'high') : null
    categories.push({
      id, name, icon: ledger.icon, amount: g.funded / unit, currency: plan.cur as BudgetPlanCategory['currency'], subcategories: [],
      block: g.block, linkType, linkIds, dueDay, ...(essential === undefined ? {} : { essential }), ...(savings ? { isSavings: true } : {}),
      rationale: null, confidence, expenseCategories: savings ? [] : ledger.categories,
    })
    lines[id] = {
      key: g.key, lineIds: g.lines.map((l) => l.id), tiers: [...new Set(g.lines.map((l) => l.tier))], want: g.want, record: g.ref,
      params: { label: g.label, kind: first.kind, cat: g.cat, due: known?.due ?? null },
    }
  }

  const unknown = ctx.typedByHand ? [] : unknownBlocks(plan.questions ?? [])
  // Plain JSON, as the column holds it: a value that is `undefined` here must not make a stored copy differ from this one.
  const planner: PlannerPlanMeta = JSON.parse(JSON.stringify({
    v: 1, engine: plan.meta.engine, policy: plan.meta.policy,
    snapshot: { id: ctx.snapshot.id, asOf: ctx.snapshot.asOf, snap: ctx.snapshot },
    inputHash: plan.meta.inputHash, asOf: plan.meta.asOf, scenario: plan.meta.scenario, intent: plan.meta.intent, status: plan.status,
    missing: plan.verdict.missing ?? [], ...(unknown.length ? { unknownBlocks: unknown } : {}), undistributed: plan.alloc.undistributed, lines,
  }))
  return {
    fields: {
      status: 'draft', origin: 'ai', intent: intentOf(plan.meta.intent), engineVersion: `v3:${plan.meta.engine}`,
      incomeOverride: plan.alloc.income / unit, rationale: null, planner,
    },
    categories,
  }
}
