/**
 * QA campaign 2026-11-30, round 5 (W2+W3): answer-level fuzzing. Seeded random walks through the real flow (nextQuestion,
 * screenNodes, applyScreen, as enumerate.qa.test.ts walks it), for every intent x known-data variant x amount band x country.
 * Each finished walk goes through the same path StudioPage takes: applyAnswers(planRecords(...)) -> buildPlan -> AI refine
 * stub (none, or a malicious +-30% response) -> repairDraft, and the result is checked against invariants.
 *
 * Pure: no store, no network, no clock. Seeds are fixed (SEED_BASE + intent x 100003 + walk index). Walk i takes grid cell
 * i mod 288 (6 known variants x 6 countries x 8 bands), so the default QA_FUZZ_N=300 covers every cell for every intent.
 * Violations are collected, never masked: the last test prints up to 50 `QA_FUZZ {seed, intent, cell, answers, violation}`
 * lines (distinct rules first), one `QA_FUZZ_SUMMARY` line with the count per rule, and fails while any remain.
 */
import { describe, expect, it } from 'vitest'
import { applyRefinement, lineKey } from '@/lib/budget/budgetAi'
import { buildPlan } from '@/lib/budget/engine'
import type { BudgetFacts, DraftLine, PlanDraft } from '@/lib/budget/facts'
import { draftContext, planRecords } from '@/lib/budget/studioPreview'
import { repairDraft, type ValidationResult } from '@/lib/budget/validate'
import type { Currency } from '@/lib/store/types'
import { get } from './derive'
import { applyScreen, createFlow, flowReadiness, nextQuestion, screenNodes, type ScreenAnswer } from './flow'
import { knownFromStore } from './known'
import { NODES } from './nodes'
import { applyAnswers } from './toFacts'
import type { FlowIntent, FlowNode, FlowState, FlowValue } from './types'

type Answers = Record<string, FlowValue>
type Band = 'zero' | 'tiny' | 'low' | 'median' | 'high' | 'absurd' | 'decimals' | 'mixed'
type KnownVariant = 'none' | 'income' | 'bills' | 'debts' | 'goals' | 'all'
interface Country { country: string | null; currency: Currency; median: number }
interface Cell { known: KnownVariant; country: string | null; currency: Currency; band: Band }
interface Violation { rule: string; detail: string }
interface Failure extends Violation { seed: number; intent: FlowIntent; cell: Cell; answers: Answers; skipped: string[] }

const INTENTS: FlowIntent[] = ['save', 'goal', 'debt', 'mixed']
const KNOWN: KnownVariant[] = ['none', 'income', 'bills', 'debts', 'goals', 'all']
const BANDS: Band[] = ['zero', 'tiny', 'low', 'median', 'high', 'absurd', 'decimals', 'mixed']
/** Placeholder medians (engine.invariants.qa.test.ts uses the same); Other is tried with each currency. */
const COUNTRIES: Country[] = [
  { country: 'EG', currency: 'EGP', median: 18000 },
  { country: 'AE', currency: 'AED', median: 12000 },
  { country: 'SA', currency: 'SAR', median: 10000 },
  { country: null, currency: 'EGP', median: 18000 },
  { country: null, currency: 'AED', median: 12000 },
  { country: null, currency: 'SAR', median: 10000 },
]
const GRID = KNOWN.length * COUNTRIES.length * BANDS.length
const N = Number(process.env.QA_FUZZ_N ?? 300)
const SEED_BASE = 20261130
const MAX_SCREENS = 80
const MAX_PRINT = 50
const P_SKIP = 0.2
const P_DECLINE = 0.3

function rng(seed: number) {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
const pickOf = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]
const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0)
const total = (lines: readonly DraftLine[]) => sum(lines.map((l) => l.amount))
const tolerance = (income: number) => Math.max(1, income * 0.002)

function cellOf(i: number): Cell {
  const g = i % GRID
  const c = COUNTRIES[Math.floor(g / KNOWN.length) % COUNTRIES.length]
  return { known: KNOWN[g % KNOWN.length], country: c.country, currency: c.currency, band: BANDS[Math.floor(g / (KNOWN.length * COUNTRIES.length))] }
}
const countryOf = (cell: Cell) => COUNTRIES.find((c) => c.country === cell.country && c.currency === cell.currency) as Country

