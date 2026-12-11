'use client'

import { useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSyncFailures } from '@/lib/store/useSyncFailures'
import { baselineAfterFlush, flushRetryDelay, reconnectDelay } from './flushBaseline'
import { countReplaced, sentRows, type SentRows } from './replacedEdits'
import { refusedUndos } from '@/lib/store/undoWatch'
import { baselineForBoot, saveFingerprint } from './flushedFingerprint'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import {
  pullAll,
  pullDelta,
  hasChangesSince,
  applyDelta,
  preAuthLanguageToKeep,
  readSyncCursor,
  writeSyncCursor,
  clearSyncCursors,
  decideReset,
  readResetSeen,
  writeResetSeen,
  flushDiff,
  snapshot,
  emptySnapshot,
  mergeSnapshots,
} from '@/lib/supabase/remote'
import { stampEdits } from '@/lib/supabase/remote/stampEdits'
import { deepEqual } from '@/lib/supabase/remote/diff'
import { holdParkedBack } from '@/lib/supabase/remote/parkedRows'
import {
  ackDeletes, clearPendingDeletes, deletedIdsOf, dropDeleted, hasPendingDeletes, readPendingDeletes, trackDeletes, writePendingDeletes,
  type PendingDeletes,
} from '@/lib/supabase/remote/pendingDeletes'
import type { ParkedRow } from '@/lib/supabase/remote/sync'
import { hasUnpersistedWrites, STORAGE_QUOTA_EVENT } from '@/lib/store/safeLocalStorage'
import { cacheOwnerMismatch } from '@/lib/auth/cacheOwnerCheck'
import { clearBudgetData } from '@/lib/auth/clearBudgetData'
import { markHydrated, markPulled } from '@/hooks/remote/hydrateGuard'
import { ensureMarketDataFresh } from '@/lib/market/marketData'
import { isSecondFactorBlocked, onSecondFactorResolved } from '@/lib/auth/secondFactorGate'
import { applyTheme } from '@/lib/theme/applyTheme'
import { isOnline, networkReady, subscribeNetwork } from '@/hooks/useNetworkStatus'
import type { Snapshot } from '@/lib/supabase/remote'
import type { AppSettings, Expense } from '@/lib/store/types'
import { adoptedLoggedIds } from '@/lib/subscriptions/adoptLogged'
import { clearNetWorthStamps } from '@/lib/storage/removeByPrefix'

const DEBOUNCE_MS = 500
/** Returning to the app reconciles at most this often; the realtime nudge stays the main freshness trigger. */
const RESUME_THROTTLE_MS = 30_000

const fingerprintTimers = new Map<string, ReturnType<typeof setTimeout>>()
/** The newest delivered baseline per user that is not yet written as a fingerprint. */
const pendingFingerprints = new Map<string, Snapshot>()
function savePendingFingerprint(userId: string, snap: Snapshot): void {
  if (pendingFingerprints.get(userId) !== snap) return
  // Signed out meanwhile: the wipe already removed this user's fingerprint, and nothing of theirs may come back.
  if (syncSuspended) { pendingFingerprints.delete(userId); return }
  // Held back while the finance store write is only in memory: stays pending, retried by the next baseline or page hide.
  if (saveFingerprint(userId, snap)) pendingFingerprints.delete(userId)
}
/**
 * S8d-6: a reload inside the idle delay booted on the previous fingerprint and re-sent rows the server already had.
 * Leaving the page writes the pending fingerprint at once.
 */
export function flushPendingFingerprints(): void {
  for (const [userId, snap] of [...pendingFingerprints]) {
    clearTimeout(fingerprintTimers.get(userId))
    savePendingFingerprint(userId, snap)
  }
}
/** Remembers what the server has received, so edits still unsent when the app closes are found at the next start. */
function persistBaseline(userId: string, snap: Snapshot | null): void {
  if (!snap) return
  pendingFingerprints.set(userId, snap)
  clearTimeout(fingerprintTimers.get(userId))
  fingerprintTimers.set(userId, setTimeout(() => {
    // Hashing a large store is main-thread work: do it when the UI is idle, but never later than the next burst.
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => savePendingFingerprint(userId, snap), { timeout: 1500 })
    else savePendingFingerprint(userId, snap)
  }, 300))
}

/** Imperative flush handle set by the mounted `SupabaseFinanceSync`. Other
 *  modules (e.g. AuthProvider.signOut) call `flushFinanceNow()` to drain any
 *  pending debounced write before they wipe localStorage. Resolves true only
 *  when the server has acknowledged every local edit (D-2: a flush skipped
 *  offline or refused by the server leaves edits unsent and resolves false). */
let pendingFlush: (() => Promise<boolean>) | null = null
export function flushFinanceNow(): Promise<boolean> {
  return pendingFlush ? pendingFlush() : Promise.resolve(true)
}

/** Imperative full-sync handle (set by the mounted `SupabaseFinanceSync`).
 *  Pull-to-refresh calls `syncFinanceNow()` to push pending local edits, then
 *  pull the server snapshot and merge it into the store — without flipping
 *  `dataReady` (the PTR spinner is the only progress affordance). */
let pendingSync: (() => Promise<void>) | null = null
export function syncFinanceNow(): Promise<void> {
  return pendingSync ? pendingSync() : Promise.resolve()
}

