// The boundary for answers. Every answer, card choice and ranking is checked here before anything is written: a
// malformed one is rejected with a plain reason and changes nothing; a well-formed one that changes nothing is reported
// as "no effect"; nothing here throws. Formats are documented, with run examples, in validation/ANSWERER.md.
import { cardData } from './resolve'
import { POLICY } from '../policy'
import { SCHEDULE_OPTIONS, STANDING_OPTIONS, SUPPORT_OPTIONS, EVENT_OPTIONS } from '../engine/options'
import { owedRefs, factsFromFields, specOf } from '../engine/fields'
import { stable, formatNumber } from '../money'
import { answerRaw, questionTarget, lookalikes, labelOf, labelLikeness } from './resolve'
import { fold } from './numbers'
import type { Loose } from '../types'

const norm = (s: Loose) => fold(String(s ?? '')).trim().toLowerCase().replace(/\s+/g, ' ')
/** The fields each kind of record may carry. Anything else is a typo or an unknown idea, and is refused. */
export const FIELDS: Loose = {
  incomes: ['label', 'value', 'cadence', 'net', 'stability', 'low', 'observedLow', 'byMonth', 'accountId', 'priority'],
  spend: ['cat', 'label', 'value', 'cadence', 'need', 'protect', 'covers', 'paidFrom', 'partOf', 'paidBy', 'relies'],
  irregular: ['cat', 'label', 'value', 'due', 'saved', 'heldIn', 'priority', 'partOf', 'payments', 'monthsAssumed'],
  debts: ['label', 'creditor', 'kind', 'value', 'payment', 'remaining', 'apr', 'rateType', 'cadence', 'consequence', 'agreed', 'horizonMonths', 'expectedBy', 'priority', 'cardId', 'limit', 'paidFrom'],
  gameya: ['label', 'contribution', 'cadence', 'payout', 'payoutDate', 'payoutTo', 'endsOn'],
  goals: ['label', 'target', 'deadline', 'saved', 'heldIn', 'priority', 'indexed', 'monthly', 'price'],
  longterm: ['label', 'value'],
  accounts: ['label', 'type', 'role', 'balance', 'maturesOn', 'maturityValue', 'owedBy', 'expectedBy', 'overdraftLimit', 'overdraftApr'],
  cards: ['label', 'type', 'accountId', 'balance', 'limit', 'apr', 'payment', 'cadence', 'consequence', 'rateType', 'remaining', 'statementDay', 'dueDay', 'paysInFull'],
}
const SET_ROOTS: Loose = ['household', 'housing', 'car', 'prefs', 'hints', 'upcoming']
const CHOICE_QUESTIONS = /^(card:|schedule:|schedule\.check:|debts\.rank$|debt\.standing:|debt\.security:|saved\.where:|events\.coming$|support\.covers:|support\.overlap:)/
const CONSEQUENCE: Loose = ['legal', 'priority', 'standard']

/** The option a person means: its key, its label as shown, or its number in the list (1 is the first). */
function pick(options: Loose, ref: Loose) {
  if (typeof ref === 'number' && Number.isInteger(ref)) return options[ref - 1] ?? null
  const r = norm(ref)
  if (!r) return null
  if (/^\d+$/.test(r)) return options[Number(r) - 1] ?? null
  const exact = options.find((o: Loose) => norm(o.key) === r || norm(o.label) === r || (o.aliases ?? []).some((a: Loose) => norm(a) === r))
  if (exact) return exact
  const close = options.map((o: Loose) => ({ o, x: labelLikeness(norm(o.label), r) })).filter((c: Loose) => c.x >= POLICY.sameLabelLikeness)
  return close.length === 1 ? close[0].o : null
}
const listOf = (options: Loose) => options.map((o: Loose, i: Loose) => `${i + 1} "${o.key ?? o.label}"${o.key && o.label ? ` (${o.label})` : ''}`).join(', ')

export { owedRefs } from '../engine/fields'
const LEGAL_SUFFIX = / \(cheques or a trust receipt: legal risk\)$/
/** One reference to something owed: its id, the short id after the list name ("c5"), the label shown, or its number. */
function owedOf(list: Loose, ref: Loose) {
  const r = norm(String(ref).replace(LEGAL_SUFFIX, ''))
  if (/^\d+$/.test(r)) return list[Number(r) - 1] ?? null
  return list.find((x: Loose) => norm(x.id) === r || norm(x.id.split('.').slice(1).join('.')) === r || x.names.filter(Boolean).some((n: Loose) => norm(n) === r)) ?? null
}

