/**
 * QA campaign 2026-11-30 (W3, engine). Pure invariant sweep over ~30 personas built through the real fact API
 * (`applyAnswers` over a typed base), then `buildPlan` -> mocked AI refinement -> `repairDraft`, as StudioPage does.
 *
 * Every income, rent and price below is a PLACEHOLDER PENDING MARKET RESEARCH (W5). Each persona prints one
 * `QA_PERSONA` JSON line with every line of its plan so researchers can compare; run without `--silent`.
 * Defects (ENG-NN, see discovery/engine.md and lead-verification.md) are pinned with plain assertions on TODAY's wrong
 * value, after precondition asserts, so a setup error fails loudly instead of passing as a reproduced defect. Each pin says
 * the value it should have; when one turns red, check whether the defect was fixed and rewrite it to the correct value.
 */
import { describe, it, expect } from 'vitest'
import { buildPlan } from '@/lib/budget/engine'
import { applyAnswers } from '@/lib/budget/flow/toFacts'
import { repairDraft, type ValidationContext, type ValidationResult } from '@/lib/budget/validate'
import { applyRefinement, lineKey } from '@/lib/budget/budgetAi'
import type { BudgetFacts, DraftLine, PlanDraft } from '@/lib/budget/facts'
import type { FlowIntent, FlowValue } from '@/lib/budget/flow/types'
import type { BudgetBlock, Currency } from '@/lib/store/types'

type Answers = Record<string, FlowValue>
type CountryId = 'EG' | 'AE' | 'SA' | 'OTHER'

const PLACEHOLDER = 'placeholder pending market research'

function baseFacts(country: string | null, currency: Currency, extra: Partial<BudgetFacts> = {}): BudgetFacts {
  return {
    baseCurrency: currency, country, monthlyIncome: 0, incomeStability: 'fixed', incomeFloor: null, household: 'solo', dependents: 0,
    supportsOthers: false, housing: null, rent: null, rentIncludesUtilities: false, lifestyle: 'balanced', foodFrequency: null,
    transportMode: null, hasCar: false, bills: [], subscriptionsMonthly: 0, subscriptionCount: 0, debts: [], goals: [],
    liquidSavings: 0, essentialsMonthly: null, emergencyTargetMonths: 3, zakatMonthly: 0, averages: {}, priorities: [],
    securityLean: 50, investInterest: false, ...extra,
  }
}

/** Same context StudioPage builds through `draftContext` (studioPreview.ts:31), kept local to avoid the store import chain. */
const contextOf = (f: BudgetFacts, d: PlanDraft): ValidationContext => ({
  income: d.income,
  subscriptionsLive: f.subscriptionsMonthly,
  debtMinimums: Object.fromEntries(f.debts.map((x) => [x.id, x.minimum])),
  goalMonthly: Object.fromEntries(f.goals.map((g) => [g.id, g.monthly])),
})
const repair = (f: BudgetFacts, d: PlanDraft): ValidationResult => repairDraft(d, contextOf(f, d))
const tolerance = (income: number) => Math.max(1, income * 0.002)
const total = (lines: readonly DraftLine[]) => lines.reduce((s, l) => s + l.amount, 0)
const named = (d: PlanDraft, block: BudgetBlock, name: string) => d.lines.find((l) => l.block === block && l.name === name)

