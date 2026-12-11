import { describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'

// Rendered through the hook runner so the returned element can be inspected: React keeps a view's state across renders
// only while the element type stays the same component.
vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const nav = vi.hoisted(() => ({ path: '/flow' }))
vi.mock('@/lib/navigation/navStore', () => ({ useNavPath: () => nav.path, getNavPath: () => nav.path }))
vi.mock('@/app/(app)/flow/page', () => ({ default: () => null }))
vi.mock('@/app/(app)/settings/page', () => ({ default: () => null }))

import { renderLite } from '@/hooks/__tests__/liteReact'
import { AppViewRouter } from './AppViewRouter'

vi.stubGlobal('window', { scrollTo: () => {} })
vi.stubGlobal('requestIdleCallback', () => 0)
vi.stubGlobal('cancelIdleCallback', () => {})

const viewType = (path: string) => {
  nav.path = path
  const el = renderLite(() => AppViewRouter({ children: null })).result.current as ReactElement<{ children: ReactElement }>
  return el.props.children.type
}

describe('the shell view router keeps a view mounted', () => {
  it('the same path renders the same component every time', () => {
    expect(viewType('/settings')).toBe(viewType('/settings'))
  })
  it('aliases share one component, so Flow never remounts between / and /flow', () => {
    expect(viewType('/')).toBe(viewType('/flow'))
    expect(viewType('/expenses')).toBe(viewType('/flow'))
  })
  it('different views are different components', () => {
    expect(viewType('/settings')).not.toBe(viewType('/flow'))
  })
})
