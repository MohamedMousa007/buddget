'use client'

import { useOptionalAuth } from '@/components/auth/auth-context'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { useNavPath } from '@/lib/navigation/navStore'
import { TOUR_FLAG, tourRunning } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'

/** The v2 start screens or a running tour are on screen: floating extras (the Buddgy orb) step aside. False with the flag off. */
export function useTourOn(): boolean {
  const user = useOptionalAuth()?.user
  const flagOn = useFeatureFlag(TOUR_FLAG, !!user)
  const record = useFinanceStore((s) => s.profile.financialProfile?.onboarding)
  const path = useNavPath()
  return flagOn === true && (path === '/start' || tourRunning(record))
}
