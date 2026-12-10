'use client'

import { countedDebtPayments, countedDebts } from '@/lib/spending/exclusion'
import { useMemo } from 'react'
import { useLocale, useT } from '@/lib/i18n'
import { formatLocalized } from '@/lib/i18n/dateFormat'
import { useShallow } from 'zustand/react/shallow'
import { currentCycle } from '@/lib/settings/payCycle'
import { differenceInCalendarMonths, parseISO, isWithinInterval } from 'date-fns'
import { borrowGoalSchedule, borrowScheduleStart } from '@/lib/debts/borrowGoal'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useMonthlyStats } from '@/hooks/useMonthlyStats'
import { debtFamily, type DebtFamily } from '@/lib/debts/debtFamily'
import { isOwedToUser } from '@/lib/debts/debtDirection'
import {
  calculateDebtRemaining,
  totalPaidTowardDebt,
  goldGramsToMoney,
} from '@/lib/utils/calculations'
import { convertCurrency } from '@/lib/utils/currency'
import {
  computeCreditCardOutstanding,
  isCardPlanTick,
  getCurrentBillingCycleExpenses,
  sumExpensesInDebtCurrency,
  getNextCreditCardDueDate,
  daysUntilDue,
  creditUtilizationRatio,
} from '@/lib/debt/computeCreditCardBalance'
import { cardDue } from '@/lib/debt/cardDue'
import { debtOutlook, debtSchedule, type ScheduledDebtPayment } from '@/lib/debts/debtSchedule'
import { paidAsEntered } from '@/lib/debts/paymentAmounts'
import { installmentOverdueDays, installmentPaymentsCompleted, nextInstallmentDueFormatted } from '@/lib/debts/installmentSchedule'
import { findProviderBrand } from '@/lib/constants/installmentProviders'
import { decomposePaymentMethodName, providerInitials } from '@/lib/payment/paymentMethodDefaults'
import type { Currency, Debt, DebtGoal, DebtPayment, GoldKarat } from '@/lib/store/types'

/** Family accent colours: theme tokens, so they resolve per light/dark. */
export const FAMILY_ACCENT: Record<DebtFamily, string> = {
  borrow: 'var(--color-cat-1)',
  credit_card: 'var(--color-cat-6)',
  installment: 'var(--color-cat-5)',
}

export interface BorrowVM {
  id: string
  name: string
  avatarInit: string
  /** Counterparty name, shown under the debt name when it differs. */
  person?: string
  relation?: string
  dir: 'owe' | 'owed'
  total: number
  paid: number
  remaining: number
  /** What is left in the main currency (gold at today’s price, 0 without one). */
  remainingBase: number
  currency: string
  accent: string
  gold?: { grams: number; karat: GoldKarat }
  goal?: { by: string; per: number; cadence: DebtGoal['paymentFrequency']; remaining: number; next?: string; onTrack: boolean }
}

export interface CreditCardVM {
  id: string
  bank: string
  initials: string
  last4?: string
  color: string
  currency: string
  limit?: number
  outstanding: number
  remainingBase: number
  utilPct: number | null
  overBy: number
  regularDue: number
  installmentDue: number
  allDue: number
  after: number
  due?: string
  daysLeft?: number
  /** Installment plans paid on this card: owed once, inside the card (LOGIC_SPEC card plan). */
  plans?: { n: number; monthly: number; left: number }
}

export interface InstallmentVM {
  id: string
  item: string
  providerName: string
  brandColor: string
  logoSlug?: string
  count: number
  paid: number
  per: number
  every: NonNullable<Debt['installmentFrequency']>
  remaining: number
  remainingBase: number
  currency: string
  next?: string
  /** Local days the next unpaid instalment is past due; 0 when it is not. */
  overdueDays: number
  method?: string
  onCardLast4?: string
  /** The card debt this plan is paid on; such a plan shows under its card, not in the Installments list. */
  onCardId?: string
}

export type ScheduledPaymentVM = ScheduledDebtPayment

export interface PaymentVM {
  id: string
  family: DebtFamily
  name: string
  method?: string
  amount: number
  currency: string
  date: string
}

export interface ClearedVM {
  id: string
  family: DebtFamily
  name: string
  original: number
  currency: string
  clearedMonth: string
  /** Whole months from the start (or creation) to the day it was cleared. */
  months: number
  history: { date: string; method?: string; amount: number; currency: string }[]
}

export interface AssignCandidateVM {
  id: string
  amount: number
  currency: string
  method: string
  date: string
  /** An active installment plan whose per-cycle amount matches this payment, if any. */
  debtId?: string
}

