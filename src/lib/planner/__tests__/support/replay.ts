// Replays a saved validation run through the current intake and engine, in memory (ported from simulation/replay.mjs;
// the saved runs are copied to __fixtures__/validation). The card rule is the harness's: reject a card with a red
// check, leave a "which one?" card with more than one option open, accept the rest. Saved answers are applied in order,
// each only if its question is open at that point, as the harness did; every answer that could not be applied is
// listed with the reason.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { buildPlan } from '../../engine/plan'
import { resolve, apply, answerChecked, RED_CHECKS } from '../../intake/resolve'
import { SNAPSHOT as SNAPSHOT_VALIDATION } from '../../__fixtures__/snapshot'
import type { Loose } from '../../types'

const ROOT = `${join(__dirname, '..', '..', '__fixtures__', 'validation')}/`
const AT = '2026-12-01'
const json = (p: Loose) => JSON.parse(readFileSync(p, 'utf8'))
const norm = (s: Loose) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

function sayOf(id: Loose) {
  const text = readFileSync(`${ROOT}people/${id}/say.md`, 'utf8')
  const m = /```[^\n]*\n([\s\S]*?)\n```/.exec(text)
  return { text: m ? m[1] : '', mode: /^Mode:\s*(\S+)/m.exec(text)?.[1] ?? 'typed' }
}

/** heldIn, accountId and payoutTo may name a record by its label, as in the harness. */
function linkIds(fact: Loose, state: Loose) {
  const data = fact.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fact
  const out = { ...fact, data: { ...data } }
  for (const [field, domains] of <Loose[]>[['heldIn', ['accounts']], ['accountId', ['accounts']], ['payoutTo', ['goals', 'irregular']]]) {
    if (data[field] == null) continue
    const pool = domains.flatMap((d: Loose) => state[d] ?? [])
    const hit = pool.find((r: Loose) => r.id === data[field]) ?? pool.find((r: Loose) => norm(r.label) === norm(data[field]))
    if (hit) out.data[field] = hit.id
  }
  return out
}

const quick = (state: Loose, snap: Loose) => buildPlan(state, snap, { sensitivity: false, options: false })

/**
 * { state, plan, cards, notApplied } for validation run `id/run`. `extra` answers ({ q, facts }) are applied after the
 * saved ones, by the same rule, for the truth-supplemented reading.
 */
export function replay(id: Loose, run: Loose, { extra = [], snap = SNAPSHOT_VALIDATION }: Loose = {}): Loose {
  const dir = `${ROOT}runs/${id}/${run}/`
  let state = json(`${ROOT}people/${id}/base.json`)
  const say = sayOf(id)
  const cards: Loose = []
  if (existsSync(`${dir}candidates.json`)) {
    const proposals: Loose = []
    const decisions: Loose = {}
    const all = json(`${dir}candidates.json`)
    const resolved = resolve(state, all, { utterance: say.text })
    for (const [k, c] of all.entries()) {
      const p = resolved[k]
      if (p.action === 'rejected') { cards.push({ id: c?.id ?? null, action: 'rejected', checks: [], decision: 'drop', reason: p.reason }); continue }
      const red = p.checks.filter((x: Loose) => RED_CHECKS.has(x))
      const decision = red.length ? 'reject' : p.action === 'clarify' ? (p.options.length === 1 ? { answer: p.options[0].key } : null) : 'accept'
      if (decision) decisions[c.id] = decision
      proposals.push(p)
      cards.push({ id: c.id, action: p.action, checks: p.checks, decision: decision ?? 'open' })
    }
    state = apply(state, proposals, decisions, { source: say.mode, at: AT, utterance: `${id}.u1` })
  }
  const files = readdirSync(dir).filter((f) => /^answers-\d+\.json$/.test(f)).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
  const saved = files.flatMap((f) => json(`${dir}${f}`).map((a: Loose) => ({ ...a, from: f })))
  const notApplied: Loose = []
  const results: Loose = []
  let crashes = 0
  for (const a of [...saved, ...extra.map((a: Loose) => ({ ...a, from: 'extra' }))]) {
    if (a.choice !== undefined && a.facts === undefined) { notApplied.push({ q: a.q, from: a.from, why: 'rejected: the choice was outside facts' }); results.push('rejected'); continue }
    const facts = Array.isArray(a.facts) ? a.facts : null
    const response = a.response ?? (facts?.length ? 'answered' : 'none')
    if (response === 'unknown' || response === 'declined') { notApplied.push({ q: a.q, from: a.from, why: response }); continue }
    let open
    try { open = quick(state, snap).questions.map((q) => q.id) } catch (e: Loose) { crashes++; notApplied.push({ q: a.q, from: a.from, why: `engine threw: ${e.message}` }); continue }
    if (!open.includes(a.q)) { notApplied.push({ q: a.q, from: a.from, why: 'not an open question in the new engine' }); continue }
    try {
      const out: Loose = answerChecked(state, a.q, facts ? facts.map((f: Loose) => linkIds(f, state)) : a.facts, { at: AT })
      results.push(out.result)
      if (out.result !== 'applied') notApplied.push({ q: a.q, from: a.from, why: `${out.result}: ${out.reason}` })
      else state = out.profile
    } catch (e: Loose) { crashes++; notApplied.push({ q: a.q, from: a.from, why: `threw: ${e.message}` }) }
  }
  let plan = null
  try { plan = buildPlan(state, snap, { sensitivity: false }) } catch (e: Loose) { crashes++ }
  return { state, plan, cards, notApplied, crashes, results }
}

