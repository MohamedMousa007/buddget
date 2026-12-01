/**
 * QA campaign 2026-11-30, workstream W2: walks the Studio question graph through the real reducer (nextQuestion, screenNodes,
 * applyScreen) and checks reachability, options, follow-up triggers, checks firing both ways and every "Not sure".
 * Pure: no store, no network. Prints one `QA_COVERAGE {json}` line. Defects (ids STU-xx, see
 * docs/qa/campaign-2026-11-30-onboarding-budget/discovery/studio-graph.md and lead-verification.md) are pinned with plain
 * assertions on TODAY's wrong value, after precondition asserts, so a setup error fails loudly instead of passing as a
 * reproduced defect. A pin turning red means the behaviour changed: check whether the defect was fixed, then flip it.
 * QA_N (default 20) sets the random walks per intent and profile.
 */
import { describe, expect, it } from 'vitest'
import { buildPlan } from '@/lib/budget/engine'
import type { BudgetFacts } from '@/lib/budget/facts'
import { planRecords } from '@/lib/budget/studioPreview'
import { get, highAprDebt, housingMonthly } from './derive'
import { acceptDescribed, answer, applyScreen, createFlow, flowReadiness, MODULE_ORDER, nextQuestion, screenNodes, worthAsking, type ScreenAnswer } from './flow'
import { NODE_BY_ID, NODES } from './nodes'
import { applyAnswers } from './toFacts'
import type { FlowIntent, FlowNode, FlowState, FlowValue } from './types'

type Known = Record<string, FlowValue>
type Pick = (x: FlowNode, s: FlowState) => FlowValue | 'skip'
interface Witness { s: FlowState; head: FlowNode; values: Record<string, FlowValue>; skips: string[] }
interface Walk { s: FlowState; log: ScreenAnswer[]; done: boolean; problems: string[] }

const INTENTS: FlowIntent[] = ['save', 'goal', 'debt', 'mixed']
const N = Number(process.env.QA_N ?? 20)
const MAX_SCREENS = 80
const CHECKS = NODES.filter((x) => x.needs !== undefined).map((x) => x.id)
const node = (id: string): FlowNode => NODE_BY_ID.get(id) as FlowNode

const BLANK: BudgetFacts = {
  baseCurrency: 'EGP' as BudgetFacts['baseCurrency'], country: 'Egypt', monthlyIncome: 0, incomeStability: 'fixed', incomeFloor: null, household: 'solo', dependents: 0,
  supportsOthers: false, housing: null, rent: null, rentIncludesUtilities: false, lifestyle: 'balanced', foodFrequency: null, transportMode: null, hasCar: false,
  bills: [], subscriptionsMonthly: 0, subscriptionCount: 0, debts: [], goals: [], liquidSavings: 0, essentialsMonthly: null, emergencyTargetMonths: 3,
  zakatMonthly: 0, averages: {}, priorities: [], securityLean: 50, investInterest: false,
}

