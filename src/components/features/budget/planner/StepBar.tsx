'use client'

import type { StepPart } from '@/lib/planner/review/steps'
import { cn } from '@/lib/utils'

/** One bar of the month: a segment per step in its colour, as wide as its share. A picture only; the rows under it are the controls. */
export function StepBar({ parts, className, label }: { parts: readonly StepPart[]; className?: string; label?: string }) {
  return (
    <div role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn('flex h-2.5 gap-0.5 overflow-hidden rounded-md bg-[var(--color-brand-elevated)]', className)}>
      {parts.map((p) => <span key={p.tier} className="block h-full rounded" style={{ width: `${Math.max(2, Math.round(p.share * 100))}%`, background: `var(--color-cat-${p.cat})` }} />)}
    </div>
  )
}
