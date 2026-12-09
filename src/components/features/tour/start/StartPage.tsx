'use client'

import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { BuddgetWordmark } from '@/components/brand/BuddgetWordmark'
import { IconButton } from '@/components/ui/IconButton'
import { useTourStartCopy } from '@/lib/i18n/tourStartCopy'

/** A full-screen start page: the wordmark or a back button on top, the page, then its actions pinned above the home indicator. */
export function StartPage({ onBack, aside, footer, children }: { onBack?: () => void; aside?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const c = useTourStartCopy()
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col ps-[max(1.5rem,env(safe-area-inset-left,0px))] pe-[max(1.5rem,env(safe-area-inset-right,0px))] pt-[calc(env(safe-area-inset-top,0px)+0.625rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
      <div className="flex min-h-11 items-center justify-between gap-2">
        {onBack ? (
          <IconButton variant="ghost" aria-label={c.back} onClick={onBack} className="-ms-3">
            <ChevronLeft className="rtl:rotate-180" />
          </IconButton>
        ) : (
          <BuddgetWordmark height={22} />
        )}
        {aside}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      {footer ? <div className="flex flex-col gap-2 pt-3">{footer}</div> : null}
    </div>
  )
}
