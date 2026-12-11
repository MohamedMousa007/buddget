'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { buildAuthHeaders, apiUrl, usesRemoteApi } from '@/lib/apiBase'

const TOKEN_KEY = 'buddget.admin.session'
const CSRF = { 'X-Requested-With': 'buddget-admin' }

/** Fired when the server says the admin session is gone, so the shell can return to the unlock screen. */
export const ADMIN_LOCKED_EVENT = 'buddget:admin-locked'

/** The cookie carries the session on web. Native (cross-origin API) keeps the token for the tab/app lifetime. */
export function setAdminToken(token: string | null): void {
  if (!usesRemoteApi()) return
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage blocked: the user simply unlocks again after a reload */
  }
}

function readAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export class AdminApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message)
  }
}

export async function adminFetch<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init
  const headers = await buildAuthHeaders(rest.headers)
  for (const [k, v] of Object.entries(CSRF)) headers.set(k, v)
  const token = readAdminToken()
  if (token) headers.set('X-Admin-Session', token)
  if (json !== undefined) headers.set('Content-Type', 'application/json')

  const res = await fetch(apiUrl(path), {
    ...rest,
    headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: 'no-store',
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string } & T
  if (!res.ok) {
    if (res.status === 401 && data.code === 'locked' && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(ADMIN_LOCKED_EVENT))
    }
    throw new AdminApiError(data.error ?? 'Something went wrong.', res.status, data.code)
  }
  return data
}

export const adminPost = <T = { ok: true }>(path: string, json: unknown) => adminFetch<T>(path, { method: 'POST', json })

export const NETWORK_ERROR = 'Can’t reach the server. Check your connection and try again.'

/** A server refusal keeps its own wording; anything else thrown by `fetch` means the request never got an answer. */
export function errorMessage(e: unknown): string {
  if (e instanceof AdminApiError) return e.message
  if (e instanceof TypeError) return NETWORK_ERROR
  return e instanceof Error ? e.message : 'Something went wrong.'
}

export interface Query<T> {
  data: T | null
  error: string | null
  loading: boolean
  refresh: () => Promise<void>
}

// Last good response per path: going back to a list shows it at once. A response younger than STALE_MS is not
// refetched on remount (switching tabs back and forth costs nothing); older ones revalidate behind the cached copy.
const MAX_CACHED = 60
const STALE_MS = 15_000
const responseCache = new Map<string, { data: unknown; at: number }>()
const inflight = new Map<string, Promise<unknown>>()
const remember = (path: string, data: unknown) => {
  responseCache.delete(path)
  responseCache.set(path, { data, at: Date.now() })
  if (responseCache.size > MAX_CACHED) responseCache.delete(responseCache.keys().next().value as string)
}
// Nothing from a locked session may outlive it.
if (typeof window !== 'undefined') window.addEventListener(ADMIN_LOCKED_EVENT, () => { responseCache.clear(); inflight.clear() })

/** Drops cached responses whose path starts with `prefix`, so the next read after a write is not served from the 15 s cache. */
export function invalidate(prefix: string): void {
  for (const path of [...responseCache.keys()]) if (path.startsWith(prefix)) responseCache.delete(path)
}

/** One request per path at a time: identical concurrent GETs share the same promise. */
function fetchOnce<T>(path: string): Promise<T> {
  let p = inflight.get(path) as Promise<T> | undefined
  if (!p) {
    p = adminFetch<T>(path).finally(() => inflight.delete(path))
    inflight.set(path, p)
  }
  return p
}

const cachedFor = (path: string | null) => (path !== null ? responseCache.get(path) : undefined)
const isFresh = (path: string | null) => {
  const cached = cachedFor(path)
  return cached !== undefined && Date.now() - cached.at < STALE_MS
}

/** GET a admin endpoint; refetches when `path` changes. Shows the last response for that path immediately, then revalidates. */
export function useAdminQuery<T>(path: string | null): Query<T> {
  const [data, setData] = useState<T | null>(() => (cachedFor(path)?.data as T | undefined) ?? null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(() => path !== null && !isFresh(path))
  const [shownPath, setShownPath] = useState(path)
  const seq = useRef(0)

  // A new path shows its cached copy at once, and is loading unless that copy is fresh.
  if (path !== shownPath) {
    setShownPath(path)
    const cached = cachedFor(path)
    if (cached !== undefined) setData(cached.data as T)
    setLoading(path !== null && !isFresh(path))
  }

  const revalidate = useCallback((force: boolean): Promise<void> => {
    if (path === null) return Promise.resolve()
    // Counted before the freshness check: a fresh copy for this path must still win over an older path's late answer.
    const mine = ++seq.current
    if (!force && isFresh(path)) return Promise.resolve()
    return fetchOnce<T>(path)
      .then(
        (next) => {
          remember(path, next)
          if (mine === seq.current) {
            setData(next)
            setError(null)
          }
        },
        (e: unknown) => {
          if (mine === seq.current) setError(errorMessage(e))
        },
      )
      .finally(() => {
        if (mine === seq.current) setLoading(false)
      })
  }, [path])

  useEffect(() => {
    void revalidate(false)
  }, [revalidate])

  const refresh = useCallback((): Promise<void> => {
    if (path === null) return Promise.resolve()
    setLoading(true)
    return revalidate(true)
  }, [path, revalidate])
  return { data, error, loading, refresh }
}