/**
 * Global "stop talking to the server" switch. The subscribe listener bails
 * out when this is true, which matters during sign-out: `clearBudgetData()`
 * calls `useFinanceStore.reset()`, and without this flag the reset would
 * fire the subscribe listener and push the DEFAULT settings back to the
 * server — overwriting whatever the user just saved. Call
 * `suspendFinanceSync()` immediately before any reset-and-clear path, and
 * it auto-unsuspends on the next `SupabaseFinanceSync` mount (i.e. the
 * user's next sign-in).
 */
let syncSuspended = false
export function suspendFinanceSync(): void {
  syncSuspended = true
  cancelDeltaRetry()
}

const DELTA_RETRY_MS = [2_000, 8_000, 30_000]
let deltaFailures = 0
let deltaRetryTimer: ReturnType<typeof setTimeout> | null = null

/** Counts a failed delta pull: the wait before retrying it, or null once the full pull must take over (the count restarts). */
export function recordDeltaFailure(): number | null {
  if (deltaFailures >= DELTA_RETRY_MS.length - 1) {
    deltaFailures = 0
    return null
  }
  return DELTA_RETRY_MS[deltaFailures++]
}
export function recordDeltaSuccess(): void {
  deltaFailures = 0
}
function cancelDeltaRetry(): void {
  if (deltaRetryTimer) clearTimeout(deltaRetryTimer)
  deltaRetryTimer = null
}
function scheduleDeltaRetry(ms: number): void {
  if (deltaRetryTimer) return
  deltaRetryTimer = setTimeout(() => {
    deltaRetryTimer = null
    if (!syncSuspended) void syncFinanceNow().catch(() => undefined)
  }, ms)
}

/**
 * Last user a pull() ran for. Re-mounts for the SAME user (auth-event churn,
 * token refresh) must not blank `dataReady` — the app is already showing live
 * data and flipping it would drop every page to skeletons. A genuine account
 * switch still forces the flip (belt-and-suspenders on top of clearBudgetData).
 */
let lastPulledUserId: string | null = null

/**
 * Deletes a flush got onto the server while a pull was in flight. That pull may have read the server before the delete
 * landed, so they stay pending (and filtered out of its merge) until it is merged.
 */
let pullsInFlight = 0
const heldAcks: PendingDeletes[] = []
/** Profile rows the server accepted from this device; a pull sent before the latest one carries an older profile. */
let profileFlushes = 0
function ackSentDeletes(userId: string, sent: PendingDeletes): void {
  if (pullsInFlight > 0) heldAcks.push(sent)
  else writePendingDeletes(userId, ackDeletes(readPendingDeletes(userId), sent))
}

/** True while the store is written from the server (a merged pull, a reset): those removals are not the user's deletes. */
let applyingServer = false
function fromServer(write: () => void): void {
  applyingServer = true
  try { write() } finally { applyingServer = false }
}

/**
 * Every data-bearing snapshot slice the flush cares about. Subscribing
 * without a selector fires on every `set()` — even FX-rate ticks — which
 * resets the debounce timer and can starve real user writes for minutes
 * at a time. We shallow-compare these slice references (Zustand updates
 * always produce new references for the mutated slice) to decide whether
 * a re-schedule is warranted.
 */
type TrackedSliceKey =
  | 'profile' | 'settings' | 'financialGoalsNotes'
  | 'activeBudgetPlanId' | 'paymentMethods' | 'incomeSources' | 'incomeEvents' | 'expenses'
  | 'recurringExpenses' | 'subscriptions' | 'debts' | 'debtPayments'
  | 'recurringDebtPayments' | 'savingsAccounts' | 'investmentHoldings' | 'receipts'
  | 'savingsTransactions' | 'recurringSavingsDeposits' | 'goals' | 'budgetPlans' | 'budgetPlanActivations' | 'buddgyMemories' | 'accountAdjustments' | 'plannerAnswers'

const TRACKED_SLICES: readonly TrackedSliceKey[] = [
  'profile', 'settings', 'financialGoalsNotes',
  'activeBudgetPlanId', 'paymentMethods', 'incomeSources', 'incomeEvents', 'expenses',
  'recurringExpenses', 'subscriptions', 'debts', 'debtPayments',
  'recurringDebtPayments', 'savingsAccounts', 'investmentHoldings', 'receipts',
  'savingsTransactions', 'recurringSavingsDeposits', 'goals', 'budgetPlans', 'budgetPlanActivations', 'buddgyMemories', 'accountAdjustments', 'plannerAnswers',
]

/**
 * Singleton slices (not array-of-rows) that never fire rapidly — toggling a
 * theme, flipping a currency. These flush with no debounce so the DB
 * reflects the change before the user can reload. Bulk list slices
 * (expenses, debts, …) still get the 500 ms coalesce to batch rapid
 * keystrokes during form entry.
 */
const INSTANT_SLICE_KEYS: ReadonlySet<TrackedSliceKey> = new Set<TrackedSliceKey>([
  'profile',
  'settings',
  'activeBudgetPlanId',
  'financialGoalsNotes',
])

