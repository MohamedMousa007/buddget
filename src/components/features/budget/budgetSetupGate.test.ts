import { beforeEach, describe, expect, it } from 'vitest'
import { BUDGET_SETUP_STALL_MS, budgetSetupGate } from './budgetSetupGate'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'

/** The gate's inputs, read from the real stores the same way page.tsx selects them. */
const gate = (userId: string | null, waitedTooLong: boolean) =>
  budgetSetupGate({
    synced: !userId || useSettingsStore.getState().serverSyncedFor === userId,
    loaded: useFinanceStore.getState().dataReady,
    hasPlans: useFinanceStore.getState().budgetPlans.length > 0,
    waitedTooLong,
  })

describe('budget page gate against the real stores', () => {
  beforeEach(() => {
    useFinanceStore.setState({ budgetPlans: [], dataReady: false })
    useSettingsStore.setState({ serverSyncedFor: null })
  })

  it('a failed pull or offline boot sets dataReady but never serverSyncedFor: waiting, then stalled, never ready', () => {
    // SupabaseFinanceSync: the failed-pull `finally`, the offline fast path and an unanswered warm reconcile all call setDataReady(true) only.
    useFinanceStore.getState().setDataReady(true)
    expect(useSettingsStore.getState().serverSyncedFor).toBeNull()
    expect(gate('u1', false)).toBe('loading')
    expect(gate('u1', true)).toBe('stalled')
  })

  it('is ready as soon as the pull has answered, whatever the timer says', () => {
    useFinanceStore.getState().setDataReady(true)
    useSettingsStore.getState().markServerSynced('u1')
    expect(gate('u1', false)).toBe('ready')
    expect(gate('u1', true)).toBe('ready')
    expect(BUDGET_SETUP_STALL_MS).toBeGreaterThanOrEqual(5000)
  })

  it('a pull for another account does not count', () => {
    useFinanceStore.getState().setDataReady(true)
    useSettingsStore.getState().markServerSynced('someone-else')
    expect(gate('u1', true)).toBe('stalled')
  })

  it('cached plans are shown without waiting', () => {
    useFinanceStore.setState({ budgetPlans: [{ id: 'p' }] as never })
    expect(gate('u1', false)).toBe('ready')
  })

  it('a store that never hydrates also ends in the stalled state', () => {
    expect(gate('u1', true)).toBe('stalled')
  })
})
