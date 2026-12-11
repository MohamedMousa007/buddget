'use client'

import { useSyncExternalStore } from 'react'
import { isNative } from '@/lib/native/isNative'
import { getSupabasePublishableKey, getSupabaseUrl } from '@/lib/supabase/env'

/**
 * Single source of truth for connectivity.
 *
 * Web: navigator.onLine + online/offline window events.
 * Native: @capacitor/network — the OS-level status, because navigator.onLine
 * is unreliable inside Capacitor webviews (can stay true in airplane mode), and the
 * web events would flip state against it. Web events are used only if the plugin fails.
 *
 * Native recovery (BUD-127): the plugin's "offline" is trusted at once (airplane mode shows
 * immediately), but it is not the last word. On iOS the plugin caches its last reachability
 * flags, so a missed "reachable" callback (seen after the Mac's network changes under the
 * simulator) left the app offline until a full restart, and asking getStatus() again returns
 * the same cached answer. So on native:
 *
 * - Probe: while offline, ask `/api/health` on the API origin. Only a 200 whose JSON says
 *   `ok: true` counts, so a hotel/airport sign-in page or a server error never reads as online.
 *   The route touches no database (proxy.ts answers it before any Supabase call). When the
 *   API answers but not with that OK (e.g. the Vercel project is paused), an event-triggered
 *   probe may ask Supabase's auth health instead, at most once per 5 minutes; the timer never
 *   reaches Supabase.
 * - When: on resume, when the webview says "online", after a failed real request, and on a
 *   backing-off, jittered timer (about 15 s up to 2 min) while visible. One probe in flight,
 *   none while the app is hidden.
 * - Passive: a real request to our servers that gets an answer (`observeRequest`) flips the
 *   app back online at no extra cost. A network-level failure of a real request while online
 *   triggers one probe (at most every 30 s); only if the API is unreachable too does the app
 *   go offline.
 *
 * React components use `useNetworkStatus()`; non-React modules (sync engine,
 * SMS drain) use `subscribeNetwork(cb)` / `isOnline()`.
 */

let online = typeof navigator === 'undefined' ? true : navigator.onLine
const listeners = new Set<(online: boolean) => void>()
let started = false
let markReady: () => void = () => {}
/** True once the native plugin drives the state; recovery and passive detection only run then. */
let nativeDriven = false

/** Resolves once the OS-level status is known (immediately on web), so a cold start can tell airplane mode from online. */
export const networkReady: Promise<void> = new Promise((resolve) => { markReady = resolve })

function emit(next: boolean) {
  if (next === online) return
  online = next
  for (const cb of listeners) cb(online)
}

// ── Probe ────────────────────────────────────────────────────────────────────

const PROBE_TIMEOUT_MS = 5_000
/** Waits between probes while offline: quick at first, then at most one tiny request every 2 minutes. */
export const RECHECK_DELAYS_MS = [15_000, 30_000, 60_000, 120_000] as const
/** ±20 % so devices that lost the network together don't probe in step. */
const JITTER = 0.2
/** Supabase is asked only when our API answered but not OK, and never more often than this. */
export const FALLBACK_MIN_GAP_MS = 5 * 60_000
/** A failed real request asks for a check at most this often. */
export const FAILURE_PROBE_GAP_MS = 30_000

/** What a probe learned: the server said OK, something answered but not OK, or nothing answered at all. */
export type ProbeResult = 'ok' | 'not-ok' | 'unreachable'

let recheckTimer: ReturnType<typeof setTimeout> | null = null
let recheckAttempt = 0
let probing: Promise<ProbeResult> | null = null
/** Bumped on every OS report, so a probe or request that started before a fresh "offline" cannot overrule it. */
let reportGen = 0
let lastFallbackAt = -Infinity
let lastFailureProbeAt = -Infinity

function apiHealthUrl(): string | null {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, '')
  return base ? `${base}/api/health` : null
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null
  const timer = ctrl ? setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS) : null
  try {
    return await fetch(url, { ...init, cache: 'no-store', credentials: 'omit', signal: ctrl?.signal })
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await res.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Our liveness route. CORS-readable from the app's origins (nativeApiCors), so the body can be checked. */
async function probeApi(): Promise<ProbeResult> {
  const url = apiHealthUrl()
  if (!url) return 'unreachable'
  let res: Response
  try {
    res = await fetchWithTimeout(url, { method: 'GET' })
  } catch {
    return 'unreachable'
  }
  if (!res.ok) return 'not-ok'
  const body = await readJson(res)
  return body?.ok === true ? 'ok' : 'not-ok'
}

/** Supabase's auth health: a ping of the auth service, no database read. Only a JSON 200 counts. */
async function probeSupabase(): Promise<ProbeResult> {
  const base = getSupabaseUrl()?.replace(/\/+$/, '')
  const key = getSupabasePublishableKey()
  if (!base || !key) return 'unreachable'
  try {
    const res = await fetchWithTimeout(`${base}/auth/v1/health`, { method: 'GET', headers: { apikey: key } })
    if (!res.ok) return 'not-ok'
    return (await readJson(res)) ? 'ok' : 'not-ok'
  } catch {
    return 'unreachable'
  }
}

async function runProbe(allowFallback: boolean): Promise<ProbeResult> {
  const api = await probeApi()
  if (api !== 'not-ok' || !allowFallback) return api
  // The API answered, but not OK: the network works and our host may be down. Ask Supabase, rarely.
  const now = Date.now()
  if (now - lastFallbackAt < FALLBACK_MIN_GAP_MS) return api
  lastFallbackAt = now
  return (await probeSupabase()) === 'ok' ? 'ok' : api
}

/** One probe at a time: a second caller shares the running one. */
function probeOnce(allowFallback: boolean): Promise<ProbeResult> {
  if (!probing) probing = runProbe(allowFallback).finally(() => { probing = null })
  return probing
}

function stopRechecks() {
  if (recheckTimer) clearTimeout(recheckTimer)
  recheckTimer = null
  recheckAttempt = 0
}

function jittered(ms: number): number {
  return Math.round(ms * (1 - JITTER + Math.random() * 2 * JITTER))
}

function scheduleRecheck() {
  if (online || recheckTimer) return
  const delay = jittered(RECHECK_DELAYS_MS[Math.min(recheckAttempt, RECHECK_DELAYS_MS.length - 1)])
  recheckAttempt++
  recheckTimer = setTimeout(() => {
    recheckTimer = null
    void recheck('timer')
  }, delay)
}

function appHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden'
}

