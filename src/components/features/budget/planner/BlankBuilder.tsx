'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Plus, Trash2, X } from 'lucide-react'
import { FreeCapsuleView } from '@/components/features/budget/builder/FreeCapsule'
import { AmountField } from '@/components/ui/AmountField'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/input'
import { OptionChip } from '@/components/ui/OptionChip'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { CATS, GROUPS } from '@/lib/planner/catalog'
import {
  NAME_MAX, addBlankLine, amountOf, blankLinesOf, customCatOf, editBlankLine, editHeldLine, heldLinesOf, libraryOf, plannedOf, removeBlankLine,
  type BlankLine, type BlankOutcome, type HeldLine,
} from '@/lib/planner/blank/lines'
import { toMinor, unitOf } from '@/lib/planner/money'
import { mustOf, stepParts } from '@/lib/planner/review/steps'
import type { Loose } from '@/lib/planner/types'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen'
import type { Currency } from '@/lib/store/types'
import type { PlannerWords } from './usePlannerCopy'
import { keepsFocus } from './KeyboardFooter'

export interface BlankBuilderProps {
  words: PlannerWords
  plan: Loose
  profile: Loose
  /** Ids of the costs the app itself holds (a subscription): shown, changed where they live. */
  appIds: ReadonlySet<string>
  cur: string
  failed: 'save' | 'blocked' | null
  onUse: () => void
  onClose: () => void
  /** Leaves Build it yourself for the question about what comes in. */
  onIncome: () => void
}

interface Pending { key: string; cat: string; label: string | null; text: string }

const DEBOUNCE_MS = 700

