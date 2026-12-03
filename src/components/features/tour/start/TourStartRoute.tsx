'use client'

import { useEffect, useRef } from 'react'
import { useTourEntryState } from '@/components/features/onboarding/useOnboardingState'
import { navigate } from '@/lib/navigation/navigate'
import { resumeTour } from '@/lib/onboarding/tour'
import { TourStart } from './TourStart'

/** `/start` under `onboarding_v2`: the start screens until the tour begins; after that it resumes the tour on Flow. */
export function TourStartRoute() {
  const { ready, state, record } = useTourEntryState()
  const settled = useRef(false)
  const open = !record?.tour && (state !== 'hidden' || (!!record && !record.doneAt))

  useEffect(() => {
    if (!ready || settled.current) return
    settled.current = true
    if (open) return
    if (record?.tour?.paused) resumeTour()
    navigate('/flow', { replace: true })
  }, [ready, open, record?.tour?.paused])

  return open ? <TourStart /> : null
}