/** What the app holds before the run, per variant, in the shape the store adapter produces. */
function baseFacts(cell: Cell): BudgetFacts {
  const m = countryOf(cell).median
  const has = (k: KnownVariant) => cell.known === k || cell.known === 'all'
  return {
    baseCurrency: cell.currency, country: cell.country, monthlyIncome: has('income') ? m : 0, incomeStability: 'fixed', incomeFloor: null, household: 'solo', dependents: 0,
    supportsOthers: false, housing: null, rent: null, rentIncludesUtilities: false, lifestyle: 'balanced', foodFrequency: null, transportMode: null, hasCar: false,
    bills: has('bills')
      ? [
          { name: 'Internet', amount: Math.round(m * 0.02), dueDay: 10, icon: 'wifi', essential: true, expenseCategories: ['Bills'] },
          { name: 'Phone plan', amount: Math.round(m * 0.01), dueDay: null, icon: 'phone', essential: true },
        ]
      : [],
    subscriptionsMonthly: has('bills') ? Math.round(m * 0.01) : 0,
    subscriptionCount: has('bills') ? 2 : 0,
    debts: has('debts')
      ? [
          { id: 'acct-card', name: 'Visa card', kind: 'credit_card', balance: m * 2, minimum: Math.round(m * 0.1), apr: 30 },
          { id: 'acct-loan', name: 'Bank loan', kind: 'loan', balance: m * 5, minimum: Math.round(m * 0.15), apr: 12 },
        ]
      : [],
    goals: has('goals') ? [{ id: 'acct-goal', name: 'Trip fund', monthly: Math.round(m * 0.05), targetAmount: m, saved: 0, targetDate: null, priority: 1, icon: 'plane' }] : [],
    liquidSavings: 0, essentialsMonthly: null, emergencyTargetMonths: 3, zakatMonthly: 0, averages: {}, priorities: [], securityLean: 50, investInterest: false,
  }
}

/** An amount in the walk's band. Income stays at 1 or more (the screen asks for a take-home amount); every other amount may be 0. */
function amountFor(x: FlowNode, s: FlowState, r: () => number, band: Band, median: number): number {
  const b = band === 'mixed' ? pickOf(r, BANDS.filter((k) => k !== 'mixed')) : band
  const isIncome = x.id === 'income'
  const ref = isIncome ? median : Number(get(s, 'income')) || median
  switch (b) {
    case 'zero': return isIncome ? 1 : 0
    case 'tiny': return 1 + Math.floor(r() * 9)
    case 'low': return Math.round(ref * (isIncome ? 0.3 : 0.05))
    case 'median': return Math.round(ref * (isIncome ? 1 : 0.3))
    case 'high': return Math.round(ref * (isIncome ? 4 : 1.2))
    case 'absurd': return 1e9
    default: return Math.floor(ref * (isIncome ? 0.5 + r() : r() * 0.5)) + 0.37
  }
}

function sample(x: FlowNode, s: FlowState, r: () => number, cell: Cell): FlowValue | 'skip' {
  if (x.skippable && r() < P_SKIP) return 'skip'
  switch (x.control) {
    case 'confirm':
      return r() >= P_DECLINE
    case 'toggle':
      return r() > 0.5
    case 'chips':
      return pickOf(r, x.opts ?? [])
    case 'multi': {
      const pool = [...(x.opts ?? [])]
      const cap = Math.min(x.max ?? 3, pool.length)
      const min = x.id === 'debtKinds' ? 1 : 0
      const k = min + Math.floor(r() * (cap - min + 1))
      const out: string[] = []
      for (let i = 0; i < k && pool.length > 0; i++) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0])
      return out
    }
    case 'stepper':
    case 'slider': {
      const lo = x.min ?? 0
      const hi = x.max ?? 100
      return pickOf(r, [lo, Math.round((lo + hi) / 2), hi])
    }
    case 'amount':
      return amountFor(x, s, r, cell.band, countryOf(cell).median)
  }
}

/** Fills one screen top to bottom, revealing fields as the parent gets a value (same as enumerate.qa.test.ts). */
function completeScreen(s: FlowState, head: FlowNode, pick: (x: FlowNode) => FlowValue | 'skip'): ScreenAnswer[] {
  const values: Answers = {}
  const skips: string[] = []
  let nodes = screenNodes(s, head, values, skips)
  for (let guard = 0; guard < 16; guard++) {
    const open = nodes.find((x) => !(x.id in values) && !skips.includes(x.id))
    if (!open) break
    const v = pick(open)
    if (v === 'skip') skips.push(open.id)
    else values[open.id] = v
    nodes = screenNodes(s, head, values, skips)
  }
  return nodes.flatMap((x): ScreenAnswer[] => (skips.includes(x.id) ? [{ id: x.id, skip: true }] : x.id in values ? [{ id: x.id, value: values[x.id] }] : []))
}

