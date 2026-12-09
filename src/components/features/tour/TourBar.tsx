'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import { BuddgyIcon } from '@/components/ai/BuddgyIcon'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/IconButton'
import { Progress, ProgressIndicator, ProgressTrack } from '@/components/ui/progress'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import type { TourStopId } from '@/lib/store/types'

export interface TourBarProps {
  stop: TourStopId
  /** 1-based: the stop you are on, not how many are done. */
  index: number
  total: number
  onSkip: () => void
  onClose: () => void
}

/** The strip's own height under the status bar (`h-13`): 44px controls with 4px above and below. */
const BAR_H = '3.25rem'

/**
 * The teal tour strip, merged with the status bar so it reads as chrome outside the dimmed app. The progress bar
 * gives way first on narrow screens; the stop name keeps its room.
 */
export function TourBar({ stop, index, total, onSkip, onClose }: TourBarProps) {
  const copy = useTourCopy()
  // The shell's header and page start below the bar while it shows, instead of sitting under it.
  useEffect(() => {
    const root = document.documentElement.style
    root.setProperty('--tour-bar-h', BAR_H)
    return () => void root.removeProperty('--tour-bar-h')
  }, [])
  return (
    <div data-tour-layer className="tour-bar fixed top-0 start-0 end-0 safe-area-top safe-area-x bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)] [--flow-band-fg:var(--color-brand-on-primary)] [--flow-band-mix:color-mix(in_oklab,var(--color-brand-primary)_82%,var(--color-brand-text-primary))]">
      <div className="flex h-13 items-center gap-2 py-1 ps-3 pe-3 text-[0.78125rem]">
        <BuddgyIcon mood="awake" size={20} animated={false} className="shrink-0" />
        <span className="min-w-0 truncate font-semibold">
          {copy.stops[stop]}
          <span className="ms-1 font-mono-numbers text-[color-mix(in_srgb,var(--color-brand-on-primary)_70%,transparent)]">
            {index}/{total}
          </span>
        </span>
        <Progress value={Math.round((index / total) * 100)} aria-label={copy.progress} className="min-w-0 flex-1 basis-0 gap-0">
          <ProgressTrack className="bg-[color-mix(in_srgb,var(--color-brand-on-primary)_25%,transparent)]">
            <ProgressIndicator className="bg-[var(--color-brand-on-primary)]" />
          </ProgressTrack>
        </Progress>
        <Button variant="onBand" size="touch" className="shrink-0 rounded-full" onClick={onSkip}>
          {copy.skip}
        </Button>
        <IconButton variant="onBand" size="md" shape="round" className="shrink-0" aria-label={copy.exit} onClick={onClose}>
          <X strokeWidth={2.4} />
        </IconButton>
      </div>
    </div>
  )
}
