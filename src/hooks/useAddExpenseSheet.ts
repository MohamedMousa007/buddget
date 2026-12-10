'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { localTodayISO } from '@/lib/utils/localDate'
import { addMonths } from 'date-fns'
import { useShallow } from 'zustand/react/shallow'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { computeCreditCardOutstanding } from '@/lib/debt/computeCreditCardBalance'
import { formatFlex } from '@/lib/utils/formatters'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { shouldAskCashOnHand } from '@/lib/accounts/cashOnHand'
import { FIAT_CURRENCIES } from '@/lib/constants/finance'
import { clampFiatToAllowed } from '@/lib/utils/currencyPickerOptions'
import type { Currency, Expense, PaymentMethod, SpendExclusion } from '@/lib/store/types'
import { matchPaymentMethodForExpense } from '@/lib/modals/matchPaymentMethodForExpense'
import { usePlanCategories } from '@/hooks/usePlanCategories'
import { useActionToast } from '@/components/ui/ActionToast'
import { useT } from '@/lib/i18n'
import { bnplPlanDebt, bnplSplitIssue } from '@/lib/debts/bnplSplit'
import { useSubmitOnce } from '@/hooks/useSubmitOnce'
import { defaultMethodId, storedMethodId } from '@/lib/accounts/resolve'
import { ensureCashAccount } from '@/lib/accounts/actions'
import { canonicalAmount, currencyDecimals, parseLocalizedAmount } from '@/lib/ui/amountParse'
import { manualOccurredAt } from '@/lib/time/occurredAt'
import { asksDestination, cardTransferBlocked, transferDestinations, transferTarget } from '@/lib/accounts/transferTarget'
import { CASH_OUT_CATEGORY, cashOutDestination } from '@/lib/accounts/cashOutRow'

/** Default BNPL first-installment due: same day next month. */
function firstOfNextMonth(): string {
  return localTodayISO(addMonths(new Date(), 1))
}

/** Default funding card for BNPL installments — a non-BNPL method (can't fund Tabby from Tabby). */
function nonBnplDefaultId(pms: PaymentMethod[], expenses: readonly Expense[]): string {
  return defaultMethodId(pms.filter((m) => m.type !== 'bnpl'), expenses)
}

/**
 * The form's method: the one the user picked (or a prefill set), else the current default. The sheet is mounted once with
 * the app, so a default copied into state at mount would ignore one set later (Samsung round 3: a default card opened on Cash).
 */
export function expenseFormMethodId(chosen: string | null, pms: readonly PaymentMethod[], expenses: readonly Expense[]): string {
  return chosen ?? defaultMethodId(pms, expenses)
}