// ---- the eight people: the counsellor's verdict and the previous engine's (document 19, section 4) ----
const E = (amt: Loose) => ({ amt, cur: 'EGP' })
const sp = (cat: Loose, value: Loose, cadence: Loose = { type: 'monthly' }, extra: Loose = {}) => ({ domain: 'spend', data: { cat, value, cadence, ...extra } })
const choose = (choice: Loose) => [{ choice }]
const rank = (ids: Loose) => [{ domain: 'set', path: 'prefs.debtOrder', data: ids }]
export const PEOPLE: Loose = {
  v1: { counsellor: 'covered by 8,351', before: 'covered (ok)', verdict: 'covered' },
  v2: { counsellor: 'short 1,950', before: 'short 1,650', verdict: 'short' },
  v3: { counsellor: 'short 1,668', before: 'covered: 2,372 free (needs_info)', verdict: 'short' },
  v4: { counsellor: 'covered by 2,730 AED', before: 'covered (needs_info)', verdict: 'covered' },
  v5: { counsellor: 'covered by 70', before: 'covered (ok)', verdict: 'covered' },
  v6: { counsellor: 'covered by 400; short 4,958 on 15 Jan', before: 'short 65,117', verdict: 'covered' },
  v7: { counsellor: 'short 3,950; cash runs out about 26 Dec', before: 'short 21,483; gap 10 Jan', verdict: 'short' },
  v8: { counsellor: 'short 10,280; savings last to about end of March', before: 'short 7,450; no run-out date', verdict: 'short' },
}

/**
 * Answers to the questions only the new engine asks, taken from each person's validation/people/<id>/truth.md. Used for
 * the second, labelled reading only; the headline reading uses the saved inputs alone.
 */
