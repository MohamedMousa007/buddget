'use client'

import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { ModalShell } from '@/components/modals/ModalShell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { answerLine, askText } from '@/lib/planner/flow/text'
import { TOPICS, topicOf } from '@/lib/planner/flow/queue'
import type { Loose } from '@/lib/planner/types'
import type { PlannerAnswer } from '@/lib/store/types'
import { PlanChecklist } from './PlanKnownSheet'
import type { PlannerWords } from './usePlannerCopy'

export interface AnswersSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  plan: Loose
  /** The questions as asked before any answer: the titles and fields of what was answered. */
  base: readonly Loose[]
  /** The answer in force per question. */
  answers: ReadonlyMap<string, PlannerAnswer>
  skip: Record<string, string>
  onChange: (id: string) => void
  onAnswer: (id: string) => void
  onKnown: () => void
}

/** "Check my answers": every question answered or skipped so far, in topic order, each with its answer and Change. */
export function AnswersSheet({ open, onClose, words, plan, base, answers, skip, onChange, onAnswer, onKnown }: AnswersSheetProps) {
  const askedOf = (id: string) => base.find((x) => x.id === id) ?? plan.questions.find((x: Loose) => x.id === id) ?? null
  const ids = [...new Set([...answers.keys(), ...Object.keys(skip)])].filter((id) => id !== 'prefs' && !id.startsWith('told:'))
  const titled = ids.map((id, n) => ({ id, n, q: askedOf(id) })).filter((x) => x.q || id0(x.id))
  const order = (x: { q: Loose | null; n: number }) => (x.q ? TOPICS.indexOf(topicOf(x.q)) : TOPICS.length)
  const sorted = [...titled].sort((a, b) => order(a) - order(b) || a.n - b.n)
  const title = (x: { id: string; q: Loose | null }) => (x.q ? askText(words, x.q, plan.cur) : x.id.startsWith('estimate.confirm:') ? words.t('answers.estimate_row') : words.t('answers.other'))
  return (
    <ModalShell open={open} onBackdropClick={onClose} padContent ariaLabel={words.t('answers.title')}>
      {open ? (
        <div className="flex flex-col gap-3 pt-1" data-sheet="answers">
          <V3SheetHeader title={words.t('answers.title')} subtitle={words.t('answers.sub')} onClose={onClose} />
          {sorted.length ? (
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('answers.yours')}</h3>
              <Card padding="none" className="divide-y divide-[var(--color-brand-border)]">
                {sorted.map((x) => (
                  <div key={x.id} data-answer={x.id} className="flex items-center gap-3 px-3.5 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[var(--color-brand-text-secondary)]">{title(x)}</p>
                      <p dir="auto" className="text-[0.9375rem] font-semibold">{answerLine(words, answers.get(x.id), x.q, skip[x.id], plan.cur)}</p>
                    </div>
                    <Button variant="ghost" size="touch" aria-label={`${words.t('answers.change')}: ${title(x)}`} onClick={() => onChange(x.id)}>{words.t('answers.change')}</Button>
                  </div>
                ))}
              </Card>
            </section>
          ) : <p className="text-sm text-[var(--color-brand-text-muted)]">{words.t('answers.none')}</p>}
          <PlanChecklist plan={plan} words={words} onAnswer={(id) => { onClose(); onAnswer(id) }} />
          <Button variant="ghost" size="touch" onClick={onKnown}>{words.t('known.open')}</Button>
          <Button size="touch" className="w-full" onClick={onClose}>{words.t('known.close')}</Button>
        </div>
      ) : null}
    </ModalShell>
  )
}

const id0 = (id: string) => id.startsWith('estimate.confirm:')
