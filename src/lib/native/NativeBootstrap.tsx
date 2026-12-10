'use client'

import { useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isNative } from '@/lib/native/isNative'
import { registerPushNotifications } from '@/lib/native/pushNotifications'
import { cleanupOldReceiptImages } from '@/lib/native/receiptImages'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { heldRecords } from '@/lib/onboarding/held'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { onboardingState } from '@/lib/onboarding/eligibility'
import { TOUR_FLAG } from '@/lib/onboarding/tour'
import { journeyHoldsPush, pushBootAction } from '@/lib/onboarding/pushPolicy'
import { checkPushPermission } from '@/lib/native/pushPermission'
import { PushPrePromptSheet } from '@/components/features/notifications/PushPrePromptSheet'
import { writeOnboardingRecord } from '@/components/features/onboarding/useOnboarding'
import { pushAnswer } from '@/lib/notifications/pushPermission'
import { notifyCheck } from '@/hooks/useNotifyDecision'

interface NativeBootstrapProps {
  session: Session | null
}

/**
 * Runs after a Supabase session is available inside the Capacitor shell:
 *
 *  1. Registers the device for FCM/APNS push (`/api/push/register`), re-running
 *     on account switch (keyed by userId).
 *  2. On Android, kicks off the SMS retriever loop (Egypt-first bank parsing).
 *
 * No-op on web (PWA / desktop browsers) — web has no OS push and uses the
 * in-app notification center + the iOS-Shortcut SMS bridge instead.
 */
export function NativeBootstrap({ session }: NativeBootstrapProps) {
  const language = useFinanceStore((s) => s.settings.language)

  // Read the token via a ref at call time. Keying the effect on access_token
  // re-ran the ENTIRE bootstrap (permission request, FCM register, SMS resume)
  // on every token refresh — once per hour and on each foreground churn.
  const tokenRef = useRef<string | null>(null)
  useEffect(() => {
    tokenRef.current = session?.access_token ?? null
  }, [session?.access_token])

  const userId = session?.user?.id ?? null
  const createdAtRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    createdAtRef.current = session?.user?.created_at
  }, [session?.user?.created_at])
  const flagOn = useFeatureFlag('onboarding_v1', !!userId)
  const tourOn = useFeatureFlag(TOUR_FLAG, !!userId)
  // The first sync decides whether this is a new account that should be asked inside the setup journey instead.
  const synced = useSettingsStore((s) => !!userId && s.serverSyncedFor === userId)
  const bootstrapped = useRef<string | null>(null)
  const [askPush, setAskPush] = useState(false)
  const [otherPhones, setOtherPhones] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    if (!isNative()) return
    if (!synced || flagOn === null || tourOn === null) return
    if (bootstrapped.current === userId) return
    bootstrapped.current = userId

    void cleanupOldReceiptImages()
    // The retired home-screen widget mirror left a financial snapshot in Preferences (and so in backups).
    void import('@capacitor/preferences').then(({ Preferences }) => Preferences.remove({ key: 'buddget.widget.snapshot.v1' })).catch(() => {})

    void (async () => {
      const accessToken = tokenRef.current
      if (!accessToken) return
      try {
        const f = useFinanceStore.getState()
        const record = f.profile.financialProfile?.onboarding
        // The v2 tour asks for notifications itself at its finish, like the journey did.
        const journeyOpen = journeyHoldsPush(onboardingState({
          flagOn: flagOn || tourOn, profileLoaded: true, record, accountCreatedAt: createdAtRef.current,
          ...heldRecords(f),
        }), record)
        // The OS dialog never appears at boot: a phone that was never asked sees the app's own pre-prompt first.
        const action = pushBootAction(await checkPushPermission(), record, journeyOpen, useSettingsStore.getState().pushOptOut)
        if (action === 'skip') return
        if (action === 'ask') {
          // Showing the ask counts as "Not now", so an app closed on the sheet does not raise it on the next open.
          writeOnboardingRecord(record ? pushAnswer(false) : { ...pushAnswer(false), doneAt: new Date().toISOString() })
          setAskPush(true)
          return
        }
        // A phone that is not the main one asks first when another phone already gets notifications: the same sheet, its second step.
        const check = await notifyCheck()
        // "Keep this one quiet" is stored on the server too, so it survives a sign-out that cleared the local opt-out.
        if (check.ask && check.quiet) {
          useSettingsStore.getState().setPushOptOut(true)
          return
        }
        if (check.ask) {
          setOtherPhones(check.names)
          setAskPush(true)
          return
        }
        await registerPushNotifications({
          accessToken,
          userId,
          locale: language,
          notify: check.explicit ? true : undefined,
        })
      } catch (e) {
        console.error('[native-bootstrap] push register failed', e)
      }
      // SMS bridge arming lives in AppShell's SmsStartupSync — the single
      // path that writes the native token (ingest token only, never the JWT).
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, synced, flagOn, tourOn]) // once per signed-in user, after the first sync — token read from ref, language at first-run value

  return <PushPrePromptSheet open={askPush} otherPhones={otherPhones} onClose={() => { setAskPush(false); setOtherPhones(null) }} />
}
