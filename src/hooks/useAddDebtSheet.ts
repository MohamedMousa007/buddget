'use client'

import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { localTodayISO } from '@/lib/utils/localDate'
import { clockOf, editedDayFollowingAt, manualOccurredAt } from '@/lib/time/occurredAt'
import { useShallow } from 'zustand/react/shallow'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { paymentExpenseMoney } from '@/lib/debts/paymentAmounts'
import {
  convertPaymentToDebtUnit,
  computeDebtPaymentRecord,
  calculateDebtRemaining,
  isDebtFullyPaid,
  type DebtBalanceContext,
} from '@/lib/utils/calculations'
import { formatFlex, formatAmount } from '@/lib/utils/formatters'
import { isSettlementPlan } from '@/lib/debt/bnpl'
import { isOwedToUser, settlesWithoutExpense } from '@/lib/debts/debtDirection'
import { parseCardDay, parseCardPercent } from '@/lib/debts/cardTerms'
import { reconcileDebtSchedule } from '@/lib/debts/recurringDebtDueHandlers'
import { MAX_INSTALLMENT_COUNT, settleInstallmentAmount } from '@/lib/debts/installmentPlan'
import { useSubmitOnce } from '@/hooks/useSubmitOnce'
import { installmentPaymentsCompleted } from '@/lib/debts/installmentSchedule'
import { clampDebtFiatToAllowed, clampFiatToAllowed } from '@/lib/utils/currencyPickerOptions'
import { findInstallmentProviderMeta, findProviderBrand } from '@/lib/constants/installmentProviders'
import type {
  Currency,
  Debt,
  DebtCurrency,
  DebtKind,
  DebtReceivedVia,
  DebtRecurringFrequency,
  GoldKarat,
  InstallmentItemType,
  InstallmentProvider,
} from '@/lib/store/types'
import { borrowScheduleStart, goalAmountPerPayment, goalDurationFromTarget, goalTargetDate, type GoalFrequency, type GoalUnit } from '@/lib/debts/borrowGoal'
import { useActionToast } from '@/components/ui/ActionToast'
import { useT } from '@/lib/i18n'
import { defaultMethodId, storedMethodId } from '@/lib/accounts/resolve'
import { recurringDueDayFor } from '@/lib/utils/recurringDebtPayments'
import { settlePrompt } from '@/lib/prompts/settle'
import { principalDuplicateKey } from '@/lib/debts/principalDuplicate'
import { debtPayMethodId } from '@/lib/debts/debtPayMethod'
import { switchBorrowGold, type GoldSwitchMemo } from '@/lib/debts/borrowGold'
import { BLANK_DEBT_DRAFT, debtDraftDirty, debtDraftMissing, draftOfDebt } from '@/lib/debts/debtDraft'
import { EMPTY_PLAN_DRAFT, aprOutOfRange, debtPlanPatch, personLender, planDraftOfDebt, type DebtPlanDraft } from '@/lib/debts/planFields'
import { bookCardPlanPurchase } from '@/lib/debts/cardPlanPurchase'
import { findPrincipalMatch, linkedExpensePatch, linkedIncomePatch, principalAccount, principalLegAt, principalLegFields, principalMovesByDefault } from '@/lib/debts/principalLeg'

type NewDebtPayload = Omit<Debt, 'id' | 'createdAt'>

export type AddDebtHook = ReturnType<typeof useAddDebtSheet>

function isDebtListedAsActive(d: { status?: 'active' | 'cleared' }): boolean {
  return d.status !== 'cleared'
}

/**
 * State and handlers for the add-debt / record-payment bottom sheet.
 */
