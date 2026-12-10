import type { SupabaseClient } from '@supabase/supabase-js'
import { memoryFromRow, memoryToRow } from '@/lib/supabase/remote/mappers/buddgyMemoryMapper'
import { activationFromRow, activationToRow } from '@/lib/supabase/remote/mappers/budgetActivationMapper'
import type { Database } from '@/lib/supabase/database.types'
import type { Snapshot } from './snapshot'
import type { HasId } from './types'
import { toServerTime } from './serverClock'
import { diffLists, diffSingleton } from './diff'
import { deleteTimesOf, withDeleteStubs, type PendingDeletes } from './pendingDeletes'
import { profileToRow, profileFromRow } from './mappers/profileMapper'
import { settingsToRow, settingsFromRow } from './mappers/settingsMapper'
import { paymentMethodToRow, paymentMethodFromRow } from './mappers/paymentMethodMapper'
import { accountAdjustmentToRow, accountAdjustmentFromRow } from './mappers/accountAdjustmentMapper'
import { plannerAnswerToRow, plannerAnswerFromRow } from './mappers/plannerAnswerMapper'
import { incomeSourceToRow, incomeSourceFromRow } from './mappers/incomeSourceMapper'
import { incomeEventToRow, incomeEventFromRow } from './mappers/incomeEventMapper'
import { expenseToRow, expenseFromRow } from './mappers/expenseMapper'
import { receiptToRow, receiptFromRow } from './mappers/receiptMapper'
import { recurringExpenseToRow, recurringExpenseFromRow } from './mappers/recurringExpenseMapper'
import { subscriptionToRow, subscriptionFromRow } from './mappers/subscriptionMapper'
import { debtToRow, debtFromRow } from './mappers/debtMapper'
import { debtPaymentToRow, debtPaymentFromRow } from './mappers/debtPaymentMapper'
import { recurringDebtPaymentToRow, recurringDebtPaymentFromRow } from './mappers/recurringDebtPaymentMapper'
import { savingsAccountToRow, savingsAccountFromRow } from './mappers/savingsAccountMapper'
import { investmentHoldingToRow, investmentHoldingFromRow } from './mappers/investmentHoldingMapper'
import { savingsTransactionToRow, savingsTransactionFromRow } from './mappers/savingsTransactionMapper'
import { recurringSavingsDepositToRow, recurringSavingsDepositFromRow } from './mappers/recurringSavingsDepositMapper'
import { goalToRow, goalFromRow } from './mappers/goalMapper'
import {
  budgetPlanToRow,
  budgetCategoryToRow,
  budgetSubcategoryToRow,
  assembleBudgetPlan,
} from './mappers/budgetPlanMapper'
import type { AppSettings, Currency, SavingsAccount } from '@/lib/store/types'
import { DEFAULT_CASH_ID } from '@/lib/store/migrations/v17_uuid_remap'

type Client = SupabaseClient<Database>
type TableName = keyof Database['public']['Tables']

export interface FlushResult {
  anyError: boolean
  errors: string[]
  writes: number
  /** Local payday events dropped because another device's live row won; the store must drop them too. */
  adoptedPaydays?: string[]
  /** Rows the server did not write (a newer server row, or no change): the caller re-pulls so the local copy converges. */
  skippedWrites?: number
  /** Rows the server refused for a reason only that row has (bad value, constraint). Set aside so the rest of the table still syncs. */
  parked?: ParkedRow[]
  /** The profile row was sent in this flush (with no error, it is on the server). */
  profileSent?: boolean
}

/** A row the server rejected on its own merit. Never carries row content, only where it is. */
export interface ParkedRow {
  table: string
  /** The row's own id. */
  id: string
  /** The id of the top-level row it belongs to in the store (a category belongs to its plan). */
  rootId: string
  /** Postgres error code. */
  code: string
}


/** Settings for an account that has no `user_settings` row yet. */
export function defaultServerSettings(baseCurrency: Currency, secondaryCurrency: Currency | null): AppSettings {
  return {
    baseCurrency,
    secondaryCurrency,
    showSecondaryCurrency: false,
    theme: 'light',
    language: 'en',
    showCentsInDashboard: true,
    monthStartDay: 1,
    budgetEntryMode: 'amount',
    enableAI: true,
    aiProvider: 'gemini',
    noIncomeDeclared: false,
    showAllCurrenciesInForms: true,
    twoFactorEmailEnabled: false,
    legacyOnboardingMigratedAt: null,
    dashboardLayout: 'standard',
    tutorialsCompleted: [],
    tutorialCurrentStep: null,
    smsTrackingEnabled: false,
    subDueReminders: true,
    subPriceAlerts: true,
    goalProgressAlerts: true,
    goalAlerts: true,
  }
}

