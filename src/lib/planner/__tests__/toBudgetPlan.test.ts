// S4: the v3 plan to the stored plan (document 26, section 3.3). Fixtures are the engine's own plans over the golden
// profiles; the round trip goes through the production mappers, so a field the write path drops fails here.
import { describe, expect, test } from 'vitest'
import { blockTotals, freeToAssign, planIncome } from '@/lib/budget/blocks'
import { assembleBudgetPlan, budgetCategoryToRow, budgetPlanToRow } from '@/lib/supabase/remote/mappers/budgetPlanMapper'
import type { BudgetPlan, Currency } from '@/lib/store/types'
import { CATS } from '../catalog'
import { unitOf } from '../money'
import { LEDGER } from '../ledgerMap'
import { loadGolden } from '../__fixtures__/golden'
import { estimateJsonbBytes } from '../profile/confirmAnswer'
import { MAX_PLANNER_BYTES } from '../savePlan'
import { groupLines, toBudgetPlan, type LiveAmounts, type MapContext } from '../toBudgetPlan'
import { AT, STARTS } from '../__fixtures__/appRecords'
import { fromStore } from '../profile/fromStore'
import type { Loose, Plan, Profile } from '../types'
import { buildOn, NOW, uuid } from './support/plans'

const ctxOf = (snapshot: Loose, live?: LiveAmounts): MapContext => ({ newId: uuid, snapshot: snapshot as MapContext['snapshot'], live })
const asBudgetPlan = (plan: Plan, categories: BudgetPlan['categories'], fields: Loose): BudgetPlan => ({ id: 'p', name: 'Plan', createdAt: '2026-12-01T00:00:00Z', categories, ...fields })

const golden = loadGolden().cases

describe('every golden case maps to a plan the app reads whole', () => {
  const seen = { blocks: new Set<string>(), links: new Set<string>() }
  test.each(golden.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const { snapshot, plan } = buildOn(c.profile)
    const m = toBudgetPlan(plan, ctxOf(snapshot))
    const unit = unitOf(plan.cur)
    const funded = plan.alloc.lines.reduce((t, l) => t + l.funded, 0)
    // The stored amounts are exactly what the engine funded.
    expect(m.categories.reduce((t, x) => t + Math.round(x.amount * unit), 0)).toBe(funded)
    for (const x of m.categories) expect(Math.abs(x.amount * unit - Math.round(x.amount * unit))).toBeLessThan(1e-6)
    // income = funded + free + undistributed, and the pinned income is the engine's.
    expect(plan.alloc.income).toBe(funded + plan.alloc.free + plan.alloc.undistributed)
    expect(Math.round((m.fields.incomeOverride as number) * unit)).toBe(plan.alloc.income)
    // planView's free money (income less lines) is the engine's free money; money held for ranking is not a line.
    const stored = asBudgetPlan(plan, m.categories, m.fields)
    const free = freeToAssign(planIncome(stored, 0), blockTotals(stored, plan.cur as Currency, {}))
    expect(Math.round(free * 100)).toBe(Math.round(((plan.alloc.free + plan.alloc.undistributed) / unit) * 100))
    if (plan.alloc.undistributed === 0) expect(Math.round(free * 100)).toBe(Math.round((plan.alloc.free / unit) * 100))
    // Every engine line is in exactly one category; only the two merged categories hold several.
    const ids = Object.values(m.fields.planner!.lines).flatMap((l) => l.lineIds)
    expect(ids.sort()).toEqual(plan.alloc.lines.filter((l) => l.want > 0 || l.funded > 0).map((l) => l.id).sort())
    expect(m.categories.filter((x) => x.block === 'subscriptions').length).toBeLessThanOrEqual(1)
    expect(m.categories.filter((x) => x.block === 'safety').length).toBeLessThanOrEqual(1)
    // The stored provenance fits the column.
    expect(estimateJsonbBytes(m.fields.planner)).toBeLessThan(MAX_PLANNER_BYTES)
    expect(m.fields).toMatchObject({ status: 'draft', origin: 'ai', rationale: null, engineVersion: `v3:${plan.meta.engine}` })
    for (const x of m.categories) { seen.blocks.add(x.block!); seen.links.add(x.linkType!) }
  })
  test('every block and the safety link appear somewhere in the corpus; nothing is linked without live amounts', () => {
    expect([...seen.blocks].sort()).toEqual(['bills', 'debts', 'everyday', 'goals', 'grow', 'safety', 'subscriptions'])
    expect([...seen.links].sort()).toEqual(['emergency', 'none'])
  })
})

