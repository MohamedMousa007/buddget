import { describe, it, expect, vi } from 'vitest'

let n = 0
const captureException = vi.fn(() => `evt-${++n}`)
vi.mock('@sentry/capacitor', () => ({ init: vi.fn(), setTag: vi.fn(), setUser: vi.fn() }))
vi.mock('@sentry/react', () => ({ init: vi.fn(), captureException }))
vi.mock('@capacitor/app', () => ({ App: { getInfo: vi.fn() } }))
vi.mock('@/lib/native/deviceId', () => ({ getOrCreateDeviceId: vi.fn(async () => null) }))

describe('report ids for the error screens', () => {
  it('an error raised before Sentry loads gets its id when it is sent, and the screen is told', async () => {
    vi.stubGlobal('window', {})
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://k@example.com/1')
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DEV', '1')
    const crash = await import('./init')
    const told = vi.fn()
    const stop = crash.subscribeReports(told)
    crash.initCrashReporting()
    const early = new Error('early')
    crash.captureAppError(early, 'route')
    expect(crash.reportIdOf(early)).toBeUndefined()
    await vi.waitFor(() => expect(crash.reportIdOf(early)).toBe('evt-1'))
    expect(told).toHaveBeenCalled()

    const live = new Error('live')
    expect(crash.captureAppError(live, 'root')).toBe('evt-2')
    expect(crash.reportIdOf(live)).toBe('evt-2')
    stop()
  })
})