/** Obligations the engine must carry at face value (engine.ts:93-197): never trimmed by the waterfall or the repair. */
interface Obligation { block: BudgetBlock; name: string; amount: number; linkId?: string }
function obligations(f: BudgetFacts): Obligation[] {
  const out: Obligation[] = []
  if ((f.housing === 'rent' || f.housing === 'own') && f.rent !== null && f.rent > 0) out.push({ block: 'bills', name: f.housing === 'own' ? 'Mortgage' : 'Rent', amount: Math.round(f.rent) })
  for (const b of f.bills) out.push({ block: 'bills', name: b.name, amount: Math.round(b.amount) })
  for (const c of f.extraCommitments ?? []) out.push({ block: 'bills', name: c.name, amount: Math.round(c.amount) })
  const stated: Array<[string, number | undefined]> = [
    ['Home upkeep', f.propertyMonthly], ['School', f.schoolMonthly], ['Childcare', f.childcareMonthly], ['Health costs', f.healthMonthly], ['Insurance', f.insuranceMonthly],
  ]
  for (const [name, amount] of stated) if (amount && amount > 0) out.push({ block: 'bills', name, amount: Math.round(amount) })
  for (const d of f.debts) out.push({ block: 'debts', name: d.name, amount: Math.round(d.minimum), linkId: d.id })
  if (f.arrears && f.arrears > 0) out.push({ block: 'debts', name: 'Catch up overdue', amount: Math.ceil(f.arrears / 3) })
  return out
}
const lineFor = (d: PlanDraft, o: Obligation) =>
  o.linkId ? d.lines.find((l) => l.linkType === 'debts' && l.linkIds[0] === o.linkId) : named(d, o.block, o.name)

/** A mocked model response that moves every line 30% or more (alternating up and down), past the 25% band. */
function wildRefinement(d: PlanDraft) {
  return {
    reasons: ['a', 'b', 'c'],
    risks: d.risks.slice(0, 3),
    lines: d.lines.map((l, i) => ({
      key: lineKey(l),
      amount: i % 2 === 0 ? Math.ceil(l.amount * 1.3) + 1 : Math.floor(l.amount * 0.7) - 1,
      rationale: 'mocked',
      confidence: 'estimated',
    })),
  }
}

interface Persona { id: string; country: CountryId; archetype: string; facts: BudgetFacts; intent?: FlowIntent }

const COUNTRY: Record<Exclude<CountryId, 'OTHER'>, { code: string; currency: Currency }> = {
  EG: { code: 'EG', currency: 'EGP' },
  AE: { code: 'AE', currency: 'AED' },
  SA: { code: 'SA', currency: 'SAR' },
}

/** Placeholder figures per country (monthly, local currency), pending W5 market research. */
const N = {
  EG: { low: 9000, lowRent: 3000, med: 18000, medRent: 6000, internet: 400, comf: 70000, mortgage: 18000, upkeep: 1500, util: 2500, freeExp: 30000, freeLow: 14000, famInc: 35000, famRent: 8000, school: 4000, car: 5000, healthCost: 800, premium: 600, coupleInc: 25000, coupleRent: 7000, debtInc: 22000, card: 40000, cardMin: 2000, loan: 120000, loanMin: 4500, bnpl: 1500, arrears: 3000, contribution: 1500, familyOwed: 20000, supInc: 20000, support: 3000, meds: 500, zakat: 300, saveInc: 45000, savings: 150000, goal: 200000, invest: 2000 },
  AE: { low: 5000, lowRent: 1500, med: 12000, medRent: 4000, internet: 300, comf: 40000, mortgage: 9000, upkeep: 800, util: 700, freeExp: 20000, freeLow: 9000, famInc: 28000, famRent: 8000, school: 3500, car: 1800, healthCost: 300, premium: 400, coupleInc: 18000, coupleRent: 6000, debtInc: 15000, card: 25000, cardMin: 1250, loan: 80000, loanMin: 2500, bnpl: 800, arrears: 2000, contribution: 1000, familyOwed: 10000, supInc: 14000, support: 2500, meds: 200, zakat: 150, saveInc: 30000, savings: 80000, goal: 150000, invest: 1500 },
  SA: { low: 4500, lowRent: 1200, med: 10000, medRent: 3000, internet: 300, comf: 35000, mortgage: 7000, upkeep: 600, util: 600, freeExp: 16000, freeLow: 8000, famInc: 22000, famRent: 4500, school: 2500, car: 1500, healthCost: 250, premium: 350, coupleInc: 15000, coupleRent: 3500, debtInc: 13000, card: 20000, cardMin: 1000, loan: 70000, loanMin: 2200, bnpl: 700, arrears: 1500, contribution: 800, familyOwed: 8000, supInc: 12000, support: 2000, meds: 200, zakat: 120, saveInc: 25000, savings: 70000, goal: 120000, invest: 1200 },
} as const