/**
 * Probe now if we think we're offline. A hidden app waits for its resume instead of spending requests.
 * `timer` probes never reach Supabase; event-triggered ones (resume, webview online, failed request) may.
 */
export async function recheck(trigger: 'timer' | 'event' = 'event'): Promise<void> {
  if (online || appHidden()) return
  const gen = reportGen
  const result = await probeOnce(trigger === 'event')
  if (online) return
  if (result === 'ok' && gen === reportGen) {
    stopRechecks()
    emit(true)
    return
  }
  scheduleRecheck()
}

/** What the OS plugin says. Offline shows at once; recovery no longer depends on its next event. */
function onNativeReport(connected: boolean) {
  reportGen++
  if (connected) {
    stopRechecks()
    emit(true)
    return
  }
  emit(false)
  stopRechecks()
  scheduleRecheck()
}

function goOfflineAfterCheck() {
  emit(false)
  stopRechecks()
  scheduleRecheck()
}

// ── Passive detection: the app's own traffic ─────────────────────────────────

function isAbort(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'AbortError'
}

/**
 * Wrap a real request to our servers (Supabase or our API). An answer of any status means the
 * network reached the server, so a stale "offline" clears. A network-level failure while online
 * asks for one probe. Adds no requests of its own beyond that rare probe; never changes the result.
 */
export async function observeRequest<T>(run: () => Promise<T>): Promise<T> {
  const gen = reportGen
  let result: T
  try {
    result = await run()
  } catch (e) {
    noteRequestFailure(e)
    throw e
  }
  noteServerReached(gen)
  return result
}

function noteServerReached(gen: number) {
  if (!nativeDriven || online || gen !== reportGen) return
  stopRechecks()
  emit(true)
}

function noteRequestFailure(e: unknown) {
  if (!nativeDriven || isAbort(e) || appHidden()) return
  const now = Date.now()
  if (now - lastFailureProbeAt < FAILURE_PROBE_GAP_MS) return
  lastFailureProbeAt = now
  if (!online) {
    void recheck('event')
    return
  }
  const gen = reportGen
  void probeOnce(false).then((result) => {
    // Only "nothing answered at all" means offline; a server error or a sign-in page is not our call to make here.
    if (result === 'unreachable' && online && gen === reportGen) goOfflineAfterCheck()
  })
}

function watchResume() {
  // Foregrounding re-checks at once: the plugin's cached answer is never re-read from the OS.
  document.addEventListener('visibilitychange', () => { if (!appHidden()) void recheck('event') })
  // The webview's own "online" is not trusted on native (it lies in airplane mode), but it is a good moment to probe.
  window.addEventListener('online', () => void recheck('event'))
  void (async () => {
    try {
      const { App } = await import('@capacitor/app')
      await App.addListener('appStateChange', ({ isActive }) => { if (isActive) void recheck('event') })
    } catch { /* visibilitychange still covers resume */ }
  })()
}

// ── Start ────────────────────────────────────────────────────────────────────

function start() {
  if (started || typeof window === 'undefined') return
  started = true
  if (!isNative()) markReady()
  if (!isNative()) {
    window.addEventListener('online', () => emit(true))
    window.addEventListener('offline', () => emit(false))
  } else {
    void (async () => {
      try {
        const { Network } = await import('@capacitor/network')
        const status = await Network.getStatus()
        nativeDriven = true
        onNativeReport(status.connected)
        await Network.addListener('networkStatusChange', (s) => onNativeReport(s.connected))
        watchResume()
      } catch {
        // The OS status is unreadable: fall back to the web events rather than staying frozen.
        nativeDriven = false
        window.addEventListener('online', () => emit(true))
        window.addEventListener('offline', () => emit(false))
      }
      finally { markReady() }
    })()
  }
}

start()
// SSR never starts the listeners; nothing awaits there, but never leave the promise pending.
if (typeof window === 'undefined') markReady()

export function isOnline(): boolean {
  start()
  return online
}

/** Subscribe to online/offline transitions. Returns an unsubscribe fn. */
export function subscribeNetwork(cb: (online: boolean) => void): () => void {
  start()
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useNetworkStatus(): { online: boolean } {
  const current = useSyncExternalStore(
    (onStoreChange) => subscribeNetwork(onStoreChange),
    () => (start(), online),
    () => true, // SSR: assume online
  )
  return { online: current }
}
