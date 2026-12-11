'use client'

import { useEffect, useRef, useState } from 'react'
import { SmsLockHero } from '@/components/onboarding/sms/SmsLockHero'
import { SmsSetupGuide } from '@/components/onboarding/sms/SmsSetupGuide'
import { useSmsTracking } from '@/hooks/useSmsTracking'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { isIOS } from '@/lib/native/isNative'
import { guideVariantFor, useIosMajor } from '@/lib/native/iosVersion'
import { leaveSmsStop } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { BrandedPopup } from './BrandedPopup'

/**
 * Bank messages (apps only): a branded pop-up for this phone, then today's SMS setup as it is. Android asks for the SMS
 * permission through `useSmsTracking().toggle`; iPhone opens the real Shortcut guide for its iOS version at the
 * walkthrough, since the pop-up was its intro. On only when this phone is armed; anything else moves on as a skip.
 */
export function SmsStop() {
  const copy = useTourCopy()
  const sms = useSmsTracking({ withDeviceSms: true })
  const iosMajor = useIosMajor()
  const ios = isIOS()
  const [guide, setGuide] = useState(false)
  const [busy, setBusy] = useState(false)
  const left = useRef(false)
  const claimed = useRef(false)

  const leave = (armed: boolean) => {
    if (left.current) return
    left.current = true
    leaveSmsStop(armed)
  }

  // A phone that already collects bank texts has nothing to set up here.
  useEffect(() => {
    if (sms.isEnabled && !busy && !guide) leave(true)
  })

  const turnOn = async () => {
    setBusy(true)
    await sms.toggle(true)
    // toggle() stays off quietly on a denial or a failed token fetch; this phone's own state is the outcome, not the account's synced setting.
    const { getSmsBridgeStatus } = await import('@/lib/native/smsTracker')
    leave(!!(await getSmsBridgeStatus())?.enabled)
  }

  const complete = async () => {
    const ok = await sms.completeIosSetup()
    if (ok) claimed.current = true
    return ok
  }

  if (guide && iosMajor !== undefined) {
    return <SmsSetupGuide variant={guideVariantFor(iosMajor)} start="walkthrough" onClose={() => leave(claimed.current)} onComplete={complete} error={sms.error} />
  }

  return (
    <BrandedPopup
      title={copy.sms.title}
      body={ios ? copy.sms.bodyIos : copy.sms.bodyAndroid}
      primary={ios
        ? { label: copy.sms.setUp, onClick: () => setGuide(true), loading: iosMajor === undefined && guide }
        : { label: copy.sms.turnOn, onClick: () => void turnOn(), loading: busy }}
      ghost={{ label: copy.later, onClick: () => leave(false) }}
      dismissable={false}
    >
      <div className="flex h-[min(300px,36dvh)] w-full justify-center overflow-hidden bg-[var(--color-brand-bg)]">
        <SmsLockHero platform={ios ? 'ios' : 'android'} story={copy.sms.story} />
      </div>
    </BrandedPopup>
  )
}