/**
 * Supabase persistence layer.
 *
 * Hydrate: prefer normalised tables (pullAll); fall back to the legacy
 * user_finance.payload JSONB blob read-only when the user has no profiles
 * row yet (covers a small set of migration-era accounts).
 *
 * Flush: per-table diffs via `flushDiff` — sends only what changed. The
 * legacy dual-write to `user_finance.payload` was retired once normalised
 * tables stabilised; saves ~50% of the write volume per flush.
 *
 * Data-loss hardening:
 *  - Singleton-slice writes (profile / settings / activeBudgetPlanId /
 *    financialGoalsNotes) flush with no debounce — theme / currency
 *    toggles never fire rapidly, so there is nothing to batch and zero
 *    reason to delay. List slices still use a 500 ms coalesce to batch
 *    rapid keystrokes during form entry.
 *  - `visibilitychange` (→ hidden) + `pagehide` listeners force-flush any
 *    pending write so closing / reloading / backgrounding the tab never
 *    drops a write.
 *  - Subscribe-driven reschedule only fires when a tracked-data slice
 *    reference actually changed — FX / gold ticks no longer reset the
 *    timer.
 *  - `flushFinanceNow()` lets signOut await the round-trip before
 *    `clearBudgetData` wipes localStorage.
 *  - Guest-merge path re-snapshots from the LIVE store right before
 *    applying the merge so edits made during `pullAll` aren't clobbered.
 */
