'use client'

import { lazy, useEffect, useState, type ComponentType } from 'react'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'

export type ViewModule = { default: ComponentType }
export type ViewLoader = () => Promise<ViewModule>

const RELOADED_KEY = 'buddget_view_chunk_reload'

/** Settles inside `then`, so React.lazy marks an already-loaded view resolved and renders it with no fallback frame. */
function settled(mod: ViewModule): Promise<ViewModule> {
  return { then: (onFulfilled: (m: ViewModule) => unknown) => onFulfilled(mod) } as unknown as Promise<ViewModule>
}

/** One reload per tab heals a stale deploy (old chunk names gone); a second failure is a real error. */
function reloadOnce(): boolean {
  try {
    if (sessionStorage.getItem(RELOADED_KEY)) return false
    sessionStorage.setItem(RELOADED_KEY, '1')
  } catch {
    return false
  }
  window.location.reload()
  return true
}

/**
 * Shell views load as their own chunks instead of riding in the layout bundle. One lazy component per loader (aliases
 * share it, so Flow never remounts between `/` and `/flow`); once a view's module is in, every render of it is
 * synchronous, the same swap the eager map gave. A chunk that cannot load renders nothing and tries again: on reconnect
 * when offline, by one page reload when online (a deploy replaced the chunk), then through the error boundary.
 */
export function createViewRegistry() {
  const loaded = new Map<ViewLoader, ViewModule>()
  const inflight = new Map<ViewLoader, Promise<ViewModule>>()
  const views = new Map<ViewLoader, ComponentType>()

  function preload(loader: ViewLoader): Promise<ViewModule> {
    const done = loaded.get(loader)
    if (done) return Promise.resolve(done)
    let pending = inflight.get(loader)
    if (!pending) {
      pending = loader().then(
        (mod) => { loaded.set(loader, mod); inflight.delete(loader); return mod },
        (error: unknown) => { inflight.delete(loader); throw error },
      )
      inflight.set(loader, pending)
    }
    return pending
  }

  function RetryView({ loader }: { loader: ViewLoader }) {
    const { online } = useNetworkStatus()
    const [View, setView] = useState<ComponentType | null>(() => loaded.get(loader)?.default ?? null)
    const [error, setError] = useState<unknown>(null)
    useEffect(() => {
      if (!online || View) return
      let live = true
      preload(loader).then(
        (mod) => { if (live) setView(() => mod.default) },
        (e: unknown) => { if (live && navigator.onLine && !reloadOnce()) setError(e) },
      )
      return () => { live = false }
    }, [online, View, loader])
    if (error) throw error
    return View ? <View /> : null
  }

  function viewFor(loader: ViewLoader): ComponentType {
    let view = views.get(loader)
    if (!view) {
      view = lazy(() => {
        const mod = loaded.get(loader)
        if (mod) return settled(mod)
        return preload(loader).catch(() => ({ default: function ViewRetry() { return <RetryView loader={loader} /> } }))
      })
      views.set(loader, view)
    }
    return view
  }

  return { preload, viewFor, isLoaded: (loader: ViewLoader) => loaded.has(loader) }
}
