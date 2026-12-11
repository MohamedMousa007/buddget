'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { captureAppError, reportIdOf, subscribeReports } from '@/lib/crash/init'
import { en } from '@/lib/i18n/dictionaries/en'
import { ar } from '@/lib/i18n/dictionaries/ar'
import { readStoredLocale } from '@/lib/i18n/readStoredLocale'
import type { Locale } from '@/lib/i18n/types'
import { appFontClasses } from '@/lib/fonts/appFonts'
import './globals.css'

const noSubscription = () => () => {}

/** Shown when the root layout itself fails, so it carries its own html and body. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const reportId = useSyncExternalStore(subscribeReports, () => reportIdOf(error), () => undefined)
  // The server render has no stored settings: English there, the stored language once on the device.
  const locale = useSyncExternalStore<Locale>(noSubscription, readStoredLocale, () => 'en')
  const t = (locale === 'ar' ? ar : en).systemPages.rootError

  useEffect(() => {
    console.error(error)
    captureAppError(error, 'root')
  }, [error])

  return (
    <html lang={locale} dir="ltr" data-locale={locale}>
      <body className={`${appFontClasses} font-sans antialiased bg-[var(--color-brand-bg,#fff)]`}>
        {/* The whole page when the app shell itself failed: it carries the main landmark and the page's one h1. */}
        <main className="min-h-screen flex items-center justify-center p-6">
          <div className="text-center max-w-md space-y-4">
            <h1 className="text-lg font-bold text-[var(--color-brand-text-primary)]">{t.title}</h1>
            <p className="text-sm text-[var(--color-brand-text-muted)]">{t.body}</p>
            {reportId ? (
              <p dir="auto" className="font-mono-numbers text-xs text-[var(--color-brand-text-muted)]">{t.report(reportId.slice(0, 8))}</p>
            ) : null}
            <Button size="touch" onClick={reset}>
              {t.retry}
            </Button>
          </div>
        </main>
      </body>
    </html>
  )
}