export function SupabaseFinanceSync({ userId }: { userId: string }) {
  const hydrated = useRef(false)
  const prevSnap = useRef<Snapshot | null>(null)
  const lastScheduleSnap = useRef<ReturnType<typeof sliceRefs> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null)
  // In-flight guard for the shared reconcile (mount warm-start, reconnect, PTR).
  // With cache-first the UI is interactive during the background pull, so this
  // replaces the old `dataReady=false` gate as the "don't double-diff" lock.
  const reconciling = useRef(false)
  const runAgain = useRef(false)
  // The first (cold) pull, while it runs: a reconcile asked for meanwhile waits for it instead of pulling everything again.
  const coldPull = useRef<Promise<unknown> | null>(null)

  useEffect(() => {
    hydrated.current = false
    prevSnap.current = null
    lastScheduleSnap.current = null
    // Fresh session: clear any suspend flag left behind by a previous
    // sign-out so this user's edits start flowing to the server again.
    syncSuspended = false
    // Last line of defence: a cache owned by another account is wiped, never merged or pushed under this user.
    if (ownedByAnother(userId)) {
      syncSuspended = true
      clearBudgetData()
      syncSuspended = false
    }
    if (!supabaseRef.current) supabaseRef.current = createClient()
    const supabase = supabaseRef.current

    let cancelled = false
    async function pull() {
      // On native the OS status lands after mount; deciding earlier reads a stale "online" and fails in airplane mode.
      // L1-B: the store is persisted on a debounce, so a reload right after a delete can boot on a copy that still has the row.
      if (useFinanceStore.getState().profile.id === userId) {
        const stale = dropDeleted(useFinanceStore.getState(), readPendingDeletes(userId))
        if (stale) fromServer(() => useFinanceStore.setState(stale))
      }
      await networkReady
      if (cancelled) return
      // Warm cache-first path: this user's data is already persisted in
      // localStorage, so render it instantly and reconcile in the background.
      // The reconcile goes through `syncFinanceNow()` (flush → pull → re-baseline)
      // — flush-first is mandatory: it commits any pending delete/settings edit
      // BEFORE pullAll reads, so the tombstone-less server snapshot can't
      // resurrect a locally-deleted row and the server settings can't revert a
      // local toggle. Requires the network; the offline case falls through to
      // the offline fast-path below.
      if (isOnline() && useFinanceStore.getState().profile.id === userId) {
        // The cache is not the server: unsent edits from last time are still in it. Mark those rows so the reconcile below pushes them.
        prevSnap.current = baselineForBoot(userId, snapshot(useFinanceStore.getState()))
        lastScheduleSnap.current = sliceRefs(useFinanceStore.getState())
        hydrated.current = true
        lastPulledUserId = userId
        // Mark the slices hydrated for pages that wait on them.
        for (const slice of ['expenses','income','incomeEvents','debts','goals','savings','subscriptions','budget']) {
          markHydrated(userId, slice)
        }
        useFinanceStore.getState().setDataReady(true)
        void ensureMarketDataFresh().catch(() => { /* cached rates remain */ })
        // Defer one tick so the sibling effect has assigned `pendingSync`.
        setTimeout(() => {
          void syncFinanceNow().catch((e) => console.error('[finance sync] warm reconcile failed', e))
        }, 0)
        return
      }
      if (lastPulledUserId !== userId) useFinanceStore.getState().setDataReady(false)
      lastPulledUserId = userId
      // Offline fast-path: the persisted store IS the data — don't make the
      // user wait on a pull that cannot succeed (it would drag the splash to
      // its 8 s ceiling). Baseline the flush snapshots from the cache so
      // offline edits diff correctly, and let the reconnect trigger run the
      // real sync in the background once the network returns.
      if (!isOnline()) {
        prevSnap.current = baselineForBoot(userId, snapshot(useFinanceStore.getState()))
        lastScheduleSnap.current = sliceRefs(useFinanceStore.getState())
        hydrated.current = true
        useFinanceStore.getState().setDataReady(true)
        return
      }
      // ponytail: start market fetch immediately so it overlaps with pullAll instead of running after
      const marketPromise = Promise.race([
        ensureMarketDataFresh(),
        new Promise<void>((r) => setTimeout(r, 3500)),
      ])
      let pulled = false
      let incoming: Expense[] = []
      let heldServerLanguage: AppSettings['language'] | undefined
      try {
        // Pull before flipping dataReady, even on a warm start: lifting the splash on cached numbers and then
        // merging server rows visibly changes the dashboard totals. The pull is one small delta request.
        const first = runFullSync(supabase, userId, null, () => !cancelled)
        coldPull.current = first.catch(() => undefined)
        const result = await first
        incoming = result.incoming
        heldServerLanguage = result.heldServerLanguage
        pulled = true
      } catch (e) {
        console.error('[finance sync] pull failed', e)
      } finally {
        coldPull.current = null
        // Await the market fetch started above — by now it's been running in
        // parallel with pullAll so it's likely already done or nearly done.
        try { await marketPromise } catch { /* keep cached/default rates */ }
        // A failed pull leaves no trustworthy baseline: keep it empty so the first flush sends local state.
        prevSnap.current = baselineAfterFlush(null, snapshot(useFinanceStore.getState()), pulled)
        // The sign-in language pick was kept over the server default: the server still holds the default, so the diff sends the pick.
        if (heldServerLanguage && prevSnap.current) prevSnap.current = { ...prevSnap.current, settings: { ...prevSnap.current.settings, language: heldServerLanguage } }
        persistBaseline(userId, prevSnap.current)
        lastScheduleSnap.current = sliceRefs(useFinanceStore.getState())
        hydrated.current = true
        dropAdoptedLogged(incoming)
        useFinanceStore.getState().setDataReady(true)
        // This baseline is the live store, which no longer holds a pending-deleted row: only the set sends that delete.
        if (pulled && (heldServerLanguage || hasPendingDeletes(readPendingDeletes(userId)))) void flushFinanceNow()
      }
    }

    void pull()

    return () => {
      cancelled = true
      if (timer.current) clearTimeout(timer.current)
    }
  }, [userId])

  useEffect(() => {
    if (!supabaseRef.current) supabaseRef.current = createClient()
    const supabase = supabaseRef.current

    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let retryAttempt = 0
    const scheduleRetry = () => {
      if (retryTimer) return
      const delay = flushRetryDelay(retryAttempt)
      if (!isOnline()) return
      retryAttempt++
      retryTimer = setTimeout(() => {
        retryTimer = null
        void flush()
      }, delay)
    }

    // What a flush sent when the server skipped some of it (its copy was newer): checked after the pull that follows.
    let skippedSent: SentRows | null = null
    // Rows the server set aside in the last flush: they stay out of every baseline until a flush gets them through.
    let parkedNow: readonly ParkedRow[] = []

    const flushOnce = async (askedBeforeSuspend = false): Promise<boolean> => {
      if (!hydrated.current) return true
      // Offline: don't attempt a doomed flush that would raise the sync-failure
      // banner. prevSnap doesn't advance, so the reconnect flush (or the next
      // online mutation) sends exactly this diff. S-1: it reports "not sent", so no caller treats it as delivered.
      if (!isOnline()) return false
      // A stale debounce timer can fire after suspendFinanceSync() is called
      // during sign-out. At that point the store has already been reset to
      // empty defaults, and flushing would soft-delete all server-side data.
      // The one exception: a flush asked for before the suspension (sign-out's final flush) that had to queue behind a
      // running one. Sign-out waits for it before wiping; after a wipe the profile check below stops it.
      if (syncSuspended && !askedBeforeSuspend) return true
      if (useFinanceStore.getState().profile.id === 'local') return true
      // Never push rows to the server under a different user than the cache owner.
      if (ownedByAnother(userId)) return true
      // The server wants the second factor: sending now would only be refused. Nothing is dropped
      // (prevSnap does not advance); the challenge resumes the sync when passed.
      if (isSecondFactorBlocked()) return false
      if (timer.current) {
        clearTimeout(timer.current)
        timer.current = null
      }

      const next = snapshot(useFinanceStore.getState())
      const prev = prevSnap.current ?? emptySnapshot()
      const deletes = readPendingDeletes(userId)

      try {
        const result = await flushDiff(supabase, userId, prev, next, deletes)
        // Always feed the result (empty on success, non-empty on
        // error) into the failures store — a successful flush
        // clears any previously-displayed banner.
        useSyncFailures.getState().recordFailures(result.anyError ? result.errors : [])
        useSyncFailures.getState().recordSetAside(result.parked ?? [])
        if (!result.anyError) parkedNow = result.parked ?? []
        const adopted = new Set(result.adoptedPaydays ?? [])
        if (adopted.size > 0) {
          // Another device's row won the payday: drop our duplicate; the next pull brings the live one.
          fromServer(() => useFinanceStore.setState((s) => ({ incomeEvents: s.incomeEvents.filter((e) => !adopted.has(e.id)) })))
        }
        if (!result.anyError) {
          // The deletes this flush carried are on the server now; one made or redone meanwhile stays for the next flush.
          if (hasPendingDeletes(deletes)) ackSentDeletes(userId, deletes)
          if (result.profileSent) profileFlushes++
          // Rows the server refused on their own merit stay "unsent" in the baseline; everything else is delivered.
          const delivered = adopted.size > 0 ? { ...next, incomeEvents: next.incomeEvents.filter((e) => !adopted.has(e.id)) } : next
          prevSnap.current = holdParkedBack(delivered, prev, result.parked ?? [])
          persistBaseline(userId, prevSnap.current)
          retryAttempt = 0
          // The server skipped writes (its copy was newer): pull so this device converges on the newer edit.
          if (result.skippedWrites) skippedSent = sentRows(prev, next)
          if (result.skippedWrites) void pendingSync?.().catch((e) => console.error('[finance sync] stale-write re-pull failed', e))
        } else {
          console.error('[finance sync] per-table flush errors:', result.errors)
          scheduleRetry()
        }
        return !result.anyError
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e)
        useSyncFailures
          .getState()
          .recordFailures([`sync.flush: ${message.slice(0, 200)}`])
        console.error('[finance sync] flush threw', e)
        scheduleRetry()
        return false
      }
    }

    // One flush in flight: overlapping full-row profile upserts could land out of order and leave the older one on the
    // server. A call that arrives meanwhile makes the running flush go once more, from a fresh snapshot.
    let flushing: Promise<boolean> | null = null
    let flushAgain = false
    let queuedBeforeSuspend = false
    const flush = (): Promise<boolean> => {
      if (flushing) {
        flushAgain = true
        if (!syncSuspended) queuedBeforeSuspend = true
        return flushing
      }
      flushing = (async () => {
        let sent = await flushOnce()
        while (flushAgain) {
          flushAgain = false
          const asked = queuedBeforeSuspend
          queuedBeforeSuspend = false
          sent = await flushOnce(asked)
        }
        return sent
      })().finally(() => { flushing = null })
      return flushing
    }

    let disposed = false
    const stillCurrent = () => !disposed
    /** Unsent edits exist when a tracked slice differs from the baseline (by content: S-1 baselines are rebuilt, not the store's own arrays). */
    const hasUnsent = () => {
      const base = prevSnap.current as Record<string, unknown> | null
      const now = useFinanceStore.getState() as unknown as Record<string, unknown>
      return !base || hasPendingDeletes(readPendingDeletes(userId)) || TRACKED_SLICES.some((k) => now[k] !== base[k] && !deepEqual(now[k], base[k]))
    }

    // The device refused a save: push what is unsent now, so the server holds it if the app is closed before space frees up.
    const onQuota = () => {
      clearSyncCursors()
      void flush()
    }
    window.addEventListener(STORAGE_QUOTA_EVENT, onQuota)

    // Expose for imperative callers (signOut). Before hydration the store holds nothing of this user's to lose.
    const flushAcked = async () => (await flush()) && (!hydrated.current || !hasUnsent())
    pendingFlush = flushAcked
    const stopResume = onSecondFactorResolved(() => {
      retryAttempt = 0
      void pendingSync?.().catch((e) => console.error('[finance sync] resume after second factor failed', e))
    })

    // Expose full-sync for pull-to-refresh and the reconnect trigger. Flush
    // FIRST, then pull: running them concurrently let pullAll read the server
    // before the flush's soft-deletes/updates committed, and the tombstone-less
    // union merge then resurrected offline deletes and reverted offline
    // singleton edits (the re-baseline made it permanent). Two serial hops is
    // the price of correctness after offline edits.
    // Re-baseline the flush snapshots afterwards so merged server rows aren't
    // seen as fresh local writes.
    pendingSync = async () => {
      // Single in-flight reconcile — mount warm-start, reconnect, PTR and nudges all funnel here; overlapping runs
      // would diff against a shifting baseline. A request that arrives mid-run (a nudge for a message saved after
      // this pull started) is not dropped: it makes the run go once more.
      if (reconciling.current) {
        runAgain.current = true
        return
      }
      reconciling.current = true
      try {
        for (let pass = 0; pass < 3; pass++) {
          runAgain.current = false
          if (coldPull.current) await coldPull.current
          // An account reset elsewhere must be seen before the flush, or the upsert writes this device's stale edits back.
          if (hasUnsent() && (await wipeIfReset(supabase, userId))) {
            prevSnap.current = snapshot(useFinanceStore.getState())
            parkedNow = []
          }
          const flushed = await flush()
          const beforePull = skippedSent ? snapshot(useFinanceStore.getState()) : null
          const { incoming, serverBaseline } = await runFullSync(supabase, userId, prevSnap.current, stillCurrent)
          // Newest edit wins: tell the device whose edit was the older one (not for rows it changed or deleted itself since).
          if (skippedSent && beforePull && countReplaced(skippedSent, snapshot(useFinanceStore.getState()), beforePull) > 0) {
            useSyncFailures.getState().setNotice('editReplaced')
          }
          skippedSent = null
          // S-1: the new baseline is what the server holds (the delivered baseline plus the pulled rows), never the live
          // store: an edit made while the pull was in flight stays unsent and goes out with the next flush.
          prevSnap.current = serverBaseline ?? baselineAfterFlush(prevSnap.current, snapshot(useFinanceStore.getState()), flushed, parkedNow)
          persistBaseline(userId, prevSnap.current)
          lastScheduleSnap.current = sliceRefs(useFinanceStore.getState())
          dropAdoptedLogged(incoming)
          if (!runAgain.current) break
        }
      } finally {
        reconciling.current = false
      }
    }

    // Edits to lists whose actions do not stamp `updatedAt` are stamped here, before the flush (a later subscriber) reads them.
    const stopStamping = useFinanceStore.subscribe((state, prevState) => {
      const patch = stampEdits(prevState, state, new Date().toISOString())
      if (patch) useFinanceStore.setState(patch)
    })
    // L1-B: every row the user removes from a synced list is remembered until the server has the delete. Rows the server
    // removed, a reset, a sign-out wipe and another account's store are not the user's deletes.
    const stopTrackingDeletes = useFinanceStore.subscribe((state, prevState) => {
      if (applyingServer || syncSuspended || state.profile.id !== userId || prevState.profile.id !== userId) return
      const next = trackDeletes(readPendingDeletes(userId), prevState, state, new Date().toISOString())
      if (next) writePendingDeletes(userId, next)
    })
    const unsub = useFinanceStore.subscribe(() => {
      if (!hydrated.current) return
      // Sign-out in progress: the store is being reset to defaults. Ignore
      // every ping until the next mount — otherwise we'd overwrite the
      // user's saved settings / profile on the server with defaults.
      if (syncSuspended) return
      const next = sliceRefs(useFinanceStore.getState())
      const prev = lastScheduleSnap.current
      if (prev && sliceRefsEqual(prev, next)) {
        // Store changed but not in a tracked slice (e.g. FX-rate tick). Do
        // not touch the debounce timer — that would starve user writes.
        return
      }
      const instantDirty = !prev || anyInstantSliceChanged(prev, next)
      lastScheduleSnap.current = next
      if (timer.current) {
        clearTimeout(timer.current)
        timer.current = null
      }
      if (instantDirty) {
        // Singleton toggle (theme / currency / …) — flush now.
        // The in-flight promise settles before any visible reload, so the DB
        // is always at least as fresh as the UI for these fields.
        void flush()
        return
      }
      timer.current = setTimeout(() => {
        void flush()
      }, DEBOUNCE_MS)
    })

    // Force-flush when the tab is about to be hidden / unloaded. Covers
    // desktop reload, mobile background, iOS app-switch. `visibilitychange`
    // fires BEFORE unload so fetches have a chance to complete.
    const onHide = () => {
      flushPendingFingerprints()
      if (timer.current) {
        clearTimeout(timer.current)
        timer.current = null
        void flush()
      }
    }
    // Resume: reconcile with the server so stale cached data (or a
    // transaction that landed while backgrounded) shows up immediately
    // instead of waiting for a manual pull-to-refresh. `pendingSync`'s own
    // `reconciling` lock keeps this from overlapping the mount warm-start.
    let lastResumeSync = 0
    const onShow = () => {
      if (syncSuspended || !hydrated.current) return
      const now = Date.now()
      if (now - lastResumeSync < RESUME_THROTTLE_MS) return
      lastResumeSync = now
      void pendingSync?.().catch((e) => console.error('[finance sync] resume reconcile failed', e))
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide()
      else onShow()
    }
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onVisibility)

    // Native resume: `visibilitychange` isn't reliable across every backgrounding
    // path on Capacitor (see AppShell's SMS resume listener), so also hook the
    // native app-state event directly.
    let cancelledListeners = false
    let removeAppStateListener: (() => void) | null = null
    void (async () => {
      try {
        const { Capacitor } = await import('@capacitor/core')
        if (!Capacitor.isNativePlatform()) return
        const { App } = await import('@capacitor/app')
        const handle = await App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) onShow()
        })
        if (cancelledListeners) void handle.remove()
        else removeAppStateListener = () => { void handle.remove() }
      } catch { /* web build without @capacitor/app — ignore */ }
    })()

    // Reconnect trigger: when the device comes back online, push queued local
    // edits + pull server truth (same parallel path as pull-to-refresh), then
    // replay any SMS the native bridge queued while offline. Debounced 2 s so
    // a flapping connection doesn't stampede the server, plus up to 3 s of jitter (reconnectDelay). Never touches
    // dataReady — rows merge in place with no loading state.
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    const unsubNet = subscribeNetwork((online) => {
      if (!online) {
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null }
        return
      }
      if (reconnectTimer) clearTimeout(reconnectTimer)
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        void (async () => {
          if (syncSuspended || !hydrated.current) return
          void ensureMarketDataFresh().catch(() => { /* cached rates remain */ })
          try {
            await pendingSync?.()
          } catch (e) {
            console.error('[finance sync] reconnect sync failed', e)
          }
          try {
            const { data } = await supabase.auth.getSession()
            const token = data.session?.access_token
            const uid = data.session?.user?.id
            if (token && uid) {
              const { drainAndSubmitPendingSms } = await import('@/lib/native/smsTracker')
              await drainAndSubmitPendingSms(token, uid)
            }
          } catch { /* next app open drains */ }
        })()
      }, reconnectDelay())
    })

    return () => {
      disposed = true
      stopResume()
      unsub()
      stopStamping()
      stopTrackingDeletes()
      unsubNet()
      if (reconnectTimer) clearTimeout(reconnectTimer)
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener(STORAGE_QUOTA_EVENT, onQuota)
      document.removeEventListener('visibilitychange', onVisibility)
      cancelledListeners = true
      removeAppStateListener?.()
      if (timer.current) clearTimeout(timer.current)
      if (retryTimer) clearTimeout(retryTimer)
      cancelDeltaRetry()
      if (pendingFlush === flushAcked) pendingFlush = null
      pendingSync = null
    }
  }, [userId])

  return null
}

