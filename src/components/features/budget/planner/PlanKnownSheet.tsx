'use client'

import { CircleCheck, Clock } from 'lucide-react'
import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { ModalShell } from '@/components/modals/ModalShell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { Loose } from '@/lib/planner/types'
import { LedgerRowBase } from '../LedgerRow'
import type { PlannerWords } from './usePlannerCopy'

const KNOWN = new Set(['confirmed', 'estimated', 'nothing'])

/** What the plan holds for one part of life: what comes in, or the sum of that group's lines. */
function figureOf(plan: Loose, id: string): number {
  if (id === 'income') return plan.alloc.income
  return plan.alloc.lines.filter((l: Loose) => l.group === id).reduce((t: number, l: Loose) => t + l.want, 0)
}

export interface PlanChecklistProps {
  plan: Loose
  words: PlannerWords
  /** A needed row that has an open question goes to it. */
  onAnswer: (questionId: string) => void
}

/** The engine's checklist of the person's money: "Already known" with the figure, "Still needed" going to its question. */
export function PlanChecklist({ plan, words, onAnswer }: PlanChecklistProps) {
  const list: Loose[] = plan.quality.checklist
  const known = list.filter((d) => KNOWN.has(d.status))
  const needed = list.filter((d) => !KNOWN.has(d.status))
  const statusText = (s: string) => words.t(`status.${s}` as 'status.confirmed')
  return (
    <div className="flex flex-col gap-3" data-checklist>
      {known.length ? (
        <section>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('answers.known')}</h3>
          <Card padding="none"><ul className="divide-y divide-[var(--color-brand-border)]">
            {known.map((d) => {
              const fig = figureOf(plan, d.id)
              return <LedgerRowBase key={d.id} cat={2} icon={<CircleCheck />} name={words.plain(d.label)} status={statusText(d.status)} tone="ok" ariaLabel={words.plain(d.label)} amount={fig ? words.money(fig, plan.cur) : undefined} onOpen={() => undefined} />
            })}
          </ul></Card>
        </section>
      ) : null}
      {needed.length ? (
        <section>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('answers.needed')}</h3>
          <Card padding="none"><ul className="divide-y divide-[var(--color-brand-border)]">
            {needed.map((d) => {
              const open: string[] = d.open ?? []
              const q = open.find((id) => plan.questions.some((x: Loose) => x.id === id))
              return <LedgerRowBase key={d.id} cat={3} icon={<Clock />} name={words.plain(d.label)} status={words.t(d.status === 'needed' || !open.length ? 'answers.why_needed' : 'answers.why_question', { n: open.length })} tone="warn" ariaLabel={words.plain(d.label)} onOpen={() => q && onAnswer(q)} />
            })}
          </ul></Card>
        </section>
      ) : null}
    </div>
  )
}

export interface PlanKnownSheetProps extends PlanChecklistProps {
  open: boolean
  onClose: () => void
}

/** "What I know": how much of the month's money comes from numbers the person gave, and the parts still needed. */
export function PlanKnownSheet({ open, onClose, plan, words, onAnswer }: PlanKnownSheetProps) {
  const percent: number | null = plan.quality.known.percent
  return (
    <ModalShell open={open} onBackdropClick={onClose} padContent ariaLabel={words.t('known.title')}>
      {open ? (
        <div className="flex flex-col gap-3 pt-1" data-sheet="known">
          <V3SheetHeader title={words.t('known.title')} onClose={onClose} />
          <p className="text-sm text-[var(--color-brand-text-secondary)]" data-known={percent ?? ''}>{percent === null ? words.t('known.nothing') : words.t('known.explain', { n: words.ltr(percent) })}</p>
          <PlanChecklist plan={plan} words={words} onAnswer={(id) => { onClose(); onAnswer(id) }} />
          <Button size="touch" className="w-full" onClick={onClose}>{words.t('known.close')}</Button>
        </div>
      ) : null}
    </ModalShell>
  )
}