function personasFor(c: Exclude<CountryId, 'OTHER'>): Persona[] {
  const n = N[c]
  const { code, currency } = COUNTRY[c]
  const internet = { name: 'Internet', amount: n.internet, dueDay: 10, icon: 'wifi', essential: true, expenseCategories: ['Bills'] }
  const p = (archetype: string, a: Answers, extra: Partial<BudgetFacts> = {}, intent?: FlowIntent): Persona => ({
    id: `${c}-${archetype}`, country: c, archetype, intent, facts: applyAnswers(baseFacts(code, currency, extra), a, intent),
  })
  return [
    p('single-low-income-renter', { income: n.low, incomeType: 'salary', housing: 'rent', rent: n.lowRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'solo', transportMode: 'public', lifestyle: 'minimal', savingsOnHand: 0, supportsOthers: false }),
    p('single-median-renter', { income: n.med, incomeType: 'salary', housing: 'rent', rent: n.medRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'solo', transportMode: c === 'EG' ? 'public' : 'car', lifestyle: 'balanced', savingsOnHand: n.med, priorities: ['safety'] }, { bills: [internet] }),
    p('comfortable-professional', { income: n.comf, incomeType: 'salary', housing: 'own', ownType: 'mortgage', mortgagePayment: n.mortgage, propertyCosts: n.upkeep, utilities: n.util, household: 'solo', transportMode: 'car', lifestyle: 'comfortable', foodFrequency: 'mostdays', savingsOnHand: n.comf * 6, investing: 'want_to', retirement: 'none', priorities: ['invest', 'safety'], securityLean: 40 }, { bills: [internet] }),
    p('variable-freelancer', { income: n.freeExp, incomeType: 'freelance', lowMonth: n.freeLow, taxSetAside: 'not_yet', taxPct: 10, housing: 'rent', rent: n.medRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'solo', transportMode: 'taxi', savingsOnHand: n.freeLow, annualKinds: ['travel'], annualTotal: Math.round(n.freeExp * 0.5) }),
    p('family-with-kids', { income: n.famInc, incomeType: 'salary', housing: 'rent', rent: n.famRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'family', dependents: 2, youngestChild: 'school', schoolFees: n.school, partnerRole: 'shares', partnerSharePct: 60, transportMode: 'car', carOwnership: 'financed', carPayment: n.car, healthCover: 'partial', healthCost: n.healthCost, lifeInsurance: true, insurancePremium: n.premium, savingsOnHand: n.famInc }),
    p('couple-non-earning-partner', { income: n.coupleInc, incomeType: 'salary', housing: 'rent', rent: n.coupleRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'couple', partnerRole: 'no_income', transportMode: 'taxi', lifestyle: 'balanced', foodFrequency: 'sometimes', savingsOnHand: Math.round(n.coupleInc / 2) }),
    p('several-debts', { income: n.debtInc, incomeType: 'salary', housing: 'rent', rent: n.medRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'solo', transportMode: 'public', debtKinds: ['card', 'loan', 'bnpl'], cardBalance: n.card, cardMin: n.cardMin, cardApr: 'over25', loanBalance: n.loan, loanMin: n.loanMin, loanApr: '15_25', bnplMonthly: n.bnpl, bnplLeft: 5, priorities: ['debt'], debtStrategy: 'avalanche', behind: true, arrears: n.arrears, savingsOnHand: 0 }, {}, 'debt'),
    p('no-income', { income: 0, housing: 'family', familyContribution: true, familyContributionAmount: n.contribution, household: 'solo', transportMode: 'public', debtKinds: ['family'], familyOwed: n.familyOwed, familyMonthly: 0, savingsOnHand: 0 }),
    p('supports-extended-family', { income: n.supInc, incomeType: 'salary', housing: 'rent', rent: n.medRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'solo', transportMode: 'public', supportsOthers: true, supportAmount: n.support, commitments: [`Parents medicine|${n.meds}`], zakatMode: 'yes_amount', zakatAmount: n.zakat, savingsOnHand: n.supInc }),
    p('savings-multiple-goals', { income: n.saveInc, incomeType: 'salary', housing: 'rent', rent: n.famRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'couple', partnerRole: 'shares', partnerSharePct: 50, transportMode: 'car', savingsOnHand: n.savings, goalTarget: n.goal, goalMonths: 24, goalSaved: Math.round(n.goal * 0.1), bigSoon: ['wedding'], bigSoonAmount: Math.round(n.goal * 0.3), bigSoonMonths: 6, anotherGoal: true, goal2Target: Math.round(n.goal * 0.5), goal2Months: 36, saveTarget: 'p20', goalVsSafety: 'balanced', investing: 'already', investMonthly: n.invest }, { bills: [internet] }, 'goal'),
  ]
}