export function useAddDebtSheet() {
  const showToast = useActionToast()
  const tI18n = useT()
  const {
    addDebt,
    addCreditCardDebt,
    updateDebt,
    deleteDebt,
    addDebtPayment,
    addDebtPaymentWithExpense,
    addRecurringDebtPayment,
    updateExpense,
    updateIncomeEvent,
    debts,
    debtPayments,
    expenses,
    incomeEvents,
    incomeSources,
    paymentMethods,
    settings,
    exchangeRates,
    goldPricePerGram,
    goldPriceAvailable,
  } = useFinanceStore(
    useShallow((s) => ({
      addDebt: s.addDebt,
      addCreditCardDebt: s.addCreditCardDebt,
      updateDebt: s.updateDebt,
      deleteDebt: s.deleteDebt,
      addDebtPayment: s.addDebtPayment,
      addDebtPaymentWithExpense: s.addDebtPaymentWithExpense,
      addRecurringDebtPayment: s.addRecurringDebtPayment,
      updateExpense: s.updateExpense,
      updateIncomeEvent: s.updateIncomeEvent,
      debts: s.debts,
      debtPayments: s.debtPayments,
      expenses: s.expenses,
      incomeEvents: s.incomeEvents,
      incomeSources: s.incomeSources,
      paymentMethods: s.paymentMethods,
      settings: s.settings,
      exchangeRates: s.exchangeRates,
      goldPricePerGram: s.goldPricePerGram,
      goldPriceAvailable: s.goldPriceAvailable !== false,
    })),
  )
  const {
    activeModal,
    setActiveModal,
    debtSheetPaymentOnly,
    debtSheetPrefillDebtId,
    debtSheetPayFull,
    resetDebtSheetIntent,
    editingDebtId,
    setEditingDebtId,
    debtSheetGoalIntent: goalIntent,
    debtSheetLenderRow: lenderRow,
  } = useSettingsStore()
  const isPayDebtFlow = activeModal === 'payDebt'
  const isEditFlow = activeModal === 'editDebt'
  // "For your plan" shows on every borrow and instalment sheet: from the builder, and when adding or editing on the Debts tab.
  const planFields = true
  const isOpen = activeModal === 'addDebt' || activeModal === 'payDebt' || activeModal === 'editDebt'
  const editingDebt = isEditFlow ? debts.find((d) => d.id === editingDebtId) : undefined
  const submit = useSubmitOnce(isOpen)
  const currencyLocked = !!editingDebt && debtPayments.some((p) => p.debtId === editingDebt.id)

  const [payDebtStep, setPayDebtStep] = useState<'select' | 'form'>('select')
  const [mode, setMode] = useState<'new' | 'payment'>('new')
  const [debtType, setDebtType] = useState<DebtKind>('personal')
  const [name, setName] = useState('')
  const [person, setPerson] = useState('')
  const [startingBalance, setTypedBalance] = useState('')
  /** Gold-backed was switched with no live price, so the amount was cleared; the form says so until it is typed again. */
  const [amountCleared, setAmountCleared] = useState(false)
  const goldMemo = useRef<GoldSwitchMemo | null>(null)
  const setStartingBalance = useCallback((v: string) => { setTypedBalance(v); setAmountCleared(false) }, [])
  const [currency, setCurrency] = useState<DebtCurrency>(
    () => useFinanceStore.getState().settings.baseCurrency as DebtCurrency
  )
  const [receivedVia, setReceivedVia] = useState<DebtReceivedVia>('cash')
  const isGold = receivedVia === 'gold'
  const [goldKarat, setGoldKarat] = useState<GoldKarat>(24)
  const [relationship, setRelationship] = useState('')
  const [direction, setDirection] = useState<'i_owe' | 'they_owe'>('i_owe')
  const [creditor, setCreditor] = useState('')
  const [installmentItemName, setInstallmentItemName] = useState('')
  /** The Add installment item chip; unset = the form's first chip (Phone) for a new plan, Other for a legacy one. */
  const [installmentItemType, setInstallmentItemType] = useState<InstallmentItemType | undefined>(undefined)
  const [installmentItemIcon, setInstallmentItemIcon] = useState<string | undefined>(undefined)
  const [installmentCount, setInstallmentCount] = useState('12')
  const [installmentFrequency, setInstallmentFrequency] = useState<
    'weekly' | 'monthly' | 'quarterly' | 'annually'
  >('monthly')
  const [installmentStartDate, setInstallmentStartDate] = useState(() =>
    localTodayISO()
  )
  const [ccLast4, setCcLast4] = useState('')
  const [ccCreditLimit, setCcCreditLimit] = useState('')
  const [ccPaymentDueDay, setCcPaymentDueDay] = useState('15')
  const [ccGraceDays, setCcGraceDays] = useState('55')
  const [ccMinPercent, setCcMinPercent] = useState('5')
  const [installmentProvider, setInstallmentProvider] = useState<InstallmentProvider>('other')
  const [installmentProviderName, setInstallmentProviderName] = useState('')
  const [installmentProviderSlug, setInstallmentProviderSlug] = useState<string | undefined>(undefined)
  const [linkedCreditCardDebtId, setLinkedCreditCardDebtId] = useState('')
  /** Installment "Paid with": the plan's default card, preselected when a payment is recorded. */
  const [installmentPaidWith, setInstallmentPaidWith] = useState('')
  // Payoff goal (borrow only) — set inline in the add-borrow sheet (§4).
  // Budget Builder (planFields / lenderRow): the "For your plan" answers and whether the lender is a bank or company.
  const [plan, setPlanDraft] = useState<DebtPlanDraft>(EMPTY_PLAN_DRAFT)
  const [lenderCompany, setLenderCompany] = useState(false)
  const setPlan = useCallback((patch: Partial<DebtPlanDraft>) => setPlanDraft((p) => ({ ...p, ...patch })), [])
  const [goalEnabled, setGoalEnabled] = useState(false)
  const [goalDuration, setGoalDuration] = useState('12')
  const [goalUnit, setGoalUnit] = useState<GoalUnit>('months')
  const [goalCadence, setGoalCadence] = useState<GoalFrequency>('monthly')

  const [selectedDebtId, setSelectedDebtId] = useState(debts[0]?.id || '')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentCurrency, setPaymentCurrency] = useState<string>(settings.baseCurrency)
  const [paymentDate, setPaymentDate] = useState(localTodayISO())
  /** A time picked in the date card (`HH:mm`); '' = the current time, as the pill shows. */
  const [paymentTime, setPaymentTime] = useState('')
  /** The borrow or lend time picked with its date (`HH:mm`); '' = the current time, as the pill shows. */
  const [borrowTime, setBorrowTime] = useState('')
  const [paymentNotes, setPaymentNotes] = useState('')
  const [paymentMethodId, setPaymentMethodId] = useState(
    () => defaultMethodId(paymentMethods)
  )
  // Principal leg (create only): null = follow the default answer.
  const [principalMovedChoice, setPrincipalMoved] = useState<boolean | null>(null)
  const [principalLinkChoice, setPrincipalLinked] = useState<boolean | null>(null)
  const [principalNow, setPrincipalNow] = useState(() => Date.now())
  const [paymentRateError, setPaymentRateError] = useState('')
  const [paymentScheduleMode, setPaymentScheduleMode] = useState<'one_time' | 'recurring'>('one_time')
  const [recurringFrequency, setRecurringFrequency] = useState<DebtRecurringFrequency>('monthly')
  const prevIsOpen = useRef(false)
  const prefilledId = useRef<string | null>(null)

  // Edit flow: prefill the same per-type Add form from the debt being edited (§4).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- one-time prefill when the edit sheet opens */
    if (!isOpen) { prefilledId.current = null; return }
    if (!isEditFlow || !editingDebt || prefilledId.current === editingDebt.id) return
    prefilledId.current = editingDebt.id
    const dd = editingDebt
    // A bank or company lender is a `general` debt; with the lender row on it edits on the borrow form's own path.
    setLenderCompany(lenderRow && dd.debtType === 'general')
    setPlanDraft(planDraftOfDebt(dd))
    setDebtType(lenderRow && dd.debtType === 'general' ? 'personal' : dd.debtType ?? 'personal')
    setName(dd.name ?? '')
    setPerson(dd.personName ?? dd.person ?? '')
    setRelationship(dd.relationship ?? '')
    setDirection(dd.direction ?? 'i_owe')
    setReceivedVia(dd.receivedVia ?? 'cash')
    setCurrency(dd.currency)
    if (dd.goldKarat) setGoldKarat(dd.goldKarat)
    setStartingBalance(String(dd.startingBalance ?? ''))
    setCreditor(dd.creditor ?? '')
    setInstallmentStartDate(dd.startDate ?? dd.createdAt.slice(0, 10))
    setBorrowTime(clockOf(dd.principalAt, dd.startDate ?? dd.createdAt.slice(0, 10)))
    if (dd.debtType === 'installment') {
      setInstallmentItemName(dd.name ?? '')
      setInstallmentItemType(dd.installmentItemType)
      setInstallmentItemIcon(dd.installmentItemIcon)
      setInstallmentCount(String(dd.installmentCount ?? 12))
      if (dd.installmentFrequency) setInstallmentFrequency(dd.installmentFrequency)
      setInstallmentProvider(dd.installmentProvider ?? 'other')
      setInstallmentProviderName(dd.installmentProviderName ?? '')
      setInstallmentProviderSlug(findProviderBrand((dd.installmentProviderName ?? '').toLowerCase().replace(/\s+/g, ''))?.slug)
      setLinkedCreditCardDebtId(dd.linkedCreditCardDebtId ?? '')
      setInstallmentPaidWith(dd.defaultPaymentMethodId ?? '')
    }
    if (dd.goal) {
      const { duration, unit } = goalDurationFromTarget(dd.goal.targetDate, borrowScheduleStart(dd))
      setGoalEnabled(true)
      setGoalDuration(String(duration))
      setGoalUnit(unit)
      setGoalCadence(dd.goal.paymentFrequency)
    } else if (goalIntent) {
      setGoalEnabled(true)
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, isEditFlow, editingDebt, goalIntent, lenderRow, setStartingBalance])

  const debtBalanceCtx: DebtBalanceContext | undefined = useMemo(
    () => ({ expenses, exchangeRates, allDebts: debts }),
    [expenses, exchangeRates, debts]
  )

  const payableDebts = useMemo(
    () =>
      debts.filter(
        (d) => isDebtListedAsActive(d) && !isDebtFullyPaid(d, debtPayments, debtBalanceCtx)
      ),
    [debts, debtPayments, debtBalanceCtx]
  )

  const payableRows = useMemo(
    () => payableDebts.map((debt) => ({ debt, remaining: calculateDebtRemaining(debt, debtPayments, debtBalanceCtx) })),
    [payableDebts, debtPayments, debtBalanceCtx]
  )

  const selectedDebt = debts.find((d) => d.id === selectedDebtId)
  const selectedPayable = payableDebts.find((d) => d.id === selectedDebtId)
  const selectedRemaining = selectedDebt ? calculateDebtRemaining(selectedDebt, debtPayments, debtBalanceCtx) : 0

  const closeSheet = useCallback(() => {
    resetDebtSheetIntent()
    setEditingDebtId(null)
    setActiveModal(null)
    setPayDebtStep('select')
  }, [resetDebtSheetIntent, setActiveModal, setEditingDebtId])

  // §6: adding a credit card must use the unified payment-method sheet (locked to
  // Credit card), never a duplicate form. Redirect the family choice there.
  const chooseDebtType = useCallback(
    (k: DebtKind) => {
      if (k === 'credit_card') {
        // Switch sheets without ever closing: a watcher keeps listening and the plan flag carries to the card sheet.
        const keepPlan = useSettingsStore.getState().debtSheetPlanFields
        resetDebtSheetIntent()
        setEditingDebtId(null)
        setPayDebtStep('select')
        setActiveModal('addCreditCard')
        if (keepPlan) useSettingsStore.setState({ debtSheetPlanFields: true })
        return
      }
      setDebtType(k)
    },
    [resetDebtSheetIntent, setEditingDebtId, setActiveModal],
  )

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- sync selected debt when list loads or id is empty */
    if (debts.length > 0 && !selectedDebtId) {
      setSelectedDebtId(debts[0].id)
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [debts, selectedDebtId])

  useEffect(() => {
    if (!isOpen) return
    if (debtType === 'installment' && receivedVia === 'gold') {
      /* eslint-disable react-hooks/set-state-in-effect -- installment plans are fiat-only in this flow */
      setReceivedVia('cash')
      setCurrency(settings.baseCurrency as DebtCurrency)
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    if (debtType === 'credit_card' && receivedVia === 'gold') {
      setReceivedVia('cash')
      setCurrency(settings.baseCurrency as DebtCurrency)
    }
  }, [debtType, receivedVia, isOpen, settings.baseCurrency])

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- BNPL defaults when switching provider */
    if (installmentProvider === 'tabby' || installmentProvider === 'tamara') {
      setInstallmentCount('4')
      setInstallmentFrequency('monthly')
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [installmentProvider])

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- default linked card when list loads */
    if (debtType !== 'installment' || installmentProvider !== 'credit_card') return
    const list = debts.filter((d) => d.debtType === 'credit_card')
    if (list.length === 0) return
    if (!linkedCreditCardDebtId || !list.some((d) => d.id === linkedCreditCardDebtId)) {
      setLinkedCreditCardDebtId(list[0].id)
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [debtType, installmentProvider, debts, linkedCreditCardDebtId])

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- keep payment target on a payable debt while sheet open */
    if (!isOpen) return
    if (mode !== 'payment' && !debtSheetPaymentOnly && !isPayDebtFlow) return
    if (payableDebts.length === 0) return
    const sel = debts.find((d) => d.id === selectedDebtId)
    if (!sel || isDebtFullyPaid(sel, debtPayments, debtBalanceCtx)) {
      setSelectedDebtId(payableDebts[0].id)
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [
    isOpen,
    mode,
    debtSheetPaymentOnly,
    isPayDebtFlow,
    debts,
    debtPayments,
    payableDebts,
    selectedDebtId,
    debtBalanceCtx,
  ])

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- reset currency when sheet opens */
    if (isOpen && !prevIsOpen.current) {
      setPaymentCurrency(settings.baseCurrency)
      if (receivedVia !== 'gold') setCurrency(settings.baseCurrency as DebtCurrency)
      if (isPayDebtFlow) {
        setPayDebtStep('select')
      }
    }
    prevIsOpen.current = isOpen
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, settings.baseCurrency, receivedVia, isPayDebtFlow])

  // The default method is seeded once per opening: a later paymentMethods change (a sync pull, a balance refresh)
  // must not overwrite the account the user already picked.
  const methodSeeded = useRef(false)
  const prefillSeeded = useRef<string | null>(null)
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- apply payment-only intent and defaults when sheet opens */
    if (!isOpen) { methodSeeded.current = false; prefillSeeded.current = null; return }
    if (debtSheetPaymentOnly && debtSheetPrefillDebtId) {
      setMode('payment')
      // Once per asked-for debt: a debt picked in the sheet ("Which debt?") must survive a later paymentMethods change.
      if (prefillSeeded.current !== debtSheetPrefillDebtId) {
        prefillSeeded.current = debtSheetPrefillDebtId
        setSelectedDebtId(debtSheetPrefillDebtId)
      }
    } else if (!debtSheetPaymentOnly && !isPayDebtFlow) {
      setMode('new')
    }
    if (!methodSeeded.current) {
      methodSeeded.current = true
      setPaymentMethodId(defaultMethodId(paymentMethods))
      setPrincipalNow(Date.now())
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, debtSheetPaymentOnly, debtSheetPrefillDebtId, paymentMethods, isPayDebtFlow])

  // Default the pay amount to what's sensible per family (installment → per, else remaining).
  const payAmountPrefilled = useRef<string | null>(null)
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- prefill default pay amount once per debt */
    const inPayForm = (isPayDebtFlow && payDebtStep === 'form') || debtSheetPaymentOnly
    if (!isOpen || !inPayForm || !selectedDebt) { if (!isOpen) payAmountPrefilled.current = null; return }
    if (payAmountPrefilled.current === selectedDebt.id) return
    payAmountPrefilled.current = selectedDebt.id
    const def = !debtSheetPayFull && selectedDebt.debtType === 'installment' && selectedDebt.installmentAmount
      ? settleInstallmentAmount(
          selectedDebt.installmentAmount,
          selectedRemaining,
          selectedDebt.installmentCount
            ? { count: selectedDebt.installmentCount, completed: installmentPaymentsCompleted(selectedDebt, debtPayments.filter((p) => p.debtId === selectedDebt.id)) }
            : undefined,
        )
      : selectedRemaining
    if (def > 0) setPaymentAmount(String(Math.round(def * 100) / 100))
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, isPayDebtFlow, payDebtStep, debtSheetPaymentOnly, debtSheetPayFull, selectedDebt, selectedRemaining, debtPayments])

  // A payment starts on the plan's default card (installments); once per debt per opening, so a manual pick sticks.
  const methodPresetFor = useRef(new Set<string>())
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- preselect the debt's default card in the pay flow */
    if (!isOpen) { methodPresetFor.current.clear(); return }
    const inPayFlow = mode === 'payment' || debtSheetPaymentOnly || (isPayDebtFlow && payDebtStep === 'form')
    if (!inPayFlow || !selectedDebtId || methodPresetFor.current.has(selectedDebtId)) return
    const d = debts.find((x) => x.id === selectedDebtId)
    if (!d) return
    methodPresetFor.current.add(selectedDebtId)
    setPaymentMethodId(debtPayMethodId(d, paymentMethods, useFinanceStore.getState()))
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, mode, debtSheetPaymentOnly, isPayDebtFlow, payDebtStep, selectedDebtId, debts, paymentMethods])

  // Every pay flow starts in the debt's own unit (grams for gold); a manual pick sticks for that debt.
  const currencyDefaultedFor = useRef(new Set<string>())
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- default payment currency to selected debt */
    if (!isOpen) { currencyDefaultedFor.current.clear(); return }
    const inPayFlow = mode === 'payment' || debtSheetPaymentOnly || (isPayDebtFlow && payDebtStep === 'form')
    if (!inPayFlow || currencyDefaultedFor.current.has(selectedDebtId)) return
    const d = debts.find((x) => x.id === selectedDebtId)
    if (!d) return
    currencyDefaultedFor.current.add(selectedDebtId)
    setPaymentCurrency(d.isGold ? 'XAU' : String(d.currency))
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, mode, debtSheetPaymentOnly, isPayDebtFlow, payDebtStep, selectedDebtId, debts])

  const resetForm = useCallback(() => {
    setDebtType('personal')
    setName('')
    setPerson('')
    setStartingBalance('')
    setCurrency(settings.baseCurrency as DebtCurrency)
    setReceivedVia('cash')
    setRelationship('')
    setDirection('i_owe')
    setCreditor('')
    setInstallmentItemName('')
    setInstallmentItemType(undefined)
    setInstallmentItemIcon(undefined)
    setInstallmentCount('12')
    setInstallmentFrequency('monthly')
    setInstallmentStartDate(localTodayISO())
    setPaymentAmount('')
    setPaymentCurrency(settings.baseCurrency)
    setPaymentDate(localTodayISO())
    setPaymentTime('')
    setBorrowTime('')
    setPaymentNotes('')
    setPaymentRateError('')
    setPaymentScheduleMode('one_time')
    setRecurringFrequency('monthly')
    setCcLast4('')
    setCcCreditLimit('')
    setCcPaymentDueDay('15')
    setCcGraceDays('55')
    setCcMinPercent('5')
    setInstallmentProvider('other')
    setInstallmentProviderName('')
    setInstallmentProviderSlug(undefined)
    setLinkedCreditCardDebtId('')
    setInstallmentPaidWith('')
    setGoalEnabled(false)
    setGoalDuration('12')
    setGoalUnit('months')
    setGoalCadence('monthly')
    setPrincipalMoved(null)
    setPrincipalLinked(null)
    setAmountCleared(false)
    setPlanDraft(EMPTY_PLAN_DRAFT)
    setLenderCompany(false)
    goldMemo.current = null
  }, [settings.baseCurrency, setStartingBalance])

  // Closing by any route (X, backdrop, back, discard) clears the form, so the next add sheet starts empty.
  const wasOpen = useRef(false)
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- reset the form when the sheet closes */
    if (wasOpen.current && !isOpen) resetForm()
    wasOpen.current = isOpen
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, resetForm])

  // Did creating this debt move an account? Asked only for a new personal debt through a tracked account of the
  // user's own (never a credit card, BNPL or gold). A ledger row that already is this money is linked instead.
  const principalAcct = useMemo(
    () => (!isEditFlow && debtType === 'personal' && !isGold ? principalAccount(paymentMethodId, paymentMethods, direction) : null),
    [isEditFlow, debtType, isGold, paymentMethodId, paymentMethods, direction],
  )
  const principalMatch = useMemo(() => {
    const amount = parseFloat(startingBalance)
    if (!principalAcct || Number.isNaN(amount)) return null
    return findPrincipalMatch({
      direction, accountId: principalAcct.id, amount, currency: clampDebtFiatToAllowed(settings, currency),
      at: principalNow, expenses, incomeEvents, incomeSources, monthStartDay: settings.monthStartDay, rates: exchangeRates, paymentMethods,
    })
  }, [principalAcct, startingBalance, direction, settings, currency, principalNow, expenses, incomeEvents, incomeSources, exchangeRates, paymentMethods])
  // A transfer out is linked unless the user says otherwise; a credit is only ever linked on the user's own Yes.
  const principalLinked = !!principalMatch && (principalLinkChoice ?? direction === 'they_owe')
  // With a matching row in the ledger the safe default is No: a second leg must be the user's explicit choice.
  const principalMoved = !!principalAcct && !principalLinked
    && (principalMovedChoice ?? (!principalMatch && principalMovesByDefault(principalAcct, principalNow)))

  const canSubmitNewDebt = useMemo(() => {
    if (debtType === 'credit_card') {
      const out = parseFloat(startingBalance)
      if (startingBalance === '' || Number.isNaN(out) || out < 0) return false
      return !!name.trim()
    }
    const total = parseFloat(startingBalance)
    if (!startingBalance || Number.isNaN(total) || total <= 0) return false
    if (planFields && aprOutOfRange(plan.apr)) return false
    if (debtType === 'personal') return !!person.trim()
    if (debtType === 'installment') {
      const n = parseInt(installmentCount, 10)
      const baseOk = !!(installmentItemName.trim() && !Number.isNaN(n) && n > 0 && n <= MAX_INSTALLMENT_COUNT && total / n >= 0.01 && installmentStartDate)
      if (!baseOk) return false
      if (installmentProvider === 'credit_card' && !linkedCreditCardDebtId) return false
      return true
    }
    return !!(name.trim() && person.trim())
  }, [
    debtType,
    installmentCount,
    installmentItemName,
    installmentStartDate,
    installmentProvider,
    linkedCreditCardDebtId,
    name,
    person,
    planFields,
    plan.apr,
    startingBalance,
  ])

  const handleAddDebt = useCallback(() => {
    if (!canSubmitNewDebt || !submit.claim()) return
    const total = parseFloat(startingBalance)
    if (debtType === 'credit_card') {
      const out = Number.isNaN(total) ? 0 : Math.max(0, total)
      addCreditCardDebt(
        {
          name: name.trim(),
          person: '',
          description: undefined,
          startingBalance: out,
          currency: clampDebtFiatToAllowed(settings, currency),
          isGold: false,
          notes: undefined,
          emoji: '💳',
          creditLimit: ccCreditLimit.trim() ? parseFloat(ccCreditLimit) : undefined,
          paymentDueDay: parseCardDay(ccPaymentDueDay) ?? undefined,
          gracePeriodDays: Number.isNaN(parseInt(ccGraceDays, 10)) ? 55 : parseInt(ccGraceDays, 10),
          minimumPaymentPercent: parseCardPercent(ccMinPercent) ?? 5,
        },
        { name: name.trim(), last4: ccLast4.trim() || undefined }
      )
      showToast(tI18n.common.toastDebtAdded)
      resetForm()
      closeSheet()
      return
    }
    const baseEmoji = isGold ? '🪙' : '💳'
    const payload: NewDebtPayload = {
      name: debtType === 'installment' ? installmentItemName.trim() : name.trim(),
      person:
        debtType === 'installment'
          ? 'Installment'
          : debtType === 'general'
            ? person.trim() || creditor.trim() || 'General'
            : person.trim(),
      description: undefined,
      startingBalance: total,
      currency: isGold ? 'XAU' : clampDebtFiatToAllowed(settings, currency),
      isGold,
      goldKarat: isGold ? goldKarat : undefined,
      notes: undefined,
      debtType,
      emoji: baseEmoji,
      status: 'active',
      receivedVia,
    }

    if (debtType === 'personal') {
      payload.relationship = relationship.trim() || undefined
      payload.direction = direction
      payload.personName = person.trim()
      payload.startDate = installmentStartDate
      // Inline payoff goal (borrow only): fixed per-payment amount from the chosen
      // duration + frequency — never a rate.
      const goalSpan = parseFloat(goalDuration)
      if (goalEnabled && goalSpan > 0 && direction === 'i_owe') {
        payload.goal = {
          targetDate: goalTargetDate(goalSpan, goalUnit, borrowScheduleStart({ startDate: installmentStartDate, createdAt: new Date().toISOString() })),
          paymentFrequency: goalCadence,
          calculatedAmount: goalAmountPerPayment(total, goalSpan, goalUnit, goalCadence),
        }
      }
    }
    if (debtType === 'installment') {
      // Shariaa: track only fixed figures — the per-installment slice is total ÷ count,
      // never a rate. No interest is computed, stored, or displayed anywhere.
      const n = Math.max(1, parseInt(installmentCount, 10) || 1)
      const per = total / n
      payload.installmentCount = n
      payload.installmentFrequency = installmentFrequency
      payload.startDate = installmentStartDate
      payload.installmentAmount = Math.round(per * 100) / 100
      payload.installmentProvider = installmentProvider
      payload.installmentItemType = installmentItemType ?? (isEditFlow ? undefined : 'phone')
      payload.installmentItemIcon = payload.installmentItemType === 'other' ? installmentItemIcon : undefined
      payload.installmentProviderName = installmentProviderName || findInstallmentProviderMeta(installmentProvider)?.name
      if (installmentProvider === 'credit_card' && linkedCreditCardDebtId) {
        payload.linkedCreditCardDebtId = linkedCreditCardDebtId
      }
      // A new plan's "Paid with" shows the app default until the user picks one, so what was shown is what is saved.
      // Editing writes only what was stored or picked, never stamping the app default onto an older plan.
      const paidWith = installmentPaidWith || (isEditFlow ? '' : paymentMethodId)
      payload.defaultPaymentMethodId = paidWith ? storedMethodId(paidWith, paymentMethods) : undefined
    }
    if (debtType === 'general') {
      payload.creditor = creditor.trim() || undefined
    }
    // Budget Builder: a bank or company lender is stored `general`; the plan group rides in this same write.
    const lenderIsCompany = lenderRow && debtType === 'personal' && direction === 'i_owe' && lenderCompany
    if (lenderIsCompany) payload.debtType = 'general'
    if (planFields && (debtType === 'personal' || debtType === 'installment')) {
      Object.assign(payload, debtPlanPatch(debtType === 'installment' ? 'installment' : 'borrow', plan, { direction, family: personLender(direction, lenderRow && lenderCompany), payment: !isGold }))
    }

    if (isEditFlow && editingDebt) {
      const { status: _status, emoji: _emoji, ...rest } = payload
      void _status; void _emoji
      // Payments are stored in the debt's unit: its currency, gold flag, karat and kind never change under them.
      const { currency: _cur, isGold: _gold, goldKarat: _karat, receivedVia: _via, ...unlocked } = rest
      void _cur; void _gold; void _karat; void _via
      // A borrow or lend whose money moved keeps the picked day and time on that move.
      const savedDay = editingDebt.startDate ?? editingDebt.createdAt.slice(0, 10)
      const legAccount = editingDebt.principalPaymentMethodId ? paymentMethods.find((m) => m.id === editingDebt.principalPaymentMethodId) : undefined
      const editedAt = debtType === 'personal' && editingDebt.principalPaymentMethodId
        ? editedDayFollowingAt(installmentStartDate, borrowTime, { day: savedDay, clock: clockOf(editingDebt.principalAt, savedDay), at: editingDebt.principalAt })
        : undefined
      const principalAt = editedAt && legAccount ? principalLegAt(legAccount, editedAt) : editedAt
      updateDebt(editingDebt.id, { ...(currencyLocked ? unlocked : rest), ...(principalAt ? { principalAt } : {}) })
      // A plan linked to a card while editing gets its purchase on the card (once; an existing charge is linked).
      bookCardPlanPurchase(editingDebt.id)
    } else {
      // A borrow or lend moved the money on its picked day and time; other debts book it now.
      const movedAt = debtType === 'personal' ? manualOccurredAt(installmentStartDate, borrowTime) : new Date().toISOString()
      const leg = principalAcct && principalMoved ? principalLegFields(principalAcct, total, payload.currency, movedAt) : {}
      const debtId = addDebt({ ...payload, ...leg })
      bookCardPlanPurchase(debtId)
      if (principalLinked && principalMatch) {
        if (principalMatch.kind === 'expense') updateExpense(principalMatch.id, linkedExpensePatch(debtId))
        else updateIncomeEvent(principalMatch.id, linkedIncomePatch(debtId))
      } else if (principalMatch && 'principalAt' in leg) {
        // The user saw this row and booked the money apart from it: that is the answer, the duplicate check stays quiet.
        settlePrompt(principalDuplicateKey(debtId, principalMatch.id))
      }
    }

    showToast(tI18n.common.toastDebtAdded)
    resetForm()
    closeSheet()
  }, [
    isEditFlow,
    editingDebt,
    currencyLocked,
    updateDebt,
    addCreditCardDebt,
    addDebt,
    canSubmitNewDebt,
    ccCreditLimit,
    ccGraceDays,
    ccLast4,
    ccMinPercent,
    ccPaymentDueDay,
    closeSheet,
    creditor,
    currency,
    debtType,
    direction,
    goalEnabled,
    goalDuration,
    goalUnit,
    goalCadence,
    installmentCount,
    installmentFrequency,
    installmentItemName,
    installmentItemType,
    installmentItemIcon,
    installmentProvider,
    installmentProviderName,
    installmentStartDate,
    borrowTime,
    installmentPaidWith,
    paymentMethodId,
    paymentMethods,
    isGold,
    linkedCreditCardDebtId,
    receivedVia,
    name,
    person,
    relationship,
    resetForm,
    settings,
    startingBalance,
    goldKarat,
    showToast,
    tI18n,
    submit,
    principalAcct,
    principalMoved,
    principalLinked,
    principalMatch,
    updateExpense,
    updateIncomeEvent,
    plan,
    planFields,
    lenderRow,
    lenderCompany,
  ])

  const handleAddPayment = useCallback(() => {
    if (!selectedDebtId || !selectedDebt) return
    const amount = parseFloat(paymentAmount)
    if (Number.isNaN(amount) || amount <= 0) return
    setPaymentRateError('')

    const payCur =
      paymentCurrency === 'XAU' && selectedDebt.isGold
        ? 'XAU'
        : clampFiatToAllowed(settings, paymentCurrency as Currency)

    if (paymentScheduleMode === 'recurring') {
      if (!submit.claim()) return
      const pmId = storedMethodId(paymentMethodId || defaultMethodId(paymentMethods), paymentMethods)
      addRecurringDebtPayment({
        debtId: selectedDebtId,
        amount,
        currency: payCur as Currency,
        frequency: recurringFrequency,
        nextDueDate: paymentDate,
        dueDay: recurringDueDayFor(recurringFrequency, paymentDate),
        paymentMethodId: pmId,
        isActive: true,
        notes: paymentNotes || undefined,
      })
      showToast(tI18n.common.toastDebtPaymentRecorded)
      resetForm()
      closeSheet()
      return
    }

    // Live payments, not the render's closure: an exiting sheet's handler still holds the pre-payment list.
    const computed = computeDebtPaymentRecord(
      selectedDebt,
      amount,
      payCur,
      settings.baseCurrency,
      exchangeRates,
      goldPricePerGram,
      useFinanceStore.getState().debtPayments,
      debtBalanceCtx
    )
    if (!computed.ok) {
      setPaymentRateError(computed.error)
      return
    }
    if (!submit.claim()) return
    const { amountInDebtUnit, amountInBase, rateAtEntry } = computed
    const pmId = storedMethodId(paymentMethodId || defaultMethodId(paymentMethods), paymentMethods)
    if (settlesWithoutExpense(selectedDebt)) {
      addDebtPayment({
        debtId: selectedDebtId,
        date: paymentDate,
        occurredAt: manualOccurredAt(paymentDate, paymentTime),
        amountPaid: amountInDebtUnit,
        paymentMethodId: pmId,
        paymentCurrency: payCur,
        originalAmount: amount,
        amountInPrimary: amountInBase,
        rateAtEntry,
        notes: paymentNotes || undefined,
      })
      reconcileDebtSchedule(selectedDebtId, { amount, currency: payCur })
      showToast(isOwedToUser(selectedDebt) ? tI18n.common.toastRepaymentReceived : tI18n.common.toastDebtPaymentRecorded)
      resetForm()
      closeSheet()
      return
    }
    // BNPL or card plan: purchase counted as spend at checkout → settlement is non-spend
    // (`Installment`). Bank/other installment + person debts keep `Debt` spend.
    const settlement = isSettlementPlan(selectedDebt, paymentMethods)
    const expenseMoney = paymentExpenseMoney(amount, payCur, amountInBase, settings.baseCurrency)
    addDebtPaymentWithExpense(
      {
        debtId: selectedDebtId,
        date: paymentDate,
        occurredAt: manualOccurredAt(paymentDate, paymentTime),
        amountPaid: amountInDebtUnit,
        paymentMethodId: pmId,
        paymentCurrency: payCur,
        originalAmount: amount,
        amountInPrimary: amountInBase,
        rateAtEntry,
        notes: paymentNotes || undefined,
      },
      {
        date: paymentDate,
        description: `${selectedDebt.name || selectedDebt.personName || selectedDebt.person} — ${settlement ? 'installment' : 'debt payment'}`,
        category: settlement ? 'Installment' : 'Debt',
        amount: expenseMoney.amount,
        currency: expenseMoney.currency as Currency,
        paymentMethodId: pmId,
        isRecurring: false,
        notes: paymentNotes || undefined,
        linkedDebtId: selectedDebtId,
        isDebtPayment: true,
      }
    )
    reconcileDebtSchedule(selectedDebtId, { amount, currency: payCur })
    showToast(tI18n.common.toastDebtPaymentRecorded)
    resetForm()
    closeSheet()
  }, [
    addDebtPayment,
    addDebtPaymentWithExpense,
    addRecurringDebtPayment,
    closeSheet,
    debtBalanceCtx,
    exchangeRates,
    goldPricePerGram,
    paymentAmount,
    paymentCurrency,
    paymentDate,
    paymentTime,
    paymentMethodId,
    paymentMethods,
    paymentNotes,
    paymentScheduleMode,
    recurringFrequency,
    resetForm,
    selectedDebt,
    selectedDebtId,
    settings,
    showToast,
    tI18n,
    submit,
  ])

  // Gold-backed on: the typed money becomes grams of the chosen karat at today's price; off again: back to money.
  const applyDebtReceivedVia = useCallback(
    (rv: DebtReceivedVia) => {
      const toGold = rv === 'gold'
      if (toGold !== isGold) {
        const r = switchBorrowGold(
          { amount: startingBalance, currency, toGold, memo: goldMemo.current },
          { pricePerGram24k: goldPricePerGram, priceAvailable: goldPriceAvailable, karat: goldKarat, base: settings.baseCurrency, rates: exchangeRates },
        )
        goldMemo.current = r.memo
        setTypedBalance(r.amount)
        setAmountCleared(r.cleared)
        setCurrency(r.currency as DebtCurrency)
      }
      setReceivedVia(rv)
    },
    [isGold, startingBalance, currency, goldPricePerGram, goldPriceAvailable, goldKarat, settings.baseCurrency, exchangeRates]
  )

  const draft = { amount: startingBalance, person, name, item: installmentItemName }
  const hasUnsavedDraft = isOpen && !isPayDebtFlow && !debtSheetPaymentOnly
    && debtDraftDirty(draft, isEditFlow && editingDebt ? draftOfDebt(editingDebt) : BLANK_DEBT_DRAFT)
  const newDebtMissing = debtType === 'personal' || debtType === 'installment' ? debtDraftMissing(debtType, draft) : null

  const selectDebtForPayFlow = useCallback((id: string) => {
    setSelectedDebtId(id)
    setPayDebtStep('form')
  }, [])

  const backToPayDebtList = useCallback(() => {
    setPayDebtStep('select')
    setPaymentAmount('')
    setPaymentRateError('')
  }, [])

  const paymentPreview = useCallback(() => {
    if (!paymentAmount || !selectedDebt) return null
    const amount = parseFloat(paymentAmount)
    if (isNaN(amount) || amount <= 0) return null
    if (selectedDebt.isGold && paymentCurrency !== 'XAU') {
      if (useFinanceStore.getState().goldPriceAvailable === false) return '≈ —'
      const gramsViaHelper = convertPaymentToDebtUnit(
        amount,
        paymentCurrency,
        selectedDebt,
        settings.baseCurrency,
        exchangeRates,
        goldPricePerGram
      )
      return `≈ ${formatFlex(gramsViaHelper)}g of ${selectedDebt.goldKarat || 24}K gold`
    }
    if (!selectedDebt.isGold && paymentCurrency !== selectedDebt.currency) {
      const converted = convertPaymentToDebtUnit(
        amount,
        paymentCurrency,
        selectedDebt,
        settings.baseCurrency,
        exchangeRates,
        goldPricePerGram
      )
      return `≈ ${formatAmount(converted, selectedDebt.currency)}`
    }
    return null
  }, [
    exchangeRates,
    goldPricePerGram,
    paymentAmount,
    paymentCurrency,
    selectedDebt,
    settings.baseCurrency,
  ])

  const installmentPreview = useMemo(() => {
    const total = parseFloat(startingBalance)
    const n = parseInt(installmentCount, 10)
    if (!startingBalance || Number.isNaN(total) || Number.isNaN(n) || n <= 0) return null
    const per = total / n
    return Math.round(per * 100) / 100
  }, [installmentCount, startingBalance])

  const creditCardDebts = useMemo(() => debts.filter((d) => d.debtType === 'credit_card'), [debts])

  const handleDeleteDebt = useCallback(() => {
    if (editingDebt) deleteDebt(editingDebt.id)
    resetForm()
    closeSheet()
  }, [editingDebt, deleteDebt, resetForm, closeSheet])

  return {
    isOpen,
    closeSheet,
    debtSheetPaymentOnly,
    isPayDebtFlow,
    isEditFlow,
    editingDebt,
    currencyLocked,
    handleDeleteDebt,
    payDebtStep,
    payableRows,
    selectDebtForPayFlow,
    backToPayDebtList,
    mode,
    setMode,
    debtType,
    setDebtType: chooseDebtType,
    name,
    setName,
    person,
    setPerson,
    startingBalance,
    setStartingBalance,
    currency,
    setCurrency,
    receivedVia,
    applyDebtReceivedVia,
    goldKarat,
    setGoldKarat,
    relationship,
    setRelationship,
    direction,
    setDirection,
    creditor,
    setCreditor,
    ccLast4,
    setCcLast4,
    ccCreditLimit,
    setCcCreditLimit,
    ccPaymentDueDay,
    setCcPaymentDueDay,
    ccGraceDays,
    setCcGraceDays,
    ccMinPercent,
    setCcMinPercent,
    creditCardDebts,
    installmentProvider,
    setInstallmentProvider,
    installmentProviderName,
    setInstallmentProviderName,
    installmentProviderSlug,
    setInstallmentProviderSlug,
    goalEnabled,
    setGoalEnabled,
    goalIntent,
    goalDuration,
    setGoalDuration,
    goalUnit,
    setGoalUnit,
    goalCadence,
    setGoalCadence,
    linkedCreditCardDebtId,
    setLinkedCreditCardDebtId,
    installmentPaidWith,
    setInstallmentPaidWith,
    installmentItemName,
    setInstallmentItemName,
    installmentItemType,
    setInstallmentItemType,
    installmentItemIcon,
    setInstallmentItemIcon,
    installmentCount,
    setInstallmentCount,
    installmentFrequency,
    setInstallmentFrequency,
    installmentStartDate,
    setInstallmentStartDate,
    installmentPreview,
    canSubmitNewDebt,
    hasUnsavedDraft,
    newDebtMissing,
    amountCleared,
    selectedDebtId,
    setSelectedDebtId,
    paymentAmount,
    setPaymentAmount,
    paymentCurrency,
    setPaymentCurrency,
    paymentDate,
    setPaymentDate,
    paymentTime,
    setPaymentTime,
    borrowTime,
    setBorrowTime,
    paymentNotes,
    setPaymentNotes,
    paymentMethodId,
    setPaymentMethodId,
    principalAccount: principalAcct,
    principalMatch,
    principalLinked,
    setPrincipalLinked,
    principalMoved,
    setPrincipalMoved,
    paymentRateError,
    setPaymentRateError,
    paymentScheduleMode,
    setPaymentScheduleMode,
    recurringFrequency,
    setRecurringFrequency,
    payableDebts,
    selectedDebt,
    selectedPayable,
    selectedRemaining,
    paymentMethods,
    settings,
    handleAddDebt,
    handleAddPayment,
    paymentPreview,
    planFields,
    lenderRow,
    plan,
    setPlan,
    lenderCompany,
    setLenderCompany,
  }
}
