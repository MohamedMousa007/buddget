import type { OnboardingRecord } from '@/lib/store/types'

/**
 * Whether to hold back the push permission prompt. A new account is asked inside the journey, where the benefit is
 * explained; an account that already answered (or was shown the ask) is never asked again at app open: Settings has the switch.
 */
export function deferPushPrompt(record: OnboardingRecord | undefined, openOnboarding: boolean): boolean {
  return openOnboarding || record?.push !== undefined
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
): 'register' | 'ask' | 'skip' {
  if (optedOut || permission === 'denied') return 'skip'
  if (permission === 'granted') return 'register'
  return deferPushPrompt(record, openOnboarding) ? 'skip' : 'ask'
}