function ownedByAnother(userId: string): boolean {
  return (
    cacheOwnerMismatch(useFinanceStore.getState().profile.id, userId) ||
    cacheOwnerMismatch(useSettingsStore.getState().serverSyncedFor, userId)
  )
}

/**
 * Bring the store up to date with the server and merge. Shared by the mount hydrate and the imperative
 * `syncFinanceNow()` (pull-to-refresh, resume, nudges). One request: the rows that changed since this device last
 * caught up (everything, on a first pull). If the delta call fails for any reason the proven full pull takes over,
 * so sync never depends on the new path. Does NOT touch `dataReady` — callers own the loading affordance.
 */
/**
 * What a pull brought in. `serverBaseline` is the delivered baseline with the server's rows folded in (S-1): what the
 * server holds now, as far as this device knows. Null when there is no delivered baseline to fold into (cold pull).
 */
interface PullResult {
  incoming: Expense[]
  serverBaseline: Snapshot | null
  /** The language the server still holds when this pull kept the sign-in pick over it: the baseline carries this one so the pick is sent. */
  heldServerLanguage?: AppSettings['language']
}

async function runFullSync(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  delivered: Snapshot | null,
  stillCurrent: () => boolean = () => true,
): Promise<PullResult> {
  pullsInFlight++
  try {
    return await pullAndMerge(supabase, userId, delivered, stillCurrent)
  } finally {
    if (--pullsInFlight === 0) {
      // Signed out meanwhile: the wipe already forgot them.
      if (!syncSuspended) for (const sent of heldAcks) writePendingDeletes(userId, ackDeletes(readPendingDeletes(userId), sent))
      heldAcks.length = 0
    }
  }
}

