import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'
import type { AppSettings, BudgetPlan, BudgetPlanActivation } from '@/lib/store/types'
import { DEFAULT_SETTINGS } from '@/lib/store/defaultFinanceData'
import { DEFAULT_CASH_ID } from '@/lib/store/migrations/v17_uuid_remap'
import { deepEqual, diffLists } from './diff'
import { mergeList } from './merge'
import { noteServerTime, serverInstant } from './serverClock'
import type { Snapshot } from './snapshot'
import { holdUnsentBalances } from './unsentLedger'
import { withoutDeleted } from './pendingDeletes'
import { memoryFromRow } from './mappers/buddgyMemoryMapper'
import { accountAdjustmentFromRow } from './mappers/accountAdjustmentMapper'
import { plannerAnswerFromRow } from './mappers/plannerAnswerMapper'
import { activationFromRow } from './mappers/budgetActivationMapper'
import { assembleBudgetPlan } from './mappers/budgetPlanMapper'
import { debtFromRow } from './mappers/debtMapper'
import { debtPaymentFromRow } from './mappers/debtPaymentMapper'
import { expenseFromRow } from './mappers/expenseMapper'
import { goalFromRow } from './mappers/goalMapper'
import { incomeEventFromRow } from './mappers/incomeEventMapper'
import { incomeSourceFromRow } from './mappers/incomeSourceMapper'
import { investmentHoldingFromRow } from './mappers/investmentHoldingMapper'
import { paymentMethodFromRow } from './mappers/paymentMethodMapper'
import { profileFromRow } from './mappers/profileMapper'
import { receiptFromRow } from './mappers/receiptMapper'
import { recurringDebtPaymentFromRow } from './mappers/recurringDebtPaymentMapper'
import { recurringExpenseFromRow } from './mappers/recurringExpenseMapper'
import { recurringSavingsDepositFromRow } from './mappers/recurringSavingsDepositMapper'
import { savingsAccountFromRow } from './mappers/savingsAccountMapper'
import { savingsTransactionFromRow } from './mappers/savingsTransactionMapper'
import { settingsFromRow } from './mappers/settingsMapper'
import { subscriptionFromRow } from './mappers/subscriptionMapper'

type Row = Record<string, unknown> & { id?: string; deleted_at?: string | null }
type WithId = { id: string; updatedAt?: string; createdAt?: string }

/** Rows that changed: the live ones to merge in, and the ids that were deleted. */
export interface ListDelta<T> {
  upserts: T[]
  deletedIds: string[]
}

export interface MappedDelta {
  /** Server time of the pull; the next pull asks for what changed after it. */
  cursor: string
  profile: ReturnType<typeof profileFromRow> | null
  settings: AppSettings | null
  paymentMethods: ListDelta<Snapshot['paymentMethods'][number]>
  incomeSources: ListDelta<Snapshot['incomeSources'][number]>
  incomeEvents: ListDelta<Snapshot['incomeEvents'][number]>
  expenses: ListDelta<Snapshot['expenses'][number]>
  receipts: ListDelta<Snapshot['receipts'][number]>
  recurringExpenses: ListDelta<Snapshot['recurringExpenses'][number]>
  subscriptions: ListDelta<Snapshot['subscriptions'][number]>
  debts: ListDelta<Snapshot['debts'][number]>
  debtPayments: ListDelta<Snapshot['debtPayments'][number]>
  recurringDebtPayments: ListDelta<Snapshot['recurringDebtPayments'][number]>
  savingsAccounts: ListDelta<Snapshot['savingsAccounts'][number]>
  investmentHoldings: ListDelta<Snapshot['investmentHoldings'][number]>
  savingsTransactions: ListDelta<Snapshot['savingsTransactions'][number]>
  recurringSavingsDeposits: ListDelta<Snapshot['recurringSavingsDeposits'][number]>
  goals: ListDelta<Snapshot['goals'][number]>
  buddgyMemories: ListDelta<Snapshot['buddgyMemories'][number]>
  accountAdjustments: ListDelta<Snapshot['accountAdjustments'][number]>
  plannerAnswers: ListDelta<Snapshot['plannerAnswers'][number]>
  budgetPlans: BudgetPlan[]
  deletedBudgetPlanIds: string[]
  budgetPlanActivations: BudgetPlanActivation[]
  deletedBudgetPlanActivationIds: string[]
  /**
   * Set when this was a full pull taken because the device's cursor was too old for tombstones to be kept (the cursor
   * it had). Local rows absent from the server and last touched before it were deleted long ago: drop them instead of
   * pushing them back.
   */
  staleBefore: string | null
}

