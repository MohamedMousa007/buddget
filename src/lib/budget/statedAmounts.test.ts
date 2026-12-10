import { describe, expect, it } from 'vitest'
import { buildPlan } from '@/lib/budget/engine'
import { applyAnswers } from '@/lib/budget/flow/toFacts'
import { repairDraft, type ValidationResult } from '@/lib/budget/validate'
import { applyRefinement, lineKey } from '@/lib/budget/budgetAi'
import type { BudgetFacts, DraftLine, PlanDraft } from '@/lib/budget/facts'
import type { FlowValue } from '@/lib/budget/flow/types'

type Answers = Record<string, FlowValue>

function baseFacts(extra: Partial<BudgetFacts> = {}): BudgetFacts {
  return {
    baseCurrency: 'AED', country: 'AE', monthlyIncome: 0, incomeStability: 'fixed', incomeFloor: null, household: 'solo', dependents: 0,
    supportsOthers: false, housing: null, rent: null, rentIncludesUtilities: false, lifestyle: 'balanced', foodFrequency: null,
    transportMode: null, hasCar: false, bills: [], subscriptionsMonthly: 0, subscriptionCount: 0, debts: [], goals: [],
    liquidSavings: 0, essentialsMonthly: null, emergencyTargetMonths: 3, zakatMonthly: 0, averages: {}, priorities: [],
    securityLean: 50, investInterest: false, ...extra,
  }
}

/** The context StudioPage builds through `draftContext`, kept local to avoid the store import chain. */
const repair = (f: BudgetFacts, d: PlanDraft): ValidationResult =>
  repairDraft(d, {
    income: d.income,
    subscriptionsLive: f.subscriptionsMonthly,
    debtMinimums: Object.fromEntries(f.debts.map((x) => [x.id, x.minimum])),
    goalMonthly: Object.fromEntries(f.goals.map((g) => [g.id, g.monthly])),
  })
const named = (d: PlanDraft, name: string) => d.lines.find((l) => l.name === name)
const total = (lines: readonly DraftLine[]) => lines.reduce((s, l) => s + l.amount, 0)

/** A model reply that moves every line by `pct` (alternating up and down), with its own rationale. */
const malicious = (d: PlanDraft, pct: number) => ({
  reasons: ['a', 'b', 'c'],
  risks: [],
  lines: d.lines.map((l, i) => ({ key: lineKey(l), amount: Math.round(l.amount * (i % 2 === 0 ? 1 + pct : 1 - pct)), rationale: 'mocked', confidence: 'estimated' })),
})

const internet = { name: 'Internet', amount: 300, dueDay: 10, icon: 'wifi', essential: true, expenseCategories: ['Bills'] }

/** Each persona with the fixed amounts as the person typed them (already monthly), which must reach the final plan unchanged. */
const PERSONAS: Array<{ id: string; facts: BudgetFacts; typed: Record<string, number> }> = [
  {
    id: 'renter with utilities, a bill and subscriptions',
    facts: applyAnswers(baseFacts({ bills: [internet], subscriptionsMonthly: 120, subscriptionCount: 3 }), { income: 15000, incomeType: 'salary', housing: 'rent', rent: 5000, rentIncludesUtilities: false, utilities: 600, household: 'solo', transportMode: 'public' }),
    typed: { Rent: 5000, Utilities: 600, Internet: 300, Subscriptions: 120 },
  },
  {
    id: 'family with school, health, insurance and a car loan',
    facts: applyAnswers(baseFacts(), { income: 30000, incomeType: 'salary', housing: 'rent', rent: 8000, rentIncludesUtilities: true, household: 'family', dependents: 2, youngestChild: 'school', schoolFees: 3000, healthCover: 'partial', healthCost: 400, lifeInsurance: true, insurancePremium: 500, transportMode: 'car', carOwnership: 'financed', carPayment: 1800 }),
    typed: { Rent: 8000, School: 3000, 'Health costs': 400, Insurance: 500, 'Car installment': 1800 },
  },
  {
    id: 'owner with a mortgage, upkeep and childcare',
    facts: applyAnswers(baseFacts(), { income: 25000, incomeType: 'salary', housing: 'own', ownType: 'mortgage', mortgagePayment: 7000, propertyCosts: 600, utilities: 700, household: 'family', dependents: 1, youngestChild: 'under5', childcare: 2500 }),
    typed: { Mortgage: 7000, 'Home upkeep': 600, Utilities: 700, Childcare: 2500 },
  },
  {
    id: 'debtor behind on payments',
    facts: applyAnswers(baseFacts(), { income: 12000, incomeType: 'salary', housing: 'rent', rent: 3000, rentIncludesUtilities: true, household: 'solo', debtKinds: ['card', 'loan', 'bnpl'], cardBalance: 20000, cardMin: 1000, cardApr: 'over25', loanBalance: 60000, loanMin: 2500, bnplMonthly: 700, bnplLeft: 4, behind: true, arrears: 1500 }, 'debt'),
    typed: { Rent: 3000, Card: 1000, 'Bank debt': 2500, Instalments: 700, 'Catch up overdue': 500 },
  },
  {
    id: 'freelancer with a tax reserve',
    facts: applyAnswers(baseFacts(), { income: 20000, incomeType: 'freelance', lowMonth: 15000, taxSetAside: 'not_yet', taxPct: 10, housing: 'rent', rent: 6000, rentIncludesUtilities: true, household: 'solo' }),
    typed: { Rent: 6000, 'Tax reserve': 1500 },
  },
  {
    id: 'rent above income with family support',
    facts: applyAnswers(baseFacts(), { income: 8000, incomeType: 'salary', housing: 'rent', rent: 7500, rentIncludesUtilities: false, utilities: 900, household: 'solo', supportsOthers: true, supportAmount: 600 }),
    typed: { Rent: 7500, Utilities: 900, 'Family support': 600 },
  },
  {
    id: 'company housing with stated utilities and a described cost',
    facts: applyAnswers(baseFacts(), { income: 15000, incomeType: 'salary', housing: 'company', utilities: 500, commitments: ['Gym|200'], household: 'solo' }),
    typed: { Utilities: 500, Gym: 200 },
  },
]

