'use client'

import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { KeyboardFooter } from '@/components/features/budget/planner/KeyboardFooter'
import { BuddgetWordmark } from '@/components/brand/BuddgetWordmark'
import { IconButton } from '@/components/ui/IconButton'
import { useTourStartCopy } from '@/lib/i18n/tourStartCopy'

/**
 * A full-screen start page: the wordmark or a back button on top, the page, then its actions pinned above the home indicator.
 * The shell's <main> already pads the top inset (and the desktop header), so the page fills only what is left below it.
 */
export function StartPage({ onBack, aside, footer, stickyFooter, children }: { onBack?: () => void; aside?: ReactNode; footer?: ReactNode; /** Hold the footer at the bottom of the window, above the keyboard. */ stickyFooter?: boolean; children: ReactNode }) {
  const c = useTourStartCopy()
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-env(safe-area-inset-top,0px)-var(--tour-bar-h,0px))] w-full max-w-md flex-col ps-[max(1.5rem,env(safe-area-inset-left,0px))] pe-[max(1.5rem,env(safe-area-inset-right,0px))] pt-2.5 lg:min-h-[calc(100dvh-var(--app-header-h-lg)-var(--tour-bar-h,0px))] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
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
      {!footer ? null : stickyFooter ? <KeyboardFooter tabBar={false}>{footer}</KeyboardFooter> : <div className="flex flex-col gap-2 pt-3">{footer}</div>}
    </div>
  )
}
