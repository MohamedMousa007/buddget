'use client'

import { reconcileExclusion } from '@/lib/spending/exclusion'
import { useState, useCallback } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { tryConvertCurrency } from '@/lib/utils/currency'
import { clampFiatToAllowed } from '@/lib/utils/currencyPickerOptions'
import { useT } from '@/lib/i18n'
import { categoryLabel } from '@/lib/i18n/categoryLabel'
import { useActionToast } from '@/components/ui/ActionToast'
import { sameMerchantTargets } from '@/hooks/sameMerchantApply'
import { categorySourceAfterSave } from '@/lib/spending/merchantCategory'
import { usePlanCategories } from '@/hooks/usePlanCategories'
import { useSubmitOnce } from '@/hooks/useSubmitOnce'
import { canonicalAmount, currencyDecimals, parseLocalizedAmount } from '@/lib/ui/amountParse'
import { amountInputText } from '@/lib/ui/amountSanitize'
import type { Expense, Currency, SpendExclusion } from '@/lib/store/types'
import { clockOf, editedOccurredAt } from '@/lib/time/occurredAt'
import { asksDestination, cardTransferBlocked, editedTransferPatch, transferDestinations } from '@/lib/accounts/transferTarget'
import { CASH_OUT_CATEGORY, cashOutEditPatch } from '@/lib/accounts/cashOutRow'
import { ensureCashAccount } from '@/lib/accounts/actions'
import { storedMethodId } from '@/lib/accounts/resolve'

