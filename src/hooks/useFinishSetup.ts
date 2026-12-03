'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { TOUR_FLAG } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { finishSetupProgress, useSetupProgress, useTourProgress, type FinishSetup } from './useSetupProgress'

/**
 * Finish setup's progress for the avatar ring, the profile menu row, Settings and Flow: tour stops under `onboarding_v2`, else the
 * checklist. `pending`: a tour record exists but the flag has not loaded yet, so neither card should show.
 */
export function useFinishSetup(): FinishSetup & { pending: boolean } {
  const { user } = useAuth()
  const flag = useFeatureFlag(TOUR_FLAG, !!user)
  const hasTour = useFinanceStore((s) => !!s.profile.financialProfile?.onboarding?.tour)
  return { ...finishSetupProgress(flag === true, hasTour, useSetupProgress(), useTourProgress()), pending: flag === null && hasTour }
}
