'use client'

import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { writeOnboardingRecord } from '@/components/features/onboarding/useOnboarding'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { pushAnswer, requestPush } from '@/lib/notifications/pushPermission'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { BrandedPopup } from './BrandedPopup'

/**
 * The compact reminders card before the finish: Buddgy with a bell, the four topics the app really sends, two actions.
 * Allow raises the OS dialog; "Not now" is asked again after a month. The tour moves on either way.
 * Showing it already counts as "Not now", so an app closed on the card (or right after it) does not raise it again.
 */
export function NotifyPopup({ onDone }: { onDone: () => void }) {
  const copy = useTourCopy().notify
  const language = useFinanceStore((s) => s.settings.language)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    writeOnboardingRecord(pushAnswer(false))
  }, [])

  const allow = async () => {
    setBusy(true)
    try {
      writeOnboardingRecord(pushAnswer(await requestPush(language)))
    } finally {
      setBusy(false)
      onDone()
    }
  }
  return (
    <BrandedPopup
      size="compact"
      title={copy.title}
      body={copy.body}
      badge={<Bell aria-hidden />}
      primary={{ label: copy.allow, onClick: () => void allow(), loading: busy }}
      ghost={{ label: copy.notNow, onClick: onDone }}
    >
      <ul className="flex flex-col gap-1.5 rounded-2xl bg-[var(--color-brand-elevated)] px-3.5 py-3 dark:bg-[var(--color-brand-sunken)]">
        {copy.topics.map((t) => (
          <li key={t.label} className="flex items-baseline gap-2 text-[0.8125rem] leading-snug">
            <span className="shrink-0 font-semibold">{t.label}</span>
            <span dir="auto" className="min-w-0 truncate text-[var(--color-brand-text-secondary)] max-[340px]:hidden">{t.detail}</span>
          </li>
        ))}
      </ul>
    </BrandedPopup>
  )
}
