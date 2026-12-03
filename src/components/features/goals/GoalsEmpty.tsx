'use client'

import { useState } from 'react'
import { Activity, Coins, Flag, Send } from 'lucide-react'
import { BuddgyIcon } from '@/components/ai/BuddgyIcon'
import { CheckpointBar } from '@/components/features/goals/CheckpointBar'
import { BuddgyHead } from '@/components/features/onboarding/BuddgyHead'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/EmptyState'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/input'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import { useT } from '@/lib/i18n'
import { useTourStartCopy, type GoalChipKey } from '@/lib/i18n/tourStartCopy'
import { goalVisual } from '@/lib/goals/goalVisual'
import type { GoalCategory } from '@/lib/store/types'
import { microClassName } from '@/lib/ui/microLabelStyle'

const MOMENTS = [
  ['emergency', 'emergency_fund'],
  ['vacation', 'vacation'],
  ['car', 'car'],
  ['home', 'house'],
  ['education', 'education'],
  ['other', 'custom'],
] as const

/** The tour's goal question asks with these types instead. */
export const QUESTION_TYPES: readonly (readonly [GoalChipKey, GoalCategory])[] = [
  ['trip', 'vacation'],
  ['car', 'car'],
  ['home', 'house'],
  ['wedding', 'wedding'],
  ['education', 'education'],
  ['other', 'custom'],
]

export interface StartGoalSeed {
  category?: GoalCategory
  text?: string
}

export interface GoalsEmptyProps {
  onStart: (seed: StartGoalSeed) => void
  /** The tour's goal question: a page of its own, with no card, a quiet way out and nothing else. */
  embedded?: boolean
  /** Embedded only: "Not right now". */
  onSkip?: () => void
}

/** First run: Buddgy asks what the user is looking forward to, six life moments, and what every goal includes. */
export function GoalsEmpty({ onStart, embedded = false, onSkip }: GoalsEmptyProps) {
  if (embedded) return <GoalQuestion onStart={onStart} onSkip={onSkip} />
  return <GoalsEmptyCard onStart={onStart} />
}

/** A type chip: the goal's own glyph and tint, then its name. */
export function GoalTypeChip({ category, label, onClick }: { category: GoalCategory; label: string; onClick: () => void }) {
  const { icon: Icon, cat } = goalVisual(category)
  return (
    <SelectableCard as="action" layout="row" surface="card" onClick={onClick} className="min-h-12 gap-2.5 rounded-2xl p-2.5">
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-xl"
        style={{ color: `var(--color-cat-${cat})`, background: `color-mix(in srgb, var(--color-cat-${cat}) 16%, var(--color-brand-card))` }}
        aria-hidden
      >
        <Icon className="size-[18px]" />
      </span>
      <span dir="auto" className="truncate text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{label}</span>
    </SelectableCard>
  )
}

function GoalQuestion({ onStart, onSkip }: { onStart: (seed: StartGoalSeed) => void; onSkip?: () => void }) {
  const c = useTourStartCopy().goal
  const { online } = useNetworkStatus()
  const [text, setText] = useState('')
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="max-[339px]:hidden">
          <BuddgyHead mood="curious" size={96} />
        </span>
        <h1 className="mt-4 text-[1.75rem] font-bold leading-[1.1] tracking-[-0.03em] text-balance text-[var(--color-brand-text-primary)]">{c.title}</h1>
        <p className="mt-3 max-w-[32ch] text-[0.9375rem] leading-normal text-balance text-[var(--color-brand-text-secondary)]">{c.body}</p>
        <div className="mt-5 grid w-full grid-cols-2 gap-2">
          {QUESTION_TYPES.map(([key, category]) => (
            <GoalTypeChip key={key} category={category} label={c.chips[key]} onClick={() => onStart({ category })} />
          ))}
        </div>
        {online ? (
          <form
            className="mt-2.5 flex w-full items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim()) onStart({ text: text.trim() })
            }}
          >
            <Input
              size="brand"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={c.tell}
              aria-label={c.tell}
              className="h-12 flex-1 rounded-full bg-[var(--color-brand-card)] px-4"
            />
            <IconButton type="submit" variant="solid" shape="round" aria-label={c.send} disabled={!text.trim()}>
              <Send />
            </IconButton>
          </form>
        ) : null}
      </div>
      {onSkip ? (
        <Button variant="ghost" size="cta" className="mt-3 w-full" onClick={onSkip}>
          {c.skip}
        </Button>
      ) : null}
    </div>
  )
}

function GoalsEmptyCard({ onStart }: { onStart: (seed: StartGoalSeed) => void }) {
  const t = useT().goals.empty
  const { online } = useNetworkStatus()
  const [text, setText] = useState('')
  const submit = () => onStart({ text: text.trim() || undefined })
  return (
    <EmptyState
      variant="card"
      illustration={
        <span className="flex size-14 items-center justify-center rounded-full bg-[var(--color-brand-primary-soft)]">
          <BuddgyIcon mood="happy" size={36} />
        </span>
      }
      title={t.headline}
      description={t.body}
      action={
        <Button size="touch" variant="outline" className="w-full lg:w-72" onClick={() => onStart({})}>
          {t.startScratch}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {online ? (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <Input
              size="brand"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.placeholder}
              aria-label={t.headline}
              className="h-11 flex-1 rounded-full bg-[var(--color-brand-elevated)] px-4"
            />
            <IconButton type="submit" variant="solid" shape="round" aria-label={t.send}>
              <Send />
            </IconButton>
          </form>
        ) : null}

        <h2 className={microClassName}>{t.momentsLabel}</h2>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-3">
          {MOMENTS.map(([key, category]) => {
            const { icon: Icon, cat } = goalVisual(category)
            return (
              <SelectableCard
                key={key}
                as="action"
                layout="row"
                surface="card"
                onClick={() => onStart({ category })}
                className="min-h-[52px] gap-2.5 rounded-2xl p-2.5"
              >
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ color: `var(--color-cat-${cat})`, background: `color-mix(in srgb, var(--color-cat-${cat}) 16%, var(--color-brand-card))` }}
                  aria-hidden
                >
                  <Icon className="size-[18px]" />
                </span>
                <span className="flex min-w-0 flex-col text-start">
                  <span dir="auto" className="truncate text-[0.8125rem] font-semibold text-[var(--color-brand-text-primary)]">{t.moments[key].title}</span>
                  <span dir="auto" className="line-clamp-2 text-[0.6875rem] leading-tight text-[var(--color-brand-text-secondary)]">{t.moments[key].sub}</span>
                </span>
              </SelectableCard>
            )
          })}
        </div>

        <section className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-dashed border-[var(--color-brand-border)] p-3 lg:p-5">
          <h2 className={microClassName}>{t.includesTitle}</h2>
          <CheckpointBar percent={50} />
          {[
            [Flag, t.includeCheckpoints],
            [Activity, t.includePace],
            [Coins, t.includePocket],
          ].map(([Icon, line]) => (
            <p key={line as string} className="flex items-center gap-2.5 text-[0.8125rem] text-[var(--color-brand-text-secondary)]">
              <Icon className="size-4 shrink-0 text-[var(--color-brand-primary-bright)]" aria-hidden />
              {line as string}
            </p>
          ))}
        </section>
      </div>
    </EmptyState>
  )
}