/** Data (22xxx) and constraint (23xxx) errors, and a row-level security refusal, belong to one row, not to the whole batch. */
const isRowError = (code: string | undefined) => !!code && (code.startsWith('22') || code.startsWith('23') || code === '42501')
const SINGLETON_TABLES: ReadonlySet<TableName> = new Set<TableName>(['profiles', 'user_settings'])

type PgError = { message: string; code?: string } | null
type Writes = Array<() => Promise<unknown>>

const UPSERT_CHUNK = 500
const ID_CHUNK = 100

function chunked<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

export class OpRunner {
  errors: string[] = []
  adopted: string[] = []
  writes = 0
  skipped = 0
  parked: ParkedRow[] = []
  private ops: Writes = []
  private removals: Writes = []

  /** `deletedAt`: when the user deleted each row (L1-B); a row missing from it is stamped with the flush time. */
  constructor(private client: Client, private deletedAt?: ReadonlyMap<string, string>) {}

  private from(table: TableName) {
    return this.client.from(table) as never as {
      upsert: (r: unknown, opts?: { count: 'exact' }) => Promise<{ error: PgError; count?: number | null }>
      update: (patch: unknown) => { eq: (col: string, v: string) => Promise<{ error: PgError }> }
      select: (cols: string) => {
        eq: (col: string, v: string) => {
          eq: (col: string, v: string) => {
            is: (col: string, v: null) => { maybeSingle: () => Promise<{ data: { id: string; edited_at: string } | null; error: PgError }> }
          }
        }
      }
    }
  }

  /**
   * Upsert a batch of rows to a table. A row-level error (data, constraint, row security) must not poison the batch:
   * the batch is split in halves until the offending row stands alone, a duplicate payday event adopts the live row,
   * and a row that still fails is parked (reported, never retried inside this flush). Any other error is a failure of
   * the whole table write.
   */
  upsert<T extends TableName>(
    table: T,
    rows: readonly Database['public']['Tables'][T]['Insert'][],
    label: string,
    withRequired?: (row: Database['public']['Tables'][T]['Insert']) => Database['public']['Tables'][T]['Insert'],
    rootOf?: (row: Database['public']['Tables'][T]['Insert']) => string
  ) {
    if (rows.length === 0) return
    const write = async (batch: readonly Database['public']['Tables'][T]['Insert'][]): Promise<void> => {
      let res = await this.from(table).upsert(batch, { count: 'exact' })
      this.writes++
      if (res.error?.code === '23502' && withRequired && batch.length === 1) {
        res = await this.from(table).upsert([withRequired(batch[0])], { count: 'exact' })
      }
      if (!res.error) {
        // The stale-write guard skips a row whose server copy has a newer edit, without an error: the count tells.
        if (typeof res.count === 'number' && res.count < batch.length) this.skipped += batch.length - res.count
        return
      }
      if (SINGLETON_TABLES.has(table) || !isRowError(res.error.code)) {
        this.errors.push(`${label}: ${res.error.message}`)
        return
      }
      if (batch.length > 1) {
        const mid = batch.length >> 1
        await write(batch.slice(0, mid))
        await write(batch.slice(mid))
        return
      }
      const row = batch[0]
      if (res.error.code === '23505' && table === 'income_events' && (await this.adoptLivePayday(row as Record<string, unknown>))) return
      const id = String((row as { id: string }).id)
      this.parked.push({ table, id, rootId: rootOf ? rootOf(row) : id, code: res.error.code ?? '' })
    }
    for (const part of chunked(rows, UPSERT_CHUNK)) this.ops.push(() => write(part))
  }

  /** Another device already wrote this (template, payday): keep its row id, carry our newer edit onto it. */
  private async adoptLivePayday(row: Record<string, unknown>): Promise<boolean> {
    if (typeof row.template_id !== 'string' || typeof row.occurrence_date !== 'string') return false
    const live = await this.from('income_events')
      .select('id, edited_at')
      .eq('template_id', row.template_id)
      .eq('occurrence_date', row.occurrence_date)
      .is('deleted_at', null)
      .maybeSingle()
    if (live.error || !live.data) return false
    if (live.data.id === row.id) return false
    this.adopted.push(String(row.id))
    if (Date.parse(String(row.edited_at ?? '')) > Date.parse(live.data.edited_at)) {
      const { id: _id, user_id: _user, created_at: _created, ...patch } = row
      const upd = await this.from('income_events').update(patch).eq('id', live.data.id)
      if (upd.error) return false
    }
    return true
  }

