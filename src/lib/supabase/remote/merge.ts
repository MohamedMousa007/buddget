import type { Snapshot } from './snapshot'
import { serverInstant } from './serverClock'
import { withoutDeleted } from './pendingDeletes'
import { withAchievedKept } from '@/lib/goals/achievedWins'
import { preAuthLanguageToKeep } from './settingsLanguage'

const instant = (iso: string | undefined): number | null => {
  const t = Date.parse(iso ?? '')
  return Number.isNaN(t) ? null : t
}

/** One array slice keyed by id, plus an optional `updatedAt`/`createdAt` tiebreaker. */
type WithId = { id: string; updatedAt?: string; createdAt?: string }

/**
 * A local row that holds no undelivered edit still beats the server copy when its edit time is this much newer: only a
 * local edit the baseline never recorded (an upgrade boot) can be that far ahead, never clock-offset noise.
 */
const UNACKED_MARGIN_MS = 60_000

/**
 * Merge two lists of id'd items:
 *  - Union by id
 *  - If the same id appears in both lists, keep the one with the newer `updatedAt` (the edit time; falling back to
 *    `createdAt`, then to `server` as the safer default).
 *  - With `pending` (the ids this device has edited and not yet delivered), only those rows compete with the server
 *    copy on equal terms; every other local row is a copy of what the server already had, so a tie or a hair's
 *    difference (the offset used to convert the stamp is re-measured on every pull) goes to the server.
 */
export function mergeList<T extends WithId>(local: T[], server: T[], pending?: ReadonlySet<string>): T[] {
  const byId = new Map<string, T>()
  for (const r of server) byId.set(r.id, r)
  for (const l of local) {
    const s = byId.get(l.id)
    if (!s) {
      byId.set(l.id, l)
      continue
    }
    // Compared as instants on the server's clock: the device writes `...Z` (shifted by the learned clock offset), the
    // server `...+00:00`, and as text the two never tie.
    const lt = serverInstant(l.updatedAt || l.createdAt)
    const st = instant(s.updatedAt || s.createdAt)
    const margin = pending && !pending.has(l.id) ? UNACKED_MARGIN_MS : 0
    if (lt !== null && (st === null || lt > st + margin)) byId.set(l.id, l)
    // else keep server
  }
  return Array.from(byId.values())
}

/**
 * Merge a local Zustand snapshot with the server snapshot. Singleton slices
 * (profile/settings) prefer the server — signing in expresses a clear intent
 * to use the server's identity. Used on first sign-in of a returning user or
 * when merging offline edits made while signed out. A row in `deletedHere` (deleted on this device, not yet
 * acknowledged) is never taken back from the server (L1-B).
 */
export function mergeSnapshots(local: Snapshot, server: Snapshot, deletedHere?: ReadonlySet<string>): Snapshot {
  const merge = <T extends WithId>(l: T[], s: T[]): T[] => withoutDeleted(mergeList(l, s), l, deletedHere)
  return {
    profile: server.profile,
    settings: { ...server.settings, language: preAuthLanguageToKeep(local, server.settings) ?? server.settings.language },
    // Singletons-ish:
    financialGoalsNotes: server.financialGoalsNotes || local.financialGoalsNotes,
    activeBudgetPlanId: server.activeBudgetPlanId ?? local.activeBudgetPlanId,
    // Array domains: union by id, newer `updatedAt`/`createdAt` wins.
    paymentMethods: merge(local.paymentMethods as WithId[], server.paymentMethods as WithId[]) as Snapshot['paymentMethods'],
    incomeSources: merge(local.incomeSources, server.incomeSources),
    incomeEvents: merge(local.incomeEvents, server.incomeEvents),
    expenses: merge(local.expenses, server.expenses),
    receipts: merge(local.receipts, server.receipts),
    recurringExpenses: merge(local.recurringExpenses as WithId[], server.recurringExpenses as WithId[]) as Snapshot['recurringExpenses'],
    subscriptions: merge(local.subscriptions as WithId[], server.subscriptions as WithId[]) as Snapshot['subscriptions'],
    debts: merge(local.debts, server.debts),
    debtPayments: merge(local.debtPayments, server.debtPayments),
    recurringDebtPayments: merge(local.recurringDebtPayments, server.recurringDebtPayments),
    savingsAccounts: merge(local.savingsAccounts, server.savingsAccounts),
    investmentHoldings: merge(local.investmentHoldings, server.investmentHoldings),
    savingsTransactions: merge(local.savingsTransactions as WithId[], server.savingsTransactions as WithId[]) as Snapshot['savingsTransactions'],
    recurringSavingsDeposits: merge(local.recurringSavingsDeposits, server.recurringSavingsDeposits),
    // I-12: an achieved copy wins over an active one whatever the edit times.
    goals: withAchievedKept(merge(local.goals, server.goals), server.goals, local.goals),
    budgetPlans: merge(local.budgetPlans as WithId[], server.budgetPlans as WithId[]) as Snapshot['budgetPlans'],
    buddgyMemories: merge(local.buddgyMemories as WithId[], server.buddgyMemories as WithId[]) as Snapshot['buddgyMemories'],
    accountAdjustments: merge(local.accountAdjustments as WithId[], server.accountAdjustments as WithId[]) as Snapshot['accountAdjustments'],
    plannerAnswers: merge(local.plannerAnswers, server.plannerAnswers),
    budgetPlanActivations: merge(local.budgetPlanActivations as WithId[], server.budgetPlanActivations as WithId[]) as Snapshot['budgetPlanActivations'],
  }
}

/** True if the local Zustand state has any user-entered data. */
export function hasMeaningfulLocalState(s: Snapshot): boolean {
  return (
    s.paymentMethods.length > 0 ||
    s.incomeSources.length > 0 ||
    s.expenses.length > 0 ||
    s.subscriptions.length > 0 ||
    s.debts.length > 0 ||
    s.goals.length > 0 ||
    s.savingsAccounts.length > 0 ||
    s.budgetPlans.length > 0
  )
}