describe('a line with want but no funding is stored (a shortfall shows what is not covered)', () => {
  test('across the corpus', () => {
    let found = 0
    for (const c of golden.slice(0, 60)) {
      const { snapshot, plan } = buildOn(c.profile)
      const m = toBudgetPlan(plan, ctxOf(snapshot))
      const lines = m.fields.planner!.lines
      for (const [id, l] of Object.entries(lines)) if (l.want > 0 && m.categories.find((x) => x.id === id)!.amount === 0) found++
    }
    expect(found).toBeGreaterThan(0)
  })
})

describe('currencies', () => {
  const profileIn = (cur: string, country: string, amounts: [number, number]): Profile => ({
    planCur: cur, country,
    incomes: [{ id: 'inc.1', label: 'Pay', value: { amt: amounts[0], cur }, cadence: { type: 'monthly', day: 25, next: '2026-12-25' }, net: true, prov: { source: 'app', status: 'confirmed', at: NOW } }],
    spend: [{ id: 'sp.rent', cat: 'housing.rent', label: 'Rent', value: { amt: amounts[1], cur }, cadence: { type: 'monthly', day: 1 }, prov: { source: 'app', status: 'confirmed', at: NOW } }],
  })
  test.each([
    ['KWD', 'KW', [1200.505, 333.333], 3],
    ['JPY', 'JP', [310000, 85333], 0],
    ['EGP', 'EG', [32000.5, 8500.25], 2],
  ] as const)('%s round-trips exactly', (cur, country, amounts, decimals) => {
    const profile = profileIn(cur, country, [...amounts] as [number, number])
    const { snapshot, plan } = buildOn(profile)
    const m = toBudgetPlan(plan, ctxOf(snapshot))
    const rent = m.categories.find((x) => x.name === 'Rent')!
    expect(rent.amount).toBe(amounts[1])
    expect(rent.currency).toBe(cur)
    expect(m.fields.incomeOverride).toBe(amounts[0])
    expect(unitOf(cur)).toBe(10 ** decimals)
    for (const x of m.categories) expect(Math.round(x.amount * unitOf(cur)) / unitOf(cur)).toBe(x.amount)
  })
})

describe('what the library maps to', () => {
  test('every library category has a ledger entry', () => {
    expect(Object.keys(CATS).filter((k) => !LEDGER[k])).toEqual([])
  })
  test('a bill keeps its due day, a known cost its date, a subscription its category', () => {
    const profile = fromStore(STARTS.mohamed, { at: AT }).profile as Profile
    const withBills: Profile = {
      ...profile,
      spend: [
        { id: 'sp.rent', cat: 'housing.rent', label: 'Rent', value: { amt: 6000, cur: 'EGP' }, cadence: { type: 'monthly', day: 5 }, prov: { source: 'question', status: 'confirmed', at: NOW } },
        { id: 'sp.food', cat: 'food.groceries', label: 'Groceries', value: { amt: 4000, cur: 'EGP' }, cadence: { type: 'monthly' }, prov: { source: 'question', status: 'estimate', at: NOW } },
        { id: 'sp.fun', cat: 'leisure.entertainment', label: 'Fun', value: { amt: 800, cur: 'EGP' }, cadence: { type: 'monthly' }, prov: { source: 'question', status: 'confirmed', at: NOW } },
        { id: 'sp.school', cat: 'education.school', label: 'School', value: { amt: 12000, cur: 'EGP' }, cadence: { type: 'annual', month: 9, day: 15 }, prov: { source: 'question', status: 'confirmed', at: NOW } },
        { id: 'sp.support', cat: 'family.support', label: 'Parents', value: { amt: 1500, cur: 'EGP' }, cadence: { type: 'monthly', day: 3 }, prov: { source: 'question', status: 'confirmed', at: NOW } },
        ...(profile.spend ?? []),
      ],
    }
    const { snapshot, plan } = buildOn(withBills)
    const m = toBudgetPlan(plan, ctxOf(snapshot))
    const by = (name: string) => m.categories.find((c) => c.name === name)!
    expect(by('Rent')).toMatchObject({ block: 'bills', dueDay: 5, essential: true, linkType: 'none', expenseCategories: ['Rent'], confidence: 'high' })
    expect(by('Groceries')).toMatchObject({ block: 'everyday', essential: true, expenseCategories: ['Groceries'], confidence: 'estimated' })
    expect(by('Fun')).toMatchObject({ block: 'everyday', essential: false })
    expect(by('Parents')).toMatchObject({ block: 'bills', essential: true, dueDay: 3 })
    const known = m.categories.find((c) => c.block === 'bills' && c.dueDay === 15)
    expect(known).toBeTruthy()
    expect(by('Subscriptions')).toMatchObject({ block: 'subscriptions', linkType: 'none' })
  })
})

