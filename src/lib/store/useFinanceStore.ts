import { applyMethodExclusion, isMethodExcluded } from '@/lib/spending/exclusion'
import { removePaymentMethod } from '@/lib/accounts/removePaymentMethod'
import { relinkNeedsConfirm } from '@/lib/accounts/cardLink'
import { hasAccountHistory } from '@/lib/accounts/kinds'
import { isLinkedPrincipalExpense } from '@/lib/debts/principalLeg'
import { defaultMethodId } from '@/lib/accounts/resolve'
import { pocketCloseAdjustments } from '@/lib/accounts/pocketCloseAdjustments'
import { create } from 'zustand'
import { cycleKeyOf, prevKey, recordActivation } from '@/lib/budget/activations'
import { selectActivePlan } from '@/lib/budget/activePlan'
import { profileWithTourStatus } from '@/lib/onboarding/tourStatus'
import { uniquePlanCategoryName } from '@/lib/budget/budgetPlans'
import { format } from 'date-fns'
import { findBrandByKey, plansForRegion, type CatalogRegion } from '@/lib/constants/subscriptionCatalog'
import { localTodayISO } from '@/lib/utils/localDate'
import { persist } from 'zustand/middleware'
import { createDebouncedJsonStorage } from './debouncedPersistStorage'
import { balanceEpsilon, settleBalance } from '@/lib/savings/balanceMath'
import { tryConvertCurrency, tryConvertWithGold, withoutGoldRates, type GoldQuote } from '@/lib/utils/currency'
import {
  DEFAULT_BUDGET,
  DEFAULT_DEBTS,
  DEFAULT_GOLD_PRICE_PER_GRAM,
  DEFAULT_INCOME,
  DEFAULT_MARKET_RATES,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  createFreshDefaultProfile,
} from './defaultFinanceData'
import type {
  AccountAdjustment,
  BudgetActivationUndo,
  BudgetPlanCategory,
  Currency,
  Debt,
  DebtCurrency,
  DebtPaymentSnapshot,
  DebtReceivedVia,
  Expense,
  FinanceStore,
  Goal,
  IncomeSource,
  IncomeEvent,
  IncomeSourceType,
  PaymentMethod,
  RecurringSavingsDeposit,
  SavingsAccount,
  SavingsHolding,
  SavingsTransaction,
  DeleteSavingsTxResult,
  LabelWriteOpts,
  SavingsType,
  Subscription,
} from './types'
import { computeNextBillingDate } from '@/lib/subscriptions/subscriptionDates'
import { chargeAmount, isCharging, markPaidTarget } from '@/lib/subscriptions/subscriptionForecast'
import { chargesToLog, subscriptionChargeId } from '@/lib/subscriptions/logDue'
import { loggedChargesAdopted } from '@/lib/subscriptions/adoptLogged'
import { priceHistoryWith } from '@/lib/subscriptions/subscriptionPricing'
import {
  buildRecurringExpenseFromSubscription,
  patchRecurringFromSubscription,
  plannerRowActive,
} from '@/lib/subscriptions/subscriptionRecurring'
import { normalizeDebtIncoming } from '@/lib/debt/normalizeDebt'
import { clampFiatToAllowed } from '@/lib/utils/currencyPickerOptions'
import { SAVINGS_TYPE_ICONS } from '@/lib/constants/savingsIcons'
import { normalizeSavingsAccountsList } from '@/lib/savings/normalizeSavingsAccount'
import { defaultCategoryForSavingsType } from '@/lib/constants/savingsTypes'
import { createSafeLocalStorage } from '@/lib/store/safeLocalStorage'
import { watchForeignWrites } from '@/lib/store/crossTabSync'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { buildGoalProgressContext } from '@/lib/goals/computeGoalProgress'
import { keepAchieved, reconcileAchievedGoals } from '@/lib/goals/reconcileAchievedGoals'
import { isMonthlySavingsPart } from '@/lib/savings/canDeletePocket'
import { withAchievedKept } from '@/lib/goals/achievedWins'
import { calculateDebtRemaining, clearIfFullyPaid, isDebtFullyPaid } from '@/lib/utils/calculations'
import { isOwedToUser } from '@/lib/debts/debtDirection'
import { paidAsEntered } from '@/lib/debts/paymentAmounts'
import { advanceRecurringDebtDueDate, scheduledDueDate } from '@/lib/utils/recurringDebtPayments'
import { overpaysDebt } from '@/lib/debts/overpaysDebt'
import { withGoalDefaults } from '@/lib/goals/goalDefaults'
import { resolveAccountLeg, incomeEventIdForTx } from '@/lib/savings/accountLeg'
import { availableIn, correctionRefusal, depositLegId, depositRefusal, ledgerOf, pocketHome } from '@/lib/savings/pocketHome'
import { labelRow, moveAmount, movePocket, release, spent, type LabelSource } from '@/lib/savings/labels'
import { canHoldParts } from '@/lib/accounts/kinds'
import { resolveAccountId } from '@/lib/accounts/resolve'
import { cashOpeningPatch } from '@/lib/accounts/cashOpening'
import { entryOccurredAt } from '@/lib/time/occurredAt'
import { dropExpenseReceipt, restoreExpenseReceipt } from '@/lib/receipt/receiptCascade'
import { migrateIdsToUuid } from '@/lib/store/migrations/v17_uuid_remap'
import { resendCashDebtPayments } from '@/lib/store/migrations/v23_cash_debt_payment_resend'
import { noteRestored } from '@/lib/store/undoWatch'
import { dropMistypedFields } from '@/lib/store/persistShape'
import { stampRateKeys } from '@/lib/market/rateFreshness'
import { markPlanEdited } from '@/lib/planner/savePlan'
import { decomposePaymentMethodName, normalizePaymentMethodType } from '@/lib/payment/paymentMethodDefaults'
const PERSIST_VERSION = 24

/** What an edit may change on an expense paired with a debt payment: its words and attachments, never the money it moved. */
const PAIRED_EDITABLE = ['description', 'notes', 'receiptId', 'smsFlagsAck', 'serverRev'] as const satisfies readonly (keyof Expense)[]

function pairedExpensePatch(e: Expense, patch: Partial<Expense>, methods: readonly PaymentMethod[]): Partial<Expense> {
  const kept: Partial<Expense> = {}
  for (const k of PAIRED_EDITABLE) if (k in patch) Object.assign(kept, { [k]: patch[k] })
  // Repair flows still move a row off an account that is gone or provisional (merge, unplaced SMS); a real account stays.
  const current = methods.find((m) => m.id === e.paymentMethodId)
  if ('paymentMethodId' in patch && (!current || current.provisional)) kept.paymentMethodId = patch.paymentMethodId
  return kept
}

/** A row put back by Undo: a fresh edit time (the server clears a tombstone only for an action newer than the delete), and watched in case the undo still loses. */
const restoredNow = <T extends { id: string }>(row: T): T => {
  noteRestored(row.id)
  return { ...row, updatedAt: new Date().toISOString() }
}

/** Today's entries carry the exact time; back-dated ones stay day-level (the balance reads them at noon). */
const occurredNow = (date: string, given?: string): string => given ?? entryOccurredAt(date)

/**
 * One label on one part (LOGIC_SPEC §3.3), with the part's balance moved and goals reconciled. Null = refused (no
 * such part, does not fit). A key already in the ledger is the same write retried: the state is returned unchanged.
 */
function withLabel(state: FinanceStore, partId: string, source: LabelSource, amount: number, opts: LabelWriteOpts = {}): Partial<FinanceStore> | null {
  const part = state.savingsAccounts.find((a) => a.id === partId)
  const amt = Math.round(Number(amount) * 1e6) / 1e6
  if (!part || !(amt > 0)) return null
  const key = opts.key ?? generateId()
  if (state.savingsTransactions.some((t) => t.id === key)) return {}
  const date = opts.date ?? localTodayISO()
  const o = { key, date, occurredAt: occurredNow(date, opts.occurredAt), notes: opts.notes, isAutoSave: opts.isAutoSave }
  const row = source === 'release' ? release(part, amt, o) : source === 'spent' ? spent(part, amt, o) : labelRow(part, source, amt, o)
  if (!row) return null
  const sign = row.type === 'deposit' ? 1 : -1
  const nextState: FinanceStore = {
    ...state,
    savingsTransactions: [...state.savingsTransactions, row],
    savingsAccounts: state.savingsAccounts.map((a) => (a.id === partId ? { ...a, currentBalance: settleBalance(Math.max(0, a.currentBalance + sign * amt)) } : a)),
  }
  return { savingsTransactions: nextState.savingsTransactions, savingsAccounts: nextState.savingsAccounts, goals: reconcileGoalsForState(nextState) }
}

/**
 * A pocket and its rows leave the store; a held pocket's leg-bearing rows are frozen first (pocketCloseAdjustments), so
 * removing them never moves an account. Label rows carry no leg, so a held pocket's balance is in effect released.
 */
function withoutPocket(state: FinanceStore, id: string): Partial<FinanceStore> {
  const closing = state.savingsAccounts.find((a) => a.id === id)
  const nextState: FinanceStore = {
    ...state,
    savingsAccounts: state.savingsAccounts.filter((a) => a.id !== id),
    savingsTransactions: state.savingsTransactions.filter((t) => t.accountId !== id),
    recurringSavingsDeposits: state.recurringSavingsDeposits.filter((r) => r.accountId !== id),
    ...unlinkSavingsAccount(state, id),
    goals: state.goals.map((g) => ({
      ...g,
      linkedSavingsAccountIds: g.linkedSavingsAccountIds.filter((x) => x !== id),
    })),
  }
  const freeze = closing?.heldInPaymentMethodId
    ? pocketCloseAdjustments(ledgerOf(state), ledgerOf(nextState), closing.name, new Date().toISOString(), generateId)
    : []
  return {
    savingsAccounts: nextState.savingsAccounts,
    savingsTransactions: nextState.savingsTransactions,
    recurringSavingsDeposits: nextState.recurringSavingsDeposits,
    incomeEvents: nextState.incomeEvents,
    incomeSources: nextState.incomeSources,
    goals: reconcileGoalsForState(nextState),
    ...(freeze.length ? { accountAdjustments: [...state.accountAdjustments, ...freeze] } : {}),
    ...(state.profile.defaultCarryPocketId === id
      ? { profile: { ...state.profile, defaultCarryPocketId: null } }
      : {}),
  }
}
const PERSIST_WRITE_DEBOUNCE_MS = 150

const persistStorage = createDebouncedJsonStorage<FinanceStore>(() => createSafeLocalStorage(), PERSIST_WRITE_DEBOUNCE_MS)

/** Drops any queued (not yet written) persist so a stale user's state can never flush after sign-out. */
export function cancelPendingFinancePersist(): void {
  persistStorage.cancelPending()
}

export const goldQuoteOf = (s: Pick<FinanceStore, 'goldPricePerGram' | 'goldPriceAvailable'>): GoldQuote => ({
  pricePerGram: s.goldPricePerGram,
  available: s.goldPriceAvailable !== false,
})

/** Event id -> the reversal deposit its delete created, so Undo removes exactly that row. */
const reversalDepositByEvent = new Map<string, string>()

export function reconcileGoalsForState(state: FinanceStore): Goal[] {
  const ctx = buildGoalProgressContext(state, useSettingsStore.getState().monthFilter)
  return reconcileAchievedGoals(state.goals, ctx).goals
}

/** Debts after a payment lands: the paid debt is cleared the moment it is covered. */
function settleDebt(state: FinanceStore, debtId: string) {
  return clearIfFullyPaid(
    state.debts,
    debtId,
    state.debtPayments,
    { expenses: state.expenses, exchangeRates: state.exchangeRates, allDebts: state.debts },
    localTodayISO()
  )
}

function holdingSubtypeToSavingsType(sub: SavingsHolding['subtype']): SavingsType {
  const m: Record<SavingsHolding['subtype'], SavingsType> = {
    bank: 'bank',
    cash: 'cash',
    gold: 'gold',
    stocks: 'stocks',
    crypto: 'crypto',
    real_estate: 'real_estate',
    other: 'other',
  }
  return m[sub]
}

function migrateSavingsHoldingsToLedger(
  holdings: SavingsHolding[],
  genId: () => string
): { accounts: SavingsAccount[]; transactions: SavingsTransaction[] } {
  const accounts: SavingsAccount[] = []
  const transactions: SavingsTransaction[] = []
  for (const h of holdings) {
    const st = holdingSubtypeToSavingsType(h.subtype)
    accounts.push({
      id: h.id,
      name: h.name,
      category: defaultCategoryForSavingsType(st),
      type: st,
      icon: SAVINGS_TYPE_ICONS[st],
      currency: h.currency,
      currentBalance: h.amount,
      createdAt: h.createdAt,
      notes: h.notes,
    })
    if (h.amount > 0.00001) {
      transactions.push({
        id: genId(),
        accountId: h.id,
        type: 'deposit',
        amount: h.amount,
        currency: h.currency,
        date: (h.asOfDate || h.createdAt).slice(0, 10),
        notes: 'Balance from previous savings record',
        isCashFlow: false, // Imported prior balance, not new cash.
      })
    }
  }
  return { accounts, transactions }
}

/**
 * Every client-side id must be a valid v4 UUID so Supabase can accept it into
 * the `uuid`-typed primary-key columns (`income_sources.id`,
 * `payment_methods.id`, `debts.id`, `goals.id`, `expenses.id`, etc.). Prior to
 * this change we emitted `${Date.now()}_${rand}` strings which every list-
 * sync upsert silently rejected, leaving data only in the legacy JSONB blob.
 */
/** Drops `undefined` values so a partial patch never overwrites a field with nothing. */
function definedOnly<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>
}

export const MEMORY_CAP = 40
export const MEMORY_MAX_CHARS = 280

function generateId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  // Polyfill — vanishingly-rare older runtimes (Node < 14.17 / very old Safari).
  const rand = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0')
  return `${rand()}${rand()}-${rand()}-4${rand().slice(1)}-${((8 + Math.floor(Math.random() * 4)).toString(16)) + rand().slice(1)}-${rand()}${rand()}${rand()}`
}

/** Guarded v4 UUID for non-store client ids (older Android WebViews lack crypto.randomUUID). */
export function newClientId(): string {
  return generateId()
}


function migrateShowAllCurrenciesInForms(prevSettings: Record<string, unknown>): boolean {
  if (typeof prevSettings.showAllCurrenciesInForms === 'boolean') return prevSettings.showAllCurrenciesInForms
  if (prevSettings.currencyDropdownScope === 'all') return true
  if (
    prevSettings.currencyDropdownScope === 'primary_only' ||
    prevSettings.currencyDropdownScope === 'primary_and_secondary'
  ) {
    return false
  }
  return DEFAULT_SETTINGS.showAllCurrenciesInForms
}

/**
 * A confirmed credit card always has its card debt: what it owes, its limit and its due day live there (LOGIC_SPEC §4.1).
 * Without it the card's purchases are spending with no debt behind them, and count as cash out. A provisional card waits
 * for the user's answer; a closed one keeps whatever it had.
 */
