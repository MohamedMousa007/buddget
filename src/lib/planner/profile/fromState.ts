// The one place the live store is read for the planner: records (through the app's own balance, debt, payday and price
// engines), the builder's answers, today's market and what `planView` will read live. Used by saving a plan, re-opening
// one and the `__planner` QA hook, so all three see the same thing. `now` is passed in; no clock is read here.
import { addDays } from 'date-fns'
import { computeBalances } from '@/lib/accounts/balance'
import { liveDebts, subscriptionsLive, savingGoals } from '@/lib/budget/liveLinks'
import { withSplitShares } from '@/lib/monthEnd/fixedGoals'
import { periodMonths } from '@/lib/goals/goalPlan'
import { lookupAssetPrice } from '@/lib/prices/assetPriceLookup'
import { ledgerOf } from '@/lib/savings/pocketHome'
import { valueInvestmentHolding } from '@/lib/savings/holdingValuation'
import { useAssetPricesStore } from '@/lib/store/useAssetPricesStore'
import type { Debt, FinanceStore, PlannerAnswer } from '@/lib/store/types'
import { calculateDebtRemaining } from '@/lib/utils/calculations'
import { cardPlansOf } from '@/lib/debt/computeCreditCardBalance'
import { tryConvertCurrency } from '@/lib/utils/currency'
import { localTodayISO } from '@/lib/utils/localDate'
import { weekendFirstDayFor } from '@/lib/time/weekStart'
import { paydayDatesForWindow, toISODate } from '@/lib/utils/paydaySchedule'
import { fromStore, type BuilderAnswer, type PlannerRecords } from './fromStore'
import { selectPlannerRecords, type StoreReads } from './selectRecords'
import { replayAnswers } from './confirmAnswer'
import { currenciesIn, cutPlannerSnapshot } from '../market/snapshot'
import { buildPlan } from '../engine/plan'
import { unitOf } from '../money'
import type { LiveAmounts } from '../toBudgetPlan'
import type { Plan, Profile, Snapshot } from '../types'

export type PlannerState = Pick<FinanceStore,
  'profile' | 'settings' | 'paymentMethods' | 'incomeSources' | 'subscriptions' | 'savingsAccounts' | 'investmentHoldings' | 'debts' | 'goals' |
  'expenses' | 'incomeEvents' | 'debtPayments' | 'savingsTransactions' | 'accountAdjustments' | 'exchangeRates' | 'goldPricePerGram' | 'goldPriceAvailable' |
  'lastRatesFetch' | 'lastGoldFetch' | 'plannerAnswers'>

/** The answers as the engine replays them: oldest first, the body with its question id. */
export const answersToBuilder = (rows: readonly PlannerAnswer[]): BuilderAnswer[] => replayAnswers(rows).map((a) => ({ q: a.q, ...(a.body as Omit<BuilderAnswer, 'q'>) }))

const dayOf = (iso: string | null) => (iso ? iso.slice(0, 10) : null)

/**
 * What is left on a debt as the planner reads it. A plan inside a card (§4.10) is owed once: the planner keeps the plan with
 * its own schedule, so the card carries what it owes minus the plan principal still unpaid (a plan with no rate is left in).
 */
export function plannerDebtRemaining(d: Debt, s: Pick<PlannerState, 'debts' | 'debtPayments' | 'expenses' | 'exchangeRates'>): number {
  const ctx = { expenses: s.expenses, exchangeRates: s.exchangeRates, allDebts: s.debts }
  const owed = calculateDebtRemaining(d, s.debtPayments, ctx)
  if (d.debtType !== 'credit_card') return owed
  const plans = cardPlansOf(d, s.debts, s.expenses).reduce((sum, p) =>
    sum + (tryConvertCurrency(calculateDebtRemaining(p, s.debtPayments, ctx), p.currency, d.currency, s.exchangeRates) ?? 0), 0)
  return Math.max(0, owed - plans)
}