export const TRUTH_ANSWERS: Loose = {
  // truth.md: the bonus, the salary account and the Umrah account are the ones already entered, and so is the licence; fuel, groceries,
  // utilities and subscriptions are monthly.
  v1: [
    { q: 'card:c2', facts: choose('update') }, { q: 'card:c18', facts: choose('update') }, { q: 'card:c19', facts: choose('update') },
    // The car licence answer is the 9,500 licence-and-insurance bill already given in the message.
    { q: 'card:car.car_licence.0', facts: choose('update') },
  ],
  // The day work, the support and the brother's money are the three incomes already entered; lessons, nursery and
  // food are monthly.
  v2: [
    { q: 'card:c3', facts: choose('update:inc.irregular') }, { q: 'card:c4', facts: choose('update:inc.support') }, { q: 'card:c5', facts: choose('update:inc.brother') },
    { q: 'income.low:inc.support', facts: [{ domain: 'incomes', data: { low: E(0) } }] },
    { q: 'schedule:spend.c10', facts: [sp('food.groceries', E(3000), { type: 'monthly' }, { label: 'Food' })] },
  ],
  // The 1,800 is the weekly pay already entered; the food is the groceries he gave weekly; rent is monthly; the "instalment" is the
  // trader's loan, and the cheques come first ("would never miss a cheque instalment").
  v3: [
    { q: 'card:c1', facts: choose('update') }, { q: 'card:c6', facts: choose('groceries') }, { q: 'card:c6.same', facts: choose('keep') },
    { q: 'schedule:spend.c2', facts: [sp('housing.rent', E(2200))] },
    { q: 'debts.rank', facts: rank(['debts.c5', 'debts.c4']) },
  ],
  // The savings account in the message is the Dubai savings already entered (truth.md).
  // ... and the credit card is paid in full, limit 10,000 AED.
  v4: [{ q: 'fix:accounts.c8:invalid', facts: [{ domain: 'accounts', remove: true }] }, { q: 'card.balance:card.credit', facts: [{ domain: 'cards', data: { balance: { amt: 0, cur: 'AED' }, limit: { amt: 10000, cur: 'AED' } } }] }],
  // The gold is borrowed from his uncle, the debt already entered; food, electricity and medicine are monthly.
  v5: [
    { q: 'card:c4', facts: choose('borrowed') }, { q: 'card:c4.same', facts: choose('update') },
    // The electricity bill asked later is inside the 4,000 bundle (truth: electricity and water 300 are part of it).
    { q: 'card:utilities.bills.0', facts: choose('keep') },
    { q: 'schedule:spend.c3', facts: [sp('food.groceries', E(4000), { type: 'monthly' }, { label: 'Food, electricity and medicine' })] },
  ],
  // The account is the main account; groceries, fuel and subscriptions are monthly; the school line is next year's
  // first term, 27,500 due on 10 September (the second term of this year is already its own record).
  v6: [
    { q: 'card:c12', facts: choose('update') },
    { q: 'schedule:spend.c8', facts: [sp('education.school', E(27500), { type: 'annual', month: 9, day: 10 }, { label: 'School fees' })] },
  ],
  // Rents, food and lessons are monthly. The months of the season are the months themselves, so a "slow month" for
  // January to March is that month's own amount. The 150,000 is the season already entered month by month: removed.
  v7: [
    { q: 'schedule:spend.c6', facts: [sp('food.groceries', E(5000))] },
    { q: 'income.low:inc.seasonal.01', facts: [{ domain: 'incomes', data: { label: 'Shop income Jan', low: E(2000) } }] },
    { q: 'income.low:inc.seasonal.02', facts: [{ domain: 'incomes', data: { label: 'Shop income Feb', low: E(30000) } }] },
    { q: 'income.low:inc.seasonal.03', facts: [{ domain: 'incomes', data: { label: 'Shop income Mar', low: E(80000) } }] },
    { q: 'card:c1', facts: choose('keep') },
  ],
  // "Would never skip the gam'eya", "would clear the card first"; the certificate pays 60,500 on 10 February.
  v8: [
    { q: 'debts.rank', facts: rank(['gameya.gameya.any.0', 'debts.debts.any.0', 'debts.debts.any.1', 'spend.support.family.0']) },
    { q: 'account.matures:acc.certificate', facts: [{ domain: 'accounts', data: { label: 'Certificate', maturesOn: '2027-02-10', maturityValue: E(60500) } }] },
  ],
}

const money = (minor: Loose) => Math.round(minor / 100).toLocaleString('en-US')
export function readingOf(plan: Loose) {
  const v = plan.verdict
  const word = plan.status === 'shortfall' ? `short ${money(plan.alloc.shortfall)}` : plan.status === 'needs_info' ? `needs information (${v.heldOut.length} held out)` : `covered${plan.alloc.free ? `, ${money(plan.alloc.free)} free` : ''}`
  const dates = [v.cashShortOn ? `cash short ${v.cashShortOn}` : null, v.runsOutOn ? `runs out ${v.runsOutOn}` : null].filter(Boolean).join('; ')
  // D39: covered in a usual month but short on needs in a slow month is not covered.
  const lean = v.lean?.shortOnNeeds > 0 ? `slow month short ${money(v.lean.shortOnNeeds)}` : null
  // n6: a month that does not fit as the person lives (lifestyle as lived not funded) reads as short.
  const verdict = plan.status === 'shortfall' ? 'short' : plan.status === 'needs_info' ? null : v.covered === false || v.fits === false ? 'short' : 'covered'
  return { text: `${word}${lean ? `; ${lean}` : ''}${dates ? `; ${dates}` : ''}`, verdict }
}