describe('links: a line is linked only when the app reads the same amount live', () => {
  const D = uuid()
  const G = uuid()
  const mohamed = JSON.parse(JSON.stringify(STARTS.mohamed).replaceAll('debt.valu', D).replaceAll('goal.dahab', G))
  const profile = fromStore(mohamed, { at: AT }).profile as Profile
  const { snapshot, plan } = buildOn(profile)
  const fundedOf = (id: string) => plan.alloc.lines.find((l) => l.id === id)!.funded
  const live = (over: Partial<LiveAmounts> = {}): LiveAmounts => ({
    debts: new Map([[D, fundedOf(`${D}#min`)]]), goals: new Map([[G, fundedOf(G)]]), subscriptions: fundedOf('sub.netflix'), ...over,
  })

  test('equal live amounts link the debt, the goal and the subscriptions', () => {
    const m = toBudgetPlan(plan, ctxOf(snapshot, live()))
    expect(m.categories.find((c) => c.block === 'debts')).toMatchObject({ linkType: 'debts', linkIds: [D] })
    expect(m.categories.find((c) => c.block === 'goals')).toMatchObject({ linkType: 'goal', linkIds: [G], isSavings: true })
    expect(m.categories.find((c) => c.block === 'subscriptions')).toMatchObject({ linkType: 'subscriptions' })
  })
  test('the goal sheet holds 2,143 a month and the engine funds 2,142.86: not equal, so not linked, and the record is kept', () => {
    const m = toBudgetPlan(plan, ctxOf(snapshot, live({ goals: new Map([[G, 214300]]) })))
    const goal = m.categories.find((c) => c.block === 'goals')!
    expect(goal).toMatchObject({ linkType: 'none', linkIds: [] })
    expect(m.fields.planner!.lines[goal.id].record).toBe(G)
  })
  test('a differing debt minimum or subscriptions total leaves the line unlinked, so no drift on day one', () => {
    const m = toBudgetPlan(plan, ctxOf(snapshot, live({ debts: new Map([[D, 90000]]), subscriptions: 17000 })))
    expect(m.categories.find((c) => c.block === 'debts')).toMatchObject({ linkType: 'none', linkIds: [] })
    expect(m.categories.find((c) => c.block === 'subscriptions')).toMatchObject({ linkType: 'none' })
    expect(m.fields.planner!.lines[m.categories.find((c) => c.block === 'debts')!.id].record).toBe(D)
  })
  test('a card line links the card debt row, not the card', () => {
    const CARD = uuid()
    const ROW = uuid()
    const p: Profile = { ...profile, cards: [{ id: CARD, label: 'Visa', type: 'credit', limit: { amt: 20000, cur: 'EGP' }, balance: { amt: 5000, cur: 'EGP' }, dueDay: 12, payment: { amt: 500, cur: 'EGP' }, prov: { source: 'app', status: 'confirmed', at: NOW } }] }
    const built = buildOn(p)
    const line = built.plan.alloc.lines.find((l) => l.kind === 'debt_min' && l.ref === CARD)
    expect(line).toBeTruthy()
    const m = toBudgetPlan(built.plan, ctxOf(built.snapshot, { debts: new Map([[ROW, line!.funded]]), goals: new Map(), subscriptions: null, cardDebt: new Map([[CARD, ROW]]) }))
    expect(m.categories.find((c) => c.linkType === 'debts')).toMatchObject({ linkIds: [ROW] })
  })
  test('a catch-up line is never linked, even when its funded amount equals the live minimum', () => {
    const line = plan.alloc.lines.find((l) => l.id === `${D}#min`)!
    const caught = { ...plan, alloc: { ...plan.alloc, lines: plan.alloc.lines.map((l) => (l === line ? { ...l, id: `${D}#catchup` } : l)) } } as Plan
    const m = toBudgetPlan(caught, ctxOf(snapshot, live()))
    expect(m.categories.filter((c) => c.linkType === 'debts')).toEqual([])
  })
  test('the links survive the production write path (a non-uuid id would be dropped)', () => {
    const m = toBudgetPlan(plan, ctxOf(snapshot, live()))
    const rows = m.categories.map((c, i) => budgetCategoryToRow(c, 'p', 'u', i, 'EGP'))
    expect(rows.find((r) => r.link_type === 'debts')!.link_ids).toEqual([D])
    expect(rows.find((r) => r.link_type === 'goal')!.link_ids).toEqual([G])
  })
})