  delete(table: TableName, ids: readonly string[], label: string) {
    if (ids.length === 0) return
    for (const part of chunked(ids, ID_CHUNK)) {
      this.removals.push(() =>
        (this.client.from(table) as never as {
          delete: () => { in: (col: string, vals: readonly string[]) => Promise<{ error: { message: string } | null }> }
        })
          .delete()
          .in('id', part)
          .then((res) => {
          this.writes++
          if (res.error) this.errors.push(`${label}: ${res.error.message}`)
        })
      )
    }
  }

  /**
   * Soft-delete variant: stamps `deleted_at = now()` instead of
   * removing the row. User-owned array tables route through this path
   * (see `emitList`) so deletions stay reconcilable across devices.
   * Hydrate hooks filter `deleted_at IS NULL` so the UI keeps behaving
   * as if the row is gone.
   */
  tombstone(table: TableName, ids: readonly string[], label: string) {
    if (ids.length === 0) return
    const now = new Date().toISOString()
    const byTime = new Map<string, string[]>()
    for (const id of ids) {
      const at = this.deletedAt?.get(id) ?? now
      byTime.set(at, [...(byTime.get(at) ?? []), id])
    }
    for (const [at, group] of byTime) {
      for (const part of chunked(group, ID_CHUNK)) {
        this.removals.push(() =>
          (this.client.from(table) as never as {
            update: (patch: { deleted_at: string }) => {
              in: (col: string, vals: readonly string[]) => Promise<{ error: { message: string } | null }>
            }
          })
            .update({ deleted_at: toServerTime(at) })
            .in('id', part)
            .then((res) => {
            this.writes++
            if (res.error) this.errors.push(`${label}: ${res.error.message}`)
          })
        )
      }
    }
  }

  /** Tombstones and deletes land first so a removed row frees its unique key for a same-flush replacement. */
  async drain(): Promise<FlushResult> {
    await Promise.all(this.removals.map((run) => run()))
    await Promise.all(this.ops.map((run) => run()))
    return { anyError: this.errors.length > 0, errors: this.errors, writes: this.writes, adoptedPaydays: this.adopted, skippedWrites: this.skipped, parked: this.parked }
  }
}

/**
 * The edit time of the item travels as `edited_at`: the server skips the write when its stored edit time is newer
 * (a device that was offline for days must not overwrite a newer edit from another device). Device stamps are put on
 * the server's clock first; an item without a stamp is written unconditionally. `updated_at` is never sent: it is the
 * server's own write time and the pull cursor.
 */
function withEditTime<R>(row: R, item: HasId, at: string | undefined = (item as { updatedAt?: string }).updatedAt): R {
  return at ? ({ ...row, edited_at: toServerTime(at) } as R) : row
}

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/

/**
 * R17 / S8d-6: two row payloads the server would store identically. Timestamps are compared as instants (a device
 * `...Z` and the server's `...+00:00` name the same moment) and `server_rev` is ignored (the server owns it).
 */
export function sameOnServer(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a === 'string' && typeof b === 'string' && ISO_INSTANT.test(a) && ISO_INSTANT.test(b)) return Date.parse(a) === Date.parse(b)
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a)) return a.length === (b as unknown[]).length && a.every((x, i) => sameOnServer(x, (b as unknown[])[i]))
  const ao = a as Record<string, unknown>
  const bo = b as Record<string, unknown>
  const keys = new Set([...Object.keys(ao), ...Object.keys(bo)])
  for (const k of keys) {
    if (k === 'server_rev') continue
    if (!sameOnServer(ao[k] ?? null, bo[k] ?? null)) return false
  }
  return true
}

/**
 * Updates whose server row would not change are dropped: code that reshapes a row locally (a recomputed display
 * amount, a re-stamped system row, a server stamp re-read in another format) is not a user edit and must not write,
 * or the write comes back on the next pull and the cycle repeats every boot. A row the boot fingerprint flagged as
 * unsent (`__unsynced`) is always sent: its baseline copy is the cache's, not the server's.
 */
