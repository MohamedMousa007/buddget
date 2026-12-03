'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { useTourProgress } from '@/hooks/useSetupProgress'
import { isLivePlan } from '@/lib/budget/activePlan'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'
import { isNative } from '@/lib/native/isNative'
import { TOUR_FLAG, atFinish, currentStop, pauseTour, skipTourStop, tourRunning, tourStops } from '@/lib/onboarding/tour'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { TourRecord } from '@/lib/store/types'
import { AccountsStop } from './AccountsStop'
import { BudgetStop } from './BudgetStop'
import { DebtsStop } from './DebtsStop'
import { FlowStop } from './FlowStop'
import { GoalsStop } from './GoalsStop'
import { IncomeStop } from './IncomeStop'
import { ProReveal, useProRevealDue } from './ProReveal'
import { SavingsStop } from './SavingsStop'
import { TourBar } from './TourBar'
import { TourBubble } from './TourBubble'
import { TourFinish } from './TourFinish'
import { SmsStop } from './SmsStop'
import { SubsStop } from './SubsStop'
import { useTourGate } from './useTourGate'
import { useTourLayout } from './useTourLayout'

/** The guided tour's bar, spotlight and bubble. Renders nothing unless `onboarding_v2` is on and a tour is running. */
export function TourHost() {
  const { user } = useAuth()
  const flagOn = useFeatureFlag(TOUR_FLAG, !!user)
  const record = useFinanceStore((s) => s.profile.financialProfile?.onboarding)
  const path = useNavPath()
  useTourGate()
  if (flagOn !== true || !record?.tour || path === '/start') return null
  return tourRunning(record) ? <ActiveTour tour={record.tour} /> : <PauseReveal />
}

/** The Pro card, once, right after the user pauses (never after "Explore on my own"). */
function PauseReveal() {
  const pausedNow = useTourSession((s) => s.pausedNow)
  const setPausedNow = useTourSession((s) => s.setPausedNow)
  const due = useProRevealDue()
  return pausedNow && due ? <ProReveal variant="pause" onDone={() => setPausedNow(false)} /> : null
}

function ActiveTour({ tour }: { tour: TourRecord }) {
  const copy = useTourCopy()
  const progress = useTourProgress()
  const hasActivePlan = useFinanceStore((s) => s.budgetPlans.some((p) => p.id === s.activeBudgetPlanId && isLivePlan(p)))
  const setPausedNow = useTourSession((s) => s.setPausedNow)
  const [confirming, setConfirming] = useState(false)
  const layout = useTourLayout(null)
  const stops = tourStops(isNative())
  const stop = currentStop(tour.stop, stops)
  useEffect(() => setPausedNow(false), [setPausedNow])

  if (atFinish(tour, stops, hasActivePlan)) return <TourFinish />

  const pause = () => {
    setPausedNow(true)
    pauseTour()
    navigate('/flow')
  }

  return (
    <>
      <TourBar stop={stop} index={stops.indexOf(stop) + 1} total={stops.length} onSkip={() => skipTourStop()} onClose={() => setConfirming(true)} />
      {confirming ? (
        <TourBubble
          mode="mid"
          title={copy.pause.title}
          text={copy.pause.body(progress.doneCount, progress.total)}
          primary={{ label: copy.pause.keepGoing, onClick: () => setConfirming(false) }}
          ghost={{ label: copy.pause.pause, onClick: pause }}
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
      {stop === 'budget' ? <BudgetStop quiet={confirming} /> : null}
    </>
  )
}
