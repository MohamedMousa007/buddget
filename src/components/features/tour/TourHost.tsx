'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { doneSoFar, hasActivatedActivePlan, useTourProgress } from '@/hooks/useSetupProgress'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { registerBackGuard } from '@/lib/navigation/backGuard'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'
import { isNative } from '@/lib/native/isNative'
import { TOUR_FLAG, atFinish, currentStop, pauseTour, skipTourStop, tourRunning, tourStops } from '@/lib/onboarding/tour'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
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
import { TourSpotlight } from './TourSpotlight'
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
  // The cached record can be stale: nothing renders from it until the first pull has settled it.
  const synced = useSettingsStore((s) => !!user && s.serverSyncedFor === user.id)
  useTourGate()
  if (flagOn !== true || !synced || !record?.tour || path === '/start') return null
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
  const hasActivePlan = useFinanceStore(hasActivatedActivePlan)
  const setPausedNow = useTourSession((s) => s.setPausedNow)
  const path = useNavPath()
  const [confirming, setConfirming] = useState(false)
  const confirmingRef = useRef(confirming)
  const layout = useTourLayout(null)
  const stops = tourStops(isNative())
  const stop = currentStop(tour.stop, stops)
  useEffect(() => setPausedNow(false), [setPausedNow])
  useEffect(() => {
    confirmingRef.current = confirming
  })

  // Hardware back: with the confirm open it closes it, on any other beat it opens it. Sheets register later, so they close first.
  const finished = atFinish(tour, stops, hasActivePlan)
  useEffect(() => {
    if (finished) return
    return registerBackGuard(() => {
      setConfirming(!confirmingRef.current)
      return true
    })
  }, [finished])
  // The pause question is modal: a profile menu the user opened under it closes.
  useEffect(() => {
    if (confirming) useTourSession.getState().closeMenu()
  }, [confirming])
  // Browser back moves the page; the confirm still goes away with it.
  useEffect(() => {
    if (!confirming) return
    const close = () => setConfirming(false)
    window.addEventListener('popstate', close)
    return () => window.removeEventListener('popstate', close)
  }, [confirming])

  if (finished) return <TourFinish />

  const closeSheets = () => useSettingsStore.getState().setActiveModal(null)

  const pause = () => {
    const sheetOpen = !!document.querySelector('[role="dialog"][data-modal-layer]')
    useTourSession.getState().setResumePath(sheetOpen ? null : path)
    closeSheets()
    setPausedNow(true)
    pauseTour()
    navigate('/flow')
  }

  return (
    <>
      <TourBar stop={stop} index={stops.indexOf(stop) + 1} total={stops.length} onSkip={() => {
          closeSheets()
          skipTourStop()
        }} onClose={() => setConfirming(true)} />
      {confirming ? <TourSpotlight hole={null} sheetOpen={layout?.sheetOpen} block /> : null}
      {confirming ? (
        <TourBubble
          mode="mid"
          title={copy.pause.title}
          text={copy.pause.body(doneSoFar(progress, stop), progress.total)}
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