interface SyncPullPayload {
  cursor: string
  needs_full?: boolean
  has_profile: boolean
  profile: Database['public']['Tables']['profiles']['Row'] | null
  settings: Database['public']['Tables']['user_settings']['Row'] | null
  lists: Record<string, Row[]>
  budget_plans: Database['public']['Tables']['budget_plans']['Row'][]
  budget_plans_deleted: string[]
  budget_categories: Database['public']['Tables']['budget_categories']['Row'][]
  budget_subcategories: Database['public']['Tables']['budget_subcategories']['Row'][]
  budget_plan_activations: Database['public']['Tables']['budget_plan_activations']['Row'][]
  budget_plan_activations_deleted?: string[]
}

function listDelta<T>(rows: Row[] | undefined, fromRow: (row: never) => T): ListDelta<T> {
  const out: ListDelta<T> = { upserts: [], deletedIds: [] }
  for (const r of rows ?? []) {
    if (r.deleted_at) out.deletedIds.push(r.id as string)
    else out.upserts.push(fromRow(r as never))
  }
  return out
}

/** Cheap "anything changed since the last pull?" probe. True on any error or doubt, so the full pull always remains the authority. */
export async function hasChangesSince(client: SupabaseClient<Database>, since: string): Promise<boolean> {
  try {
    const { data, error } = await client.rpc('sync_changed_since', { p_since: since })
    return Boolean(error) || data !== false
  } catch {
    return true
  }
}

/** One request for everything that changed since `since` (null = the live rows, i.e. a full first pull). Null when the account has no profile yet. */
export async function pullDelta(client: SupabaseClient<Database>, since: string | null): Promise<MappedDelta | null> {
  const { data, error } = await client.rpc('sync_pull_v2', since ? { p_since: since } : {})
  if (error) throw new Error(error.message)
  const p = data as unknown as SyncPullPayload | null
  if (p?.cursor) noteServerTime(p.cursor)
  if (p?.needs_full && since) {
    const full = await pullDelta(client, null)
    return full && { ...full, staleBefore: since }
  }
  if (!p?.has_profile) return null

  const l = p.lists
  return {
    cursor: p.cursor,
    profile: p.profile ? profileFromRow(p.profile) : null,
    // settingsFromRow needs the currencies from the profile; they are filled in by applyDelta when only settings changed.
    settings: p.settings ? settingsFromRow(p.settings, { baseCurrency: DEFAULT_SETTINGS.baseCurrency, secondaryCurrency: null }) : null,
    paymentMethods: listDelta(l.payment_methods, paymentMethodFromRow),
    incomeSources: listDelta(l.income_sources, incomeSourceFromRow),
    incomeEvents: listDelta(l.income_events, incomeEventFromRow),
    expenses: listDelta(l.expenses, expenseFromRow),
    receipts: listDelta(l.receipts, receiptFromRow),
    recurringExpenses: listDelta(l.recurring_expenses, recurringExpenseFromRow),
    subscriptions: listDelta(l.subscriptions, subscriptionFromRow),
    debts: listDelta(l.debts, debtFromRow),
    debtPayments: listDelta(l.debt_payments, debtPaymentFromRow),
    recurringDebtPayments: listDelta(l.recurring_debt_payments, recurringDebtPaymentFromRow),
    savingsAccounts: listDelta(l.savings_accounts, savingsAccountFromRow),
    investmentHoldings: listDelta(l.savings_holdings, investmentHoldingFromRow),
    savingsTransactions: listDelta(l.savings_transactions, savingsTransactionFromRow),
    recurringSavingsDeposits: listDelta(l.recurring_savings_deposits, recurringSavingsDepositFromRow),
    goals: listDelta(l.goals, goalFromRow),
    buddgyMemories: listDelta(l.buddgy_memories, memoryFromRow),
    accountAdjustments: listDelta(l.account_adjustments, accountAdjustmentFromRow),
    plannerAnswers: listDelta(l.planner_answers, plannerAnswerFromRow),
    budgetPlans: p.budget_plans.map((plan) => assembleBudgetPlan({ plan, categories: p.budget_categories, subcategories: p.budget_subcategories })),
    deletedBudgetPlanIds: p.budget_plans_deleted,
    budgetPlanActivations: p.budget_plan_activations.map(activationFromRow),
    deletedBudgetPlanActivationIds: p.budget_plan_activations_deleted ?? [],
    staleBefore: null,
  }
}

