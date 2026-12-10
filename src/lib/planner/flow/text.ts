// The sentences of the question flow that depend on a question or a stored answer: the question's own words, and an
// answered question in a line ("Check my answers"). Takes the copy as a plain object so it is testable without React.
import { PLANNER_EN, type PlannerCopy, type PlannerCopyKey } from '@/lib/i18n/planner/plannerCopy'
import type { PlannerAnswer } from '@/lib/store/types'
import { CATS } from '../catalog'
import { toMinor, fmtInline } from '../money'
import type { Loose } from '../types'
import { familyOf } from './queue'

type Words = Pick<PlannerCopy, 'locale' | 't' | 'eng' | 'plain' | 'label'>
/** An amount number first; isolated left to right inside an Arabic sentence, which would otherwise lay it out code first. */
const money = (words: Words, minor: number, cur: string) => (words.locale === 'ar' ? `\u2066${fmtInline(minor, cur)}\u2069` : fmtInline(minor, cur))

const isCopyKey = (key: string): key is PlannerCopyKey => key in PLANNER_EN

/** A question in the person's words: a personal question has its own text; an estimate asks for the real amount; the rest are the engine's. */
export function askText(words: Words, q: Loose, cur: string, name = ''): string {
  const id = String(q.id)
  if (id.startsWith('card:removed.')) return words.t('card.removed_ask')
  if (q.estimate) return words.t('est.real_ask', { a: words.label(q.estimate.label), b: money(words, q.estimate.amount, q.estimate.cur ?? cur) })
  const key = `ask.${familyOf(q)}`
  if (!id.includes(':') && isCopyKey(key)) return words.t(key, { name: name ? words.t('q.name', { a: name }) : '' })
  return words.eng(q.strings?.ask, q.ask)
}

const optionName = (words: Words, o: string) => (CATS[o] ? words.label((CATS[o] as Loose).label) : words.plain(o))

/** What was given, in words: each field of the question as asked, with its value. */
function givenText(words: Words, fields: readonly Loose[], values: Record<string, unknown>, cur: string): string {
  const num = (v: unknown) => Number(String(v).replace(/,/g, ''))
  const parts: string[] = []
  for (const f of fields) {
    const v = values[f.key]
    if (v === undefined || v === '') continue
    const c = f.cur ?? cur
    const amt = (x: unknown) => (Number.isFinite(num(x)) ? money(words, toMinor(num(x), c), c) : String(x))
    if (f.kind === 'amount') parts.push(amt(v))
    else if (f.kind === 'choice') parts.push(([] as string[]).concat(v as string | string[]).map((o) => optionName(words, o)).join(', '))
    else if (f.kind === 'day') parts.push(words.t('fields.the_a', { a: String(v) }))
    else if (f.kind === 'rate') parts.push(`${v}%`)
    else if (f.kind === 'list' && Array.isArray(v)) {
      const nameKey = f.rows.find((r: Loose) => r.kind === 'text')?.key
      const amtKey = f.rows.find((r: Loose) => r.kind === 'amount')?.key
      const rows = (v as Record<string, unknown>[]).map((r) => [nameKey && r[nameKey] ? words.plain(String(r[nameKey])) : '', amtKey && r[amtKey] !== undefined ? amt(r[amtKey]) : ''].filter(Boolean).join(' ')).filter(Boolean)
      parts.push(rows.length > 3 ? `${rows.slice(0, 3).join(', ')} +${rows.length - 3}` : rows.join(', '))
    } else parts.push(String(v))
  }
  return parts.filter(Boolean).join(' · ')
}

/** One answered or skipped question as the "check my answers" sheet shows it. */
export function answerLine(words: Words, entry: PlannerAnswer | null | undefined, asked: Loose | null | undefined, skip: string | undefined, cur: string): string {
  if (!entry) return String(skip).startsWith('later') ? words.t('answers.skipped') : words.t('answers.estimated', { a: '' }).replace(/\s+$/, '')
  const body = entry.body as Loose
  if (body.skipped) return words.t('answers.skipped')
  if (body.remove) return words.t('answers.left_out')
  if (body.estimate !== undefined) {
    const v = Object.values((body.values ?? {}) as Record<string, unknown>)[0]
    const c = asked?.fields?.[0]?.cur ?? cur
    return words.t('answers.estimated', { a: Number.isFinite(Number(v)) ? money(words, toMinor(Number(v), c), c) : '' })
  }
  if (body.values && asked) return givenText(words, asked.fields ?? [], body.values, cur) || words.t('answers.recorded')
  if (Array.isArray(body.facts) && body.facts.length === 0) return words.t('answers.none_given')
  return words.t('answers.recorded')
}
