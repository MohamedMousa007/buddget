'use client'

import { useEffect } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { TourStartRoute } from '@/components/features/tour/start/TourStartRoute'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { navigate } from '@/lib/navigation/navigate'
import { TOUR_FLAG } from '@/lib/onboarding/tour'
import { OnboardingJourney } from './OnboardingJourney'
import { useOnboarding } from './useOnboarding'
import { useOnboardingState } from './useOnboardingState'

/** `/start`: the v2 start screens when `onboarding_v2` is on, else the v1 journey. */
export function OnboardingRoute() {
  const { user } = useAuth()
  const tourOn = useFeatureFlag(TOUR_FLAG, !!user)
  if (tourOn === null) return null
  return tourOn ? <TourStartRoute /> : <JourneyRoute />
}

/** The journey for a new account, or for one that left it and chose to continue. Anyone else goes to Flow. */
function JourneyRoute() {
  const { state, ready } = useOnboardingState()
  const { record } = useOnboarding()
  // Leaving sets skippedAt, which hides the automatic offer; the Flow card still reopens a started, unfinished journey.
  const open = state !== 'hidden' || (!!record && !record.doneAt)

  useEffect(() => {
    if (ready && !open) navigate('/flow', { replace: true })
  }, [ready, open])

  return open ? <OnboardingJourney /> : null
}