function serverChanged<T extends HasId, R>(updates: readonly T[], prev: readonly T[], toRow: (x: T) => R): T[] {
  if (updates.length === 0) return []
  const before = new Map(prev.map((p) => [p.id, p]))
  return updates.filter((x) => {
    const p = before.get(x.id)
    return !p || (p as { __unsynced?: boolean }).__unsynced === true || !sameOnServer(toRow(x), toRow(p))
  })
}

function emitList<T extends HasId, TN extends TableName>(
  runner: OpRunner,
  table: TN,
  next: readonly T[],
  prev: readonly T[],
  toRow: (x: T, userId: string) => Database['public']['Tables'][TN]['Insert'],
  userId: string
) {
  const diff = diffLists(next, prev)
  // An insert clears any tombstone left by an earlier delete of the same id, so undoing a delete
  // (re-adding the row) comes back live. Plain updates leave `deleted_at` alone: an edit made
  // offline must not resurrect a row another device deleted.
  const revived = diff.inserts.map((x) => withEditTime({ ...toRow(x, userId), deleted_at: null }, x) as Database['public']['Tables'][TN]['Insert'])
  const updates = serverChanged(diff.updates, prev, (x) => toRow(x, userId))
  const writes = [...revived, ...updates.map((x) => withEditTime(toRow(x, userId), x))]
  runner.upsert(table, writes, `${String(table)}.upsert`)
  // User-owned tables soft-delete: stamp `deleted_at = now()` so the
  // deletion is reconcilable across devices. Hydrate filters
  // `deleted_at IS NULL` so the UI still treats the row as gone.
  runner.tombstone(table, diff.deletes, `${String(table)}.tombstone`)
}

/**
 * W7: the server also moves pocket balances (month-end apply and undo), so a pocket edit that does not
 * change the balance (rename, colour, target) must not send the device's possibly stale absolute
 * `current_balance`. Those rows go in their own balance-less batch (never mixed with full rows).
 *
 * A balance change goes out on `after`, once the ledger rows behind it are in. The server derives the balance from those
 * rows and keeps its own on a client write, so a pocket row sent first carried the new edit stamp with the old balance:
 * a pull (another tab or device, or this one) landing between the two took that stale balance as the newest edit and
 * kept it (QA W3 P1: gold bought from a pocket left the pocket where it was after a reload).
 */
function emitSavingsAccounts(
  runner: OpRunner,
  after: OpRunner,
  next: readonly SavingsAccount[],
  prev: readonly SavingsAccount[],
  userId: string
) {
  const raw = diffLists(next, prev)
  const diff = { ...raw, updates: serverChanged(raw.updates, prev, (x) => savingsAccountToRow(x, userId)) }
  const prevById = new Map(prev.map((a) => [a.id, a]))
  const balanceKept = (a: SavingsAccount) => prevById.get(a.id)?.currentBalance === a.currentBalance
  const inserts = diff.inserts.map((x) => withEditTime({ ...savingsAccountToRow(x, userId), deleted_at: null }, x))
  const full = diff.updates.filter((a) => !balanceKept(a)).map((x) => withEditTime(savingsAccountToRow(x, userId), x))
  const metaOnly = diff.updates.filter(balanceKept).map((x) => {
    const { current_balance: _balance, ...row } = savingsAccountToRow(x, userId)
    return withEditTime(row, x)
  })
  runner.upsert('savings_accounts', inserts, 'savings_accounts.upsert')
  after.upsert('savings_accounts', full, 'savings_accounts.upsert')
  // A balance-less row whose server row was hard-deleted becomes an INSERT with a NULL balance (23502): resend it with its balance.
  const nextById = new Map(next.map((a) => [a.id, a]))
  runner.upsert('savings_accounts', metaOnly as never, 'savings_accounts.upsert', (row) => ({
    ...row,
    current_balance: nextById.get(String((row as { id: string }).id))?.currentBalance,
  }) as never)
  runner.tombstone('savings_accounts', diff.deletes, 'savings_accounts.tombstone')
}

/**
 * Diff prev → next and emit per-table writes in parallel. Every id in `pendingDeletes` that `next` lacks is deleted on
 * the server with the user's delete time, even when `prev` no longer holds it (a pull re-baselined in between).
 */
