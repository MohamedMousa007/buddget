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

// 3ffd139f moved every shell view behind its own loader. A path in SHELL_PATHS with no loader would soft-navigate and
// then render the App Router segment of the page the person came from; a loader outside SHELL_PATHS is never reached.
describe('the lazy view map matches the shell paths', () => {
  it('every shell path renders a view, not the segment', async () => {
    const { SHELL_PATHS } = await import('@/lib/navigation/shellRoutes')
    const withoutView = SHELL_PATHS.filter((p) => {
      nav.path = p
      const el = renderLite(() => AppViewRouter({ children: 'segment' })).result.current as ReactElement<{ children: unknown }>
      return el.props.children === 'segment'
    })
    expect(withoutView).toEqual([])
  })

  it('every view key is a shell path and every loader points at a page with a default export', async () => {
    const { readFileSync, existsSync } = await import('node:fs')
    const { isShellPath } = await import('@/lib/navigation/shellRoutes')
    const src = readFileSync(new URL('./AppViewRouter.tsx', import.meta.url), 'utf8')
    const map = src.slice(src.indexOf('const VIEW_LOADERS'), src.indexOf('\n}', src.indexOf('const VIEW_LOADERS')))
    const keys = [...map.matchAll(/^\s+'([^']+)':/gm)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(30)
    expect(keys.filter((k) => !isShellPath(k))).toEqual([])
    const pages = [...src.matchAll(/import\('@\/app\/([^']+)'\)/g)].map((m) => m[1])
    const broken = pages.filter((p) => {
      const file = ['.tsx', '.ts'].map((ext) => new URL(`../../app/${p}${ext}`, import.meta.url)).find((u) => existsSync(u))
      return !file || !/export default /.test(readFileSync(file, 'utf8'))
    })
    expect(pages.length).toBeGreaterThan(25)
    expect(broken).toEqual([])
  })
})