function walk(start: FlowState, r: () => number, cell: Cell): { s: FlowState; done: boolean; problems: string[] } {
  let s = start
  const asked = new Set<string>()
  const problems: string[] = []
  for (let i = 0; i < MAX_SCREENS; i++) {
    const head = nextQuestion(s)
    if (!head) return { s, done: true, problems }
    const answers = completeScreen(s, head, (x) => sample(x, s, r, cell))
    if (answers.length === 0) return { s, done: false, problems: [...problems, `empty screen at ${head.id}`] }
    for (const a of answers) {
      if (asked.has(a.id)) problems.push(`${a.id} asked twice`)
      asked.add(a.id)
    }
    s = applyScreen(s, answers)
  }
  return { s, done: false, problems: [...problems, 'did not terminate'] }
}

/** A model response that moves every line 30% or more, alternating up and down, past the 25% band (budgetAi.ts:132). */
function wildRefinement(d: PlanDraft) {
  return {
    reasons: ['a', 'b', 'c'],
    risks: d.risks.slice(0, 3),
    lines: d.lines.map((l, i) => ({ key: lineKey(l), amount: i % 2 === 0 ? Math.ceil(l.amount * 1.3) + 1 : Math.floor(l.amount * 0.7) - 1, rationale: 'mocked', confidence: 'estimated' })),
  }
}

const named = (d: PlanDraft, block: DraftLine['block'], name: string) => d.lines.find((l) => l.block === block && l.name === name)
const linked = (d: PlanDraft, type: 'debts' | 'goal', id: string) => d.lines.find((l) => l.linkType === type && l.linkIds[0] === id)

/** Obligations carried at face value (engine.ts:93-197). Debt lines are linked: repair resets them to the raw live minimum. */
interface Obligation { label: string; face: number; find: (d: PlanDraft) => DraftLine | undefined; debt: boolean }
function obligations(f: BudgetFacts): Obligation[] {
  const out: Obligation[] = []
  const bill = (name: string, amount: number | null | undefined) => {
    if (amount != null && Math.round(amount) > 0) out.push({ label: `bills:${name}`, face: Math.round(amount), find: (d) => named(d, 'bills', name), debt: false })
  }
  if (f.housing === 'rent' || f.housing === 'own') bill(f.housing === 'own' ? 'Mortgage' : 'Rent', f.rent)
  for (const b of f.bills) bill(b.name, b.amount)
  for (const c of f.extraCommitments ?? []) bill(c.name, c.amount)
  bill('Home upkeep', f.propertyMonthly)
  bill('School', f.schoolMonthly)
  bill('Childcare', f.childcareMonthly)
  bill('Health costs', f.healthMonthly)
  bill('Insurance', f.insuranceMonthly)
  for (const d of f.debts) out.push({ label: `debts:${d.id}`, face: d.minimum, find: (x) => linked(x, 'debts', d.id), debt: true })
  if (f.arrears && f.arrears > 0) out.push({ label: 'debts:Catch up overdue', face: Math.ceil(f.arrears / 3), find: (d) => named(d, 'debts', 'Catch up overdue'), debt: false })
  return out
}

/**
 * Where each answered amount must show up. `shows` says the plan carries it; `when` says the answer is live; `monthly` is what
 * the plan line should carry (presence is required only when it rounds to more than 0). `why` marks an amount that shapes the
 * plan without a line of its own (by design), so it is explained rather than checked.
 */
