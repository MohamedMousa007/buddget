'use client'

import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { localTodayISO } from '@/lib/utils/localDate'
import { useShallow } from 'zustand/react/shallow'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import {
  computeDebtPaymentRecord,
  convertPaymentToDebtUnit,
  isDebtFullyPaid,
  type DebtBalanceContext,
} from '@/lib/utils/calculations'
import { formatAmount } from '@/lib/utils/formatters'
import {
  buildFiatCurrencyPickerOptions,
  clampFiatToAllowed,
} from '@/lib/utils/currencyPickerOptions'
import { selectedPayableDebtId } from '@/lib/debt/selectedPayableDebtId'
import type { Currency, DebtRecurringFrequency } from '@/lib/store/types'
import { defaultMethodId } from '@/lib/accounts/resolve'
import { debtPayMethodId } from '@/lib/debts/debtPayMethod'
import { recurringDueDayFor } from '@/lib/utils/recurringDebtPayments'

export function useRecurringDebtPaymentSheet() {
  const {
    addRecurringDebtPayment,
    debts,
    debtPayments,
    expenses,
    paymentMethods,
    settings,
    exchangeRates,
    goldPricePerGram,
  } = useFinanceStore(
    useShallow((s) => ({
      addRecurringDebtPayment: s.addRecurringDebtPayment,
      debts: s.debts,
      debtPayments: s.debtPayments,
      expenses: s.expenses,
      paymentMethods: s.paymentMethods,
      settings: s.settings,
      exchangeRates: s.exchangeRates,
      goldPricePerGram: s.goldPricePerGram,
    }))
  )
  const { activeModal, setActiveModal } = useSettingsStore()
  const isOpen = activeModal === 'addRecurringDebtPayment'

  const debtBalanceCtx: DebtBalanceContext | undefined = useMemo(
    () => ({ expenses, exchangeRates, allDebts: debts }),
    [expenses, exchangeRates, debts]
  )

  const payableDebts = useMemo(
    () => debts.filter((d) => !isDebtFullyPaid(d, debtPayments, debtBalanceCtx)),
    [debts, debtPayments, debtBalanceCtx]
  )

  const [selectedDebtId, setSelectedDebtId] = useState(payableDebts[0]?.id ?? '')
  const [amount, setAmount] = useState('')
  const [paymentCurrency, setPaymentCurrency] = useState<string>(settings.baseCurrency)
  const [frequency, setFrequency] = useState<DebtRecurringFrequency>('monthly')
  const [nextDueDate, setNextDueDate] = useState(() => localTodayISO())
  const [paymentMethodId, setPaymentMethodId] = useState(
    () => defaultMethodId(paymentMethods)
  )
  const [isActive, setIsActive] = useState(true)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const prevIsOpen = useRef(false)

  const selectedDebt = debts.find((d) => d.id === selectedDebtId)

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- sync default currency when sheet opens */
    if (isOpen && !prevIsOpen.current) {
      setPaymentCurrency(settings.baseCurrency)
    }
    prevIsOpen.current = isOpen
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, settings.baseCurrency])

  const resetForm = useCallback(() => {
    setAmount('')
    setPaymentCurrency(settings.baseCurrency)
    setFrequency('monthly')
    setNextDueDate(localTodayISO())
    setPaymentMethodId(defaultMethodId(paymentMethods))
    setIsActive(true)
    setNotes('')
    setError('')
  }, [paymentMethods, settings.baseCurrency])

  const close = useCallback(() => {
    resetForm()
    setActiveModal(null)
  }, [resetForm, setActiveModal])

  useEffect(() => {
    if (!isOpen) return
    /* eslint-disable react-hooks/set-state-in-effect -- reset defaults when opening */
    if (payableDebts.length > 0) {
      const sel = debts.find((d) => d.id === selectedDebtId)
      if (!sel || isDebtFullyPaid(sel, debtPayments, debtBalanceCtx)) {
        setSelectedDebtId(payableDebts[0].id)
      }
    }
    setPaymentMethodId((current) =>
      paymentMethods.some((m) => m.id === current) ? current : defaultMethodId(paymentMethods),
    )
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, payableDebts, debts, debtPayments, debtBalanceCtx, selectedDebtId, paymentMethods])

  // A schedule starts on the plan's default card (installments); once per debt per opening, so a manual pick sticks.
  const methodPresetFor = useRef(new Set<string>())
  useEffect(() => {
    if (!isOpen) { methodPresetFor.current.clear(); return }
    if (!selectedDebt || methodPresetFor.current.has(selectedDebt.id)) return
    methodPresetFor.current.add(selectedDebt.id)
    setPaymentMethodId(debtPayMethodId(selectedDebt, paymentMethods, { debtPayments }))
  }, [isOpen, selectedDebt, paymentMethods, debtPayments])

  const handleSubmit = useCallback(() => {
    if (!selectedDebtId || !selectedDebt || !amount) return
    const n = parseFloat(amount)
    if (Number.isNaN(n) || n <= 0) return

    setError('')
    const payCur =
      paymentCurrency === 'XAU' && selectedDebt.isGold
        ? 'XAU'
        : clampFiatToAllowed(settings, paymentCurrency as Currency)

    const check = computeDebtPaymentRecord(
      selectedDebt,
      n,
      payCur,
      settings.baseCurrency,
      exchangeRates,
      goldPricePerGram,
      debtPayments,
      debtBalanceCtx
    )
    if (!check.ok) {
      setError(check.error)
      return
    }

    addRecurringDebtPayment({
      debtId: selectedDebtId,
      amount: n,
      currency: payCur as Currency,
      paymentMethodId: paymentMethodId || paymentMethods[0]?.id || '',
      frequency,
      nextDueDate,
      dueDay: recurringDueDayFor(frequency, nextDueDate),
      isActive,
      notes: notes || undefined,
    })
    close()
  }, [
    addRecurringDebtPayment,
    amount,
    close,
    debtBalanceCtx,
    debtPayments,
    exchangeRates,
    frequency,
    goldPricePerGram,
    isActive,
    nextDueDate,
    notes,
    paymentCurrency,
    paymentMethodId,
    paymentMethods,
    selectedDebt,
    selectedDebtId,
    settings,
  ])

  const previewLine = useMemo(() => {
    if (!amount || !selectedDebt) return null
    const n = parseFloat(amount)
    if (Number.isNaN(n) || n <= 0) return null
    if (selectedDebt.isGold && paymentCurrency !== 'XAU') {
      if (useFinanceStore.getState().goldPriceAvailable === false) return '≈ —'
      const grams = convertPaymentToDebtUnit(
        n,
        paymentCurrency,
        selectedDebt,
        settings.baseCurrency,
        exchangeRates,
        goldPricePerGram
      )
      return `≈ ${grams.toFixed(2)}g of ${selectedDebt.goldKarat || 24}K gold`
    }
    if (!selectedDebt.isGold && paymentCurrency !== selectedDebt.currency) {
      const converted = convertPaymentToDebtUnit(
        n,
        paymentCurrency,
        selectedDebt,
        settings.baseCurrency,
        exchangeRates,
        goldPricePerGram
      )
      return `≈ ${formatAmount(converted, selectedDebt.currency)}`
    }
    return null
  }, [amount, exchangeRates, goldPricePerGram, paymentCurrency, selectedDebt, settings.baseCurrency])

  const selectDebtValue = selectedPayableDebtId(payableDebts, selectedDebtId)
  const fiatOptions = useMemo(() => buildFiatCurrencyPickerOptions(settings), [settings])

  return {
    isOpen,
    close,
    payableDebts,
    selectDebtValue,
    selectedDebtId,
    setSelectedDebtId,
    amount,
    setAmount,
    paymentCurrency,
    setPaymentCurrency,
    fiatOptions,
    frequency,
    setFrequency,
    nextDueDate,
    setNextDueDate,
    paymentMethodId,
    setPaymentMethodId,
    paymentMethods,
    isActive,
    setIsActive,
    notes,
    setNotes,
    error,
    setError,
    selectedDebt,
    handleSubmit,
    previewLine,
  }
}
