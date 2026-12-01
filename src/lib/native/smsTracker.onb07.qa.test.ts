/**
 * QA campaign 2026-11-30, R7a council: ONB-07, pinned to today's behaviour (campaign rule: pin, never test.fail).
 *
 * saveSmsToken() returns void and only sets a native-error banner when it refuses (a base URL the plugins would refuse, or a
 * value that is not an ingest token). issueIngestToken() awaits it and returns true anyway, so ensureIngestToken() reports
 * "armed" with no token stored; useSmsTracking.toggle then calls setSmsEnabled(true) and shows "Done" (Android path; the iOS
 * path calls saveSmsToken then setSmsEnabled(true) the same way). Browser evidence: onb-8 N2 on dev.buddget.app.
 *
 * When ONB-07 is fixed, ensureIngestToken() should resolve false in both cases: flip the two `toBe(true)` below.
 */
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest'
import type { SmsCapacitorPlugin } from '@/lib/native/smsTracker'

const mocks = vi.hoisted(() => ({
  saveToken: vi.fn() as Mock<SmsCapacitorPlugin['saveToken']>,
  setEnabled: vi.fn() as Mock<SmsCapacitorPlugin['setEnabled']>,
  fetch: vi.fn() as Mock<typeof globalThis.fetch>,
  base: { value: 'https://buddget.app' },
}))

vi.mock('@/lib/native/isNative', () => ({ isNative: vi.fn(() => true), isAndroid: vi.fn(() => true) }))
vi.mock('@capacitor/core', () => ({ registerPlugin: vi.fn(() => ({ saveToken: mocks.saveToken, setEnabled: mocks.setEnabled })) }))
vi.mock('@/lib/apiBase', () => ({
  apiUrl: (path: string) => `${mocks.base.value}${path}`,
  apiFetchAuth: (path: string, init?: RequestInit) => globalThis.fetch(`https://buddget.app${path}`, init),
}))

const TOKEN = '11111111-1111-4111-8111-111111111111'
const mint = (token: string) => mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ token }), { status: 200 }))

async function freshModule() {
  vi.resetModules()
  return import('@/lib/native/smsTracker')
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.base.value = 'https://buddget.app'
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
  vi.stubGlobal('fetch', mocks.fetch)
})

describe('ONB-07 (known bug): ensureIngestToken reports armed when saveSmsToken refused to store the token', () => {
  it('control: an allowed base URL and a real ingest token are stored', async () => {
    mint(TOKEN)
    const sms = await freshModule()
    expect(await sms.ensureIngestToken('jwt', 'user-1')).toBe(true)
    expect(mocks.saveToken).toHaveBeenCalledTimes(1)
    expect(sms.getSmsNativeError()).toBeNull()
  })

  it('a relative API base (web host, or a build without NEXT_PUBLIC_API_BASE_URL): nothing stored, yet armed', async () => {
    mocks.base.value = ''
    mint(TOKEN)
    const sms = await freshModule()
    const armed = await sms.ensureIngestToken('jwt', 'user-1')
    expect(mocks.saveToken).not.toHaveBeenCalled()
    expect(sms.getSmsNativeError()).toMatch(/SMS API base URL is not allowed/)
    expect(armed, 'ONB-07 today: true (should be false)').toBe(true)
  })

  it('a minted value that is not an ingest token: nothing stored, yet armed', async () => {
    mint('not-a-uuid')
    const sms = await freshModule()
    const armed = await sms.ensureIngestToken('jwt', 'user-1')
    expect(mocks.saveToken).not.toHaveBeenCalled()
    expect(sms.getSmsNativeError()).toMatch(/not an ingest token/)
    expect(armed, 'ONB-07 today: true (should be false)').toBe(true)
  })
})