interface AmountRule { shows?: (d: PlanDraft) => boolean; when?: (a: Answers) => boolean; monthly?: (v: number, a: Answers) => number; why?: string }
const bills = (name: string) => (d: PlanDraft) => !!named(d, 'bills', name)
const FREQ_DIV: Record<string, number> = { monthly: 1, quarterly: 3, yearly: 12 }
const shareOf = (a: Answers) => (a.partnerRole === 'shares' ? Math.min(1, Math.max(0.1, (typeof a.partnerSharePct === 'number' ? a.partnerSharePct : 50) / 100)) : 1)
const debt = (id: string): AmountRule => ({ shows: (d) => !!linked(d, 'debts', id) })
const goalTargetOf = (a: Answers) => Number(a.goalTargetNew ?? a.goalTarget) || 0
const goal1: AmountRule = { shows: (d) => !!linked(d, 'goal', 'answered-goal-1'), when: (a) => goalTargetOf(a) > 0 }
const AMOUNTS: Record<string, AmountRule> = {
  income: { shows: (d) => d.income > 0 },
  lowMonth: { why: 'sizes the income basis for variable pay' },
  rent: { shows: bills('Rent'), when: (a) => a.housing === 'rent', monthly: (v, a) => (v / (FREQ_DIV[String(a.rentFreq ?? 'monthly')] ?? 1)) * shareOf(a) },
  mortgagePayment: { shows: bills('Mortgage'), when: (a) => a.housing === 'own' && a.ownType === 'mortgage', monthly: (v, a) => v * shareOf(a) },
  propertyCosts: { shows: bills('Home upkeep'), monthly: (v, a) => v * shareOf(a) },
  familyContributionAmount: { shows: bills('Household contribution'), when: (a) => a.familyContribution === true },
  schoolFees: { shows: bills('School'), when: (a) => a.youngestChild === 'school' || a.youngestChild === 'teen', monthly: (v, a) => v * shareOf(a) },
  childcare: { shows: bills('Childcare'), when: (a) => a.youngestChild === 'under5', monthly: (v, a) => v * shareOf(a) },
  supportAmount: { shows: bills('Family support'), when: (a) => a.supportsOthers === true },
  healthCost: { shows: bills('Health costs'), when: (a) => a.healthCover === 'partial' || a.healthCover === 'none' },
  chronicAmount: { shows: bills('Health costs'), when: (a) => (a.healthCover === 'partial' || a.healthCover === 'none') && a.chronicMeds === true },
  insurancePremium: { shows: bills('Insurance'), when: (a) => a.lifeInsurance === true },
  // STU-08 fix: when the overlap check says the car payment is one of the listed loans, it is counted once, as that loan
  // (toFacts.ts carSeparate), so a car payment answered earlier in the life module rightly has no line of its own.
  carPayment: { ...debt('answered-car'), when: (a) => a.carOverlap !== 'listed' },
  cardBalance: debt('answered-card'),
  cardMin: debt('answered-card'),
  loanBalance: debt('answered-loan'),
  loanMin: debt('answered-loan'),
  bnplMonthly: debt('answered-bnpl'),
  familyOwed: debt('answered-family'),
  familyMonthly: debt('answered-family'),
  studentBalance: debt('answered-student'),
  studentMin: debt('answered-student'),
  taxOwed: debt('answered-tax'),
  arrears: { shows: (d) => !!named(d, 'debts', 'Catch up overdue'), when: (a) => a.behind === true, monthly: (v) => Math.ceil(v / 3) },
  goalTarget: goal1,
  goalTargetNew: goal1,
  goalSaved: goal1,
  goalMonthly: goal1,
  goal2Target: { shows: (d) => !!linked(d, 'goal', 'answered-goal-2'), when: (a) => a.anotherGoal === true },
  bigSoonAmount: { shows: (d) => !!linked(d, 'goal', 'answered-goal-soon') },
  retirementAmount: { shows: (d) => !!named(d, 'grow', 'Retirement'), when: (a) => a.retirement === 'self' },
  zakatAmount: { shows: (d) => !!named(d, 'grow', 'Zakat'), when: (a) => a.zakatMode === 'yes_amount' },
  annualTotal: { shows: (d) => !!named(d, 'grow', 'Yearly costs'), when: (a) => Array.isArray(a.annualKinds) && a.annualKinds.length > 0, monthly: (v) => v / 12 },
  debtExtra: { why: 'caps the extra payoff, which only takes slack' },
  saveCustom: { why: 'sets the saving target share' },
  savingsOnHand: { why: 'sizes the safety net' },
  investMonthly: { why: 'caps the investing line, offered only with no costly debt and a month saved' },
  extraIncome: { why: 'shown as a possible plan, not counted yet (nodes.ts:140)' },
}
/** Lines the engine trims or skips on the spend basis (engine.ts:328-344), so a missing one is explained there. */
const SPEND_SKIPPED = new Set(['retirementAmount', 'zakatAmount', 'annualTotal'])

