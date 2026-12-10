'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, Landmark } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { IconButton } from '@/components/ui/IconButton'
import { moveInOrder, rankMatters, rankOrder } from '@/lib/planner/review/choices'
import { lineLabel } from '@/lib/planner/review/text'
import type { Loose, Plan } from '@/lib/planner/types'
import { TintedTile } from '../TintedTile'
import { ReviewFold } from './ReviewFold'
import { ReviewSheet } from './ReviewSheet'
import type { PlannerWords } from './usePlannerCopy'

export interface OwedRankSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  plan: Plan
  /** The order the person confirmed before; null = Buddgy's suggestion stands in until they confirm one (D44). */
  saved: readonly string[] | null
  /** The confirmed order. Nothing is written before this. */
  onConfirm: (order: string[]) => void
}

/** Who is paid first when money is short. The proposed order is pre-filled as Buddgy's suggestion and only applied when the person confirms it. */
export function OwedRankSheet({ open, onClose, words, plan, saved, onConfirm }: OwedRankSheetProps) {
  return (
    <ReviewSheet open={open} onClose={onClose} title={words.t(rankMatters(plan) ? 'build.which_would_you_pay_first' : 'build.when_money_is_short')} data="rank">
      {open ? <RankBody words={words} plan={plan} saved={saved} onConfirm={onConfirm} onClose={onClose} /> : null}
    </ReviewSheet>
  )
}

function RankBody({ words, plan, saved, onConfirm, onClose }: Omit<OwedRankSheetProps, 'open'>) {
  const a = plan.alloc
  const f = (x: number) => words.money(x, plan.cur)
  const [order, setOrder] = useState<readonly string[]>(() => rankOrder(plan, saved))
  const needed = rankMatters(plan)
  const owed = order.map((id) => (a.owed as Loose[]).find((o) => o.id === id)).filter((o): o is Loose => !!o)
  const fundedOf = (o: Loose) => (a.parts.find((p) => p.tier === 'owed' && p.id === o.part)?.funded as number | undefined) ?? 0
  const needs = a.parts.filter((p) => p.tier === 'needs' || p.tier === 'known')
  const lineOf = (p: Loose) => a.lines.find((l) => l.id === (p.kind === 'spend' || p.kind === 'known' ? p.ref : p.id))
  const unranked = (plan.debts.perDebt as Loose[]).filter((d) => (d.balance === null || d.balance > 0) && !owed.some((o) => o.id === d.id))
  const needRows = needs.map((p) => (
    <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
      <span dir="auto">{lineOf(p) ? lineLabel(words, lineOf(p) as never) : words.t('build.a_need')}</span>
      <span className="text-[var(--color-brand-text-secondary)]">{p.funded >= p.want || lineOf(p)?.onCard ? `${f(p.funded)} · ${words.t('build.covered')}` : `${words.t('build.a_of_b', { a: f(p.funded), b: f(p.want) })} · ${words.t('build.not_fully_covered')}`}</span>
    </div>
  ))
  if (!needed) {
    return (
      <>
        <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('build.a_if_money_gets_short', { a: a.owed.length ? words.t('build.this_month_there_is_enough') : words.t('build.you_do_not_owe_anything') })}</p>
        {needRows.length ? <><h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('build.what_you_need_to_live')}</h3><Card padding="md" className="flex flex-col gap-2">{needRows}</Card></> : null}
        <Button size="touch" className="w-full" onClick={onClose}>{words.t('build.continue')}</Button>
      </>
    )
  }
  const settled = !a.rankNeeded || saved !== null
  return (
    <>
      <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('build.what_you_must_pay_this', { a: f(a.undistributed + owed.reduce((t, o) => t + fundedOf(o), 0)) })}</p>
      {a.rankNeeded && !saved ? <p className="text-sm" data-suggested><b>{words.t('rank.suggested')}</b> {words.t('rank.suggested_why')}</p> : null}
      <h3 id="owed-label" className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('build.everything_else_you_owe_in')}</h3>
      <Card padding="none"><ol aria-labelledby="owed-label" className="divide-y divide-[var(--color-brand-border)]">
        {owed.map((o, i) => (
          <li key={o.id} data-rank-row={o.id} className="flex min-h-[52px] items-center gap-2 px-3.5 py-2">
            <TintedTile cat={3} size={36}><Landmark /></TintedTile>
            <span className="flex min-w-0 flex-1 flex-col">
              <span dir="auto" className="break-words text-[0.9375rem] font-semibold">{words.ltr(i + 1)}. {words.label(o.label)}</span>
              {o.legalRisk ? <Badge tone="warn" size="sm" className="mt-0.5 w-fit">{words.t('build.legal_risk')}</Badge> : null}
            </span>
            <span className="flex shrink-0 flex-col items-end text-end">
              <span className="font-mono-numbers text-[0.9375rem] font-semibold">{f(settled ? fundedOf(o) : o.want)}</span>
              {settled ? <span className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('build.of_a', { a: f(o.want) })}</span> : null}
            </span>
            <span className="flex shrink-0 gap-1">
              <IconButton variant="outlined" className="shrink-0" aria-label={words.t('build.move_a_up', { a: words.label(o.label) })} disabled={i === 0} onClick={() => setOrder((x) => moveInOrder(x, o.id, -1))}><ChevronUp /></IconButton>
              <IconButton variant="outlined" className="shrink-0" aria-label={words.t('build.move_a_down', { a: words.label(o.label) })} disabled={i === owed.length - 1} onClick={() => setOrder((x) => moveInOrder(x, o.id, 1))}><ChevronDown /></IconButton>
            </span>
          </li>
        ))}
      </ol></Card>
      {owed.some((o) => o.legalRisk) ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('build.marked_and_shown_first_as')}</p> : null}
      {unranked.length ? (
        <Card padding="none"><ul className="divide-y divide-[var(--color-brand-border)]">
          {unranked.map((d) => (
            <li key={d.id} className="flex min-h-11 flex-col justify-center px-3.5 py-2"><span dir="auto" className="text-sm font-semibold">{words.label(d.label)}</span><span className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('build.not_ranked')}{d.expectedBy ? ` · ${words.t('rec.by', { a: words.dayY(d.expectedBy) })}` : ''}</span></li>
          ))}
        </ul></Card>
      ) : null}
      <ReviewFold id="needs" title={words.t('build.what_you_need_to_live')}>{needRows.length ? needRows : <p className="text-sm">{words.t('build.html_no_needs_entered_yet')}</p>}</ReviewFold>
      <p className="text-xs text-[var(--color-brand-text-secondary)]">{a.rankNeeded ? words.t('build.until_you_choose_a_is', { a: f(a.undistributed) }) : words.t('build.done_the_plan_pays_in', { a: a.firstMissed ? ` ${words.t('build.the_first_payment_that_cannot', { a: words.label(a.firstMissed) })}` : '' })}</p>
      {a.rankNeeded || saved !== null ? <Button size="touch" className="w-full" onClick={() => { onConfirm([...order]); onClose() }}>{words.t('build.use_this_order')}</Button> : <Button size="touch" className="w-full" onClick={onClose}>{words.t('build.continue')}</Button>}
    </>
  )
}
