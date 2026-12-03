'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { TOUR_FLAG } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { finishSetupProgress, useSetupProgress, useTourProgress, type FinishSetup } from './useSetupProgress'

/** Finish setup's progress for the avatar ring, the profile menu row and Settings: tour stops under `onboarding_v2`, else the checklist. */
export function useFinishSetup(): FinishSetup {
  const { user } = useAuth()
  const flagOn = useFeatureFlag(TOUR_FLAG, !!user) === true
  const hasTour = useFinanceStore((s) => !!s.profile.financialProfile?.onboarding?.tour)
  return finishSetupProgress(flagOn, hasTour, useSetupProgress(), useTourProgress())
}