export function useAddExpenseSheet() {
  const showToast = useActionToast()
  const t = useT()
  const { addExpense, addDebt, addRecurringDebtPayment, paymentMethods, settings, debtPayments, debts, expenses, exchangeRates } =
    useFinanceStore(
      useShallow((s) => ({
        addExpense: s.addExpense,
        addDebt: s.addDebt,
        addRecurringDebtPayment: s.addRecurringDebtPayment,
        paymentMethods: s.paymentMethods,
        settings: s.settings,
        debtPayments: s.debtPayments,
        debts: s.debts,
        expenses: s.expenses,
        exchangeRates: s.exchangeRates,
      }))
    )
  const { activeModal, setActiveModal, expensePrefill, setExpensePrefill } = useSettingsStore()
  const isOpen = activeModal === 'addExpense'
  const { categoryChipOptions } = usePlanCategories()
  const submit = useSubmitOnce(isOpen)

  const [date, setDate] = useState(localTodayISO())
  /** A time picked in the date card (`HH:mm`); '' = the current time, as the pill shows. */
  const [clock, setClock] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState<Currency>(settings.baseCurrency)
  const [category, setCategory] = useState<string>('')
  const [subcategory, setSubcategory] = useState<string | undefined>(undefined)
  const [chosenMethodId, setPaymentMethodId] = useState<string | null>(null)
  const paymentMethodId = useMemo(() => expenseFormMethodId(chosenMethodId, paymentMethods, expenses), [chosenMethodId, paymentMethods, expenses])
  const [notes, setNotes] = useState('')
  /** L-08: where a Transfer lands; kept across a category flip, written only for a Transfer. */
  const [toMethodId, setToMethodId] = useState<string | null>(null)
  const [spendExclusion, setSpendExclusion] = useState<SpendExclusion | undefined>(undefined)
  const [owedBy, setOwedBy] = useState('')
  const [submitError, setSubmitError] = useState('')
  const skipNextDefaultCurrencySync = useRef(false)

  // BNPL "split into installments" (only meaningful when the PM is a `bnpl` type).
  const [splitInstallments, setSplitInstallments] = useState(false)
  const [installmentCount, setInstallmentCount] = useState(4)
  const [installmentFirstDue, setInstallmentFirstDue] = useState(firstOfNextMonth())
  const [fundingMethodId, setFundingMethodId] = useState(nonBnplDefaultId(paymentMethods, expenses))
  const selectedPm = paymentMethods.find((m) => m.id === paymentMethodId)
  const isBnplPurchase = selectedPm?.type === 'bnpl'
  const splitIssue = isBnplPurchase && splitInstallments ? bnplSplitIssue({ fundingMethodId, firstDue: installmentFirstDue, purchaseDate: date }) : null
  const splitError = splitIssue === 'funding' ? t.moneyFlows.splitNeedsFunding : splitIssue === 'firstDue' ? t.moneyFlows.splitFirstDueInvalid : undefined

  const toAsked = asksDestination(category, paymentMethodId, paymentMethods)
  const toDestinations = useMemo(() => transferDestinations(paymentMethods, paymentMethodId, currency, category), [paymentMethods, paymentMethodId, currency, category])
  const toTarget = transferTarget(category, paymentMethodId, toMethodId, paymentMethods, currency)
  // With nowhere else to go (one account), the Transfer saves as before; otherwise it waits for the destination.
  const toRequired = toAsked && toDestinations.length > 0 && !toTarget
  // T-1: a credit card or BNPL plan cannot send a Transfer; the sheet steers to Top up (a D46 cash advance).
  const cardBlocked = cardTransferBlocked(category, paymentMethodId, paymentMethods)

  const creditCardOutstandingHint = useMemo(() => {
    const pm = paymentMethods.find((m) => m.id === paymentMethodId)
    if (!pm || pm.type !== 'credit_card') return null
    const cardDebt = debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === pm.id)
    if (!cardDebt) return null
    const out = computeCreditCardOutstanding(cardDebt, expenses, debtPayments, exchangeRates, debts)
    return { cardName: cardDebt.name, amountLabel: `${out < 0 ? '−' : ''}${formatFlex(out)} ${cardDebt.currency}` }
  }, [paymentMethodId, paymentMethods, debts, debtPayments, expenses, exchangeRates])

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- apply AI/sheet prefill when opening */
    if (isOpen && expensePrefill) {
      skipNextDefaultCurrencySync.current = true
      if (expensePrefill.date) setDate(expensePrefill.date)
      if (expensePrefill.description) setDescription(expensePrefill.description)
      const prefillFiat = expensePrefill.currency && FIAT_CURRENCIES.includes(expensePrefill.currency as Currency)
        ? (expensePrefill.currency as Currency)
        : undefined
      const prefillAmount = parseLocalizedAmount(expensePrefill.amount ?? '', prefillFiat ?? settings.baseCurrency)
      if (prefillAmount > 0) setAmount(String(prefillAmount))
      if (prefillFiat) setCurrency(prefillFiat)
      if (expensePrefill.category) {
        setCategory(expensePrefill.category)
      }
      if (expensePrefill.paymentMethodId && paymentMethods.some((m) => m.id === expensePrefill.paymentMethodId)) {
        setPaymentMethodId(expensePrefill.paymentMethodId)
      } else if (expensePrefill.paymentMethod) {
        const matched = matchPaymentMethodForExpense(expensePrefill.paymentMethod, paymentMethods)
        if (matched) setPaymentMethodId(matched)
      }
      if (expensePrefill.notes) setNotes(expensePrefill.notes)
      setExpensePrefill(null)
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, expensePrefill, setExpensePrefill, paymentMethods, settings])

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- default currency when opening without AI prefill */
    if (!isOpen || expensePrefill) return
    if (skipNextDefaultCurrencySync.current) {
      skipNextDefaultCurrencySync.current = false
      return
    }
    setCurrency(settings.baseCurrency)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, expensePrefill, settings.baseCurrency])

  const resetForm = useCallback(() => {
    setDate(localTodayISO())
    setClock('')
    setDescription('')
    setAmount('')
    setCurrency(settings.baseCurrency)
    setCategory('')
    setSubcategory(undefined)
    setPaymentMethodId(null)
    setNotes('')
    setToMethodId(null)
    setSpendExclusion(undefined)
    setOwedBy('')
    setSubmitError('')
    setSplitInstallments(false)
    setInstallmentCount(4)
    setInstallmentFirstDue(firstOfNextMonth())
    setFundingMethodId(nonBnplDefaultId(paymentMethods, useFinanceStore.getState().expenses))
  }, [paymentMethods, settings.baseCurrency])

  // A 3-decimal amount (KWD 1.234) must not outlive a switch to a 2-decimal currency.
  const changeCurrency = useCallback((next: Currency) => {
    setCurrency(next)
    setAmount((a) => canonicalAmount(a, currencyDecimals(next)))
  }, [])

  const handleClose = useCallback(() => {
    setSubmitError('')
    resetForm()
    setExpensePrefill(null)
    setActiveModal(null)
  }, [resetForm, setActiveModal, setExpensePrefill])

  const handleSubmit = useCallback(() => {
    const cur = expensePrefill?.currency === currency ? currency : clampFiatToAllowed(settings, currency)
    const parsedAmount = parseLocalizedAmount(amount, cur)
    const title = description.trim()
    // No category is preselected (a fast save must not file as the first one), so saving needs a pick.
    if (!title || !(parsedAmount > 0) || !category) return
    if (splitError || toRequired || cardBlocked) return
    if (!submit.claim()) return
    setSubmitError('')
    // BNPL purchase split into a plan: an `installment` debt (remaining =
    // purchase − settlements) + a recurring template that drives the reminders.
    // The purchase counts as spend once; installment settlements are non-spend
    // (see recurringDebtDueHandlers / isBnplPlan).
    //
    // The debt is created BEFORE the expense so the purchase can point at it. That link is
    // what stops net worth counting the purchase twice — once as cash and once as the debt
    // it created — and it cannot be inferred from the payment method, because an unsplit
    // BNPL purchase creates no debt at all.
    let linkedDebtId: string | undefined
    const selPm = paymentMethods.find((m) => m.id === paymentMethodId)
    if (selPm?.type === 'bnpl' && splitInstallments && installmentCount >= 2 && fundingMethodId) {
      const perInstallment = Math.round((parsedAmount / installmentCount) * 100) / 100
      const nm = selPm.name.toLowerCase()
      const provider = nm.includes('tabby') ? 'tabby' : nm.includes('tamara') ? 'tamara' : 'other'
      const debtId = addDebt(
        bnplPlanDebt({ title, total: parsedAmount, currency: cur, provider, count: installmentCount, perInstallment, firstDue: installmentFirstDue, paymentMethodId }),
      )
      addRecurringDebtPayment({
        debtId,
        amount: perInstallment,
        currency: cur,
        paymentMethodId: fundingMethodId,
        frequency: 'monthly',
        nextDueDate: installmentFirstDue,
        dueDay: Number(installmentFirstDue.slice(8, 10)),
        isActive: true,
      })
      linkedDebtId = debtId
    }

    addExpense({
      date,
      occurredAt: manualOccurredAt(date, clock),
      description: title,
      category,
      subcategory,
      amount: parsedAmount,
      currency: cur,
      paymentMethodId,
      toPaymentMethodId: category === CASH_OUT_CATEGORY ? cashOutDestination(category, storedMethodId(paymentMethodId, paymentMethods), toTarget, ensureCashAccount()) : toTarget,
      isRecurring: false,
      notes: notes || undefined,
      linkedDebtId,
      spendExclusion,
      owedBy: spendExclusion === 'for_someone' ? owedBy.trim() || undefined : undefined,
    })

    showToast(t.common.toastExpenseLogged)
    resetForm()
    // The first cash expense asks once how much cash the user holds (docs/SYSTEM_CASH_PLAN.md).
    setActiveModal(shouldAskCashOnHand(paymentMethods, paymentMethodId, useSettingsStore.getState().dismissedBanners) ? 'askCashOnHand' : null)
  }, [
    expensePrefill?.currency,
    splitError,
    toRequired,
    cardBlocked,
    toTarget,
    addExpense,
    addDebt,
    addRecurringDebtPayment,
    amount,
    category,
    subcategory,
    date,
    clock,
    description,
    notes,
    spendExclusion,
    owedBy,
    paymentMethodId,
    resetForm,
    setActiveModal,
    settings,
    currency,
    showToast,
    t,
    paymentMethods,
    splitInstallments,
    installmentCount,
    installmentFirstDue,
    fundingMethodId,
    submit,
  ])

  return {
    isOpen,
    handleClose,
    date,
    setDate,
    clock,
    setClock,
    description,
    setDescription,
    amount,
    setAmount,
    currency,
    setCurrency: changeCurrency,
    category,
    setCategory,
    subcategory,
    setSubcategory,
    paymentMethodId,
    setPaymentMethodId,
    notes,
    setNotes,
    exclusion: { value: spendExclusion, setValue: setSpendExclusion, owedBy, setOwedBy },
    submitError,
    setSubmitError,
    paymentMethods,
    categoryChipOptions,
    handleSubmit,
    creditCardOutstandingHint,
    // The row shows what will be saved: a pick that no longer fits (source moved onto it) reads as not chosen.
    transfer: { toId: toTarget ?? null, setToId: setToMethodId, destinations: toDestinations, required: toRequired, cardBlocked, asked: toAsked },
    installment: {
      isBnplPurchase,
      enabled: splitInstallments,
      setEnabled: setSplitInstallments,
      count: installmentCount,
      setCount: setInstallmentCount,
      firstDue: installmentFirstDue,
      setFirstDue: setInstallmentFirstDue,
      fundingMethodId,
      setFundingMethodId,
      error: splitError,
    },
  }
}