/** "Other" country (onboarding never writes `profile.country` for it, StepAbout.tsx:39), same answers as the median renter. */
const OTHER: Persona[] = (['EGP', 'AED'] as const).map((currency) => {
  const n = currency === 'EGP' ? N.EG : N.AE
  return {
    id: `OTHER-${currency}-single-median-renter`, country: 'OTHER', archetype: 'single-median-renter',
    facts: applyAnswers(baseFacts(null, currency), { income: n.med, incomeType: 'salary', housing: 'rent', rent: n.medRent, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'solo', transportMode: 'public', lifestyle: 'balanced', savingsOnHand: n.med }),
  }
})

const PERSONAS: Persona[] = [...personasFor('EG'), ...personasFor('AE'), ...personasFor('SA'), ...OTHER]

function logPersona(p: Persona, engine: PlanDraft, final: ValidationResult) {
  console.log(JSON.stringify({
    tag: 'QA_PERSONA', id: p.id, country: p.country, currency: p.facts.baseCurrency, archetype: p.archetype, figures: PLACEHOLDER,
    statedIncome: p.facts.monthlyIncome, planIncome: engine.income, basis: engine.basis, engineFree: engine.free,
    ok: final.ok, issues: final.issues, changes: final.changes, risks: engine.risks,
    lines: final.draft.lines.map((l) => ({ key: lineKey(l), label: l.name, amount: l.amount, block: l.block })),
  }))
}

