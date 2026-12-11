import { describe, expect, it, vi } from 'vitest'
import { Suspense, createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const nav = vi.hoisted(() => ({ path: '/flow' }))
vi.mock('@/lib/navigation/navStore', () => ({ useNavPath: () => nav.path, getNavPath: () => nav.path }))
vi.mock('@/app/(app)/flow/page', () => ({ default: () => createElement('p', null, 'flow view') }))
vi.mock('@/app/(app)/settings/page', () => ({ default: () => createElement('p', null, 'settings view') }))

import { AppViewRouter, preloadView } from './AppViewRouter'
import { createViewRegistry, type ViewLoader } from './viewRegistry'

const render = (path: string) => {
  nav.path = path
  return renderToStaticMarkup(createElement(AppViewRouter, null, createElement('p', null, 'segment')))
}

describe('the shell view router', () => {
  it('renders the current view synchronously once its chunk is in, for the path and its aliases', async () => {
    await preloadView('/flow')
    expect(render('/flow')).toBe('<p>flow view</p>')
    expect(render('/')).toBe('<p>flow view</p>')
    expect(render('/expenses')).toBe('<p>flow view</p>')
  })
  it('swaps to another loaded view and back, one view at a time', async () => {
    await preloadView('/settings')
    expect(render('/settings')).toBe('<p>settings view</p>')
    expect(render('/flow')).toBe('<p>flow view</p>')
  })
  it('renders the App Router segment for a path outside the shell', () => {
    expect(render('/legal/terms')).toBe('<p>segment</p>')
  })
})

describe('the view registry', () => {
  const View = () => createElement('p', null, 'view')
  const loaderOf = (load: () => Promise<{ default: ComponentType }>) => vi.fn(load) as unknown as ViewLoader & ReturnType<typeof vi.fn>

  it('one component per loader, loaded once however often it is asked for', async () => {
    const registry = createViewRegistry()
    const loader = loaderOf(async () => ({ default: View }))
    expect(registry.viewFor(loader)).toBe(registry.viewFor(loader))
    await Promise.all([registry.preload(loader), registry.preload(loader)])
    expect(loader).toHaveBeenCalledTimes(1)
    expect(registry.isLoaded(loader)).toBe(true)
  })
  it('a view not loaded yet shows the fallback, not an error', () => {
    const registry = createViewRegistry()
    const Lazy = registry.viewFor(loaderOf(() => new Promise(() => {})))
    expect(renderToStaticMarkup(createElement(Suspense, { fallback: 'loading' }, createElement(Lazy)))).toBe('loading')
  })
  it('a chunk that fails to load is retried on the next ask and never reaches the error boundary', async () => {
    const registry = createViewRegistry()
    let fail = true
    const loader = loaderOf(async () => {
      if (fail) throw new Error('ChunkLoadError')
      return { default: View }
    })
    await expect(registry.preload(loader)).rejects.toThrow('ChunkLoadError')
    expect(registry.isLoaded(loader)).toBe(false)
    const Lazy = registry.viewFor(loader)
    const tree = createElement(Suspense, { fallback: 'loading' }, createElement(Lazy))
    expect(renderToStaticMarkup(tree)).toBe('loading')
    await new Promise((r) => setTimeout(r, 0))
    expect(renderToStaticMarkup(tree)).toBe('')
    fail = false
    await registry.preload(loader)
    expect(registry.isLoaded(loader)).toBe(true)
  })
})
