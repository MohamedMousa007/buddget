import type { ReactNode } from 'react'
import { BuddgyIcon, type BuddgyMood } from '@/components/ai/BuddgyIcon'
import { microClassName } from '@/lib/ui/microLabelStyle'

/** The Buddgy mark, a small label, and the page title that open every card of the budget builder. */
export function StudioHeading({ mood, label, title, hint, mark = true, actions }: {
  mood: BuddgyMood
  label: string
  title: string
  hint?: string
  /** False drops the mark and label (Buddgy speaks in a bubble instead). */
  mark?: boolean
  /** Controls at the end of the title line, e.g. an info button. */
  actions?: ReactNode
}) {
  const heading = <h2 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-[var(--color-brand-text-primary)]">{title}</h2>
  return (
    <>
      {mark ? (
        <div className="flex items-end gap-3">
          <BuddgyIcon mood={mood} size={44} />
          <p className={`${microClassName} pb-1`}>{label}</p>
        </div>
      ) : null}
      {actions ? (
        <div className="flex items-start justify-between gap-3">
          {heading}
          <span className="shrink-0">{actions}</span>
        </div>
      ) : heading}
      {hint ? <p className="text-[0.84375rem] text-[var(--color-brand-text-secondary)]">{hint}</p> : null}
    </>
  )
}
