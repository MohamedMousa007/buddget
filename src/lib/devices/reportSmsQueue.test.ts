/**
 * BUD-129 / BUD-128: when the phone tells the server about its SMS queue. A report is sent the first time, whenever the
 * numbers, the owner split or the background result change, and again every 10 minutes while SMS are waiting; a failed
 * report is retried on the next call. What is sent must fit the server's schema (dates or null, results within 60).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ fetch: vi.fn(), native: true }))
vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: h.fetch }))
vi.mock('@/lib/native/isNative', () => ({ isNative: () => h.native, isIOS: () => true, isAndroid: () => false }))
vi.mock('@/lib/native/deviceId', () => ({ getInstallKey: async () => null }))

type Client = typeof import('@/lib/devices/client')
let client: Client
const sent = () => h.fetch.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string).smsQueue)
const status = (o: Record<string, unknown> = {}) => ({ pendingCount: 2, oldestPendingAt: '2026-12-11T08:00:00Z', lastResult: 'queued', evictedCount: 0, ...o })

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Date.parse('2026-12-11T10:00:00Z'))
  h.native = true
  h.fetch.mockReset().mockResolvedValue(new Response('{}', { status: 200 }))
  client = await import('@/lib/devices/client')
})
afterEach(() => vi.useRealTimers())

describe('reportSmsQueue', () => {
  it('sends nothing off native or with no status', async () => {
    h.native = false
    await client.reportSmsQueue(status())
    h.native = true
    await client.reportSmsQueue(null)
    expect(h.fetch).not.toHaveBeenCalled()
  })

  it('always sends the first report, even of an empty queue, as a PATCH to /api/devices', async () => {
    await client.reportSmsQueue({ pendingCount: 0 })
    expect(h.fetch).toHaveBeenCalledTimes(1)
    const [url, init] = h.fetch.mock.calls[0]!
    expect(url).toBe('/api/devices')
    expect((init as RequestInit).method).toBe('PATCH')
    expect(sent()[0]).toEqual({ pending: 0, oldestAt: null, lastResult: null, evicted: 0 })
  })

  it('does not repeat an unchanged report within 10 minutes, and repeats it after while SMS wait', async () => {
    const split = { own: 2, other: 0, unowned: 0 }
    await client.reportSmsQueue(status(), split)
    await client.reportSmsQueue(status(), { ...split })
    expect(h.fetch).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + 10 * 60_000 - 1)
    await client.reportSmsQueue(status(), split)
    expect(h.fetch).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + 2)
    await client.reportSmsQueue(status(), split)
    expect(h.fetch).toHaveBeenCalledTimes(2)
  })

  it('never repeats an unchanged empty queue, however long', async () => {
    await client.reportSmsQueue({ pendingCount: 0 }, { own: 0, other: 0, unowned: 0 })
    vi.setSystemTime(Date.now() + 24 * 3600_000)
    await client.reportSmsQueue({ pendingCount: 0 }, { own: 0, other: 0, unowned: 0 })
    expect(h.fetch).toHaveBeenCalledTimes(1)
  })

  it('reports at once when only the owner split changes, or only the background result', async () => {
    await client.reportSmsQueue(status(), { own: 2, other: 0, unowned: 0 })
    await client.reportSmsQueue(status(), { own: 1, other: 1, unowned: 0 })
    expect(h.fetch).toHaveBeenCalledTimes(2)
    await client.reportSmsQueue(status({ backgroundResult: 'bg_delivered', backgroundAt: '2026-12-11T09:00:00Z' }), { own: 1, other: 1, unowned: 0 })
    expect(h.fetch).toHaveBeenCalledTimes(3)
    await client.reportSmsQueue(status({ backgroundResult: 'bg_delivered', backgroundAt: '2026-12-11T09:05:00Z' }), { own: 1, other: 1, unowned: 0 })
    expect(h.fetch).toHaveBeenCalledTimes(4)
  })

  it('retries a report the server refused or that never arrived', async () => {
    h.fetch.mockResolvedValueOnce(new Response('{}', { status: 500 })).mockRejectedValueOnce(new TypeError('offline'))
    await client.reportSmsQueue(status())
    await client.reportSmsQueue(status())
    await client.reportSmsQueue(status())
    await client.reportSmsQueue(status())
    expect(h.fetch).toHaveBeenCalledTimes(3)
  })

  it('sends empty dates as null, the split as three counts, and a background result cut to 60 characters', async () => {
    await client.reportSmsQueue(status({ oldestPendingAt: '', backgroundResult: 'b'.repeat(80), backgroundAt: '' }), { own: 1, other: 0, unowned: 1 })
    expect(sent()[0]).toEqual({ pending: 2, oldestAt: null, lastResult: 'queued', evicted: 0, own: 1, other: 0, unowned: 1, bgResult: 'b'.repeat(60), bgAt: null })
  })

  it('sends no split and no background keys when there are none (older builds, Android)', async () => {
    await client.reportSmsQueue(status({ backgroundResult: '' }))
    expect(Object.keys(sent()[0]).sort()).toEqual(['evicted', 'lastResult', 'oldestAt', 'pending'])
  })
})

describe('splitQueue edges', () => {
  it('with no signed-in account id, every stamped SMS is another account’s', () => {
    expect(client.splitQueue([{ userId: 'a' }, { userId: 'b' }, {}], '')).toEqual({ own: 0, other: 2, unowned: 1 })
  })
})