/** The app's own derived values, read the way its screens read them. */
export function storeReadsOf(s: PlannerState, now: Date): StoreReads {
  const balances = computeBalances(ledgerOf(s), now.getTime())
  const prices = useAssetPricesStore.getState().prices
  const lookup = (symbol: string, currency: string) => lookupAssetPrice(prices, symbol, currency, now)
  return {
    balanceOf: (pm) => balances.get(pm.id)?.balance,
    debtRemaining: (d) => plannerDebtRemaining(d, s),
    holdingValue: (h) => {
      const v = valueInvestmentHolding(h, lookup)
      if (!v.priced || v.value === null) return null
      // Priced in EGP; the record carries the holding's own currency.
      const value = tryConvertCurrency(v.value, 'EGP', h.currency, s.exchangeRates)
      return value === null ? null : { value, ...(v.asOf ? { asOf: v.asOf } : {}) }
    },
    nextPayday: (src) => {
      const from = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      // The person's own weekend, as the income sheet snaps pay days (device round 4, finding 14).
      const next = paydayDatesForWindow(src, from, addDays(from, 62), false, weekendFirstDayFor(s.settings)).find((d) => d >= from)
      return next ? toISODate(next) : null
    },
  }
}

/** What `planView` will read live for the records a plan links to, in minor units of the plan currency. */
export function liveAmountsOf(s: PlannerState, now: Date): LiveAmounts {
  const base = s.settings.baseCurrency
  const unit = unitOf(base)
  const minor = (x: number) => Math.round(x * unit)
  const debts = liveDebts(s.debts, { debtPayments: s.debtPayments, expenses: s.expenses, base, rates: s.exchangeRates, goldPricePerGram: s.goldPricePerGram, goldPriceAvailable: s.goldPriceAvailable })
  // A goal in the savings split reads as a share, as usePlanView reads it; a share depends on what the person usually keeps: never linked here.
  const goals = savingGoals(withSplitShares(s.goals, s.profile.savingsSplit)).filter((g) => g.fundingMode === 'fixed')
  return {
    debts: new Map(debts.map((d) => [d.debt.id, minor(d.minimum)])),
    goals: new Map(goals.map((g) => [g.id, minor((g.monthlyContribution ?? 0) / periodMonths(g.frequency))])),
    subscriptions: minor(subscriptionsLive(s.subscriptions, base, s.exchangeRates, now).monthly),
    cardDebt: new Map(s.debts.filter((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId).map((d) => [d.linkedPaymentMethodId as string, d.id])),
  }
}

export interface PlannerRead {
  records: PlannerRecords
  profile: Profile
  /** Today's cut of the market for exactly the currencies this profile uses. */
  market: Snapshot
}

/** The profile as of `at` (default today) and today's market. */
export function readPlanner(s: PlannerState, now: Date, at: string = localTodayISO(now)): PlannerRead {
  const records = selectPlannerRecords(s, storeReadsOf(s, now), at)
  const { profile } = fromStore(records, { at, builder: { answers: answersToBuilder(s.plannerAnswers) } })
  const today = localTodayISO(now)
  const market = cutPlannerSnapshot({
    base: s.settings.baseCurrency, country: s.profile.country ?? null, now: today, currencies: currenciesIn(profile),
    rates: s.exchangeRates, ratesFetchedOn: dayOf(s.lastRatesFetch),
    goldPerGram24k: s.goldPriceAvailable ? s.goldPricePerGram : null, goldFetchedOn: dayOf(s.lastGoldFetch),
  })
  return { records, profile, market }
}

/** Builds the plan for the store as it is now, on today's market. */
export function buildPlannerPlan(s: PlannerState, now: Date): { read: PlannerRead; plan: Plan } {
  const read = readPlanner(s, now)
  return { read, plan: buildPlan(read.profile, read.market, { asOf: localTodayISO(now) }) }
}
