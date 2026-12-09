import type { OnboardingRecord } from '@/lib/store/types'

const ASK_AGAIN_AFTER_MS = 30 * 24 * 60 * 60 * 1000

/**
 * Whether to hold back the first push permission prompt. A new account is asked inside the journey, where the benefit is
 * explained; an account that said "not now" is left alone for a month. Everyone else is asked as before.
 */
export function deferPushPrompt(record: OnboardingRecord | undefined, openOnboarding: boolean, now: number): boolean {
  if (openOnboarding) return true
  if (record?.push === 'later' && record.pushLaterAt) return now - Date.parse(record.pushLaterAt) < ASK_AGAIN_AFTER_MS
  return false
}

/** The journey still asks for push at its own finish only while it is running: a paused tour leaves the boot pre-prompt to the app. */
export const journeyHoldsPush = (state: string, record: OnboardingRecord | undefined): boolean => state !== 'hidden' && !record?.tour?.paused

export type OsPushPermission = 'granted' | 'prompt' | 'denied'

/**
 * What the app does about push at boot. A phone that already allowed notifications registers silently (tokens rotate);
 * a denied one is left alone; one that was never asked shows the app's own pre-prompt first, never the OS dialog cold.
 */
export function pushBootAction(
  permission: OsPushPermission,
  record: OnboardingRecord | undefined,
  openOnboarding: boolean,
  optedOut: boolean,
  now: number,
): 'register' | 'ask' | 'skip' {
  if (optedOut || permission === 'denied') return 'skip'
  if (permission === 'granted') return 'register'
  return deferPushPrompt(record, openOnboarding, now) ? 'skip' : 'ask'
}
