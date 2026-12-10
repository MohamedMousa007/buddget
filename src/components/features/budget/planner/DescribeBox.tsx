'use client'

import { useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { TourBubble } from '@/components/features/tour/TourBubble'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { IconButton } from '@/components/ui/IconButton'
import { OptionSheet } from '@/components/ui/OptionSheet'
import { PickerRow } from '@/components/ui/PickerRow'
import { Textarea } from '@/components/ui/textarea'
import { useChatVoice } from '@/hooks/useChatVoice'
import { CATS } from '@/lib/planner/catalog'
import { toMinor } from '@/lib/planner/money'
import { clausesOf } from '@/lib/planner/intake/reread'
import type { ToldLine } from '@/lib/planner/flow/answers'
import { KeyboardFooter } from './KeyboardFooter'
import type { PlannerWords } from './usePlannerCopy'

interface Found { quote: string; amount: number; cat: string | null; ignored: boolean }

export interface DescribeBoxProps {
  words: PlannerWords
  cur: string
  /** The words said so far on this device (kept by the page so a re-render does not lose them). */
  text: string
  onText: (next: string) => void
  /** Called with the lines the person confirmed; may be empty. */
  onUse: (lines: ToldLine[]) => void
  onSkip: () => void
  /** Buddgy's sub-line (what the person came for). */
  intro?: string
  children?: React.ReactNode
}

/** The first page: describe it once in your own words (or by voice), see what Buddgy read, choose where each line goes. */
export function DescribeBox({ words, cur, text, onText, onUse, onSkip, intro, children }: DescribeBoxProps) {
  const voice = useChatVoice((said) => onText(text ? `${text} ${said}` : said))
  const [found, setFound] = useState<Found[] | null>(null)
  const [pick, setPick] = useState<number | null>(null)
  const listening = voice.state === 'recording'

  const read = () => {
    const lines: Found[] = []
    for (const c of clausesOf(text) as { quote: string; nums: { value: number }[] }[]) {
      const n = c.nums[0]
      if (n && n.value > 0) lines.push({ quote: c.quote, amount: n.value, cat: null, ignored: false })
    }
    setFound(lines)
    return lines
  }
  const usable = (found ?? []).filter((x) => x.cat && !x.ignored)
  const go = () => {
    if (!text.trim()) return onUse([])
    if (!found) { const lines = read(); if (lines.length) return; return onUse([]) }
    onUse(usable.map((x) => ({ quote: x.quote, amount: x.amount, cat: x.cat as string })))
  }
  const patch = (i: number, p: Partial<Found>) => setFound((f) => (f ?? []).map((x, n) => (n === i ? { ...x, ...p } : x)))
  const options = Object.entries(CATS as Record<string, { label: string }>).map(([id, c]) => ({ value: id, title: words.label(c.label) }))

  return (
    <div data-opener className="flex flex-col gap-4">
      <TourBubble mode="inline" mood="talking" title={words.t('opener.say')} text={intro} />
      <h2 className="text-xl font-semibold tracking-tight" tabIndex={-1}>{words.t('opener.title')}</h2>
      <div className="relative">
        <Textarea dir="auto" aria-label={words.t('opener.label')} placeholder={words.t('opener.placeholder')} value={text} onChange={(e) => { onText(e.target.value); setFound(null) }} className="min-h-32 pe-12" />
        <IconButton aria-pressed={listening} aria-label={listening ? words.t('opener.mic_stop') : words.t('opener.mic')} variant="ghost" className="absolute bottom-2 end-2" onClick={() => void (listening ? voice.stop() : voice.start())}>
          {listening ? <Square /> : <Mic />}
        </IconButton>
      </div>
      {listening ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('opener.listening')}</p> : null}
      {voice.error ? <p role="alert" className="text-xs text-[var(--color-brand-red-text)]">{voice.error}</p> : null}
      {found ? (
        <Card padding="md" className="flex flex-col gap-3">
          {found.length === 0 ? <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('tell.no_numbers')}</p> : null}
          {found.map((x, i) => (
            <div key={i} className="flex flex-col gap-1" data-told={i}>
              <p dir="auto" className="text-sm">“{x.quote}” <b className="font-mono-numbers">{words.money(toMinor(x.amount, cur), cur)}</b></p>
              {x.ignored ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('tell.ignored')}</p>
                : <Card padding="none"><PickerRow label={words.t('tell.what')} value={x.cat ? words.label((CATS as Record<string, { label: string }>)[x.cat]?.label ?? x.cat) : words.t('tell.choose')} onClick={() => setPick(i)} /></Card>}
              <Button variant="ghost" size="touch" className="self-end" onClick={() => patch(i, { ignored: !x.ignored })}>{x.ignored ? words.t('tell.undo') : words.t('tell.ignore')}</Button>
            </div>
          ))}
        </Card>
      ) : null}
      {children}
      <KeyboardFooter keepFocus={false}>
        <Button variant="ghost" size="touch" onClick={onSkip}>{words.t('opener.skip')}</Button>
        <Button size="touch" className="w-full" disabled={voice.state === 'transcribing'} onClick={go}>{usable.length ? words.t('opener.use') : words.t('build.continue')}</Button>
      </KeyboardFooter>
      {pick !== null ? (
        <OptionSheet open title={words.t('tell.what')} options={options} value={found?.[pick]?.cat ?? null} onChange={(c) => { patch(pick, { cat: c }); setPick(null) }} onClose={() => setPick(null)} />
      ) : null}
    </div>
  )
}