function applyListWith<T extends WithId>(local: T[], d: ListDelta<T>, staleBefore: string | null, pending?: ReadonlySet<string>, deletedHere?: ReadonlySet<string>): T[] {
  const dead = new Set(d.deletedIds)
  const live = new Set(d.upserts.map((r) => r.id))
  const cutoff = staleBefore === null ? NaN : Date.parse(staleBefore)
  // With a delivered baseline, a row that is not pending reached the server (the flush ran first): absent from a full
  // pull, it was deleted there, whatever its edit time. Without a baseline only the edit time can tell. A row with no
  // edit time is never dropped (the built-in Cash method is never sent, so the server never returns it).
  const gone = (r: T) => !Number.isNaN(cutoff) && !live.has(r.id) && !!r.updatedAt && r.id !== DEFAULT_CASH_ID
    && (pending ? !pending.has(r.id) : (serverInstant(r.updatedAt) ?? Infinity) <= cutoff)
  return withoutDeleted(mergeList(local, d.upserts, pending), local, deletedHere).filter((r) => !dead.has(r.id) && !gone(r))
}

/** Ids of the rows this device holds that the server has not acknowledged: new, or different from the last delivered copy. Undefined when there is no baseline to tell. */
function pendingIds<T extends WithId>(now: readonly T[], delivered: readonly T[] | undefined): ReadonlySet<string> | undefined {
  if (!delivered) return undefined
  const { inserts, updates } = diffLists(now, delivered)
  return new Set([...inserts, ...updates].map((r) => r.id))
}

/** The `user_settings` column defaults, in the shape the mapper returns: what the sign-up trigger leaves when the user has changed nothing. */
const UNTOUCHED_SETTINGS: Partial<AppSettings> = {
  theme: 'light', language: 'en', enableAI: true, aiProvider: 'gemini', monthStartDay: 1, budgetEntryMode: 'amount', showSecondaryCurrency: false,
  showCentsInDashboard: true, showAllCurrenciesInForms: true, noIncomeDeclared: false, dashboardLayout: 'standard', smsTrackingEnabled: false,
  subDueReminders: true, subPriceAlerts: true, goalProgressAlerts: true, goalAlerts: true, tutorialCurrentStep: null,
}

/** True when the server's settings row is still exactly what sign-up created, so nothing on it is a choice the user made. */
function isUntouchedServerSettings(s: AppSettings): boolean {
  return Object.entries(UNTOUCHED_SETTINGS).every(([k, v]) => (s as unknown as Record<string, unknown>)[k] === v)
    && s.tutorialsCompleted.length === 0 && !s.privacy && !s.promptState && (s.wealthGoldStrip ?? 'collapsed') === 'collapsed'
}

/**
 * The language picked on the sign-in screen, before the account's first pull. A brand-new account's server row is the
 * untouched default ('en'), so it must not overwrite the pick; any server row the user has touched, or that holds another
 * language, wins as before. Only a first pull on a store with no account yet qualifies, never a returning device.
 * Returns the language to keep, or null.
 */
export function preAuthLanguageToKeep(local: Snapshot, serverSettings: AppSettings | null, delivered?: Snapshot | null): AppSettings['language'] | null {
  if (delivered || !serverSettings || local.profile.id !== 'local') return null
  if (local.settings.language === serverSettings.language || !isUntouchedServerSettings(serverSettings)) return null
  return local.settings.language
}

/**
 * Folds a pull into the local snapshot. Rows that changed on the server are merged in, rows deleted on the server are
 * removed, and everything else is left alone. Settings and profile are taken from the server only when they changed (the
 * caller has already flushed local edits). `delivered` is the snapshot the server last acknowledged: when given, a
 * local row beats the server copy only if it holds an edit that was not delivered (and then the newer edit time wins);
 * without it the newer edit time decides for every row. `deletedHere` holds the ids the user deleted on this device that
 * the server has not acknowledged: a pull never brings those back (L1-B).
 */
