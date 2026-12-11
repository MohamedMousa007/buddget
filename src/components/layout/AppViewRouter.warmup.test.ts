import { afterEach, describe, expect, it, vi } from 'vitest'

// The warm-up runs from a mount effect, so the router is driven through the hook runner (no DOM in this repo).
vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const nav = vi.hoisted(() => ({ path: '/settings' }))
vi.mock('@/lib/navigation/navStore', () => ({ useNavPath: () => nav.path, getNavPath: () => nav.path }))
vi.mock('@/hooks/useNetworkStatus', () => ({ useNetworkStatus: () => ({ online: true }) }))
/** Which page modules were loaded, in order; `/reports` stands for a chunk that cannot load (offline). */
const loads = vi.hoisted(() => [] as string[])
const page = (name: string) => {
  loads.push(name)
  if (name === 'reports') throw new Error('ChunkLoadError')
  return { default: () => null }
}
vi.mock('@/app/(app)/accounts/page', () => page('accounts'))
vi.mock('@/app/(app)/budget-history/page', () => page('budget-history'))
vi.mock('@/app/(app)/budget-setup/page', () => page('budget-setup'))
vi.mock('@/app/(app)/debts/page', () => page('debts'))
vi.mock('@/app/(app)/flow/page', () => page('flow'))
vi.mock('@/app/(app)/goals/page', () => page('goals'))
vi.mock('@/app/(app)/notifications/page', () => page('notifications'))
vi.mock('@/app/(app)/paydays/page', () => page('paydays'))
vi.mock('@/app/(app)/reports/page', () => page('reports'))
vi.mock('@/app/(app)/settings/about/page', () => page('settings/about'))
vi.mock('@/app/(app)/settings/ai/page', () => page('settings/ai'))
vi.mock('@/app/(app)/settings/data/page', () => page('settings/data'))
vi.mock('@/app/(app)/settings/founders/page', () => page('settings/founders'))
vi.mock('@/app/(app)/settings/help/page', () => page('settings/help'))
vi.mock('@/app/(app)/settings/invite/page', () => page('settings/invite'))
vi.mock('@/app/(app)/settings/memory/page', () => page('settings/memory'))
vi.mock('@/app/(app)/settings/notifications/page', () => page('settings/notifications'))
vi.mock('@/app/(app)/settings/page', () => page('settings'))
vi.mock('@/app/(app)/settings/privacy/page', () => page('settings/privacy'))
vi.mock('@/app/(app)/settings/pro/page', () => page('settings/pro'))
vi.mock('@/app/(app)/settings/pro/usage/page', () => page('settings/pro/usage'))
vi.mock('@/app/(app)/settings/profile/page', () => page('settings/profile'))
vi.mock('@/app/(app)/settings/rewards/page', () => page('settings/rewards'))
vi.mock('@/app/(app)/settings/security/page', () => page('settings/security'))
vi.mock('@/app/(app)/settings/sms/page', () => page('settings/sms'))
vi.mock('@/app/(app)/start/page', () => page('start'))
vi.mock('@/app/(app)/subscriptions/page', () => page('subscriptions'))
vi.mock('@/app/(app)/wealth/page', () => page('wealth'))

import { renderLite } from '@/hooks/__tests__/liteReact'
import { AppViewRouter } from './AppViewRouter'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// 3ffd139f: the first view paints alone; the rest load one per idle slice so a later tab switch is a synchronous swap.
describe('the shell views warm up after the first paint', () => {
  it('loads every other view once, one per slice (a timer on iOS, which has no requestIdleCallback), skipping one that fails', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', { scrollTo: () => {}, setTimeout, clearTimeout })
    vi.stubGlobal('requestIdleCallback', undefined)
    renderLite(() => AppViewRouter({ children: null }))
    await vi.advanceTimersByTimeAsync(0)
    // At mount only the view on screen loads; each other view waits for its own slice.
    expect(loads.length).toBe(1)
    await vi.advanceTimersByTimeAsync(100 * 40)
    const distinct = 28
    expect(new Set(loads).size).toBe(distinct)
    // Each page once, the failing one included: it is tried once and skipped, never retried in a loop.
    expect(loads.length).toBe(distinct)
    // The view on screen first, then the bottom-nav tabs: Flow, Accounts, Wealth.
    expect(loads.slice(0, 4)).toEqual(['settings', 'flow', 'accounts', 'wealth'])
    // Nothing keeps running once every view is in or failed.
    expect(vi.getTimerCount()).toBe(0)
  })
})
