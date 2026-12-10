// S4: saving a plan (idempotent, draft only), re-opening it (what changed, prices updated) and the snapshot cut. The store
// is the real one, and a saved plan is read back through the production mappers, so a field the sync path loses fails here.
import { beforeEach, describe, expect, test } from 'vitest'
import { assembleBudgetPlan, budgetCategoryToRow, budgetPlanToRow } from '@/lib/supabase/remote/mappers/budgetPlanMapper'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { BudgetPlan } from '@/lib/store/types'
import { AT, STARTS } from '../__fixtures__/appRecords'
import { fromStore } from '../profile/fromStore'
import { reopenPlan } from '../reopen'
import { dropReplacedDrafts, isDerivable, markPlanEdited, MAX_PLANNER_BYTES, savePlannerPlan } from '../savePlan'
import { cutPlannerSnapshot, fxFor } from '../market/snapshot'
import type { Loose, Profile } from '../types'
import { buildOn, cut, NOW, uuid } from './support/plans'
import { buildPlan } from '../engine/plan'
import { POLICY } from '../policy'

const mohamed = () => fromStore(STARTS.mohamed, { at: AT }).profile as Profile
const store = () => useFinanceStore.getState()
const planOf = (id: string) => store().budgetPlans.find((p) => p.id === id)!
const mapCtx = (snapshot: Loose) => ({ newId: uuid, snapshot })
const save = (profile: Profile, planId?: string | null) => {
  const { snapshot, plan } = buildOn(profile)
  return { snapshot, plan, result: savePlannerPlan(store(), plan, mapCtx(snapshot), { name: 'My plan', planId }) }
}
/** The plan as the server would hand it back after a sync (production mappers, JSON in between). */
const syncRoundTrip = (p: BudgetPlan): BudgetPlan => {
  const stamp = { created_at: p.createdAt, updated_at: p.createdAt, deleted_at: null }
  return assembleBudgetPlan({
    plan: JSON.parse(JSON.stringify({ ...budgetPlanToRow(p, 'u'), ...stamp, household: null, buddgy_flow: null, buddgy_guided_complete: false })),
    categories: JSON.parse(JSON.stringify(p.categories.map((c, i) => ({ ...budgetCategoryToRow(c, p.id, 'u', i, 'EGP'), ...stamp })))),
    subcategories: [],
  })
}

beforeEach(() => useFinanceStore.setState({ budgetPlans: [], activeBudgetPlanId: null }))

describe('saving', () => {
  test('creates one draft with the planner provenance, and does not take over as the active plan', () => {
    const { result, plan } = save(mohamed())
    expect(result).toMatchObject({ ok: true, wrote: true })
    const p = store().budgetPlans
    expect(p).toHaveLength(1)
    expect(p[0]).toMatchObject({ status: 'draft', origin: 'ai', engineVersion: `v3:${plan.meta.engine}`, rationale: null })
    expect(p[0].planner?.inputHash).toBe(plan.meta.inputHash)
    expect(p[0].planner?.snapshot.id).toBe(plan.meta.snapshot)
    expect(store().activeBudgetPlanId).toBeNull()
  })

  test('saving the same plan again writes nothing: same plan object, same edit time', () => {
    const first = save(mohamed())
    if (!first.result.ok) throw new Error('save failed')
    const before = planOf(first.result.planId)
    const again = savePlannerPlan(store(), first.plan, mapCtx(first.snapshot), { name: 'My plan', planId: first.result.planId })
    expect(again).toEqual({ ok: true, planId: first.result.planId, wrote: false })
    expect(planOf(first.result.planId)).toBe(before)
    expect(store().budgetPlans).toHaveLength(1)
  })

  test('still writes nothing once the plan has been through a sync round trip', () => {
    const first = save(mohamed())
    if (!first.result.ok) throw new Error('save failed')
    useFinanceStore.setState({ budgetPlans: [syncRoundTrip(planOf(first.result.planId))] })
    const before = planOf(first.result.planId)
    const again = savePlannerPlan(store(), first.plan, mapCtx(first.snapshot), { name: 'My plan', planId: first.result.planId })
    expect(again).toMatchObject({ ok: true, wrote: false })
    expect(planOf(first.result.planId)).toBe(before)
  })

  test('a changed plan updates the same draft and keeps the ids of the lines that stayed', () => {
    const first = save(mohamed())
    if (!first.result.ok) throw new Error('save failed')
    const idsBefore = new Map(planOf(first.result.planId).categories.map((c) => [c.name, c.id]))
    const richer: Profile = { ...mohamed(), incomes: [{ ...(mohamed().incomes as Loose[])[0], value: { amt: 40000, cur: 'EGP' } }] }
    const next = save(richer, first.result.planId)
    expect(next.result).toMatchObject({ ok: true, planId: first.result.planId, wrote: true })
    expect(store().budgetPlans).toHaveLength(1)
    const after = planOf(first.result.planId)
    expect(after.incomeOverride).toBe(40000)
    for (const c of after.categories) if (idsBefore.has(c.name)) expect(c.id).toBe(idsBefore.get(c.name))
    expect(Object.keys(after.planner!.lines).sort()).toEqual(after.categories.map((c) => c.id).sort())
  })

  test('never overwrites a plan that is no longer a draft, or one the person edited', () => {
    const first = save(mohamed())
    if (!first.result.ok) throw new Error('save failed')
    const id = first.result.planId
    markPlanEdited(store(), id)
    expect(planOf(id).planner?.edited).toBe(true)
    expect(isDerivable(planOf(id))).toBe(false)
    expect(savePlannerPlan(store(), first.plan, mapCtx(first.snapshot), { name: 'x', planId: id })).toEqual({ ok: false, reason: 'blocked', planId: id })
    useFinanceStore.setState({ budgetPlans: [{ ...planOf(id), status: 'ready', planner: { ...planOf(id).planner!, edited: false } }] })
    expect(savePlannerPlan(store(), first.plan, mapCtx(first.snapshot), { name: 'x', planId: id })).toMatchObject({ ok: false, reason: 'blocked' })
    expect(planOf(id).status).toBe('ready')
  })

  test('refuses a provenance over the column limit instead of letting the server reject the whole plan', () => {
    const { snapshot, plan } = buildOn(mohamed())
    const fat = { ...snapshot, fx: Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`X${i}`, { perUnit: 1.5, asOf: '2026-12-01', src: 'x'.repeat(80) }])) }
    expect(savePlannerPlan(store(), plan, mapCtx(fat), { name: 'x' })).toEqual({ ok: false, reason: 'too_big', planId: null })
    expect(store().budgetPlans).toHaveLength(0)
    expect(MAX_PLANNER_BYTES).toBe(32768)
  })
})

