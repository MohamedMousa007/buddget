'use client'

import { useState } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { useTourProgress } from '@/hooks/useSetupProgress'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { useTourCopy, type TourCopy } from '@/lib/i18n/tourCopy'
import { useNavPath } from '@/lib/navigation/navStore'
import { isNative } from '@/lib/native/isNative'
import { TOUR_FLAG, currentStop, nextTourStop, pauseTour, skipTourStop, tourStops } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { TourRecord, TourStopId } from '@/lib/store/types'
import { AccountsStop } from './AccountsStop'
import { DebtsStop } from './DebtsStop'
import { FlowStop } from './FlowStop'
import { GoalsStop } from './GoalsStop'
import { IncomeStop } from './IncomeStop'
import { holeBox } from './geometry'
import { SavingsStop } from './SavingsStop'
import { TourBar } from './TourBar'
import { TourBubble } from './TourBubble'
import { SmsStop } from './SmsStop'
import { SubsStop } from './SubsStop'
import { TourSpotlight } from './TourSpotlight'
import { useTourGate } from './useTourGate'
import { useTourLayout } from './useTourLayout'

interface StopScript {
  target: string
  pad?: number
  say: (c: TourCopy) => { title: string; text?: string }
}

type OwnStop = 'flow' | 'accounts' | 'sms' | 'income' | 'subs' | 'savings' | 'debts' | 'goals'

/** What each stop shows first; each stop gets its script in its own phase. Flow to Goals have their own components. */
const SCRIPTS: Partial<Record<Exclude<TourStopId, OwnStop>, StopScript>> = {}
const OWN: ReadonlySet<TourStopId> = new Set<OwnStop>(['flow', 'accounts', 'sms', 'income', 'subs', 'savings', 'debts', 'goals'])

/** The guided tour's bar, spotlight and bubble. Renders nothing unless `onboarding_v2` is on and a tour is running. */
export function TourHost() {
  const { user } = useAuth()
  const flagOn = useFeatureFlag(TOUR_FLAG, !!user)
  const tour = useFinanceStore((s) => s.profile.financialProfile?.onboarding?.tour)
  const path = useNavPath()
  useTourGate()
  if (flagOn !== true || !tour || tour.paused || path === '/start') return null
  return <ActiveTour tour={tour} />
}

function ActiveTour({ tour }: { tour: TourRecord }) {
  const copy = useTourCopy()
  const progress = useTourProgress()
  const [confirming, setConfirming] = useState(false)
  const stops = tourStops(isNative())
  const stop = currentStop(tour.stop, stops)
  const script = confirming || OWN.has(stop) ? undefined : SCRIPTS[stop as Exclude<TourStopId, OwnStop>]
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
      {stop === 'flow' && !confirming ? <FlowStop /> : null}
      {stop === 'accounts' ? <AccountsStop quiet={confirming} /> : null}
      {stop === 'sms' && !confirming ? <SmsStop /> : null}
      {stop === 'income' ? <IncomeStop quiet={confirming} /> : null}
      {stop === 'subs' ? <SubsStop quiet={confirming} /> : null}
      {stop === 'savings' ? <SavingsStop quiet={confirming} /> : null}
      {stop === 'debts' ? <DebtsStop quiet={confirming} /> : null}
      {stop === 'goals' ? <GoalsStop quiet={confirming} /> : null}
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