describe('QA W3 engine invariants across personas', () => {
  it('has about 30 personas, 10 per country', () => {
    for (const c of ['EG', 'AE', 'SA'] as const) expect(PERSONAS.filter((p) => p.country === c)).toHaveLength(10)
  })

  for (const persona of PERSONAS) {
    describe(persona.id, () => {
      const f = persona.facts
      const engine = buildPlan(f)
      const repaired = repair(f, engine)

      it('logs its plan for market comparison', () => {
        logPersona(persona, engine, repaired)
        expect(engine.lines.length).toBeGreaterThanOrEqual(0)
      })

      it('is deterministic on rerun', () => {
        expect(buildPlan(f)).toStrictEqual(engine)
        expect(buildPlan(JSON.parse(JSON.stringify(f)) as BudgetFacts)).toStrictEqual(engine)
      })

      it('has no negative or non-finite line, before and after repair', () => {
        for (const l of [...engine.lines, ...repaired.draft.lines]) {
          expect(Number.isFinite(l.amount)).toBe(true)
          expect(l.amount).toBeGreaterThanOrEqual(0)
        }
      })

      it('engine: free is 0 when it balances, negative only with the over-income risk', () => {
        expect(engine.free).toBe(engine.income - total(engine.lines))
        expect(engine.free).toBeLessThanOrEqual(0)
        if (engine.free < 0) expect(engine.risks.some((r) => r.includes('exceed your income'))).toBe(true)
      })

      it('engine: the Buffer is income minus every other line', () => {
        const buffer = named(engine, 'grow', 'Buffer')
        if (buffer) expect(buffer.amount).toBe(engine.income - total(engine.lines.filter((l) => l !== buffer)))
      })

      it('engine: fixed costs and debt minimums are carried at face value, never trimmed', () => {
        for (const o of obligations(f)) {
          const l = lineFor(engine, o)
          expect(l, `${o.block}:${o.name}`).toBeDefined()
          expect(l!.amount, `${o.block}:${o.name}`).toBe(o.amount)
        }
      })

      it('engine: no duplicate obligations (one line per block+name, one line per linked debt or goal)', () => {
        const keys = engine.lines.map(lineKey)
        expect(new Set(keys).size).toBe(keys.length)
        const links = engine.lines.filter((l) => l.linkType === 'debts' || l.linkType === 'goal').map((l) => `${l.linkType}:${l.linkIds[0]}`)
        expect(new Set(links).size).toBe(links.length)
      })

      it('engine: income basis follows incomeBasis (engine.ts:86-91)', () => {
        if (engine.basis === 'spend') return
        const floor = f.incomeFloor != null && f.incomeFloor > 0 ? f.incomeFloor : 0.8 * f.monthlyIncome
        expect(engine.income).toBe(f.incomeStability === 'fixed' ? Math.round(f.monthlyIncome) : Math.round(Math.min(floor, f.monthlyIncome)))
      })

      it('at activation: balanced within tolerance, or blocked as over-assigned', () => {
        if (repaired.issues.some((i) => i.code === 'noIncome')) return
        const sum = total(repaired.draft.lines)
        if (repaired.ok) expect(Math.abs(engine.income - sum)).toBeLessThanOrEqual(tolerance(engine.income))
        else expect(repaired.issues.some((i) => i.code === 'overAssigned' && i.blocking)).toBe(true)
      })

      it('after repair: bills and debt minimums are untouched', () => {
        for (const o of obligations(f)) {
          const l = lineFor(repaired.draft, o)
          expect(l, `${o.block}:${o.name}`).toBeDefined()
          expect(l!.amount, `${o.block}:${o.name}`).toBe(o.amount)
        }
      })

      it('AI refine: a +-30% response is ignored line by line, and the repaired result keeps the invariants', () => {
        if (engine.lines.length === 0) return
        const folded = applyRefinement(engine, wildRefinement(engine))
        expect(folded).not.toBeNull()
        engine.lines.forEach((l, i) => expect(folded!.lines[i].amount, lineKey(l)).toBe(l.amount))
        const final = repair(f, folded!)
        for (const o of obligations(f)) expect(lineFor(final.draft, o)!.amount).toBe(o.amount)
        if (final.ok) expect(Math.abs(engine.income - total(final.draft.lines))).toBeLessThanOrEqual(tolerance(engine.income))
      })
    })
  }
})

describe('QA W3 country benchmarks: Other vs a known country', () => {
  it('logs the same median renter under EG/EGP and Other/EGP for comparison', () => {
    const a: Answers = { income: N.EG.med, incomeType: 'salary', housing: 'rent', rent: N.EG.medRent, rentIncludesUtilities: false, household: 'solo', transportMode: 'public' }
    const eg = buildPlan(applyAnswers(baseFacts('EG', 'EGP'), a))
    const other = buildPlan(applyAnswers(baseFacts(null, 'EGP'), a))
    const pick = (d: PlanDraft) => Object.fromEntries(d.lines.map((l) => [lineKey(l), l.amount]))
    console.log(JSON.stringify({ tag: 'QA_COMPARE', case: 'EG vs Other at EGP', figures: PLACEHOLDER, EG: pick(eg), OTHER: pick(other) }))
    expect(eg.income).toBe(other.income)
  })

  it('no income in Egypt still plans groceries from the EG table (control for ENG-05)', () => {
    const f = baseFacts('EG', 'EGP', { housing: 'rent', rent: 3000 })
    const p = buildPlan(f)
    expect(p.basis).toBe('spend')
    expect(named(p, 'everyday', 'Groceries')?.amount ?? 0).toBeGreaterThan(0)
  })
})

