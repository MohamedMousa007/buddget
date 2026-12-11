import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ComponentType, ReactElement } from 'react'

// The retry view and the warm-up run in effects, so they are driven through the hook runner (no DOM in this repo).
vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const net = vi.hoisted(() => {
  let online = true
  const subs = new Set<() => void>()
  return {
    get: () => online,
    set: (v: boolean) => { online = v; subs.forEach((f) => f()) },
    subscribe: (f: () => void) => { subs.add(f); return () => subs.delete(f) },
  }
})
vi.mock('@/hooks/useNetworkStatus', async () => {
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { useNetworkStatus: () => ({ online: hooks.useSyncExternalStore(net.subscribe, net.get) }) }
})

import { cleanupLite, renderLite } from '@/hooks/__tests__/liteReact'
import { createViewRegistry, type ViewLoader } from './viewRegistry'

type LazyView = ComponentType & { _init: (p: unknown) => ComponentType; _payload: unknown }
/** What React.lazy resolves to: the loaded view, or the retry view a failed chunk falls back to. */
async function settle(view: ComponentType): Promise<ComponentType> {
  const lazy = view as LazyView
  try {
    return lazy._init(lazy._payload)
  } catch (pending) {
    await pending
    return lazy._init(lazy._payload)
  }
}
/** Renders the fallback the failed chunk got: ViewRetry -> RetryView, with its effects. */
async function renderFallback(view: ComponentType) {
  const ViewRetry = (await settle(view)) as () => ReactElement<{ loader: ViewLoader }>
  const el = ViewRetry()
  const RetryView = el.type as (p: { loader: ViewLoader }) => ReactElement | null
  return renderLite(() => RetryView(el.props))
}
const flush = () => new Promise<void>((r) => setTimeout(r, 0))

const Page = () => null
const reload = vi.fn()
const session = new Map<string, string>()
const storage = { getItem: (k: string) => session.get(k) ?? null, setItem: (k: string, v: string) => void session.set(k, v) }

beforeEach(() => {
  net.set(true)
  session.clear()
  reload.mockReset()
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('sessionStorage', storage)
  vi.stubGlobal('window', { location: { reload } })
})
afterEach(() => {
  cleanupLite()
  vi.unstubAllGlobals()
})

describe('a shell view whose chunk will not load (3ffd139f)', () => {
  it('offline: shows nothing, never reloads, and loads the view once the connection is back', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    net.set(false)
    let fail = true
    const loader = vi.fn(async () => {
      if (fail) throw new Error('ChunkLoadError')
      return { default: Page }
    })
    const registry = createViewRegistry()
    const h = await renderFallback(registry.viewFor(loader))
    expect(h.result.current).toBeNull()
    expect(loader).toHaveBeenCalledTimes(1)
    expect(reload).not.toHaveBeenCalled()

    fail = false
    vi.stubGlobal('navigator', { onLine: true })
    h.act(() => net.set(true))
    await h.actAsync(flush)
    expect(loader).toHaveBeenCalledTimes(2)
    expect((h.result.current as ReactElement).type).toBe(Page)
    expect(reload).not.toHaveBeenCalled()
  })

  it('online: a stale deploy reloads the page once per tab, not again', async () => {
    const loader = vi.fn(async () => { throw new Error('ChunkLoadError') })
    const registry = createViewRegistry()
    const h = await renderFallback(registry.viewFor(loader))
    await h.actAsync(flush)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(session.get('buddget_view_chunk_reload')).toBe('1')
    expect(h.result.current).toBeNull()
  })

  it('online, after the one reload: the second failure reaches the error boundary instead of a reload loop', async () => {
    session.set('buddget_view_chunk_reload', '1')
    const loader = vi.fn(async () => { throw new Error('ChunkLoadError') })
    const registry = createViewRegistry()
    const h = await renderFallback(registry.viewFor(loader))
    await expect(h.actAsync(flush)).rejects.toThrow('ChunkLoadError')
    expect(reload).not.toHaveBeenCalled()
  })

  it('online, storage unavailable (private mode): the error shows, the page is never reloaded', async () => {
    vi.stubGlobal('sessionStorage', { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } })
    const loader = vi.fn(async () => { throw new Error('ChunkLoadError') })
    const registry = createViewRegistry()
    const h = await renderFallback(registry.viewFor(loader))
    await expect(h.actAsync(flush)).rejects.toThrow('ChunkLoadError')
    expect(reload).not.toHaveBeenCalled()
  })

  it('a view whose chunk is already in resolves at once to the page itself, not the retry view', async () => {
    const loader = vi.fn(async () => ({ default: Page }))
    const registry = createViewRegistry()
    await registry.preload(loader)
    expect(await settle(registry.viewFor(loader))).toBe(Page)
    expect(loader).toHaveBeenCalledTimes(1)
  })
})