function rankIds(profile: Loose, facts: Loose) {
  const list = owedRefs(profile)
  const refs: Loose = []
  for (const f of facts) {
    if (f.domain === 'set') { if (f.path !== 'prefs.debtOrder') return { error: `to rank, give the order, not a "set" on "${f.path}"` }; refs.push(...([] as Loose[]).concat(f.data)); continue }
    const v = f.choice ?? f.order
    if (v === undefined) return { error: 'a ranking is [{ "choice": ["first", "second", ...] }]: labels as shown, ids or numbers' }
    for (const x of ([] as Loose[]).concat(v)) {
      if (typeof x !== 'string' && typeof x !== 'number') return { error: 'each item of a ranking is a label, an id or a number' }
      // "debts.c5,debts.c3" is two items unless the whole string names one.
      if (typeof x === 'string' && !owedOf(list, x) && x.includes(',')) refs.push(...x.split(',').map((y: Loose) => y.trim()).filter(Boolean))
      else refs.push(x)
    }
  }
  if (refs.length === 0) return { error: 'the ranking is empty' }
  const ids: Loose = []
  for (const r of refs) {
    const hit = owedOf(list, r)
    if (!hit) return { error: `"${r}" is not one of what you owe: ${list.map((x, i) => `${i + 1} ${x.names.find(Boolean) ?? x.id} (${x.id})`).join(', ')}` }
    if (!ids.includes(hit.id)) ids.push(hit.id)
  }
  return { ids }
}

/** A schedule from a tapped option. Weekly needs the date of one payment, yearly its month, once its date. */
function scheduleOf(f: Loose) {
  const o = pick(SCHEDULE_OPTIONS.map((label) => ({ label })), f.choice)
  if (!o) return { error: `"${f.choice}" is not one of: ${listOf(SCHEDULE_OPTIONS.map((label) => ({ label })))}` }
  if (o.label === 'Every month') return { cadence: f.day ? { type: 'monthly', day: f.day } : { type: 'monthly' } }
  if (o.label === 'Every week') return f.anchor ? { cadence: { type: 'weekly', anchor: f.anchor } } : { error: 'a weekly schedule needs the date of one payment: add "anchor": "YYYY-MM-DD"' }
  if (o.label === 'Once a year') return f.month ? { cadence: { type: 'annual', month: f.month, ...(f.day ? { day: f.day } : {}) } } : { error: 'a yearly schedule needs its month: add "month": 1 to 12' }
  return f.date ? { cadence: { type: 'once', date: f.date } } : { error: 'a one-off needs its date: add "date": "YYYY-MM-DD"' }
}

function checkFact(f: Loose, target: Loose) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return 'each fact must be an object'
  if (f.remove !== undefined) return f.remove === true && target && f.domain === target.domain ? null : 'a removal is { "domain": "<the list of the record the question is about>", "remove": true }'
  if (f.domain === 'answered') return typeof f.data === 'string' && f.data ? null : '"answered" needs data: a question id'
  if (f.domain === 'set') {
    if (typeof f.path !== 'string' || !SET_ROOTS.includes(f.path.split('.')[0])) return `"set" may change ${SET_ROOTS.join(', ')} only, not "${f.path}"`
    if (f.data === undefined) return '"set" needs data'
    if (f.path === 'prefs.debtOrder' && !(Array.isArray(f.data) && f.data.every((x: Loose) => typeof x === 'string'))) return 'prefs.debtOrder is a list of ids'
    return null
  }
  if (f.link !== undefined && (typeof f.link !== 'string' || !FIELDS[f.domain])) return 'a linked fact names the record it changes: { "domain", "link": "<id>", "data" }'
  if (!FIELDS[f.domain]) return `unknown domain "${f.domain}"; use one of ${Object.keys(FIELDS).join(', ')}, set or answered`
  if (!f.data || typeof f.data !== 'object' || Array.isArray(f.data)) return `a ${f.domain} fact needs a data object`
  const extra = Object.keys(f.data).filter((k) => !FIELDS[f.domain].includes(k))
  if (extra.length) {
    const hint = extra.map((k) => FIELDS[f.domain].find((x: Loose) => x.toLowerCase().startsWith(k.toLowerCase().slice(0, 4))) ?? null)
    return `unknown field${extra.length > 1 ? 's' : ''} ${extra.map((k, i) => `"${k}"${hint[i] ? ` (did you mean "${hint[i]}"?)` : ''}`).join(', ')} on ${f.domain}; allowed: ${FIELDS[f.domain].join(', ')}`
  }
  return null
}

