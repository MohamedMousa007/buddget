import { afterEach, describe, it, expect, vi } from 'vitest'

const init = vi.fn()
vi.mock('@sentry/capacitor', () => ({ init, setTag: vi.fn(), setUser: vi.fn() }))
vi.mock('@sentry/react', () => ({ init: vi.fn(), captureException: vi.fn() }))
vi.mock('@capacitor/app', () => ({ App: { getInfo: vi.fn() } }))
vi.mock('@/lib/native/deviceId', () => ({ getOrCreateDeviceId: vi.fn(async () => null) }))

async function startedEnvironment(): Promise<unknown> {
  vi.resetModules()
  init.mockClear()
  vi.stubGlobal('window', {})
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://k@example.com/1')
  const crash = await import('./init')
  crash.initCrashReporting()
  await vi.waitFor(() => expect(init).toHaveBeenCalledTimes(1))
  return (init.mock.calls[0][0] as { environment: string }).environment
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('crash reporting environment', () => {
  it('a store build reports as production', async () => {
    expect(await startedEnvironment()).toBe('production')
  })

  it('a dev build from native-dev.sh reports under its own environment, so it stays out of production crash data', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_ENVIRONMENT', 'dev')
    expect(await startedEnvironment()).toBe('dev')
  })

  it('a blank environment falls back to production', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_ENVIRONMENT', '  ')
    expect(await startedEnvironment()).toBe('production')
  })
})
