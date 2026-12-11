// Every way the question flow writes an answer, all through the one write path (`confirmAnswer`): typed fields, a "none",
// Buddgy's estimate, a removal, something said in the describe box, and the person's choices (`prefs`). An answer the
// engine refuses is never written; the caller gets the engine's own messages to show beside the field.
import { answerChecked, answerFromFields, questionTarget } from '../intake/resolve'
import { estimateFor } from '../policy'
import { confirmAnswer, currentAnswers, type AnswerStore, type ConfirmDeps } from '../profile/confirmAnswer'
import type { Loose } from '../types'
import { valuesFor, type FormValues } from './form'

export interface FieldError { key: string | null; message: string }
export type SaveOutcome =
  | { ok: true }
  | { ok: false; errors: FieldError[]; reason: 'no_effect' | 'rejected' | 'too_big' | null }

/** The only part of a question the replay reads (its id and the options it offered), so a stored answer stays small. */
const askedOf = (q: Loose) => ({ id: q.id as string, ...(q.options ? { options: q.options as unknown[] } : {}) })

function write(store: AnswerStore, q: string, body: Record<string, unknown>, deps?: ConfirmDeps): SaveOutcome {
  try {
    confirmAnswer(store, q, body, deps)
    return { ok: true }
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, errors: [], reason: 'too_big' }
    throw e
  }
}

/** The typed answer: checked by the engine on the profile as it stands, then written. */
export function saveFields(store: AnswerStore, profile: Loose, q: Loose, form: FormValues, at: string, deps?: ConfirmDeps): SaveOutcome {
  const values = valuesFor(q, form)
  const r: Loose = answerFromFields(profile, q.id, values, { question: q, at, asOf: at })
  if (r.result !== 'applied') return { ok: false, errors: r.errors ?? [], reason: r.result === 'no_effect' ? 'no_effect' : 'rejected' }
  return write(store, q.id, { values, question: askedOf(q) }, deps)
}

/** "None": a real answer to a "do you have any" question. A card's question is "leave it out". */
export function saveNone(store: AnswerStore, profile: Loose, q: Loose, at: string, deps?: ConfirmDeps): SaveOutcome {
  const leaveOut = String(q.id).startsWith('card:')
  if (!leaveOut) {
    const r: Loose = answerChecked(profile, q.id, [], { at })
    if (r.result === 'rejected') return { ok: false, errors: [], reason: 'rejected' }
  }
  return write(store, q.id, leaveOut ? { leaveout: true } : { facts: [] }, deps)
}

/** Skip on Change: the question goes back to unanswered (its earlier answer no longer applies), so it is asked again later. */
export function saveSkip(store: AnswerStore, q: string, deps?: ConfirmDeps): SaveOutcome {
  return write(store, q, { skipped: true }, deps)
}

/** "Leave it out": the engine's own way out of a question whose figure looks wrong. */
export function saveRemove(store: AnswerStore, profile: Loose, q: Loose, deps?: ConfirmDeps): SaveOutcome {
  if (!questionTarget(profile, q.id)) return { ok: false, errors: [], reason: 'rejected' }
  return write(store, q.id, { remove: true }, deps)
}

/** "I'm not sure": Buddgy's estimate for an amount, worked out here (never taken from the screen), written with its basis. */
export function saveEstimate(store: AnswerStore, profile: Loose, plan: Loose, q: Loose, at: string, deps?: ConfirmDeps): SaveOutcome {
  const est = estimateFor(q, profile, plan)
  const f = (q.fields ?? []).find((x: Loose) => x.kind === 'amount' && !x.optional)
  if (!est || !f) return { ok: false, errors: [], reason: 'rejected' }
  const values = { [f.key]: String(est.value.amt) }
  const r: Loose = answerFromFields(profile, q.id, values, { question: q, at, asOf: at, estimate: est.basis })
  if (r.result !== 'applied') return { ok: false, errors: r.errors ?? [], reason: 'rejected' }
  return write(store, q.id, { values, question: askedOf(q), estimate: est.basis }, deps)
}

/** One thing the person said in the describe box, with the part of life they chose for it. */
export interface ToldLine { quote: string; amount: number; cat: string }

/** Said, not asked: each confirmed line is a monthly cost under its part of life. Only gaps are filled by the caller. */
export function saveTold(store: AnswerStore, lines: readonly ToldLine[], cur: string, at: string, deps?: ConfirmDeps): SaveOutcome {
  const stamp = at.replace(/-/g, '')
  for (const [i, l] of lines.entries()) {
    const facts = [{ domain: 'spend', data: { cat: l.cat, value: { amt: l.amount, cur }, cadence: { type: 'monthly' } } }]
    const out = write(store, `told:${stamp}.${(deps?.newId ?? (() => globalThis.crypto.randomUUID()))().slice(-8)}.${i}`, { facts }, deps)
    if (!out.ok) return out
  }
  return { ok: true }
}

/**
 * The person's own choices for the plan (`prefs.*`): the intent, the goal put first. One row holds them all, so a new value
 * for one keeps the others; a null removes it. Later slices add the debt order and trims to the same row.
 */
export function setPrefs(store: AnswerStore, patch: Record<string, unknown>, deps?: ConfirmDeps): SaveOutcome {
  type SetFact = { domain: 'set'; path: string; data: unknown }
  const held = ((currentAnswers(store.plannerAnswers).get('prefs')?.body.facts ?? []) as SetFact[]).filter((f) => f.domain === 'set')
  const paths = new Set(Object.keys(patch).map((k) => `prefs.${k}`))
  const facts: SetFact[] = [
    ...held.filter((f) => !paths.has(f.path)),
    ...Object.entries(patch).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => ({ domain: 'set' as const, path: `prefs.${k}`, data: v })),
  ]
  return write(store, 'prefs', { facts }, deps)
}

/** The answer in force for a question, if any. */
export const answerFor = (store: Pick<AnswerStore, 'plannerAnswers'>, q: string) => currentAnswers(store.plannerAnswers).get(q) ?? null
