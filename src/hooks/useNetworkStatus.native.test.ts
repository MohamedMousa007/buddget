/**
 * BUD-127: on native, a stale "offline" from @capacitor/network must not stick.
 * The plugin's offline shows at once; a probe that gets a real OK from /api/health, or a real
 * request that gets any answer, brings the app back online. Probes are jittered, capped, never
 * run while hidden, and only event-triggered ones may fall back to Supabase's auth health.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  netListener: null as null | ((s: { connected: boolean }) => void),
  appListener: null as null | ((s: { isActive: boolean }) => void),
}))
vi.mock('@/lib/native/isNative', () => ({ isNative: () => true }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: mocks.getStatus,
    addListener: vi.fn(async (_ev: string, cb: (s: { connected: boolean }) => void) => { mocks.netListener = cb; return { remove: vi.fn() } }),
  },
}))
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (_ev: string, cb: (s: { isActive: boolean }) => void) => { mocks.appListener = cb; return { remove: vi.fn() } }),
  },
}))

type Handler = () => void
const winHandlers: Record<string, Handler[]> = {}
const docHandlers: Record<string, Handler[]> = {}
const doc = { visibilityState: 'visible' as 'visible' | 'hidden', addEventListener: (ev: string, cb: Handler) => { (docHandlers[ev] ??= []).push(cb) } }
const fetchMock = vi.fn()

const API = 'https://buddget.app/api/health'
const SUPA = 'https://proj.supabase.co/auth/v1/health'
const json = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body })
const html = (status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => { throw new SyntaxError('Unexpected token <') } })
const netDown = () => Promise.reject(new TypeError('Failed to fetch'))

/** Routes probe calls by URL: `api` and `supa` are what each endpoint does. */
function serve(api: () => unknown, supa: () => unknown = netDown) {
  fetchMock.mockImplementation(async (url: string) => (String(url).startsWith(API) ? api() : String(url).startsWith(SUPA) ? supa() : netDown()))
}
const calls = (prefix: string) => fetchMock.mock.calls.filter(([u]) => String(u).startsWith(prefix)).length

async function load() {
  const net = await import('@/hooks/useNetworkStatus')
  await net.networkReady
  await vi.waitFor(() => expect(mocks.appListener).not.toBeNull())
  return net
}
const settle = () => vi.advanceTimersByTimeAsync(1)

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  for (const k of Object.keys(winHandlers)) delete winHandlers[k]
  for (const k of Object.keys(docHandlers)) delete docHandlers[k]
  mocks.netListener = null
  mocks.appListener = null
  doc.visibilityState = 'visible'
  vi.spyOn(Math, 'random').mockReturnValue(0.5) // no jitter unless a test asks
  vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://buddget.app')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proj.supabase.co')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: (ev: string, cb: Handler) => { (winHandlers[ev] ??= []).push(cb) }, removeEventListener: () => {} })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  mocks.getStatus.mockReset()
  fetchMock.mockReset()
})