/** Build it yourself on the new engine: every line is saved as you go and is part of the same plan the questions build. */
export function BlankBuilder({ words, plan, profile, appIds, cur, failed, onUse, onClose, onIncome }: BlankBuilderProps) {
  const blank = useMemo(() => blankLinesOf(profile), [profile])
  const held = useMemo(() => heldLinesOf(profile, appIds, plan), [profile, appIds, plan])
  const library = useMemo(() => libraryOf(), [])
  const [open, setOpen] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending[]>([])
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [name, setName] = useState('')
  const [group, setGroup] = useState<string | null>(null)
  const [saveError, setSaveError] = useState(false)
  const seq = useRef(0)
  const keyboard = useKeyboardOpen()

  const unit = unitOf(cur)
  const income: number = plan.alloc.income
  const left = income - mustOf(plan)
  const planned = plannedOf(plan)
  const catName = (cat: string, label: string | null) => (label ? words.label(label) : words.label(CATS[cat]?.label ?? cat))
  const store = () => useFinanceStore.getState()
  const done = (out: BlankOutcome) => { setSaveError(!out.ok); return out.ok }

  const latest = useRef({ blank, held, texts })
  latest.current = { blank, held, texts }
  /** Writes every typed amount that is a real figure; one that is not stays on screen with its message and the saved amount stays in the plan. */
  const commit = (): boolean => {
    let ok = true
    const { blank: b, held: h, texts: t } = latest.current
    const written: string[] = []
    const lines: (BlankLine | HeldLine)[] = [...b, ...h]
    for (const l of lines) {
      const typed = t[l.id]
      if (typed === undefined) continue
      const amount = amountOf(typed, l.cur)
      if (amount === null) continue
      if (amount !== l.amt && !done('q' in l ? editBlankLine(store(), l, amount) : editHeldLine(store(), l, amount))) { ok = false; continue }
      written.push(l.id)
    }
    if (written.length) setTexts((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !written.includes(k))))
    return ok
  }
  useEffect(() => {
    if (!Object.keys(texts).length) return
    const t = window.setTimeout(commit, DEBOUNCE_MS)
    return () => window.clearTimeout(t)
    // `commit` reads the latest values through a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texts])

  const invalid = (id: string, l: { cur: string }) => texts[id] !== undefined && amountOf(texts[id], l.cur) === null
  const anyInvalid = [...blank, ...held].some((l) => invalid(l.id, l)) || false
  const typedOf = (id: string, amt: number) => texts[id] ?? String(amt)
  const setText = (id: string) => (next: string) => { setSaveError(false); setTexts((x) => ({ ...x, [id]: next })) }

  const close = () => {
    commit()
    readyPending.forEach(addPending)
    onClose()
  }
  const startLine = (cat: string, label: string | null) => {
    seq.current += 1
    setPending((p) => [...p, { key: `p${seq.current}`, cat, label, text: '' }])
  }
  const addPending = (p: Pending): boolean => {
    const amount = amountOf(p.text, cur)
    if (amount === null) return false
    const ok = done(addBlankLine(store(), { cat: p.cat, label: p.label, amount }, cur))
    if (ok) setPending((x) => x.filter((y) => y.key !== p.key))
    return ok
  }
  const readyPending = pending.filter((p) => amountOf(p.text, cur) !== null)
  const use = () => {
    if (!commit() || !readyPending.map(addPending).every(Boolean)) return
    onUse()
  }
  const addCustom = () => {
    const cat = group ? customCatOf(group) : null
    if (!cat || !name.trim() || name.trim().length > NAME_MAX) return
    startLine(cat, name.trim())
    setName('')
    setGroup(null)
  }

  const row = (key: string, title: string, value: string, bad: boolean, onChange: (v: string) => void, rowCur: string, extra?: React.ReactNode) => (
    <li key={key} className="flex flex-col gap-1 px-3.5 py-2">
      <div className="flex min-h-11 items-center gap-2">
        <span dir="auto" className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{title}</span>
        <div className="w-40 shrink-0">
          <AmountField unitAs="code" value={value} onChange={onChange} currency={rowCur} decimalsFor={rowCur} size="compact" aria-label={words.t('blank.amount_label', { a: title })} />
        </div>
        {extra}
      </div>
      {bad ? <p role="alert" className="text-xs text-[var(--color-brand-red-text)]">{words.t('blank.amount_above_zero')}</p> : null}
    </li>
  )
  const removeButton = (title: string, onClick: () => void) => (
    <IconButton variant="outlined" aria-label={words.t('blank.remove_label', { a: title })} onClick={onClick}><Trash2 /></IconButton>
  )

  const parts = stepParts(plan)
  const nothing = blank.length + held.length + readyPending.length === 0
  const heldLabel = (l: HeldLine) => catName(l.cat, l.label)

  return (
    <div className="flex flex-col gap-4" data-blank-builder>
      <div className="flex items-center gap-2">
        <IconButton variant="outlined" aria-label={words.t('blank.close_label')} onClick={close}><X /></IconButton>
        <h2 className="text-xl font-semibold leading-snug tracking-tight" tabIndex={-1}>{words.t('build.build_it_yourself')}</h2>
      </div>
      <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('build.your_plan_so_far_line')}</p>

      {income > 0 ? (
        <FreeCapsuleView
          free={left / unit} income={income / unit} base={cur as Currency} balanced={left === 0} planned={mustOf(plan) / unit}
          segments={parts.map((p) => ({ key: p.tier, amount: p.amount / unit, color: `var(--color-cat-${p.cat})` }))}
        />
      ) : (
        <Card padding="md" className="flex flex-col gap-2" data-no-income>
          <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('blank.no_income')}</p>
          <Button variant="outline" size="touch" onClick={onIncome}>{words.t('blank.add_income')}</Button>
        </Card>
      )}

      <Card padding="md" className="flex flex-col gap-1.5 text-sm" data-blank-summary>
        <div className="flex justify-between"><span>{words.t('build.comes_in')}</span><b className="font-mono-numbers">{words.money(income, cur)}</b></div>
        <div className="flex justify-between"><span>{words.t('build.you_have_planned')}</span><b className="font-mono-numbers">{words.money(planned, cur)}</b></div>
        {income > 0 ? <div className="flex justify-between"><span>{words.t('build.left_over')}</span><b className="font-mono-numbers" data-left={left}>{words.money(left, cur)}</b></div> : null}
      </Card>

      {held.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{words.t('build.already_in_your_plan')}</h3>
          <Card padding="none">
            <ul className="divide-y divide-[var(--color-brand-border)]">
              {held.map((l) => (l.editable
                ? row(l.id, heldLabel(l), typedOf(l.id, l.amt), invalid(l.id, l), setText(l.id), l.cur)
                : (
                  <li key={l.id} className="flex min-h-11 items-center gap-2 px-3.5 py-2">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span dir="auto" className="truncate text-[0.9375rem] font-semibold">{heldLabel(l)}</span>
                      <span className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('blank.change_elsewhere')}</span>
                    </span>
                    <span className="font-mono-numbers text-[0.9375rem] font-semibold">{words.money(toMinor(l.amt, l.cur), l.cur)}</span>
                  </li>
                )))}
            </ul>
          </Card>
        </section>
      ) : null}

      {blank.length || pending.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{words.t('build.lines_you_added')}</h3>
          <Card padding="none">
            <ul className="divide-y divide-[var(--color-brand-border)]">
              {blank.map((l) => {
                const title = catName(l.cat, l.label)
                return row(l.id, title, typedOf(l.id, l.amt), invalid(l.id, l), setText(l.id), l.cur, removeButton(title, () => { done(removeBlankLine(store(), l)); setTexts((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== l.id))) }))
              })}
              {pending.map((p) => {
                const title = catName(p.cat, p.label)
                const amount = amountOf(p.text, cur)
                return row(
                  p.key, title, p.text, p.text !== '' && amount === null, (v) => setPending((x) => x.map((y) => (y.key === p.key ? { ...y, text: v } : y))), cur,
                  <>
                    <Button size="touch" disabled={amount === null} onClick={() => addPending(p)}>{words.t('build.add_this_line')}</Button>
                    {removeButton(title, () => setPending((x) => x.filter((y) => y.key !== p.key)))}
                  </>,
                )
              })}
            </ul>
          </Card>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{words.t('build.add_a_line')}</h3>
        {library.map((g) => (
          <div key={g.g} className="flex flex-col gap-2">
            <SelectableCard as="action" layout="list" aria-expanded={open === g.g} onClick={() => setOpen(open === g.g ? null : g.g)}>
              <span className="flex min-w-0 flex-1 flex-col text-start">
                <b className="text-[0.9375rem]">{words.plain(GROUPS[g.g as keyof typeof GROUPS])}</b>
                <small className="text-xs text-[var(--color-brand-text-secondary)]">{words.plural(g.cats.length, words.t('word.kind'))}</small>
              </span>
              {open === g.g ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />}
            </SelectableCard>
            {open === g.g ? (
              <div className="flex flex-wrap gap-2">
                {g.cats.map((c) => (
                  <OptionChip key={c.cat} as="trigger" surface="card" onClick={() => startLine(c.cat, null)}><Plus aria-hidden />{words.label(CATS[c.cat].label)}</OptionChip>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </section>

      {/* B4: a group chip pressed right after typing the name must not blur the name first. The blur closes the keyboard and
          brings the tab bar back, the page moves under the finger, and the tap lands on nothing (KeyboardFooter precedent). */}
      <Card padding="md" className="flex flex-col gap-3" onMouseDown={(e) => { if (keepsFocus(keyboard, e.target as Element)) e.preventDefault() }}>
        <b className="text-[0.9375rem]">{words.t('build.something_not_in_the_list')}</b>
        <label className="flex flex-col gap-1 text-sm">
          <span>{words.t('build.what_is_it_called')}</span>
          <Input size="brand" value={name} maxLength={NAME_MAX} dir="auto" onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm">{words.t('build.which_group_does_it_belong')}</span>
          <div className="flex flex-wrap gap-2">
            {library.map((g) => (
              <OptionChip key={g.g} selected={group === g.g} onClick={() => setGroup(group === g.g ? null : g.g)}>{words.plain(GROUPS[g.g as keyof typeof GROUPS])}</OptionChip>
            ))}
          </div>
        </div>
        {name.trim() && group ? <Button variant="outline" size="touch" onClick={addCustom}>{words.t('build.add_this_line')}</Button> : <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('build.html_give_it_a_name_and')}</p>}
      </Card>
      <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('build.a_line_of_your_own')}</p>

      <div className="flex flex-col gap-2 pt-2">
        {saveError ? <p role="alert" className="text-sm text-[var(--color-brand-red-text)]">{words.t('blank.could_not_save')}</p> : null}
        {failed ? <p role="alert" className="text-sm text-[var(--color-brand-red-text)]">{words.t(failed === 'blocked' ? 'build.plan_changed' : 'build.could_not_save')}</p> : null}
        {nothing ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('blank.nothing_yet')}</p> : null}
        <Button size="touch" className="w-full" disabled={nothing || anyInvalid} onClick={use}>{words.t('build.use_this_plan')}</Button>
      </div>
    </div>
  )
}
