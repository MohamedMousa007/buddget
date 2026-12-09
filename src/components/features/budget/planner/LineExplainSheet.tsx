'use client'

import { Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cardOfLine, type ChosenTrim } from '@/lib/planner/review/choices'
import { estBasisText, lineLabel, reachText, saidText, sourceChip, stepName, whyOf } from '@/lib/planner/review/text'
import type { Loose, Plan } from '@/lib/planner/types'
import { Kv } from './ReviewFold'
import { ReviewSheet } from './ReviewSheet'
import { StepTile } from './StepTile'
import type { PlannerWords } from './usePlannerCopy'

export interface LineExplainSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  plan: Plan
  lineId: string | null
  /** The snapshot's inflation range, for a goal priced in today's money. */
  inflation: { low: number; high: number; base: number } | null
  /** The trim on offer for this line (not yet accepted or declined), if any. */
  trim: Loose | null
  chosen: ChosenTrim | null
  onAcceptTrim: (lineId: string) => void
  onDeclineTrim: (lineId: string) => void
  /** Opens the question that asks for the real amount of Buddgy's estimate. */
  onRealAmount?: (questionId: string) => void
}

/** The sheet behind a number: why it is what it is, where it came from, the person's own words, the original amount and rate, and the step. Read only. */
export function LineExplainSheet({ open, onClose, words, plan, lineId, inflation, trim, chosen, onAcceptTrim, onDeclineTrim, onRealAmount }: LineExplainSheetProps) {
  const l = lineId ? plan.alloc.lines.find((x) => x.id === lineId) : null
  if (!open || !l) return <ReviewSheet open={false} onClose={onClose} title="" data="line">{null}</ReviewSheet>
  const f = (x: number) => words.money(x, plan.cur)
  const via = l.conv?.via
  const prov = l.prov as Loose | undefined
  const card = cardOfLine(plan, l.id)
  const chip = sourceChip(words, l)
  const realQ = prov?.basis ? plan.questions.find((x) => x.id === `estimate.confirm:${l.id}`) : null
  return (
    <ReviewSheet open onClose={onClose} title={lineLabel(words, l)} lead={<StepTile tier={l.tier} />} closeLabel={words.t('plan.close')} data="line">
      <div className="flex flex-col gap-1" data-line={l.id}>
        <p className="font-mono-numbers text-3xl font-semibold" dir="ltr">{f(l.funded)}</p>
        {card ? <Badge tone="brand" size="sm">{words.t('card.on', { a: card.label })}</Badge> : null}
        {l.funded !== l.want ? <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('plan.of_a_b', { a: f(l.want), b: l.kind === 'spend' ? words.t('plan.you_spend_now') : words.t('plan.it_asks_for') })}</p> : null}
      </div>
      <div className="flex items-start gap-2 rounded-xl bg-[var(--color-brand-primary-soft)] p-3 text-sm" data-why>
        <Sparkles className="mt-0.5 size-5 shrink-0 text-[var(--color-brand-primary-ink)]" aria-hidden />
        <p dir="auto">{whyOf(words, l, plan, inflation)}</p>
      </div>
      {card ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{card.dueDay ? words.t('card.line_note', { a: words.ord(card.dueDay) }) : words.t('card.line_note_nodue')}</p> : null}
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('plan.where_this_number_comes_from')}</h3>
      <Card padding="md" className="flex flex-col gap-2">
        <Kv label={words.t('plan.source')}>{prov ? <>{chip.text}{prov.basis ? '' : prov.status === 'estimate' ? words.t('plan.an_estimate') : prov.at ? words.t('plan.told_on', { a: words.dayY(prov.at) }) : ''}</> : words.t('plan.worked_out_by_the_plan_2')}</Kv>
        {prov?.basis ? <Kv label={words.t('est.chip')}>{estBasisText(words, prov.basis)}</Kv> : null}
        {realQ && onRealAmount ? <Button variant="ghost" size="touch" onClick={() => onRealAmount(realQ.id)}>{words.t('est.real')}</Button> : null}
        {prov?.quote ? <Kv label={words.t('plan.your_words')}>“{prov.quote}”</Kv> : null}
        {prov?.firstQuote && prov.firstQuote !== prov.quote ? <Kv label={words.t('plan.what_you_said_first')}>“{prov.firstQuote}”</Kv> : null}
        {via ? (
          <>
            <Kv label={words.t('plan.original_amount')}>{saidText(words, l.conv.orig)}</Kv>
            <Kv label={words.t('plan.rate_used')}>
              {via.kind === 'fx' ? `1 ${l.conv.orig.cur} = ${via.rate} ${plan.cur}, ${words.dayY(via.asOf)}` : words.t('plan.a_b_a_gram_of', { a: Math.round(via.price).toLocaleString('en-US'), b: plan.cur, c: words.ltr(via.karat), d: words.dayY(via.asOf), e: via.sideKnown ? '' : words.t('plan.one_price_for_buying_and') })}
            </Kv>
            <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('plan.source_of_the_rate_a', { a: via.src })}</p>
          </>
        ) : null}
        {via?.kind === 'gold' && plan.n.goldNote ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.eng(plan.n.goldNote.strings, plan.n.goldNote.text)}</p> : null}
        <Kv label={words.t('plan.step_of_the_plan')}>{l.tier ? stepName(words, l.tier) : words.t('plan.the_plan')}</Kv>
      </Card>
      {trim ? (
        <Card padding="md" className="flex flex-col gap-2" data-trim-offer={l.id}>
          <b className="text-sm">{words.t('plan.a_trim_you_could_accept')}</b>
          <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('plan.trim_this_by_a_a', { a: f(trim.by), b: reachText(words, trim, plan.cur) })}</p>
          <div className="flex gap-2">
            <Button size="touch" onClick={() => onAcceptTrim(l.id)}>{words.t('plan.accept_this_trim')}</Button>
            <Button size="touch" variant="ghost" onClick={() => onDeclineTrim(l.id)}>{words.t('plan.not_now')}</Button>
          </div>
        </Card>
      ) : chosen ? <p className="text-sm text-[var(--color-brand-text-secondary)]" data-trim-chosen={l.id}>{words.t('build.a_b_less_a_month', { a: lineLabel(words, l), b: f(chosen.by) })}</p> : null}
    </ReviewSheet>
  )
}
