'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { captureAppError, reportIdOf, subscribeReports } from '@/lib/crash/init'
import { useT } from '@/lib/i18n'

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const t = useT().systemPages.routeError
  const reportId = useSyncExternalStore(subscribeReports, () => reportIdOf(error), () => undefined)

  useEffect(() => {
    console.error(error)
    captureAppError(error, 'route')
  }, [error])

  return (
    <div className="min-h-[50vh] flex items-center justify-center p-6">
      <div className="text-center max-w-md space-y-4">
        <h2 className="text-lg font-bold text-[var(--color-brand-text-primary)]">{t.title}</h2>
        <p className="text-sm text-[var(--color-brand-text-muted)]">{error.message}</p>
        {reportId ? (
          <p dir="auto" className="font-mono-numbers text-xs text-[var(--color-brand-text-muted)]">{t.report(reportId.slice(0, 8))}</p>
        ) : null}
        <Button size="touch" onClick={reset}>
          {t.retry}
        </Button>
      </div>
    </div>
  )
}
