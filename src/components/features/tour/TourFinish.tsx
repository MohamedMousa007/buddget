'use client'

import { useState } from 'react'
import { isNative } from '@/lib/native/isNative'
import { navigate } from '@/lib/navigation/navigate'
import { finishTour } from '@/lib/onboarding/tour'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { NotifyPopup } from './NotifyPopup'
import { ProReveal, useProRevealDue } from './ProReveal'
import { TourDone } from './TourDone'

type Step = 'notify' | 'done' | 'pro'

/**
 * After Budget: the reminders card (apps only, when never answered), the finish line, the Pro card once, then Flow with
 * the user's own data. Landing writes `doneAt`, so the tour never starts again. Nothing shows while the first plan's cheer is open.
 */
export function TourFinish() {
  const answered = useFinanceStore((s) => !!s.profile.financialProfile?.onboarding?.push)
  const [step, setStep] = useState<Step>(() => (isNative() && !answered ? 'notify' : 'done'))
  const proDue = useProRevealDue()
  const hold = useTourSession((s) => s.holdFinish)
  const land = () => {
    finishTour()
    navigate('/flow', { replace: true })
  }

  if (hold) return null
  if (step === 'notify') return <NotifyPopup onDone={() => setStep('done')} />
  if (step === 'done') return <TourDone onNext={() => (proDue ? setStep('pro') : land())} />
  return <ProReveal variant="finish" onDone={land} />
}
