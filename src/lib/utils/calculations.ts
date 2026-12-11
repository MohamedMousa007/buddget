import {
  startOfMonth,
  endOfMonth,
  endOfDay,
  parseISO,
  isWithinInterval,
  getDaysInMonth,
  differenceInCalendarDays,
  subDays,
  eachMonthOfInterval,
  format,
} from 'date-fns'
import { isCountedSavingsFlow } from '@/lib/savings/labels'
import type {
  Expense,
  IncomeSource,
  IncomeEvent,
  BudgetCategory,
  Debt,
  DebtPayment,
  Currency,
  GoldKarat,
  AppSettings,
  SavingsHolding,
  SavingsAccount,
  SavingsTransaction,
} from '@/lib/store/types'
import { cardPlanPurchaseCharge, computeCreditCardOutstanding, isCardPlanTick } from '@/lib/debt/computeCreditCardBalance'
import { isCardPlan } from '@/lib/debt/bnpl'
import { isNonSpendCategory, isNonSpendExpense } from '@/lib/constants/categoryMeta'
import { convertCurrency, tryConvertCurrency, tryConvertWithGold, type GoldQuote } from './currency'
import { monthlyPaydayCount, paydayDatesForWindow } from './paydaySchedule'
import { localDayKey, safeLocalDayKey } from './localDate'
import { isBorrowedMoney } from '@/lib/income/borrowed'

/** When set, credit card outstanding is derived from expenses + payments. */
export type DebtBalanceContext = {
  expenses: Expense[]
  exchangeRates: Record<string, number>
  allDebts?: Debt[]
}

/**
 * Expense total in the user's current primary currency, derived from the stored original
 * `amount` + `currency` and live rates. Prefer this over summing `amountInBaseCurrency`, which
 * was captured at entry time and becomes wrong after the user changes primary currency.
 */
export function expenseAmountInBase(
  expense: Pick<Expense, 'amount' | 'currency' | 'amountInBaseCurrency' | 'refundKind' | 'refundedAmount'>,
  baseCurrency: Currency,
  rates: Record<string, number>,
  gross = false
): number {
  // A refunded/declined expense nets to zero — excluded from every spend/budget
  // aggregation. `gross` bypasses this so the card can show the struck original.
  if (expense.refundKind && !gross) return 0
  const refunded = !gross && expense.refundedAmount && expense.refundedAmount > 0 ? expense.refundedAmount : 0
  const net = Math.max(0, expense.amount - refunded)
  const converted = tryConvertCurrency(net, expense.currency, baseCurrency, rates)
  if (converted !== null) return converted
  return expense.amount > 0 ? expense.amountInBaseCurrency * (net / expense.amount) : expense.amountInBaseCurrency
}

/** True when a foreign-currency expense has no rate path to base, so its base amount is unknown (counted as 0). */
export function isExpenseUnconverted(
  expense: Pick<Expense, 'amount' | 'currency'>,
  baseCurrency: Currency,
  rates: Record<string, number>
): boolean {
  return expense.currency !== baseCurrency && tryConvertCurrency(expense.amount, expense.currency, baseCurrency, rates) === null
}

/**
 * Expected income for a recurring source in a month, physical basis: paydays
 * actually inside the window × per-paycheck amount (source currency). This is
 * what the income surface, budgets and reports scale on — Received can reach
 * exactly 100% of it.
 */
export function expectedRecurringForMonth(source: IncomeSource, monthStr: string, monthStartDay = 1): number {
  if (source.irregular) return 0
  const { start, end } = getMonthRange(monthStr, monthStartDay)
  return paydayDatesForWindow(source, start, end).length * source.amount
}

export function getMonthRange(monthStr: string, monthStartDay = 1): { start: Date; end: Date } {
  const date = parseISO(monthStr + '-01')
  if (monthStartDay <= 1) {
    return {
      start: startOfMonth(date),
      end: endOfMonth(date),
    }
  }

  const year = date.getFullYear()
  const month = date.getMonth()
  // Clamped to 28 like the month-end cycles (carryDateLogic), so a 29-31 start day cannot roll into the next month.
  const day = Math.min(28, monthStartDay)
  const start = new Date(year, month, day)
  const nextCycleStart = new Date(year, month + 1, day)

  return {
    start,
    end: endOfDay(subDays(nextCycleStart, 1)),
  }
}