export function useEditExpenseForm(expense: Expense, onClose: () => void) {
  const { updateExpense, paymentMethods, settings, exchangeRates } = useFinanceStore(
    useShallow((s) => ({ updateExpense: s.updateExpense, paymentMethods: s.paymentMethods, settings: s.settings, exchangeRates: s.exchangeRates })),
  )
  const t = useT()
  const toast = useActionToast()
  const { categoryChipOptions } = usePlanCategories()
  const submit = useSubmitOnce()

  const [date, setDate] = useState(expense.date)
  /** The recorded time of day (`HH:mm`), '' when the row has none of its own. */
  const savedClock = clockOf(expense.occurredAt, expense.date)
  const [clock, setClock] = useState(savedClock)
  const [description, setDescription] = useState(expense.description)
  const [amount, setAmount] = useState(amountInputText(expense.amount, expense.currency))
  const [currency, setCurrency] = useState<Currency>(expense.currency)
  const [category, setCategory] = useState<string>(expense.category)
  const [subcategory, setSubcategory] = useState<string | undefined>(expense.subcategory)
  const [paymentMethodId, setPaymentMethodId] = useState(expense.paymentMethodId)
  const [isRecurring, setIsRecurring] = useState(expense.isRecurring)
  const [notes, setNotes] = useState(expense.notes || '')
  const [toMethodId, setToMethodId] = useState<string | null>(expense.toPaymentMethodId ?? null)
  const [spendExclusion, setSpendExclusion] = useState<SpendExclusion | undefined>(expense.spendExclusion)
  const [owedBy, setOwedBy] = useState(expense.owedBy ?? '')
  const [submitError, setSubmitError] = useState('')

  // A 3-decimal amount (KWD 1.234) must not outlive a switch to a 2-decimal currency.
  const changeCurrency = useCallback((next: Currency) => {
    setCurrency(next)
    setAmount((a) => canonicalAmount(a, currencyDecimals(next)))
  }, [])

  const handleSubmit = useCallback(() => {
    const cur = currency === expense.currency ? currency : clampFiatToAllowed(settings, currency)
    const parsedAmount = parseLocalizedAmount(amount, cur)
    const title = description.trim()
    if (!title || !(parsedAmount > 0)) return
    if (cardTransferBlocked(category, paymentMethodId, paymentMethods)) return

    const amountInBase = tryConvertCurrency(parsedAmount, cur, settings.baseCurrency, exchangeRates)
    if (amountInBase === null) {
      setSubmitError(
        `${t.common.tryAgain} — ${cur} → ${settings.baseCurrency}`
      )
      return
    }
    if (!submit.claim()) return
    setSubmitError('')

    const exclusion = paymentMethodId === expense.paymentMethodId ? spendExclusion : reconcileExclusion(spendExclusion, paymentMethods, paymentMethodId)
    // A picked time moves the instant (and so the row's place in its day), a cleared one drops it; untouched, the store keeps its own rule.
    const occurredAt = editedOccurredAt(date, clock, { day: expense.date, clock: savedClock })
    updateExpense(expense.id, {
      date,
      ...(occurredAt ? { occurredAt } : {}),
      description: title,
      category,
      // Saving a row whose category was only the AI's suggestion settles it: kept = confirmed, replaced = changed.
      categorySource: categorySourceAfterSave({ category: expense.category, categorySource: expense.categorySource }, category),
      subcategory,
      amount: parsedAmount,
      currency: cur,
      amountInBaseCurrency: amountInBase,
      paymentMethodId,
      ...editedTransferPatch({ category: expense.category, toPaymentMethodId: expense.toPaymentMethodId, paymentMethodId: expense.paymentMethodId }, { category, fromId: paymentMethodId, toId: toMethodId, currency: cur }, paymentMethods),
      // D46: a Cash out lands in Cash (an older one typed without a destination is healed on save).
      ...(category === CASH_OUT_CATEGORY || expense.category === CASH_OUT_CATEGORY
        ? cashOutEditPatch({ category: expense.category, toPaymentMethodId: expense.toPaymentMethodId }, { category, fromId: storedMethodId(paymentMethodId, paymentMethods), asks: asksDestination(category, paymentMethodId, paymentMethods) }, ensureCashAccount())
        : {}),
      isRecurring,
      notes: notes || undefined,
      spendExclusion: exclusion,
      owedBy: spendExclusion === 'for_someone' ? owedBy.trim() || undefined : undefined,
      owedSettledAt: spendExclusion === 'for_someone' ? expense.owedSettledAt : undefined,
    })

    if (category !== expense.category) {
      const targets = sameMerchantTargets(useFinanceStore.getState().expenses, { id: expense.id, description: title, smsLogId: expense.smsLogId }, category)
      if (targets.length > 0) {
        const ids = targets.map((e) => e.id)
        ids.forEach((id) => updateExpense(id, { category }))
        toast(t.expenses.merchantAppliedToast(ids.length, categoryLabel(t, category)), {
          undoLabel: t.common.undo,
          undo: () => ids.forEach((id) => updateExpense(id, { category: 'Other' })),
        })
      }
    }

    onClose()
  }, [
    amount,
    category,
    subcategory,
    currency,
    date,
    clock,
    savedClock,
    expense.date,
    description,
    exchangeRates,
    expense.id,
    expense.category,
    expense.categorySource,
    expense.smsLogId,
    expense.currency,
    expense.owedSettledAt,
    expense.paymentMethodId,
    expense.toPaymentMethodId,
    toMethodId,
    spendExclusion,
    owedBy,
    paymentMethods,
    isRecurring,
    notes,
    onClose,
    paymentMethodId,
    settings,
    t,
    toast,
    updateExpense,
    submit,
  ])

  return {
    date,
    setDate,
    clock,
    setClock,
    savedClock,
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
    categoryChipOptions,
    paymentMethodId,
    setPaymentMethodId,
    isRecurring,
    setIsRecurring,
    notes,
    setNotes,
    exclusion: { value: spendExclusion, setValue: setSpendExclusion, owedBy, setOwedBy },
    submitError,
    setSubmitError,
    paymentMethods,
    handleSubmit,
    toMethodId,
    setToMethodId,
    // Edit never blocks on a destination: older Transfers were saved without one. The row shows what will be saved, and a
    // row with a booked destination amount (an SMS move) keeps its destination: that amount is in the old account's currency.
    transfer: {
      toId: asksDestination(category, paymentMethodId, paymentMethods) ? (editedTransferPatch({ category: expense.category, toPaymentMethodId: expense.toPaymentMethodId, paymentMethodId: expense.paymentMethodId }, { category, fromId: paymentMethodId, toId: toMethodId, currency }, paymentMethods).toPaymentMethodId ?? null) : toMethodId,
      setToId: setToMethodId,
      destinations: transferDestinations(paymentMethods, paymentMethodId, currency, category),
      asked: asksDestination(category, paymentMethodId, paymentMethods),
      required: false,
      locked: expense.toAccountAmount != null,
      cardBlocked: cardTransferBlocked(category, paymentMethodId, paymentMethods),
    },
  }
}
