'use client'

import { Info } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cardOfLine } from '@/lib/planner/review/choices'
import { shareOf, STEP_CAT, stepTotal } from '@/lib/planner/review/steps'
import { lineLabel, stepName, stepWhy } from '@/lib/planner/review/text'
import type { Plan } from '@/lib/planner/types'
import { LearningNote } from '../LearningNote'
import { LedgerRowBase } from '../LedgerRow'
import { ReviewSheet } from './ReviewSheet'
import { StepIcon, StepTile } from './StepTile'
import type { PlannerWords } from './usePlannerCopy'

export interface StepSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  plan: Plan
  /** A step key, or `held` (kept aside until the person chooses) or `free`. */
  step: string | null
  onOpenLine: (lineId: string) => void
}

/** What a step is and the lines in it: the step's total and share of the income, why it comes where it does, then its lines. */
export function StepSheet({ open, onClose, words, plan, step, onOpenLine }: StepSheetProps) {
  if (!open || !step) return <ReviewSheet open={false} onClose={onClose} title="" data="step">{null}</ReviewSheet>
  const special = step === 'held' || step === 'free'
  const name = special ? words.t(step === 'held' ? 'plan.seg_held' : 'plan.seg_free') : stepName(words, step)
  const why = special ? words.t(step === 'held' ? 'plan.seg_held_why' : 'plan.seg_free_why') : stepWhy(words, step)
  const total = stepTotal(plan, step)
  const lines = special ? [] : plan.alloc.lines.filter((l) => l.tier === step && l.funded > 0)
  return (
    <ReviewSheet open onClose={onClose} title={name} lead={<StepTile tier={step} size={44} />} closeLabel={words.t('plan.close')} data="step">
      <Card padding="md" className="flex flex-col gap-2" data-step={step}>
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col"><span className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('app.seg.planned')}</span><b className="font-mono-numbers text-2xl" dir="ltr">{words.money(total, plan.cur)}</b></div>
          <span className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('app.share', { p: words.ltr(`${shareOf(total, plan.alloc.income)}%`) })}</span>
        </div>
        <p className="flex items-start gap-2 text-sm text-[var(--color-brand-text-secondary)]"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{why}</span></p>
      </Card>
      {step === 'starter' || step === 'reserve' ? <LearningNote why={words.t('learn.net_why')}>{words.t('learn.net_line')}</LearningNote> : null}
      {lines.length ? (
        <Card padding="none"><ul className="divide-y divide-[var(--color-brand-border)]">
          {lines.map((l) => (
            <LedgerRowBase key={l.id} cat={STEP_CAT[l.tier] ?? 1} icon={<StepIcon tier={l.tier} />} name={lineLabel(words, l)} tone="mut" amount={words.money(l.funded, plan.cur)}
              status={[cardOfLine(plan, l.id) ? words.t('card.on', { a: cardOfLine(plan, l.id)?.label }) : '', l.funded < l.want ? words.t('plan.of_a', { a: words.money(l.want, plan.cur) }) : ''].filter(Boolean).join(' · ')}
              ariaLabel={lineLabel(words, l)} onOpen={() => onOpenLine(l.id)} />
          ))}
        </ul></Card>
      ) : null}
    </ReviewSheet>
  )
}