/** The `YYYY-MM` budget-cycle key that `date` falls in (a cycle is keyed by the month it starts in). */
export function budgetMonthKeyFor(date: Date, monthStartDay = 1): string {
  const cycleStartsBefore = monthStartDay > 1 && date.getDate() < Math.min(28, monthStartDay)
  const d = cycleStartsBefore ? new Date(date.getFullYear(), date.getMonth() - 1, 1) : date
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function filterExpensesByMonth(expenses: Expense[], monthStr: string, monthStartDay = 1): Expense[] {
  return filterExpensesByRange(expenses, getMonthRange(monthStr, monthStartDay))
}

/**
 * Filters to an arbitrary date window. `e.date` is a local date-only string, so
 * `parseISO` yields local midnight — callers must pass an `end` at end-of-day (or a
 * month end from {@link getMonthRange}) for the last day to be included.
 */
export function filterExpensesByRange(
  expenses: Expense[],
  { start, end }: { start: Date; end: Date },
): Expense[] {
  const startKey = format(start, 'yyyy-MM-dd')
  const endKey = format(end, 'yyyy-MM-dd')
  return expenses.filter((e) => {
    const key = safeLocalDayKey(e.date)
    return key !== null && key >= startKey && key <= endKey
  })
}

export function calculateMonthlyIncome(
  sources: IncomeSource[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  monthStr?: string,
  monthStartDay?: number
): number {
  const window = monthStr !== undefined && monthStartDay !== undefined ? getMonthRange(monthStr, monthStartDay) : null
  let total = 0
  for (const source of sources) {
    if (source.isRecurring) {
      if (source.irregular || (window && !recurringActiveForWindow(source, window.start, window.end))) continue
      const monthlyEq = source.amount * monthlyPaydayCount(source)
      total += convertCurrency(monthlyEq, source.currency, baseCurrency, rates)
    } else if (window && !isBorrowedMoney(source)) {
      const { start, end } = window
      const created = parseISO(source.createdAt)
      if (isWithinInterval(created, { start, end })) {
        total += convertCurrency(source.amount, source.currency, baseCurrency, rates)
      }
    }
  }
  return total
}

/**
 * True when a recurring source's effective window `[effectiveStart, effectiveEnd]`
 * (inclusive; open end = ongoing) overlaps `[windowStart, windowEnd]`.
 */
export function recurringActiveForWindow(
  source: IncomeSource,
  windowStart: Date,
  windowEnd: Date
): boolean {
  const effStart = parseISO(localDayKey(source.effectiveStart ?? source.createdAt))
  if (effStart > windowEnd) return false
  if (source.effectiveEnd && parseISO(source.effectiveEnd) < windowStart) return false
  return true
}

/**
 * Expected ("projected") income for a month: active effective-dated recurring
 * templates at their monthly-equivalent, plus one-time sources received inside the
 * month window. Respects `monthStartDay` (custom budget cycle). This is the number
 * budgets and projected-savings scale on — it does not depend on whether a paycheck
 * has actually landed yet. An irregular source expects nothing: its money counts only
 * in {@link actualIncomeForMonth}, once it arrives.
 */
export function projectedIncomeForMonth(
  sources: IncomeSource[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  monthStr: string,
  monthStartDay = 1
): number {
  const { start, end } = getMonthRange(monthStr, monthStartDay)
  let total = 0
  for (const source of sources) {
    if (source.isRecurring) {
      if (source.irregular || !recurringActiveForWindow(source, start, end)) continue
      const expected = paydayDatesForWindow(source, start, end).length * source.amount
      total += convertCurrency(expected, source.currency, baseCurrency, rates)
    } else if (!isBorrowedMoney(source) && isWithinInterval(parseISO(source.createdAt), { start, end })) {
      total += convertCurrency(source.amount, source.currency, baseCurrency, rates)
    }
  }
  return total
}

const REALIZED_EVENT_STATUSES = new Set<IncomeEvent['status']>(['confirmed', 'late', 'partial'])

/**
 * Actual income received in a month: confirmed/late/partial events count as-is;
 * an active template occurrence with no event contributes its projected fallback
 * (assume received unless explicitly marked missed/partial). Standalone one-time
 * events count directly; one-time `income_sources` not yet superseded by an event
 * (created before the ledger cutover) are counted once, de-duped by id.
 *
 * Budgets must NOT use this — they scale on {@link projectedIncomeForMonth}. This is
 * for realized savings, the "income this month" KPI, reports history, and cash flow.
 */
export function actualIncomeForMonth(
  templates: IncomeSource[],
  events: IncomeEvent[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  monthStr: string,
  monthStartDay = 1,
  /** Count only money that really arrived: no projected fallback for paydays without a realized event. */
  realizedOnly = false
): number {
  const { start, end } = getMonthRange(monthStr, monthStartDay)
  const inWindow = (isoOrDate: string) => isWithinInterval(parseISO(isoOrDate), { start, end })
  let total = 0

  // One-time events. Track every covered source id (any status) so a backfilled or
  // missed one-time source isn't also counted from income_sources below.
  const coveredSourceIds = new Set<string>()
  const templateById = new Map(templates.map((t) => [t.id, t]))
  // Events whose template was deleted, or has ended before this window, still happened:
  // they stand alone as one-time income (latest edit per payday wins).
  const orphanByOcc = new Map<string, IncomeEvent>()
  for (const e of events) {
    if (e.templateId) {
      if (e.exclusion || isBorrowedMoney(e)) continue // pass-through or borrowed money is not income; its payday falls back to the projection
      const t = templateById.get(e.templateId)
      const orphan = !t || !t.isRecurring || !recurringActiveForWindow(t, start, end)
      if (orphan && REALIZED_EVENT_STATUSES.has(e.status) && inWindow(e.occurrenceDate ?? e.receivedDate)) {
        const key = e.occurrenceDate ? `${e.templateId}|${e.occurrenceDate}` : e.id
        if (t) coveredSourceIds.add(t.id) // a one-time template's realized event replaces the template's own line
        const prev = orphanByOcc.get(key)
        if (!prev || e.updatedAt.localeCompare(prev.updatedAt) > 0) orphanByOcc.set(key, e)
      }
      continue
    }
    coveredSourceIds.add(e.id) // backfilled one-time events reuse their source id
    if (!inWindow(e.receivedDate)) continue
    // A credit the user confirmed as pass-through money, or borrowed money, arrived but is not their income.
    if (REALIZED_EVENT_STATUSES.has(e.status) && !e.exclusion && !isBorrowedMoney(e)) {
      total += convertCurrency(e.amount, e.currency, baseCurrency, rates)
    }
  }
  for (const e of orphanByOcc.values()) total += convertCurrency(e.amount, e.currency, baseCurrency, rates)

  for (const t of templates) {
    if (t.isRecurring) {
      if (!recurringActiveForWindow(t, start, end)) continue
      // An irregular source has no estimate to fall back on: only money that arrived counts.
      const onlyRealized = realizedOnly || t.irregular === true
      const perOccurrence = convertCurrency(t.amount, t.currency, baseCurrency, rates)
      const paydayCount = paydayDatesForWindow(t, start, end).length
      // Window-test by the fulfilled payday when stamped, else by received date.
      const evForT = events.filter((e) => e.templateId === t.id && !e.exclusion && !isBorrowedMoney(e) && inWindow(e.occurrenceDate ?? e.receivedDate))
      if (evForT.length === 0) {
        if (!onlyRealized) total += perOccurrence * paydayCount // == projected; behavior preserved when no events exist
      } else {
        // Dedupe by fulfilled payday (latest edit wins) so re-marking an occurrence
        // can never double-count; legacy events without occurrence_date count as-is.
        const byOcc = new Map<string, IncomeEvent>()
        const counted: IncomeEvent[] = []
        for (const e of evForT) {
          // An irregular source's day is a placeholder: every payment assigned to it is its own money.
          if (!e.occurrenceDate || t.irregular) counted.push(e)
          else {
            const prev = byOcc.get(e.occurrenceDate)
            if (!prev || e.updatedAt.localeCompare(prev.updatedAt) > 0) byOcc.set(e.occurrenceDate, e)
          }
        }
        counted.push(...byOcc.values())
        // Each event stands in for one occurrence: realized → its amount, projected →
        // the projection, missed → nothing. Paydays with no event fall back to projected.
        let sub = 0
        for (const e of counted) {
          if (REALIZED_EVENT_STATUSES.has(e.status)) sub += convertCurrency(e.amount, e.currency, baseCurrency, rates)
          else if (e.status === 'projected' && !onlyRealized) sub += perOccurrence
        }
        total += sub + (onlyRealized ? 0 : Math.max(0, paydayCount - counted.length) * perOccurrence)
      }
    } else if (!coveredSourceIds.has(t.id) && !isBorrowedMoney(t) && inWindow(t.createdAt)) {
      // One-time source with no event yet (added before Phase 6 wired event creation).
      total += convertCurrency(t.amount, t.currency, baseCurrency, rates)
    }
  }
  return total
}

/**
 * Is a recurring template's expected income for `monthStr` still awaiting? True when
 * the due date has passed (relative to `today`) and no linked event landed in the
 * month window. Display-only; money totals never change here. (The income surface
 * additionally auto-displays paydays overdue >5 days as missed — see incomeOccurrences.)
 */
export function isIncomeOccurrencePending(
  template: IncomeSource,
  events: IncomeEvent[],
  monthStr: string,
  today: Date,
  monthStartDay = 1
): boolean {
  if (!template.isRecurring || template.irregular) return false
  const { start, end } = getMonthRange(monthStr, monthStartDay)
  if (!recurringActiveForWindow(template, start, end)) return false
  const hasEvent = events.some(
    (e) => e.templateId === template.id && isWithinInterval(parseISO(e.receivedDate), { start, end })
  )
  if (hasEvent) return false
  // Monthly: due on its payday inside the cycle window. Non-monthly (weekly/biweekly): the cycle start.
  const due = template.recurringFrequency === 'monthly' ? paydayDatesForWindow(template, start, end)[0] : start
  return due !== undefined && today >= due
}

/**
 * Best recurring template a manually-entered amount likely fulfills: same currency,
 * closest amount within 15% (mirrors matchSalary's CONFIRM tolerance). Used to
 * smart-suggest a link in the add/edit income forms. Returns null if none close.
 */
export function suggestIncomeTemplate(
  amount: number,
  currency: Currency,
  templates: IncomeSource[]
): IncomeSource | null {
  let best: IncomeSource | null = null
  let bestDiff = 0.15
  for (const t of templates) {
    if (!t.isRecurring || t.currency !== currency || !t.amount) continue
    const diff = Math.abs(amount - t.amount) / t.amount
    if (diff <= bestDiff) {
      best = t
      bestDiff = diff
    }
  }
  return best
}

/**
 * Recurring income that counts for a calendar month: sources whose effective window
 * overlaps that month. (New income sources added mid-timeline do not inflate earlier
 * months; ended sources stop counting after their `effectiveEnd`.)
 */
export function calculateRecurringIncomeForCalendarMonth(
  sources: IncomeSource[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  /** Any date falling inside the target month */
  monthDate: Date
): number {
  const monthStart = startOfMonth(monthDate)
  const monthEnd = endOfMonth(monthDate)
  return sources.reduce((total, source) => {
    if (!source.isRecurring || source.irregular) return total
    if (!recurringActiveForWindow(source, monthStart, monthEnd)) return total
    const monthlyEq = source.amount * monthlyPaydayCount(source)
    return total + convertCurrency(monthlyEq, source.currency, baseCurrency, rates)
  }, 0)
}

/**
 * Sum of recurring monthly income for each calendar month that overlaps [rangeStart, rangeEnd].
 * Full month amount is counted for any month with at least one day in range (no proration).
 */
export function sumRecurringIncomeOverDateRange(
  sources: IncomeSource[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  rangeStart: Date,
  rangeEnd: Date
): number {
  const from = startOfMonth(rangeStart)
  const to = startOfMonth(rangeEnd)
  let sum = 0
  for (const monthStart of eachMonthOfInterval({ start: from, end: to })) {
    const monthEnd = endOfMonth(monthStart)
    const overlaps = monthEnd >= rangeStart && monthStart <= rangeEnd
    if (!overlaps) continue
    sum += calculateRecurringIncomeForCalendarMonth(sources, baseCurrency, rates, monthStart)
  }
  return sum
}

export function calculateTotalSpent(
  expenses: Expense[],
  baseCurrency: Currency,
  rates: Record<string, number>
): number {
  return expenses.reduce((total, e) => total + expenseAmountInBase(e, baseCurrency, rates), 0)
}

/** Spending totals for the expense budget ring and "Money Out" — excludes non-spend money movements (Savings allocations, ATM cash, transfers, FX, CC payoff). */
export function calculateTotalSpentExcludingSavings(
  expenses: Expense[],
  baseCurrency: Currency,
  rates: Record<string, number>
): number {
  return expenses
    .filter((e) => !isNonSpendExpense(e))
    .reduce((total, e) => total + expenseAmountInBase(e, baseCurrency, rates), 0)
}

export function calculateCategorySpending(
  expenses: Expense[],
  baseCurrency: Currency,
  rates: Record<string, number>
): Record<string, number> {
  const spending: Record<string, number> = {}
  for (const expense of expenses) {
    if (isNonSpendExpense(expense)) continue
    spending[expense.category] =
      (spending[expense.category] || 0) + expenseAmountInBase(expense, baseCurrency, rates)
  }
  return spending
}

export function effectiveCategoryBudget(
  b: BudgetCategory,
  settings: AppSettings,
  monthlyIncomeInBase: number
): number {
  const mode = settings.budgetEntryMode ?? 'amount'
  if (mode === 'percent_of_income' && monthlyIncomeInBase > 0) {
    const pct = b.percentOfIncome
    if (pct != null && !Number.isNaN(pct)) {
      return (pct / 100) * monthlyIncomeInBase
    }
  }
  return b.budgetedAmount
}

export function calculateTotalBudget(
  budgetCategories: BudgetCategory[],
  settings: AppSettings,
  monthlyIncomeInBase: number
): number {
  return budgetCategories.reduce(
    (total, b) => total + effectiveCategoryBudget(b, settings, monthlyIncomeInBase),
    0
  )
}

/** Budget total aligned with expense spending (excludes Savings allocation cap). */
export function calculateTotalBudgetExcludingSavings(
  budgetCategories: BudgetCategory[],
  settings: AppSettings,
  monthlyIncomeInBase: number
): number {
  return budgetCategories
    .filter((b) => !isNonSpendCategory(b.category))
    .reduce(
      (total, b) => total + effectiveCategoryBudget(b, settings, monthlyIncomeInBase),
      0
    )
}

export function totalSavingsHoldingsInBase(
  holdings: Pick<SavingsHolding, 'amount' | 'currency'>[],
  baseCurrency: Currency,
  rates: Record<string, number>
): number {
  return holdings.reduce(
    (sum, h) => sum + convertCurrency(h.amount, h.currency, baseCurrency, rates),
    0
  )
}

export function filterSavingsTransactionsByMonth(
  transactions: SavingsTransaction[],
  monthStr: string,
  monthStartDay = 1
): SavingsTransaction[] {
  const { start, end } = getMonthRange(monthStr, monthStartDay)
  return transactions.filter((t) => {
    const raw = t.date.length > 10 ? t.date : `${t.date}T12:00:00`
    const date = parseISO(raw)
    return isWithinInterval(date, { start, end })
  })
}

/** Net savings transfers this month in base currency (deposits − withdrawals). */
export function netSavingsLedgerInBaseForMonth(
  transactions: SavingsTransaction[],
  monthStr: string,
  monthStartDay: number,
  baseCurrency: Currency,
  rates: Record<string, number>,
  gold: GoldQuote
): number {
  const rows = filterSavingsTransactionsByMonth(transactions, monthStr, monthStartDay)
  return rows.reduce((sum, t) => {
    // Opening balances and corrections move a balance without moving cash. Declaring a
    // pre-existing 50k account used to wipe out `leftToSpend` for the month.
    if (!isCountedSavingsFlow(t)) return sum
    const inBase = tryConvertWithGold(t.amount, t.currency, baseCurrency, rates, baseCurrency, gold)
    if (inBase === null) return sum
    return sum + (t.type === 'deposit' ? inBase : -inBase)
  }, 0)
}

/**
 * This month's savings/investment deposits that were REAL cash leaving the user's
 * accounts — excludes opening balances, imported prior balances and corrections
 * (`isCashFlow === false`), which move a balance without moving money.
 *
 * Deposits only, never the net ledger: `withdrawFromSavings` already posts a confirmed
 * IncomeEvent that `actualIncomeForMonth` counts, so a withdrawal already nets to zero.
 * Subtracting `deposits − withdrawals` would add withdrawals back a second time.
 *
 * Legacy month-carry rows (`source === 'carry'`) are excluded, as the server's month-end figures do:
 * it is dated the last day of the closed month but is that month's leftover moving, not spend.
 */
export function cashSavingsDepositsInBaseForMonth(
  transactions: SavingsTransaction[],
  monthStr: string,
  monthStartDay: number,
  baseCurrency: Currency,
  rates: Record<string, number>,
  gold: GoldQuote
): number {
  return filterSavingsTransactionsByMonth(transactions, monthStr, monthStartDay)
    .filter((t) => t.type === 'deposit' && isCountedSavingsFlow(t) && t.source !== 'carry')
    .reduce(
      (sum, t) => sum + (tryConvertWithGold(t.amount, t.currency, baseCurrency, rates, baseCurrency, gold) ?? 0),
      0
    )
}

export function totalSavingsAccountsBalanceInBase(
  accounts: Pick<SavingsAccount, 'currentBalance' | 'currency'>[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  goldPricePerGram: number,
  goldPriceAvailable: boolean
): number {
  return accounts.reduce((sum, a) => {
    if (a.currency === 'XAU') {
      if (!goldPriceAvailable) return sum
      return sum + goldGramsToMoney(a.currentBalance, goldPricePerGram, 24)
    }
    // Fail-closed: skip anything with no FX path (e.g. BTC) rather than counting it 1:1.
    const v = tryConvertCurrency(a.currentBalance, a.currency, baseCurrency, rates)
    return v === null ? sum : sum + v
  }, 0)
}

/**
 * Cash-flow "left to spend": income minus non-savings spending, savings already allocated this
 * month, and the still-unfunded part of the monthly savings target (the "reserve").
 *
 *   allocated     = savings moved to a pocket this month (allocate-mode deposits) + legacy
 *                   Savings-tagged expenses (until the A6 migration converts them to deposits)
 *   reserve       = incomeBlocked ? 0 : max(0, monthlyTarget − allocated)
 *   left-to-spend = income − nonSavingsSpend − allocated − reserve
 *
 * The reserve is SOFT: it lowers the displayed number, it does not block spending. The target is
 * withheld exactly once — as the user allocates, the reserve shrinks by the same amount. When no
 * target is set (default 0) the reserve is 0 and the result is unchanged from before.
 */
export function calculateLeftToSpendCashFlow(params: {
  monthStr: string
  monthStartDay: number
  expenses: Expense[]
  incomeSources: IncomeSource[]
  incomeEvents: IncomeEvent[]
  savingsTransactions: SavingsTransaction[]
  baseCurrency: Currency
  exchangeRates: Record<string, number>
  incomeBlocked: boolean
  gold: GoldQuote
  /** Planned monthly savings target in base currency (e.g. sum of the active plan's savings rows). */
  monthlyTarget?: number
}): number {
  const {
    monthStr,
    monthStartDay,
    expenses,
    incomeSources,
    incomeEvents,
    savingsTransactions,
    baseCurrency,
    exchangeRates,
    incomeBlocked,
    gold,
    monthlyTarget = 0,
  } = params
  const monthlyExpenses = filterExpensesByMonth(expenses, monthStr, monthStartDay)
  const rawIncome = actualIncomeForMonth(
    incomeSources,
    incomeEvents,
    baseCurrency,
    exchangeRates,
    monthStr,
    monthStartDay
  )
  const totalIncome = incomeBlocked ? 0 : rawIncome
  const nonSav = calculateTotalSpentExcludingSavings(monthlyExpenses, baseCurrency, exchangeRates)
  const savTagged = monthlyExpenses
    .filter((e) => e.category === 'Savings')
    .reduce((sum, e) => sum + expenseAmountInBase(e, baseCurrency, exchangeRates), 0)
  // DEPOSITS only, not the net ledger. A withdrawal already returns to spendable income as
  // a confirmed IncomeEvent (withdrawFromSavings), which `totalIncome` counts — subtracting
  // the net (deposits − withdrawals) added a withdrawal back a SECOND time (+600 for 300).
  // Excludes opening balances / corrections (isCashFlow === false), which move no cash.
  const savingsDeposits = cashSavingsDepositsInBaseForMonth(
    savingsTransactions,
    monthStr,
    monthStartDay,
    baseCurrency,
    exchangeRates,
    gold
  )
  // `allocated` folds legacy Savings-tagged expenses in with real deposits so the reserve can't
  // double-withhold money the user already earmarked (F12) — before OR after the A6 migration.
  const allocated = savTagged + savingsDeposits
  const reserve = incomeBlocked ? 0 : Math.max(0, monthlyTarget - allocated)
  return totalIncome - nonSav - allocated - reserve
}

/** Debt payments inside a month window. `date` may be date-only or a full ISO stamp. */
export function filterDebtPaymentsByMonth(
  payments: DebtPayment[],
  monthStr: string,
  monthStartDay = 1
): DebtPayment[] {
  const { start, end } = getMonthRange(monthStr, monthStartDay)
  return payments.filter((p) => isWithinInterval(parseISO(localDayKey(p.date)), { start, end }))
}

/**
 * Cash that actually left the user's accounts this month — the flow side of net worth.
 *
 * NOT the same question as {@link calculateTotalSpentExcludingSavings} ("what did I
 * consume?"), which must keep counting card purchases so budgets stay honest. Both are
 * correct; they answer different questions on different bases:
 *
 * | Event               | Spent (accrual) | cashOutflow | Debt/Assets  | Net worth |
 * |---------------------|-----------------|-------------|--------------|-----------|
 * | Buy 240 on CC       | +240            | 0           | debt +240    | −240      |
 * | Pay off 240         | 0               | +240        | debt −240    | 0         |
 * | Buy 240 on debit    | +240            | +240        | —            | −240      |
 * | Deposit 300 savings | 0               | +300        | savings +300 | 0         |
 *
 * A credit purchase is recognised through the LIABILITY, not the flow. Counting it in
 * both — which is what `monthlyFlow = income − totalSpentExcludingSavings` did — moved
 * net worth by −480 for a 240 charge.
 */
export function calculateCashOutflow(params: {
  monthExpenses: Expense[]
  monthDebtPayments: DebtPayment[]
  debts: Debt[]
  /** This month's savings/investment deposits, already in base. Cash leaving for an asset. */
  monthSavingsDeposits: number
  baseCurrency: Currency
  exchangeRates: Record<string, number>
}): number {
  const { monthExpenses, monthDebtPayments, debts, monthSavingsDeposits, baseCurrency, exchangeRates } = params

  // Spend on these is recognised via a debt instead of via cash. Gated on a debt
  // EXISTING (mirroring what computeCreditCardOutstanding actually counts) rather than
  // on `pm.type` — an unsplit BNPL purchase, or a card with no linked debt, creates no
  // liability, so excluding it by type would erase it from net worth entirely.
  const deferredPmIds = new Set<string>()
  const deferredDebtIds = new Set<string>()
  const installmentDebtIds = new Set<string>()
  for (const d of debts) {
    if (d.debtType === 'credit_card') {
      deferredDebtIds.add(d.id)
      if (d.linkedPaymentMethodId) deferredPmIds.add(d.linkedPaymentMethodId)
    } else if (d.debtType === 'installment') {
      deferredDebtIds.add(d.id)
      installmentDebtIds.add(d.id)
    }
  }

  let outflow = 0
  for (const e of monthExpenses) {
    // Money-movement categories are not cash leaving; the settlement ones are counted from
    // debtPayments below, which is the only source that sees ALL payoffs. A spend-excluded
    // expense (for someone else, excluded method) still moved real cash, so it stays in.
    if (isNonSpendCategory(e.category)) continue
    // Paid from a savings pocket: the pocket withdrawal is the money movement, so counting it again would drop net worth twice.
    if (e.fundedFromSavingsTxId) continue
    if (e.paymentMethodId && deferredPmIds.has(e.paymentMethodId)) continue
    if (e.linkedDebtId && installmentDebtIds.has(e.linkedDebtId)) continue
    outflow += expenseAmountInBase(e, baseCurrency, exchangeRates)
  }

  // Settling a deferred debt IS the cash movement. Sourced from debtPayments, never from
  // `CC Payoff` expense rows: the manual (useAddDebtSheet) and recurring
  // (recurringDebtDueHandlers) payoff paths create a payment with NO expense — only the
  // SMS path writes one — so keying on expenses would miss most payoffs and let net
  // worth rebound to zero while real cash left the bank.
  //
  // Personal/general debts are deliberately excluded: their repayment already posts a
  // `Debt`-category (spend) expense, so the loop above carries them.
  const debtById = new Map(debts.map((d) => [d.id, d]))
  for (const p of monthDebtPayments) {
    const debt = debtById.get(p.debtId)
    if (!debt || !deferredDebtIds.has(debt.id)) continue
    // Savings-funded payoffs are a balance-sheet move (pocket → debt), already accounted
    // for by the pocket withdrawal; counting them as cash outflow would drop net worth twice.
    if (p.fundedFromSavings) continue
    // D47: a credit the card received (cashback, a neutral card credit...) lowers what is owed without leaving the user.
    if (p.creditLabel) continue
    // A card-plan instalment made with the card itself moves no money: the card bill is the cash leaving.
    const card = debt.linkedCreditCardDebtId ? debtById.get(debt.linkedCreditCardDebtId) : undefined
    if (card && isCardPlanTick(p, card)) continue
    // No FX path: the payment cannot be valued, so it is left out rather than counted 1:1.
    outflow += tryConvertCurrency(p.amountPaid, debt.currency as Currency, baseCurrency, exchangeRates) ?? 0
  }

  return outflow + monthSavingsDeposits
}

/** A gold debt cannot be valued without a live price; valuing it at 0 would overstate net worth. */
function goldDebtUnpriced(debt: Debt, goldPricePerGram: number, goldPriceAvailable: boolean): boolean {
  return Boolean(debt.isGold) && (!goldPriceAvailable || !(goldPricePerGram > 0))
}

export function totalDebtRemainingInBase(
  debts: Debt[],
  debtPayments: DebtPayment[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  goldPricePerGram: number,
  goldPriceAvailable: boolean,
  expenses?: Expense[],
  allDebts?: Debt[]
): number {
  return totalDebtRemainingDetail(debts, debtPayments, baseCurrency, rates, goldPricePerGram, goldPriceAvailable, expenses, allDebts).total
}

/**
 * Same total, plus `incomplete` when an owed gold debt was left out because gold has no price. With `expenses`, a card
 * plan whose purchase is charged on its card is owed once, inside the card (LOGIC_SPEC §4.10): its own remainder is not
 * added again. A plan with no purchase on the card is still owed on its own.
 * `allDebts` (default `debts`) holds the cards' plans when only some debts are totalled.
 */
export function totalDebtRemainingDetail(
  debts: Debt[],
  debtPayments: DebtPayment[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  goldPricePerGram: number,
  goldPriceAvailable: boolean,
  expenses?: Expense[],
  allDebts: Debt[] = debts
): { total: number; incomplete: boolean } {
  const balanceCtx: DebtBalanceContext | undefined =
    expenses !== undefined ? { expenses, exchangeRates: rates, allDebts } : undefined
  const cards = new Map(allDebts.filter((d) => d.debtType === 'credit_card').map((d) => [d.id, d]))
  let total = 0
  let incomplete = false
  for (const debt of debts) {
    // A cleared debt is settled or written off: whatever its payments leave over is no longer owed (BUD-39).
    // A credit card revolves and is never really cleared, so its outstanding always counts.
    if (debt.status === 'cleared' && debt.debtType !== 'credit_card') continue
    const card = isCardPlan(debt) ? cards.get(debt.linkedCreditCardDebtId as string) : undefined
    if (balanceCtx && card && cardPlanPurchaseCharge(debt, card, balanceCtx.expenses)) continue
    const remaining = calculateDebtRemaining(debt, debtPayments, balanceCtx)
    if (remaining > 0 && goldDebtUnpriced(debt, goldPricePerGram, goldPriceAvailable)) incomplete = true
    total += calculateDebtRemainingInBaseCurrency(
      remaining,
      debt,
      baseCurrency,
      rates,
      goldPricePerGram,
      goldPriceAvailable
    )
  }
  return { total, incomplete }
}

export function calculateDaysLeftInMonth(monthStr: string, monthStartDay = 1): number {
  const { start, end } = getMonthRange(monthStr, monthStartDay)
  const today = new Date()
  if (today < start) return differenceInCalendarDays(end, start) + 1
  return Math.max(0, differenceInCalendarDays(end, today) + 1)
}

export function getDaysInSelectedMonth(monthStr: string): number {
  const date = parseISO(monthStr + '-01')
  return getDaysInMonth(date)
}

export function goldPurityFactor(karat: GoldKarat = 24): number {
  return karat / 24
}

export function goldGramsToMoney(
  grams: number,
  pricePerGram24k: number,
  karat: GoldKarat = 24
): number {
  return grams * pricePerGram24k * goldPurityFactor(karat)
}

export function moneyToGoldGrams(
  amount: number,
  pricePerGram24k: number,
  karat: GoldKarat = 24
): number {
  const pricePerGramKarat = pricePerGram24k * goldPurityFactor(karat)
  if (pricePerGramKarat <= 0) return 0
  return amount / pricePerGramKarat
}

export function convertPaymentToDebtUnit(
  paymentAmount: number,
  paymentCurrency: string,
  debt: Debt,
  baseCurrency: Currency,
  rates: Record<string, number>,
  goldPricePerGram: number
): number {
  if (debt.isGold) {
    const amountInBase = convertCurrency(paymentAmount, paymentCurrency, baseCurrency, rates)
    return moneyToGoldGrams(amountInBase, goldPricePerGram, debt.goldKarat)
  }
  return convertCurrency(paymentAmount, paymentCurrency, debt.currency, rates)
}

export function totalPaidTowardDebt(debtId: string, payments: DebtPayment[]): number {
  return payments.filter((p) => p.debtId === debtId).reduce((sum, p) => sum + p.amountPaid, 0)
}

/** Unclamped balance (can be negative if overpaid). */
export function calculateDebtRemainingRaw(
  debt: Debt,
  payments: DebtPayment[],
  ctx?: DebtBalanceContext
): number {
  if (debt.debtType === 'credit_card') {
    if (ctx?.expenses) {
      return computeCreditCardOutstanding(debt, ctx.expenses, payments, ctx.exchangeRates, ctx.allDebts)
    }
    return Math.max(0, debt.startingBalance - totalPaidTowardDebt(debt.id, payments))
  }
  return debt.startingBalance - totalPaidTowardDebt(debt.id, payments)
}

/** Remainders below one minor unit (a cent; 0.1 mg of gold) are rounding dust from rate conversion, not debt. */
function debtPaidEps(debt: Debt): number {
  return debt.isGold ? 1e-4 : 0.005
}

export function isDebtFullyPaid(debt: Debt, payments: DebtPayment[], ctx?: DebtBalanceContext): boolean {
  if (debt.status === 'cleared') return true
  return calculateDebtRemainingRaw(debt, payments, ctx) <= debtPaidEps(debt)
}

/**
 * `debts` with `debtId` marked cleared once its payments cover it. Revolving credit cards
 * never clear; an already-cleared debt is returned as-is. Pure: the store passes in its state.
 */
export function clearIfFullyPaid(
  debts: Debt[],
  debtId: string,
  payments: DebtPayment[],
  ctx: DebtBalanceContext | undefined,
  today: string
): Debt[] {
  return debts.map((d) =>
    d.id === debtId && d.status !== 'cleared' && d.debtType !== 'credit_card' && isDebtFullyPaid(d, payments, ctx)
      ? { ...d, status: 'cleared' as const, clearedAt: today, updatedAt: new Date().toISOString() }
      : d
  )
}

export type DebtPaymentComputeResult =
  | { ok: true; amountInDebtUnit: number; amountInBase: number; rateAtEntry: number }
  | { ok: false; error: string }

/**
 * Validates amount/rates and remaining balance for recording a debt payment (same rules as the debt payment sheet).
 */
export function computeDebtPaymentRecord(
  debt: Debt,
  amount: number,
  paymentCurrency: string,
  baseCurrency: Currency,
  exchangeRates: Record<string, number>,
  goldPricePerGram: number,
  debtPayments: DebtPayment[],
  balanceCtx?: DebtBalanceContext
): DebtPaymentComputeResult {
  if (Number.isNaN(amount) || amount <= 0) {
    return { ok: false, error: 'Invalid payment amount.' }
  }

  // A card revolves and may be paid above what it owes: the rest is credit on the card (CARD-AUDIT-1), never refused.
  const card = debt.debtType === 'credit_card'
  if (!card && isDebtFullyPaid(debt, debtPayments, balanceCtx)) {
    return { ok: false, error: 'This debt is already fully paid.' }
  }

  if ((debt.isGold || paymentCurrency === 'XAU') && !(goldPricePerGram > 0)) {
    return { ok: false, error: 'Gold price is unavailable. Try again once it loads.' }
  }

  let amountInBase: number
  let amountInDebtUnit: number

  if (paymentCurrency === 'XAU') {
    // Grams are priced through the gram price; the rates table never carries a usable XAU pair.
    amountInBase = goldGramsToMoney(amount, goldPricePerGram, debt.goldKarat)
    if (debt.isGold) {
      amountInDebtUnit = amount
    } else {
      const inDebtUnit = tryConvertCurrency(amountInBase, baseCurrency, debt.currency, exchangeRates)
      if (inDebtUnit === null) {
        return { ok: false, error: `No exchange rate from ${baseCurrency} to debt currency ${debt.currency}.` }
      }
      amountInDebtUnit = inDebtUnit
    }
  } else {
    const inBase = tryConvertCurrency(amount, paymentCurrency, baseCurrency, exchangeRates)
    if (inBase === null) {
      return {
        ok: false,
        error: `No exchange rate from ${paymentCurrency} to ${baseCurrency}. Update rates in Settings.`,
      }
    }
    amountInBase = inBase

    if (debt.isGold) {
      amountInDebtUnit = moneyToGoldGrams(amountInBase, goldPricePerGram, debt.goldKarat)
    } else {
      const inDebtUnit = tryConvertCurrency(amount, paymentCurrency, debt.currency, exchangeRates)
      if (inDebtUnit === null) {
        return {
          ok: false,
          error: `No exchange rate from ${paymentCurrency} to debt currency ${debt.currency}.`,
        }
      }
      amountInDebtUnit = inDebtUnit
    }
  }

  const rateAtEntry = amount > 0 ? amountInBase / amount : 1
  const remainingRaw = calculateDebtRemainingRaw(debt, debtPayments, balanceCtx)
  if (!card && amountInDebtUnit > remainingRaw + debtPaidEps(debt)) {
    const unit = debt.isGold ? 'g' : debt.currency
    return {
      ok: false,
      error: `This payment is more than the remaining amount (${remainingRaw.toFixed(2)} ${unit}).`,
    }
  }

  return { ok: true, amountInDebtUnit, amountInBase, rateAtEntry }
}

/** Display / aggregates: never show negative remaining after full payoff. */
export function calculateDebtRemaining(
  debt: Debt,
  payments: DebtPayment[],
  ctx?: DebtBalanceContext
): number {
  return Math.max(0, calculateDebtRemainingRaw(debt, payments, ctx))
}

export function calculateDebtRemainingInBaseCurrency(
  remaining: number,
  debt: Debt,
  baseCurrency: Currency,
  rates: Record<string, number>,
  goldPricePerGram: number,
  goldPriceAvailable: boolean
): number {
  if (debt.isGold) {
    if (!goldPriceAvailable || !(goldPricePerGram > 0)) return 0
    return goldGramsToMoney(remaining, goldPricePerGram, debt.goldKarat)
  }
  return convertCurrency(remaining, debt.currency, baseCurrency, rates)
}

export function calculateSavingsTotal(
  expenses: Expense[],
  baseCurrency: Currency,
  rates: Record<string, number>
): number {
  return expenses
    .filter((e) => e.category === 'Savings')
    .reduce((total, e) => total + expenseAmountInBase(e, baseCurrency, rates), 0)
}

export function getPaymentMethodBreakdown(
  expenses: Expense[],
  paymentMethods: { id: string; name: string }[],
  baseCurrency: Currency,
  rates: Record<string, number>,
  unknownLabel = 'Unknown',
): { name: string; count: number; total: number }[] {
  const breakdown: Record<string, { count: number; total: number }> = {}

  for (const expense of expenses) {
    if (isNonSpendExpense(expense)) continue
    const method = paymentMethods.find((m) => m.id === expense.paymentMethodId)
    const name = method?.name || unknownLabel
    if (!breakdown[name]) breakdown[name] = { count: 0, total: 0 }
    breakdown[name].count++
    breakdown[name].total += expenseAmountInBase(expense, baseCurrency, rates)
  }

  return Object.entries(breakdown).map(([name, data]) => ({
    name,
    ...data,
  }))
}