async function pullAndMerge(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  delivered: Snapshot | null,
  stillCurrent: () => boolean,
): Promise<PullResult> {
  // Sign-out (or a new mount) while a request was in flight: its answer must not be written back into a wiped store.
  const stale = () => syncSuspended || !stillCurrent()
  // A cursor only means something next to a store that holds this account's data.
  const hasLocalCopy = useFinanceStore.getState().profile.id === userId
  const since = hasLocalCopy ? readSyncCursor(userId, storeVersion()) : null
  const profileFlushesAtStart = profileFlushes
  try {
    // One cheap probe first: when nothing changed since the last pull, skip the full pull (any doubt answers "changed").
    if (since && !(await hasChangesSince(supabase, since))) {
      if (!stale()) useSettingsStore.getState().markServerSynced(userId)
      recordDeltaSuccess()
      return { incoming: [], serverBaseline: delivered }
    }
    const delta = await pullDelta(supabase, since)
    if (!delta || stale()) return { incoming: [], serverBaseline: null }
    // The account was reset elsewhere: our copy is stale, and merging it would bring the erased data back.
    if (delta.profile && wipeOnReset(userId, delta.profile.extras.dataResetAt ?? null)) return runFullSync(supabase, userId, null, stillCurrent)
    // Re-snapshot right before the merge so edits made during the round-trip aren't clobbered.
    // An Undo made here that a later delete elsewhere has beaten: the row goes away again, so say why.
    const deleted = [delta.expenses, delta.incomeSources, delta.incomeEvents, delta.debtPayments, delta.debts, delta.subscriptions, delta.recurringExpenses,
      delta.recurringDebtPayments, delta.savingsAccounts, delta.savingsTransactions, delta.recurringSavingsDeposits, delta.investmentHoldings, delta.goals,
      delta.paymentMethods].flatMap((l) => l?.deletedIds ?? [])
    if (deleted.length > 0 && refusedUndos(deleted).length > 0) useSyncFailures.getState().setNotice('undoRefused')
    const localNow = snapshot(useFinanceStore.getState())
    const heldServerLanguage = preAuthLanguageToKeep(localNow, delta.settings, delivered) && delta.settings ? delta.settings.language : undefined
    const merged = applyDelta(localNow, delta, delivered, deletedIdsOf(readPendingDeletes(userId)), profileFlushes !== profileFlushesAtStart)
    applyMerged(merged, userId)
    // A cursor ahead of the stored copy would skip rows after a restart: while saves are being refused, the next pull stays a full one.
    if (hasUnpersistedWrites()) clearSyncCursors()
    else writeSyncCursor(userId, storeVersion(), delta.cursor)
    useSettingsStore.getState().markServerSynced(userId)
    recordDeltaSuccess()
    return { incoming: delta.expenses.upserts, serverBaseline: delivered ? applyDelta(delivered, delta, delivered) : null, heldServerLanguage }
  } catch (e) {
    if (stale()) return { incoming: [], serverBaseline: null }
    const retryIn = since ? recordDeltaFailure() : null
    if (retryIn !== null) {
      console.warn('[finance sync] delta pull failed, retrying', e)
      scheduleDeltaRetry(retryIn)
      return { incoming: [], serverBaseline: null }
    }
    console.warn('[finance sync] delta pull failed repeatedly, using the full pull', e)
    clearSyncCursors()
    return runLegacyFullSync(supabase, userId, stale)
  }
}