describe('stated fixed amounts come out exactly as typed (ENG-01)', () => {
  for (const p of PERSONAS) {
    it.each([0.2, 0.3])(`${p.id}: engine -> model moving every line by %s -> repair`, (pct) => {
      const engine = buildPlan(p.facts)
      for (const [name, amount] of Object.entries(p.typed)) expect(named(engine, name)?.amount, `engine ${name}`).toBe(amount)
      const folded = applyRefinement(engine, malicious(engine, pct))
      expect(folded).not.toBeNull()
      const final = repair(p.facts, folded!)
      for (const [name, amount] of Object.entries(p.typed)) expect(named(final.draft, name)?.amount, `final ${name}`).toBe(amount)
      // Balanced, or flagged as over-assigned: never a silent cut to a stated amount.
      if (final.ok) expect(Math.abs(final.draft.income - total(final.draft.lines))).toBeLessThanOrEqual(Math.max(1, final.draft.income * 0.002))
      else expect(final.issues.map((i) => i.code)).toContain('overAssigned')
    })
  }

  it('ENG-01: an in-band model reply cannot lower the rent', () => {
    const f = PERSONAS[0].facts
    const engine = buildPlan(f)
    const rent = named(engine, 'Rent')!
    const folded = applyRefinement(engine, { reasons: [], risks: [], lines: [{ key: lineKey(rent), amount: 4000, rationale: 'cheaper', confidence: 'high' }] })!
    expect(named(folded, 'Rent')).toEqual(rent)
    expect(named(repair(f, folded).draft, 'Rent')!.amount).toBe(5000)
  })

  it('ENG-01: repair does not cap a stated line above 10x a slow-month income', () => {
    const f = applyAnswers(baseFacts(), { income: 8000, incomeType: 'freelance', lowMonth: 400, taxSetAside: 'already', housing: 'rent', rent: 6000, rentIncludesUtilities: true, household: 'solo' })
    const engine = buildPlan(f)
    expect(engine.income).toBe(400)
    const final = repair(f, engine)
    expect(named(final.draft, 'Rent')!.amount).toBe(6000)
    expect(final.issues.map((i) => i.code)).toContain('overAssigned')
  })

  it('ENG-01: a flexible line still moves within the band', () => {
    const engine = buildPlan(PERSONAS[0].facts)
    const dining = named(engine, 'Dining out')!
    const folded = applyRefinement(engine, { reasons: [], risks: [], lines: [{ key: lineKey(dining), amount: Math.round(dining.amount * 0.9), rationale: 'less', confidence: 'high' }] })!
    expect(named(folded, 'Dining out')!.amount).toBe(Math.round(dining.amount * 0.9))
  })

  it('ENG-01: repair reports over-assigned and keeps every fixed line when nothing flexible is left', () => {
    const fixed = (name: string, amount: number, block: DraftLine['block'] = 'bills'): DraftLine => ({
      block, name, icon: 'x', amount, linkType: 'none', linkIds: [], dueDay: null, essential: true, isSavings: name === 'Tax reserve', expenseCategories: [], rationale: 'r', confidence: 'high',
    })
    const draft: PlanDraft = { name: 'Plan', intent: 'balanced', income: 1000, reasons: [], risks: [], free: -500, lines: [fixed('Rent', 900), fixed('Catch up overdue', 300, 'debts'), fixed('Tax reserve', 300, 'grow')] }
    const out = repairDraft(draft, { income: 1000, subscriptionsLive: 0, debtMinimums: {}, goalMonthly: {} })
    expect(out.ok).toBe(false)
    expect(out.issues).toEqual([{ code: 'overAssigned', blocking: true, amount: 500 }])
    expect(out.draft.lines.map((l) => l.amount)).toEqual([900, 300, 300])
  })
})

