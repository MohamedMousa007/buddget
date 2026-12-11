import { describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import BudgetSetupPage from './page'

const state = vi.hoisted(() => ({ user: { id: 'u1' } as { id: string } | null, dataReady: false, serverSyncedFor: null as string | null, budgetPlans: [] as unknown[] }))
vi.mock('@/components/auth/AuthProvider', () => ({ useAuth: () => ({ user: state.user }) }))
vi.mock('@/lib/i18n', () => ({ useT: () => ({ common: { tryAgain: 'Try again', loadStalled: 'stalled' } }) }))
vi.mock('@/components/sync/SupabaseFinanceSync', () => ({ syncFinanceNow: () => Promise.resolve() }))
vi.mock('@/lib/store/useFinanceStore', () => ({ useFinanceStore: (pick: (s: typeof state) => unknown) => pick(state) }))
vi.mock('@/lib/store/useSettingsStore', () => ({ useSettingsStore: (pick: (s: typeof state) => unknown) => pick(state) }))
// `ready` false is the skeleton; `ready` true with no plans is the create-a-budget chooser.
vi.mock('@/components/features/budget/BudgetPlanPage', () => ({ BudgetPlanPage: ({ ready }: { ready: boolean }) => (ready ? 'page' : 'loading') }))

const shown = (over: Partial<typeof state>) => {
  Object.assign(state, { user: { id: 'u1' }, dataReady: false, serverSyncedFor: null, budgetPlans: [] }, over)
  return renderToStaticMarkup(h(BudgetSetupPage))
}

describe('budget page before the plans are known', () => {
  it('keeps loading while the store is not ready', () => {
    expect(shown({})).toBe('loading')
  })

  it('keeps loading when the store is ready but no pull for this account has succeeded', () => {
    expect(shown({ dataReady: true })).toBe('loading')
    expect(shown({ dataReady: true, serverSyncedFor: 'someone-else' })).toBe('loading')
  })

  it('offers to create one once the server has confirmed there are none', () => {
    expect(shown({ dataReady: true, serverSyncedFor: 'u1' })).toBe('page')
  })

  it('shows the plans it already has, synced or not', () => {
    expect(shown({ budgetPlans: [{}] })).toBe('page')
  })

  it('has nothing to wait for without a signed-in account', () => {
    expect(shown({ user: null, dataReady: true })).toBe('page')
  })
})