/** What the app can already hold. The last two seed `known` so low-stake standard questions and the car/loan overlap are reachable. */
const PROFILES: Record<string, Known> = {
  blank: {},
  history: { income: 12000, hasHistory: true, knownBillCount: 3, knownSubCount: 2, savingsOnHand: 15000, housing: 'rent', rent: 3500, household: 'couple' },
  debtsKnown: { income: 9000, tracksAccounts: true, knownDebtCount: 2, knownDebtMinimum: 1500, knownDebtBalance: 40000, knownHighApr: true, knownBillCount: 2, knownSubCount: 1 },
  rich: { income: 20000, hasHistory: true, knownBillCount: 4, knownSubCount: 3, savingsOnHand: 80000, housing: 'rent', rent: 5000, rentConflict: true, household: 'couple', partnerRole: 'shares', partnerSharePct: 60, transportMode: 'public', foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', supportsOthers: false, emergencyMonths: 3, retirement: 'employer', annualKinds: [] },
  goalsKnown: { income: 15000, knownGoalCount: 2, knownBillCount: 4, knownSubCount: 3, hasHistory: true, savingsOnHand: 30000 },
  carOwner: { income: 15000, transportMode: 'car' },
  lowStd: { income: 15000, hasHistory: true, housing: 'rent', rent: 3000, savingsOnHand: 60000, jobSecurity: 'secure', supportsOthers: false, transportMode: 'public', foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', emergencyMonths: 3, retirement: 'employer', bigSoon: [], hasGoal: false },
  /** Round 5: a returning user whose earlier answers are remembered (known.ts copies budgetProfile), retirement not among them. */
  returning: { income: 15000, hasHistory: true, housing: 'rent', rent: 3000, savingsOnHand: 60000, jobSecurity: 'secure', supportsOthers: false, transportMode: 'public', foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', emergencyMonths: 3, bigSoon: [], hasGoal: false },
  /** Round 5: remembered dependants, so the life cover question and its premium are reached before the stake floor rises. */
  family: { income: 20000, hasHistory: true, housing: 'family', household: 'family', dependents: 2, youngestChild: 'adult', jobSecurity: 'secure', supportsOthers: false, transportMode: 'public', foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', savingsOnHand: 60000, emergencyMonths: 6, retirement: 'employer' },
}
/** Profiles with no remembered standard answers beyond what records give (what R3 walked, minus the two that preset retirement). */
const FRESH_PROFILES = ['blank', 'history', 'debtsKnown', 'goalsKnown', 'carOwner']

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
const incomeOf = (s: FlowState) => Number(get(s, 'income')) || 12000

/** One value per equivalence class, always one the screen would accept (income at least 1, at least one debt kind). */
function sample(x: FlowNode, s: FlowState, r: () => number): FlowValue | 'skip' {
  if (x.skippable && r() < 0.15) return 'skip'
  switch (x.control) {
    case 'confirm':
      return r() > 0.25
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
      if (x.id === 'income') return pickOf(r, [4000, 12000, 40000])
      return Math.round(pickOf(r, [0, 0.05, 0.3, 0.8, 3]) * incomeOf(s))
  }
}

function classify(x: FlowNode, v: FlowValue, s: FlowState): string {
  if (Array.isArray(v)) return v.length === 0 ? 'none' : v.length === 1 ? `one:${v[0]}` : 'many'
  if (typeof v === 'boolean' || typeof v === 'string') return String(v)
  if (x.control === 'amount') {
    if (x.id === 'income') return v < 8000 ? 'low' : v < 20000 ? 'mid' : 'high'
    const ratio = v / incomeOf(s)
    return v === 0 ? 'zero' : ratio < 0.1 ? 'low' : ratio < 0.5 ? 'mid' : ratio < 1.5 ? 'high' : 'huge'
  }
  return v === x.min ? 'min' : v === x.max ? 'max' : 'mid'
}

const seeded = (seed: number): Pick => {
  const r = rng(seed)
  return (x, s) => sample(x, s, r)
}
const scripted = (script: Record<string, FlowValue>, seed = 1): Pick => {
  const rest = seeded(seed)
  return (x, s) => (x.id in script ? script[x.id] : rest(x, s))
}

/** Fills one screen top to bottom, the way a person reveals its fields, and returns what the screen submits. */
function completeScreen(s: FlowState, head: FlowNode, values0: Record<string, FlowValue>, skips0: readonly string[], pick: Pick, onOpen?: (x: FlowNode, w: Witness) => void): ScreenAnswer[] {
  const values = { ...values0 }
  const skips = [...skips0]
  let nodes = screenNodes(s, head, values, skips)
  for (let guard = 0; guard < 16; guard++) {
    const open = nodes.find((x) => !(x.id in values) && !skips.includes(x.id))
    if (!open) break
    onOpen?.(open, { s, head, values: { ...values }, skips: [...skips] })
    const v = pick(open, s)
    if (v === 'skip') skips.push(open.id)
    else values[open.id] = v
    nodes = screenNodes(s, head, values, skips)
  }
  const out: ScreenAnswer[] = []
  for (const x of nodes) {
    if (skips.includes(x.id)) out.push({ id: x.id, skip: true })
    else if (x.id in values) out.push({ id: x.id, value: values[x.id] })
  }
  return out
}

function walk(start: FlowState, pick: Pick, onOpen?: (x: FlowNode, w: Witness) => void): Walk {
  let s = start
  const log: ScreenAnswer[] = []
  const problems: string[] = []
  for (let i = 0; i < MAX_SCREENS; i++) {
    const head = nextQuestion(s)
    if (!head) return { s, log, done: true, problems }
    const answers = completeScreen(s, head, {}, [], pick, onOpen)
    if (answers.length === 0) {
      problems.push(`empty screen at ${head.id}`)
      break
    }
    for (const a of answers) if (log.some((y) => y.id === a.id)) problems.push(`${a.id} asked twice`)
    log.push(...answers)
    s = applyScreen(s, answers)
  }
  return { s, log, done: false, problems: [...problems, 'did not terminate'] }
}

const reachedIds = (w: Walk) => w.log.map((a) => a.id)
const fill = (s: FlowState, pairs: Array<[string, FlowValue]>) => pairs.reduce((acc, [id, v]) => answer(acc, id, v), s)
const st = (intent: FlowIntent, a: Known, known: Known = {}): FlowState => {
  const s = createFlow(intent, known)
  return { ...s, a: { ...s.a, ...a } }
}
const groupsAnswered = (s: FlowState) => new Set([...Object.keys(s.a), ...s.skipped].map((id) => NODE_BY_ID.get(id)?.group ?? id)).size

interface Pool {
  walks: number
  byIntent: Record<FlowIntent, Set<string>>
  byProfile: Map<string, Set<string>>
  classes: Map<string, Set<string>>
  witness: Map<string, Witness>
  checks: Record<string, { fired: number; notFired: number }>
  skipsUsed: Map<string, number>
  problems: Map<string, number>
  cutAtEnd: Map<string, number>
  notBuildable: number
  screens: number[]
  groupsAtEnd: number[]
}

let cached: Pool | null = null
function pool(): Pool {
  if (cached) return cached
  const p: Pool = {
    walks: 0, byIntent: { save: new Set(), goal: new Set(), debt: new Set(), mixed: new Set() }, byProfile: new Map(), classes: new Map(), witness: new Map(),
    checks: Object.fromEntries(CHECKS.map((id) => [id, { fired: 0, notFired: 0 }])), skipsUsed: new Map(), problems: new Map(), cutAtEnd: new Map(),
    notBuildable: 0, screens: [], groupsAtEnd: [],
  }
  const onOpen = (x: FlowNode, w: Witness) => {
    if (!p.witness.has(x.id)) p.witness.set(x.id, w)
  }
  INTENTS.forEach((intent, ii) => {
    Object.entries(PROFILES).forEach(([name, known], pi) => {
      const seen = p.byProfile.get(name) ?? new Set<string>()
      p.byProfile.set(name, seen)
      for (let i = 0; i < N; i++) {
        const start = createFlow(intent, known)
        const w = walk(start, seeded(ii * 10007 + pi * 101 + i), onOpen)
        p.walks++
        for (const x of w.problems) p.problems.set(x, (p.problems.get(x) ?? 0) + 1)
        p.screens.push(new Set(w.log.map((a) => node(a.id).group)).size)
        p.groupsAtEnd.push(groupsAnswered(w.s))
        for (const a of w.log) {
          p.byIntent[intent].add(a.id)
          seen.add(a.id)
          const cls = 'skip' in a ? 'skip' : classify(node(a.id), a.value, start)
          const set = p.classes.get(a.id) ?? new Set()
          set.add(cls)
          p.classes.set(a.id, set)
          if ('skip' in a) p.skipsUsed.set(a.id, (p.skipsUsed.get(a.id) ?? 0) + 1)
        }
        const ids = reachedIds(w)
        for (const c of CHECKS) p.checks[c][ids.includes(c) ? 'fired' : 'notFired']++
        if (w.done && !flowReadiness(w.s).canBuild) p.notBuildable++
        // Applies at the end, was never answered, skipped or known: cut by the stake floor or left behind a passed module.
        for (const x of NODES) {
          if (x.tier !== 'follow' || x.needs || !x.when || !x.when(w.s)) continue
          if (x.id in w.s.a || w.s.skipped.includes(x.id) || w.s.known[x.id] !== undefined) continue
          p.cutAtEnd.set(x.id, (p.cutAtEnd.get(x.id) ?? 0) + 1)
        }
      }
    })
  })
  cached = p
  return p
}

/** The values a node is replayed with from its witness: every option, both toggles, each amount and stepper class, and "Not sure". */
function replayValues(x: FlowNode, s: FlowState): Array<FlowValue | 'skip'> {
  const out: Array<FlowValue | 'skip'> = []
  switch (x.control) {
    case 'confirm':
    case 'toggle':
      out.push(true, false)
      break
    case 'chips':
      out.push(...(x.opts ?? []))
      break
    case 'multi':
      out.push(...(x.opts ?? []).map((o) => [o]))
      if (x.id !== 'debtKinds') out.push([])
      break
    case 'stepper':
    case 'slider':
      out.push(x.min ?? 0, x.max ?? 100)
      break
    case 'amount':
      out.push(...(x.id === 'income' ? [1, 40000] : [0, Math.round(incomeOf(s) * 0.3), incomeOf(s) * 3]))
      break
  }
  if (x.skippable) out.push('skip')
  return out
}

const sorted = (xs: Iterable<string>) => [...xs].sort()

describe('W2 studio graph enumeration', () => {
  it('every random walk terminates with no repeats, and every finished run can build', () => {
    const p = pool()
    expect([...p.problems.keys()]).toEqual([])
    expect(p.notBuildable).toBe(0)
  }, 300_000)

  it('every question is reachable from some intent and starting profile', () => {
    const p = pool()
    const all = new Set(INTENTS.flatMap((i) => [...p.byIntent[i]]))
    expect(NODES.filter((x) => !all.has(x.id)).map((x) => x.id)).toEqual([])
    expect(NODES.filter((x) => x.tier === 'follow' && !all.has(x.id)).map((x) => x.id)).toEqual([])
  }, 300_000)

  it('intent-only questions appear only under their intent', () => {
    const p = pool()
    for (const i of INTENTS) {
      for (const id of ['saveTarget', 'saveObstacle', 'saveCustom']) if (i !== 'save') expect(p.byIntent[i].has(id), `${id} under ${i}`).toBe(false)
      if (i !== 'debt') expect(p.byIntent[i].has('debtExtra'), `debtExtra under ${i}`).toBe(false)
    }
    expect(p.byIntent.debt.has('hasDebts')).toBe(false)
    expect(p.byIntent.goal.has('hasGoal')).toBe(false)
  }, 300_000)

  it('every option, toggle side, amount class and "Not sure" can be chosen where the question appears, and the run still finishes', () => {
    const p = pool()
    const failures: string[] = []
    for (const x of NODES) {
      const w = p.witness.get(x.id)
      if (!w) continue
      replayValues(x, w.s).forEach((v, k) => {
        const values = v === 'skip' ? w.values : { ...w.values, [x.id]: v }
        const skips = v === 'skip' ? [...w.skips, x.id] : w.skips
        const answers = completeScreen(w.s, w.head, values, skips, seeded(7000 + k))
        const after = applyScreen(w.s, answers)
        const landed = v === 'skip' ? after.skipped.includes(x.id) : JSON.stringify(after.a[x.id]) === JSON.stringify(v)
        if (!landed) failures.push(`${x.id}=${JSON.stringify(v)} did not land`)
        const rest = walk(after, seeded(9000 + k))
        if (!rest.done || rest.problems.length > 0) failures.push(`${x.id}=${JSON.stringify(v)}: ${rest.problems.join(', ')}`)
      })
    }
    expect(failures).toEqual([])
    expect(NODES.filter((x) => x.skippable && !p.witness.has(x.id)).map((x) => x.id)).toEqual([])
  }, 300_000)

  it('every check fires in some walk and stays quiet in another', () => {
    const p = pool()
    for (const c of CHECKS) {
      expect(p.checks[c].fired, `${c} fired`).toBeGreaterThan(0)
      expect(p.checks[c].notFired, `${c} quiet`).toBeGreaterThan(0)
    }
  }, 300_000)

  it('each check predicate: inputs that fire it and inputs that keep it quiet', () => {
    const base = { income: 10000, incomeType: 'salary', housing: 'rent' }
    const goal = { income: 10000, incomeType: 'salary', housing: 'rent', rent: 3000 }
    const fits = { income: 20000, incomeType: 'salary', housing: 'rent', rent: 3000, goalTiming: 'by_date', goalMonths: 12 }
    const cases: Array<{ id: string; fire: FlowState; quiet: FlowState }> = [
      { id: 'housingChange', fire: st('mixed', { ...base, rent: 5000 }), quiet: st('mixed', { ...base, rent: 3000 }) },
      { id: 'deficitPlan', fire: st('mixed', { ...base, rent: 9000 }), quiet: st('mixed', { ...base, rent: 2000 }) },
      { id: 'extraIncome', fire: st('mixed', { deficitPlan: ['extra_income'] }), quiet: st('mixed', { deficitPlan: ['none'] }) },
      { id: 'cutFirst', fire: st('mixed', { ...base, rent: 7000 }), quiet: st('mixed', { ...base, rent: 2000 }) },
      { id: 'goalAdjust', fire: st('goal', { ...goal, goalTarget: 400000, goalTiming: 'by_date', goalMonths: 12 }), quiet: st('goal', { ...goal, goalTarget: 12000, goalTiming: 'by_date', goalMonths: 12 }) },
      { id: 'goalMonthsNew', fire: st('goal', { goalAdjust: 'extend' }), quiet: st('goal', { goalAdjust: 'keep' }) },
      { id: 'goalTargetNew', fire: st('goal', { goalAdjust: 'lower' }), quiet: st('goal', { goalAdjust: 'keep' }) },
      { id: 'goalVsSafety', fire: st('goal', { ...goal, savingsOnHand: 0 }), quiet: st('goal', { ...goal, savingsOnHand: 100000 }) },
      { id: 'anotherGoal', fire: st('goal', { ...fits, goalTarget: 12000 }), quiet: st('goal', { ...fits, goalTarget: 120000 }) },
      { id: 'goal2Target', fire: st('goal', { anotherGoal: true }), quiet: st('goal', { anotherGoal: false }) },
      { id: 'goal2Months', fire: st('goal', { anotherGoal: true }), quiet: st('goal', { anotherGoal: false }) },
      // STU-08 fix: the car/loan overlap became a check (needs life + debts), so it is asked in every intent.
      { id: 'carOverlap', fire: st('save', { transportMode: 'car', hasDebts: true, debtKinds: ['loan'] }), quiet: st('save', { transportMode: 'car', hasDebts: true, debtKinds: ['card'] }) },
    ]
    expect(sorted(cases.map((c) => c.id))).toEqual(sorted(CHECKS))
    for (const c of cases) {
      const when = node(c.id).when as (s: FlowState) => boolean
      expect(when(c.fire), `${c.id} fires`).toBe(true)
      expect(when(c.quiet), `${c.id} quiet`).toBe(false)
    }
  })

  it('a check fires at its module boundary through the real walk, and not when its condition is false', () => {
    const script = (rent: number) => scripted({ income: 10000, incomeType: 'salary', incomeStability: 'fixed', housing: 'rent', rent, rentFreq: 'monthly', household: 'solo' })
    expect(reachedIds(walk(createFlow('save'), script(6000)))).toContain('housingChange')
    expect(reachedIds(walk(createFlow('save'), script(2000)))).not.toContain('housingChange')
  })

  it('module order and presets per intent', () => {
    expect(MODULE_ORDER.save).toEqual(['found', 'income', 'housing', 'household', 'life', 'debts', 'security', 'goals', 'annual', 'priorities'])
    expect(MODULE_ORDER.mixed).toEqual(MODULE_ORDER.save)
    expect(MODULE_ORDER.goal).toEqual(['found', 'income', 'goals', 'housing', 'household', 'life', 'debts', 'security', 'annual', 'priorities'])
    expect(MODULE_ORDER.debt).toEqual(['found', 'income', 'debts', 'housing', 'household', 'life', 'security', 'goals', 'annual', 'priorities'])
    expect(createFlow('debt').a).toEqual({ hasDebts: true })
    expect(createFlow('goal').a).toEqual({ hasGoal: true })
    expect(createFlow('save').a).toEqual({})
    const saved = reachedIds(walk(createFlow('save'), seeded(3)))
    expect(saved).toEqual(expect.arrayContaining(['saveTarget', 'saveObstacle']))
  })

  it('readiness: build needs income and housing, and "enough" means at least 85%', () => {
    expect(flowReadiness(createFlow('save')).canBuild).toBe(false)
    const s = fill(createFlow('save'), [['income', 10000], ['housing', 'family']])
    expect(flowReadiness(s).canBuild).toBe(true)
    const r = flowReadiness(s)
    expect(r.enough).toBe(r.canBuild && r.percent >= 85)
  })

  it('reopening a parent drops what it no longer unlocks', () => {
    const household = applyScreen(st('mixed', { household: 'family', dependents: 2, youngestChild: 'school', schoolFees: 500, partnerRole: 'shares', partnerSharePct: 60 }), [{ id: 'household', value: 'solo' }], true)
    expect(household.a).toEqual({ household: 'solo' })
    const debts = applyScreen(st('mixed', { hasDebts: true, debtKinds: ['card', 'loan'], cardPayFull: false, cardBalance: 5000, cardMin: 200, loanBalance: 9000, loanMin: 300, behind: true, arrears: 100, debtStrategy: 'avalanche' }), [{ id: 'hasDebts', value: false }], true)
    expect(debts.a).toEqual({ hasDebts: false })
    const goals = applyScreen(st('mixed', { hasGoal: true, goalKind: 'house', houseScope: 'down_payment', goalTarget: 50000, goalTiming: 'by_date', goalMonths: 12 }), [{ id: 'hasGoal', value: false }], true)
    expect(goals.a).toEqual({ hasGoal: false })
  })

  // ---- defects pinned at TODAY's value (plain assertions; each names the value it should have once fixed)

  /** 18 answers in 18 different screens, which lifts the stake floor to 0.55. */
  const EIGHTEEN: Array<[string, FlowValue]> = [
    ['income', 12000], ['payFrequency', 'monthly'], ['housing', 'own'], ['mortgagePayment', 3000], ['household', 'family'], ['dependents', 2], ['supportsOthers', true],
    ['transportMode', 'car'], ['lifestyle', 'balanced'], ['healthCover', 'none'], ['saveTarget', 'p10'], ['saveObstacle', ['dining']], ['savingsOnHand', 1000],
    ['lifeInsurance', false], ['retirement', 'none'], ['zakatMode', 'no'], ['annualKinds', []], ['bigSoon', []],
  ]
  const cutFollowUps = (s: FlowState) => NODES.filter((x) => x.tier === 'follow' && !x.needs && !worthAsking(s, x)).map((x) => x.id)
  const DEBTS_AT = MODULE_ORDER.save.indexOf('debts')

  it('STU-01 (P1) fixed: card and student follow-ups the parent unlocked are never cut by the stake floor', () => {
    const s = fill(createFlow('save'), [...EIGHTEEN, ['hasDebts', true], ['debtKinds', ['card', 'student']]])
    expect(groupsAnswered(s)).toBe(20)
    expect(node('cardPayFull').when?.(s)).toBe(true)
    expect(cutFollowUps(s)).toEqual([])
    // Asked from where the run stands, and with the cursor put back at the debts module.
    for (const start of [s, { ...s, cursor: DEBTS_AT }]) {
      const asked = reachedIds(walk(start, seeded(14)))
      expect(asked).toEqual(expect.arrayContaining(['cardPayFull', 'cardBalance', 'cardMin', 'cardApr', 'studentBalance', 'studentMin', 'behind', 'debtStrategy']))
    }
  })

  it('STU-02 (P1) fixed: a description answering a later module keeps the cursor, so income, rent and household are still asked and the flow can build', () => {
    const { state, kept } = acceptDescribed(createFlow('save'), { housing: 'rent', hasDebts: false })
    expect(kept).toEqual(['housing', 'hasDebts'])
    expect(state.cursor).toBe(0)
    const w = walk(state, seeded(11))
    expect(reachedIds(w)).toEqual(expect.arrayContaining(['income', 'rent', 'household']))
    expect(w.done).toBe(true)
    expect(flowReadiness(w.s).canBuild).toBe(true)
  })

  it('STU-03 (P1) fixed: reopening housing as owned-with-mortgage asks the payment, and the plan has a Mortgage line', () => {
    const done = fill(createFlow('save'), [['income', 20000], ['housing', 'rent'], ['rent', 5000], ['priorities', ['safety']]])
    expect(done.cursor).toBe(MODULE_ORDER.save.indexOf('priorities'))
    const after = applyScreen(done, [{ id: 'housing', value: 'own' }, { id: 'ownType', value: 'mortgage' }], true)
    expect(after.a.rent).toBeUndefined()
    expect(node('mortgagePayment').when?.(after)).toBe(true)
    const w = walk(after, scripted({ mortgagePayment: 4000 }, 12))
    expect(reachedIds(w)).toContain('mortgagePayment')
    const plan = buildPlan(applyAnswers(BLANK, w.s.a, 'save'))
    expect(plan.lines.map((l) => l.name)).toContain('Utilities')
    expect(plan.lines.find((l) => l.name === 'Mortgage')?.amount).toBe(4000)
  })

  it('STU-04 pinned: company housing that excludes utilities gets no utilities line (nodes.ts:38 promises one; engine.ts:95)', () => {
    const f = applyAnswers(BLANK, { income: 10000, housing: 'company', rentIncludesUtilities: false }, 'mixed')
    expect(f.housing).toBe('company')
    expect(f.rentIncludesUtilities).toBe(false)
    // Should contain Utilities.
    expect(buildPlan(f).lines.map((l) => l.name)).not.toContain('Utilities')
  })

  it('STU-05 pinned: bills the person said are not right stay in the plan (flow.ts:91 zeroes a count only; studioPreview.ts:22)', () => {
    const f: BudgetFacts = { ...BLANK, monthlyIncome: 10000, bills: [{ name: 'Internet', amount: 400, dueDay: 5, icon: 'wifi', essential: true }] }
    const a = { confirmBills: false }
    expect(answer(createFlow('mixed', { knownBillCount: 1 }), 'confirmBills', false).known.knownBillCount).toBe(0)
    // Should not contain Internet.
    expect(buildPlan(applyAnswers(planRecords(f, a), a, 'mixed')).lines.map((l) => l.name)).toContain('Internet')
  })

  it('STU-06 pinned: declining the tracked debts keeps their high-interest flag (flow.ts:85-89)', () => {
    const s = fill(createFlow('mixed', { income: 15000, knownDebtCount: 2, knownDebtMinimum: 1500, knownHighApr: true }), [['confirmDebts', false], ['hasDebts', false]])
    expect(s.known.knownDebtCount).toBe(0)
    // Should be false.
    expect(highAprDebt(s)).toBe(true)
  })

  it('STU-07 (P1) fixed: a remembered couple changed to solo drops the stale partner share, so the full rent counts', () => {
    const s = createFlow('mixed', { income: 20000, housing: 'rent', rent: 10000, household: 'couple', partnerRole: 'shares', partnerSharePct: 50 })
    const solo = applyScreen(s, [{ id: 'household', value: 'solo' }], true)
    expect(solo.a).toEqual({ household: 'solo' })
    expect(solo.known.partnerRole).toBeUndefined()
    expect(solo.known.partnerSharePct).toBeUndefined()
    expect(housingMonthly(solo)).toBe(10000)
  })

  it('STU-08 (P1) fixed: a financed car plus a loan is checked for overlap in the save intent, and a listed car loan is planned once', () => {
    const s = fill(createFlow('save'), [
      ['income', 15000], ['incomeType', 'salary'], ['housing', 'family'], ['familyContribution', false], ['household', 'solo'],
      ['transportMode', 'car'], ['carOwnership', 'financed'], ['carPayment', 3000], ['hasDebts', true], ['debtKinds', ['loan']],
    ])
    expect(node('carOverlap').when?.(s)).toBe(true)
    // STU-13: a financed car cannot be "paid off", so that option is not offered.
    expect(screenNodes(s, node('carOverlap'), {}, []).find((x) => x.id === 'carOverlap')?.opts).toEqual(['listed', 'separate'])
    const w = walk(s, scripted({ carOverlap: 'listed', loanBalance: 60000, loanMin: 3000 }, 13))
    expect(reachedIds(w)).toContain('carOverlap')
    expect(applyAnswers(BLANK, w.s.a, 'save').debts.map((d) => d.id)).toEqual(['answered-loan'])
    // Control: a separate car payment is still its own debt.
    const separate = walk(s, scripted({ carOverlap: 'separate', loanBalance: 60000, loanMin: 3000 }, 13))
    expect(applyAnswers(BLANK, separate.s.a, 'save').debts.map((d) => d.id)).toEqual(['answered-loan', 'answered-car'])
  })

  it('STU-10 (P2) pinned: retirement is never asked from a profile with no remembered standard answers, for any intent (flow.ts:53-60)', () => {
    const p = pool()
    for (const name of FRESH_PROFILES) {
      expect(PROFILES[name].retirement, name).toBeUndefined()
      // Should be reachable: today the stake floor and the 4-question standard budget cut it every time.
      expect(p.byProfile.get(name)?.has('retirement'), name).toBe(false)
      expect(p.byProfile.get(name)?.has('retirementAmount'), name).toBe(false)
    }
  }, 300_000)

  it('STU-10 scope: a returning user with remembered standard answers IS asked about retirement (so the defect is narrower than "never")', () => {
    const w = walk(createFlow('mixed', PROFILES.returning), scripted({
      confirmIncome: true, incomeType: 'salary', incomeStability: 'fixed', payFrequency: 'monthly', payday: 25, rentFreq: 'monthly', rentIncludesUtilities: false,
      household: 'solo', cashHeavy: false, hasDebts: false, retirement: 'self', retirementAmount: 500,
    }, 15))
    expect(reachedIds(w)).toEqual(expect.arrayContaining(['retirement', 'retirementAmount']))
  })

  it('prints the coverage line', () => {
    const p = pool()
    const all = new Set(INTENTS.flatMap((i) => [...p.byIntent[i]]))
    const at = (g: number) => cutFollowUps(fill(createFlow('save'), EIGHTEEN.slice(0, g)))
    const opener = walk(acceptDescribed(createFlow('save'), { housing: 'rent', hasDebts: false }).state, seeded(11))
    const pct = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * q)] ?? 0
    const coverage = {
      walks: p.walks,
      nodes: NODES.length,
      reached: all.size,
      never: NODES.filter((x) => !all.has(x.id)).map((x) => x.id),
      byIntent: Object.fromEntries(INTENTS.map((i) => [i, { count: p.byIntent[i].size, missing: NODES.filter((x) => !p.byIntent[i].has(x.id)).map((x) => x.id) }])),
      classes: Object.fromEntries([...p.classes].map(([id, set]) => [id, sorted(set)])),
      unseenOptions: NODES.filter((x) => x.opts && all.has(x.id)).flatMap((x) => (x.opts ?? []).filter((o) => !p.classes.get(x.id)?.has(o) && !p.classes.get(x.id)?.has(`one:${o}`)).map((o) => `${x.id}=${o}`)),
      checks: p.checks,
      skipsUsed: Object.fromEntries(p.skipsUsed),
      skippableNeverSkipped: NODES.filter((x) => x.skippable && !p.skipsUsed.has(x.id)).map((x) => x.id),
      cutAtEnd: Object.fromEntries([...p.cutAtEnd].sort((a, b) => b[1] - a[1])),
      stakeFloorCuts: { groups10: at(10), groups14: at(14), groups18: at(18) },
      screens: { p50: pct(p.screens, 0.5), p95: pct(p.screens, 0.95), max: Math.max(...p.screens) },
      groupsAtEnd: { p50: pct(p.groupsAtEnd, 0.5), p95: pct(p.groupsAtEnd, 0.95), max: Math.max(...p.groupsAtEnd), atOrAbove18: p.groupsAtEnd.filter((g) => g >= 18).length },
      openerCursor: { asked: reachedIds(opener), canBuild: flowReadiness(opener.s).canBuild, done: opener.done },
      problems: Object.fromEntries(p.problems),
    }
    console.log(`QA_COVERAGE ${JSON.stringify(coverage)}`)
    expect(coverage.nodes).toBe(107)
  }, 300_000)
})