describe('re-opening', () => {
  const saved = (profile = mohamed()) => {
    const s = save(profile)
    if (!s.result.ok) throw new Error('save failed')
    return { ...s, stored: syncRoundTrip(planOf(s.result.planId)) }
  }

  test('the same records and answers rebuild to the same hash and say nothing changed', () => {
    const { plan, stored } = saved()
    const r = reopenPlan(stored, { profile: mohamed(), market: null })
    if (r.state === 'not_derivable') throw new Error('should derive')
    expect(r.next.meta.inputHash).toBe(plan.meta.inputHash)
    expect(r).toMatchObject({ state: 'unchanged', inputsMoved: false, changes: [], status: null, income: null, prices: null })
  })

  test('expert review: a plan saved under the old rules comes back changed, names the rule change, and the stored plan stays', () => {
    // Built as p0.4 built it: no goal rises by default, varying income adds 2 months.
    const snapshot = cut(mohamed())
    const oldRules = { version: 'p0.4', indexDefaultMonths: 9999, reserveMonths: { ...POLICY.reserveMonths, variableIncome: 2 } }
    const plan = buildPlan(mohamed(), snapshot, { asOf: NOW, sensitivity: false, options: false, policy: oldRules })
    const res = savePlannerPlan(store(), plan, mapCtx(snapshot), { name: 'My plan' })
    if (!res.ok) throw new Error('save failed')
    const stored = syncRoundTrip(planOf(res.planId))
    const before = JSON.stringify(stored)
    const r = reopenPlan(stored, { profile: mohamed(), market: null })
    if (r.state === 'not_derivable') throw new Error('should derive')
    expect(r.rules).toEqual({ before: 'p0.4', after: 'p0.5' })
    expect(r.state).toBe('changed')
    // Dahab's price question is unanswered and the trip is 7 months away: listed as a change, not applied.
    expect(r.changes.some((c) => c.kind === 'changed' && /dahab/i.test(c.key + c.label))).toBe(true)
    expect(JSON.stringify(stored)).toBe(before)
    expect(reopenPlan(saved().stored, { profile: mohamed(), market: null })).toMatchObject({ rules: null })
  })

  test('a changed income is shown as a change, never applied silently', () => {
    const { stored } = saved()
    const richer: Profile = { ...mohamed(), incomes: [{ ...(mohamed().incomes as Loose[])[0], value: { amt: 40000, cur: 'EGP' } }] }
    const r = reopenPlan(stored, { profile: richer, market: null })
    if (r.state === 'not_derivable') throw new Error('should derive')
    expect(r).toMatchObject({ state: 'changed', inputsMoved: true, income: { before: 3200000, after: 4000000 } })
    expect(stored.incomeOverride).toBe(32000)
  })

  test('a new debt is an added line; a removed one is a removed line', () => {
    const { stored } = saved()
    const withLoan: Profile = {
      ...mohamed(),
      debts: [...((mohamed().debts as Loose[]) ?? []), { id: 'debt.car', label: 'Car loan', creditor: 'Bank', kind: 'bank_loan', value: { amt: 50000, cur: 'EGP' }, payment: { amt: 2500, cur: 'EGP' }, cadence: { type: 'monthly', day: 10 }, prov: { source: 'app', status: 'confirmed', at: AT } }],
    }
    const added = reopenPlan(stored, { profile: withLoan, market: null })
    if (added.state === 'not_derivable') throw new Error('should derive')
    expect(added.state).toBe('changed')
    expect(added.changes.find((c) => c.key === 'debt.car#min')).toMatchObject({ kind: 'added', before: null, after: { want: 250000, funded: 250000 } })
    const none = reopenPlan(stored, { profile: { ...mohamed(), debts: [] }, market: null })
    if (none.state === 'not_derivable') throw new Error('should derive')
    expect(none.changes.find((c) => c.key === 'debt.valu#min')).toMatchObject({ kind: 'removed', after: null })
  })

  test('a plan the person edited, or one the planner did not make, is not re-derived', () => {
    const { stored } = saved()
    expect(reopenPlan({ ...stored, planner: { ...stored.planner!, edited: true } }, { profile: mohamed(), market: null })).toEqual({ state: 'not_derivable', reason: 'edited' })
    expect(reopenPlan({ ...stored, planner: null }, { profile: mohamed(), market: null })).toEqual({ state: 'not_derivable', reason: 'not_planner' })
  })

  test('prices: a material move shows "Prices updated"; a small one, or the same market, shows nothing', () => {
    const usd: Profile = { ...mohamed(), incomes: [{ id: 'inc.usd', label: 'Remote pay', value: { amt: 1000, cur: 'USD' }, cadence: { type: 'monthly', day: 25 }, net: true, prov: { source: 'app', status: 'confirmed', at: AT } }] }
    const market = (rate: number) => cut(usd, { rates: { USD_EGP: rate }, ratesFetchedOn: '2026-12-01' })
    const s = save(usd)
    // The saved plan was built on the held rates; rebuild the stored plan on an app rate instead.
    const built = buildOn(usd, { rates: { USD_EGP: 52 }, ratesFetchedOn: '2026-12-01' })
    useFinanceStore.setState({ budgetPlans: [] })
    const r0 = savePlannerPlan(store(), built.plan, mapCtx(built.snapshot), { name: 'USD plan' })
    if (!r0.ok || !s.result.ok) throw new Error('save failed')
    const stored = syncRoundTrip(planOf(r0.planId))
    expect(reopenPlan(stored, { profile: usd, market: market(52) })).toMatchObject({ prices: null })
    expect(reopenPlan(stored, { profile: usd, market: market(52.1) })).toMatchObject({ prices: null })
    const moved = reopenPlan(stored, { profile: usd, market: market(57) })
    if (moved.state === 'not_derivable') throw new Error('should derive')
    expect(moved.prices).toMatchObject({ material: true, was: built.snapshot.id })
    expect(moved.prices!.effects.length).toBeGreaterThan(0)
    // The stored plan did not move.
    expect(moved.next.meta.snapshot).toBe(built.snapshot.id)
    expect(stored.incomeOverride).toBe(built.plan.alloc.income / 100)
  })
})

