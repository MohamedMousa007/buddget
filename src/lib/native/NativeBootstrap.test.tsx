import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { OnboardingRecord } from '@/lib/store/types'

const h = vi.hoisted(() => ({
  record: undefined as OnboardingRecord | undefined,
  permission: 'prompt' as string,
  askPush: vi.fn(),
  osRequest: vi.fn(async () => ({ receive: 'granted' })),
  register: vi.fn(async () => true),
}))

// No DOM here: effects run during the server render, and the sheet's open state is read through useState's setter.
vi.mock('react', async (actual) => {
  const react = await actual<typeof import('react')>()
  return { ...react, useEffect: (fn: () => void) => { fn() }, useRef: <T,>(v: T) => ({ current: v }), useState: <T,>(v: T) => [v, h.askPush] }
})
vi.mock('@/lib/native/isNative', () => ({ isNative: () => true }))
vi.mock('@/lib/native/receiptImages', () => ({ cleanupOldReceiptImages: async () => {} }))
vi.mock('@capacitor/preferences', () => ({ Preferences: { remove: async () => {} } }))
vi.mock('@capacitor/push-notifications', () => ({
  PushNotifications: { checkPermissions: async () => ({ receive: h.permission }), requestPermissions: h.osRequest },
}))
vi.mock('@/lib/native/pushNotifications', () => ({ registerPushNotifications: h.register }))
vi.mock('@/lib/flags/useFeatureFlag', () => ({ useFeatureFlag: () => false }))
vi.mock('@/lib/onboarding/eligibility', () => ({ onboardingState: () => 'hidden' }))
vi.mock('@/lib/onboarding/held', () => ({ heldRecords: () => ({}) }))
vi.mock('@/hooks/useNotifyDecision', () => ({ notifyCheck: async () => ({ ask: false, explicit: false }) }))
vi.mock('@/components/features/notifications/PushPrePromptSheet', () => ({ PushPrePromptSheet: () => null }))
vi.mock('@/components/features/onboarding/useOnboarding', () => ({
  writeOnboardingRecord: (patch: Partial<OnboardingRecord>) => { h.record = { v: 1, step: 0, startedAt: '', ...h.record, ...patch } },
}))
vi.mock('@/lib/store/useFinanceStore', () => {
  const state = () => ({ settings: { language: 'en' }, profile: { financialProfile: { onboarding: h.record } } })
  const useFinanceStore = (sel: (s: unknown) => unknown) => sel(state())
  useFinanceStore.getState = state
  return { useFinanceStore }
})
vi.mock('@/lib/store/useSettingsStore', () => {
  const state = () => ({ serverSyncedFor: 'u1', pushOptOut: false })
  const useSettingsStore = (sel: (s: unknown) => unknown) => sel(state())
  useSettingsStore.getState = state
  return { useSettingsStore }
})

import { NativeBootstrap } from './NativeBootstrap'

const session = { access_token: 't', user: { id: 'u1', created_at: '2026-01-01T00:00:00Z' } } as never

/** One app open: a fresh mount, then the boot work settles. */
async function openApp() {
  renderToStaticMarkup(createElement(NativeBootstrap, { session }))
  await new Promise((r) => setTimeout(r, 0))
}
const sheetShows = () => h.askPush.mock.calls.filter(([v]) => v === true).length

describe('NativeBootstrap push ask', () => {
  beforeEach(() => {
    h.record = undefined
    h.permission = 'prompt'
    h.askPush.mockClear()
    h.osRequest.mockClear()
    h.register.mockClear()
  })

  it('never raises the OS dialog at boot, and shows the pre-prompt once even when the app is closed on it', async () => {
    await openApp()
    expect(sheetShows()).toBe(1)
    expect(h.record?.push).toBe('later')
    // Closed without answering, then opened again (any time later).
    await openApp()
    await openApp()
    expect(sheetShows()).toBe(1)
    expect(h.osRequest).not.toHaveBeenCalled()
    expect(h.register).not.toHaveBeenCalled()
  })

  it('does not ask again after "Not now", however old', async () => {
    h.record = { v: 1, step: 0, startedAt: '', push: 'later', pushLaterAt: '2025-01-01T00:00:00Z' }
    await openApp()
    expect(sheetShows()).toBe(0)
    expect(h.osRequest).not.toHaveBeenCalled()
  })

  it('treats an Android "Don\'t allow" (prompt-with-rationale) as a decline, not as never asked', async () => {
    h.permission = 'prompt-with-rationale'
    await openApp()
    expect(sheetShows()).toBe(0)
    expect(h.osRequest).not.toHaveBeenCalled()
  })

  it('registers silently when notifications are already allowed', async () => {
    h.permission = 'granted'
    await openApp()
    expect(sheetShows()).toBe(0)
    expect(h.register).toHaveBeenCalledTimes(1)
  })
})
