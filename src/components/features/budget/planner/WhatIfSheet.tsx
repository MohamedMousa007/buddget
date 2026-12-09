'use client'

import { Card } from '@/components/ui/card'
import type { WhatIf } from '@/lib/planner/review/choices'
import { stepName } from '@/lib/planner/review/text'
import { Kv } from './ReviewFold'
import { ReviewSheet } from './ReviewSheet'
import type { PlannerWords } from './usePlannerCopy'

export interface WhatIfSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  cur: string
  item: WhatIf | null
}

/** Behind a what-if row: whether the must-pays are still covered and which steps would get less. */
export function WhatIfSheet({ open, onClose, words, cur, item }: WhatIfSheetProps) {
  if (!open || !item) return <ReviewSheet open={false} onClose={onClose} title="" data="whatif">{null}</ReviewSheet>
  const f = (x: number) => words.money(x, cur)
  return (
    <ReviewSheet open onClose={onClose} title={words.plain(item.label)} closeLabel={words.t('plan.close')} data="whatif">
      <p className="text-sm">{item.mode === 'shortfall' ? words.t('plan.what_you_must_pay_would', { a: f(item.shortfall) }) : words.t('plan.everything_you_must_pay_would')}</p>
      {item.reduced.length ? (
        <>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('plan.these_would_get_less')}</h3>
          <Card padding="md" className="flex flex-col gap-2">{item.reduced.map((tx) => <Kv key={tx} label={stepName(words, tx)} />)}</Card>
        </>
      ) : <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('plan.html_no_step_would_get_less')}</p>}
      {item.debtChange ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('plan.you_would_owe_a_more_2', { a: f(item.debtChange) })}</p> : null}
    </ReviewSheet>
  )
}