function checkLines(where: string, d: PlanDraft, add: (rule: string, detail: string) => void, keyOf: (l: DraftLine) => string) {
  for (const l of d.lines) {
    if (!Number.isFinite(l.amount)) add('non-finite-amount', `${where} ${lineKey(l)}=${l.amount}`)
    else if (l.amount < 0) add('negative-amount', `${where} ${lineKey(l)}=${l.amount}`)
  }
  if (!Number.isFinite(d.income)) add('non-finite-amount', `${where} income=${d.income}`)
  const keys = d.lines.map(keyOf)
  for (const k of new Set(keys)) if (keys.filter((x) => x === k).length > 1) add('duplicate-line-name', `${where} ${k}`)
  const links = d.lines.filter((l) => l.linkType === 'debts' || l.linkType === 'goal').map((l) => `${l.linkType}:${l.linkIds[0]}`)
  for (const k of new Set(links)) if (links.filter((x) => x === k).length > 1) add('duplicate-link', `${where} ${k}`)
}

function checkObligations(where: string, f: BudgetFacts, d: PlanDraft, add: (rule: string, detail: string) => void, cap: number | null) {
  for (const o of obligations(f)) {
    const l = o.find(d)
    if (!l) {
      add('obligation-missing', `${where} ${o.label} face=${o.face}`)
      continue
    }
    // Allowed paths (validate.ts:67-80): a line above 10x income is capped; a linked debt is reset to the raw live minimum.
    const expected = cap === null ? (o.debt ? Math.round(o.face) : o.face) : o.debt ? o.face : Math.min(o.face, cap)
    if (l.amount < expected - 0.5) add('obligation-reduced', `${where} ${o.label} ${l.amount} < ${expected}`)
  }
}

function checkRepaired(where: string, f: BudgetFacts, res: ValidationResult, add: (rule: string, detail: string) => void) {
  if (res.issues.some((i) => i.code === 'noIncome')) return
  const d = res.draft
  checkLines(where, d, add, (l) => l.name.trim().toLowerCase())
  const income = d.income
  const tol = tolerance(income)
  const sumAll = total(d.lines)
  if (res.ok) {
    if (sumAll > income + tol) add('ok-but-over-income', `${where} total=${sumAll} income=${income}`)
    if (Math.abs(sumAll - income) > tol) add('ok-but-unbalanced', `${where} total=${sumAll} income=${income}`)
    const buffer = d.lines.find((l) => l.block === 'grow' && l.name.toLowerCase() === 'buffer')
    if (buffer && Math.abs(buffer.amount - (income - (sumAll - buffer.amount))) > tol) add('buffer-not-income-minus-others', `${where} buffer=${buffer.amount}`)
  }
  checkObligations(where, f, d, add, income * 10)
}

function checkAnswered(a: Answers, engine: PlanDraft, d: PlanDraft, add: (rule: string, detail: string) => void) {
  const spend = engine.basis === 'spend'
  // The waterfall trimmed yearly costs only after the safety net, so with no Safety net and no Buffer there was no room (engine.ts:351-364).
  const noRoom = !named(engine, 'safety', 'Safety net') && !named(engine, 'grow', 'Buffer')
  for (const [id, raw] of Object.entries(a)) {
    const rule = AMOUNTS[id]
    if (!rule || typeof raw !== 'number' || rule.why) continue
    if (rule.when && !rule.when(a)) continue
    const monthly = rule.monthly ? rule.monthly(raw, a) : raw
    if (!(Math.round(monthly) > 0) && id !== 'income') continue
    if (spend && SPEND_SKIPPED.has(id)) continue
    if (id === 'annualTotal' && noRoom) continue
    if (!rule.shows?.(d)) add('answered-amount-missing', `${id}=${raw}`)
  }
}

interface Outcome { failures: Failure[]; digest: string; answers: Answers; skipped: string[] }

