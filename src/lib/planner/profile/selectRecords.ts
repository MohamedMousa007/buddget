// The store selectors: the finance store's records, as the planner reads them (document 26, section 3.1). The values
// the app derives (a balance from the ledger, what is left on a debt, the next payday, a holding's price) come in
// through `reads`, so this stays pure and needs no clock: the caller wires `computeBalances`, `calculateDebtRemaining`,
// the payday schedule and the price table, and passes `asOf`.
// Records the app's own totals leave out are left out here too: closed, excluded and unconfirmed accounts, cleared
// debts, income that has ended or is a one-off, goals that are not active.
import type { Debt, FinanceStore, IncomeSource, InvestmentHolding, PaymentMethod } from '@/lib/store/types'
import type { PlannerRecords, TourFields } from './fromStore'

export interface StoreReads {
  /** The account's ledger balance in its own currency (`computeBalances().get(id).balance`); undefined = not known. */
  balanceOf(pm: PaymentMethod): number | undefined
  /** What is left on the debt (`calculateDebtRemaining`), in the debt's currency. */
  debtRemaining(d: Debt): number
  /** The holding's value at the app's price and that price's date; null = not priced. */
  holdingValue(h: InvestmentHolding): { value: number; asOf?: string } | null
  /** The next payday on or after `asOf`, snapped to a working day (`YYYY-MM-DD`); null = none. */
  nextPayday(s: IncomeSource): string | null
}

export type StoreSlices = Pick<FinanceStore, 'profile' | 'settings' | 'paymentMethods' | 'incomeSources' | 'subscriptions' | 'savingsAccounts' | 'investmentHoldings' | 'debts' | 'goals'>

/** The tour's fields read structurally: present on the onboarding stack, absent on main (absent = ask). */
function tourFieldsOf(onboarding: object | null | undefined): TourFields {
  const o = (onboarding ?? {}) as TourFields
  return { ...(o.tour ? { tour: o.tour } : {}), ...(o.incomeVaries ? { incomeVaries: o.incomeVaries } : {}) }
}

const live = (pm: PaymentMethod) => !pm.closedAt && !pm.excluded && !pm.provisional
const ongoing = (s: IncomeSource, asOf: string) => s.isRecurring && !(s.effectiveEnd && s.effectiveEnd < asOf)

export function selectPlannerRecords(store: StoreSlices, reads: StoreReads, asOf: string): PlannerRecords {
  const fp = store.profile.financialProfile ?? null
  // A card revolves: marked settled it still owes what is on it (as the debts total counts it).
  const debts = store.debts.filter((d) => d.status !== 'cleared' || d.debtType === 'credit_card')
  return {
    id: store.profile.id,
    profile: {
      country: store.profile.country,
      currency: store.settings.baseCurrency,
      financialProfile: fp && { housing: fp.housing, dependents: fp.dependents, hasCar: fp.hasCar, supportsOthers: fp.supportsOthers, incomeStability: fp.incomeStability, onboarding: tourFieldsOf(fp.onboarding) },
    },
    paymentMethods: store.paymentMethods.filter(live).map((pm) => ({ id: pm.id, name: pm.name, type: pm.type, currency: pm.currency, parentId: pm.parentId, balance: reads.balanceOf(pm) })),
    incomeSources: store.incomeSources.filter((s) => ongoing(s, asOf)).map((s) => ({
      id: s.id, name: s.name, amount: s.amount, currency: s.currency, recurringFrequency: s.recurringFrequency, irregular: s.irregular,
      dayOfMonth: s.dayOfMonth, paydayDays: s.paydayDays, paymentMethodId: s.paymentMethodId, nextPayday: reads.nextPayday(s) ?? undefined,
    })),
    subscriptions: store.subscriptions.map((s) => ({ id: s.id, name: s.name, amount: s.amount, currency: s.currency, billingCycle: s.billingCycle, status: s.status, billingDay: s.billingDay, nextBillingDate: s.nextBillingDate })),
    savingsAccounts: store.savingsAccounts.map((s) => ({ id: s.id, name: s.name, currency: s.currency, currentBalance: s.currentBalance, heldInPaymentMethodId: s.heldInPaymentMethodId, maturityDate: s.maturityDate })),
    holdings: store.investmentHoldings.map((h) => {
      const v = reads.holdingValue(h)
      return { id: h.id, name: h.name, assetType: h.assetType, quantity: h.quantity, currency: h.currency, karat: h.karat, ...(v ? { value: v.value, ...(v.asOf ? { priceDate: v.asOf.slice(0, 10) } : {}) } : {}) }
    }),
    debts: debts.map((d) => ({
      id: d.id, name: d.name, currency: d.currency, debtType: d.debtType, direction: d.direction, relationship: d.relationship, creditor: d.creditor,
      installmentProviderName: d.installmentProviderName, personName: d.personName, installmentAmount: d.installmentAmount, installmentFrequency: d.installmentFrequency,
      installmentCount: d.installmentCount, paymentDueDay: d.paymentDueDay, interestFree: d.interestFree, creditLimit: d.creditLimit,
      linkedPaymentMethodId: d.linkedPaymentMethodId, balance: reads.debtRemaining(d),
      apr: d.apr, rateType: d.rateType, standing: d.standing, repaymentAgreed: d.repaymentAgreed, paysInFull: d.paysInFull, cardPayment: d.cardPayment, statementDay: d.statementDay,
      ...(d.expectedBy ? { expectedBy: d.expectedBy } : {}),
      // An instalment whose first payment is still ahead is not paid before it (device round 4, finding 11).
      ...(d.debtType === 'installment' && d.startDate && d.startDate.slice(0, 10) > asOf ? { firstDue: d.startDate.slice(0, 10) } : {}),
    })),
    goals: store.goals.filter((g) => g.status === 'active').map((g) => ({ id: g.id, name: g.name, currency: g.currency, targetAmount: g.targetAmount, targetDate: g.targetDate, monthlyContribution: g.monthlyContribution, manualCurrentAmount: g.manualCurrentAmount, priority: g.priority, ...(g.createdAt ? { createdAt: g.createdAt } : {}) })),
  }
}