/** Turns choice facts into ordinary facts for the question they answer, or returns an error. */
function expandChoices(profile: Loose, qid: Loose, facts: Loose, target: Loose): Loose {
  const choices = facts.filter((f: Loose) => f && typeof f === 'object' && 'choice' in f)
  if (choices.length === 0) return { facts }
  const others = facts.filter((f: Loose) => f && typeof f === 'object' && !('choice' in f))
  if (!CHOICE_QUESTIONS.test(qid)) {
    // Any other question that shows options takes one of them, through the same fields the page shows.
    const spec = specOf({ id: qid }, profile)
    const field = spec.fields.find((f: Loose) => f.kind === 'choice')
    if (!field || others.length) return { error: 'this question is answered with facts, not a choice' }
    const built = factsFromFields({ id: qid }, profile, { [field.key]: choices[0].choice, ...Object.fromEntries(Object.entries<Loose>(choices[0]).filter(([k]) => k !== 'choice')) }, '2026-12-01')
    if (built.errors) {
      // The reason, plus the exact fields this question takes and an answer in that shape (n5).
      const example = (f: Loose) => (f.kind === 'choice' ? (f.key === field.key ? choices[0].choice : f.options?.[0]) : f.kind === 'count' ? 2 : f.kind === 'day' ? 5 : f.kind === 'date' ? '2027-03-01' : f.kind === 'amount' ? '1000' : f.kind === 'rate' ? 10 : (String(f.label).match(/for example ([^)]+)\)/)?.[1] ?? 'text'))
      const fields = spec.fields.filter((f: Loose) => f.kind !== 'list')
      const want = fields.map((f: Loose) => `"${f.key === field.key ? 'choice' : f.key}" (${f.kind}${f.optional ? ', optional' : ''})`).join(', ')
      const shape = `{ ${fields.map((f: Loose) => `"${f.key === field.key ? 'choice' : f.key}": ${JSON.stringify(example(f))}`).join(', ')} }`
      return { error: `${built.errors.map((e) => (e.key && e.key !== field.key ? `this answer needs ${e.message.replace(/^Fill in /, '')} as well` : e.message)).join('; ')}. This question takes ${want}, for example ${shape}` }
    }
    return { facts: built.facts }
  }
  // A schedule choice may come with the amount in the same answer ("700 a week"): both apply to the record, or neither.
  if (others.length && !qid.startsWith('schedule')) return { error: 'send the choice on its own; other facts go with their own question' }
  if (qid.startsWith('card:')) {
    const card = (profile.pending ?? []).find((x: Loose) => x.id === qid.slice(5))
    if (!card) return { error: `no open card "${qid.slice(5)}"` }
    const opt = pick(card.options, choices[0].choice)
    const AMOUNT: Loose = { debts: 'value', accounts: 'balance', goals: 'target', spend: 'value', irregular: 'value', incomes: 'value', gameya: 'contribution' }
    const d = opt?.domain ?? card.domain
    if (opt?.data && AMOUNT[d] && !(opt.data[AMOUNT[d]] || opt.data.payment) && !choices[0].amount && !lookalikes(profile, d, opt.data, POLICY).some((a: Loose) => a.domain === d)) return { error: 'this answer needs the amount as well: add "amount"' }
    return opt ? { facts: [{ choice: opt.key, ...(choices[0].amount ? { amount: choices[0].amount } : {}), ...(choices[0].karat ? { karat: choices[0].karat } : {}), ...(choices[0].due ? { due: choices[0].due } : {}) }] } : { error: `"${choices[0].choice}" is not one of this card's answers: ${listOf(card.options)}` }
  }
  // Several options at once: upcoming events, what a remittance covers.
  const many = (opts: Loose) => {
    const keys: Loose = []
    for (const c of choices) for (const x of ([] as Loose[]).concat(c.choice)) { const o = pick(opts, x); if (!o) return { error: `"${x}" is not one of: ${listOf(opts)}` }; if (!keys.includes(o.key)) keys.push(o.key) }
    return { keys: keys.filter((k: Loose) => k !== 'none'), none: keys.includes('none') }
  }
  if (qid === 'events.coming') { const m = many(EVENT_OPTIONS); return m.error ? m : { facts: m.keys.length ? [{ domain: 'set', path: 'upcoming', data: m.keys }] : [] } }
  if (qid === 'debts.rank') { const r = rankIds(profile, facts); return r.error ? r : { facts: [{ domain: 'set', path: 'prefs.debtOrder', data: r.ids }] } }
  if (!target) return { error: 'the record this question is about is not on file' }
  if (qid.startsWith('schedule')) {
    const s = scheduleOf(choices[0])
    if (s.error) return s
    const rec = profile[target.domain].find((e: Loose) => e.id === target.id)
    if (others.some((o: Loose) => o.domain !== target.domain || !o.data || typeof o.data !== 'object')) return { error: 'the facts sent with a schedule must be about the same record' }
    const extra = Object.assign({}, ...others.map((o: Loose) => o.data))
    return { facts: [{ domain: target.domain, data: { ...(rec.cat ? { cat: rec.cat } : {}), ...(rec.label ? { label: rec.label } : {}), value: rec.value, ...extra, cadence: s.cadence } }] }
  }
  if (qid.startsWith('debt.standing:') || qid.startsWith('debt.security:')) {
    const opts = qid.startsWith('debt.security:') ? ['Yes, cheques or a trust receipt', 'No'].map((label, i) => ({ label, key: i ? 'no' : 'yes' })) : STANDING_OPTIONS.map((label, i) => ({ label, key: CONSEQUENCE[i] }))
    // Several may be true: signed cheques outrank losing the car or home.
    const picked: Loose = ([] as Loose[]).concat(choices[0].choice).map((x) => pick(opts, x))
    if (picked.some((x: Loose) => !x)) return { error: `"${choices[0].choice}" is not one of: ${listOf(opts)}` }
    const o = picked.find((x: Loose) => x.key === 'legal' || x.key === 'yes') ?? picked.find((x: Loose) => x.key === 'priority') ?? picked[0]
    const consequence = o.key === 'yes' ? 'legal' : o.key === 'no' ? null : o.key
    return { facts: consequence ? [{ domain: target.domain, data: { consequence } }] : [] }
  }
  if (qid.startsWith('support.covers:')) { const m = many(SUPPORT_OPTIONS); return m.error ? m : { facts: [{ domain: 'spend', data: { covers: m.keys } }] } }
  if (qid.startsWith('support.overlap:')) {
    const o = pick([{ key: 'extra', label: 'Extra, on top of what I send' }, { key: 'inside', label: 'Already paid out of what I send' }], choices[0].choice)
    if (!o) return { error: `"${choices[0].choice}" is not one of: 1 "Extra, on top of what I send", 2 "Already paid out of what I send"` }
    const support = (profile.spend ?? []).find((s: Loose) => s?.cat === 'family.support' && Array.isArray(s.covers))
    return { facts: o.key === 'inside' ? [{ domain: target.domain, data: { paidFrom: support?.label ?? support?.id ?? 'the money you send' } }] : [] }
  }
  if (qid.startsWith('saved.where:')) {
    const accs = (profile.accounts ?? []).map((a: Loose) => ({ key: a.id, label: a.label }))
    const o = pick(accs, choices[0].choice)
    return o ? { facts: [{ domain: target.domain, data: { heldIn: o.key } }] } : { error: `"${choices[0].choice}" is not one of your accounts: ${listOf(accs)}` }
  }
  return { error: 'this question is answered with facts, not a choice' }
}

