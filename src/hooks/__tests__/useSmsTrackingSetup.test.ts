import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('./liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const h = vi.hoisted(() => ({ status: vi.fn(), deviceSms: vi.fn() }))
vi.mock('zustand/react/shallow', () => ({ useShallow: (f: unknown) => f }))
vi.mock('@/lib/store/useFinanceStore', () => ({
  useFinanceStore: (sel: (s: unknown) => unknown) => sel({ settings: { smsTrackingEnabled: true }, updateSettings: () => {} }),
}))
vi.mock('@/lib/native/isNative', () => ({ isNative: () => true, isIOS: () => true, isAndroid: () => false }))
vi.mock('@/lib/native/smsTracker', () => ({
  getSmsBridgeStatus: h.status,
  saveSmsToken: vi.fn(),
  setSmsEnabled: vi.fn(),
  setIosSetupCompleted: vi.fn(),
  SMS_QUEUE_CHANGED_EVENT: 'sms-queue',
}))
vi.mock('@/lib/devices/client', () => ({ fetchThisDeviceSms: h.deviceSms, setDeviceCollectsSms: vi.fn() }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))
vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: vi.fn() }))
vi.mock('@/lib/i18n/settingsHubCopy', () => ({ useSettingsHubCopy: () => ({ sms: {} }) }))

import { cleanupLite, renderLite } from './liteReact'
import { useSmsTracking } from '@/hooks/useSmsTracking'

const DAY = 86_400_000
const T0 = Date.parse('2026-12-01T09:00:00Z')
const flush = () => new Promise<void>((r) => setTimeout(r, 0))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(T0)
  const doc = new EventTarget() as EventTarget & { visibilityState: string }
  doc.visibilityState = 'visible'
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', new EventTarget())
  h.status.mockResolvedValue({ enabled: false, setupCompleted: true, lastRunAt: new Date(T0 - 30 * DAY).toISOString() })
  h.deviceSms.mockResolvedValue({ firstAt: null, lastAt: new Date(T0 - 2 * DAY).toISOString(), boundToken: true })
})
afterEach(() => {
  cleanupLite()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the iPhone SMS setup state counts days from the latest reading', () => {
  it('reads the quiet days when the facts arrive, and again when the app comes back', async () => {
    const r = renderLite(() => useSmsTracking({ withDeviceSms: true }))
    await r.actAsync(flush)
    expect(r.result.current.setup.lastSmsAt).toBe(new Date(T0 - 2 * DAY).toISOString())
    expect(r.result.current.setup.quietDays).toBe(2)

    vi.setSystemTime(T0 + 5 * DAY)
    await r.actAsync(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      await flush()
    })
    expect(r.result.current.setup.quietDays).toBe(7)
  })
})
