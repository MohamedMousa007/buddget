'use client'

import { Check, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { tourRows, useTourProgress, type TourRow } from '@/hooks/useSetupProgress'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { resumeFromPause, resumeTourAt } from '@/lib/onboarding/tour'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { cn } from '@/lib/utils'
import { TOUR_STOP_MAP } from './tourStopMap'

/** Rows the Flow card shows before "+N more". */
const COMPACT_ROWS = 4

/** Opens the profile menu, where Finish setup also lives (the avatar answers the same request the tour uses). */
function openMenu() {
  const s = useTourSession.getState()
  s.setMenuOpen(true)
  s.setMenuOpen(false)
}

/**
 * Finish setup over the tour's stops: count, bar, a row per stop (done, Later, the one to resume, the rest), and
 * "Resume the tour" while it is paused. `compact` (the Flow card) lists the open stops and names the rest.
 */
export function TourChecklist({ compact = false, onNavigate, className }: { compact?: boolean; onNavigate?: () => void; className?: string }) {
  const copy = useTourCopy()
  const progress = useTourProgress()
  const record = useFinanceStore((s) => s.profile.financialProfile?.onboarding)
  const tour = record?.tour
  const rows = tourRows(progress, tour)
  const canResume = !!tour?.paused && !record?.doneAt
  const open = rows.filter((r) => r.state !== 'done')
  const shown = compact ? open.slice(0, COMPACT_ROWS) : rows
  const hidden = compact ? open.slice(COMPACT_ROWS) : []
  const done = compact ? rows.filter((r) => r.state === 'done') : []
  const list = (r: TourRow[]) => r.map((x) => copy.stops[x.id])

  const run = (row: TourRow) => {
    onNavigate?.()
    if (row.state === 'later' && tour && !record?.doneAt) resumeTourAt(row.id)
    else navigate(TOUR_STOP_MAP[row.id].href)
  }
  const resume = () => {
    onNavigate?.()
    resumeFromPause()
  }

  return (
    <Card className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[var(--color-brand-text-primary)]">{copy.setup.title}</h2>
        <span dir="auto" className="font-mono-numbers text-[0.8125rem] text-[var(--color-brand-text-secondary)]">{copy.finishDone(progress.doneCount, progress.total)}</span>
      </div>
      <Progress value={progress.pct} aria-label={copy.setup.title} />
      <div className="flex flex-col gap-2">
        {shown.map((row) => {
          const Icon = TOUR_STOP_MAP[row.id].icon
          const current = row.state === 'current'
          return (
            <SelectableCard key={row.id} as="action" selected={current} onClick={() => run(row)} className={cn(row.state === 'todo' && 'opacity-80')}>
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full',
                  row.state === 'done' && 'bg-[var(--color-brand-green)] text-[var(--color-brand-on-primary)]',
                  current && 'bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)]',
                  row.state === 'todo' && 'bg-[var(--color-brand-sunken)] text-[var(--color-brand-text-muted)]',
                  row.state === 'later' && 'border border-dashed border-[var(--color-brand-border-strong)] text-[var(--color-brand-text-muted)]',
                )}
              >
                {row.state === 'done' ? <Check className="size-4" aria-hidden /> : <Icon className="size-3.5" aria-hidden />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn('text-sm font-medium', row.state === 'done' ? 'text-[var(--color-brand-text-secondary)] line-through' : 'text-[var(--color-brand-text-primary)]')}>
                  {copy.stops[row.id]}
                </span>
                {current ? <span className="text-xs text-[var(--color-brand-text-secondary)]">{copy.setup.sub[row.id]}</span> : null}
              </span>
              {row.state === 'later' ? <span className="shrink-0 text-xs font-medium text-[var(--color-brand-text-muted)]">{copy.later}</span> : null}
              {current ? <ChevronRight className="size-4 shrink-0 text-[var(--color-brand-primary-ink)] rtl:rotate-180" aria-hidden /> : null}
            </SelectableCard>
          )
        })}
      </div>
      {hidden.length > 0 ? <p className="px-1 text-xs text-[var(--color-brand-text-secondary)]">{copy.setup.more(hidden.length, list(hidden))}</p> : null}
      {done.length > 0 ? <p className="px-1 text-xs text-[var(--color-brand-text-muted)]">{copy.setup.doneList(list(done))}</p> : null}
      {canResume ? (
        <div className="flex flex-col gap-1">
          <Button size="cta-block" className="font-semibold" onClick={resume}>{copy.setup.resume}</Button>
          {compact ? <Button variant="link" size="touch" onClick={openMenu}>{copy.setup.inMenu}</Button> : null}
        </div>
      ) : null}
    </Card>
  )
}
