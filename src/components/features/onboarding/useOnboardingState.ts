'use client'

import { useShallow } from 'zustand/react/shallow'
import { useAuth } from '@/components/auth/AuthProvider'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { onboardingState, type OnboardingState } from '@/lib/onboarding/eligibility'
import { heldRecords } from '@/lib/onboarding/held'
import { TOUR_FLAG } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import type { OnboardingRecord } from '@/lib/store/types'

export const ONBOARDING_FLAG = 'onboarding_v1'

interface JourneyState {
  state: OnboardingState
  ready: boolean
  flagOn: boolean | null
  record: OnboardingRecord | undefined
}

/** The eligibility answer under one rollout flag, and whether it can be trusted yet (flag and first sync both settled). */
function useJourneyState(flag: string): JourneyState {
  const { user } = useAuth()
  const flagOn = useFeatureFlag(flag, !!user)
  // The cached store counts as "loaded" before the server has answered; only a real pull proves the account is empty.
  const synced = useSettingsStore((s) => !!user && s.serverSyncedFor === user.id)
  const snap = useFinanceStore(
    useShallow((s) => ({
      profileLoaded: synced && s.dataReady && !!user && s.profile.id === user!.id,
      record: s.profile.financialProfile?.onboarding,
      ...heldRecords(s),
    })),
  )
  return {
    state: onboardingState({ flagOn, ...snap, accountCreatedAt: user?.created_at }),
    ready: !!user && flagOn !== null && snap.profileLoaded,
    flagOn,
    record: snap.record,
  }
}

/** Whether to offer the v1 journey now. Never while the v2 tour (`onboarding_v2`) is on for this user: the tour replaces it. */
export function useOnboardingState(): { state: OnboardingState; ready: boolean } {
  const v1 = useJourneyState(ONBOARDING_FLAG)
  const { user } = useAuth()
  const tourOn = useFeatureFlag(TOUR_FLAG, !!user)
  return { state: tourOn === true ? 'hidden' : v1.state, ready: v1.ready && tourOn !== null }
}

/** The same eligibility under `onboarding_v2`: a new account, or one whose start was left unfinished, still needs the start screens. */
export function useTourEntryState(): JourneyState & { needsStart: boolean } {
  const v2 = useJourneyState(TOUR_FLAG)
  return { ...v2, needsStart: v2.flagOn === true && v2.state !== 'hidden' && !v2.record?.tour }
}
