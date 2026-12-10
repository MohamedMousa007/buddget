'use client'

import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { useBudgetChromeCopy } from './useBudgetCopy'

/** One quiet line while a new plan is still mostly estimates. `children` replaces the sentence; `why` adds a muted second line. */
export function LearningNote({ children, why }: { children?: ReactNode; why?: ReactNode }) {
  const fallback = useBudgetChromeCopy().learning
  const text = children ?? fallback
  return (
    <p className="flex items-start gap-2 px-1 text-[0.8125rem] leading-snug text-[var(--color-brand-text-secondary)]" role="note">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      {why ? (
        <span>
          {text}
          <span className="mt-0.5 block text-[var(--color-brand-text-muted)]">{why}</span>
        </span>
      ) : text}
    </p>
  )
}