export async function flushDiff(
  client: Client,
  userId: string,
  delivered: Snapshot,
  next: Snapshot,
  pendingDeletes: PendingDeletes = {}
): Promise<FlushResult> {
  const prev = withDeleteStubs(delivered, next, pendingDeletes)
  const deletedAt = deleteTimesOf(pendingDeletes)
  // Writes drain tier by tier so a parent row commits before any child that references it (FK order).
  // Link-column FKs (Q9): income_sources need debts + pockets (level1), income_events need income_sources (level2),
  // and the profile points at the active plan (roots) and the carry pocket (level1), so it goes last.
  const [roots, level1, level2, level3, level4] = [new OpRunner(client, deletedAt), new OpRunner(client, deletedAt), new OpRunner(client, deletedAt), new OpRunner(client, deletedAt), new OpRunner(client, deletedAt)]

  // Singletons
  const profileExtras = {
    financialGoalsNotes: next.financialGoalsNotes,
    activeBudgetPlanId: next.activeBudgetPlanId,
    baseCurrency: next.settings.baseCurrency,
    secondaryCurrency: next.settings.secondaryCurrency ?? null,
  }
  const prevProfileSig = {
    profile: prev.profile,
    extras: {
      financialGoalsNotes: prev.financialGoalsNotes,
      activeBudgetPlanId: prev.activeBudgetPlanId,
      baseCurrency: prev.settings.baseCurrency,
      secondaryCurrency: prev.settings.secondaryCurrency ?? null,
    },
  }
  const nextProfileSig = { profile: next.profile, extras: profileExtras }
  const nextProfileRow = profileToRow(next.profile, profileExtras, userId)
  const profileSent = diffSingleton(nextProfileSig, prevProfileSig) != null && !sameOnServer(nextProfileRow, profileToRow(prev.profile, prevProfileSig.extras, userId))
  if (profileSent) level3.upsert('profiles', [nextProfileRow], 'profiles.upsert')
  const nextSettingsRow = settingsToRow(next.settings, userId)
  if (diffSingleton(next.settings, prev.settings) != null && !sameOnServer(nextSettingsRow, settingsToRow(prev.settings, userId))) {
    roots.upsert('user_settings', [nextSettingsRow], 'user_settings.upsert')
  }

  // Array slices — the built-in `pm_default_cash` sentinel is kept in-store
  // for a frictionless add-expense UX but never synced: its non-UUID id
  // would be rejected by the `payment_methods.id uuid` column, and FKs that
  // pointed at it are null-emitted by the expense / debt-payment mappers.
  const nextPayments = next.paymentMethods.filter((pm) => pm.id !== DEFAULT_CASH_ID)
  const prevPayments = prev.paymentMethods.filter((pm) => pm.id !== DEFAULT_CASH_ID)
  emitList(roots, 'payment_methods', nextPayments, prevPayments, paymentMethodToRow, userId)
  emitList(level2, 'income_sources', next.incomeSources, prev.incomeSources, incomeSourceToRow, userId)
  emitList(level3, 'income_events', next.incomeEvents, prev.incomeEvents, incomeEventToRow, userId)
  emitList(level1, 'receipts', next.receipts, prev.receipts, receiptToRow, userId)
  emitList(level3, 'expenses', next.expenses, prev.expenses, expenseToRow, userId)
  emitList(level2, 'recurring_expenses', next.recurringExpenses, prev.recurringExpenses, recurringExpenseToRow, userId)
  emitList(level1, 'subscriptions', next.subscriptions, prev.subscriptions, subscriptionToRow, userId)
  emitList(level1, 'debts', next.debts, prev.debts, debtToRow, userId)
  emitList(level2, 'debt_payments', next.debtPayments, prev.debtPayments, debtPaymentToRow, userId)
  emitList(level2, 'recurring_debt_payments', next.recurringDebtPayments, prev.recurringDebtPayments, recurringDebtPaymentToRow, userId)
  emitSavingsAccounts(level1, level3, next.savingsAccounts, prev.savingsAccounts, userId)
  emitList(level2, 'savings_holdings', next.investmentHoldings, prev.investmentHoldings, investmentHoldingToRow, userId)
  emitList(level2, 'savings_transactions', next.savingsTransactions, prev.savingsTransactions, savingsTransactionToRow, userId)
  emitList(level2, 'recurring_savings_deposits', next.recurringSavingsDeposits, prev.recurringSavingsDeposits, recurringSavingsDepositToRow, userId)
  emitList(roots, 'goals', next.goals, prev.goals, goalToRow, userId)
  emitList(level1, 'account_adjustments', next.accountAdjustments, prev.accountAdjustments, accountAdjustmentToRow, userId)
  // No FK but auth.users, so it needs no parent tier; it drains last, after the profile row, as the plan flow answers after it.
  emitList(level4, 'planner_answers', next.plannerAnswers, prev.plannerAnswers, plannerAnswerToRow, userId)

  flushBudgetPlans([roots, level1, level2], userId, prev, next, next.settings.baseCurrency)
  emitList(level1, 'buddgy_memories', next.buddgyMemories, prev.buddgyMemories, memoryToRow, userId)

  const result = mergeResults([await roots.drain(), await level1.drain(), await level2.drain(), await level3.drain(), await level4.drain()])
  // Activations reference plans (FK), so they commit only after the plan rows above are in.
  // A re-switch in the same cycle replaces the row, and the one-live-row-per-cycle index would reject
  // the new row while the old one is still live, so the tombstone lands first.
  const activationDiff = diffLists(next.budgetPlanActivations, prev.budgetPlanActivations)
  // Device QA: shows in the log what an activation or its Undo sent (counts only).
  if (activationDiff.inserts.length + activationDiff.updates.length + activationDiff.deletes.length > 0) {
    console.info('[sync] budget_plan_activations', { inserts: activationDiff.inserts.length, updates: activationDiff.updates.length, deletes: activationDiff.deletes.length, active: next.activeBudgetPlanId !== null })
  }
  const staleRunner = new OpRunner(client, deletedAt)
  staleRunner.tombstone('budget_plan_activations', activationDiff.deletes, 'budget_plan_activations.tombstone')
  const staleResult = await staleRunner.drain()
  const freshRunner = new OpRunner(client)
  freshRunner.upsert(
    'budget_plan_activations',
    [
      ...activationDiff.inserts.map((a) => withEditTime({ ...activationToRow(a, userId), deleted_at: null }, a)),
      ...activationDiff.updates.map((a) => withEditTime(activationToRow(a, userId), a)),
    ],
    'budget_plan_activations.upsert'
  )
  const freshResult = await freshRunner.drain()
  return { ...mergeResults([result, staleResult, freshResult]), ...(profileSent ? { profileSent } : {}) }
}