describe('a stated amount replaces the benchmark (ENG-09)', () => {
  const health = (a: Answers) => applyAnswers(baseFacts(), { income: 15000, incomeType: 'salary', housing: 'rent', rent: 4000, household: 'solo', transportMode: 'public', ...a })

  it('ENG-09: stated health costs replace the everyday Health benchmark, labelled as the stated amount', () => {
    const p = buildPlan(health({ healthCover: 'partial', healthCost: 400 }))
    expect(named(p, 'Health costs')).toMatchObject({ block: 'bills', amount: 400 })
    expect(named(p, 'Health costs')!.rationale).toContain('Your stated amount')
    expect(named(p, 'Health')).toBeUndefined()
    // The rationale survives the model.
    const final = applyRefinement(p, malicious(p, 0.2))!
    expect(named(final, 'Health costs')!.rationale).toBe(named(p, 'Health costs')!.rationale)
  })

  it('control for ENG-09: with no stated health cost the everyday Health benchmark stays', () => {
    expect(named(buildPlan(health({ healthCover: 'none' })), 'Health')?.amount ?? 0).toBeGreaterThan(0)
  })
})

describe('utilities are counted once (ENG-11)', () => {
  const dewa = { name: 'DEWA', amount: 600, dueDay: 5, icon: 'zap', essential: true, expenseCategories: ['Utilities'] }
  const utilityLines = (p: PlanDraft) => p.lines.filter((l) => l.block === 'bills' && (l.expenseCategories.includes('Utilities') || l.name === 'Utilities')).map((l) => [l.name, l.amount])

  it.each(['company', 'family'])('ENG-11: %s housing with a tracked utilities bill keeps only the tracked bill', (housing) => {
    const p = buildPlan(applyAnswers(baseFacts({ bills: [dewa] }), { income: 15000, housing, utilities: 500, household: 'solo' }))
    expect(utilityLines(p)).toEqual([['DEWA', 600]])
  })

  it('control for ENG-11: company housing with no tracked bill keeps the stated utilities', () => {
    const p = buildPlan(applyAnswers(baseFacts(), { income: 15000, housing: 'company', utilities: 500, household: 'solo' }))
    expect(utilityLines(p)).toEqual([['Utilities', 500]])
  })
})

describe('fixed costs at or above income keep an essentials floor (ENG-23)', () => {
  /** Egypt, solo, public transport: rent alone (utilities included in the rent, so the utilities benchmark plays no part) against an income of 12,000. */
  const deficit = (rent: number, a: Answers = {}) =>
    applyAnswers(baseFacts({ country: 'EG', baseCurrency: 'EGP' }), { income: 12000, incomeType: 'salary', housing: 'rent', rent, rentIncludesUtilities: true, household: 'solo', transportMode: 'public', ...a })
  const everyday = (d: PlanDraft) => d.lines.filter((l) => l.block === 'everyday').map((l) => [l.name, l.amount])
  /** The Egypt minimum level for one person: groceries 3,500, public transport 1,200, health 800. */
  const FLOOR = [['Groceries', 3500], ['Transport', 1200], ['Health', 800]]

  it('ENG-23: fixed costs above income keep groceries, transport and health at the minimum, so the deficit is in full', () => {
    const f = deficit(13000)
    const p = buildPlan(f)
    expect(everyday(p)).toEqual(FLOOR)
    // 12,000 - 13,000 - (3,500 + 1,200 + 800)
    expect(p.free).toBe(-6500)
    expect(p.risks.some((r) => r.includes('EGP 6,500'))).toBe(true)
    const final = repair(f, p)
    expect(final.issues).toEqual([{ code: 'overAssigned', blocking: true, amount: 6500 }])
    expect(everyday(final.draft)).toEqual(FLOOR)
    expect(named(final.draft, 'Rent')!.amount).toBe(13000)
  })

  it('ENG-23: fixed costs exactly equal to income keep the same floor', () => {
    const p = buildPlan(deficit(12000))
    expect(everyday(p)).toEqual(FLOOR)
    expect(p.free).toBe(-5500)
  })

  it('ENG-23: the model and repair cannot take an essential below the floor', () => {
    const f = deficit(13000)
    const p = buildPlan(f)
    for (const pct of [0.2, -0.2]) {
      const final = repair(f, applyRefinement(p, malicious(p, pct))!)
      expect(everyday(final.draft)).toEqual(FLOOR)
    }
  })

  it('ENG-23 with ENG-09: a stated health cost stands in for the Health floor', () => {
    const p = buildPlan(deficit(13000, { healthCover: 'partial', healthCost: 300 }))
    expect(everyday(p)).toEqual([['Groceries', 3500], ['Transport', 1200]])
    expect(named(p, 'Health costs')!.amount).toBe(300)
    expect(p.free).toBe(-6000)
  })

  it('control for ENG-23: fixed costs below income are sized as before, under the floor', () => {
    const p = buildPlan(deficit(9500))
    const groceries = named(p, 'Groceries')!.amount
    expect(groceries).toBeGreaterThan(0)
    expect(groceries).toBeLessThan(3500)
    expect(named(p, 'Groceries')!.floor).toBeUndefined()
  })
})
