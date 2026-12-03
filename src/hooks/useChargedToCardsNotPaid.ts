'use client'

import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { chargedToCardsNotPaid } from '@/lib/debt/computeCreditCardBalance'
import { getMonthRange } from '@/lib/utils/calculations'
import { tryConvertCurrency } from '@/lib/utils/currency'

/** D45: "Charged to cards, not paid yet" for a month key (yyyy-MM), in the base currency. */
export function useChargedToCardsNotPaid(monthKey: string): number {
  const { debts, expenses, debtPayments, exchangeRates, baseCurrency, monthStartDay } = useFinanceStore(useShallow((s) => ({
    debts: s.debts, expenses: s.expenses, debtPayments: s.debtPayments, exchangeRates: s.exchangeRates,
    baseCurrency: s.settings.baseCurrency, monthStartDay: s.settings.monthStartDay,
  })))
  return useMemo(
    () => chargedToCardsNotPaid(debts, { expenses, payments: debtPayments, debts }, (a, from, to) => tryConvertCurrency(a, from, to, exchangeRates), getMonthRange(monthKey, monthStartDay), baseCurrency),
    [debts, expenses, debtPayments, exchangeRates, baseCurrency, monthStartDay, monthKey],
  )
}
