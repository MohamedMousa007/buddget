'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { TOUR_FLAG } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { finishSetupProgress, useSetupProgress, useTourProgress, type FinishSetup } from './useSetupProgress'

/**
 * Finish setup's progress for the avatar ring, the profile menu row, Settings and Flow: tour stops under `onboarding_v2`, else the
 * checklist. `pending`: the flag has not loaded for this user yet, so neither card shows (nothing commits to v1 or v2 before it).
 */
export function useFinishSetup(): FinishSetup & { pending: boolean } {
  const { user } = useAuth()
  const flag = useFeatureFlag(TOUR_FLAG, !!user)
  const hasTour = useFinanceStore((s) => !!s.profile.financialProfile?.onboarding?.tour)
  return { ...finishSetupProgress(flag === true, hasTour, useSetupProgress(), useTourProgress()), pending: !!user && flag === null }
}
