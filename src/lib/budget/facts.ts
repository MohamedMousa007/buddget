import type { Currency } from '@/lib/store/types'

/**
 * Everything the budget engine and the question graph know about the user, already in base currency.
 * Built from the store (and the studio answers) by a thin adapter; the libraries themselves stay pure.
 */
export interface BudgetFacts {
  baseCurrency: Currency
  /** ISO country name or code as stored on the profile; drives benchmark tables. */
  country: string | null
  /** Projected monthly income for the cycle (base). 0 when unknown. */
  monthlyIncome: number
  incomeStability: 'fixed' | 'variable' | 'mixed'
  /** Conservative income for variable earners (e.g. lowest of the last 6 months); null when unknown. */
  incomeFloor: number | null
  household: 'solo' | 'couple' | 'family'
  dependents: number
  supportsOthers: boolean
  housing: 'rent' | 'own' | 'family' | 'company' | null
  rent: number | null
  rentIncludesUtilities: boolean
  lifestyle: 'minimal' | 'balanced' | 'comfortable'
  foodFrequency: 'everyday' | 'mostdays' | 'sometimes' | 'rarely' | null
  transportMode: 'public' | 'car' | 'taxi' | 'walk' | null
  hasCar: boolean
  /** Fixed bills already known (recurring expenses that are not subscriptions or debt). */
  bills: FactBill[]
  subscriptionsMonthly: number
  subscriptionCount: number
  debts: FactDebt[]
  goals: FactGoal[]
  /** Liquid savings counted toward the safety net (base). */
  liquidSavings: number
  /** Monthly essentials if known (user figure or derived); null lets the engine estimate. */
  essentialsMonthly: number | null
  emergencyTargetMonths: number
  zakatMonthly: number
  /** Three-month average spend per everyday category key (see EVERYDAY_KEYS in the engine). */
  averages: Partial<Record<EverydayKey, number>>
  /** Average monthly rent in the ledger over the same cycles; undefined when none was recorded. */
  ledgerRent?: number
  /** The user pays mostly in cash, so tracked spending understates reality and counts for less. */
  cashHeavy?: boolean
  /** Full cycles behind `averages`; fewer than three blends the averages with benchmarks. Undefined counts as three. */
  averageCycles?: number
  priorities: StudioPriority[]
  /** Typed fields that hold a real stored value (not a default); lets the studio skip questions it can already answer. */
  known?: ReadonlySet<KnownFact>
  /** 0 = save hard, 100 = live comfortably. */
  securityLean: number
  investInterest: boolean
  /** Other fixed monthly costs the user described in words (school fees, remittances); each becomes a bills line. */
  extraCommitments?: Array<{ name: string; amount: number }>
  /** Monthly electricity, water and gas the user stated; replaces the typical utilities figure. */
  utilitiesMonthly?: number
  /** How the money is earned; self-employed income needs a tax reserve and a longer safety net. */
  incomeType?: 'salary' | 'freelance' | 'business' | 'seasonal' | 'mixed' | 'benefits' | 'allowance'
  /** The job may end or change soon, so the safety net targets at least six months. */
  jobUncertain?: boolean
  /** Share of income to hold back for tax before anything else (0 to 0.4). */
  taxReservePct?: number
  /** Fixed monthly costs from the household, each already reduced to this person's share. */
  childcareMonthly?: number
  schoolMonthly?: number
  healthMonthly?: number
  insuranceMonthly?: number
  /** Building fees, maintenance and property tax on an owned home. */
  propertyMonthly?: number
  /** Yearly costs (car renewal, school start, travel, festivals) divided by twelve. */
  annualMonthly?: number
  /** Retirement: an employer plan or social insurance counts, so only `none` earns a recommended line. */
  retirement?: 'employer' | 'self' | 'none'
  retirementMonthly?: number
  /** Overdue payments to clear first. */
  arrears?: number
  /** Share of income the person wants to save, from the "Save more" starting point. */
  saveTargetPct?: number
  /** Everyday lines to trim first when money is short, in the person's own order. */
  cutFirst?: EverydayKey[]
  /** When a goal and the safety net compete. */
  goalVsSafety?: 'goal_first' | 'balanced' | 'safety_first'
  /** Pay-off order chosen for several debts. */
  debtStrategy?: 'avalanche' | 'snowball' | 'balanced'
  /** What the person already invests each month; the investing line never goes above it. */
  investMonthly?: number
  /** Extra per month the person said they could put toward debt. */
  debtExtra?: number
  /** What past edits and month closes taught us about this person (see learned.ts). */
  learned?: import('@/lib/budget/learned').Learned
}

export type EverydayKey = 'groceries' | 'dining' | 'transport' | 'health' | 'shopping' | 'fun' | 'family' | 'other'

export type KnownFact = 'household' | 'lifestyle' | 'rentIncludesUtilities' | 'supportsOthers' | 'incomeStability'

export type StudioPriority = 'safety' | 'debt' | 'goals' | 'invest' | 'enjoy' | 'family'

export interface FactBill {
  name: string
  amount: number
  dueDay: number | null
  /** Lucide icon key. */
  icon: string
  essential: boolean
  expenseCategories?: string[]
}

export interface FactDebt {
  id: string
  name: string
  /** Monthly minimum (base). */
  minimum: number
  balance: number
  kind: 'credit_card' | 'installment' | 'loan' | 'personal'
  /** Yearly interest rate in percent when known; the engine orders payoff by it. */
  apr?: number | null
  /** The payment was not stated; `minimum` is balance / 12, so the plan line says so. */
  estimated?: boolean
}

export interface FactGoal {
  id: string
  name: string
  /** Planned monthly draw from the goal's own funding settings (base). */
  monthly: number
  targetAmount: number | null
  saved: number
  /** `YYYY-MM-DD` or null. */
  targetDate: string | null
  priority: number
  /** Lucide icon key. */
  icon: string
}

/** One line the engine proposes, before it gets an id and becomes a `BudgetPlanCategory`. */
export interface DraftLine {
  block: import('@/lib/store/types').BudgetBlock
  name: string
  /** Lucide icon key. */
  icon: string
  amount: number
  linkType: import('@/lib/store/types').BudgetLinkType
  linkIds: string[]
  dueDay: number | null
  essential: boolean
  isSavings: boolean
  expenseCategories: string[]
  rationale: string
  confidence: 'high' | 'estimated'
  /** Lowest amount the AI refinement or the repair may set: the essentials floor kept when fixed costs reach income. */
  floor?: number
}

export interface PlanDraft {
  name: string
  intent: import('@/lib/store/types').BudgetPlanIntent
  income: number
  lines: DraftLine[]
  reasons: string[]
  risks: string[]
  /** Income minus lines; the engine aims for 0 and routes any remainder to the buffer line. */
  free: number
  /** `spend` when no income is known and `income` is the expected spending plus a cushion. */
  basis?: 'income' | 'spend'
}