describe('stable ids and names', () => {
  test('a re-map over the prior plan keeps every category id', () => {
    const profile = fromStore(STARTS.mohamed, { at: AT }).profile as Profile
    const { snapshot, plan } = buildOn(profile)
    const first = toBudgetPlan(plan, ctxOf(snapshot))
    const prior = asBudgetPlan(plan, first.categories, first.fields)
    const again = toBudgetPlan(plan, { ...ctxOf(snapshot), prior })
    expect(again.categories.map((c) => c.id)).toEqual(first.categories.map((c) => c.id))
    expect(again).toEqual({ fields: first.fields, categories: first.categories })
  })
  test('two lines with one label get two names', () => {
    const profile: Profile = {
      planCur: 'EGP', country: 'EG',
      incomes: [{ id: 'i', label: 'Pay', value: { amt: 20000, cur: 'EGP' }, cadence: { type: 'monthly', day: 25 }, net: true, prov: { source: 'app', status: 'confirmed', at: NOW } }],
      spend: [1, 2].map((n) => ({ id: `s${n}`, cat: 'food.groceries', label: 'Groceries', value: { amt: 1000 * n, cur: 'EGP' }, cadence: { type: 'monthly' }, prov: { source: 'question', status: 'confirmed', at: NOW } })),
    }
    const { snapshot, plan } = buildOn(profile)
    const names = toBudgetPlan(plan, ctxOf(snapshot)).categories.map((c) => c.name)
    expect(new Set(names).size).toBe(names.length)
    expect(groupLines(plan).length).toBe(names.length)
  })
})

describe('the planner column on the production write path', () => {
  test('plan -> rows -> plan keeps planner whole; a plan without one writes null', () => {
    const profile = fromStore(STARTS.mohamed, { at: AT }).profile as Profile
    const { snapshot, plan } = buildOn(profile)
    const m = toBudgetPlan(plan, ctxOf(snapshot))
    const stored = asBudgetPlan(plan, m.categories, m.fields)
    const row = budgetPlanToRow(stored, 'u')
    const stamp = { created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', deleted_at: null }
    const back = assembleBudgetPlan({
      plan: JSON.parse(JSON.stringify({ ...row, ...stamp, household: null, buddgy_flow: null, buddgy_guided_complete: false })),
      categories: m.categories.map((c, i) => ({ ...budgetCategoryToRow(c, 'p', 'u', i, 'EGP'), ...stamp })) as never,
      subcategories: [],
    })
    expect(back.planner).toEqual(m.fields.planner)
    expect(back.incomeOverride).toBe(m.fields.incomeOverride)
    const plain = budgetPlanToRow({ id: 'x', name: 'Plain', categories: [], createdAt: 'c' }, 'u')
    expect('planner' in plain).toBe(true)
    expect(plain.planner).toBeNull()
  })
})