function run(intent: FlowIntent, ii: number, i: number): Outcome {
  const seed = SEED_BASE + ii * 100003 + i
  const cell = cellOf(i)
  const vs: Violation[] = []
  const add = (rule: string, detail: string) => vs.push({ rule, detail })
  let state: FlowState = createFlow(intent)
  let digest = ''
  try {
    const base = baseFacts(cell)
    const known = knownFromStore(base, null, cell.known === 'debts' || cell.known === 'all')
    const w = walk(createFlow(intent, known), rng(seed), cell)
    state = w.s
    for (const p of w.problems) add(p === 'did not terminate' ? 'walk-not-terminated' : 'walk-problem', p)
    // STU-02 check: a finished flow must know income and housing before anything is built.
    if (w.done && !flowReadiness(w.s).canBuild) add('build-without-income-or-housing', `income=${String(get(w.s, 'income'))} housing=${String(get(w.s, 'housing'))}`)
    const facts = applyAnswers(planRecords(base, w.s.a), w.s.a, intent)
    const engine = buildPlan(facts)
    checkLines('engine', engine, add, lineKey)
    if (engine.free !== engine.income - total(engine.lines)) add('engine-free-mismatch', `free=${engine.free}`)
    const buffer = named(engine, 'grow', 'Buffer')
    if (buffer && buffer.amount !== engine.income - total(engine.lines.filter((l) => l !== buffer))) add('buffer-not-income-minus-others', `engine buffer=${buffer.amount}`)
    checkObligations('engine', facts, engine, add, null)

    const none = repairDraft(engine, draftContext(facts, engine))
    checkRepaired('repaired', facts, none, add)
    const folded = engine.lines.length > 0 ? applyRefinement(engine, wildRefinement(engine)) ?? engine : engine
    folded.lines.forEach((l, k) => {
      if (l.amount !== engine.lines[k].amount) add('refine-30pct-applied', `${lineKey(l)} ${engine.lines[k].amount} -> ${l.amount}`)
    })
    const wild = repairDraft(folded, draftContext(facts, folded))
    checkRepaired('refined', facts, wild, add)
    checkAnswered(w.s.a, engine, none.draft, add)
    digest = JSON.stringify({ a: w.s.a, skipped: w.s.skipped, known: w.s.known, engine, none: none.draft, wild: wild.draft })
  } catch (e) {
    add('pipeline-threw', e instanceof Error ? `${e.message} ${e.stack?.split('\n')[1]?.trim() ?? ''}` : String(e))
  }
  return { failures: vs.map((v) => ({ ...v, seed, intent, cell, answers: state.a, skipped: state.skipped })), digest, answers: state.a, skipped: state.skipped }
}

const failures: Failure[] = []
const walks = { count: 0, cells: new Set<string>() }

describe('W2/W3 answer-level fuzz: flow -> facts -> engine -> refine -> repair', () => {
  it('every amount question has a line rule or a stated explanation (a gap here is a harness error, not a product bug)', () => {
    const amounts = NODES.filter((x) => x.control === 'amount').map((x) => x.id)
    expect(amounts.filter((id) => !(id in AMOUNTS))).toEqual([])
    expect(Object.keys(AMOUNTS).filter((id) => !amounts.includes(id))).toEqual([])
  })

  it('the grid has every known variant x country x band, and walk index i maps to cell i mod 288', () => {
    expect(GRID).toBe(288)
    const cells = new Set(Array.from({ length: GRID }, (_, i) => JSON.stringify(cellOf(i))))
    expect(cells.size).toBe(GRID)
    expect(cellOf(GRID)).toEqual(cellOf(0))
  })

  for (const [ii, intent] of INTENTS.entries()) {
    it(`${intent}: ${N} seeded walks, deterministic on rerun`, () => {
      for (let i = 0; i < N; i++) {
        const first = run(intent, ii, i)
        const again = run(intent, ii, i)
        walks.count++
        walks.cells.add(`${intent}:${JSON.stringify(cellOf(i))}`)
        failures.push(...first.failures)
        if (first.digest !== again.digest) {
          failures.push({ rule: 'nondeterministic', detail: 'same seed gave a different flow or plan', seed: SEED_BASE + ii * 100003 + i, intent, cell: cellOf(i), answers: first.answers, skipped: first.skipped })
        }
      }
      expect(walks.count).toBeGreaterThan(0)
    }, 600_000)
  }

  it('no invariant is violated (prints QA_FUZZ lines for the runner)', () => {
    const byRule = new Map<string, Failure[]>()
    for (const f of failures) byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f])
    const printed: Failure[] = []
    // Distinct rules first, then round-robin, so one frequent finding cannot fill the report.
    for (let k = 0; printed.length < MAX_PRINT && [...byRule.values()].some((xs) => xs.length > k); k++) {
      for (const xs of byRule.values()) if (xs[k] && printed.length < MAX_PRINT) printed.push(xs[k])
    }
    for (const f of printed) {
      console.log(`QA_FUZZ ${JSON.stringify({ seed: f.seed, intent: f.intent, cell: f.cell, answers: f.answers, skipped: f.skipped, violation: { rule: f.rule, detail: f.detail } })}`)
    }
    const summary = Object.fromEntries([...byRule].map(([rule, xs]) => [rule, xs.length]))
    console.log(`QA_FUZZ_SUMMARY ${JSON.stringify({ walks: walks.count, cells: walks.cells.size, n: N, violations: failures.length, byRule: summary })}`)
    expect(summary).toEqual({})
  })
})