/**
 * A later answer that adds detail to one record may show it is the same as another (v3: the trader's loan and the
 * "instalment" split from one sentence). Before that is left to stand, a "same as this one?" card is raised (A2, K4).
 */
function mergeCheck(before: Loose, next: Loose, target: Loose, policy: Loose) {
  if (!target || !FIELDS[target.domain] || target.domain === 'cards') return next
  const rec = (next[target.domain] ?? []).find((e: Loose) => e.id === target.id)
  const old = (before[target.domain] ?? []).find((e: Loose) => e.id === target.id)
  // Only when the answer gave the record an amount it lacked (a balance, a payment): before, it could not be compared.
  const AMOUNTS: Loose = ['value', 'balance', 'payment', 'target', 'contribution']
  if (!rec || !AMOUNTS.some((k: Loose) => rec[k] && !old?.[k])) return next
  const id = `merge.${target.id}`
  if ((next.pending ?? []).some((c: Loose) => c.id === id) || (next.answered ?? []).includes(`card:${id}`)) return next
  const others = { ...next, [target.domain]: next[target.domain].filter((e: Loose) => e.id !== target.id) }
  const alike = lookalikes(others, target.domain, rec, policy).filter((a: Loose) => a.domain === target.domain && !a.season)
  if (!alike.length) return next
  const other = alike[0].rec
  return {
    ...next,
    pending: [...(next.pending ?? []), {
      id, domain: target.domain, quote: null, certainty: null, checks: [], sameAs: [other.id], source: 'question', at: null,
      options: [
        { key: 'merge', label: `Same as "${labelOf(other)}": they are one, keep "${labelOf(rec)}"`, removes: { domain: target.domain, id: other.id } },
        { key: 'keep', label: 'Different: keep both', data: null },
      ],
    }],
  }
}

