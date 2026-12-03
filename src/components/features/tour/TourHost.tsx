'use client'

import { useState } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { useTourProgress } from '@/hooks/useSetupProgress'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { useTourCopy, type TourCopy } from '@/lib/i18n/tourCopy'
import { isNative } from '@/lib/native/isNative'
import { TOUR_FLAG, currentStop, nextTourStop, pauseTour, skipTourStop, tourStops } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { TourRecord, TourStopId } from '@/lib/store/types'
import { holeBox } from './geometry'
import { TourBar } from './TourBar'
import { TourBubble } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { useTourLayout } from './useTourLayout'

interface StopScript {
  target: string
  pad?: number
  say: (c: TourCopy) => { title: string; text?: string }
}

/** What each stop shows first. Only Flow is scripted in phase 1; the other stops get theirs in their own phases. */
const SCRIPTS: Partial<Record<TourStopId, StopScript>> = {
  flow: { target: 'flow', say: (c) => c.flowIntro },
}

/** The guided tour's bar, spotlight and bubble. Renders nothing unless `onboarding_v2` is on and a tour is running. */
export function TourHost() {
  const { user } = useAuth()
  const flagOn = useFeatureFlag(TOUR_FLAG, !!user)
  const tour = useFinanceStore((s) => s.profile.financialProfile?.onboarding?.tour)
  if (flagOn !== true || !tour || tour.paused) return null
  return <ActiveTour tour={tour} />
}

function ActiveTour({ tour }: { tour: TourRecord }) {
  const copy = useTourCopy()
  const progress = useTourProgress()
  const [confirming, setConfirming] = useState(false)
  const stops = tourStops(isNative())
  const stop = currentStop(tour.stop, stops)
  const script = confirming ? undefined : SCRIPTS[stop]
  const layout = useTourLayout(script?.target ?? null)
  const hole = layout?.target ? holeBox(layout.target, script?.pad ?? 6, layout.vw, layout.vh) : null
  const said = script?.say(copy)

  return (
    <>
      <TourBar stop={stop} index={stops.indexOf(stop) + 1} total={stops.length} onSkip={() => skipTourStop()} onClose={() => setConfirming(true)} />
      {confirming ? (
        <TourBubble
          mode="mid"
          title={copy.pause.title}
          text={copy.pause.body(progress.doneCount, progress.total)}
          primary={{ label: copy.pause.keepGoing, onClick: () => setConfirming(false) }}
          ghost={{ label: copy.pause.pause, onClick: () => pauseTour() }}
          hole={null}
          sheetTop={null}
          vh={layout?.vh ?? 0}
        />
      ) : null}
      {said && layout ? (
        <>
          <TourSpotlight hole={hole} />
          <TourBubble
            title={said.title}
            text={said.text}
            primary={{ label: copy.next, onClick: () => nextTourStop() }}
            hole={hole}
            sheetTop={layout.sheetTop}
            vh={layout.vh}
          />
        </>
      ) : null}
    </>
  )
}