function mergeResults(results: FlushResult[]): FlushResult {
  return {
    anyError: results.some((r) => r.anyError),
    errors: results.flatMap((r) => r.errors),
    writes: results.reduce((n, r) => n + r.writes, 0),
    adoptedPaydays: results.flatMap((r) => r.adoptedPaydays ?? []),
    skippedWrites: results.reduce((n, r) => n + (r.skippedWrites ?? 0), 0),
    parked: results.flatMap((r) => r.parked ?? []),
  }
}

function flushBudgetPlans([plans, categories, subcategories]: [OpRunner, OpRunner, OpRunner], userId: string, prev: Snapshot, next: Snapshot, baseCurrency: Currency) {
  const planDiff = diffLists(next.budgetPlans, prev.budgetPlans)
  // As in emitList: a re-added row (an undone delete) clears its tombstone, a plain edit leaves it alone.
  const planRows = [
    ...planDiff.inserts.map((p) => withEditTime({ ...budgetPlanToRow(p, userId), deleted_at: null }, p)),
    ...planDiff.updates.map((p) => withEditTime(budgetPlanToRow(p, userId), p)),
  ]
  // Categories and subcategories have no stamp of their own: they carry their plan's edit time (every edit of one stamps the plan).
  const planStamp = new Map(next.budgetPlans.map((p) => [p.id, p.updatedAt]))
  plans.upsert('budget_plans', planRows, 'budget_plans.upsert')
  plans.tombstone('budget_plans', planDiff.deletes, 'budget_plans.tombstone')

  const nextCats = next.budgetPlans.flatMap((p) =>
    p.categories.map((c, idx) => ({ ...c, _planId: p.id, _sortOrder: idx }))
  )
  // A baseline rebuilt from the flushed fingerprint holds a deleted plan as a bare { id } row: it has no categories.
  const prevCats = prev.budgetPlans.flatMap((p) =>
    (p.categories ?? []).map((c, idx) => ({ ...c, _planId: p.id, _sortOrder: idx }))
  )
  const catDiff = diffLists(nextCats, prevCats)
  const catRow = (c: (typeof nextCats)[number]) => budgetCategoryToRow(c, c._planId, userId, c._sortOrder, baseCurrency)
  const catRows = [
    ...catDiff.inserts.map((c) => withEditTime({ ...catRow(c), deleted_at: null }, c, planStamp.get(c._planId))),
    ...catDiff.updates.map((c) => withEditTime(catRow(c), c, planStamp.get(c._planId))),
  ]
  categories.upsert('budget_categories', catRows, 'budget_categories.upsert', undefined, (row) => row.plan_id)
  categories.tombstone('budget_categories', catDiff.deletes, 'budget_categories.tombstone')

  const nextSubs = next.budgetPlans.flatMap((p) =>
    p.categories.flatMap((c) => c.subcategories.map((s, idx) => ({ ...s, _catId: c.id, _sortOrder: idx })))
  )
  const prevSubs = prev.budgetPlans.flatMap((p) =>
    (p.categories ?? []).flatMap((c) => c.subcategories.map((s, idx) => ({ ...s, _catId: c.id, _sortOrder: idx })))
  )
  const subDiff = diffLists(nextSubs, prevSubs)
  const planOfCategory = new Map(next.budgetPlans.flatMap((p) => p.categories.map((c) => [c.id, p.id] as const)))
  const subStamp = (s: (typeof nextSubs)[number]) => planStamp.get(planOfCategory.get(s._catId) ?? '')
  const subRows = [
    ...subDiff.inserts.map((s) => withEditTime({ ...budgetSubcategoryToRow(s, s._catId, userId, s._sortOrder), deleted_at: null }, s, subStamp(s))),
    ...subDiff.updates.map((s) => withEditTime(budgetSubcategoryToRow(s, s._catId, userId, s._sortOrder), s, subStamp(s))),
  ]
  subcategories.upsert('budget_subcategories', subRows, 'budget_subcategories.upsert', undefined, (row) => planOfCategory.get(row.category_id) ?? row.category_id)
  subcategories.tombstone('budget_subcategories', subDiff.deletes, 'budget_subcategories.tombstone')
}