function withCardDebt(debts: Debt[], pm: PaymentMethod): Debt[] {
  if (pm.type !== 'credit_card' || pm.provisional || pm.closedAt) return debts
  if (debts.some((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === pm.id)) return debts
  const row = normalizeDebtIncoming({
    name: pm.name,
    person: '',
    startingBalance: 0,
    currency: pm.currency as DebtCurrency,
    isGold: false,
    receivedVia: 'card',
    debtType: 'credit_card',
    direction: 'i_owe',
    status: 'active',
    linkedPaymentMethodId: pm.id,
    gracePeriodDays: 55,
    minimumPaymentPercent: 5,
    notes: undefined,
  })
  return [...debts, { ...row, id: generateId(), createdAt: new Date().toISOString() }]
}

/**
 * A method that stops being a credit card (an SMS guess the user corrects) loses its card debt while that debt has no
 * history of its own; otherwise its spending would be owed as well. A card debt with a balance, payments, a schedule or a
 * plan stays (and keeps counting) until the user removes the card.
 */
function withoutIdleCardDebt(state: Pick<FinanceStore, 'debts' | 'debtPayments' | 'recurringDebtPayments'>, debts: Debt[], pm: PaymentMethod): Debt[] {
  if (pm.type === 'credit_card') return debts
  const idle = (d: Debt) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === pm.id && d.startingBalance <= 0
    && !state.debtPayments.some((p) => p.debtId === d.id) && !state.recurringDebtPayments.some((r) => r.debtId === d.id)
    && !state.debts.some((x) => x.linkedCreditCardDebtId === d.id)
  return debts.some(idle) ? debts.filter((d) => !idle(d)) : debts
}

/** Card plans stop pointing at card debts that are gone (they are then owed on their own, as `cardPlansOf` already reads them). */
function unlinkCardPlans(debts: Debt[], removed: ReadonlySet<string>): Debt[] {
  const at = new Date().toISOString()
  return debts.map((d) => (d.linkedCreditCardDebtId && removed.has(d.linkedCreditCardDebtId) ? { ...d, linkedCreditCardDebtId: undefined, updatedAt: at } : d))
}

/**
 * Deleting money owed to the user (D43) leaves what was already paid back as plain money in: one account adjustment per
 * repayment that reached an account, on its own day, linked to nothing (never income). Other debts keep no trace.
 */
function repaymentsKeptAsMoneyIn(state: Pick<FinanceStore, 'debts' | 'debtPayments' | 'paymentMethods' | 'exchangeRates'>, debtId: string): AccountAdjustment[] {
  const debt = state.debts.find((d) => d.id === debtId)
  if (!debt || !isOwedToUser(debt)) return []
  const now = new Date().toISOString()
  return state.debtPayments.flatMap((p) => {
    const account = p.debtId === debtId && !p.fundedFromSavings ? state.paymentMethods.find((m) => m.id === p.paymentMethodId) : undefined
    if (!account || (debt.isGold && p.originalAmount == null)) return []
    const paid = paidAsEntered(p, String(debt.currency))
    const delta = paid.currency === String(account.currency) ? paid.amount : tryConvertCurrency(paid.amount, paid.currency, String(account.currency), state.exchangeRates)
    if (delta == null || !(delta > 0)) return []
    return [{
      id: generateId(), paymentMethodId: account.id, delta, reason: 'manual_update' as const,
      occurredAt: p.occurredAt ?? new Date(`${p.date.slice(0, 10)}T12:00:00`).toISOString(),
      note: `Paid back by ${debt.personName || debt.person || debt.name}`.slice(0, 120), createdAt: now, updatedAt: now,
    }]
  })
}

/** Drops the ids that point at a deleted debt, and at the payments that went with it, keeping every expense and income row. */
function unlinkDebt(state: Pick<FinanceStore, 'expenses' | 'incomeEvents' | 'incomeSources' | 'debtPayments' | 'debts'>, debtId: string, keepPayments = false) {
  // Payments that stay keep their expense pairing: balance.ts books a payment only when no expense settles it.
  const gone = new Set(keepPayments ? [] : state.debtPayments.filter((p) => p.debtId === debtId).map((p) => p.id))
  const at = new Date().toISOString()
  const debt = state.debts.find((d) => d.id === debtId)
  const touchesExpense = (e: Expense) => e.linkedDebtId === debtId || (!!e.linkedDebtPaymentId && gone.has(e.linkedDebtPaymentId))
  // A transfer linked as the lent principal left spending only because of the debt: with the debt gone it counts again.
  const unlinked = (e: Expense): Expense => ({
    ...e, linkedDebtId: undefined, ...(keepPayments ? {} : { linkedDebtPaymentId: undefined }), updatedAt: at,
    ...(debt && isLinkedPrincipalExpense(e, debt) ? { spendExclusion: undefined } : {}),
  })
  return {
    expenses: state.expenses.map((e) => (touchesExpense(e) ? unlinked(e) : e)),
    incomeEvents: state.incomeEvents.map((e) => (e.linkedDebtId === debtId ? { ...e, linkedDebtId: undefined, updatedAt: at } : e)),
    incomeSources: state.incomeSources.map((i) => (i.linkedDebtId === debtId ? { ...i, linkedDebtId: undefined, updatedAt: at } : i)),
  }
}

/** Drops the ids that point at a deleted savings account from income rows. */
function unlinkSavingsAccount(state: Pick<FinanceStore, 'incomeEvents' | 'incomeSources'>, accountId: string) {
  const at = new Date().toISOString()
  return {
    incomeEvents: state.incomeEvents.map((e) => (e.linkedSavingsAccountId === accountId ? { ...e, linkedSavingsAccountId: undefined, updatedAt: at } : e)),
    incomeSources: state.incomeSources.map((i) => (i.linkedSavingsAccountId === accountId ? { ...i, linkedSavingsAccountId: undefined, updatedAt: at } : i)),
  }
}

export const useFinanceStore = create<FinanceStore>()(
  persist(
    (set, get) => ({
      profile: DEFAULT_PROFILE,
      settings: DEFAULT_SETTINGS,
      financialGoalsNotes: '',
      incomeSources: DEFAULT_INCOME,
      incomeEvents: [],
      expenses: [],
      receipts: [],
      recurringExpenses: [],
      subscriptions: [],
      budgetCategories: DEFAULT_BUDGET,
      budgetPlans: [],
      budgetPlanActivations: [],
      buddgyMemories: [],
      accountAdjustments: [],
      plannerAnswers: [],
      activeBudgetPlanId: null,
      savingsHoldings: [],
      investmentHoldings: [],
      savingsAccounts: [],
      savingsTransactions: [],
      recurringSavingsDeposits: [],
      paymentMethods: DEFAULT_PAYMENT_METHODS,
      debts: DEFAULT_DEBTS,
      debtPayments: [],
      recurringDebtPayments: [],
      goals: [],
      exchangeRates: { ...DEFAULT_MARKET_RATES },
      goldPricePerGram: DEFAULT_GOLD_PRICE_PER_GRAM,
      lastGoldFetch: null,
      // No successful fetch yet — the default price is a placeholder, not a
      // trusted figure. A fetch under the splash flips this true.
      goldPriceAvailable: false,
      goldPriceStale: false,
      lastRatesFetch: null,
      rateFetchedAt: {},
      dataReady: false,
      setDataReady: (v) => set({ dataReady: v }),

      addExpense: (expense) => {
        const { exchangeRates, settings } = get()
        const converted = tryConvertCurrency(
          expense.amount,
          expense.currency,
          settings.baseCurrency,
          exchangeRates
        )
        // No rate path: 0, never the foreign amount as base. Totals recompute live once a rate loads.
        const amountInBaseCurrency = converted ?? 0

        set((state) => ({
          expenses: [
            ...state.expenses,
            {
              ...expense,
              spendExclusion: expense.spendExclusion ?? (isMethodExcluded(get().paymentMethods, expense.paymentMethodId) ? ('method' as const) : undefined),
              occurredAt: occurredNow(expense.date, expense.occurredAt),
              amountInBaseCurrency,
              id: expense.id ?? generateId(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
        }))
        get().startCashTracking()
      },

      startCashTracking: () => {
        const c = cashOpeningPatch(get())
        if (c) get().updatePaymentMethod(c.id, c.patch)
      },

      upsertServerExpense: (expense) =>
        set((state) => {
          const adopted = new Set(loggedChargesAdopted(state.expenses, expense))
          const rest = adopted.size > 0 ? state.expenses.filter((e) => !adopted.has(e.id)) : state.expenses
          const i = rest.findIndex((e) => e.id === expense.id)
          if (i === -1) return { expenses: [...rest, expense] }
          const next = rest.slice()
          next[i] = expense
          return { expenses: next }
        }),

      upsertServerDebtPayment: (payment) =>
        set((state) => {
          const i = state.debtPayments.findIndex((p) => p.id === payment.id)
          if (i === -1) return { debtPayments: [...state.debtPayments, payment] }
          const next = state.debtPayments.slice()
          next[i] = payment
          return { debtPayments: next }
        }),

      addReceipt: (receipt) => {
        const id = generateId()
        const now = new Date().toISOString()
        set((state) => ({
          receipts: [...state.receipts, { ...receipt, id, createdAt: now, updatedAt: now }],
        }))
        return id
      },

      deleteReceipt: (id) =>
        set((state) => ({
          receipts: state.receipts.filter((r) => r.id !== id),
        })),

      upsertServerReceipt: (receipt) =>
        set((state) => {
          const i = state.receipts.findIndex((r) => r.id === receipt.id)
          if (i === -1) return { receipts: [...state.receipts, receipt] }
          const next = state.receipts.slice()
          next[i] = receipt
          return { receipts: next }
        }),

      updateExpense: (id, patch) => {
        set((state) => ({
          expenses: state.expenses.map((e) => {
            if (e.id !== id) return e
            const updates = e.linkedDebtPaymentId ? pairedExpensePatch(e, patch, state.paymentMethods) : patch
            // A moved date moves the instant too, or balances/ordering keep reading the old day.
            const movedDay = updates.date && updates.date !== e.date && !('occurredAt' in updates)
            return {
              ...e,
              ...updates,
              ...(movedDay ? { occurredAt: new Date(`${updates.date}T12:00:00`).toISOString() } : {}),
              updatedAt: new Date().toISOString(),
            }
          }),
        }))
        get().startCashTracking()
      },

      deleteExpense: (id) => {
        const removed = get().expenses.find((e) => e.id === id)
        // A debt payment's expense goes with its payment, so the debt is owed again rather than silently paid.
        const pairedId = removed?.linkedDebtPaymentId
        if (pairedId && get().debtPayments.some((p) => p.id === pairedId)) {
          get().deleteDebtPayment(pairedId)
          return
        }
        set((state) => ({
          expenses: state.expenses.filter((e) => e.id !== id),
        }))
        if (removed?.receiptId) dropExpenseReceipt(removed.receiptId, get().receipts, get().deleteReceipt)
      },

      restoreExpense: (expense) => {
        const restored = expense.receiptId
          ? restoreExpenseReceipt(expense.receiptId, (r) => set((state) => (state.receipts.some((x) => x.id === r.id) ? state : { receipts: [...state.receipts, restoredNow(r)] })))
          : false
        const dangling = !!expense.receiptId && !restored && !get().receipts.some((r) => r.id === expense.receiptId)
        // A fresh edit time: the server only clears a tombstone for an action newer than the delete.
        const back = { ...(dangling ? { ...expense, receiptId: undefined } : expense), updatedAt: new Date().toISOString() }
        noteRestored(back.id)
        set((state) =>
          state.expenses.some((e) => e.id === back.id)
            ? state
            : { expenses: [...state.expenses, back] },
        )
      },

      addIncomeSource: (source) => {
        const id = generateId()
        set((state) => ({
          incomeSources: [
            ...state.incomeSources,
            {
              ...source,
              sourceType: source.sourceType ?? 'other',
              effectiveStart: source.effectiveStart ?? localTodayISO(),
              id,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
          settings: { ...state.settings, noIncomeDeclared: false },
        }))
        return id
      },

      upsertServerIncome: (source) =>
        set((state) => {
          const i = state.incomeSources.findIndex((s) => s.id === source.id)
          if (i === -1) {
            return {
              incomeSources: [...state.incomeSources, source],
              settings: { ...state.settings, noIncomeDeclared: false },
            }
          }
          const next = state.incomeSources.slice()
          next[i] = source
          return { incomeSources: next }
        }),

      addIncomeWithDebt: (income, debtRow) => {
        const incomeId = generateId()
        const debtId = generateId()
        const iso = new Date().toISOString()
        const cur = clampFiatToAllowed(get().settings, income.currency)
        const normalized = normalizeDebtIncoming(debtRow)
        set((state) => ({
          // Borrowed money is a received event (one-time), linked to the debt it created.
          incomeEvents: [
            ...state.incomeEvents,
            {
              id: incomeId,
              name: income.name,
              amount: income.amount,
              currency: cur,
              sourceType: 'debt' as IncomeSourceType,
              receivedDate: iso.slice(0, 10),
              occurredAt: iso,
              status: 'confirmed' as const,
              paymentMethodId: income.paymentMethodId,
              linkedDebtId: debtId,
              notes: income.notes,
              createdAt: iso,
              updatedAt: iso,
            },
          ],
          debts: [
            ...state.debts,
            {
              ...normalized,
              id: debtId,
              createdAt: iso,
            },
          ],
          settings: { ...state.settings, noIncomeDeclared: false },
        }))
      },

      updateIncomeSource: (id, updates) =>
        set((state) => ({
          incomeSources: state.incomeSources.map((s) =>
            s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
          ),
        })),

      deleteIncomeSource: (id) =>
        set((state) => {
          const incomeSources = state.incomeSources.filter((s) => s.id !== id)
          return {
            incomeSources,
            settings:
              incomeSources.length === 0 && !state.incomeEvents.some((e) => e.status === 'confirmed' || e.status === 'late' || e.status === 'partial')
                ? { ...state.settings, noIncomeDeclared: true }
                : state.settings,
          }
        }),

      restoreIncomeSource: (source) =>
        set((state) =>
          state.incomeSources.some((s) => s.id === source.id)
            ? state
            : {
                incomeSources: [...state.incomeSources, restoredNow(source)],
                settings: { ...state.settings, noIncomeDeclared: false },
              },
        ),

      restoreIncomeEvent: (event) => {
        let restored = false
        set((state) => {
          if (state.incomeEvents.some((e) => e.id === event.id)) return state
          const incomeEvents = [...state.incomeEvents, restoredNow(event)]
          const settings = { ...state.settings, noIncomeDeclared: false }
          // Deleting a withdrawal-linked event put the money back as a reversal deposit: take that back.
          const reversalId = reversalDepositByEvent.get(event.id)
          const reversal = reversalId ? state.savingsTransactions.find((tx) => tx.id === reversalId) : undefined
          if (!reversal) {
            reversalDepositByEvent.delete(event.id)
            restored = true
            return { incomeEvents, settings }
          }
          // The returned money was spent before Undo: taking it back would drive the pocket negative.
          const pocket = state.savingsAccounts.find((a) => a.id === reversal.accountId)
          if (pocket && pocket.currentBalance + balanceEpsilon(pocket.currency) < reversal.amount) return state
          reversalDepositByEvent.delete(event.id)
          restored = true
          const nextState: FinanceStore = {
            ...state,
            incomeEvents,
            savingsTransactions: state.savingsTransactions.filter((tx) => tx.id !== reversal.id),
            savingsAccounts: state.savingsAccounts.map((a) =>
              a.id === reversal.accountId ? { ...a, currentBalance: settleBalance(a.currentBalance - reversal.amount) } : a
            ),
          }
          return {
            incomeEvents,
            settings,
            savingsTransactions: nextState.savingsTransactions,
            savingsAccounts: nextState.savingsAccounts,
            goals: reconcileGoalsForState(nextState),
          }
        })
        return restored
      },

      addIncomeEvent: (event) =>
        set((state) => {
          const now = new Date().toISOString()
          return {
            incomeEvents: [
              ...state.incomeEvents,
              { ...event, occurredAt: occurredNow(event.receivedDate, event.occurredAt), id: generateId(), createdAt: now, updatedAt: now },
            ],
            settings: { ...state.settings, noIncomeDeclared: false },
          }
        }),

      updateIncomeEvent: (id, updates) =>
        set((state) => ({
          incomeEvents: state.incomeEvents.map((e) => {
            if (e.id !== id) return e
            // S-6: a moved received date moves the instant too (today: now; another day: day-level), as on add.
            const movedDay = updates.receivedDate && updates.receivedDate !== e.receivedDate && !('occurredAt' in updates)
            return {
              ...e,
              ...updates,
              ...(movedDay ? { occurredAt: occurredNow(updates.receivedDate!) } : {}),
              updatedAt: new Date().toISOString(),
            }
          }),
        })),

      deleteIncomeEvent: (id, deleteLinkedDebt) =>
        set((state) => {
          const event = state.incomeEvents.find((e) => e.id === id)
          const incomeEvents = state.incomeEvents.filter((e) => e.id !== id)
          // Borrowed-money event: optionally cascade-delete the debt it created (mirrors deleteDebt).
          if (deleteLinkedDebt && event?.linkedDebtId) {
            const debtId = event.linkedDebtId
            const nextState: FinanceStore = {
              ...state,
              incomeEvents,
              debts: state.debts.filter((d) => d.id !== debtId),
              debtPayments: state.debtPayments.filter((p) => p.debtId !== debtId),
              recurringDebtPayments: state.recurringDebtPayments.filter((r) => r.debtId !== debtId),
              goals: state.goals.map((g) => ({
                ...g,
                linkedDebtIds: g.linkedDebtIds.filter((x) => x !== debtId),
              })),
            }
            return {
              incomeEvents,
              debts: nextState.debts,
              debtPayments: nextState.debtPayments,
              recurringDebtPayments: nextState.recurringDebtPayments,
              goals: reconcileGoalsForState(nextState),
            }
          }
          // Reconcile a savings/investment withdrawal: put the money back and log the reversal.
          if (event?.linkedSavingsAccountId) {
            const acc = state.savingsAccounts.find((a) => a.id === event.linkedSavingsAccountId)
            if (acc) {
              const back =
                event.currency === acc.currency
                  ? event.amount
                  : tryConvertWithGold(event.amount, event.currency, acc.currency, state.exchangeRates, state.settings.baseCurrency, goldQuoteOf(state)) ?? event.amount
              const tx: SavingsTransaction = {
                id: generateId(),
                accountId: acc.id,
                type: 'deposit',
                amount: back,
                currency: acc.currency,
                date: localTodayISO(),
                notes: `Reversed: ${event.name}`,
                // Undoing a withdrawal, not fresh cash into savings — the withdrawal's
                // income event is being removed in the same action, so this deposit must
                // NOT reduce left-to-spend / cash outflow (both count deposits where
                // isCashFlow !== false). Without this the undo double-subtracts the amount.
                isCashFlow: false,
              }
              reversalDepositByEvent.set(event.id, tx.id)
              const nextState: FinanceStore = {
                ...state,
                incomeEvents,
                savingsTransactions: [...state.savingsTransactions, tx],
                savingsAccounts: state.savingsAccounts.map((a) =>
                  a.id === acc.id ? { ...a, currentBalance: settleBalance(a.currentBalance + back) } : a
                ),
              }
              return { ...nextState, goals: reconcileGoalsForState(nextState) }
            }
          }
          return { incomeEvents }
        }),

      upsertServerIncomeEvent: (event) =>
        set((state) => {
          const i = state.incomeEvents.findIndex((e) => e.id === event.id)
          if (i === -1) {
            return {
              incomeEvents: [...state.incomeEvents, event],
              settings: { ...state.settings, noIncomeDeclared: false },
            }
          }
          const next = state.incomeEvents.slice()
          next[i] = event
          return { incomeEvents: next }
        }),

      addPaymentMethod: (method) => {
        const key = (m: Pick<PaymentMethod, 'name' | 'type' | 'currency' | 'last4'>) =>
          [m.name.trim().toLowerCase(), m.type, m.currency, m.last4 ?? ''].join('|')
        const twin = get().paymentMethods.find((m) => m.id !== 'pm_default_cash' && !m.closedAt && key(m) === key(method))
        if (twin) {
          // Adding an existing standalone card under an account links that card instead of dropping the link (D6), unless
          // it is a used debit card: moving its spending needs the user's confirm from the edit sheet (D5), so it stays as is.
          if (method.parentId && !twin.parentId && !relinkNeedsConfirm(twin, method.parentId, hasAccountHistory(get(), twin.id))) {
            get().updatePaymentMethod(twin.id, { parentId: method.parentId })
          }
          return twin.id
        }
        const pmId = generateId()
        const nowIso = new Date().toISOString()
        const newMethod: PaymentMethod = { ...method, id: pmId, createdAt: nowIso, updatedAt: nowIso }
        set((state) => {
          // Demoting the old default is an edit too — stamp it, or the demotion tie-loses
          // to the server on the next merge and you end up with two default cards.
          const paymentMethods = method.isDefault
            ? [...state.paymentMethods.map((m) => (m.isDefault ? { ...m, isDefault: false, updatedAt: nowIso } : m)), newMethod]
            : [...state.paymentMethods, newMethod]
          const debts = withCardDebt(state.debts, newMethod)
          return debts === state.debts ? { paymentMethods } : { paymentMethods, debts }
        })
        return pmId
      },

      updatePaymentMethod: (id, updates) =>
        set((state) => {
          const now = new Date().toISOString()
          const paymentMethods = state.paymentMethods.map((m) =>
            m.id === id
              ? { ...m, ...updates, updatedAt: now }
              : updates.isDefault && m.isDefault
                ? { ...m, isDefault: false, updatedAt: now } // demotion is an edit; stamp it or it tie-loses
                : m
          )
          const updated = paymentMethods.find((m) => m.id === id)
          const debts = updated ? withoutIdleCardDebt(state, withCardDebt(state.debts, updated), updated) : state.debts
          return {
            paymentMethods,
            ...(debts === state.debts ? {} : { debts }),
            ...(updates.excluded === undefined ? {} : { expenses: applyMethodExclusion(state.expenses, paymentMethods, now) }),
          }
        }),

      deletePaymentMethod: (id) => {
        let refused = false
        let closedCardDebt: string | undefined
        set((state) => {
          const removal = removePaymentMethod(state, id)
          if (removal === 'needs_answer') refused = true
          if (!removal || removal === 'needs_answer') return {}
          if (removal.closed) {
            closedCardDebt = state.debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === id)?.id
            return { paymentMethods: removal.paymentMethods }
          }
          const dropped = new Set(state.debts.filter((d) => d.linkedPaymentMethodId === id).map((d) => d.id))
          const nextState: FinanceStore = {
            ...state,
            paymentMethods: removal.paymentMethods,
            debts: unlinkCardPlans(state.debts.filter((d) => !dropped.has(d.id)), dropped),
            debtPayments: state.debtPayments.filter((p) => !dropped.has(p.debtId)),
            recurringDebtPayments: state.recurringDebtPayments.filter((r) => !dropped.has(r.debtId)),
            goals: state.goals.map((g) => ({ ...g, linkedDebtIds: g.linkedDebtIds.filter((x) => !dropped.has(x)) })),
          }
          return {
            paymentMethods: nextState.paymentMethods,
            debts: nextState.debts,
            debtPayments: nextState.debtPayments,
            recurringDebtPayments: nextState.recurringDebtPayments,
            goals: reconcileGoalsForState(nextState),
          }
        })
        // A closed card keeps no debt behind it: deleting the card writes off what it owed, the same way deleting the debt does.
        if (closedCardDebt) get().deleteDebt(closedCardDebt)
        return !refused
      },

      addDebt: (debt) => {
        const id = generateId()
        const row = normalizeDebtIncoming(debt)
        set((state) => ({
          debts: [
            ...state.debts,
            {
              ...row,
              id,
              createdAt: new Date().toISOString(),
            },
          ],
        }))
        get().startCashTracking()
        return id
      },

      addCreditCardDebt: (debtInput, paymentMethodInfo) => {
        const st = get()
        // Same card = same provider, and the last four agree whenever both sides know them.
        const providerOf = (name: string, last4?: string) =>
          decomposePaymentMethodName(name.trim(), last4).provider.toLowerCase()
        const matchPm = (pm: PaymentMethod) =>
          pm.type === 'credit_card' &&
          providerOf(pm.name, pm.last4) === providerOf(paymentMethodInfo.name, paymentMethodInfo.last4) &&
          (!pm.last4 || !paymentMethodInfo.last4 || pm.last4 === paymentMethodInfo.last4)

        const existingPm = st.paymentMethods.find(matchPm)
        const pmId = existingPm?.id ?? generateId()

        const existingDebt = st.debts.find(
          (d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === pmId
        )

        const merged = normalizeDebtIncoming({
          ...(existingDebt ?? {}),
          ...definedOnly(debtInput),
          name: debtInput.name ?? existingDebt?.name ?? '',
          debtType: 'credit_card',
          direction: 'i_owe',
          status: 'active',
          linkedPaymentMethodId: pmId,
          receivedVia: 'card',
          person: debtInput.person?.trim() || '',
        } as Parameters<typeof normalizeDebtIncoming>[0])

        if (existingDebt) {
          set((state) => ({
            debts: state.debts.map((d) =>
              d.id === existingDebt.id
                ? {
                    ...d,
                    ...merged,
                    id: d.id,
                    createdAt: d.createdAt,
                    linkedPaymentMethodId: pmId,
                  }
                : d
            ),
            paymentMethods: existingPm
              ? state.paymentMethods
              : [
                  ...state.paymentMethods,
                  {
                    id: pmId,
                    name: paymentMethodInfo.name.trim(),
                    type: 'credit_card',
                    currency: merged.currency as Currency,
                    last4: paymentMethodInfo.last4,
                    isDefault: false,
                    color: paymentMethodInfo.color,
                  },
                ],
          }))
          return existingDebt.id
        }

        const debtId = generateId()
        set((state) => ({
          debts: [
            ...state.debts,
            {
              ...merged,
              id: debtId,
              createdAt: new Date().toISOString(),
              linkedPaymentMethodId: pmId,
            },
          ],
          paymentMethods: existingPm
            ? state.paymentMethods
            : [
                ...state.paymentMethods,
                {
                  id: pmId,
                  name: paymentMethodInfo.name.trim(),
                  type: 'credit_card',
                  currency: merged.currency as Currency,
                  last4: paymentMethodInfo.last4,
                  isDefault: false,
                  color: paymentMethodInfo.color,
                },
              ],
        }))
        return debtId
      },

      updateDebt: (id, updates) => {
        set((state) => {
          const edited = state.debts.map((d) =>
            d.id === id ? { ...d, ...updates, updatedAt: new Date().toISOString() } : d
          )
          if (updates.startingBalance === undefined) return { debts: edited }
          // A new total can settle the debt or owe it again: keep status in step with the payments.
          const ctx = { expenses: state.expenses, exchangeRates: state.exchangeRates, allDebts: edited }
          const debts = clearIfFullyPaid(edited, id, state.debtPayments, ctx, localTodayISO()).map((d) =>
            d.id === id && d.status === 'cleared' && d.debtType !== 'credit_card' && !isDebtFullyPaid(d, state.debtPayments, ctx)
              ? { ...d, status: 'active' as const, clearedAt: undefined }
              : d
          )
          return { debts }
        })
        get().startCashTracking()
      },

      clearDebt: (id, clearedAtIsoDate) =>
        set((state) => ({
          debts: state.debts.map((d) =>
            d.id === id
              ? {
                  ...d,
                  status: 'cleared',
                  clearedAt: clearedAtIsoDate ?? localTodayISO(),
                  updatedAt: new Date().toISOString(),
                }
              : d
          ),
        })),

      writeOffDebt: (id, atIso) =>
        set((state) => {
          const debt = state.debts.find((d) => d.id === id)
          if (!debt || !isOwedToUser(debt) || debt.status === 'cleared') return state
          const at = atIso ?? new Date().toISOString()
          const left = calculateDebtRemaining(debt, state.debtPayments)
          // Nothing left: it was simply paid back, not written off.
          const writeOff = left > 0 ? { writtenOffAt: at, writtenOffAmount: left } : {}
          return {
            debts: state.debts.map((d) =>
              d.id === id
                ? { ...d, status: 'cleared' as const, clearedAt: localTodayISO(new Date(at)), ...writeOff, updatedAt: new Date().toISOString() }
                : d
            ),
          }
        }),

      addDebtPaymentWithExpense: (payment, expense) => {
        const { exchangeRates, settings } = get()
        const converted = tryConvertCurrency(
          expense.amount,
          expense.currency,
          settings.baseCurrency,
          exchangeRates
        )
        // No rate path: 0, never the foreign amount as base. Totals recompute live once a rate loads.
        const amountInBaseCurrency = converted ?? 0

        const paymentId = generateId()
        // One time for both rows: the expense is the row the balance counts.
        const occurredAt = occurredNow(payment.date, payment.occurredAt ?? expense.occurredAt)
        set((state) => {
          if (overpaysDebt(state, payment)) return state
          const nextState: FinanceStore = {
            ...state,
            debtPayments: [
              ...state.debtPayments,
              { ...payment, occurredAt, id: paymentId, createdAt: new Date().toISOString() },
            ],
            expenses: [
              ...state.expenses,
              {
                ...expense,
                occurredAt,
                amountInBaseCurrency,
                linkedDebtPaymentId: paymentId,
                id: generateId(),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
          }
          return {
            debtPayments: nextState.debtPayments,
            expenses: nextState.expenses,
            debts: settleDebt(nextState, payment.debtId),
            goals: reconcileGoalsForState(nextState),
          }
        })
      },

      addDebtPayment: (payment) =>
        set((state) => {
          if (overpaysDebt(state, payment)) return state
          const nextState: FinanceStore = {
            ...state,
            debtPayments: [
              ...state.debtPayments,
              { ...payment, occurredAt: occurredNow(payment.date, payment.occurredAt), id: generateId(), createdAt: new Date().toISOString() },
            ],
          }
          return {
            debtPayments: nextState.debtPayments,
            debts: settleDebt(nextState, payment.debtId),
            goals: reconcileGoalsForState(nextState),
          }
        }),

      deleteDebt: (id) => {
        const st = get()
        const target = st.debts.find((d) => d.id === id)
        const card = target?.debtType === 'credit_card'
          ? st.paymentMethods.find((m) => m.id === target.linkedPaymentMethodId && !m.provisional)
          : undefined
        // Deleting a card's debt removes the card too, the one safe way (a used card closes, an unused one goes with its
        // debt), then the debt itself goes like any other. Money still set aside in the card refuses both.
        if (card && !card.closedAt && !get().deletePaymentMethod(card.id)) return
        if (!get().debts.some((d) => d.id === id)) return
        set((state) => {
          const nextState: FinanceStore = {
            ...state,
            debts: unlinkCardPlans(state.debts.filter((d) => d.id !== id), new Set([id])),
            // A card's payments already left the bank (balance.ts books them by payment, not by debt): they stay as
            // history so the account balance never changes; only the owed amount is written off.
            debtPayments: target?.debtType === 'credit_card' ? state.debtPayments : state.debtPayments.filter((p) => p.debtId !== id),
            recurringDebtPayments: state.recurringDebtPayments.filter((r) => r.debtId !== id),
            accountAdjustments: [...state.accountAdjustments, ...repaymentsKeptAsMoneyIn(state, id)],
            ...unlinkDebt(state, id, target?.debtType === 'credit_card'),
            // A debt goal exists only to follow its debts: once the last one is deleted the goal goes too
            // (an achieved goal stays as history).
            goals: state.goals.flatMap((g) => {
              if (!g.linkedDebtIds.includes(id)) return [g]
              const linkedDebtIds = g.linkedDebtIds.filter((x) => x !== id)
              return g.category === 'debt_freedom' && g.status !== 'achieved' && linkedDebtIds.length === 0 ? [] : [{ ...g, linkedDebtIds }]
            }),
          }
          return {
            debts: nextState.debts,
            debtPayments: nextState.debtPayments,
            recurringDebtPayments: nextState.recurringDebtPayments,
            accountAdjustments: nextState.accountAdjustments,
            expenses: nextState.expenses,
            incomeEvents: nextState.incomeEvents,
            incomeSources: nextState.incomeSources,
            goals: reconcileGoalsForState(nextState),
          }
        })
      },

      deleteDebtPayment: (id) => {
        let snapshot: DebtPaymentSnapshot | null = null
        set((state) => {
          const payment = state.debtPayments.find((p) => p.id === id)
          if (!payment) return state
          const pairedExpenses = state.expenses.filter((e) => e.linkedDebtPaymentId === id)
          const remainingPayments = state.debtPayments.filter((p) => p.id !== id)
          const expenses = pairedExpenses.length
            ? state.expenses.filter((e) => e.linkedDebtPaymentId !== id)
            : state.expenses
          const debt = state.debts.find((d) => d.id === payment.debtId)
          // Removing a payment never deletes the parent debt. If it had cleared the debt, reopen it
          // (the balance is owed again) and wake the reminder that settling switched off.
          const reopens = debt?.status === 'cleared'
          const debts = state.debts.map((d) =>
            d.id === payment.debtId && d.status === 'cleared'
              ? { ...d, status: 'active' as const, clearedAt: undefined, writtenOffAt: undefined, writtenOffAmount: undefined, updatedAt: new Date().toISOString() }
              : d
          )
          // Only an unambiguous case wakes anything: a debt with several schedules, or an active one
          // already running, never has a reminder resurrected (it may have been paused by hand).
          const ownSchedules = reopens ? state.recurringDebtPayments.filter((r) => r.debtId === payment.debtId) : []
          const dormant = ownSchedules.length === 1 && !ownSchedules[0].isActive ? ownSchedules[0] : undefined
          // The payment that moved a single running reminder forward takes that step back with it, so the instalment is reminded again.
          const running = state.recurringDebtPayments.filter((r) => r.debtId === payment.debtId)
          const advanced =
            !dormant && running.length === 1 && running[0].isActive && running[0].nextDueDate !== payment.date &&
            advanceRecurringDebtDueDate(scheduledDueDate(payment.date, running[0].frequency, running[0].dueDay), running[0].frequency, running[0].dueDay ?? Number(payment.date.slice(8, 10))) === running[0].nextDueDate
              ? running[0]
              : undefined
          // A payment funded from a pocket returns the money with it: the withdrawal that paid it is reversed.
          const fundingTx = payment.fundedFromSavingsTxId
            ? state.savingsTransactions.find((t) => t.id === payment.fundedFromSavingsTxId && t.type === 'withdrawal')
            : undefined
          const savingsTransactions = fundingTx ? state.savingsTransactions.filter((t) => t.id !== fundingTx.id) : state.savingsTransactions
          const savingsAccounts = fundingTx
            ? state.savingsAccounts.map((a) => (a.id === fundingTx.accountId ? { ...a, currentBalance: settleBalance(a.currentBalance + fundingTx.amount) } : a))
            : state.savingsAccounts
          snapshot = {
            payment,
            expenses: pairedExpenses,
            debtWasCleared: reopens,
            schedule: dormant ?? advanced,
            savingsTx: fundingTx,
          }
          const recurringDebtPayments = dormant
            ? state.recurringDebtPayments.map((r) => (r.id === dormant.id ? { ...r, isActive: true } : r))
            : advanced
              ? state.recurringDebtPayments.map((r) => (r.id === advanced.id ? { ...r, nextDueDate: payment.date } : r))
              : state.recurringDebtPayments
          const nextState: FinanceStore = { ...state, debts, debtPayments: remainingPayments, expenses, savingsTransactions, savingsAccounts }
          return {
            debts,
            debtPayments: remainingPayments,
            expenses,
            recurringDebtPayments,
            savingsTransactions,
            savingsAccounts,
            goals: reconcileGoalsForState(nextState),
          }
        })
        return snapshot
      },

      restoreDebtPayment: (snapshot) => {
        let restored = false
        set((state) => {
          if (state.debtPayments.some((p) => p.id === snapshot.payment.id)) return state
          // Undo takes the returned money out of the pocket again, as the original withdrawal did.
          // S-3: the re-taken withdrawal and the schedule carry a fresh edit time, or the server keeps them deleted / stale.
          const retake = snapshot.savingsTx && !state.savingsTransactions.some((t) => t.id === snapshot.savingsTx!.id) ? restoredNow(snapshot.savingsTx) : undefined
          // The returned money was spent before Undo: re-taking it would mint money, so the Undo is refused.
          const pocket = retake ? state.savingsAccounts.find((a) => a.id === retake.accountId) : undefined
          if (retake && (!pocket || pocket.currentBalance + balanceEpsilon(pocket.currency) < retake.amount)) return state
          restored = true
          const debtPayments = [...state.debtPayments, restoredNow(snapshot.payment)]
          const expenses = [
            ...state.expenses,
            ...snapshot.expenses.filter((x) => !state.expenses.some((e) => e.id === x.id)).map(restoredNow),
          ]
          const recurringDebtPayments = snapshot.schedule
            ? state.recurringDebtPayments.map((r) => (r.id === snapshot.schedule!.id ? { ...snapshot.schedule!, updatedAt: new Date().toISOString() } : r))
            : state.recurringDebtPayments
          const savingsTransactions = retake ? [...state.savingsTransactions, retake] : state.savingsTransactions
          const savingsAccounts = retake
            ? state.savingsAccounts.map((a) => (a.id === retake.accountId ? { ...a, currentBalance: settleBalance(a.currentBalance - retake.amount) } : a))
            : state.savingsAccounts
          const nextState: FinanceStore = { ...state, debtPayments, expenses, recurringDebtPayments, savingsTransactions, savingsAccounts }
          return {
            debtPayments,
            expenses,
            recurringDebtPayments,
            savingsTransactions,
            savingsAccounts,
            debts: settleDebt(nextState, snapshot.payment.debtId),
            goals: reconcileGoalsForState(nextState),
          }
        })
        return restored
      },

      addRecurringDebtPayment: (r) =>
        set((state) => ({
          recurringDebtPayments: [
            ...state.recurringDebtPayments,
            { ...r, id: generateId(), createdAt: new Date().toISOString() },
          ],
        })),

      updateRecurringDebtPayment: (id, updates) =>
        set((state) => ({
          recurringDebtPayments: state.recurringDebtPayments.map((x) =>
            x.id === id ? { ...x, ...updates } : x
          ),
        })),

      deleteRecurringDebtPayment: (id) =>
        set((state) => ({
          recurringDebtPayments: state.recurringDebtPayments.filter((x) => x.id !== id),
        })),

      addRecurringExpense: (expense) =>
        set((state) => ({
          recurringExpenses: [
            ...state.recurringExpenses,
            { ...expense, id: generateId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          ],
        })),

      updateRecurringExpense: (id, updates) =>
        set((state) => ({
          recurringExpenses: state.recurringExpenses.map((e) =>
            e.id === id ? { ...e, ...updates, updatedAt: new Date().toISOString() } : e
          ),
        })),

      deleteRecurringExpense: (id) =>
        set((state) => ({
          recurringExpenses: state.recurringExpenses.filter((e) => e.id !== id),
          subscriptions: state.subscriptions.map((sub) =>
            sub.linkedRecurringExpenseId === id ? { ...sub, linkedRecurringExpenseId: null, updatedAt: new Date().toISOString() } : sub),
        })),

      addSubscription: (input) => {
        const subId = generateId()
        const recurringExpenseId = generateId()
        const st = get()
        const nextBilling =
          input.nextBillingDate ??
          computeNextBillingDate(input.startDate, input.billingDay, input.billingCycle)
        const sub: Subscription = {
          ...input,
          id: subId,
          linkedRecurringExpenseId: recurringExpenseId,
          nextBillingDate: nextBilling,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          cancelledAt: null,
        }
        const fallbackPm =
          defaultMethodId(st.paymentMethods, st.expenses)
        const re = buildRecurringExpenseFromSubscription(sub, recurringExpenseId, fallbackPm)
        set((state) => ({
          subscriptions: [...state.subscriptions, sub],
          recurringExpenses: [...state.recurringExpenses, re],
        }))
        return subId
      },

      updateSubscription: (id, updates) =>
        set((state) => {
          const sub = state.subscriptions.find((s) => s.id === id)
          if (!sub) return state
          const merged: Subscription = { ...sub, ...updates, updatedAt: new Date().toISOString() }
          let nextBilling = merged.nextBillingDate
          if (
            updates.startDate !== undefined ||
            updates.billingDay !== undefined ||
            updates.billingCycle !== undefined
          ) {
            nextBilling = computeNextBillingDate(
              merged.startDate,
              merged.billingDay,
              merged.billingCycle
            )
          }
          const merged2: Subscription = { ...merged, nextBillingDate: nextBilling ?? merged.nextBillingDate }
          const updatedSubs = state.subscriptions.map((s) => (s.id === id ? merged2 : s))
          const fallbackPm =
            defaultMethodId(state.paymentMethods, state.expenses)
          let recurring = state.recurringExpenses
          if (sub.linkedRecurringExpenseId) {
            recurring = state.recurringExpenses.map((re) =>
              re.id === sub.linkedRecurringExpenseId
                ? patchRecurringFromSubscription(re, merged2, fallbackPm)
                : re
            )
          }
          return { subscriptions: updatedSubs, recurringExpenses: recurring }
        }),

      applyPendingPlanChange: (id) => {
        const sub = get().subscriptions.find((s) => s.id === id)
        if (!sub?.pendingPlanId) return
        const brand = findBrandByKey(sub.brandKey)
        const plan = brand && sub.catalogRegion
          ? plansForRegion(brand, sub.catalogRegion as CatalogRegion).find((p) => p.id === sub.pendingPlanId)
          : undefined
        // Adopt the tracked amount (what the user actually pays), the new plan id, and its
        // label; clear pending. Routed through updateSubscription so the linked recurring
        // expense's amount stays in sync.
        const amount = sub.pendingAmount ?? sub.amount
        get().updateSubscription(id, {
          planId: sub.pendingPlanId,
          planName: plan?.name ?? sub.planName,
          amount,
          priceHistory: priceHistoryWith(sub, amount, sub.pendingPlanFrom ?? localTodayISO()),
          pendingPlanId: null,
          pendingAmount: null,
          pendingPlanFrom: null,
        })
      },

      dismissPendingPlanChange: (id) =>
        set((state) => ({
          subscriptions: state.subscriptions.map((s) =>
            s.id === id
              ? { ...s, pendingPlanId: null, pendingAmount: null, pendingPlanFrom: null, updatedAt: new Date().toISOString() }
              : s
          ),
        })),

      cancelSubscription: (id, endsOn) =>
        set((state) => {
          const sub = state.subscriptions.find((s) => s.id === id)
          const cancelledAt = new Date().toISOString()
          const endDate = endsOn ?? localTodayISO()
          // A cancelled sub must not keep a plan-change prompt alive for its reactivation.
          const subs = state.subscriptions.map((s) =>
            s.id === id
              ? {
                  ...s,
                  status: 'cancelled' as const,
                  cancelledAt,
                  endsOn: endDate,
                  pendingPlanId: null,
                  pendingAmount: null,
                  pendingPlanFrom: null,
                  updatedAt: cancelledAt,
                }
              : s
          )
          let recurring = state.recurringExpenses
          if (sub?.linkedRecurringExpenseId) {
            recurring = state.recurringExpenses.map((re) =>
              re.id === sub.linkedRecurringExpenseId
                ? { ...re, isActive: plannerRowActive({ status: 'cancelled', endsOn: endDate }, localTodayISO()), updatedAt: new Date().toISOString() }
                : re
            )
          }
          return { subscriptions: subs, recurringExpenses: recurring }
        }),

      resumeSubscription: (id) =>
        get().updateSubscription(id, { status: 'active', pausedAt: null, createdAt: new Date().toISOString() }),

      convertTrial: (id) => get().updateSubscription(id, { status: 'active', trialEnd: null }),

      markSubscriptionPaid: (id, charge) => {
        const { subscriptions, expenses, paymentMethods, addExpense } = get()
        const sub = subscriptions.find((s) => s.id === id)
        if (!sub) return
        // Paying ahead of the due date records the charge on that date, so it belongs to that cycle.
        const target = charge?.date ? null : markPaidTarget(sub, expenses)
        const date = charge?.date ?? (target ? format(target, 'yyyy-MM-dd') : null)
        if (!date) return
        if (charge?.expenseId && expenses.some((e) => e.id === charge.expenseId)) return
        addExpense({
          id: charge?.expenseId,
          date,
          description: sub.planName ? `${sub.name} ${sub.planName}` : sub.name,
          category: 'Subscription',
          amount: charge?.amount ?? chargeAmount(sub),
          currency: sub.currency,
          paymentMethodId:
            sub.paymentMethodId || defaultMethodId(paymentMethods, expenses),
          isRecurring: true,
          linkedSubscriptionId: id,
        })
      },

      linkSubscriptionCharges: (subId, expenseIds) =>
        set((state) => {
          const ids = new Set(expenseIds)
          return {
            expenses: state.expenses.map((e) =>
              ids.has(e.id) ? { ...e, linkedSubscriptionId: subId, updatedAt: new Date().toISOString() } : e
            ),
          }
        }),

      unlinkSubscriptionCharge: (expenseId) =>
        set((state) => ({
          expenses: state.expenses.map((e) =>
            e.id === expenseId ? { ...e, linkedSubscriptionId: undefined, updatedAt: new Date().toISOString() } : e
          ),
        })),

      adoptSubscriptionPrice: (id, amount) => {
        const sub = get().subscriptions.find((s) => s.id === id)
        if (!sub) return
        get().updateSubscription(id, { amount, priceHistory: priceHistoryWith(sub, amount, localTodayISO()) })
      },

      logDueSubscriptions: () => {
        const { subscriptions } = get()
        const today = new Date()
        const todayIso = localTodayISO()
        const lapsed = new Set(
          subscriptions
            .filter((s) => s.status === 'cancelled' && s.linkedRecurringExpenseId && !plannerRowActive(s, todayIso))
            .map((s) => s.linkedRecurringExpenseId)
        )
        if (get().recurringExpenses.some((r) => r.isActive && lapsed.has(r.id))) {
          set((state) => ({
            recurringExpenses: state.recurringExpenses.map((r) =>
              r.isActive && lapsed.has(r.id) ? { ...r, isActive: false, updatedAt: new Date().toISOString() } : r
            ),
          }))
        }
        for (const sub of subscriptions) {
          if (sub.tracking !== 'log' || !isCharging(sub, today)) continue
          for (const date of chargesToLog(sub, get().expenses, today)) {
            get().markSubscriptionPaid(sub.id, { date, expenseId: subscriptionChargeId(sub.id, date) })
          }
        }
      },

      deleteSubscription: (id) =>
        set((state) => {
          const sub = state.subscriptions.find((s) => s.id === id)
          return {
            subscriptions: state.subscriptions.filter((s) => s.id !== id),
            recurringExpenses: sub?.linkedRecurringExpenseId
              ? state.recurringExpenses.filter((re) => re.id !== sub.linkedRecurringExpenseId)
              : state.recurringExpenses,
          }
        }),

      reactivateSubscription: (id) =>
        set((state) => {
          const sub = state.subscriptions.find((s) => s.id === id)
          if (!sub) return state
          const merged: Subscription = {
            ...sub,
            status: 'active',
            cancelledAt: null,
            endsOn: null,
            pausedAt: null,
            // Cycles that opened while it was off were not tracked: charging resumes from today.
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
          const nextBilling =
            computeNextBillingDate(merged.startDate, merged.billingDay, merged.billingCycle) ??
            merged.nextBillingDate
          const merged2 = { ...merged, nextBillingDate: nextBilling ?? merged.nextBillingDate }
          const subs = state.subscriptions.map((s) => (s.id === id ? merged2 : s))
          const fallbackPm =
            defaultMethodId(state.paymentMethods, state.expenses)
          let recurring = state.recurringExpenses
          if (sub.linkedRecurringExpenseId) {
            recurring = state.recurringExpenses.map((re) =>
              re.id === sub.linkedRecurringExpenseId
                ? patchRecurringFromSubscription(re, merged2, fallbackPm)
                : re
            )
          }
          return { subscriptions: subs, recurringExpenses: recurring }
        }),

      updateBudgetCategory: (category, amount, percentOfIncome) =>
        set((state) => ({
          budgetCategories: state.budgetCategories.map((b) =>
            b.category === category
              ? {
                  ...b,
                  budgetedAmount: amount,
                  ...(percentOfIncome !== undefined ? { percentOfIncome } : {}),
                }
              : b
          ),
        })),

      setBudgetCategories: (categories) => set({ budgetCategories: categories }),

      addBudgetPlan: (name, options) => {
        const id = generateId()
        const trimmed = name.trim() || 'New plan'
        set((state) => ({
          budgetPlans: [
            ...state.budgetPlans,
            {
              id,
              name: trimmed,
              categories: [],
              createdAt: new Date().toISOString(),
              household: null,
              buddgyFlow: null,
              status: options?.status ?? 'ready',
              intent: options?.intent ?? 'custom',
              origin: options?.origin ?? 'manual',
              rationale: options?.rationale ?? null,
              engineVersion: options?.engineVersion ?? null,
              ...(options?.planner ? { planner: options.planner } : {}),
            },
          ],
          activeBudgetPlanId: options?.status === 'draft' ? state.activeBudgetPlanId : id,
        }))
        return id
      },

      updateBudgetPlan: (planId, updates) =>
        set((state) => ({
          budgetPlans: state.budgetPlans.map((p) => {
            if (p.id !== planId) return p
            const { name, buddgyFlow, ...rest } = updates
            return {
              ...p,
              ...definedOnly(rest),
              name: name !== undefined ? name.trim() || p.name : p.name,
              buddgyFlow:
                buddgyFlow === undefined
                  ? p.buddgyFlow
                  : buddgyFlow === null
                    ? null
                    : { ...(p.buddgyFlow ?? {}), ...buddgyFlow },
              updatedAt: new Date().toISOString(),
            }
          }),
        })),

      updateBudgetMeta: (planId, updates) => {
        get().updateBudgetPlan(planId, updates)
      },

      replaceBudgetPlanCategories: (planId, categories) => {
        get().updateBudgetPlan(planId, { categories })
        markPlanEdited(get(), planId)
      },

      setFinancialGoalsNotes: (notes) => set({ financialGoalsNotes: notes }),

      addGoal: (input) => {
        const id = generateId()
        const iso = new Date().toISOString()
        set((state) => {
          const row: Goal = {
            ...input,
            id,
            createdAt: iso,
            achievedAt: null,
            manualCurrentAmount: input.manualCurrentAmount ?? 0,
            linkedSavingsAccountIds: input.linkedSavingsAccountIds ?? [],
            linkedDebtIds: input.linkedDebtIds ?? [],
            monthlySpendingLimit: input.monthlySpendingLimit ?? null,
            spendingCategory: input.spendingCategory ?? null,
            notes: input.notes ?? null,
            targetDate: input.targetDate ?? null,
            monthlyContribution: input.monthlyContribution ?? null,
            fundingMode: input.fundingMode ?? 'manual',
            sharePct: input.sharePct ?? null,
            frequency: input.frequency ?? 'monthly',
            planStart: input.planStart ?? null,
            priority: input.priority ?? Math.max(0, ...state.goals.map((g) => g.priority)) + 1,
          }
          const nextGoals = [...state.goals, row]
          const nextState: FinanceStore = { ...state, goals: nextGoals }
          return { goals: reconcileGoalsForState(nextState) }
        })
        return id
      },

      updateGoal: (id, updates) =>
        set((state) => {
          const nextGoals = state.goals.map((g) => (g.id === id ? { ...g, ...keepAchieved(g, updates), updatedAt: new Date().toISOString() } : g))
          const nextState: FinanceStore = { ...state, goals: nextGoals }
          return { goals: reconcileGoalsForState(nextState) }
        }),

      deleteGoal: (id) =>
        set((state) => {
          // The goal's own parts set aside in an account are released there (T41), the way a pocket delete releases
          // it. A row the goal only lists (Monthly savings, a shared or legacy pocket) is never removed.
          const held = state.savingsAccounts.filter((p) => p.goalId === id && p.heldInPaymentMethodId && !isMonthlySavingsPart(p))
          let next: FinanceStore = { ...state, goals: state.goals.filter((g) => g.id !== id) }
          for (const p of held) next = { ...next, ...withoutPocket(next, p.id) }
          // Outside parts stay as pockets (goal_id ON DELETE SET NULL on the server; null is sent, never a dead goal id).
          const savingsAccounts = next.savingsAccounts.some((a) => a.goalId === id)
            ? next.savingsAccounts.map((a) => (a.goalId === id ? { ...a, goalId: null } : a))
            : next.savingsAccounts
          return {
            goals: next.goals, savingsAccounts, savingsTransactions: next.savingsTransactions,
            recurringSavingsDeposits: next.recurringSavingsDeposits, accountAdjustments: next.accountAdjustments,
            incomeEvents: next.incomeEvents, incomeSources: next.incomeSources, profile: next.profile,
          }
        }),

      achieveGoal: (id) =>
        set((state) => ({
          goals: state.goals.map((g) =>
            g.id === id
              ? { ...g, status: 'achieved', achievedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
              : g
          ),
        })),

      deleteBudgetPlan: (planId) =>
        set((state) => {
          const next = state.budgetPlans.filter((p) => p.id !== planId)
          let active = state.activeBudgetPlanId
          let log = state.budgetPlanActivations.filter((a) => a.planId !== planId)
          if (active === planId) {
            active = selectActivePlan(next, null)?.id ?? null
            // The fallback plan must govern this cycle, or months would keep resolving to an older plan.
            if (active && log.length > 0) {
              log = recordActivation(log, active, cycleKeyOf(new Date(), state.settings.monthStartDay), generateId, new Date().toISOString())
            }
          }
          const memories = state.buddgyMemories.filter((m) => m.planId !== planId)
          return { budgetPlans: next, activeBudgetPlanId: active, budgetPlanActivations: log, buddgyMemories: memories }
        }),

      setActiveBudgetPlanId: (id) => set({ activeBudgetPlanId: id }),

      activateBudgetPlan: (planId, cycleKey, statusBefore) => {
        const undo: BudgetActivationUndo = {
          activeBudgetPlanId: get().activeBudgetPlanId,
          activations: get().budgetPlanActivations,
          tourBudget: get().profile.financialProfile?.onboarding?.tour?.status.budget,
          ...(statusBefore ? { plan: { id: planId, status: statusBefore } } : {}),
        }
        set((state) => {
          const now = new Date().toISOString()
          let log = state.budgetPlanActivations
          const previous = state.budgetPlans.find((p) => p.id === state.activeBudgetPlanId)
          // First recorded switch: the plan that has been active until now keeps the months before it.
          if (log.length === 0 && previous && previous.id !== planId) {
            // Never later than the cycle before the switch, so earlier months stay with the old plan.
            const created = cycleKeyOf(new Date(previous.createdAt), 1)
            const before = prevKey(cycleKey)
            log = recordActivation(log, previous.id, created < before ? created : before, generateId, now)
          }
          return {
            budgetPlanActivations: recordActivation(log, planId, cycleKey, generateId, now),
            activeBudgetPlanId: planId,
            // Every route to a live plan passes here, so the guided tour's Budget stop closes once, whatever the screen.
            profile: profileWithTourStatus(state.profile, 'budget', 'done'),
          }
        })
        return undo
      },

      // S-4: an activation brought back by Undo is newer than its delete, so it carries a fresh edit time.
      restoreBudgetActivation: (undo) =>
        set((state) => {
          const live = new Set(state.budgetPlanActivations.map((a) => a.id))
          const back = undo.plan
          return {
            activeBudgetPlanId: undo.activeBudgetPlanId,
            budgetPlanActivations: undo.activations.map((a) => (live.has(a.id) ? a : restoredNow(a))),
            profile: profileWithTourStatus(state.profile, 'budget', undo.tourBudget),
            // iOS round 9: a first plan stays "Active" through the live-plan fallback unless its approval is undone too.
            ...(back ? { budgetPlans: state.budgetPlans.map((p) => (p.id === back.id ? { ...p, status: back.status, updatedAt: new Date().toISOString() } : p)) } : {}),
          }
        }),

      addBuddgyMemory: (text, source, kind = 'fact', planId) => {
        const clean = text.replace(/\s+/g, ' ').trim().slice(0, MEMORY_MAX_CHARS)
        const existing = get().buddgyMemories
        if (!clean || existing.length >= MEMORY_CAP || existing.some((m) => m.text.toLowerCase() === clean.toLowerCase())) return null
        const now = new Date().toISOString()
        const id = generateId()
        set({ buddgyMemories: [...existing, { id, text: clean, kind, source, status: 'active', ...(planId ? { planId } : {}), createdAt: now, updatedAt: now }] })
        return id
      },

      addAccountAdjustment: (a) => {
        const id = generateId()
        const now = new Date().toISOString()
        set((state) => ({ accountAdjustments: [...state.accountAdjustments, { ...a, id, createdAt: now, updatedAt: now }] }))
        return id
      },

      writePlannerAnswer: (answer, supersedeIds) =>
        set((state) => ({
          plannerAnswers: [...state.plannerAnswers.filter((a) => !supersedeIds.includes(a.id)), answer],
        })),

      removeBuddgyMemory: (id) => set((state) => ({ buddgyMemories: state.buddgyMemories.filter((m) => m.id !== id) })),

      addPlanCategory: (planId, category) => {
        const catId = generateId()
        set((state) => ({
          budgetPlans: state.budgetPlans.map((p) => {
            if (p.id !== planId) return p
            const rowCurrency = clampFiatToAllowed(
              state.settings,
              category.currency ?? state.settings.baseCurrency
            )
            const row: BudgetPlanCategory = {
              ...definedOnly(category),
              id: catId,
              name: uniquePlanCategoryName(p.categories, category.name.trim() || 'Category'),
              icon: category.icon || '📦',
              amount: Number.isFinite(category.amount) ? category.amount : 0,
              currency: rowCurrency,
              subcategories: (category.subcategories ?? []).map((s) => ({
                ...s,
                id: s.id || generateId(),
                name: s.name.trim() || 'Subcategory',
                amount: Number.isFinite(s.amount) ? s.amount : 0,
              })),
            }
            return { ...p, categories: [...p.categories, row], updatedAt: new Date().toISOString() }
          }),
        }))
        markPlanEdited(get(), planId)
        return catId
      },

      updatePlanCategory: (planId, categoryId, updates) => {
        set((state) => ({
          budgetPlans: state.budgetPlans.map((p) => {
            if (p.id !== planId) return p
            return {
              ...p,
              updatedAt: new Date().toISOString(),
              categories: p.categories.map((c) => {
                if (c.id !== categoryId) return c
                const nextSubs =
                  updates.subcategories !== undefined
                    ? updates.subcategories.map((s) => ({
                        id: s.id || generateId(),
                        name: (s.name || '').trim() || 'Subcategory',
                        amount: Number.isFinite(s.amount) ? s.amount : 0,
                        ...(s.icon ? { icon: s.icon } : {}),
                      }))
                    : c.subcategories
                const { amount, currency } = updates
                return {
                  ...c,
                  ...definedOnly(updates),
                  ...(amount !== undefined ? { amount: Number.isFinite(amount) ? amount : 0 } : {}),
                  ...(currency !== undefined ? { currency: clampFiatToAllowed(state.settings, currency) } : {}),
                  subcategories: nextSubs,
                }
              }),
            }
          }),
        }))
        markPlanEdited(get(), planId)
      },

      deletePlanCategory: (planId, categoryId) => {
        set((state) => ({
          budgetPlans: state.budgetPlans.map((p) =>
            p.id === planId
              ? { ...p, categories: p.categories.filter((c) => c.id !== categoryId), updatedAt: new Date().toISOString() }
              : p
          ),
        }))
        markPlanEdited(get(), planId)
      },

      addPlanSubcategory: (planId, categoryId, sub) => {
        const sid = generateId()
        set((state) => ({
          budgetPlans: state.budgetPlans.map((p) => {
            if (p.id !== planId) return p
            return {
              ...p,
              updatedAt: new Date().toISOString(),
              categories: p.categories.map((c) => {
                if (c.id !== categoryId) return c
                return {
                  ...c,
                  subcategories: [
                    ...c.subcategories,
                    {
                      id: sid,
                      name: sub.name,
                      amount: Number.isFinite(sub.amount) ? sub.amount : 0,
                      ...(sub.icon !== undefined ? { icon: sub.icon } : {}),
                    },
                  ],
                }
              }),
            }
          }),
        }))
        markPlanEdited(get(), planId)
        return sid
      },

      updatePlanSubcategory: (planId, categoryId, subId, updates) => {
        set((state) => ({
          budgetPlans: state.budgetPlans.map((p) => {
            if (p.id !== planId) return p
            return {
              ...p,
              updatedAt: new Date().toISOString(),
              categories: p.categories.map((c) => {
                if (c.id !== categoryId) return c
                return {
                  ...c,
                  subcategories: c.subcategories.map((s) =>
                    s.id === subId
                      ? {
                          ...s,
                          ...(updates.name !== undefined ? { name: updates.name } : {}),
                          ...(updates.amount !== undefined
                            ? { amount: Number.isFinite(updates.amount) ? updates.amount : 0 }
                            : {}),
                          ...(updates.icon !== undefined ? { icon: updates.icon } : {}),
                        }
                      : s
                  ),
                }
              }),
            }
          }),
        }))
        markPlanEdited(get(), planId)
      },

      deletePlanSubcategory: (planId, categoryId, subId) => {
        set((state) => ({
          budgetPlans: state.budgetPlans.map((p) => {
            if (p.id !== planId) return p
            return {
              ...p,
              updatedAt: new Date().toISOString(),
              categories: p.categories.map((c) =>
                c.id === categoryId
                  ? { ...c, subcategories: c.subcategories.filter((s) => s.id !== subId) }
                  : c
              ),
            }
          }),
        }))
        markPlanEdited(get(), planId)
      },

      addSavingsHolding: (h) =>
        set((state) => ({
          savingsHoldings: [
            ...state.savingsHoldings,
            {
              ...h,
              id: generateId(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
        })),

      updateSavingsHolding: (id, updates) =>
        set((state) => ({
          savingsHoldings: state.savingsHoldings.map((s) =>
            s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
          ),
        })),

      deleteSavingsHolding: (id) =>
        set((state) => ({
          savingsHoldings: state.savingsHoldings.filter((s) => s.id !== id),
        })),

      addInvestmentHolding: (h) => {
        const id = generateId()
        const now = new Date().toISOString()
        set((state) => ({
          investmentHoldings: [...state.investmentHoldings, { ...h, id, createdAt: now, updatedAt: now }],
        }))
        return id
      },

      updateInvestmentHolding: (id, updates) =>
        set((state) => ({
          investmentHoldings: state.investmentHoldings.map((h) =>
            h.id === id ? { ...h, ...updates, updatedAt: new Date().toISOString() } : h
          ),
        })),

      deleteInvestmentHolding: (id) =>
        set((state) => ({
          investmentHoldings: state.investmentHoldings.filter((h) => h.id !== id),
        })),

      addSavingsAccount: (a) => {
        const input = a as Omit<SavingsAccount, 'id' | 'createdAt' | 'currentBalance'> & {
          openingBalance?: number
          id?: string
        }
        const { openingBalance: openingField, id: givenId, ...rest } = input
        const openingBalance = Math.max(0, Number(openingField) || 0)
        const id = givenId ?? generateId()
        const today = localTodayISO()
        set((state) => {
          const row: SavingsAccount = {
            ...rest,
            category: rest.category ?? defaultCategoryForSavingsType(rest.type),
            id,
            currentBalance: openingBalance,
            createdAt: new Date().toISOString(),
          }
          const nextTx =
            openingBalance > 0.00001
              ? [
                  ...state.savingsTransactions,
                  {
                    id: generateId(),
                    accountId: id,
                    type: 'deposit' as const,
                    amount: openingBalance,
                    currency: row.currency,
                    date: today,
                    occurredAt: new Date().toISOString(),
                    notes: 'Opening balance',
                    // Declaring what already exists — no cash moved, so it must not be
                    // netted out of monthlyFlow (that would zero out the account).
                    isCashFlow: false,
                  },
                ]
              : state.savingsTransactions
          return {
            savingsAccounts: [...state.savingsAccounts, row],
            savingsTransactions: nextTx,
          }
        })
        return id
      },

      updateSavingsAccount: (id, updates) =>
        set((state) => ({
          savingsAccounts: state.savingsAccounts.map((acc) =>
            acc.id === id ? { ...acc, ...updates } : acc
          ),
        })),

      // Release first (§4.6, T43): a held part's money goes back to Free to spend in its account, never out of it.
      deleteSavingsAccount: (id) => set((state) => withoutPocket(state, id)),

      addRecurringSavingsDeposit: (r) =>
        set((state) => {
          const row: RecurringSavingsDeposit = {
            ...r,
            id: generateId(),
            createdAt: new Date().toISOString(),
          }
          return { recurringSavingsDeposits: [...state.recurringSavingsDeposits, row] }
        }),

      updateRecurringSavingsDeposit: (id, updates) =>
        set((state) => ({
          recurringSavingsDeposits: state.recurringSavingsDeposits.map((x) =>
            x.id === id ? { ...x, ...updates } : x
          ),
        })),

      deleteRecurringSavingsDeposit: (id) =>
        set((state) => ({
          recurringSavingsDeposits: state.recurringSavingsDeposits.filter((x) => x.id !== id),
        })),

      depositToSavings: (accountId, amount, currency, notes, opts) => {
        const raw = Math.max(0, Number(amount) || 0)
        if (raw <= 0) return false
        let ok = false
        set((state) => {
          if (opts?.txId && state.savingsTransactions.some((t) => t.id === opts.txId)) {
            ok = true
            return state
          }
          const acc = state.savingsAccounts.find((a) => a.id === accountId)
          if (!acc) return state
          const cIn =
            currency === acc.currency ? acc.currency : clampFiatToAllowed(state.settings, currency)
          const amt =
            cIn === acc.currency
              ? raw
              : tryConvertWithGold(raw, cIn, acc.currency, state.exchangeRates, state.settings.baseCurrency, goldQuoteOf(state))
          if (amt === null || amt <= 0) return state
          if (depositRefusal(ledgerOf(state), acc, { amount: amt, mode: opts?.mode, paymentMethodId: opts?.paymentMethodId, fromAccountId: opts?.fromAccountId })) return state
          // Only cash deposits get an account leg; an explicit paymentMethodId (set-aside) is kept as given.
          const legId = depositLegId(state.paymentMethods, acc, { mode: opts?.mode, paymentMethodId: opts?.paymentMethodId, fromAccountId: opts?.fromAccountId })
          // A part held in a live account, funded from that account's own money: a set-aside label (no leg, §3.3).
          // Declared money (already saved, not this month's flow) is an `opening` label, as before not counted.
          const home = pocketHome(acc, state.paymentMethods)
          if (home.kind === 'reserved' && (!legId || resolveAccountId(legId, state.paymentMethods) === home.accountId)) {
            const labelled = withLabel(state, accountId, opts?.mode === 'declare' ? 'opening' : 'set_aside', amt, {
              key: opts?.txId, notes, date: opts?.date, occurredAt: opts?.occurredAt, isAutoSave: opts?.isAutoSave,
            })
            if (!labelled) return state
            ok = true
            return labelled
          }
          const tx: SavingsTransaction = {
            id: opts?.txId ?? generateId(),
            accountId,
            type: 'deposit',
            amount: amt,
            currency: acc.currency,
            date: opts?.date ?? localTodayISO(),
            notes,
            source: opts?.source,
            isAutoSave: opts?.isAutoSave,
            // 'declare' = money from outside the budget: raise net worth without touching
            // this month's flow. 'allocate' (default) is real cash flow — left as undefined
            // so cashSavingsDepositsInBaseForMonth counts it against left-to-spend.
            ...(opts?.mode === 'declare' ? { isCashFlow: false } : {}),
            occurredAt: occurredNow(opts?.date ?? localTodayISO(), opts?.occurredAt),
            ...(legId ? { paymentMethodId: legId } : {}),
          }
          const nextState: FinanceStore = {
            ...state,
            savingsTransactions: [...state.savingsTransactions, tx],
            savingsAccounts: state.savingsAccounts.map((a) =>
              a.id === accountId ? { ...a, currentBalance: settleBalance(a.currentBalance + amt) } : a
            ),
          }
          ok = true
          return {
            ...nextState,
            goals: reconcileGoalsForState(nextState),
          }
        })
        return ok
      },

      transferBetweenPockets: (fromId, toId, amount, notes, date, at) => {
        const raw = Math.max(0, Number(amount) || 0)
        if (raw <= 0 || fromId === toId) return false
        let ok = false
        set((state) => {
          const from = state.savingsAccounts.find((a) => a.id === fromId)
          const to = state.savingsAccounts.find((a) => a.id === toId)
          if (!from || !to) return state
          if (from.currentBalance + balanceEpsilon(from.currency) < raw) return state // insufficient
          // Convert into the destination's unit; fails closed when there is no path or gold is unpriced.
          const toAmt =
            to.currency === from.currency
              ? raw
              : tryConvertWithGold(raw, from.currency, to.currency, state.exchangeRates, state.settings.baseCurrency, goldQuoteOf(state))
          if (toAmt === null || toAmt <= 0) return state
          const gid = generateId()
          const day = date ?? localTodayISO()
          const occurredAt = occurredNow(day, at)
          // Both legs are non-cash-flow: money moved between pockets, so neither net worth
          // nor left-to-spend changes.
          const outTx: SavingsTransaction = {
            id: generateId(), accountId: fromId, type: 'withdrawal', amount: raw,
            currency: from.currency, date: day, occurredAt, notes, source: 'transfer',
            transferGroupId: gid, isCashFlow: false,
          }
          const inTx: SavingsTransaction = {
            id: generateId(), accountId: toId, type: 'deposit', amount: toAmt,
            currency: to.currency, date: day, occurredAt, notes, source: 'transfer',
            transferGroupId: gid, isCashFlow: false,
          }
          const nextState: FinanceStore = {
            ...state,
            savingsTransactions: [...state.savingsTransactions, outTx, inTx],
            savingsAccounts: state.savingsAccounts.map((a) =>
              a.id === fromId
                ? { ...a, currentBalance: settleBalance(Math.max(0, a.currentBalance - raw)) }
                : a.id === toId
                  ? { ...a, currentBalance: settleBalance(a.currentBalance + toAmt) }
                  : a
            ),
          }
          ok = true
          return { ...nextState, goals: reconcileGoalsForState(nextState) }
        })
        return ok
      },

      setAsideInPart: (partId, amount, opts) => {
        let ok = false
        set((state) => {
          const part = state.savingsAccounts.find((a) => a.id === partId)
          if (!part) return state
          const source = opts?.source ?? 'set_aside'
          const home = pocketHome(part, state.paymentMethods)
          // In an account: capped at what it has free. Outside (gold, other assets): only an `opening` entry (§4.9).
          if (home.kind === 'reserved') {
            if (depositRefusal(ledgerOf(state), part, { amount, paymentMethodId: home.accountId })) return state
          } else if (source !== 'opening' || part.heldInPaymentMethodId) return state
          const next = withLabel(state, partId, source, amount, opts)
          if (!next) return state
          ok = true
          return next
        })
        return ok
      },

      releasePart: (partId, amount, opts) => {
        let ok = false
        set((state) => {
          const part = state.savingsAccounts.find((a) => a.id === partId)
          // Release is for money set aside in an account; an outside holding is withdrawn (§0 "Withdraw").
          if (!part?.heldInPaymentMethodId) return state
          const next = withLabel(state, partId, 'release', amount, opts)
          if (!next) return state
          ok = true
          return next
        })
        return ok
      },

      markSpent: (partId, amount, opts) => {
        let ok = false
        set((state) => {
          const part = state.savingsAccounts.find((a) => a.id === partId)
          if (!part?.heldInPaymentMethodId) return state
          const next = withLabel(state, partId, 'spent', amount, opts)
          if (!next) return state
          ok = true
          return next
        })
        return ok
      },

      movePart: (partId, toAccountId, amount, opts) => {
        let ok = false
        let remap: { from: string; to: string } | null = null
        set((state) => {
          const p = state.savingsAccounts.find((a) => a.id === partId)
          const b = state.paymentMethods.find((m) => m.id === toAccountId)
          if (!p || !b || !canHoldParts(b) || p.heldInPaymentMethodId === b.id) return state
          const bCur = b.currency as Currency
          const amt = p.goalId || p.isMonthlySavings ? Math.max(0, Number(amount) || 0) : p.currentBalance
          const amtB = opts?.amountInB ?? (p.currency === bCur ? amt : tryConvertWithGold(amt, p.currency, bCur, state.exchangeRates, state.settings.baseCurrency, goldQuoteOf(state)))
          if (amtB === null || !(amtB > 0)) return state
          const rounded = Math.round(amtB * 100) / 100
          if (rounded > availableIn(b.id, ledgerOf(state)) + balanceEpsilon(bCur)) return state
          const date = opts?.date ?? localTodayISO()
          const at = { date, occurredAt: occurredNow(date, opts?.occurredAt), createdAt: new Date().toISOString(), pairId: generateId() }
          if (p.goalId || p.isMonthlySavings) {
            const moved = moveAmount(state.savingsAccounts, p, { id: b.id, currency: bCur }, amt, rounded, state.profile.id, { ...at, outKey: opts?.key ?? generateId(), inKey: generateId() })
            if (!moved) return state
            const [outRow, inRow] = moved.rows
            const parts = moved.newPart ? [...state.savingsAccounts, moved.newPart] : state.savingsAccounts
            const nextState: FinanceStore = {
              ...state,
              savingsTransactions: [...state.savingsTransactions, outRow, inRow],
              savingsAccounts: parts.map((a) =>
                a.id === outRow.accountId ? { ...a, currentBalance: settleBalance(Math.max(0, a.currentBalance - outRow.amount)) }
                  : a.id === inRow.accountId ? { ...a, currentBalance: settleBalance(a.currentBalance + inRow.amount) } : a),
              // Goal readers use the linked array until P5: a new part joins it.
              goals: moved.newPart && p.goalId
                ? state.goals.map((g) => (g.id === p.goalId && !g.linkedSavingsAccountIds.includes(moved.newPart!.id) ? { ...g, linkedSavingsAccountIds: [...g.linkedSavingsAccountIds, moved.newPart!.id] } : g))
                : state.goals,
            }
            ok = true
            return { savingsTransactions: nextState.savingsTransactions, savingsAccounts: nextState.savingsAccounts, goals: reconcileGoalsForState(nextState) }
          }
          const moved = movePocket(p, { id: b.id, currency: bCur }, rounded, { ...at, newId: generateId(), inKey: opts?.key ?? generateId() })
          if (!moved) return state
          const withNew: FinanceStore = {
            ...state,
            savingsAccounts: [...state.savingsAccounts, moved.newPocket],
            savingsTransactions: [...state.savingsTransactions, moved.row],
          }
          const removed = withoutPocket(withNew, p.id)
          ok = true
          remap = { from: p.id, to: moved.newPocket.id }
          // Every goal that listed the old row lists the new one in its place (not just dropped).
          const relinked = state.goals.map((g) => (g.linkedSavingsAccountIds.includes(p.id)
            ? { ...g, linkedSavingsAccountIds: g.linkedSavingsAccountIds.map((x) => (x === p.id ? moved.newPocket.id : x)) }
            : g))
          return {
            ...removed,
            goals: reconcileGoalsForState({ ...withNew, ...removed, goals: relinked } as FinanceStore),
            ...(state.profile.defaultCarryPocketId === p.id ? { profile: { ...state.profile, defaultCarryPocketId: moved.newPocket.id } } : {}),
          }
        })
        // The split names pockets by id: the moved pocket's share follows it to its new row.
        if (remap) { const { from, to } = remap; void import('@/lib/monthEnd/remapSplit').then((m) => m.remapSplitAfterMove(from, to)) }
        return ok
      },

      withdrawFromSavings: (accountId, amount, currency, notes, purpose = 'income', opts) => {
        const raw = Math.max(0, Number(amount) || 0)
        if (raw <= 0) return false
        let ok = false
        set((state) => {
          const acc = state.savingsAccounts.find((a) => a.id === accountId)
          if (!acc) return state
          // Withdraw is for outside holdings (§0). "Back to income" from a part held in an account, kept in that account,
          // is a Release: a label, not income. Spend, debt and transfer still move real money out of the holder.
          const heldHome = pocketHome(acc, state.paymentMethods)
          if (purpose === 'income' && heldHome.kind === 'reserved' && (opts?.toAccountId === null || opts?.toAccountId === heldHome.accountId)) {
            const inPart = currency === acc.currency ? raw : tryConvertWithGold(raw, currency, acc.currency, state.exchangeRates, state.settings.baseCurrency, goldQuoteOf(state))
            const next = inPart === null ? null : withLabel(state, accountId, 'release', inPart, { key: opts?.txId, notes, date: opts?.date, occurredAt: opts?.occurredAt })
            if (!next) return state
            ok = true
            return next
          }
          const cIn =
            currency === acc.currency ? acc.currency : clampFiatToAllowed(state.settings, currency)
          const amt =
            cIn === acc.currency
              ? raw
              : tryConvertWithGold(raw, cIn, acc.currency, state.exchangeRates, state.settings.baseCurrency, goldQuoteOf(state))
          if (amt === null || amt <= 0 || acc.currentBalance + balanceEpsilon(acc.currency) < amt) return state
          const nowIso = new Date().toISOString()
          const day = opts?.date ?? localTodayISO()
          const occurredAt = occurredNow(day, opts?.occurredAt)
          const tx: SavingsTransaction = {
            id: opts?.txId ?? generateId(),
            accountId,
            type: 'withdrawal',
            amount: amt,
            currency: acc.currency,
            date: day,
            occurredAt,
            notes,
          }
          // Only 'income' returns the money to this month's spendable income. A transfer,
          // debt payment or spend must NOT create an income event — that would inflate the
          // income KPI and (for a transfer) loop the money back into savings. F4.
          const isInvestment = acc.category === 'investment'
          // Income events are money: a gold withdrawal is booked at today's gram price in base, never as grams.
          const eventCurrency = acc.currency === 'XAU' ? state.settings.baseCurrency : acc.currency
          const eventAmt =
            purpose === 'income'
              ? tryConvertWithGold(amt, acc.currency, eventCurrency, state.exchangeRates, state.settings.baseCurrency, goldQuoteOf(state))
              : null
          if (purpose === 'income' && (eventAmt === null || eventAmt <= 0)) return state
          // The account leg lives on the income event only (money currency), never also on the tx: one side, no double credit.
          const legId = purpose === 'income' ? resolveAccountLeg(state.paymentMethods, acc, opts?.toAccountId, eventCurrency) : undefined
          const incomeEvent: IncomeEvent | null =
            purpose === 'income' && eventAmt !== null
              ? {
                  id: incomeEventIdForTx(tx.id),
                  name: isInvestment ? `Return from ${acc.name}` : `Withdrawal from ${acc.name}`,
                  amount: eventAmt,
                  currency: eventCurrency,
                  sourceType: isInvestment ? 'investment' : 'savings',
                  // Local, to match the paired ledger row's `date` — the same movement must
                  // not straddle two calendar days in the Cairo-before-dawn window.
                  receivedDate: day,
                  status: 'confirmed',
                  linkedSavingsAccountId: accountId,
                  occurredAt,
                  ...(legId ? { paymentMethodId: legId } : {}),
                  notes: notes?.trim() || undefined,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                }
              : null
          const nextState: FinanceStore = {
            ...state,
            savingsTransactions: [...state.savingsTransactions, tx],
            savingsAccounts: state.savingsAccounts.map((a) =>
              a.id === accountId ? { ...a, currentBalance: settleBalance(Math.max(0, a.currentBalance - amt)) } : a
            ),
            incomeEvents: incomeEvent ? [...state.incomeEvents, incomeEvent] : state.incomeEvents,
            settings: incomeEvent
              ? { ...state.settings, noIncomeDeclared: false }
              : state.settings,
          }
          ok = true
          return {
            ...nextState,
            goals: reconcileGoalsForState(nextState),
          }
        })
        return ok
      },

      deleteSavingsTransaction: (id) => {
        let result: DeleteSavingsTxResult = { ok: false, reason: 'not_found' }
        set((state) => {
          const tx = state.savingsTransactions.find((t) => t.id === id)
          if (!tx) return state
          // A transfer is two legs, a move label two halves (pairId): remove both and reverse each.
          const ids = tx.transferGroupId
            ? state.savingsTransactions.filter((t) => t.transferGroupId === tx.transferGroupId).map((t) => t.id)
            : tx.pairId
              ? state.savingsTransactions.filter((t) => t.pairId === tx.pairId).map((t) => t.id)
              : [id]
          const removed = state.savingsTransactions.filter((t) => ids.includes(t.id))
          const balanceDelta: Record<string, number> = {}
          for (const r of removed) {
            // Reverse: undo a deposit by subtracting, undo a withdrawal by adding back.
            balanceDelta[r.accountId] = (balanceDelta[r.accountId] ?? 0) + (r.type === 'deposit' ? -r.amount : r.amount)
          }
          // Never clamp: a delete that would drive a pocket negative is refused so ledger and balance stay equal.
          for (const a of state.savingsAccounts) {
            const next = a.currentBalance + (balanceDelta[a.id] ?? 0)
            if (balanceDelta[a.id] != null && next < -balanceEpsilon(a.currency)) {
              result = { ok: false, reason: 'would_go_negative', accountId: a.id, shortBy: -next }
              return state
            }
          }
          const pairedEventIds = new Set(removed.filter((r) => r.type === 'withdrawal').map((r) => incomeEventIdForTx(r.id)))
          const nextState: FinanceStore = {
            ...state,
            savingsTransactions: state.savingsTransactions.filter((t) => !ids.includes(t.id)),
            savingsAccounts: state.savingsAccounts.map((a) =>
              balanceDelta[a.id] != null ? { ...a, currentBalance: settleBalance(a.currentBalance + balanceDelta[a.id]) } : a
            ),
            incomeEvents: state.incomeEvents.filter((e) => !pairedEventIds.has(e.id)),
          }
          result = { ok: true }
          return { ...nextState, goals: reconcileGoalsForState(nextState) }
        })
        return result
      },

      correctSavingsBalance: (accountId, newBalance, notes) => {
        const nb = Math.max(0, Number(newBalance) || 0)
        let ok = false
        set((state) => {
          const acc = state.savingsAccounts.find((a) => a.id === accountId)
          if (!acc || correctionRefusal(ledgerOf(state), acc, nb)) return state
          ok = true
          const diff = nb - acc.currentBalance
          if (Math.abs(diff) < balanceEpsilon(acc.currency)) return state
          const type: SavingsTransaction['type'] = diff > 0 ? 'deposit' : 'withdrawal'
          const tx: SavingsTransaction = {
            id: generateId(),
            accountId,
            type,
            amount: Math.abs(diff),
            currency: acc.currency,
            date: localTodayISO(),
            occurredAt: new Date().toISOString(),
            notes: notes?.trim() || 'Manual balance correction',
            // A revaluation (e.g. investment gains), not cash — netting it out of
            // monthlyFlow would cancel the gain. `type` still carries the direction.
            isCashFlow: false,
          }
          const nextState: FinanceStore = {
            ...state,
            savingsTransactions: [...state.savingsTransactions, tx],
            savingsAccounts: state.savingsAccounts.map((a) =>
              a.id === accountId ? { ...a, currentBalance: nb } : a
            ),
          }
          return {
            ...nextState,
            goals: reconcileGoalsForState(nextState),
          }
        })
        return ok
      },

      updateSettings: (updates) =>
        set((state) => ({
          settings: { ...state.settings, ...updates },
        })),

      updateProfile: (updates) =>
        set((state) => ({
          profile: { ...state.profile, ...updates },
        })),

      updateRates: (rates) =>
        set((state) => {
          const live = withoutGoldRates(rates)
          const at = new Date().toISOString()
          return { exchangeRates: { ...state.exchangeRates, ...live }, lastRatesFetch: at, rateFetchedAt: stampRateKeys(state.rateFetchedAt ?? {}, live, at) }
        }),

      updateGoldPrice: (price) =>
        set({
          goldPricePerGram: price,
          lastGoldFetch: new Date().toISOString(),
          goldPriceAvailable: true,
          goldPriceStale: false,
        }),

      // Providers failed: keep the last good price and mark it stale so the UI can
      // warn "prices may be delayed". Only report hard-unavailable when we never
      // had a real price (still the default, no successful fetch yet).
      setGoldUnavailable: () =>
        set((state) =>
          state.lastGoldFetch
            ? { goldPriceStale: true }
            : { goldPriceAvailable: false, goldPriceStale: false }
        ),

      importData: async (jsonString) => {
        let parsed: unknown
        try {
          parsed = JSON.parse(jsonString)
        } catch {
          throw new Error(
            'Invalid file: could not parse JSON. Make sure you exported a buddget backup (.json).'
          )
        }

        const { importDataSchema } = await import('./financeImportSchema')
        const result = importDataSchema.safeParse(parsed)
        if (!result.success) {
          const issues = result.error.issues
            .slice(0, 3)
            .map((i) => `${i.path.join('.')}: ${i.message}`)
            .join('; ')
          throw new Error(
            issues
              ? `Import failed — invalid data: ${issues}`
              : 'Import failed — data format does not match buddget export.'
          )
        }

        // Imports may carry legacy `${ts}_${rand}` ids from pre-v17 backups
        // or the legacy `user_finance` JSONB blob. Rewrite them to UUIDs so
        // every subsequent flush lands in the normalized tables.
        const data = migrateIdsToUuid(
          result.data as unknown as Record<string, unknown>,
        ) as unknown as typeof result.data
        const holdings = data.savingsHoldings ?? []
        let savingsAccounts: SavingsAccount[] = normalizeSavingsAccountsList(
          (data.savingsAccounts ?? []) as unknown[]
        )
        let savingsTransactions: SavingsTransaction[] = (data.savingsTransactions ?? []) as SavingsTransaction[]
        let savingsHoldingsOut = holdings
        if (savingsAccounts.length === 0 && holdings.length > 0) {
          const migrated = migrateSavingsHoldingsToLedger(holdings, generateId)
          savingsAccounts = migrated.accounts
          savingsTransactions = migrated.transactions
          savingsHoldingsOut = []
        }
        set((state) => {
          const merged: FinanceStore = {
            ...state,
            ...data,
            budgetPlans: data.budgetPlans ?? state.budgetPlans,
            budgetPlanActivations: data.budgetPlanActivations ?? state.budgetPlanActivations,
            buddgyMemories: data.buddgyMemories ?? state.buddgyMemories,
            receipts: (data.receipts as unknown as FinanceStore['receipts'] | undefined) ?? state.receipts,
            investmentHoldings: (data.investmentHoldings as unknown as FinanceStore['investmentHoldings'] | undefined) ?? state.investmentHoldings,
            accountAdjustments: data.accountAdjustments ?? state.accountAdjustments,
            activeBudgetPlanId:
              data.activeBudgetPlanId !== undefined ? data.activeBudgetPlanId : state.activeBudgetPlanId,
            financialGoalsNotes:
              data.financialGoalsNotes !== undefined ? data.financialGoalsNotes : state.financialGoalsNotes,
            savingsHoldings: data.savingsHoldings !== undefined ? savingsHoldingsOut : state.savingsHoldings,
            savingsAccounts,
            savingsTransactions,
            recurringSavingsDeposits: data.recurringSavingsDeposits ?? state.recurringSavingsDeposits,
            settings: data.settings
              ? { ...state.settings, ...data.settings, weekStartDay: data.settings.weekStartDay ?? state.settings.weekStartDay }
              : state.settings,
            // A goal achieved here stays achieved (I-12), whatever the file says.
            goals: data.goals ? withAchievedKept(data.goals.map(withGoalDefaults), state.goals) : state.goals,
            subscriptions: data.subscriptions ?? state.subscriptions,
          }
          return {
            ...merged,
            goals: reconcileGoalsForState(merged),
          }
        })
      },

      exportData: () => {
        const state = get()
        const data = {
          profile: state.profile,
          settings: state.settings,
          incomeSources: state.incomeSources,
          incomeEvents: state.incomeEvents,
          expenses: state.expenses,
          receipts: state.receipts,
          investmentHoldings: state.investmentHoldings,
          recurringExpenses: state.recurringExpenses,
          subscriptions: state.subscriptions,
          budgetCategories: state.budgetCategories,
          budgetPlans: state.budgetPlans,
          budgetPlanActivations: state.budgetPlanActivations,
          buddgyMemories: state.buddgyMemories,
          accountAdjustments: state.accountAdjustments,
          activeBudgetPlanId: state.activeBudgetPlanId,
          financialGoalsNotes: state.financialGoalsNotes,
          savingsHoldings: state.savingsHoldings,
          savingsAccounts: state.savingsAccounts,
          savingsTransactions: state.savingsTransactions,
          recurringSavingsDeposits: state.recurringSavingsDeposits,
          paymentMethods: state.paymentMethods,
          debts: state.debts,
          debtPayments: state.debtPayments,
          recurringDebtPayments: state.recurringDebtPayments,
          goals: state.goals,
        }
        return JSON.stringify(data, null, 2)
      },

      resetAllData: () =>
        set({
          profile: createFreshDefaultProfile(),
          settings: { ...DEFAULT_SETTINGS },
          incomeSources: DEFAULT_INCOME,
          incomeEvents: [],
          expenses: [],
          receipts: [],
          recurringExpenses: [],
          budgetCategories: DEFAULT_BUDGET,
          budgetPlans: [],
          budgetPlanActivations: [],
          buddgyMemories: [],
          accountAdjustments: [],
          plannerAnswers: [],
          activeBudgetPlanId: null,
          financialGoalsNotes: '',
          savingsHoldings: [],
          investmentHoldings: [],
          savingsAccounts: [],
          savingsTransactions: [],
          recurringSavingsDeposits: [],
          paymentMethods: DEFAULT_PAYMENT_METHODS,
          debts: DEFAULT_DEBTS,
          debtPayments: [],
          recurringDebtPayments: [],
          goals: [],
          subscriptions: [],
          exchangeRates: { ...DEFAULT_MARKET_RATES },
          goldPricePerGram: DEFAULT_GOLD_PRICE_PER_GRAM,
          lastGoldFetch: null,
          goldPriceAvailable: false,
          goldPriceStale: false,
          lastRatesFetch: null,
          rateFetchedAt: {},
          dataReady: false,
        }),

      /** Alias for `resetAllData` (logout / wipe client state). */
      reset: () => get().resetAllData(),
    }),
    {
      name: 'buddget-storage',
      version: PERSIST_VERSION,
      migrate: (persistedState, fromVersion) => {
        if (fromVersion >= PERSIST_VERSION) return persistedState as never
        const base =
          persistedState && typeof persistedState === 'object'
            ? (persistedState as Record<string, unknown>)
            : {}
        if (fromVersion < 23) resendCashDebtPayments(base, new Date().toISOString())
        // v22: cached rates may carry per-troy-ounce XAU keys; gold grams are priced from the gram price only.
        if (fromVersion < 22 && base.exchangeRates && typeof base.exchangeRates === 'object') {
          base.exchangeRates = withoutGoldRates(base.exchangeRates as Record<string, number>)
        }
        // v20-21: goals gain funding_mode / share_pct / frequency / plan_start.
        if (fromVersion < 21 && Array.isArray(base.goals)) {
          base.goals = (base.goals as Goal[]).map(withGoalDefaults)
        }
        // v19: payment method types moved to the 8-value model. Remap the legacy
        // enum strings on cached rows so they resolve to valid new types.
        if (fromVersion < 19 && Array.isArray(base.paymentMethods)) {
          base.paymentMethods = (base.paymentMethods as Record<string, unknown>[]).map((m) => ({
            ...m,
            type: normalizePaymentMethodType(m.type as string),
          }))
        }
        // v18: the onboarding gate is metadata-only (onboarding_version dropped)
        // and currency is settings-only (profile.baseCurrency removed). Strip both
        // dead keys from the persisted profile so they can't linger or mislead.
        if (fromVersion < 18 && base.profile && typeof base.profile === 'object') {
          const prof = base.profile as Record<string, unknown>
          delete prof.onboardingVersion
          delete prof.baseCurrency
        }
        // v17: all client-side row ids must be valid UUIDs so Supabase's
        // uuid-typed PK columns accept them on sync. Runs first so the rest
        // of the migration chain already sees UUID ids.
        const uuidFixed =
          fromVersion < 17 ? migrateIdsToUuid(base) : base
        let p: Record<string, unknown> =
          fromVersion < 12 && Array.isArray(uuidFixed.incomeSources)
            ? {
                ...uuidFixed,
                incomeSources: (uuidFixed.incomeSources as Record<string, unknown>[]).map((s) => ({
                  ...s,
                  sourceType: (s.sourceType as IncomeSourceType | undefined) ?? 'other',
                })),
              }
            : uuidFixed
        if (fromVersion < 13 && Array.isArray(p.debts)) {
          p = {
            ...p,
            debts: (p.debts as Record<string, unknown>[]).map((d) => ({
              ...d,
              receivedVia:
                (d.receivedVia as DebtReceivedVia | undefined) ??
                ((d.isGold as boolean | undefined) ? 'gold' : 'cash'),
            })),
          }
        }
        if (fromVersion < 14) {
          p = {
            ...p,
            goals: Array.isArray(p.goals) ? (p.goals as Goal[]) : [],
          }
        }
        if (fromVersion < 15) {
          p = {
            ...p,
            subscriptions: Array.isArray((p as Record<string, unknown>).subscriptions)
              ? ((p as { subscriptions: Subscription[] }).subscriptions)
              : [],
          }
        }
        if (fromVersion >= 6) {
          const prevSettings = (p.settings as Record<string, unknown> | undefined) || {}
          const holdings = (Array.isArray(p.savingsHoldings) ? p.savingsHoldings : []) as SavingsHolding[]
          let savingsAccounts = (p.savingsAccounts as SavingsAccount[] | undefined) ?? []
          let savingsTransactions = (p.savingsTransactions as SavingsTransaction[] | undefined) ?? []
          let savingsHoldingsOut = holdings
          if (fromVersion < 8 && savingsAccounts.length === 0 && holdings.length > 0) {
            const gen = (): string =>
              `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
            const migrated = migrateSavingsHoldingsToLedger(holdings, gen)
            savingsAccounts = migrated.accounts
            savingsTransactions = migrated.transactions
            savingsHoldingsOut = []
          }
          if (fromVersion < 10) {
            savingsAccounts = normalizeSavingsAccountsList(savingsAccounts as unknown[])
          }
          return {
            ...p,
            lastGoldFetch: p.lastGoldFetch ?? null,
            goldPriceAvailable: typeof p.goldPriceAvailable === 'boolean' ? p.goldPriceAvailable : true,
            budgetPlans: Array.isArray(p.budgetPlans) ? p.budgetPlans : [],
            budgetPlanActivations: Array.isArray(p.budgetPlanActivations) ? p.budgetPlanActivations : [],
            buddgyMemories: Array.isArray(p.buddgyMemories) ? p.buddgyMemories : [],
            accountAdjustments: Array.isArray(p.accountAdjustments) ? p.accountAdjustments : [],
            activeBudgetPlanId:
              typeof p.activeBudgetPlanId === 'string' || p.activeBudgetPlanId === null
                ? p.activeBudgetPlanId
                : null,
            recurringDebtPayments: Array.isArray(p.recurringDebtPayments)
              ? p.recurringDebtPayments
              : [],
            recurringSavingsDeposits: Array.isArray(p.recurringSavingsDeposits)
              ? (p.recurringSavingsDeposits as RecurringSavingsDeposit[])
              : [],
            savingsHoldings: savingsHoldingsOut,
            savingsAccounts,
            savingsTransactions,
            settings: {
              ...DEFAULT_SETTINGS,
              ...prevSettings,
              noIncomeDeclared: Boolean(prevSettings.noIncomeDeclared),
              showAllCurrenciesInForms: migrateShowAllCurrenciesInForms(prevSettings),
            },
          } as never
        }
        if (fromVersion >= 5) {
          const prevSettings = (p.settings as Record<string, unknown> | undefined) || {}
          const savingsAccounts =
            fromVersion < 10
              ? normalizeSavingsAccountsList(
                  Array.isArray(p.savingsAccounts) ? (p.savingsAccounts as unknown[]) : []
                )
              : ((p.savingsAccounts as SavingsAccount[]) ?? [])
          return {
            ...p,
            budgetPlans: Array.isArray(p.budgetPlans) ? p.budgetPlans : [],
            budgetPlanActivations: Array.isArray(p.budgetPlanActivations) ? p.budgetPlanActivations : [],
            buddgyMemories: Array.isArray(p.buddgyMemories) ? p.buddgyMemories : [],
            accountAdjustments: Array.isArray(p.accountAdjustments) ? p.accountAdjustments : [],
            activeBudgetPlanId:
              typeof p.activeBudgetPlanId === 'string' || p.activeBudgetPlanId === null
                ? p.activeBudgetPlanId
                : null,
            recurringDebtPayments: Array.isArray(p.recurringDebtPayments)
              ? p.recurringDebtPayments
              : [],
            recurringSavingsDeposits: [],
            savingsAccounts,
            settings: {
              ...DEFAULT_SETTINGS,
              ...prevSettings,
              noIncomeDeclared: Boolean(prevSettings.noIncomeDeclared),
              showAllCurrenciesInForms: migrateShowAllCurrenciesInForms(prevSettings),
            },
          } as never
        }
        if (fromVersion >= 3) {
          const prevSettings = (p.settings as Record<string, unknown> | undefined) || {}
          const savingsAccounts =
            fromVersion < 10
              ? normalizeSavingsAccountsList(
                  Array.isArray(p.savingsAccounts) ? (p.savingsAccounts as unknown[]) : []
                )
              : ((p.savingsAccounts as SavingsAccount[]) ?? [])
          return {
            ...p,
            recurringDebtPayments: Array.isArray(p.recurringDebtPayments)
              ? p.recurringDebtPayments
              : [],
            recurringSavingsDeposits: [],
            savingsAccounts,
            settings: {
              ...DEFAULT_SETTINGS,
              ...prevSettings,
              noIncomeDeclared: Boolean(prevSettings.noIncomeDeclared),
              showAllCurrenciesInForms: migrateShowAllCurrenciesInForms(prevSettings),
            },
          } as never
        }
        if (fromVersion >= 2) {
          const prevSettings = (p.settings as Record<string, unknown> | undefined) || {}
          const savingsAccounts =
            fromVersion < 10
              ? normalizeSavingsAccountsList(
                  Array.isArray(p.savingsAccounts) ? (p.savingsAccounts as unknown[]) : []
                )
              : ((p.savingsAccounts as SavingsAccount[]) ?? [])
          return {
            ...p,
            recurringDebtPayments: [],
            recurringSavingsDeposits: [],
            savingsAccounts,
            settings: {
              ...DEFAULT_SETTINGS,
              ...prevSettings,
              noIncomeDeclared: Boolean(prevSettings.noIncomeDeclared),
              showAllCurrenciesInForms: migrateShowAllCurrenciesInForms(prevSettings),
            },
          } as never
        }
        return {
          ...p,
          profile: DEFAULT_PROFILE,
          settings: { ...DEFAULT_SETTINGS, noIncomeDeclared: false },
          incomeSources: [],
          incomeEvents: [],
          expenses: [],
          recurringExpenses: [],
          budgetCategories: DEFAULT_BUDGET,
          savingsHoldings: [],
          investmentHoldings: [],
          savingsAccounts: [],
          savingsTransactions: [],
          recurringSavingsDeposits: [],
          paymentMethods: DEFAULT_PAYMENT_METHODS,
          debts: [],
          debtPayments: [],
          recurringDebtPayments: [],
          goals: [],
          subscriptions: [],
          exchangeRates: { ...DEFAULT_MARKET_RATES },
          goldPricePerGram: DEFAULT_GOLD_PRICE_PER_GRAM,
          lastGoldFetch: null,
          goldPriceAvailable: false,
          goldPriceStale: false,
          lastRatesFetch: null,
          rateFetchedAt: {},
        } as never
      },
      storage: persistStorage,
      // dataReady is recomputed by `merge` on every boot and goldPriceStale is always reset there.
      partialize: (state) => {
        const rest: Partial<FinanceStore> = { ...state }
        delete rest.dataReady
        delete rest.goldPriceStale
        return rest as FinanceStore
      },
      merge: (persisted, current) => {
        const p = dropMistypedFields(persisted as Partial<typeof current>, current)
        return {
          ...current,
          ...p,
          // Cache-first boot: a returning user's persisted store IS renderable
          // data — don't blank it and force a network wait. Guests / fresh
          // installs (no real profile) still start false and gate on the pull.
          dataReady: !!(p.profile?.id && p.profile.id !== 'local'),
          goals: p.goals ?? current.goals,
          subscriptions: p.subscriptions ?? current.subscriptions,
          lastGoldFetch: p.lastGoldFetch ?? current.lastGoldFetch,
          goldPriceAvailable: p.goldPriceAvailable ?? current.goldPriceAvailable,
          goldPriceStale: false,
          financialGoalsNotes: p.financialGoalsNotes ?? current.financialGoalsNotes,
          budgetPlans: p.budgetPlans ?? current.budgetPlans,
          activeBudgetPlanId:
            p.activeBudgetPlanId !== undefined ? p.activeBudgetPlanId : current.activeBudgetPlanId,
          savingsHoldings: p.savingsHoldings ?? current.savingsHoldings,
          savingsAccounts: p.savingsAccounts ?? current.savingsAccounts,
          savingsTransactions: p.savingsTransactions ?? current.savingsTransactions,
          recurringSavingsDeposits: p.recurringSavingsDeposits ?? current.recurringSavingsDeposits,
          recurringDebtPayments: p.recurringDebtPayments ?? current.recurringDebtPayments,
          settings: {
            ...current.settings,
            ...p.settings,
            budgetEntryMode: p.settings?.budgetEntryMode ?? current.settings.budgetEntryMode,
            enableAI: p.settings?.enableAI ?? current.settings.enableAI,
            aiProvider: p.settings?.aiProvider ?? current.settings.aiProvider,
            // A saved 'system' (the removed third option) falls back to the product default.
            theme: p.settings?.theme === 'dark' || p.settings?.theme === 'light' ? p.settings.theme : current.settings.theme,
            noIncomeDeclared: p.settings?.noIncomeDeclared ?? current.settings.noIncomeDeclared,
            showAllCurrenciesInForms: (() => {
              const ps = p.settings as
                | (typeof p.settings & {
                    currencyDropdownScope?: 'all' | 'primary_only' | 'primary_and_secondary'
                  })
                | undefined
              if (typeof ps?.showAllCurrenciesInForms === 'boolean') return ps.showAllCurrenciesInForms
              if (ps?.currencyDropdownScope === 'all') return true
              if (
                ps?.currencyDropdownScope === 'primary_only' ||
                ps?.currencyDropdownScope === 'primary_and_secondary'
              )
                return false
              return current.settings.showAllCurrenciesInForms
            })(),
          },
        }
      },
    }
  )
)

// Another tab saved: take its copy instead of writing a stale whole-blob over it on our next change. Our own queued
// write (at most one debounce window old) is dropped in favour of it, but the rows it held are folded back in: the
// sync flush reads the live store, so an edit dropped here would never be sent.
watchForeignWrites('buddget-storage', () => {
  const unsaved = persistStorage.hasPending() ? useFinanceStore.getState() : null
  persistStorage.cancelPending()
  void Promise.resolve(useFinanceStore.persist.rehydrate()).then(() => {
    if (unsaved) useFinanceStore.setState((stored) => foldUnsavedRows(unsaved, stored))
  })
})

type StampedRow = { id: string; updatedAt?: string }

/**
 * The list rows of `mine` (this tab, before the rehydrate) that the other tab's copy lacks, or holds an older edit of.
 * Union by id; a tie or a row with no stamp goes to the stored copy. A delete made in this tab inside the same window
 * is undone by the union (before this, the whole edit was lost).
 */
function foldUnsavedRows(mine: FinanceStore, stored: FinanceStore): Partial<FinanceStore> {
  const patch: Record<string, StampedRow[]> = {}
  for (const key of Object.keys(stored) as (keyof FinanceStore)[]) {
    const theirs = stored[key]
    const ours = mine[key]
    if (!Array.isArray(theirs) || !Array.isArray(ours) || theirs === ours) continue
    if (!(ours as unknown[]).every((r) => r && typeof r === 'object' && typeof (r as StampedRow).id === 'string')) continue
    const byId = new Map((theirs as StampedRow[]).map((r) => [r.id, r]))
    let changed = false
    for (const row of ours as StampedRow[]) {
      const other = byId.get(row.id)
      if (other && !(row.updatedAt && Date.parse(row.updatedAt) > Date.parse(other.updatedAt ?? ''))) continue
      byId.set(row.id, row)
      changed = true
    }
    if (changed) patch[key as string] = [...byId.values()]
  }
  return patch as Partial<FinanceStore>
}