describe('the snapshot cut', () => {
  const base = { base: 'EGP', now: '2026-12-01', rates: { USD_EGP: 54.5 } as Record<string, number>, ratesFetchedOn: '2026-12-01' as string | null }
  test('a fresh app rate inside the band is used', () => {
    expect(fxFor('USD', base)).toMatchObject({ perUnit: 54.5, src: 'app rates', asOf: '2026-12-01' })
  })
  test('an old fetch, a jump beyond the band, or no fetch at all falls back to the held rate and says why', () => {
    expect(fxFor('USD', { ...base, ratesFetchedOn: '2026-11-25' })).toMatchObject({ held: true, stale: { reasons: [expect.stringContaining('older')] } })
    expect(fxFor('USD', { ...base, rates: { USD_EGP: 70 } })).toMatchObject({ held: true, stale: { reasons: [expect.stringContaining('moved')] } })
    expect(fxFor('USD', { ...base, ratesFetchedOn: null })).toMatchObject({ held: true })
    expect(fxFor('USD', { ...base, ratesFetchedOn: null })).not.toHaveProperty('stale')
  })
  test('a currency with no rate anywhere has no row (the engine reports it, it never guesses)', () => {
    expect(fxFor('ZZZ', base)).toBeNull()
  })
  test('rates are rebased on the plan currency', () => {
    const kwd = fxFor('USD', { base: 'KWD', now: '2026-12-01', rates: null, ratesFetchedOn: null })!
    expect(kwd.perUnit).toBeGreaterThan(0.2)
    expect(kwd.perUnit).toBeLessThan(0.4)
  })
  test('the id follows the content: same market, same id; a different rate or gold price, a different id', () => {
    const i = { base: 'EGP', country: 'EG', now: '2026-12-01', currencies: ['EGP', 'USD'], rates: { USD_EGP: 54.5 }, ratesFetchedOn: '2026-12-01', goldPerGram24k: 6600, goldFetchedOn: '2026-12-01' }
    const a = cutPlannerSnapshot(i)
    expect(cutPlannerSnapshot({ ...i })).toEqual(a)
    expect(cutPlannerSnapshot({ ...i, rates: { USD_EGP: 54.6 } }).id).not.toBe(a.id)
    expect(cutPlannerSnapshot({ ...i, goldPerGram24k: 6700 }).id).not.toBe(a.id)
    expect(a.id.startsWith('EG-2026-12-01-')).toBe(true)
  })
  test('gold: the app price when fresh, the pack when not, nothing when the pack is in another currency', () => {
    const i = { base: 'EGP', country: 'EG', now: '2026-12-01', currencies: ['EGP'], rates: null, ratesFetchedOn: null, goldPerGram24k: 6660, goldFetchedOn: '2026-12-01' }
    expect(cutPlannerSnapshot(i).gold).toMatchObject({ perGram24k: 6660, src: 'app price table', local21k: { price: 5833.33 } })
    expect(cutPlannerSnapshot({ ...i, goldFetchedOn: '2026-11-20' }).gold).toMatchObject({ local21k: { indicative: true } })
    expect(cutPlannerSnapshot({ ...i, base: 'USD', goldPerGram24k: null, goldFetchedOn: null }).gold).toBeNull()
  })
  test('only the currencies asked for are cut, so a stored snapshot stays small', () => {
    const s = cutPlannerSnapshot({ base: 'EGP', country: 'EG', now: '2026-12-01', currencies: ['EGP', 'USD', 'EUR'], rates: null, ratesFetchedOn: null, goldPerGram24k: null, goldFetchedOn: null })
    expect(Object.keys(s.fx)).toEqual(['EUR', 'USD'])
    expect(JSON.stringify(s).length).toBeLessThan(3000)
  })
})