const PAGE_SIZE = 1000

type PageResult = { data: unknown[] | null; error: { message: string } | null }

function throwOnError<T extends { error: { message: string } | null }>(res: T, label: string): T {
  if (res.error) throw new Error(`pull ${label}: ${res.error.message}`)
  return res
}

type KeysetQuery = PromiseLike<PageResult> & {
  gt: (c: string, v: string) => KeysetQuery
}

/** Every live row of a user-owned table, keyset-paged on id past PostgREST's row cap. A failed query throws instead of reading as "no rows". */
async function fetchLive<TN extends TableName>(client: Client, table: TN, userId: string): Promise<Database['public']['Tables'][TN]['Row'][]> {
  const rows: Record<string, unknown>[] = []
  let after: string | null = null
  for (;;) {
    const base = (client.from(table) as never as {
      select: (c: string) => {
        eq: (c: string, v: string) => {
          is: (c: string, v: null) => {
            order: (c: string) => { limit: (n: number) => KeysetQuery }
          }
        }
      }
    })
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('id')
      .limit(PAGE_SIZE)
    const res = (await (after === null ? base : base.gt('id', after))) as PageResult
    throwOnError(res, String(table))
    const page = (res.data ?? []) as Record<string, unknown>[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows as Database['public']['Tables'][TN]['Row'][]
    after = String(page[page.length - 1].id)
  }
}

/**
 * Minimal "always needed" hydration: profiles + user_settings + payment_methods.
 * All per-page hooks add the heavier domains (expenses, debts, etc.) on demand.
 *
 * Returns partial snapshot (array slices default to []) — use as the baseline for
 * the sync-layer diff; per-page hooks can update Zustand independently.
 */
export async function pullCore(client: Client, userId: string): Promise<Snapshot | null> {
  const [profileR, settingsR, pmRows] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    fetchLive(client, 'payment_methods', userId),
  ])
  throwOnError(profileR, 'profiles')
  throwOnError(settingsR, 'user_settings')

  if (!profileR.data) return null

  const { profile, extras } = profileFromRow(profileR.data)
  const secondary = (profileR.data.secondary_currency ?? null) as Currency | null
  const settings = settingsR.data
    ? settingsFromRow(settingsR.data, { baseCurrency: extras.baseCurrency, secondaryCurrency: secondary })
    : defaultServerSettings(extras.baseCurrency, secondary)

  return {
    profile,
    settings,
    financialGoalsNotes: extras.financialGoalsNotes,
    activeBudgetPlanId: extras.activeBudgetPlanId,
    paymentMethods: pmRows.map(paymentMethodFromRow),
    incomeSources: [],
    incomeEvents: [],
    expenses: [],
    receipts: [],
    recurringExpenses: [],
    subscriptions: [],
    debts: [],
    debtPayments: [],
    recurringDebtPayments: [],
    savingsAccounts: [],
    investmentHoldings: [],
    savingsTransactions: [],
    recurringSavingsDeposits: [],
    goals: [],
    budgetPlans: [],
    budgetPlanActivations: [],
    buddgyMemories: [],
    accountAdjustments: [],
    plannerAnswers: [],
  }
}