describe('native offline recovery (BUD-127): the probe', () => {
  it('shows offline at once when the OS says so (airplane mode)', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(netDown)
    const net = await load()
    expect(net.isOnline()).toBe(false)
  })

  it('comes back online on resume when /api/health answers ok, though the plugin still says offline', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => json({ ok: true }))
    const net = await load()
    const seen: boolean[] = []
    net.subscribeNetwork((o) => seen.push(o))
    mocks.appListener!({ isActive: true })
    await vi.waitFor(() => expect(net.isOnline()).toBe(true))
    expect(seen).toEqual([true])
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/^https:\/\/buddget\.app\/api\/health$/)
    expect(init).toEqual(expect.objectContaining({ method: 'GET', cache: 'no-store', credentials: 'omit' }))
    expect(init.mode).toBeUndefined() // CORS-readable, not opaque
  })

  it('does not count a captive-portal page or a server error as online', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => html(200), () => html(200))
    const net = await load()
    await net.recheck()
    expect(net.isOnline()).toBe(false)
    serve(() => json({ error: 'x' }, 503), () => html(200))
    await vi.advanceTimersByTimeAsync(net.FALLBACK_MIN_GAP_MS)
    await net.recheck()
    expect(net.isOnline()).toBe(false)
    serve(() => json({ ok: false }))
    await net.recheck()
    expect(net.isOnline()).toBe(false)
  })

  it('falls back to Supabase auth health when our API answers but is down (event-triggered only)', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => html(402), () => json({ version: 'v2', name: 'GoTrue' }))
    const net = await load()
    await net.recheck('event')
    expect(net.isOnline()).toBe(true)
    const [, init] = fetchMock.mock.calls.find(([u]) => String(u).startsWith(SUPA))!
    expect(init.headers).toEqual({ apikey: 'sb_publishable_test' })
  })

  it('never asks Supabase from the timer, and at most once per 5 minutes from events', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => html(402), () => html(200))
    const net = await load()
    await vi.advanceTimersByTimeAsync(10 * 60_000) // several timer probes
    expect(calls(API)).toBeGreaterThan(2)
    expect(calls(SUPA)).toBe(0)
    await net.recheck('event')
    await net.recheck('event')
    expect(calls(SUPA)).toBe(1)
    await vi.advanceTimersByTimeAsync(net.FALLBACK_MIN_GAP_MS)
    await net.recheck('event')
    expect(calls(SUPA)).toBe(2)
  })

  it('re-checks when the page becomes visible and on the webview "online" event', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(netDown)
    const net = await load()
    for (const h of docHandlers.visibilitychange ?? []) h()
    await vi.waitFor(() => expect(calls(API)).toBe(1))
    await settle()
    expect(net.isOnline()).toBe(false)
    serve(() => json({ ok: true }))
    for (const h of winHandlers.online ?? []) h()
    await vi.waitFor(() => expect(net.isOnline()).toBe(true))
  })

  it('backs off on the timer, caps at 2 minutes, and recovers', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(netDown)
    const net = await load()
    const total = net.RECHECK_DELAYS_MS.reduce((a, b) => a + b, 0)
    await vi.advanceTimersByTimeAsync(total)
    expect(calls(API)).toBe(4)
    await vi.advanceTimersByTimeAsync(120_000 * 3)
    expect(calls(API)).toBe(7) // capped: one every 2 minutes
    serve(() => json({ ok: true }))
    await vi.advanceTimersByTimeAsync(120_000)
    expect(net.isOnline()).toBe(true)
  })

  it('spreads the timer with jitter so devices do not probe in step', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(netDown)
    vi.spyOn(Math, 'random').mockReturnValue(0) // shortest: 80 % of 15 s
    await load()
    // (loading may already have moved the fake clock a few tens of ms)
    await vi.advanceTimersByTimeAsync(11_500)
    expect(calls(API)).toBe(0)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(calls(API)).toBe(1) // 12 s, not 15 s
  })

  it('does not probe while the app is hidden', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => json({ ok: true }))
    doc.visibilityState = 'hidden'
    const net = await load()
    await vi.advanceTimersByTimeAsync(net.RECHECK_DELAYS_MS[0] * 2)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(net.isOnline()).toBe(false)
  })

  it('keeps one probe in flight at a time', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    let answer: (v: unknown) => void = () => {}
    fetchMock.mockImplementation(() => new Promise((resolve) => { answer = resolve }))
    const net = await load()
    const a = net.recheck()
    const b = net.recheck()
    mocks.appListener!({ isActive: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    answer(json({ ok: true }))
    await Promise.all([a, b])
    expect(net.isOnline()).toBe(true)
  })

  it('lets a fresh "offline" from the OS win over a probe that was already in flight', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    let answer: (v: unknown) => void = () => {}
    fetchMock.mockImplementation(() => new Promise((resolve) => { answer = resolve }))
    const net = await load()
    const probe = net.recheck()
    mocks.netListener!({ connected: false })
    answer(json({ ok: true }))
    await probe
    expect(net.isOnline()).toBe(false)
  })

  it('follows the plugin back online and stops probing', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(netDown)
    const net = await load()
    mocks.netListener!({ connected: true })
    expect(net.isOnline()).toBe(true)
    await vi.advanceTimersByTimeAsync(net.RECHECK_DELAYS_MS[3] * 3)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('native offline recovery (BUD-127): passive detection', () => {
  it('a real request that gets any answer flips a stale offline back online, with no extra request', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(netDown)
    const net = await load()
    const res = await net.observeRequest(async () => ({ status: 401 }))
    expect(res).toEqual({ status: 401 })
    expect(net.isOnline()).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('ignores an answer to a request that started before a fresh OS "offline"', async () => {
    mocks.getStatus.mockResolvedValue({ connected: true })
    serve(netDown)
    const net = await load()
    let answer: (v: unknown) => void = () => {}
    const req = net.observeRequest(() => new Promise((resolve) => { answer = resolve }))
    mocks.netListener!({ connected: false })
    answer({ status: 200 })
    await req
    expect(net.isOnline()).toBe(false)
  })

  it('a network failure while online asks for one probe, and goes offline only if nothing answers', async () => {
    mocks.getStatus.mockResolvedValue({ connected: true })
    serve(netDown)
    const net = await load()
    await expect(net.observeRequest(netDown)).rejects.toThrow('Failed to fetch')
    await vi.waitFor(() => expect(net.isOnline()).toBe(false))
    expect(calls(API)).toBe(1)
    expect(calls(SUPA)).toBe(0)
  })

  it('stays online when the probe gets an answer, even a non-OK one, and throttles failure probes', async () => {
    mocks.getStatus.mockResolvedValue({ connected: true })
    serve(() => html(402))
    const net = await load()
    for (let i = 0; i < 5; i++) await net.observeRequest(netDown).catch(() => undefined)
    await settle()
    expect(net.isOnline()).toBe(true)
    expect(calls(API)).toBe(1)
    await vi.advanceTimersByTimeAsync(net.FAILURE_PROBE_GAP_MS)
    await net.observeRequest(netDown).catch(() => undefined)
    await settle()
    expect(calls(API)).toBe(2)
  })

  it('does not treat an aborted request as a network failure', async () => {
    mocks.getStatus.mockResolvedValue({ connected: true })
    serve(netDown)
    const net = await load()
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' })
    await net.observeRequest(() => Promise.reject(abort)).catch(() => undefined)
    await settle()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(net.isOnline()).toBe(true)
  })
})

describe('native offline recovery (BUD-127): edges', () => {
  const abortable = () =>
    fetchMock.mockImplementation((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))))

  it('gives up on a probe that hangs after 5 s, stays offline and keeps checking on the timer', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    abortable()
    const net = await load()
    const probe = net.recheck()
    await vi.advanceTimersByTimeAsync(4_900)
    expect(calls(API)).toBe(1)
    expect(net.isOnline()).toBe(false)
    await vi.advanceTimersByTimeAsync(200)
    await probe
    expect(net.isOnline()).toBe(false)
    serve(() => json({ ok: true }))
    await vi.advanceTimersByTimeAsync(net.RECHECK_DELAYS_MS[0])
    expect(net.isOnline()).toBe(true)
  })

  it('asks exactly <API base>/api/health, with trailing slashes on the base trimmed', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', ' https://buddget.app// ')
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => json({ ok: true }))
    const net = await load()
    await net.recheck()
    expect(fetchMock.mock.calls.map(([u]) => u)).toEqual([API])
    expect(net.isOnline()).toBe(true)
  })

  it('sends no probe at all when no API origin is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '')
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => json({ ok: true }), () => json({ name: 'GoTrue' }))
    const net = await load()
    await net.recheck('event')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(net.isOnline()).toBe(false)
  })

  it('does not ask Supabase when its address or key is missing, and stays offline', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '')
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => html(402), () => json({ name: 'GoTrue' }))
    const net = await load()
    await net.recheck('event')
    expect(calls(SUPA)).toBe(0)
    expect(net.isOnline()).toBe(false)
  })

  it('a Supabase answer that is a 5xx or not JSON is not proof of a working network', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => html(402), () => json({ message: 'down' }, 503))
    const net = await load()
    await net.recheck('event')
    expect(calls(SUPA)).toBe(1)
    expect(net.isOnline()).toBe(false)
  })

  it('a timer that fires while hidden waits for the resume, and the resume probe brings the app back', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => json({ ok: true }))
    doc.visibilityState = 'hidden'
    const net = await load()
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(fetchMock).not.toHaveBeenCalled()
    doc.visibilityState = 'visible'
    for (const h of docHandlers.visibilitychange ?? []) h()
    await vi.waitFor(() => expect(net.isOnline()).toBe(true))
    expect(calls(API)).toBe(1)
  })

  it('a resume probe that fails restarts the timer, so checking never stops after the app was hidden', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(netDown)
    doc.visibilityState = 'hidden'
    const net = await load()
    await vi.advanceTimersByTimeAsync(net.RECHECK_DELAYS_MS[0] * 2) // the timer fired while hidden and was not re-armed
    doc.visibilityState = 'visible'
    mocks.appListener!({ isActive: true })
    await vi.waitFor(() => expect(calls(API)).toBe(1))
    await settle()
    serve(() => json({ ok: true }))
    await vi.advanceTimersByTimeAsync(net.RECHECK_DELAYS_MS[3])
    expect(net.isOnline()).toBe(true)
  })

  it('after recovering, a new outage starts the back-off from 15 s again', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(netDown)
    const net = await load()
    await vi.advanceTimersByTimeAsync(net.RECHECK_DELAYS_MS.reduce((a, b) => a + b, 0)) // back-off is now at 2 minutes
    mocks.netListener!({ connected: true })
    mocks.netListener!({ connected: false })
    const before = calls(API)
    await vi.advanceTimersByTimeAsync(net.RECHECK_DELAYS_MS[0])
    expect(calls(API)).toBe(before + 1)
  })

  it('a failed real request while offline asks for one check, which may bring the app back', async () => {
    mocks.getStatus.mockResolvedValue({ connected: false })
    serve(() => json({ ok: true }))
    const net = await load()
    const err = new TypeError('Failed to fetch')
    await expect(net.observeRequest(() => Promise.reject(err))).rejects.toBe(err)
    await vi.waitFor(() => expect(net.isOnline()).toBe(true))
    expect(calls(API)).toBe(1)
  })

  it('a failed real request while the app is hidden asks for nothing', async () => {
    mocks.getStatus.mockResolvedValue({ connected: true })
    serve(netDown)
    const net = await load()
    doc.visibilityState = 'hidden'
    await net.observeRequest(netDown).catch(() => undefined)
    await settle()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(net.isOnline()).toBe(true)
  })

  it('a failure check that ends after a fresh OS report does not overrule it', async () => {
    mocks.getStatus.mockResolvedValue({ connected: true })
    let fail: (e: unknown) => void = () => {}
    fetchMock.mockImplementation(() => new Promise((_resolve, reject) => { fail = reject }))
    const net = await load()
    await net.observeRequest(netDown).catch(() => undefined)
    expect(calls(API)).toBe(1)
    mocks.netListener!({ connected: true }) // the OS speaks while the check is in flight
    fail(new TypeError('Failed to fetch'))
    await settle()
    expect(net.isOnline()).toBe(true)
  })
})

describe('native offline recovery (BUD-127): plugin unavailable', () => {
  it('falls back to the web events, and real requests neither probe nor change the state', async () => {
    mocks.getStatus.mockRejectedValue(new Error('plugin not implemented'))
    serve(() => json({ ok: true }))
    const net = await import('@/hooks/useNetworkStatus')
    await net.networkReady
    expect(net.isOnline()).toBe(true)
    for (const h of winHandlers.offline ?? []) h()
    expect(net.isOnline()).toBe(false)
    await net.observeRequest(async () => ({ status: 200 }))
    await net.observeRequest(netDown).catch(() => undefined)
    await settle()
    expect(net.isOnline()).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
    for (const h of winHandlers.online ?? []) h()
    expect(net.isOnline()).toBe(true)
  })
})
