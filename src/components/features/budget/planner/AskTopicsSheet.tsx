'use client'

import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { explain, topicsFor } from '@/lib/planner/engine/explain'
import type { Loose, Plan, Profile } from '@/lib/planner/types'
import { ReviewSheet } from './ReviewSheet'
import type { PlannerWords } from './usePlannerCopy'

const kindOf = (id: string) => (id.startsWith('line:') ? 'lines' : /^(debts\.when|debt:)/.test(id) ? 'debts' : /^(card:|paidby:)/.test(id) ? 'cards' : id.startsWith('fx:') ? 'rates' : 'plan')
const KINDS = ['plan', 'debts', 'cards', 'lines', 'rates'] as const

export interface AskTopicsSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  plan: Plan
  profile: Profile
  /** The last row: hand the question to the real chat, with the plan's own numbers. */
  onAskChat: () => void
}

/** Ask Buddgy about the plan: the questions the plan can answer, answered only from its own numbers. */
export function AskTopicsSheet({ open, onClose, words, plan, profile, onAskChat }: AskTopicsSheetProps) {
  const [topic, setTopic] = useState<string | null>(null)
  const [all, setAll] = useState<Record<string, boolean>>({})
  const topics = useMemo(() => (open ? (topicsFor(plan) as { id: string; ask: string }[]) : []), [open, plan])
  const answer = open && topic ? (explain(plan, profile, topic) as Loose | null) : null
  const close = () => { setTopic(null); onClose() }
  return (
    <ReviewSheet open={open} onClose={close} title={words.t('ask.title')} subtitle={words.t('ask.honest')} closeLabel={words.t('common.close')} data="ask">
      {open ? (answer ? (
        <>
          <Card padding="md" className="flex flex-col gap-2" data-answer={topic}>
            <b dir="auto" className="text-[0.9375rem]">{words.plain(answer.title)}</b>
            {(answer.paragraphs as string[]).map((p, i) => <p key={i} dir="auto" className="text-sm">{words.eng(answer.paragraphKeys?.[i], p)}</p>)}
          </Card>
          <Button variant="ghost" size="touch" onClick={() => setTopic(null)}>{words.t('ask.other')}</Button>
        </>
      ) : (
        <>
          <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('ask.miss')}</p>
          {KINDS.map((g) => {
            const xs = topics.filter((x) => kindOf(x.id) === g)
            if (!xs.length) return null
            const shown = all[g] ? xs : xs.slice(0, 4)
            return (
              <div key={g} className="flex flex-col gap-1">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t(`ask.g.${g}` as 'ask.g.plan')}</h3>
                <Card padding="none"><ul className="divide-y divide-[var(--color-brand-border)]">
                  {shown.map((x) => (
                    <li key={x.id}>
                      <button type="button" onClick={() => setTopic(x.id)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2 text-start" data-raw-button-ok="a question row, opens its answer">
                        <span dir="auto" className="text-sm">{words.plain(x.ask)}</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul></Card>
                {xs.length > 4 ? <Button variant="ghost" size="touch" aria-expanded={!!all[g]} onClick={() => setAll((v) => ({ ...v, [g]: !v[g] }))}>{all[g] ? words.t('ask.show_less') : words.t('ask.show_all', { n: xs.length })}</Button> : null}
              </div>
            )
          })}
          <Button variant="outline" size="touch" onClick={onAskChat}>{words.t('ask.in_chat')}</Button>
        </>
      )) : null}
    </ReviewSheet>
  )
}