/**
 * Applies one answer to a question. Returns { profile, result, reason }: result 'applied', 'no_effect' (well formed,
 * nothing changed; the question stays open) or 'rejected' (with the reason; nothing changed). Never throws.
 */
export function answerChecked(profile: Loose, questionId: Loose, facts: Loose, meta: Loose = {}) {
  const policy = { ...POLICY, ...(meta.policy ?? {}) }
  const reject = (reason: Loose) => ({ profile, result: 'rejected', reason })
  try {
    if (typeof questionId !== 'string' || !questionId) return reject('an answer needs a question id')
    if (!Array.isArray(facts)) return reject('facts must be a list (empty for "none")')
    const target = questionTarget(profile, questionId)
    const ex = expandChoices(profile, questionId, facts, target)
    if (ex.error) return reject(ex.error)
    for (const f of ex.facts) { const err = f.choice !== undefined && questionId.startsWith('card:') ? null : checkFact(f, target); if (err) return reject(err) }
    // A slow month cannot be more than the usual amount: one of the two figures is wrong, so ask which.
    for (const f of ex.facts) {
      if (f.domain !== 'incomes' || !f.data?.low) continue
      const rec = target?.domain === 'incomes' ? profile.incomes.find((i: Loose) => i.id === target.id) : (profile.incomes ?? []).find((i: Loose) => i.label && i.label === f.data.label)
      const usual = f.data.value ?? rec?.value
      if (usual && f.data.low.cur === usual.cur && f.data.low.amt > usual.amt) return reject(`a slow month (${formatNumber(f.data.low.amt)}) cannot be more than the usual amount (${formatNumber(usual.amt)}): which figure is right?`)
    }
    if (ex.facts.length === 0 && facts.length > 0) {
      // A choice that adds nothing ("No, it is not backed by cheques") closes the question.
      const next = { ...profile, answered: [...new Set([...(profile.answered ?? []), questionId])] }
      return { profile: next, result: 'applied' }
    }
    // A question about a card answered with a debt fact (its payment, its rate) writes the card itself, so the figure
    // is never parked on a "same as" card that "Keep what I have" could drop (n5).
    if (target?.domain === 'cards') ex.facts = ex.facts.map((f: Loose) => (f?.domain === 'debts' && f.data && !f.remove ? { domain: 'cards', data: cardData(f.data) } : f))
    // A link to an account, goal or known cost may name it by id, its label or an alias (n4 item 9).
    const LINKS: Loose = [['heldIn', ['accounts']], ['accountId', ['accounts']], ['payoutTo', ['goals', 'irregular']]]
    ex.facts = ex.facts.map((f: Loose) => {
      if (!f?.data || typeof f.data !== 'object' || Array.isArray(f.data)) return f
      let data = f.data
      for (const [k, doms] of LINKS) {
        if (typeof data[k] !== 'string') continue
        const pool = doms.flatMap((d: Loose) => profile[d] ?? [])
        const hit = pool.find((r: Loose) => r?.id === data[k]) ?? pool.find((r: Loose) => [r?.label, ...(r?.aliases ?? [])].some((x) => x && norm(x) === norm(data[k])))
        if (hit) data = { ...data, [k]: hit.id }
      }
      return data === f.data ? f : { ...f, data }
    })
    let next = answerRaw(profile, questionId, ex.facts, meta)
    // "No one else" ends the "do you owe anyone else?" question for good.
    if (/^debts\.more:\d+$/.test(questionId) && facts.length === 0) next = { ...next, answered: [...new Set([...(next.answered ?? []), 'debts.more:no'])] }
    const strip = (p: Loose) => stable({ ...p, answered: null, provenance: null })
    // An explicit dismissal (a fact closing the question itself) is an effect even though no record changes.
    const closes = ex.facts.some((f: Loose) => f?.domain === 'answered' && f.data === questionId) && !(profile.answered ?? []).includes(questionId)
    if (facts.length > 0 && !closes && strip(next) === strip(profile)) return { profile, result: 'no_effect', reason: 'nothing on file changed; the question stays open' }
    next = mergeCheck(profile, next, target, policy)
    return { profile: next, result: 'applied' }
  } catch (e: Loose) {
    return reject(`could not be applied: ${e.message}`)
  }
}

