'use client'

import { BuddgyHead } from '@/components/features/onboarding/BuddgyHead'
import { GoalCard } from '@/components/features/goals/GoalCard'
import { GoalGlyph } from '@/components/features/goals/GoalGlyph'
import { GoalTypeChip, GoalsEmpty, QUESTION_TYPES, type StartGoalSeed } from '@/components/features/goals/GoalsEmpty'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useGoalRows } from '@/hooks/useGoalRows'
import { useLocale } from '@/lib/i18n'
import { intlTag } from '@/lib/i18n/dateFormat'
import { useTourStartCopy } from '@/lib/i18n/tourStartCopy'
import type { Goal } from '@/lib/store/types'
import { formatWhole } from '@/lib/utils/formatters'
import { StartPage } from './StartPage'

function useMonthYear() {
  const { locale } = useLocale()
  return (iso: string | null, month: 'long' | 'short') =>
    iso ? new Intl.DateTimeFormat(intlTag(locale), { month, year: 'numeric' }).format(new Date(`${iso.slice(0, 10)}T12:00:00`)) : null
}

/** "Any big goal you're dreaming of?": the goals empty state, embedded. */
export function GoalQuestionScreen({ onBack, onStart, onSkip }: { onBack: () => void; onStart: (seed: StartGoalSeed) => void; onSkip: () => void }) {
  return (
    <StartPage onBack={onBack}>
      <GoalsEmpty embedded onStart={onStart} onSkip={onSkip} />
    </StartPage>
  )
}

/** The goal just made, as its real card, and what it takes a month. */
export function GoalDoneScreen({ goal, onNext, onAnother }: { goal: Goal; onNext: () => void; onAnother: () => void }) {
  const c = useTourStartCopy().goalDone
  const monthYear = useMonthYear()
  const row = useGoalRows().find((r) => r.goal.id === goal.id)
  const monthly = goal.monthlyContribution ? `${formatWhole(goal.monthlyContribution)} ${goal.currency}` : null
  return (
    <StartPage
      footer={
        <>
          <Button size="cta-block" className="rounded-full" onClick={onNext}>{c.next}</Button>
          <Button variant="ghost" size="cta" className="w-full" onClick={onAnother}>{c.another}</Button>
        </>
      }
    >
      <div className="flex flex-1 flex-col justify-center gap-6">
        <div className="flex items-start gap-3">
          <BuddgyHead mood="done" size={48} />
          <div className="min-w-0">
            <h1 dir="auto" className="text-[1.375rem] font-bold leading-tight tracking-[-0.02em] text-[var(--color-brand-text-primary)]">{c.title(goal.name, monthYear(goal.targetDate, 'long'))}</h1>
            <p className="mt-1.5 text-[0.9375rem] leading-snug text-[var(--color-brand-text-secondary)]">{c.text(monthly)}</p>
          </div>
        </div>
        {row ? <GoalCard look="light" row={row} onOpen={() => {}} onAction={() => {}} /> : null}
      </div>
    </StartPage>
  )
}

/** "Anything else you're saving for?": what was saved sits small on top, then the same types, smaller. */
export function GoalMoreScreen({ goals, onBack, onStart, onDone }: { goals: Goal[]; onBack: () => void; onStart: (seed: StartGoalSeed) => void; onDone: () => void }) {
  const c = useTourStartCopy()
  const monthYear = useMonthYear()
  return (
    <StartPage onBack={onBack} footer={<Button variant="ghost" size="cta" className="w-full" onClick={onDone}>{c.goalMore.done}</Button>}>
      <div className="flex flex-1 flex-col gap-6 pt-2">
        <Card padding="none" className="divide-y divide-[var(--color-brand-border)] overflow-hidden rounded-2xl">
          {goals.map((g) => {
            const by = monthYear(g.targetDate, 'short')
            return (
              <div key={g.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
                <GoalGlyph goal={g} size={40} />
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="truncate text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{g.name}</p>
                  {g.targetAmount ? (
                    <p className="mt-0.5 truncate font-mono-numbers text-xs text-[var(--color-brand-text-muted)]">
                      {formatWhole(g.targetAmount)} {g.currency}{by ? ` · ${by}` : ''}
                    </p>
                  ) : null}
                </div>
                <Badge tone="positive" size="sm">{c.goalMore.saved}</Badge>
              </div>
            )
          })}
        </Card>
        <div>
          <h1 className="text-[1.375rem] font-bold leading-tight tracking-[-0.02em] text-[var(--color-brand-text-primary)]">{c.goalMore.title}</h1>
          <p className="mt-1.5 text-[0.9375rem] leading-snug text-[var(--color-brand-text-secondary)]">{c.goalMore.body}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {QUESTION_TYPES.map(([key, category]) => (
            <GoalTypeChip key={key} category={category} label={key === 'other' ? c.goalMore.other : c.goal.chips[key]} onClick={() => onStart({ category })} />
          ))}
        </div>
      </div>
    </StartPage>
  )
}