describe('QA W3 defects pinned at today\'s value', () => {
  const egMedian = applyAnswers(baseFacts('EG', 'EGP'), { income: 18000, incomeType: 'salary', housing: 'rent', rent: 6000, rentIncludesUtilities: false, household: 'solo', transportMode: 'public' })
  /** Freelancer whose rent plus a 20% tax reserve exceeds income (engine.ts:341-342, validate.ts:34). */
  const taxSqueezed = baseFacts('AE', 'AED', { monthlyIncome: 10000, incomeType: 'freelance', taxReservePct: 0.2, housing: 'rent', rent: 9000, rentIncludesUtilities: true })

  it('ENG-01 (P1) fixed: an in-band AI refinement cannot lower Rent, and repair keeps the stated 6000', () => {
    const engine = buildPlan(egMedian)
    const rent = named(engine, 'bills', 'Rent')!
    expect(rent.amount).toBe(6000)
    expect(rent.linkType).toBe('none')
    const folded = applyRefinement(engine, { reasons: [], risks: [], lines: [{ key: lineKey(rent), amount: Math.round(rent.amount * 0.8), rationale: 'x', confidence: 'high' }] })!
    const final = repair(egMedian, folded)
    expect(final.ok).toBe(true)
    expect(named(folded, 'bills', 'Rent')!.amount).toBe(6000)
    expect(named(final.draft, 'bills', 'Rent')!.amount).toBe(6000)
  })

  it('ENG-02 (P1) fixed: repairDraft never trims the tax reserve; the over-assigned plan is blocked instead', () => {
    const engine = buildPlan(taxSqueezed)
    expect(named(engine, 'grow', 'Tax reserve')!.amount).toBe(2000)
    expect(engine.income).toBe(10000)
    // Rent 9000 + tax 2000 + essential floors 120 + 40 + 33 (AE benchmark x 600/3150 x 0.7).
    expect(engine.free).toBe(-1193)
    const final = repair(taxSqueezed, engine)
    expect(final.ok).toBe(false)
    expect(final.issues.some((i) => i.code === 'overAssigned' && i.blocking)).toBe(true)
    expect(named(final.draft, 'grow', 'Tax reserve')!.amount).toBe(2000)
    expect(named(final.draft, 'bills', 'Rent')!.amount).toBe(9000)
  })

  it('ENG-03 (P1) fixed: family support is counted once, the stated bill replaces the everyday Family benchmark', () => {
    const f = applyAnswers(baseFacts('EG', 'EGP'), { income: 30000, incomeType: 'salary', housing: 'rent', rent: 8000, rentIncludesUtilities: false, household: 'solo', transportMode: 'public', supportsOthers: true, supportAmount: 2000 })
    const p = buildPlan(f)
    expect(named(p, 'bills', 'Family support')!.amount).toBe(2000)
    expect(f.dependents).toBe(0)
    expect(named(p, 'everyday', 'Family')).toBeUndefined()
  })

  it('ENG-04 pinned: an AI refinement replaces the engine risks, so an empty risks array drops the over-income warning', () => {
    const engine = buildPlan(taxSqueezed)
    expect(engine.risks.some((r) => r.includes('exceed your income'))).toBe(true)
    const folded = applyRefinement(engine, { reasons: [], risks: [], lines: [{ key: lineKey(engine.lines[0]), amount: engine.lines[0].amount, rationale: 'x', confidence: 'high' }] })!
    // Should keep every engine risk.
    expect(folded.risks).toEqual([])
  })

  it('ENG-05 pinned: no income with country Other and no history: the plan has no everyday lines at all', () => {
    const p = buildPlan(baseFacts(null, 'EGP', { housing: 'rent', rent: 3000 }))
    expect(p.basis).toBe('spend')
    expect(named(p, 'bills', 'Rent')!.amount).toBe(3000)
    // Should plan groceries (see the EG control above).
    expect(p.lines.filter((l) => l.block === 'everyday')).toEqual([])
  })

  it('ENG-06 pinned: no income: the 10% spending cushion is planned as extra debt payoff', () => {
    const p = buildPlan(baseFacts('EG', 'EGP', { housing: 'rent', rent: 3000, debts: [{ id: 'c', name: 'Card', minimum: 500, balance: 10000, kind: 'credit_card' }] }))
    expect(p.basis).toBe('spend')
    // Should be false.
    expect(p.lines.some((l) => l.name === 'Extra payoff: Card')).toBe(true)
  })

  it('ENG-07 pinned: automatic zakat is charged on savings far below the nisab', () => {
    const f = applyAnswers(baseFacts('EG', 'EGP'), { income: 18000, savingsOnHand: 10000, zakatMode: 'yes_auto' })
    // Should be 0. 21 = round(10000 x 2.5% / 12).
    expect(f.zakatMonthly).toBe(21)
  })

  it('ENG-08 pinned: reasons say "smallest balance" when the avalanche picked the highest rate', () => {
    const p = buildPlan(baseFacts('AE', 'AED', {
      monthlyIncome: 30000, housing: 'rent', rent: 6000,
      debts: [
        { id: 'card', name: 'Card', minimum: 1000, balance: 20000, kind: 'credit_card', apr: 30 },
        { id: 'loan', name: 'Loan', minimum: 500, balance: 5000, kind: 'loan', apr: 10 },
      ],
    }))
    expect(p.lines.some((l) => l.name === 'Extra payoff: Card')).toBe(true)
    // Should name the highest rate.
    expect(p.reasons[2]).toContain('the smallest balance to clear first')
  })

  it('ENG-09 fixed: stated out-of-pocket health costs replace the everyday Health benchmark', () => {
    const p = buildPlan(applyAnswers(baseFacts('AE', 'AED'), { income: 15000, incomeType: 'salary', housing: 'rent', rent: 4000, household: 'solo', transportMode: 'public', healthCover: 'partial', healthCost: 400 }))
    expect(named(p, 'bills', 'Health costs')!.amount).toBe(400)
    expect(named(p, 'everyday', 'Health')).toBeUndefined()
  })

  it('ENG-10 pinned: a self-employed person who already sets tax aside is still warned there is no tax reserve', () => {
    const p = buildPlan(applyAnswers(baseFacts('AE', 'AED'), { income: 20000, incomeType: 'freelance', lowMonth: 15000, taxSetAside: 'already', housing: 'rent', rent: 5000 }))
    expect(named(p, 'grow', 'Tax reserve')).toBeUndefined()
    // Should be false.
    expect(p.risks.some((r) => r.includes('no tax reserve'))).toBe(true)
  })

  it('ENG-11 fixed: company housing: a tracked utilities bill wins over a described utilities figure (no double count)', () => {
    const dewa = { name: 'DEWA', amount: 600, dueDay: 5, icon: 'zap', essential: true, expenseCategories: ['Utilities'] }
    const p = buildPlan(applyAnswers(baseFacts('AE', 'AED', { bills: [dewa] }), { income: 15000, housing: 'company', utilities: 600, household: 'solo' }))
    const utilityLines = p.lines.filter((l) => l.block === 'bills' && (l.expenseCategories.includes('Utilities') || l.name === 'Utilities'))
    expect(utilityLines.map((l) => [l.name, l.amount])).toEqual([['DEWA', 600]])
  })

  it('control for ENG-11: a renter with a tracked utilities bill keeps one utilities line', () => {
    const dewa = { name: 'DEWA', amount: 600, dueDay: 5, icon: 'zap', essential: true, expenseCategories: ['Utilities'] }
    const p = buildPlan(applyAnswers(baseFacts('AE', 'AED', { bills: [dewa] }), { income: 15000, housing: 'rent', rent: 4000, utilities: 600, household: 'solo' }))
    expect(p.lines.filter((l) => l.block === 'bills' && (l.expenseCategories.includes('Utilities') || l.name === 'Utilities'))).toHaveLength(1)
  })

  /** EG6-like (lead-verification.md): rent 13,000 + typical EG solo utilities 1,500 against income 12,000. */
  const deficit = (rent: number) => applyAnswers(baseFacts('EG', 'EGP'), { income: 12000, incomeType: 'salary', housing: 'rent', rent, rentIncludesUtilities: false, household: 'solo', transportMode: 'public' })
  const fixedOf = (d: PlanDraft) => total(d.lines.filter((l) => l.block === 'bills' || l.block === 'subscriptions' || l.block === 'debts'))

  /** The Egypt minimum level for one person: groceries 3,500, public transport 1,200, health 800. */
  const EG_FLOOR = [['Groceries', 3500], ['Transport', 1200], ['Health', 800]]
  const everydayOf = (d: PlanDraft) => d.lines.filter((l) => l.block === 'everyday').map((l) => [l.name, l.amount])

  it('ENG-23 (P2) fixed: fixed costs above income keep groceries, transport and health at their floors (true deficit shown)', () => {
    const p = buildPlan(deficit(13000))
    expect(p.basis).toBe('income')
    const utilities = named(p, 'bills', 'Utilities')!.amount
    expect(fixedOf(p)).toBe(13000 + utilities)
    expect(fixedOf(p)).toBeGreaterThan(p.income)
    expect(everydayOf(p)).toEqual(EG_FLOOR)
    // The shown deficit includes the essentials: 12000 - fixed - 5500.
    expect(p.free).toBe(p.income - fixedOf(p) - 5500)
  })

  it('ENG-23 (P2) fixed: fixed costs exactly equal to income keep the same floors', () => {
    // Rent sized so rent + the EG utilities benchmark equals income exactly (the benchmark moved with the market review).
    const utilities = named(buildPlan(deficit(10500)), 'bills', 'Utilities')!.amount
    const p = buildPlan(deficit(12000 - utilities))
    expect(fixedOf(p)).toBe(p.income)
    expect(everydayOf(p)).toEqual(EG_FLOOR)
    expect(p.free).toBe(-5500)
  })

  it('control for ENG-23: fixed costs just below income still plan groceries', () => {
    const p = buildPlan(deficit(9500))
    expect(fixedOf(p)).toBeLessThan(p.income)
    expect(named(p, 'everyday', 'Groceries')?.amount ?? 0).toBeGreaterThan(0)
  })

  it('AI refinement inside the band moves a non-linked line and never a linked one (current contract)', () => {
    const f = applyAnswers(baseFacts('SA', 'SAR'), { income: 13000, housing: 'rent', rent: 3000, debtKinds: ['card'], cardBalance: 20000, cardMin: 1000, cardApr: 'over25' })
    const engine = buildPlan(f)
    const card = engine.lines.find((l) => l.linkType === 'debts')!
    const groceries = named(engine, 'everyday', 'Groceries')!
    const folded = applyRefinement(engine, { reasons: [], risks: [], lines: [
      { key: lineKey(card), amount: card.amount - 100, rationale: 'x', confidence: 'high' },
      { key: lineKey(groceries), amount: Math.round(groceries.amount * 1.1), rationale: 'x', confidence: 'high' },
    ] })!
    expect(folded.lines.find((l) => l.linkType === 'debts')!.amount).toBe(card.amount)
    expect(named(folded, 'everyday', 'Groceries')!.amount).toBe(Math.round(groceries.amount * 1.1))
  })
})
