'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { BuddgyIcon, type BuddgyMood } from '@/components/ai/BuddgyIcon'
import { Button } from '@/components/ui/button'
import { useDismissable } from '@/hooks/useDismissable'
import { cn } from '@/lib/utils'
import type { TourAction } from './TourBubble'

export interface BrandedPopupProps {
  title: string
  body: string
  mood?: BuddgyMood
  /** Default: the animated hero under the why. Compact: a short list. */
  children?: ReactNode
  primary: TourAction & { loading?: boolean }
  /** The quiet second choice; Android back and Escape take it too. There is no close button. Without it, Back and Escape are left to the page behind. */
  ghost?: TourAction
  /** Default and compact are a card over the dim; full is the whole screen under the bar (the finish line and the Pro card). */
  size?: 'default' | 'compact' | 'full'
  /** A small mark on Buddgy's corner (the reminders bell). */
  badge?: ReactNode
  /** False inside a running stop: back and Escape fall through to the tour, which asks to pause, instead of taking the ghost. Default true. */
  dismissable?: boolean
}

/**
 * The tour's centred branded moment over a uniform scrim: Buddgy on top with the why, a hero, two actions. Below the
 * tour bar, so Skip and pause still work; not a `data-modal-layer`, so the tour never reads it as a sheet.
 */
export function BrandedPopup({ title, body, mood = 'talking', children, primary, ghost, size = 'default', badge, dismissable = true }: BrandedPopupProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLElement>(null)
  useDismissable(dismissable && !!ghost, () => ghost?.onClick())
  useEffect(() => {
    panelRef.current?.focus()
  }, [])
  const compact = size === 'compact'
  const full = size === 'full'

  return (
    <div
      className={cn(
        full
          ? 'tour-full fixed inset-0 flex flex-col ps-[max(1rem,env(safe-area-inset-left,0px))] pe-[max(1rem,env(safe-area-inset-right,0px))] pt-[calc(var(--tour-bar-h,0px)+env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)]'
          : 'tour-popup fixed inset-0 flex items-center justify-center px-4 pt-[calc(var(--tour-bar-h,0px)+env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)]',
      )}
    >
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'flex w-full flex-col text-[var(--color-brand-text-primary)] outline-none',
          full
            ? 'mx-auto min-h-0 max-w-md flex-1'
            : cn(
                'max-h-full overflow-hidden rounded-3xl border border-[var(--color-brand-border)] bg-[var(--color-brand-card)] shadow-[var(--shadow-lg)] dark:border-[var(--color-brand-border-strong)] dark:bg-[var(--color-brand-elevated)]',
                compact ? 'max-w-[320px]' : 'max-w-[360px]',
              ),
        )}
      >
        <div className={cn('flex shrink-0 flex-col items-center px-5 text-center', compact ? 'pb-2 pt-3.5' : 'pb-3 pt-4')}>
          <span className="relative inline-flex">
            <BuddgyIcon mood={mood} size={compact ? 44 : 56} filled alive />
            {badge ? <span className="absolute -bottom-0.5 -end-1.5 flex size-5 items-center justify-center rounded-full bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)] ring-2 ring-[var(--color-brand-card)] dark:ring-[var(--color-brand-elevated)] [&_svg]:size-3">{badge}</span> : null}
          </span>
          <h2 id={titleId} className={cn('mt-1.5 font-bold leading-tight tracking-[-0.02em]', compact ? 'text-[1.0625rem]' : 'text-[1.1875rem]')}>{title}</h2>
          <p className="mt-1 text-[0.84375rem] leading-snug text-[var(--color-brand-text-secondary)] [text-wrap:pretty]">{body}</p>
        </div>
        {children ? <div className={compact ? 'px-5' : cn('relative flex min-h-[120px] flex-1', !full && 'overflow-hidden')}>{children}</div> : null}
        <div className={cn('flex shrink-0 flex-col gap-1 px-5', compact ? 'pb-4 pt-3' : 'pb-5 pt-3')}>
          <Button size="cta-block" className="font-semibold" loading={primary.loading} onClick={primary.onClick}>{primary.label}</Button>
          {ghost ? (
            <Button variant="ghost" size="touch" className="w-full" disabled={primary.loading} onClick={ghost.onClick}>{ghost.label}</Button>
          ) : null}
        </div>
      </section>
    </div>
  )
}