function paidInBase(debt: Debt, payments: DebtPayment[], base: Currency, rates: Record<string, number>, gpg: number, goldOk: boolean): number {
  const paid = totalPaidTowardDebt(debt.id, payments)
  if (paid <= 0) return 0
  if (debt.isGold && !goldOk) return 0
  return debt.isGold ? goldGramsToMoney(paid, gpg, debt.goldKarat) : convertCurrency(paid, debt.currency, base, rates)
}

/**
 * All view models the redesigned Debt tab needs, computed once from the store.
 * Keeps the components dumb + data-driven (handoff §10).
 */
export function useDebtTabData() {
  const stats = useMonthlyStats()
  const t = useT()
  const { locale } = useLocale()
  const { debts, debtPayments, paymentMethods, settings, exchangeRates, goldPricePerGram, goldPriceAvailable } = useFinanceStore(
    useShallow((s) => ({
      debts: countedDebts(s.debts, s.paymentMethods),
      debtPayments: countedDebtPayments(s.debtPayments, s.debts, s.paymentMethods),
      paymentMethods: s.paymentMethods,
      settings: s.settings,
      exchangeRates: s.exchangeRates,
      goldPricePerGram: s.goldPricePerGram,
      goldPriceAvailable: s.goldPriceAvailable !== false,
    })),
  )
  const expenses = useFinanceStore((s) => s.expenses)
  const recurring = useFinanceStore((s) => s.recurringDebtPayments)
  const base = settings.baseCurrency

  return useMemo(() => {
    const active = debts.filter((d) => d.status !== 'cleared')
    const balanceCtx = { expenses, exchangeRates, allDebts: debts }
    const paymentsFor = (id: string) => debtPayments.filter((p) => p.debtId === id)
    const last4Of = (pmId?: string) => (pmId ? paymentMethods.find((m) => m.id === pmId)?.last4 : undefined)
    // What is left in the main currency, for section totals: gold at today's price (0 without one), else converted.
    const leftInBase = (d: Debt, left: number) =>
      d.isGold ? (goldPriceAvailable ? goldGramsToMoney(left, goldPricePerGram, d.goldKarat) : 0) : convertCurrency(left, d.currency, base, exchangeRates)

    // --- portfolio totals ---
    const owed = stats.debtRemainingTotal
    // Same population as `owed` (what the user owes): money coming back from a loan they gave is not debt paid off.
    // A card-plan instalment ticked on the card moved no money (the card bill did): only real payments count as paid off.
    const paidPayments = (d: (typeof debts)[number]) => {
      const card = d.linkedCreditCardDebtId ? debts.find((x) => x.id === d.linkedCreditCardDebtId) : undefined
      return card ? paymentsFor(d.id).filter((p) => !isCardPlanTick(p, card)) : paymentsFor(d.id)
    }
    const paidOff = debts.filter((d) => !isOwedToUser(d)).reduce((s, d) => s + paidInBase(d, paidPayments(d), base, exchangeRates, goldPricePerGram, goldPriceAvailable), 0)
    const everBorrowed = owed + paidOff
    const clearedPct = everBorrowed > 0 ? Math.round((paidOff / everBorrowed) * 100) : 0

    const counts = { borrow: 0, credit_card: 0, installment: 0 } as Record<DebtFamily, number>
    for (const d of active) counts[debtFamily(d)] += 1

    // --- installment plans linked to a card (for the card's "all due") ---
    const installmentPerByCard = new Map<string, number>()
    for (const d of active) {
      if (d.debtType === 'installment' && d.linkedCreditCardDebtId && d.installmentAmount) {
        installmentPerByCard.set(d.linkedCreditCardDebtId, (installmentPerByCard.get(d.linkedCreditCardDebtId) ?? 0) + d.installmentAmount)
      }
    }

    // --- borrow cards ---
    const borrow: BorrowVM[] = active
      .filter((d) => debtFamily(d) === 'borrow')
      .map((d) => {
        const pays = paymentsFor(d.id)
        const paid = totalPaidTowardDebt(d.id, pays)
        const remaining = calculateDebtRemaining(d, pays, balanceCtx)
        const g = d.goal
        return {
          id: d.id,
          name: d.name || d.personName || d.person || '—',
          avatarInit: (d.name || d.personName || d.person || '?').trim().charAt(0).toUpperCase(),
          person: d.personName || d.person || undefined,
          relation: d.relationship,
          dir: d.direction === 'they_owe' ? 'owed' : 'owe',
          total: d.startingBalance,
          paid,
          remaining,
          remainingBase: leftInBase(d, remaining),
          currency: d.currency,
          accent: d.isGold ? 'var(--color-brand-gold)' : d.direction === 'they_owe' ? 'var(--color-brand-green)' : 'var(--color-brand-primary)',
          gold: d.isGold && d.goldKarat ? { grams: remaining, karat: d.goldKarat } : undefined,
          goal: g ? ((): BorrowVM['goal'] => {
            const { elapsed, next: nextDate } = borrowGoalSchedule(borrowScheduleStart(d), g.paymentFrequency)
            // On track = paid at least what the schedule expects by now (capped at total).
            const expected = Math.min(g.calculatedAmount * elapsed, d.startingBalance)
            return {
              by: formatLocalized(parseISO(g.targetDate), 'MMM yyyy', locale),
              per: g.calculatedAmount,
              cadence: g.paymentFrequency,
              remaining: g.calculatedAmount > 0 ? Math.ceil(remaining / g.calculatedAmount) : 0,
              next: formatLocalized(nextDate, 'MMM d', locale),
              onTrack: paid + 1e-6 >= expected,
            }
          })() : undefined,
        }
      })

    // --- credit cards ---
    const cards: CreditCardVM[] = active
      .filter((d) => d.debtType === 'credit_card')
      .map((d) => {
        const outstanding = computeCreditCardOutstanding(d, expenses, debtPayments, exchangeRates, debts)
        const cycle = getCurrentBillingCycleExpenses(d, expenses, exchangeRates)
        const { regularDue, installmentDue, allDue, after } = cardDue({
          outstanding,
          cycleCharges: sumExpensesInDebtCurrency(cycle.expenses, d.currency as Currency, exchangeRates),
          installmentDue: installmentPerByCard.get(d.id) ?? 0,
        })
        const dueIso = getNextCreditCardDueDate(d, new Date())
        const pm = paymentMethods.find((m) => m.id === d.linkedPaymentMethodId)
        // The stored name already carries the `••1234` suffix (composePaymentMethodName),
        // so strip it here — surfaces render the provider + `••last4` exactly once.
        const bank = decomposePaymentMethodName(d.name, pm?.last4 ?? undefined).provider
        return {
          id: d.id,
          bank,
          initials: providerInitials(bank) || 'CC',
          last4: pm?.last4 ?? undefined,
          color: 'var(--color-cat-6)',
          currency: d.currency,
          limit: d.creditLimit,
          outstanding,
          remainingBase: leftInBase(d, outstanding),
          utilPct: creditUtilizationRatio(outstanding, d.creditLimit) != null ? Math.round(creditUtilizationRatio(outstanding, d.creditLimit)! * 100) : null,
          overBy: d.creditLimit != null ? Math.max(0, outstanding - d.creditLimit) : 0,
          regularDue,
          installmentDue,
          allDue,
          after,
          due: dueIso ?? undefined,
          daysLeft: dueIso ? daysUntilDue(dueIso, new Date()) : undefined,
        }
      })

    // --- installment plans ---
    const installments: InstallmentVM[] = active
      .filter((d) => debtFamily(d) === 'installment')
      .map((d) => {
        const pays = paymentsFor(d.id)
        const paid = installmentPaymentsCompleted(d, pays)
        const remaining = calculateDebtRemaining(d, pays, balanceCtx)
        const count = d.installmentCount ?? 0
        const per = d.installmentAmount ?? 0
        const brand = findProviderBrand(
          (d.installmentProviderName ?? '').toLowerCase().replace(/\s+/g, '') || d.installmentProvider,
        )
        const cardLast4 = d.linkedCreditCardDebtId
          ? last4Of(debts.find((x) => x.id === d.linkedCreditCardDebtId)?.linkedPaymentMethodId)
          : undefined
        const lastPay = pays.length ? [...pays].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0] : undefined
        const method =
          (d.linkedPaymentMethodId && paymentMethods.find((m) => m.id === d.linkedPaymentMethodId)?.name) ||
          (lastPay?.paymentMethodId && paymentMethods.find((m) => m.id === lastPay.paymentMethodId)?.name) ||
          undefined
        return {
          id: d.id,
          item: d.name,
          providerName: brand?.name ?? d.installmentProviderName ?? t.debts.installmentFallback,
          brandColor: brand?.color ?? 'var(--color-cat-5)',
          logoSlug: brand?.slug,
          count,
          paid,
          per,
          every: d.installmentFrequency ?? 'monthly',
          remaining,
          remainingBase: leftInBase(d, remaining),
          currency: d.currency,
          next: nextInstallmentDueFormatted(d, paid, locale) ?? undefined,
          overdueDays: installmentOverdueDays(d, paid),
          method,
          onCardLast4: cardLast4 ?? undefined,
          onCardId: d.linkedCreditCardDebtId || undefined,
        }
      })
    for (const card of cards) {
      const mine = installments.filter((p) => p.onCardId === card.id)
      if (mine.length) card.plans = { n: mine.length, monthly: mine.reduce((s, p) => s + p.per, 0), left: mine.reduce((s, p) => s + p.remaining, 0) }
    }

    // --- payments feed (newest first) ---
    const payments: PaymentVM[] = [...debtPayments]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .map((p) => {
        const d = debts.find((x) => x.id === p.debtId)
        return {
          id: p.id,
          family: d ? debtFamily(d) : 'borrow',
          name: d?.name || d?.person || '—',
          method: p.paymentMethodId ? paymentMethods.find((m) => m.id === p.paymentMethodId)?.name : undefined,
          ...paidAsEntered(p, d?.currency ?? base),
          date: p.date,
        }
      })

    // --- cleared vault ---
    const cleared: ClearedVM[] = debts
      .filter((d) => d.status === 'cleared')
      .sort((a, b) => new Date(b.clearedAt ?? 0).getTime() - new Date(a.clearedAt ?? 0).getTime())
      .map((d) => ({
        id: d.id,
        family: debtFamily(d),
        name: d.name || d.person || '—',
        original: d.startingBalance,
        currency: d.currency,
        clearedMonth: d.clearedAt ? formatLocalized(parseISO(d.clearedAt), 'MMM yyyy', locale) : '—',
        months: d.clearedAt ? Math.max(1, differenceInCalendarMonths(parseISO(d.clearedAt), parseISO((d.startDate || d.createdAt).slice(0, 10)))) : 0,
        history: paymentsFor(d.id)
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
          .map((p) => ({
            date: p.date,
            method: p.paymentMethodId ? paymentMethods.find((m) => m.id === p.paymentMethodId)?.name : undefined,
            ...paidAsEntered(p, d.currency),
          })),
      }))

    // --- assign-payment candidate: an SMS-booked Installment expense not yet tied
    // to a plan (the needsConfirm fallback path). Surface the most recent one.
    const cand = expenses
      .filter((e) => e.category === 'Installment' && !e.linkedDebtId && !e.isDebtPayment)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]
    const assignCandidate: AssignCandidateVM | null = cand
      ? {
          id: cand.id,
          amount: cand.amount,
          currency: cand.currency,
          method: (cand.paymentMethodId && paymentMethods.find((m) => m.id === cand.paymentMethodId)?.name) || t.debts.paymentFallback,
          date: formatLocalized(parseISO(cand.date), 'MMM d', locale),
          debtId: (() => {
            const matches = active.filter(
              (d) => debtFamily(d) === 'installment' && d.currency === cand.currency && Math.abs((d.installmentAmount ?? 0) - cand.amount) < 0.5,
            )
            return matches.length === 1 ? matches[0].id : undefined // ambiguous: let the user choose
          })(),
        }
      : null

    // --- hero stats: one scheduled payment per debt (recurring plan > installment cycle > payoff goal) ---
    const now = new Date()
    const toBase = (amount: number, currency: string) => convertCurrency(amount, currency, base, exchangeRates)
    const { scheduled, ends } = debtSchedule(active, { payments: debtPayments, recurring, remaining: (d, pays) => calculateDebtRemaining(d, pays, balanceCtx), toBase }, now)
    const cycle = currentCycle(now, settings.monthStartDay)
    const outlook = debtOutlook(scheduled, ends, now, cycle.end)
    const lastClearedAt = debts.reduce<Date | null>((best, d) => {
      if (d.status !== 'cleared' || !d.clearedAt) return best
      const at = parseISO(d.clearedAt)
      return !best || at > best ? at : best
    }, null)
    const paidThisMonth = debtPayments
      .filter((p) => isWithinInterval(parseISO(p.date), { start: cycle.start, end: cycle.end }))
      .reduce((sum, p) => {
        const d = debts.find((x) => x.id === p.debtId)
        if (d?.isGold && (p.originalAmount == null || p.paymentCurrency === 'XAU')) return goldPriceAvailable ? sum + goldGramsToMoney(p.amountPaid, goldPricePerGram, d.goldKarat) : sum
        const paid = paidAsEntered(p, d?.currency ?? base)
        return sum + toBase(paid.amount, paid.currency)
      }, 0)

    return {
      nextPayment: outlook.next,
      upcoming: outlook.ahead,
      overdue: outlook.overdue,
      dueThisMonth: outlook.dueAhead,
      debtFreeDate: outlook.debtFreeDate,
      unplannedCount: outlook.unplanned,
      lastClearedAt,
      paidThisMonth,
      owed,
      paidOff,
      borrowedTotal: everBorrowed,
      clearedPct,
      counts,
      borrow,
      cards,
      installments,
      payments,
      cleared,
      assignCandidate,
      base,
    }
  }, [debts, debtPayments, recurring, paymentMethods, expenses, base, exchangeRates, goldPricePerGram, goldPriceAvailable, settings.monthStartDay, stats.debtRemainingTotal, t, locale])
}
