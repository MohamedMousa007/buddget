'use client'

import { useEffect } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { useTourEntryState } from '@/components/features/onboarding/useOnboardingState'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'

/** Accounts already sent to the start screens in this session; leaving never brings them back on its own. */
const offered = new Set<string>()

/** Under `onboarding_v2`, sends a new account (or one that left the start screens unfinished) to `/start` once. */
export function useTourGate() {
  const { user } = useAuth()
  const path = useNavPath()
  const { ready, needsStart } = useTourEntryState()

  useEffect(() => {
    if (!user || !ready || !needsStart || offered.has(user.id)) return
    offered.add(user.id)
    if (path !== '/start') navigate('/start', { replace: true })
  }, [user, ready, needsStart, path])
}