/** Honours a reset stamp from the server: true when the local copy was stale and has been wiped. */
function wipeOnReset(userId: string, at: string | null): boolean {
  const verdict = decideReset(readResetSeen(userId), at)
  if (verdict !== 'none') writeResetSeen(userId, at)
  if (verdict !== 'wipe') return false
  clearPendingDeletes()
  fromServer(() => useFinanceStore.getState().reset())
  useSettingsStore.getState().reset()
  clearSyncCursors()
  clearNetWorthStamps()
  void clearSmsQueueAfterReset(userId, at)
  return true
}

/** One primary-key read of the account's reset stamp. A failed read counts as "no reset", so it never blocks a flush. */
async function wipeIfReset(supabase: ReturnType<typeof createClient>, userId: string): Promise<boolean> {
  try {
    const { data: stamp } = await supabase.from('profiles').select('data_reset_at').eq('id', userId).maybeSingle()
    return wipeOnReset(userId, stamp?.data_reset_at ?? null)
  } catch {
    return false
  }
}

/** The persisted store's schema version: a migration that rewrites local data must also restart the cursor. */
function storeVersion(): number {
  return useFinanceStore.persist.getOptions().version ?? 0
}

function clearSmsQueueAfterReset(userId: string, resetAt: string | null): Promise<void> {
  return import('@/lib/native/smsTracker').then((m) => m.clearPendingSmsQueue(userId, resetAt)).catch(() => undefined)
}