// iOS round 9: "Build it yourself" under an active plan makes a draft of its own and every later save writes that draft.
describe('a blank build under an active plan', () => {
  test('a new draft, never the active plan', () => {
    const first = save(mohamed()).result
    if (!first.ok) throw new Error('save failed')
    useFinanceStore.getState().updateBudgetPlan(first.planId, { status: 'ready' })
    useFinanceStore.setState({ activeBudgetPlanId: first.planId })
    const before = JSON.stringify(planOf(first.planId))
    const blank = save(mohamed(), null).result
    if (!blank.ok) throw new Error('blank save failed')
    expect(blank.planId).not.toBe(first.planId)
    expect(planOf(blank.planId).status).toBe('draft')
    expect(save(mohamed(), blank.planId).result).toMatchObject({ ok: true, planId: blank.planId })
    expect(store().budgetPlans).toHaveLength(2)
    expect(JSON.stringify(planOf(first.planId))).toBe(before)
    expect(store().activeBudgetPlanId).toBe(first.planId)
  })
})

describe('an older draft of the same name (Android round 6: Active + Draft + Ready after approving)', () => {
  test('approving a run drops the untouched planner drafts of its name, and nothing else', () => {
    const old = save(mohamed())
    const manual = store().addBudgetPlan('My plan', { status: 'draft', origin: 'manual' })
    const otherName = savePlannerPlan(store(), old.plan, mapCtx(old.snapshot), { name: 'Other plan' })
    const edited = save(mohamed())
    const fresh = save(mohamed())
    if (!old.result.ok || !fresh.result.ok || !otherName.ok || !edited.result.ok) throw new Error('save failed')
    markPlanEdited(store(), edited.result.planId)
    dropReplacedDrafts(store(), fresh.result.planId)
    const ids = store().budgetPlans.map((p) => p.id)
    expect(ids).not.toContain(old.result.planId)
    expect(ids.sort()).toEqual([fresh.result.planId, manual, otherName.planId, edited.result.planId].sort())
  })
})
