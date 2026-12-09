// Build it yourself (Blank) on engine v3: a line the person adds or changes is one planner answer (the same write path as
// every other answer), so the plan, the saved draft and a reload all read it back from the answer log. Nothing here
// touches the app's own records: a subscription is changed on its own screen.
import { CATS, GROUPS } from '../catalog'
import { toMinor, unitOf } from '../money'
import { confirmAnswer, type AnswerStore, type ConfirmDeps } from '../profile/confirmAnswer'
import type { Loose } from '../types'

/** The start of the answer id behind a line the person added. */
export const BLANK_Q = 'blank-'
const EDIT_Q = 'blank.edit-'

export const NAME_MAX = 40

export type BlankOutcome = { ok: true } | { ok: false; reason: 'amount' | 'name' | 'too_big' | 'unknown' }

export interface BlankLine { q: string; id: string; cat: string; label: string | null; amt: number; cur: string }
export interface HeldLine { id: string; cat: string; label: string | null; amt: number; cur: string; editable: boolean }

export interface LibraryGroup { g: string; cats: { cat: string; need: string }[] }

/** The category library by group, as the guided plan knows it. A subscription is the app's own record and a yearly cost has its own date: neither is a monthly line. */
export function libraryOf(): LibraryGroup[] {
  return Object.keys(GROUPS)
    .filter((g) => g !== 'subscriptions')
    .map((g) => ({ g, cats: Object.entries(CATS).filter(([k]) => k.startsWith(`${g}.`) && k !== 'household.yearly').map(([cat, v]) => ({ cat, need: (v as { need: string }).need })) }))
    .filter((x) => x.cats.length > 0)
}

/** The first category of a group: where a line the person names himself sits, so it is planned like the others in its group. */
export const customCatOf = (group: string): string | null => libraryOf().find((x) => x.g === group)?.cats[0]?.cat ?? null

/** The engine names the record of an answer `spend.<q>.<n>`. */
const isBlank = (id: string) => id.startsWith(`spend.${BLANK_Q}`)
const qOf = (id: string) => id.replace(/^spend\./, '').replace(/\.\d+$/, '')

/** Lines the person added here, from the profile the answers made. */
export function blankLinesOf(profile: Loose): BlankLine[] {
  return ((profile.spend ?? []) as Loose[])
    .filter((r) => typeof r.id === 'string' && isBlank(r.id) && r.value && typeof r.value.amt === 'number')
    .map((r) => ({ q: qOf(r.id), id: r.id as string, cat: r.cat as string, label: (r.label as string | undefined) ?? null, amt: r.value.amt as number, cur: r.value.cur as string }))
}

/** The plan's lines that count as planned on this page: spending, dated costs, debt payments and commitments. */
export const PLANNED_KINDS: readonly string[] = ['spend', 'known', 'debt_min', 'commitment']

/** What "You have planned" adds up: the plan's own planned lines, in minor units of the plan currency. */
export const plannedOf = (plan: Loose): number =>
  ((plan.alloc?.lines ?? []) as Loose[]).filter((l) => PLANNED_KINDS.includes(l.kind)).reduce((t, l) => t + (l.want as number), 0)

/**
 * Everything else already in the plan as a monthly cost: the costs on file, then (with `plan`) the debt payments,
 * commitments and dated costs the total counts, so what is listed is what is planned. Only a line the answers made can
 * be changed here; the app's own records and the plan's other lines cannot.
 */
export function heldLinesOf(profile: Loose, appIds: ReadonlySet<string>, plan?: Loose): HeldLine[] {
  const costs = ((profile.spend ?? []) as Loose[])
    .filter((r) => typeof r.id === 'string' && !isBlank(r.id) && r.value && typeof r.value.amt === 'number' && r.value.amt > 0)
    .map((r) => ({ id: r.id as string, cat: r.cat as string, label: (r.label as string | undefined) ?? null, amt: r.value.amt as number, cur: r.value.cur as string, editable: !appIds.has(r.id) }))
  if (!plan) return costs
  const unit = unitOf(plan.cur)
  const others = ((plan.alloc?.lines ?? []) as Loose[])
    .filter((l) => l.kind !== 'spend' && PLANNED_KINDS.includes(l.kind) && l.want > 0)
    .map((l) => ({ id: l.id as string, cat: '', label: (l.label as string | undefined) ?? null, amt: l.want / unit, cur: plan.cur as string, editable: false }))
  return [...costs, ...others]
}

/** The amount as typed, in major units of `cur`; null when it is not a figure above zero (0 is no amount, never a silent line of 0). */
export function amountOf(text: string, cur: string): number | null {
  const s = text.trim().replace(/,/g, '')
  if (!/^\d+(\.\d*)?$/.test(s) && !/^\.\d+$/.test(s)) return null
  const minor = toMinor(s.startsWith('.') ? `0${s}` : s, cur)
  return minor > 0 ? minor / unitOf(cur) : null
}

function write(store: AnswerStore, q: string, body: Record<string, unknown>, deps?: ConfirmDeps): BlankOutcome {
  try {
    confirmAnswer(store, q, body, deps)
    return { ok: true }
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, reason: 'too_big' }
    throw e
  }
}

/** The line as a record of its own: the engine does not match it with a cost of the same kind, so two lines stay two lines. */
const spendRecord = (cat: string, label: string | null, amt: number, cur: string) => ({ record: { domain: 'spend', data: { cat, ...(label ? { label } : {}), value: { amt, cur }, cadence: { type: 'monthly' } } } })

/** A new monthly line: from the library (`label` null) or named by the person, in the plan's currency. */
export function addBlankLine(store: AnswerStore, line: { cat: string; label?: string | null; amount: number }, cur: string, deps?: ConfirmDeps): BlankOutcome {
  const label = line.label?.trim() ? line.label.trim() : null
  if (!CATS[line.cat]) return { ok: false, reason: 'unknown' }
  if (label && label.length > NAME_MAX) return { ok: false, reason: 'name' }
  if (!(Number.isFinite(line.amount) && line.amount > 0)) return { ok: false, reason: 'amount' }
  const id = (deps?.newId ?? (() => globalThis.crypto.randomUUID()))().replace(/-/g, '').slice(-10)
  return write(store, `${BLANK_Q}${id}`, spendRecord(line.cat, label, line.amount, cur), deps)
}

/** A new amount for a line added here. The answer is rewritten, so the old amount is gone from the plan. */
export function editBlankLine(store: AnswerStore, line: BlankLine, amount: number, deps?: ConfirmDeps): BlankOutcome {
  if (!(Number.isFinite(amount) && amount > 0)) return { ok: false, reason: 'amount' }
  return write(store, line.q, spendRecord(line.cat, line.label, amount, line.cur), deps)
}

/** Takes a line added here out of the plan: its answer holds no fact any more. */
export const removeBlankLine = (store: AnswerStore, line: BlankLine, deps?: ConfirmDeps): BlankOutcome => write(store, line.q, { record: null }, deps)

/** A new amount for a cost the answers made (told in the describe box, or answered). The record keeps its own name and schedule. */
export function editHeldLine(store: AnswerStore, line: HeldLine, amount: number, deps?: ConfirmDeps): BlankOutcome {
  if (!line.editable) return { ok: false, reason: 'unknown' }
  if (!(Number.isFinite(amount) && amount > 0)) return { ok: false, reason: 'amount' }
  return write(store, `${EDIT_Q}${line.id}`.slice(0, 120), { facts: [{ domain: 'spend', link: line.id, data: { value: { amt: amount, cur: line.cur } } }] }, deps)
}