async function runLegacyFullSync(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  stale: () => boolean = () => false,
): Promise<PullResult> {
  // The fallback path must honour a reset too, or it would merge the stale local copy back in.
  const { data: stamp } = await supabase.from('profiles').select('data_reset_at').eq('id', userId).maybeSingle()
  if (stale()) return { incoming: [], serverBaseline: null }
  wipeOnReset(userId, stamp?.data_reset_at ?? null)
  const server = await pullAll(supabase, userId)
  if (!server || stale()) return { incoming: [], serverBaseline: null }
  const localNow = snapshot(useFinanceStore.getState())
  const heldServerLanguage = preAuthLanguageToKeep(localNow, server.settings) ? server.settings.language : undefined
  applyMerged(mergeSnapshots(localNow, server, deletedIdsOf(readPendingDeletes(userId))), userId)
  useSettingsStore.getState().markServerSynced(userId)
  // A full pull IS the server's copy.
  return { incoming: server.expenses, serverBaseline: server, heldServerLanguage }
}

/**
 * An app-logged subscription charge that a bank-message charge replaces is deleted through the store's normal action, after
 * the baseline is set, so the next diff tombstones it on the server exactly like a user's delete.
 */
function dropAdoptedLogged(incoming: readonly Expense[]): void {
  if (incoming.length === 0) return
  const { expenses, deleteExpense } = useFinanceStore.getState()
  for (const id of adoptedLoggedIds(expenses, incoming)) deleteExpense(id)
}

function applyMerged(merged: Snapshot, userId: string): void {
  fromServer(() => useFinanceStore.setState({
    profile: merged.profile,
    settings: merged.settings,
    financialGoalsNotes: merged.financialGoalsNotes,
    activeBudgetPlanId: merged.activeBudgetPlanId,
    paymentMethods: merged.paymentMethods,
    incomeSources: merged.incomeSources,
    incomeEvents: merged.incomeEvents,
    expenses: merged.expenses,
    receipts: merged.receipts,
    recurringExpenses: merged.recurringExpenses,
    subscriptions: merged.subscriptions,
    debts: merged.debts,
    debtPayments: merged.debtPayments,
    recurringDebtPayments: merged.recurringDebtPayments,
    savingsAccounts: merged.savingsAccounts,
    investmentHoldings: merged.investmentHoldings,
    savingsTransactions: merged.savingsTransactions,
    recurringSavingsDeposits: merged.recurringSavingsDeposits,
    goals: merged.goals,
    budgetPlans: merged.budgetPlans,
    budgetPlanActivations: merged.budgetPlanActivations,
    buddgyMemories: merged.buddgyMemories,
    accountAdjustments: merged.accountAdjustments,
    plannerAnswers: merged.plannerAnswers,
  }))
  // Apply the server theme synchronously so the <html> class is already
  // correct before the loading splash is removed.
  applyTheme(merged.settings.theme)
  // Mark all slices as hydrated so per-page hooks skip redundant fetches.
  for (const slice of ['expenses','income','incomeEvents','debts','goals','savings','subscriptions','budget']) {
    markHydrated(userId, slice)
  }
  markPulled(userId)
}

// ─── Slice-change detection ──────────────────────────────────────────────

/** Grab the object reference for every tracked slice. Zustand mutates by
 *  producing a new reference, so `===` on these is sufficient to know if
 *  the data changed. */
function sliceRefs(state: ReturnType<typeof useFinanceStore.getState>) {
  const out: Record<string, unknown> = {}
  for (const key of TRACKED_SLICES) out[key] = state[key]
  return out as Record<TrackedSliceKey, unknown>
}

function sliceRefsEqual(
  a: Record<TrackedSliceKey, unknown>,
  b: Record<TrackedSliceKey, unknown>,
): boolean {
  for (const key of TRACKED_SLICES) {
    if (a[key] !== b[key]) return false
  }
  return true
}

function anyInstantSliceChanged(
  prev: Record<TrackedSliceKey, unknown>,
  next: Record<TrackedSliceKey, unknown>,
): boolean {
  for (const key of INSTANT_SLICE_KEYS) {
    if (prev[key] !== next[key]) return true
  }
  return false
}
