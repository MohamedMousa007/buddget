'use client'

import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { AmountField } from '@/components/ui/AmountField'
import { AmountHero } from '@/components/ui/AmountHero'
import { Card } from '@/components/ui/card'
import { DatePickerField } from '@/components/ui/DatePickerField'
import { DayOfMonthSheet } from '@/components/ui/DayOfMonthSheet'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/input'
import { NumberPickerSheet } from '@/components/ui/NumberPickerSheet'
import { OptionSheet } from '@/components/ui/OptionSheet'
import { PickerRow } from '@/components/ui/PickerRow'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { Button } from '@/components/ui/button'
import { addRow, getVal, pickOption, removeRow, setVal, type FormValues } from '@/lib/planner/flow/form'
import { CHOICE_MAX, savesOnTap } from '@/lib/planner/flow/queue'
import type { FieldError } from '@/lib/planner/flow/answers'
import type { Loose } from '@/lib/planner/types'
import type { PlannerWords } from './usePlannerCopy'

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1))
const monthName = (n: string, locale: string) => new Date(2026, Number(n) - 1, 1).toLocaleString(locale === 'ar' ? 'ar' : 'en', { month: 'long' })

export interface PlanQuestionFieldProps {
  q: Loose
  form: FormValues
  errors: readonly FieldError[]
  words: PlannerWords
  cur: string
  onChange: (next: FormValues) => void
  /** A single choice that saves on the tap. */
  onTap: (label: string) => void
}

type Open = { path: string; kind: 'day' | 'count' | 'month' | 'option' } | null

const shown = (f: Loose, vals: Loose | undefined) => !f.when || f.when.is.includes(vals?.[f.when.key])

