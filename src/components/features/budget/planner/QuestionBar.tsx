'use client'

import { ChevronLeft, ListChecks, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/IconButton'
import type { Topic } from '@/lib/planner/flow/draft'
import { TOPICS } from '@/lib/planner/flow/queue'
import { cn } from '@/lib/utils'
import type { PlannerWords } from './usePlannerCopy'

export interface QuestionBarProps {
  words: PlannerWords
  topic: Topic
  /** On the topic-end screen only the topics before this one are done. */
  upTo: Topic
  back: 'undo' | 'keep' | 'none'
  canSkip: boolean
  known: number | null
  left: number | null
  cur: string
  move: { was: number; now: number } | null
  cleared: Topic | null
  onBack: () => void
  onClose: () => void
  onSkip: () => void
  onAnswers: () => void
  onKnown: () => void
}

/** The top of the question flow: Back, the topic segments, check my answers, Skip; under them the slim live figure and "% known". */
export function QuestionBar({ words, topic, upTo, back, canSkip, known, left, cur, move, cleared, onBack, onClose, onSkip, onAnswers, onKnown }: QuestionBarProps) {
  const cur0 = TOPICS.indexOf(topic)
  const upIx = TOPICS.indexOf(upTo)
  const tone = left === null ? '' : left < 0 ? 'text-[var(--color-brand-red-text)]' : left === 0 ? 'text-[var(--color-brand-amber)]' : 'text-[var(--color-brand-green)]'
  const word = left === null ? '' : left < 0 ? words.t('capsule.short') : left === 0 ? words.t('capsule.nothing_left') : words.t('capsule.left')
  const knownText = known === null ? words.t('known.none_short') : words.t('known.n', { n: words.ltr(known) })
  return (
    <div data-q-bar className="flex flex-col gap-2 pb-2">
      <div className="flex items-center gap-2">
        {back === 'none' ? (
          <IconButton variant="outlined" aria-label={words.t('frame.close_label')} onClick={onClose}><X /></IconButton>
        ) : (
          <IconButton variant="outlined" aria-label={back === 'keep' ? words.t('q.keep_label') : words.t('q.back_label')} onClick={onBack}><ChevronLeft className="rtl:rotate-180" /></IconButton>
        )}
        <div className="min-w-0 flex-1" role="img" aria-label={words.t('frame.chapter_of', { n: cur0 + 1, total: TOPICS.length, name: words.t(`topic.${topic}`) })}>
          <p className="truncate text-[0.6875rem] font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t(`topic.${topic}`)}</p>
          <div className="mt-1 flex gap-1" aria-hidden>
            {TOPICS.map((tp, i) => {
              const done = i < upIx && i !== cur0
              return <span key={tp} data-topic={tp} className={cn('h-1 flex-1 rounded-full bg-[var(--color-brand-elevated)] transition-colors', (done || i === cur0) && 'bg-[var(--color-brand-primary)]', done && cleared === tp && 'animate-pulse')} />
            })}
          </div>
        </div>
        <IconButton variant="outlined" aria-label={words.t('answers.open')} onClick={onAnswers}><ListChecks /></IconButton>
        <Button variant="ghost" size="touch" aria-label={words.t('q.skip_label')} onClick={onSkip} className={cn('px-2', !canSkip && 'invisible')} aria-hidden={canSkip ? undefined : true} tabIndex={canSkip ? undefined : -1}>{words.t('frame.skip')}</Button>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        {left !== null ? (
          <span data-left={left} className={cn('flex items-baseline gap-1.5 font-medium', tone)}>
            <small>{word}</small>
            {move ? <><s className="font-mono-numbers opacity-60">{words.money(Math.abs(move.was), cur)}</s><b className="font-mono-numbers">{words.money(Math.abs(left), cur)}</b></> : <b className="font-mono-numbers">{words.money(Math.abs(left), cur)}</b>}
          </span>
        ) : <span />}
        <button type="button" onClick={onKnown} aria-label={`${knownText}: ${words.t('known.open')}`} data-known={known ?? ''} className="flex min-h-11 items-center gap-1 rounded-full px-2 text-[var(--color-brand-text-secondary)]" data-raw-button-ok="the % known chip, a text link to a sheet">
          <span>{knownText}</span><ListChecks className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}