/**
 * A batch of answers (n5). Applied in order and again after each answer, so an answer for a question that an earlier
 * answer in the same batch opens is accepted wherever it sits. An answer that still matches no open question is kept in
 * `profile.notApplied` with its figures (never lost) and tried first in the next batch. `meta.openOf(profile)` gives the
 * open question ids; `meta.applyOne(profile, answer)` may replace the per-answer check (the harness adds its own).
 */
export function answerBatch(profile: Loose, answers: Loose, meta: Loose = {}) {
  const openOf = meta.openOf
  const one = meta.applyOne ?? ((p: Loose, a: Loose) => answerChecked(p, a.q, a.facts, meta))
  const queue = [...(profile.notApplied ?? []).map((a: Loose) => ({ q: a.q, facts: a.facts, held: true })), ...answers]
  const results = queue.map((a) => ({ q: a?.q ?? null, ...(a?.held ? { from: 'kept' } : {}) }))
  let state = { ...profile }
  delete state.notApplied
  const waiting = new Set(queue.map((_, i) => i))
  for (let progress = true; progress;) {
    progress = false
    for (const i of [...waiting]) {
      const a = queue[i]
      if (!a || typeof a.q !== 'string' || !Array.isArray(a.facts)) { Object.assign(results[i], { result: 'rejected', reason: 'each answer is { q, facts }' }); waiting.delete(i); continue }
      if (a.q !== 'prefs' && !openOf(state).includes(a.q)) continue
      const out = one(state, a)
      waiting.delete(i)
      Object.assign(results[i], { result: out.result, ...(out.reason ? { reason: out.reason } : {}) })
      if (out.result === 'applied' || out.result === 'skipped') { state = out.profile ?? state; progress = true }
    }
  }
  const kept = [...waiting].map((i) => ({ q: queue[i].q, facts: queue[i].facts, why: 'not an open question yet: kept, and tried again with the next answers' }))
  for (const i of waiting) Object.assign(results[i], { result: 'held', reason: kept[0].why })
  if (kept.length) state = { ...state, notApplied: kept }
  return { profile: state, results }
}

/** The same, returning only the profile (unchanged when the answer is rejected or has no effect). */
/**
 * Answers a question from what the person typed into its fields (engine/fields.js): checks each value, builds the
 * facts and applies them through answerChecked. Same result, plus `errors: [{ key, message }]` when a value is refused.
 * `meta.question` is the question object (its options); `meta.asOf` the planning date for "after today" checks.
 */
export function answerFromFields(profile: Loose, questionId: Loose, values: Loose, meta: Loose = {}) {
  try {
    const q = meta.question ?? { id: questionId }
    const built = factsFromFields(q, profile, values, meta.asOf ?? meta.at ?? '2026-12-01')
    if (built.errors) return { profile, result: 'rejected', reason: built.errors.map((e) => e.message).join('; '), errors: built.errors }
    return answerChecked(profile, questionId, built.facts, meta)
  } catch (e: Loose) {
    return { profile, result: 'rejected', reason: `could not be applied: ${e.message}`, errors: [{ key: null, message: 'This answer could not be used' }] }
  }
}

export function answer(profile: Loose, questionId: Loose, facts: Loose, meta: Loose = {}) {
  return answerChecked(profile, questionId, facts, meta).profile
}