/** One question's answer form, drawn from its `fields` alone: one labelled control per field, rows for a list. */
export function PlanQuestionField({ q, form, errors, words, cur, onChange, onTap }: PlanQuestionFieldProps) {
  const [open, setOpen] = useState<Open>(null)
  const fields: Loose[] = q.fields
  const single = fields.filter((f) => f.kind === 'amount').length === 1 && !fields.some((f) => f.kind === 'list')
  const errOf = (path: string) => errors.filter((e) => e.key === path || (e.key === path.split('.')[0] && !path.includes('.'))).map((e) => words.plain(e.message)).join(' ')
  const labelOf = (f: Loose) => `${words.eng(f.strings?.label, f.label)}${f.optional ? words.t('fields.if_you_know_it') : ''}`
  const set = (path: string, v: string | string[]) => onChange(setVal(form, path, v))

  // A row added from a suggestion keeps the engine's English name (it picks the category) and shows it in the reader's language.
  const suggested = new Set<string>(fields.flatMap((f: Loose) => (f.kind === 'list' ? f.suggest ?? [] : [])))
  const shownText = (v: unknown) => (suggested.has(String(v)) ? words.plain(String(v)) : String(v ?? ''))
  const control = (f: Loose, path: string, vals: Loose, alone: boolean) => {
    const value = getVal(form, path) as string | string[] | undefined
    const err = errOf(path)
    const fieldCur = f.cur ?? cur
    const note = err ? <p role="alert" className="mt-1 text-xs text-[var(--color-brand-red-text)]">{err}</p> : null
    if (f.kind === 'amount') {
      return (
        <div key={path} data-field={path}>
          {alone ? <AmountHero value={String(value ?? '')} onChange={(v) => set(path, v)} currency={fieldCur} aria-label={labelOf(f)} line={f.help ? words.plain(f.help) : undefined} />
            : <AmountField unitAs="code" value={String(value ?? '')} onChange={(v) => set(path, v)} currency={fieldCur} label={labelOf(f)} aria-label={labelOf(f)} grouped />}
          {note}
        </div>
      )
    }
    if (f.kind === 'rate') return <div key={path}><AmountField value={String(value ?? '')} onChange={(v) => set(path, v)} label={`${labelOf(f)} (${words.t('field.rate_unit')})`} aria-label={labelOf(f)} />{note}</div>
    if (f.kind === 'text') return <div key={path}><label className="mb-1 block text-sm font-medium">{labelOf(f)}</label><Input dir="auto" value={shownText(value)} onChange={(e) => set(path, e.target.value)} aria-invalid={!!err} />{note}</div>
    if (f.kind === 'date') return <div key={path}><PickerRow label={labelOf(f)} value={<DatePickerField value={String(value ?? '')} onChange={(v) => set(path, v)} look="pill" withYear placeholder={words.t('fields.choose_a_date')} />} />{note}</div>
    if (f.kind === 'day') return <div key={path}><Card padding="none"><PickerRow label={labelOf(f)} value={value ? words.t('fields.the_a', { a: words.ltr(String(value)) }) : words.t('fields.choose_a_day')} onClick={() => setOpen({ path, kind: 'day' })} /></Card>{note}</div>
    if (f.kind === 'count' && f.key === 'month') return <div key={path}><Card padding="none"><PickerRow label={labelOf(f)} value={value ? monthName(String(value), words.locale) : words.t('fields.choose_a_month')} onClick={() => setOpen({ path, kind: 'month' })} /></Card>{note}</div>
    if (f.kind === 'count') return <div key={path}><Card padding="none"><PickerRow label={labelOf(f)} value={value ? words.ltr(String(value)) : words.t('fields.choose_a_number')} onClick={() => setOpen({ path, kind: 'count' })} /></Card>{note}</div>
    if (f.kind !== 'choice') return null
    const options: string[] = f.options
    const on = (o: string) => (Array.isArray(value) ? value.includes(o) : value === o)
    const label = labelOf(f)
    const short = !f.multi && options.length <= 4 && options.every((o) => words.plain(o).length <= 14) && !alone
    if (short) {
      const picked = options.find(on)
      return <div key={path}><SegmentedControl ariaLabel={label} options={options.map((o) => ({ value: o, label: words.plain(o) }))} value={picked ?? ''} onChange={(o) => set(path, o)} />{note}</div>
    }
    if (!f.multi && options.length > CHOICE_MAX) {
      return <div key={path}><Card padding="none"><PickerRow label={label} value={value ? words.plain(String(value)) : words.t('fields.choose_one')} onClick={() => setOpen({ path, kind: 'option' })} /></Card>{note}</div>
    }
    return (
      <div key={path} role={f.multi ? 'group' : 'radiogroup'} aria-label={label} className="flex flex-col gap-2">
        {alone ? null : <span className="text-sm font-medium">{label}{f.multi ? words.t('fields.choose_all_that_apply') : ''}</span>}
        {options.map((o) => (
          <SelectableCard
            key={o}
            layout="list"
            as={f.multi ? 'checkbox' : 'radio'}
            selected={on(o)}
            onClick={() => (alone && savesOnTap(q) ? onTap(o) : set(path, pickOption(f, value ?? '', o)))}
          >
            <span className="text-start text-[0.9375rem] font-medium">{words.plain(o)}</span>
          </SelectableCard>
        ))}
        {note}
      </div>
    )
  }

  const list = (f: Loose) => {
    const rows = (form[f.key] as Record<string, string | string[]>[] | undefined) ?? []
    const nameKey = f.rows.find((r: Loose) => r.kind === 'text')?.key
    const taken = new Set(rows.map((r) => r[nameKey]))
    const suggest: string[] = (f.suggest ?? []).filter((x: string) => !taken.has(x))
    return (
      <div key={f.key} className="flex flex-col gap-3" data-field={f.key}>
        {rows.map((row, i) => (
          <Card key={i} padding="md" className="relative flex flex-col gap-3">
            <IconButton aria-label={words.t('fields.remove_this_one')} variant="ghost" size="sm" className="absolute end-1 top-1" onClick={() => onChange(removeRow(form, f.key, i))}><X /></IconButton>
            {f.rows.filter((r: Loose) => shown(r, row)).map((r: Loose) => control(r, `${f.key}.${i}.${r.key}`, row, false))}
          </Card>
        ))}
        {suggest.length || !rows.length ? (
          <div className="flex flex-col gap-2">
            {suggest.map((x) => (
              <SelectableCard key={x} as="action" layout="list" onClick={() => onChange(addRow(form, q, f.key, x))}>
                <span className="flex-1 text-start text-[0.9375rem] font-medium">{words.plain(x)}</span><Plus className="size-4" aria-hidden />
              </SelectableCard>
            ))}
          </div>
        ) : null}
        <Button variant="ghost" size="touch" onClick={() => onChange(addRow(form, q, f.key))}>{rows.length ? words.t('fields.add_another') : words.t('fields.add_one')}</Button>
        {errOf(f.key) ? <p role="alert" className="text-xs text-[var(--color-brand-red-text)]">{errOf(f.key)}</p> : null}
      </div>
    )
  }

  const current = open ? fields.flatMap((f) => (f.kind === 'list' ? f.rows.map((r: Loose) => ({ ...r, __list: f.key })) : [f])).find((f) => open.path.split('.').pop() === f.key) : null
  const pathValue = open ? Number(getVal(form, open.path)) || 0 : 0
  return (
    <div className="flex flex-col gap-4" data-keyboard-block>
      {fields.filter((f) => shown(f, form)).map((f) => (f.kind === 'list' ? list(f) : control(f, f.key, form, single || savesOnTap(q))))}
      {open?.kind === 'day' ? <DayOfMonthSheet open value={pathValue || null} title={current ? labelOf(current) : ''} onChange={(d) => set(open.path, String(d))} onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'count' ? <NumberPickerSheet open value={pathValue || 1} title={current ? labelOf(current) : ''} presets={[1, 2, 3, 4, 6, 12]} unit={(n) => words.ltr(n)} onChange={(n) => set(open.path, String(n))} onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'month' ? <OptionSheet open title={current ? labelOf(current) : ''} options={MONTHS.map((m) => ({ value: m, title: monthName(m, words.locale) }))} value={String(getVal(form, open.path) ?? '') || null} onChange={(m) => { set(open.path, m); setOpen(null) }} onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'option' && current ? <OptionSheet open title={labelOf(current)} options={(current.options as string[]).map((o) => ({ value: o, title: words.plain(o) }))} value={String(getVal(form, open.path) ?? '') || null} onChange={(o) => { set(open.path, o); setOpen(null) }} onClose={() => setOpen(null)} /> : null}
    </div>
  )
}