/**
 * Fetch every user-owned table in parallel and assemble a Snapshot.
 * Returns null if the user has no `profiles` row yet (unauthenticated race).
 */
export async function pullAll(client: Client, userId: string): Promise<Snapshot | null> {
  const [
    profileR, settingsR,
    pmRows, incomeRows, incomeEvtRows, expenseRows, receiptRows, recExpRows, subRows, debtRows, debtPayRows, recDebtRows, saRows, shRows, stRows, rsdRows, goalRows, planRows, catRows, subcatRows, activationRows, memoryRows, adjRows, answerRows,
  ] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    fetchLive(client, 'payment_methods', userId),
    fetchLive(client, 'income_sources', userId),
    fetchLive(client, 'income_events', userId),
    fetchLive(client, 'expenses', userId),
    fetchLive(client, 'receipts', userId),
    fetchLive(client, 'recurring_expenses', userId),
    fetchLive(client, 'subscriptions', userId),
    fetchLive(client, 'debts', userId),
    fetchLive(client, 'debt_payments', userId),
    fetchLive(client, 'recurring_debt_payments', userId),
    fetchLive(client, 'savings_accounts', userId),
    fetchLive(client, 'savings_holdings', userId),
    fetchLive(client, 'savings_transactions', userId),
    fetchLive(client, 'recurring_savings_deposits', userId),
    fetchLive(client, 'goals', userId),
    fetchLive(client, 'budget_plans', userId),
    fetchLive(client, 'budget_categories', userId),
    fetchLive(client, 'budget_subcategories', userId),
    fetchLive(client, 'budget_plan_activations', userId),
    fetchLive(client, 'buddgy_memories', userId),
    fetchLive(client, 'account_adjustments', userId),
    fetchLive(client, 'planner_answers', userId),
  ])
  throwOnError(profileR, 'profiles')
  throwOnError(settingsR, 'user_settings')

  if (!profileR.data) return null

  const { profile, extras } = profileFromRow(profileR.data)
  const secondary = (profileR.data.secondary_currency ?? null) as Currency | null
  const settings = settingsR.data
    ? settingsFromRow(settingsR.data, { baseCurrency: extras.baseCurrency, secondaryCurrency: secondary })
    : defaultServerSettings(extras.baseCurrency, secondary)

  const plans = planRows.map((plan) =>
    assembleBudgetPlan({
      plan,
      categories: catRows,
      subcategories: subcatRows,
    })
  )

  return {
    profile,
    settings,
    financialGoalsNotes: extras.financialGoalsNotes,
    activeBudgetPlanId: extras.activeBudgetPlanId,
    paymentMethods: pmRows.map(paymentMethodFromRow),
    incomeSources: incomeRows.map(incomeSourceFromRow),
    incomeEvents: incomeEvtRows.map(incomeEventFromRow),
    expenses: expenseRows.map(expenseFromRow),
    receipts: receiptRows.map(receiptFromRow),
    recurringExpenses: recExpRows.map(recurringExpenseFromRow),
    subscriptions: subRows.map(subscriptionFromRow),
    debts: debtRows.map(debtFromRow),
    debtPayments: debtPayRows.map(debtPaymentFromRow),
    recurringDebtPayments: recDebtRows.map(recurringDebtPaymentFromRow),
    savingsAccounts: saRows.map(savingsAccountFromRow),
    investmentHoldings: shRows.map(investmentHoldingFromRow),
    savingsTransactions: stRows.map(savingsTransactionFromRow),
    recurringSavingsDeposits: rsdRows.map(recurringSavingsDepositFromRow),
    goals: goalRows.map(goalFromRow),
    budgetPlans: plans,
    budgetPlanActivations: activationRows.map(activationFromRow),
    buddgyMemories: memoryRows.map(memoryFromRow),
    accountAdjustments: adjRows.map(accountAdjustmentFromRow),
    plannerAnswers: answerRows.map(plannerAnswerFromRow),
  }
}
