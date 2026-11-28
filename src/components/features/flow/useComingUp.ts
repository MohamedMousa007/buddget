'use client'

import { useMemo } from 'react'
import { addDays, addMonths, format } from 'date-fns'
import { useShallow } from 'zustand/react/shallow'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSubscriptionsHome } from '@/hooks/useSubscriptionsHome'
import { useWeekendFirstDay } from '@/hooks/useWeekStart'
import { paydayHeroFacts } from '@/lib/income/paydayHero'
import { recentPaydays } from '@/lib/income/paydaySummary'
import { recurringActiveForWindow } from '@/lib/utils/calculations'
import { toISODate } from '@/lib/utils/paydaySchedule'

export interface ComingUpItem {
  key: string
  name: string
  /** ISO day. */
  date: string
  amount: number
  currency: string
  income: boolean
}

/** How far ahead "Coming up" looks, and how many rows it keeps. */
export const COMING_UP_DAYS = 30
export const COMING_UP_ROWS = 5

/** Paydays and bills due from today to `COMING_UP_DAYS` ahead, soonest first (income first on a tie), capped. */
export function comingUp(items: ComingUpItem[], todayISO: string, untilISO: string, limit = COMING_UP_ROWS): ComingUpItem[] {
  return items
    .filter((i) => i.date >= todayISO && i.date <= untilISO)
    .sort((a, b) => a.date.localeCompare(b.date) || Number(b.income) - Number(a.income))
    .slice(0, limit)
}

/** Flow's desktop rail "Coming up": each payday's next date (the Paydays page's engine) and each active plan's next charge. */
export function useComingUp(): ComingUpItem[] {
  const { incomeSources, incomeEvents, monthStartDay } = useFinanceStore(
    useShallow((s) => ({ incomeSources: s.incomeSources, incomeEvents: s.incomeEvents, monthStartDay: s.settings.monthStartDay })),
  )
  const weekendFirst = useWeekendFirstDay()
  const { rows, today, base } = useSubscriptionsHome('upcoming')
  return useMemo(() => {
    const until = addDays(today, COMING_UP_DAYS)
    const nextMonth = format(addMonths(today, 1), 'yyyy-MM')
    const paydays = incomeSources
      .filter((s) => s.isRecurring && !s.irregular && recurringActiveForWindow(s, today, until))
      .flatMap((s): ComingUpItem[] => {
        const next = paydayHeroFacts(recentPaydays(s, incomeEvents, nextMonth, monthStartDay, 26, today, weekendFirst), today).next
        return next ? [{ key: `in:${s.id}`, name: s.name, date: next.dueDate, amount: s.amount, currency: String(s.currency), income: true }] : []
      })
    const bills = rows
      .filter((r) => r.life === 'active' && r.nextDue)
      .map((r): ComingUpItem => ({ key: `out:${r.sub.id}`, name: r.sub.name, date: r.nextDue!, amount: r.amount, currency: String(r.approx ? base : r.sub.currency), income: false }))
    return comingUp([...paydays, ...bills], toISODate(today), toISODate(until))
  }, [incomeSources, incomeEvents, monthStartDay, weekendFirst, rows, today, base])
}