export function applyDelta(local: Snapshot, d: MappedDelta, delivered?: Snapshot | null, deletedHere?: ReadonlySet<string>): Snapshot {
  // An edit made after the flush snapshot (or still in flight) is not on the server yet: the copy that comes down is
  // older, so the local one stays and goes out with the next flush.
  const profilePending = !!delivered && !(
    deepEqual(local.profile, delivered.profile) && local.financialGoalsNotes === delivered.financialGoalsNotes && local.activeBudgetPlanId === delivered.activeBudgetPlanId
    && local.settings.baseCurrency === delivered.settings.baseCurrency && (local.settings.secondaryCurrency ?? null) === (delivered.settings.secondaryCurrency ?? null)
  )
  const settingsPending = !!delivered && !deepEqual(local.settings, delivered.settings)
  const profileResult = profilePending ? null : d.profile
  const baseCurrency = profileResult?.extras.baseCurrency ?? local.settings.baseCurrency
  const secondaryCurrency = profileResult ? (profileResult.extras.secondaryCurrency ?? null) : (local.settings.secondaryCurrency ?? null)
  const settings: AppSettings = settingsPending
    ? local.settings
    : d.settings
    ? { ...d.settings, language: preAuthLanguageToKeep(local, d.settings, delivered) ?? d.settings.language, weekStartDay: d.settings.weekStartDay ?? local.settings.weekStartDay, baseCurrency, secondaryCurrency }
    : profileResult
      ? { ...local.settings, baseCurrency, secondaryCurrency }
      : local.settings

  const deadPlans = new Set(d.deletedBudgetPlanIds)
  const deadActivations = new Set(d.deletedBudgetPlanActivationIds)
  const applyList = <T extends WithId>(rows: T[], delta: ListDelta<T>, base: readonly T[] | undefined): T[] =>
    applyListWith(rows, delta, d.staleBefore, pendingIds(rows, base), deletedHere)
  return {
    profile: profileResult?.profile ?? local.profile,
    settings,
    // A profile only arrives in a delta when it changed on the server and local edits were flushed first, so an empty
    // note or no active plan there is a deliberate clear on another device, not a missing value.
    financialGoalsNotes: profileResult ? profileResult.extras.financialGoalsNotes : local.financialGoalsNotes,
    activeBudgetPlanId: profileResult ? profileResult.extras.activeBudgetPlanId : local.activeBudgetPlanId,
    paymentMethods: applyList(local.paymentMethods as WithId[], d.paymentMethods as ListDelta<WithId>, delivered?.paymentMethods as WithId[] | undefined) as Snapshot['paymentMethods'],
    incomeSources: applyList(local.incomeSources, d.incomeSources, delivered?.incomeSources),
    incomeEvents: applyList(local.incomeEvents, d.incomeEvents, delivered?.incomeEvents),
    expenses: applyList(local.expenses, d.expenses, delivered?.expenses),
    receipts: applyList(local.receipts, d.receipts, delivered?.receipts),
    recurringExpenses: applyList(local.recurringExpenses as WithId[], d.recurringExpenses as ListDelta<WithId>, delivered?.recurringExpenses as WithId[] | undefined) as Snapshot['recurringExpenses'],
    subscriptions: applyList(local.subscriptions as WithId[], d.subscriptions as ListDelta<WithId>, delivered?.subscriptions as WithId[] | undefined) as Snapshot['subscriptions'],
    debts: applyList(local.debts, d.debts, delivered?.debts),
    debtPayments: applyList(local.debtPayments, d.debtPayments, delivered?.debtPayments),
    recurringDebtPayments: applyList(local.recurringDebtPayments, d.recurringDebtPayments, delivered?.recurringDebtPayments),
    savingsAccounts: holdUnsentBalances(applyList(local.savingsAccounts, d.savingsAccounts, delivered?.savingsAccounts), local, delivered?.savingsTransactions),
    investmentHoldings: applyList(local.investmentHoldings, d.investmentHoldings, delivered?.investmentHoldings),
    savingsTransactions: applyList(local.savingsTransactions as WithId[], d.savingsTransactions as ListDelta<WithId>, delivered?.savingsTransactions as WithId[] | undefined) as Snapshot['savingsTransactions'],
    recurringSavingsDeposits: applyList(local.recurringSavingsDeposits, d.recurringSavingsDeposits, delivered?.recurringSavingsDeposits),
    goals: applyList(local.goals, d.goals, delivered?.goals),
    buddgyMemories: applyList(local.buddgyMemories as WithId[], d.buddgyMemories as ListDelta<WithId>, delivered?.buddgyMemories as WithId[] | undefined) as Snapshot['buddgyMemories'],
    accountAdjustments: applyList(local.accountAdjustments as WithId[], d.accountAdjustments as ListDelta<WithId>, delivered?.accountAdjustments as WithId[] | undefined) as Snapshot['accountAdjustments'],
    plannerAnswers: applyList(local.plannerAnswers, d.plannerAnswers, delivered?.plannerAnswers),
    budgetPlans: applyListWith(local.budgetPlans as WithId[], { upserts: d.budgetPlans as WithId[], deletedIds: d.deletedBudgetPlanIds }, null, pendingIds(local.budgetPlans as WithId[], delivered?.budgetPlans as WithId[] | undefined), deletedHere) as Snapshot['budgetPlans'],
    budgetPlanActivations: (withoutDeleted(mergeList(local.budgetPlanActivations as WithId[], d.budgetPlanActivations as WithId[], pendingIds(local.budgetPlanActivations as WithId[], delivered?.budgetPlanActivations as WithId[] | undefined)), local.budgetPlanActivations as WithId[], deletedHere) as Snapshot['budgetPlanActivations']).filter((a) => !deadPlans.has(a.planId) && !deadActivations.has(a.id)),
  }
}
