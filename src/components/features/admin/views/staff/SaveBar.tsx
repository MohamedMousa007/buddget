'use client'

import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

/** The editor's sticky footer: the pending change count and chips, a note, Discard and Save. Hidden when nothing changed. */
export function SaveBar({ count, chips, note, saveLabel, busy, onDiscard, onSave }: { count: number; chips: ReactNode; note?: ReactNode; saveLabel: string; busy: boolean; onDiscard: () => void; onSave: () => void }) {
  if (count === 0) return null
  return (
    <div role="region" aria-label="Unsaved changes" className="sticky bottom-0 z-20 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-brand-border)] bg-[var(--color-brand-card)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-lg">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        <span className="me-1 text-sm font-semibold text-[var(--color-brand-text-primary)]">{count} change{count === 1 ? '' : 's'}</span>
        {chips}
        {note ? <span className="w-full text-xs text-[var(--color-brand-text-muted)]">{note}</span> : null}
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="touch" disabled={busy} onClick={onDiscard}>Discard</Button>
        <Button size="touch" loading={busy} onClick={onSave}>{saveLabel}</Button>
      </div>
    </div>
  )
}
