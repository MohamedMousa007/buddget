'use client'

import { Suspense, useEffect, useLayoutEffect, useRef, type ComponentType, type ReactNode } from 'react'
import { getNavPath, useNavPath } from '@/lib/navigation/navStore'
import { createViewRegistry, type ViewLoader } from './viewRegistry'

// Each shell view is its own chunk, so a cold load fetches only the current one (the eager map put all 28 in every
// route's first load). After the first view paints, the rest load one per idle slice, so an in-app navigation is
// still a synchronous component swap with no App Router segment fetch: the WebView wedge stays impossible.
// Keep keys in sync with `SHELL_PATHS`.
const flow: ViewLoader = () => import('@/app/(app)/flow/page')
const wealth: ViewLoader = () => import('@/app/(app)/wealth/page')

// Insertion order is warm-up order: the bottom-nav tabs first.
const VIEW_LOADERS: Record<string, ViewLoader> = {
  '/': flow,
  '/flow': flow,
  // Expenses and Income collapsed into Flow; both paths still resolve.
  '/expenses': flow,
  '/income': flow,
  '/accounts': () => import('@/app/(app)/accounts/page'),
  '/wealth': wealth,
  // Savings and Investment merged into Wealth; both paths still resolve.
  '/savings': wealth,
  '/investment': wealth,
  '/debts': () => import('@/app/(app)/debts/page'),
  '/paydays': () => import('@/app/(app)/paydays/page'),
  '/budget-history': () => import('@/app/(app)/budget-history/page'),
  '/subscriptions': () => import('@/app/(app)/subscriptions/page'),
  '/goals': () => import('@/app/(app)/goals/page'),
  '/reports': () => import('@/app/(app)/reports/page'),
  '/budget-setup': () => import('@/app/(app)/budget-setup/page'),
  '/start': () => import('@/app/(app)/start/page'),
  '/notifications': () => import('@/app/(app)/notifications/page'),
  '/settings': () => import('@/app/(app)/settings/page'),
  '/settings/profile': () => import('@/app/(app)/settings/profile/page'),
  '/settings/sms': () => import('@/app/(app)/settings/sms/page'),
  '/settings/memory': () => import('@/app/(app)/settings/memory/page'),
  '/settings/security': () => import('@/app/(app)/settings/security/page'),
  '/settings/privacy': () => import('@/app/(app)/settings/privacy/page'),
  '/settings/pro': () => import('@/app/(app)/settings/pro/page'),
  '/settings/pro/usage': () => import('@/app/(app)/settings/pro/usage/page'),
  '/settings/rewards': () => import('@/app/(app)/settings/rewards/page'),
  '/settings/founders': () => import('@/app/(app)/settings/founders/page'),
  '/settings/invite': () => import('@/app/(app)/settings/invite/page'),
  '/settings/ai': () => import('@/app/(app)/settings/ai/page'),
  '/settings/notifications': () => import('@/app/(app)/settings/notifications/page'),
  '/settings/data': () => import('@/app/(app)/settings/data/page'),
  '/settings/help': () => import('@/app/(app)/settings/help/page'),
  '/settings/about': () => import('@/app/(app)/settings/about/page'),
}

const registry = createViewRegistry()
// Built once, so every render of a path gets the same component and aliases share one (Flow never remounts between `/` and `/flow`).
const VIEWS: Record<string, ComponentType> = Object.fromEntries(Object.entries(VIEW_LOADERS).map(([path, loader]) => [path, registry.viewFor(loader)]))

/** Loads a shell path's view ahead of its first render (no-op for any other path). */
export function preloadView(path: string): Promise<unknown> {
  const loader = VIEW_LOADERS[path]
  return loader ? registry.preload(loader) : Promise.resolve()
}

// Start the landing view's chunk while auth and the store boot, so it is in by the time the shell renders.
if (typeof window !== 'undefined') void preloadView(getNavPath()).catch(() => undefined)

/** Once the current view is in, load the others one per idle slice. Returns a cancel. */
function warmRemainingViews(current: string): () => void {
  let cancelled = false
  let handle: number | undefined
  // iOS WebKit has no requestIdleCallback; a short timer keeps the warm-up from taking half a minute there.
  const hasIdle = typeof requestIdleCallback === 'function'
  const idle = (run: () => void) => {
    if (cancelled) return
    handle = hasIdle ? requestIdleCallback(run, { timeout: 5000 }) : window.setTimeout(run, 100)
  }
  // A view that fails here (offline) is skipped; its first render retries on reconnect.
  const failed = new Set<ViewLoader>()
  const next = () => {
    const loader = [...new Set(Object.values(VIEW_LOADERS))].find((l) => !registry.isLoaded(l) && !failed.has(l))
    if (cancelled || !loader) return
    void registry.preload(loader).catch(() => { failed.add(loader) }).finally(() => idle(next))
  }
  void preloadView(current).catch(() => undefined).finally(() => idle(next))
  return () => {
    cancelled = true
    if (handle === undefined) return
    if (hasIdle) cancelIdleCallback(handle)
    else window.clearTimeout(handle)
  }
}

/**
 * Renders the shell view for the current in-memory path. For any path NOT in
 * the shell map (admin, legal, reset-password, …) it renders `children` — the
 * real App Router segment, which is always correct there because those routes
 * are only ever reached by a full document load.
 */
export function AppViewRouter({ children }: { children: ReactNode }) {
  const path = useNavPath()
  const first = useRef(true)
  // navigate() scrolls before the new view mounts; the swap itself can leave the old offset (the shorter view clamps it
  // partway down), so land every new view at its top once it is in place.
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    window.scrollTo(0, 0)
  }, [path])
  // Mount-only: the warm-up walks every view, whichever path the session started on.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => warmRemainingViews(path), [])
  const View = VIEWS[path]
  if (!View) return <>{children}</>
  return (
    <Suspense fallback={null}>
      <View />
    </Suspense>
  )
}
