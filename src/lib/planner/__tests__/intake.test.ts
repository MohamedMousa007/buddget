// S2: the check.mjs tests S1 deferred because they need intake, the validation replays or the store adapter.
// R-39 (renders the prototype page; the production page is S7) and B13 (reads CHANGES.md, not in the repo) are not ported.
import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp, SNAPSHOT, SNAPSHOT_V } from './support/modules'
import { buildPlan, statusOf, pricesUpdated } from '../engine/plan'
import { SCENARIOS, MUST } from '../engine/allocate'
import { fmt, stable, hash, toMinor, convert } from '../money'
import { POLICY, POLICY_BASIS } from '../policy'
import { LEVELS } from '../engine/readiness'
import { REFERENCE } from '../reference'
import { PERSONAS, stages } from '../__fixtures__/personaData'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }


const shuffle = (xs: Loose) => [...(xs ?? [])].reverse()
const E = (amt: Loose): Loose => ({ amt, cur: 'EGP' })
const conf: Loose = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const line = (plan: Loose, id: Loose) => plan.alloc.lines.find((l: Loose) => l.id === id)
const part = (plan: Loose, id: Loose) => plan.alloc.parts.find((p: Loose) => p.id === id)
const S2: Loose = (id: Loose) => structuredClone(stages(PERSONAS.find((p: Loose) => p.id === id)).s2)
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const base = (): Loose => ({
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(20000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'savings.rate'],
  spend: [], debts: [], goals: [], irregular: [],
})
const quick: Loose = (p: Loose, opts: Loose = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })

// Invariants that must hold for any plan. Used on the personas and on the random profiles.
import * as R from '../intake/resolve'
import { wordNumbersIn } from '../intake/numbers'
import { replay, TRUTH_ANSWERS, PEOPLE, readingOf } from './support/replay'
const { resolve, apply, answer, answerChecked, answerFromFields, guard, labelLikeness, scheduleWordsIn }: Loose = R
import { fromStore } from '../profile/fromStore'
import { AT } from '../__fixtures__/appRecords'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const VALIDATION = join(__dirname, '..', '__fixtures__', 'validation')
/** The prototype's fromApp: the store-shaped records plus the builder's own state. */
const fromApp = (app: Loose): Loose => fromStore(app, { at: AT, builder: app.builder })

// ---------------------------------------------------------------- Part 2: regressions from document 17

test('R-05', 'a new fact never overwrites a different record (P19, P4b)', () => {
  const prof = { spend: [{ id: 's1', cat: 'family.support', value: E(3000), label: 'Mother', cadence: monthly() }, { id: 's2', cat: 'food.groceries', value: E(4000), cadence: monthly() }], debts: [{ id: 'd1', creditor: 'CIB', kind: 'bank_loan', label: 'Car loan', value: E(90000), payment: E(3000) }] }
  const utterance = 'I give my sister 1000 pounds a month. There is another CIB loan of 40000 pounds. Groceries are 5000 pounds a month.'
  const props = resolve(prof, [
    { id: 'n1', domain: 'spend', data: { cat: 'family.support', label: 'Sister', value: E(1000), cadence: monthly() }, quote: 'I give my sister 1000 pounds a month', certainty: 'explicit' },
    { id: 'n2', domain: 'debts', data: { creditor: 'Other bank', kind: 'store', label: 'Personal loan', value: E(40000) }, quote: 'another CIB loan of 40000 pounds', certainty: 'explicit' },
    { id: 'n3', domain: 'spend', data: { cat: 'food.groceries', value: E(5000), cadence: monthly() }, quote: 'Groceries are 5000 pounds a month', certainty: 'explicit' },
  ], { utterance })
  ok(props[0].action === 'create' && props[1].action === 'create', 'a different label and kind creates a new record')
  ok(props[2].action === 'clarify' && props[2].options.map((o: Loose) => o.key).join() === 'keep,update,add,none', 'same key, no labels, different amount asks (n4 order: keep first, a way out last)')
  const acc = apply(prof, props, { n3: { answer: 'add' } }, { at: 'x' })
  ok(acc.spend.length === 4 && acc.spend.find((s: Loose) => s.id === 's1').value.amt === 3000 && acc.debts.length === 2, 'accepting keeps both records')
  const upd = apply(prof, props, { n1: 'reject', n2: 'reject', n3: { answer: 'update' } }, { at: 'x' })
  ok(upd.spend.find((s: Loose) => s.id === 's2').value.amt === 5000 && upd.spend.length === 2 && upd.debts.length === 1, 'update changes only the chosen record')
  const g = answer(prof, 'debt.apr:d1', [{ domain: 'debts', data: { creditor: 'CIB', kind: 'bank_loan', apr: 22 } }], { at: 'x' })
  ok(g.debts.length === 1 && g.debts[0].apr === 22 && g.debts[0].prov.status === 'confirmed', 'a guided answer updates the record its question is about')
})

test('R-06', 'the extraction guard, as a table (P19), with spoken numbers read back (B9)', () => {
  const run = (quote: Loose, data: Loose, extra: Loose = {}) => resolve({}, [{ id: 'c', domain: 'spend', data: { cat: 'housing.rent', cadence: monthly(), ...data }, quote, ...extra }], { utterance: extra.utterance ?? quote })[0].checks
  const cases = [
    ['I pay 50 to the bank every month', { value: E(50000) }, ['amount_not_in_quote']],
    ['about 3 a week on transport', { value: E(3000) }, ['amount_not_in_quote', 'schedule_mismatch']],
    ['rent is 7 thousand a month', { value: E(7) }, ['amount_not_in_quote']],
    ['rent is 7 thousand a month', { value: E(7000) }, [], ['amount_not_in_quote']],
    ['the flat is 2.5 million', { value: E(2500000) }, [], ['amount_not_in_quote']],
    ['the flat is 2.5 million', { value: E(2.5) }, ['amount_not_in_quote']],
    ['rent 7500 and internet 400', { value: E(400) }, ['check_which_number']],
    ['I have rented here since 2019', { value: E(2019) }, ['amount_not_in_quote']],
    ['I make 1200 dollars a month', { value: E(1200) }, ['currency_mismatch']],
    ['I make 1200 dollars a month', { value: { amt: 1200, cur: 'USD' } }, [], ['currency_mismatch', 'currency_assumed']],
    ['rent 7500', { value: E(7500) }, ['currency_assumed', 'schedule_not_said']],
    ['الإيجار عشرة آلاف', { value: E(10000) }, ['needs_readback'], ['amount_not_in_quote']],
    ['الإيجار عشرة آلاف', { value: E(1000) }, ['amount_not_in_quote']],
    ['الشقة ٢٫٥ مليون', { value: E(2) }, ['amount_not_in_quote']],
    ['الشقة ٢٫٥ مليون', { value: E(2500000) }, [], ['amount_not_in_quote']],
    ['rent ۷۵۰۰', { value: E(7500) }, [], ['amount_not_in_quote']],
    ['rent 7.500', { value: E(7500) }, [], ['amount_not_in_quote']],
    ['rent 50k', { value: E(50000) }, [], ['amount_not_in_quote']],
    ['rent 7500', { value: E(7500) }, ['quote_not_in_text'], [], { utterance: 'my rent is 6000' }],
    [null, { value: E(999999) }, ['quote_not_in_text']],
  ]
  for (const [quote, data, want, not = [], extra] of cases as Loose[]) {
    const got = run(quote, data, extra)
    for (const k of want) ok(got.includes(k), `"${quote}" with ${JSON.stringify(data.value)} must flag ${k}, got [${got}]`)
    for (const k of not) ok(!got.includes(k), `"${quote}" with ${JSON.stringify(data.value)} must not flag ${k}, got [${got}]`)
  }
  const g = (q: Loose, d: Loose) => resolve({}, [{ id: 'x', domain: d.domain, data: d.data, quote: q }], { utterance: q })[0].checks
  ok(g('عربية بقسط ٤٢٠٠ لسه عليها ١٨ شهر', { domain: 'debts', data: { label: 'Car', creditor: 'X', kind: 'installment', payment: E(18), remaining: 4200 } }).includes('amount_not_in_quote'), 'swapped payment and months are flagged')
  ok(g('عربية بقسط ٤٢٠٠ لسه عليها ١٨ شهر', { domain: 'debts', data: { label: 'Car', creditor: 'X', kind: 'installment', payment: E(4200), remaining: 18, apr: 36 } }).includes('amount_not_in_quote'), 'an invented rate is flagged')
  ok(g('30 grams of 21 karat gold', { domain: 'accounts', data: { label: 'Gold', role: 'store', balance: { mg: 30000, purity: 999 } } }).includes('amount_not_in_quote'), 'a purity that does not match the karat is flagged')
  ok(g('30 grams of 21 karat gold', { domain: 'accounts', data: { label: 'Gold', role: 'store', balance: { mg: 30000, purity: 875 } } }).length === 0, '21 karat is 875')
  const opt = resolve({}, [{ id: 'o', domain: 'accounts', data: {}, quote: 'I have some savings', options: [{ key: 'a', data: { label: 'S', balance: E(80000) } }] }], { utterance: 'I have some savings' })[0].checks
  ok(opt.includes('amount_not_in_quote'), 'an amount inside the options is checked')
  const props = resolve({}, [{ id: 'r', domain: 'spend', data: { cat: 'housing.rent', value: E(10000), cadence: monthly() }, quote: 'الإيجار عشرة آلاف في الشهر' }], { utterance: 'الإيجار عشرة آلاف في الشهر' })
  ok(!apply({}, props, {}).spend && apply({}, props, { r: 'accept' }).spend.length === 1, 'a read-back card needs its own tap')
  const karim = PERSONAS.find((p: Loose) => p.id === 'karim')
  const tampered = karim.candidates.map((c: Loose) => (c.id === 'k8' ? { ...c, data: { ...c.data, value: E(54000) } } : c))
  ok(resolve(karim.base, tampered, { utterance: karim.narrative.text }).find((p: Loose) => p.id === 'k8').checks.includes('amount_not_in_quote'), 'a tampered amount is flagged')
  for (const p of PERSONAS) ok(stages(p).proposals.every((x: Loose) => !x.checks.some((k: Loose) => ['quote_not_in_text', 'amount_not_in_quote', 'currency_mismatch'].includes(k))), `${p.id}: a correct card was flagged red`)
})

// ---------------------------------------------------------------- Part 2b: document 21, rows A, B and K

test('A2', 'one thing, recorded once: a lookalike gets a "same as this one?" card on every path (K4)', () => {
  const prof = { incomes: [{ id: 'inc.weekly', label: 'Weekly pay', value: E(1800), cadence: { type: 'weekly', anchor: '2026-12-03' }, prov: conf }] }
  const [typed] = resolve(prof, [{ id: 'c1', domain: 'incomes', data: { label: 'Salary', value: E(1800) }, quote: 'بقبض 1800' }], { utterance: 'بقبض 1800' })
  ok(typed.action === 'clarify' && typed.sameAs.includes('inc.weekly'), 'the same amount under another label asks')
  const open = apply(prof, [typed], {}, { at: 'x' })
  ok(open.incomes.length === 1 && open.pending.length === 1, 'unanswered, it is kept pending, not written and not lost')
  const plan = quick({ ...base(), ...open, incomes: open.incomes.map((i: Loose) => ({ ...i, net: true, stability: 'fixed' })) })
  ok(plan.questions.some((q: Loose) => q.id === 'card:c1' && q.critical), 'and it is asked')
  const same = answer(open, 'card:c1', [{ choice: 'update' }], { at: 'x' })
  ok(same.incomes.length === 1 && !same.pending, 'answered "same", one income remains')
  // The guided path: a fix or follow-up answer that would add the same wage again (document 19, v3).
  const guided = answer(prof, 'income.any', [{ domain: 'incomes', data: { label: 'Salary', value: E(1800), cadence: { type: 'weekly', anchor: '2026-12-03' } } }], { at: 'x' })
  ok(guided.incomes.length === 1 && guided.pending?.length === 1, 'a guided answer that looks like a held record is a pending card, not a second income')
  // Across lists: a yearly bill already held as a known cost (document 19, v1 licence).
  const cross = resolve({ irregular: [{ id: 'ir', cat: 'transport.car_licence', label: 'Car licence', value: E(9500), due: '2027-01-10' }] }, [{ id: 'a', domain: 'spend', data: { cat: 'transport.car_licence', value: E(9500), cadence: { type: 'annual', month: 1 } }, quote: null }], { guided: true })[0]
  ok(cross.action === 'clarify' && cross.options.some((o: Loose) => o.replaces?.id === 'ir'), 'a spend line like a held known cost asks, and "same" replaces it')
  ok(labelLikeness('Account', 'Main account') === 1 && labelLikeness('Brother', 'Money from brother') === 1 && labelLikeness('Salary account', 'Umrah account') < POLICY.sameLabelLikeness, 'label likeness')
  ok(POLICY.sameLabelLikeness === 0.8 && POLICY.sameAmountBand === 0.1 && POLICY_BASIS.sameLabelLikeness.basis === 'choice', 'the K4 tolerances are product choices in policy')
  const t = stages(PERSONAS.find((x: Loose) => x.id === 'tamer'))
  ok(t.s1.incomes.length === 1 && quick(t.s2).n.incomeBasis === 2200000, 'Tamer said his salary twice; it is counted once')
})

test('B5', 'a schedule is never assumed: unsaid or contradicting schedules are held and asked', () => {
  const utterance = 'School is 45,000 a year. Groceries are around 6,500. Rent 4000 a month.'
  const cards = resolve({}, [
    { id: 's', domain: 'spend', data: { cat: 'education.school', value: E(45000) }, quote: 'School is 45,000 a year' },
    { id: 'g', domain: 'spend', data: { cat: 'food.groceries', value: E(6500), cadence: monthly() }, quote: 'Groceries are around 6,500' },
    { id: 'm', domain: 'spend', data: { cat: 'education.tutoring', value: E(4000), cadence: monthly() }, quote: 'Rent 4000 a month' },
    { id: 'y', domain: 'spend', data: { cat: 'household.supplies', value: E(45000), cadence: monthly() }, quote: 'School is 45,000 a year' },
  ], { utterance })
  ok(cards[1].checks.includes('schedule_not_said') && cards[3].checks.includes('schedule_mismatch') && !cards[2].checks.some((c: Loose) => c.startsWith('schedule')), 'the words are checked against the stored schedule')
  ok(scheduleWordsIn('في أحسن شهر باخد تلات تلاف').includes('monthly') && scheduleWordsIn('سنويا').includes('annual') && scheduleWordsIn('كل أسبوع').includes('weekly'), 'Arabic schedule words')
  const p = { ...base(), ...apply({}, cards, {}, { at: 'x' }) }
  const plan = quick(p)
  for (const id of ['spend.s', 'spend.g', 'spend.y']) ok(!line(plan, id) && !plan.n.irregular.some((x: Loose) => x.id === id) && plan.questions.some((q: Loose) => q.id === `schedule:${id}` && q.critical), `${id} is held out and its schedule asked`)
  ok(line(plan, 'spend.m') && plan.verdict.heldOut.length === 3 && plan.verdict.covered === null, 'a said schedule is planned; no covered headline while three are held')
  ok(plan.questions.find((q: Loose) => q.id === 'schedule:spend.y').ask.includes('a year'), 'the question repeats the word heard')
})

test('B9', 'Egyptian Arabic number words are parsed (table of 53 phrases); a spoken amount is read back', () => {
  const table = [
    ['واحد', 1], ['اتنين', 2], ['تلاتة', 3], ['أربعة', 4], ['خمسة', 5], ['ستة', 6], ['سبعة', 7], ['تمانية', 8], ['تسعة', 9], ['عشرة', 10],
    ['حداشر', 11], ['اتناشر', 12], ['خمستاشر', 15], ['عشرين', 20], ['خمسة وعشرين', 25], ['تلاتين', 30], ['خمسين', 50], ['تسعين', 90],
    ['مية', 100], ['ميت جنيه', 100], ['متين', 200], ['متين وخمسين', 250], ['تلتمية', 300], ['خمسميت', 500], ['تسعمية', 900],
    ['ألف', 1000], ['ألفين', 2000], ['تلات تلاف', 3000], ['عشرة آلاف', 10000], ['خمستاشر ألف', 15000], ['خمسة وعشرين ألف', 25000],
    ['مية وخمسين ألف', 150000], ['تلتمية ألف', 300000], ['مليون', 1e6], ['مليونين', 2e6], ['تلاتة مليون', 3e6],
    ['ألف ونص', 1500], ['ألف وربع', 1250], ['ألفين إلا ربع', 1750], ['نص مليون', 500000], ['ربع مليون', 250000], ['مليون ونص', 1500000],
    ['تلت مليون', 333333.33],
    // document 19, v2 (validation/people/v2/say.md)
    ['في أحسن شهر باخد تلات تلاف وفي أوحش شهر ألف', [3000, 1000]], ['ألف وخمسميت جنيه نفقة', 1500], ['درس يوسف خمسميت', 500], ['حضانة سلمى أربعميت وخمسين', 450],
    ['قسط الغسالة أربعميت وخمسين وفاضل عليه تمن شهور', [450, 8]], ['عليا جمعية أربعميت في الشهر', 400], ['والأكل حوالي تلات تلاف', 3000], ['بيبعتلي ألف جنيه كل شهر', 1000],
    ['يوسف عنده تسع سنين وسلمى خمس سنين', [9, 5]], ['تمن الغسالة غالي', []],
  ]
  ok(table.length >= 40, 'at least forty phrases')
  for (const [text, want] of table) {
    const got: Loose = wordNumbersIn(text).map((x: Loose) => x.value)
    const exp: Loose = Array.isArray(want) ? want : [want]
    ok(got.length === exp.length && got.every((v: Loose, i: Loose) => Math.abs(v - exp[i]) < 0.01), `"${text}" read as [${got}], expected [${exp}]`)
  }
  ok(wordNumbersIn('فاضل عليه تمن شهور')[0].unit === 'months', 'a month word after the number is a count of months')
  ok(guard({ domain: 'spend', data: { cat: 'family.childcare', value: E(450), cadence: monthly() }, quote: 'حضانة سلمى أربعميت وخمسين في الشهر' }, { utterance: 'حضانة سلمى أربعميت وخمسين في الشهر' }).join() === 'needs_readback,currency_assumed', 'read back, not rejected')
})

test('B10-replay', 'the costs the validation never asked about are asked in the replays (results/never-asked-r1.md)', () => {
  const want = { v1: ['personal.any'], v2: ['bills.other'], v3: ['transport.any'], v5: ['personal.any', 'health.any'], v7: ['transport.any'], v8: ['transport.any', 'bills.other', 'health.any'] }
  for (const [id, qs] of Object.entries(want)) {
    const r = replay(id, 'r1')
    const asked = r.plan.questions.map((q: Loose) => q.id)
    for (const q of qs) ok(asked.includes(q), `${id}: ${q} is asked`)
  }
})


// ---------------------------------------------------------------- Part 3: the seven deviations from the specification
// validation/results/RECALC.md: C2 (two rows, v1), C1b (three rows, v1 and v6), C3 (two rows, v7). Replayed from the
// saved r1 inputs, with the answers to the new questions taken from truth.md (replay.mjs TRUTH_ANSWERS).
const truth = Object.fromEntries(Object.keys(PEOPLE).map((id) => [id, replay(id, 'r1', { extra: TRUTH_ANSWERS[id] })]))
const saved = Object.fromEntries(Object.keys(PEOPLE).map((id) => [id, replay(id, 'r1')]))

test('DEV-1', 'v1 step 4: yearly zakat is asked in the commitments (owed) step, not moved to goals (C2)', () => {
  const p = truth.v1.plan
  const z = p.n.irregular.find((x: Loose) => x.cat === 'giving.zakat')
  ok(z && z.social === 'zakat' && part(p, `${z.id}#steady`)?.tier === 'owed' && part(p, `${z.id}#steady`).want > 0, 'zakat asks in the owed step')
})
test('DEV-2', 'v1 funded goals: zakat is funded before the Umrah goal takes the money (C2 knock-on)', () => {
  const p = truth.v1.plan
  const z = p.n.irregular.find((x: Loose) => x.cat === 'giving.zakat')
  ok(part(p, `${z.id}#steady`).funded === part(p, `${z.id}#steady`).want && !p.alloc.parts.some((x: Loose) => x.ref === z.id && x.tier === 'goals'), 'zakat is never in the goals step')
})
test('DEV-3', 'v1 fuller target includes the ongoing pace of yearly car costs (C1b)', () => {
  const p = truth.v1.plan
  ok(p.n.knownOngoing >= Math.round((791.67 + 666.67) * 100) - 2 && p.reserve.fullTarget === (p.n.essentialMonthly + p.n.knownOngoing) * p.reserve.months, 'licence and servicing pace in the target')
})
test('DEV-4', 'v6 fuller target includes car insurance 650 and servicing 500 a month (C1b)', () => {
  const p = truth.v6.plan
  ok(p.n.knownOngoing >= 115000 && p.reserve.fullTarget === (p.n.essentialMonthly + p.n.knownOngoing) * p.reserve.months, `ongoing pace ${p.n.knownOngoing}`)
})
test('DEV-5', 'v6 fuller monthly pace follows the corrected target (C1b knock-on)', () => {
  const r = truth.v6.plan.reserve
  ok(r.fullPace === Math.ceil(Math.max(0, r.fullTarget - Math.max(r.now, r.starterTarget)) / r.horizon), 'pace from the target')
})
test('DEV-6', 'v7 step 2: the trust-receipt debt keeps its legal standing and its place among debts (C3)', () => {
  const d = saved.v7.plan.n.debts.find((x: Loose) => x.id === 'debts.c8')
  ok(d && d.standing === 'legal' && d.legalRisk && saved.v7.plan.debts.perDebt.some((x: Loose) => x.id === 'debts.c8') && part(saved.v7.plan, 'debts.c8#min').tier === 'owed', 'a legal debt in the owed list')
})
test('DEV-7', 'v7 step 3: the one-off debt is no longer filed as a known cost (C3)', () => {
  ok(!saved.v7.plan.n.irregular.some((x: Loose) => x.id === 'debts.c8') && !saved.v7.plan.alloc.parts.some((x: Loose) => x.ref === 'debts.c8' && x.tier === 'known'), 'not in known costs')
})

// ---------------------------------------------------------------- Part 4: the validation's worst cases, replayed
test('VAL-v3', 'v3 r1: the wage is not doubled and the plan is not shown as covered', () => {
  const p = saved.v3.plan
  ok(p.n.incomeBasis === 780000 && p.n.incomes.length === 1, `income basis 7,800 (got ${p.n.incomeBasis / 100})`)
  ok(p.verdict.covered !== true && p.status !== 'ok' && p.alloc.free === 0 && p.alloc.mode === 'shortfall', 'not covered, no free money; the month is short even before the open card is answered')
  ok(p.status === 'needs_info', 'K2: an open "same as" card on an income could still add a wage, so the status is needs_info')
  ok(saved.v3.state.pending?.some((c: Loose) => c.id === 'c1') && saved.v3.notApplied.some((x: Loose) => x.q === 'fix:incomes.c1:invalid'), 'the second wage is a pending "same as" card; the old fix answer has nothing to fix')
  ok(truth.v3.plan.alloc.shortfall === 311833, 'with the card answered "same": short 3,118.33, as RECALC.md found without the duplicate')
})
for (const run of ['r1', 'r3']) {
  test(`VAL-v6-${run}`, `v6 ${run}: "45,000 a year" is not planned as monthly without a question`, () => {
    const r = replay('v6', run)
    const p = r.plan
    ok(!p.n.lines.some((l: Loose) => l.cat === 'education.school') && !p.alloc.lines.some((l: Loose) => l.want >= 4500000), 'no 45,000 monthly line')
    const school = (r.state.spend ?? []).find((s: Loose) => s.value?.amt === 45000)
    ok(school && p.questions.some((q: Loose) => q.id === `schedule:${school.id}` && q.critical && q.ask.includes('a year')), 'its schedule is asked, repeating "a year"')
    ok(p.verdict.covered === null || p.verdict.covered === true, 'never a 65,117 shortfall')
  })
}
test('VAL-v6-bill', 'v6: the second term due in January gives a cash-gap date, not a monthly shortfall of the whole bill', () => {
  const s = saved.v6.plan
  const term = s.n.irregular.find((x: Loose) => x.label === 'School second term')
  ok(part(s, `${term.id}#steady`).want === 200000 && part(s, `${term.id}#steady`).tier === 'known', 'the month carries 2,000 of the 24,000')
  const t = truth.v6.plan
  ok(t.alloc.mode === 'ok' && t.verdict.covered === true && t.cashflow.firstGapDate >= '2027-01-15' && t.cashflow.firstGapDate <= '2027-01-31', `covered, cash short in mid January (got ${t.cashflow.firstGapDate})`)
})
test('VAL-v7', 'v7: the trust receipt due in March is a must-pay set-aside (K6), and the ledger names the date cash runs out', () => {
  const s = saved.v7.plan
  ok(part(s, 'debts.c8#min').want === 2000000 && part(s, 'debts.c8#min').tier === 'owed' && s.alloc.mode === 'shortfall', 'K6: the trust receipt carries legal risk, so its set-aside is a must-pay before lifestyle and the month is short')
  const t = truth.v7.plan
  ok(t.cashflow.runsOutOn && t.cashflow.runsOutOn <= '2027-01-10', `cash runs out in December, before the old 10 January (got ${t.cashflow.runsOutOn})`)
  ok(!t.n.incomes.some((i: Loose) => i.id === 'incomes.c1'), 'the season said again as 150,000 is removed, not counted twice')
})
test('VAL-v8', 'v8: a date the money runs out is shown, and the certificate is not reserve', () => {
  const p = saved.v8.plan
  ok(p.cashflow.runsOutOn !== null && p.reserve.now === 0 && p.n.locked.some((x: Loose) => x.id === 'acc.certificate'), `runs out on ${p.cashflow.runsOutOn}; reserve 0`)
  ok(p.questions.some((q: Loose) => q.id === 'account.matures:acc.certificate'), 'its maturity is asked')
  ok(truth.v8.plan.reserve.fullDate !== null || truth.v8.plan.n.locked[0].maturesOn === '2027-02-10', 'with its date it counts from February')
})
test('VAL-v2', 'v2: the spoken amounts are read back, not rejected', () => {
  const spoken = saved.v2.cards.filter((c: Loose) => ['c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10'].includes(c.id))
  ok(spoken.length === 8 && spoken.every((c: Loose) => c.checks.includes('needs_readback') && !c.checks.some((k: Loose) => ['amount_not_in_quote', 'quote_not_in_text', 'currency_mismatch'].includes(k))), 'every spoken amount is read back and none is red')
  ok(spoken.filter((c: Loose) => c.decision === 'accept').length === 5 && spoken.filter((c: Loose) => c.decision === 'open').length === 3, 'five accepted; the three incomes like ones already held ask "same as this one?"')
})
test('VAL-table', 'the eight people against the counsellor: no wrong verdict on saved inputs; all eight match with the new questions answered', () => {
  for (const id of Object.keys(PEOPLE)) {
    const a = readingOf(saved[id].plan)
    ok(a.verdict === null || a.verdict === PEOPLE[id].verdict, `${id}: saved inputs give a wrong verdict (${a.text})`)
    ok(readingOf(truth[id].plan).verdict === PEOPLE[id].verdict, `${id}: with truth answers the verdict differs (${readingOf(truth[id].plan).text})`)
    ok(saved[id].notApplied.every((x: Loose) => x.why), `${id}: an answer was dropped without a reason`)
  }
})

// ---------------------------------------------------------------- Part 4b: the independent re-run (results/REVALIDATION.md, n1)
const n1 = Object.fromEntries(Object.keys(PEOPLE).map((id) => [id, replay(id, 'n1')]))
const n1file = (id: Loose, f: Loose) => JSON.parse(readFileSync(join(VALIDATION, 'runs', id, 'n1', f), 'utf8'))

test('N1-CRASH', 'the sixteen answers the engine threw on in n1 are each rejected with a reason or applied; none throws', () => {
  const crashed = [['v2', 'answers-3.json', 0], ['v3', 'answers-1.json', 6], ...[5, 6, 7, 8, 9, 10, 11].map((k) => ['v3', `answers-${k}.json`, 0]), ['v4', 'answers-1.json', 7], ['v4', 'answers-2.json', 0], ['v6', 'answers-1.json', 3], ['v6', 'answers-1.json', 6], ['v6', 'answers-1.json', 11], ['v8', 'answers-2.json', 0], ['v8', 'answers-3.json', 0]]
  ok(crashed.length === 16, 'the sixteen crashes of REVALIDATION.md section 3a')
  for (const [id, file, k] of crashed) {
    const a = n1file(id, file)[k]
    for (const state of [n1[id].state, JSON.parse(readFileSync(join(VALIDATION, 'people', String(id), 'base.json'), 'utf8'))]) {
      let out
      let threw: Loose = null
      try { out = answerChecked(state, a.q, a.facts, { at: '2026-12-01' }) } catch (e) { threw = e }
      ok(!threw && ['applied', 'no_effect', 'rejected'].includes(out.result) && (out.result === 'applied' || out.reason), `${id} ${file}#${k} ${a.q}: ${threw?.message ?? out.result}`)
      if (out.result !== 'applied') ok(stable(out.profile) === stable(state), `${id} ${file}#${k}: a refused answer changed nothing`)
    }
  }
  for (const id of Object.keys(PEOPLE)) ok(n1[id].crashes === 0 && n1[id].plan, `${id}: the n1 replay has no crash`)
})

test('N1-EFFECT', 'an answer with no effect is reported as such, never as applied; malformed ones are refused plainly', () => {
  const p = { ...base(), pending: [{ id: 'c1', domain: 'incomes', quote: 'x', checks: [], sameAs: ['inc'], options: [{ key: 'update', label: 'Same as "Salary": update it', data: { value: E(1) }, targetId: 'inc' }, { key: 'keep', label: 'Same as "Salary": keep what I have', data: null }, { key: 'add', label: 'A different one: add it', data: { label: 'X', value: E(1), cadence: monthly() }, create: true }] }] }
  ok(answerChecked(p, 'card:c1', [{ choice: 'Same as "Salary": keep what I have' }]).result === 'applied', 'the label shown on the card is accepted (v1 c18, v3 c1)')
  ok(answerChecked(p, 'card:c1', [{ choice: '2' }]).result === 'applied', 'so is its number')
  const bad = answerChecked(p, 'card:c1', [{ choice: 'owed' }])
  ok(bad.result === 'rejected' && bad.reason.includes('"keep"') && stable(bad.profile) === stable(p), 'an option that is not on the card is refused, naming the options (v5 "owed")')
  ok(answerChecked(p, 'subs.any', [{ choice: 'x' }]).result === 'rejected', 'a choice on a question that takes facts is refused')
  ok(answerChecked(p, 'debts.rank', [{ domain: 'set', path: 'debts.rank', data: ['a'] }]).result === 'rejected', 'a "set" on a record list is refused (v2 overwrote its debts)')
  ok(answerChecked(p, 'account.matures:acc', [{ domain: 'accounts', data: { matures: '2027-02-10' } }]).reason.includes('maturesOn'), 'an unknown field is refused with the field meant (v1 "matures")')
  const same = answerChecked(p, 'due:inc', [{ domain: 'incomes', data: { label: 'Salary' } }])
  ok(same.result === 'applied' || same.result === 'no_effect', 'repeating what is on file confirms it')
  const broken = buildPlan({ ...base(), debts: { order: ['a'] } }, SNAPSHOT, { sensitivity: false, options: false })
  ok(broken.warnings.some((w) => w.code === 'not_a_list') && broken.status === 'needs_info', 'a record list that is not a list is set aside and reported, not read')
  ok(n1.v3.results.filter((r: Loose) => r === 'no_effect').length === 5, 'v3: five repeated rankings are reported as no effect')
})

test('N1-RANK', 'ranking accepts what a person can see: labels as shown, ids, short ids and numbers', () => {
  const v8 = n1.v8.state
  // Since round 8 the credit card named in v8's debts answer is first asked against the card tapped at setup, so her
  // saved ranking names a debt not yet on file and is refused with the list; the labels rule is checked on v3 below.
  ok(v8.pending?.some((c: Loose) => c.sameAs?.includes('card.credit')), 'v8: the credit card she named is asked against the card tapped at setup')
  ok(n1.v3.state.prefs?.debtOrder?.[0] === 'debts.c5', 'v3: "c5" is the cheques to the trader')
  const r = answerChecked(n1.v3.state, 'debts.rank', [{ choice: ['Cheques to the trader payment (cheques or a trust receipt: legal risk)', 'debts.c3'] }])
  ok(r.result !== 'rejected', `the label with its legal-risk mark is accepted (${r.reason ?? r.result})`)
  ok(answerChecked(n1.v3.state, 'debts.rank', [{ choice: ['nobody'] }]).reason.includes('is not one of what you owe'), 'an unknown name is refused with the list')
})

test('N1-ASKED', 'the questions the testers said were never asked are asked in the n1 replays', () => {
  const asked = (id: Loose) => n1[id].plan.questions.map((q: Loose) => q.id)
  for (const id of ['v2', 'v5', 'v7']) ok(asked(id).some((q: Loose) => q.startsWith('debts.more:')) && asked(id).includes('owed.to.you'), `${id}: "do you owe anyone else?" and "does anyone owe you?"`)
  ok(!asked('v2').some((q: Loose) => q.startsWith('debt.security:')) && n1.v2.state.answered.some((x: Loose) => x.startsWith('debt.standing:')), 'v2: the washing-machine instalment already answered the standing question (which offers cheques), so it is not asked again')
  const sec = { ...base(), debts: [{ id: 'd', label: 'Car instalment', creditor: 'Dealer', kind: 'installment', value: E(9000), payment: E(900), consequence: 'priority', cadence: monthly(5), prov: conf }] }
  ok(quick(sec).questions.some((q: Loose) => q.id === 'debt.security:d'), 'a debt whose standing came without the question is asked about cheques or a trust receipt')
  ok(!quick({ ...sec, answered: [...sec.answered, 'debt.standing:d'] }).questions.some((q: Loose) => q.id === 'debt.security:d'), 'never after the standing question was answered')
  ok(asked('v7').includes('stock.any'), 'v7: the trader is asked about stock held for sale')
  ok(!asked('v7').some((q: Loose) => q === 'debt.security:debts.c7'), 'v7: the trust receipt already marked legal is not asked again')
  const more = buildPlan({ ...base(), debts: [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(1000), payment: E(100), consequence: 'standard', cadence: monthly(5), prov: conf }], answered: [...base().answered, 'debts.more:1'] }, SNAPSHOT, { sensitivity: false, options: false })
  ok(!more.questions.some((q) => q.id.startsWith('debts.more:')), 'answered "no", it is not asked again until another debt is added')
})

test('N1-SAME', 'the remaining duplicates are asked about: v3 instalment, v6 school, v7 season, v1 and v5 bundles', () => {
  ok(n1.v3.state.pending?.some((c: Loose) => c.id === 'merge.debts.c5' && c.options.some((o: Loose) => o.removes?.id === 'debts.c3')), 'v3: the payment added later makes the trader loan look like the "Instalment": asked, and "merge" removes it')
  ok(n1.v6.state.pending?.some((c: Loose) => c.id === 'c6' && c.sameAs.includes('spend.c5')), 'v6: "the second term" is compared with "45,000 a year" from the same message')
  ok(n1.v7.state.pending?.some((c: Loose) => c.id === 'c1' && c.options.map((o: Loose) => o.key).join() === 'keep,add,none'), 'v7: the season total is asked against the season held month by month (keep, add, and the way out)')
  ok(n1.v5.state.pending?.some((c: Loose) => c.options[0].key === 'keep' && c.options.some((o: Loose) => o.key === 'inside' && o.label.includes('Food, electricity and medicine'))), 'v5: electricity asked later is inside the bundle: keep, already inside, or separate, never written over it')
  ok(n1.v1.state.pending?.filter((c: Loose) => c.options.some((o: Loose) => o.key === 'inside' && o.label.includes('Utilities, internet and mobile'))).length === 2, 'v1: internet and mobile are inside the utilities bundle')
})

test('N1-v8', 'a certificate that matures inside the window pays into cash on its date', () => {
  const p = n1.v8.plan.cashflow
  ok(p.periods.some((x: Loose) => x.start === '2027-02-10' && x.maturities.some((m: Loose) => m.amount === 6050000)), 'v8: 60,500 arrives on 10 February')
  ok(p.runsOutOn === null || p.runsOutOn > '2027-06-01', `with it, the money lasts beyond the spring (runs out ${p.runsOutOn ?? 'not within a year'})`)
})

test('N1-v5', 'v5: 300 of the 330 came from the engine (a bills question over a bundle) and is fixed; 30 is the person\'s own estimate', () => {
  ok(n1.v5.plan.alloc.shortfall === 3000, `short 30 once the electricity bundle is asked (got ${n1.v5.plan.alloc.shortfall / 100})`)
})

// ---------------------------------------------------------------- Part 4c: last round (life events, remittances, earmarks)
const qv = (st: Loose) => buildPlan(st, SNAPSHOT_V, { sensitivity: false, options: false })

test('EVENTS', 'upcoming life events are asked once for everyone; each chosen gets its own follow-up (v3: a baby in April)', () => {
  ok(quick(base()).questions.some((q: Loose) => q.id === 'events.coming' && q.options.includes('None')), 'asked of everyone, with None')
  const none = answerChecked(base(), 'events.coming', [{ choice: 'None' }])
  ok(none.result === 'applied' && !quick(none.profile).questions.some((q: Loose) => q.id.startsWith('event')), '"None" closes it')
  const a = answerChecked(n1.v3.state, 'events.coming', [{ choice: ['A baby'] }])
  ok(a.result === 'applied' && qv(a.profile).questions.some((q) => q.id === 'event.details:baby' && q.critical), 'a baby: amount and date asked')
  const b = answerChecked(a.profile, 'event.details:baby', [{ domain: 'irregular', data: { cat: 'family.children', label: 'Baby: birth and first things', value: E(11000), due: '2027-04-05' } }])
  const x = qv(b.profile).n.irregular.find((i: Loose) => i.label.startsWith('Baby'))
  ok(b.result === 'applied' && x && x.essential && x.due === '2027-04-05' && !qv(b.profile).questions.some((q) => q.id.startsWith('event.')), 'it becomes a dated, essential known cost')
  ok(answerChecked(base(), 'events.coming', [{ choice: 'A holiday' }]).result === 'rejected', 'an event not offered is refused with the list')
})

test('SUPPORT', 'money sent to family that pays some bills: what it covers, and "are these the same money?" (v4)', () => {
  let st = n1.v4.state
  ok(qv(st).questions.some((q) => q.id === 'support.covers:spend.c4'), 'asked what the remittance covers')
  st = answerChecked(st, 'support.covers:spend.c4', [{ choice: ['Medicine or doctors', 'A loan or instalment'] }]).profile
  const ids = qv(st).questions.filter((q) => q.id.startsWith('support.overlap:')).map((q) => q.id).sort()
  ok(ids.join() === 'support.overlap:debts.c5,support.overlap:spend.health.any.0' && qv(st).questions.every((q) => !q.id.startsWith('support.overlap:') || q.critical), 'father\'s medicine and the loan instalment are each asked, critically')
  const owedBefore = qv(st).alloc.parts.filter((p) => MUST.has(p.tier)).reduce((a, p) => a + p.want, 0)
  const both = (line(qv(st), 'spend.health.any.0')?.want ?? 0) + (line(qv(st), 'debts.c5#min')?.want ?? 0)
  for (const id of ids) st = answerChecked(st, id, [{ choice: 'Already paid out of what I send' }]).profile
  const after = qv(st)
  ok(!line(after, 'spend.health.any.0') && after.n.debts.find((d: Loose) => d.id === 'debts.c5').paidFrom && !line(after, 'debts.c5#min'), 'both are counted once, inside the remittance')
  ok(both > 0 && owedBefore - after.alloc.parts.filter((p) => MUST.has(p.tier)).reduce((a, p) => a + p.want, 0) === both, 'the must-pay falls by exactly the medicine and the instalment')
})

test('EARMARK', 'savings put aside for a goal are asked about and earmarked (v4 wedding)', () => {
  const st = n1.v4.state
  const p = qv(st)
  ok(p.questions.some((q) => q.id === 'goal.earmark:goals.c7' && q.options.includes('Dubai savings')), 'asked, naming the savings accounts')
  const a = answerChecked(st, 'goal.earmark:goals.c7', [{ domain: 'goals', data: { saved: { amt: 24000, cur: 'AED' }, heldIn: 'acc.dubaisave' } }])
  const b = qv(a.profile)
  ok(a.result === 'applied' && b.reserve.now === p.reserve.now - 2400000 && b.goals[0].onTime && !p.goals[0].onTime, 'the 24,000 AED moves from the reserve to the wedding, which is now on time')
})

// ---------------------------------------------------------------- Part 4d: answering from typed fields
const synth = (f: Loose, k = 0) => f.kind === 'amount' ? String(1000 + 37 * k) : f.kind === 'day' ? 5 : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? 20 : f.kind === 'count' ? 3
  : f.kind === 'text' ? `Test ${k}` : f.kind === 'choice' ? (f.multi ? (f.ordered ? f.options : [f.options[0]]) : f.options[0])
  : f.kind === 'list' ? [Object.fromEntries(f.rows.map((r: Loose) => [r.key, synth(r, k)]))] : undefined
const KINDS = new Set(['amount', 'day', 'date', 'rate', 'count', 'text', 'choice', 'list', 'currency'])

test('FIELDS', 'every open question of every person at every stage can be answered from its fields, until none is left', () => {
  let answered = 0
  for (const persona of PERSONAS) {
    const st = stages(persona)
    for (const [stage, start] of [['s0', st.s0], ['s1', st.s1], ['s2', st.s2]]) {
      let state = structuredClone(start)
      let rounds = 0
      for (; rounds < 80; rounds++) {
        const plan = quick(state)
        const q = plan.questions[0]
        if (!q) break
        ok(Array.isArray(q.fields) && q.fields.length > 0 && q.fields.every((f: Loose) => KINDS.has(f.kind) && f.key && f.label && typeof f.optional === 'boolean'), `${persona.id}/${stage}: ${q.id} has no usable fields`)
        const values = Object.fromEntries(q.fields.map((f: Loose) => [f.key, synth(f, rounds)]))
        const out = answerFromFields(state, q.id, values, { question: q, at: '2026-12-01' })
        ok(out.result === 'applied', `${persona.id}/${stage}: ${q.id} from its fields: ${out.result} ${out.reason ?? ''}`)
        state = out.profile
        ok(!quick(state).questions.some((x: Loose) => x.id === q.id), `${persona.id}/${stage}: ${q.id} is still open after a valid answer`)
        answered++
      }
      ok(rounds <= 80, `${persona.id}/${stage}: questions never end`)
    }
  }
  ok(answered > 100, `answered ${answered} questions from fields`)
})

test('FIELDS-BAD', 'bad typed values are refused with a message per field; a blank form is refused, never a silent no effect', () => {
  const p = base(); p.debts = [{ id: 'd', label: 'Car loan', creditor: 'Bank', kind: 'bank_loan', value: E(9000), consequence: 'standard', prov: conf }]
  const q = quick(p).questions.find((x: Loose) => x.id === 'debt.payment:d')
  const r = answerFromFields(p, q.id, { amount: '12a0', day: 40 }, { question: q })
  ok(r.result === 'rejected' && r.errors.some((e: Loose) => e.key === 'amount' && e.message === 'Type the amount as a number') && r.errors.some((e: Loose) => e.key === 'day' && e.message.includes('1 to 31')) && stable(r.profile) === stable(p), 'letters in an amount and day 40 are refused, nothing changes')
  const g = { ...base(), goals: [{ id: 'g', label: 'Trip', target: E(5000), deadline: '2026-06-01', prov: conf }] }
  const gq = quick(g).questions.find((x: Loose) => x.id === 'goal.past:g')
  ok(answerFromFields(g, gq.id, { by: '2026-01-01' }, { question: gq }).errors[0].message === 'Choose a date after today', 'a past date where a future one is needed is refused')
  ok(answerFromFields(p, q.id, {}, { question: q }).errors[0].message === 'Fill in at least one, or choose None', 'a blank form is refused')
})

test('FIELDS-WHEN', 'a field that is not on screen (its `when` is not met) is dropped, so something typed before a change of mind cannot block the answer', () => {
  let seen = 0
  for (const persona of PERSONAS) for (const st of Object.values(stages(persona))) for (const q of quick(st).questions) {
    const dep = q.fields.filter((x: Loose) => x.when)
    const lead = dep.length && q.fields.find((x: Loose) => x.key === dep[0].when.key && x.kind === 'choice')
    const pick = lead && lead.options.map((o: Loose) => o.label ?? o).find((o: Loose) => dep.some((x: Loose) => !x.when.is.includes(o)))
    if (!pick) continue
    const hidden = dep.filter((x: Loose) => !x.when.is.includes(pick))
    seen++
    const r = answerFromFields(st, q.id, { [lead.key]: pick, ...Object.fromEntries(hidden.map((x: Loose) => [x.key, 'zzz'])) }, { question: q, at: '2026-12-01' })
    ok(!(r.errors ?? []).some((e: Loose) => hidden.some((x: Loose) => x.key === e.key)), `${q.id}: a hidden field's old value is not judged`)
  }
  ok(seen > 0, 'at least one question with a dependent field was exercised')
})

test('STANDING-MULTI', 'the standing question takes several answers, so cheques are never asked about twice (Karim car instalment)', () => {
  const k = stages(PERSONAS[0]).s1
  const q = quick(k).questions.find((x: Loose) => x.id === 'debt.standing:debts.k7')
  ok(q.fields[0].multi, 'a multiple choice')
  const out = answerFromFields(k, q.id, { choice: ['I could lose the car, the home or a service'] }, { question: q })
  ok(out.result === 'applied' && !quick(out.profile).questions.some((x: Loose) => x.id === 'debt.security:debts.k7'), 'answered once, the cheques question is not asked')
  const both = answerFromFields(k, q.id, { choice: ['I could lose the car, the home or a service', 'I signed cheques or a trust receipt for it'] }, { question: q })
  ok(both.profile.debts.find((d: Loose) => d.id === 'debts.k7').consequence === 'legal', 'both chosen: the cheques carry legal risk')
})


// The adapter (document 24, sections 2 and 3): app-shaped records to the engine's profile; rules 1 to 6 as a table.
const { STARTS, appFromProfile } = await import('../__fixtures__/appRecords')
const fromAppPlan = (app: Loose) => quick(fromApp(app).profile)
const tourApp = (status: Loose, extra: Loose = {}) => ({ ...structuredClone(STARTS.omar), ...extra, profile: { ...structuredClone(STARTS.omar.profile), financialProfile: { onboarding: { tour: { status }, ...(extra.onboarding ?? {}) }, ...(extra.fp ?? {}) } } })
const goalRec: Loose = { id: 'g1', name: 'Car', targetAmount: 90000, currency: 'EGP', targetDate: '2028-01-01', priority: 1 }
test('ADAPT-RULES', 'rules 1 to 6: a record beats a status; none closes only debts, savings, subscriptions and goals without a record; income none is irregular; skipped asks', () => {
  const qs = (app: Loose) => fromAppPlan(app).questions.map((q: Loose) => q.id)
  // Rule 1: a record beats a status.
  ok(!qs(tourApp({ goals: 'none' }, { goals: [goalRec] })).includes('goals.any') && fromAppPlan(tourApp({ goals: 'none' }, { goals: [goalRec] })).goals.length === 1, 'rule 1: a goal record with Goals "none" is planned, not closed')
  // Rule 2: none closes, without a record, only where none means none.
  for (const [topic, q] of [['debts', 'debts.any'], ['savings', 'savings.any'], ['subs', 'subs.any'], ['goals', 'goals.any']]) {
    ok(!qs(tourApp({ [topic]: 'none' })).includes(q), `rule 2: ${topic} none closes ${q}`)
    ok(qs(tourApp({ [topic]: 'skipped' })).includes(q), `rule 4: ${topic} skipped asks ${q}`)
    ok(qs(tourApp({})).includes(q), `rule 4: no status asks ${q}`)
  }
  ok(!qs(tourApp({ debts: 'none' })).includes('owed.to.you'), 'rule 2: Debts none also closes "does anyone owe you" (the stop covers money lent)')
  const lentOnly = tourApp({ debts: 'none' }, { debts: [{ id: 'l1', name: 'Sara', debtType: 'personal', direction: 'they_owe', currency: 'EGP', balance: 500 }] })
  ok(!qs(lentOnly).includes('debts.any'), 'rule 1: money lent is not a debt the person owes: Debts none still closes "do you owe anyone"')
  // Rule 3: income none is irregular income: the usual month becomes a varying income and the slow month is asked.
  const irr = fromAppPlan(tourApp({ income: 'none' }, { fp: { incomeStability: 'variable' }, onboarding: { incomeVaries: { kind: 'varies', average: 9000 } } }))
  ok(irr.n.incomes[0]?.varying && irr.questions.some((q: Loose) => q.id.startsWith('income.low:')), 'rule 3: income none with a usual month asks the slow month')
  ok(qs(tourApp({ income: 'none' })).includes('income.any'), 'rule 3: income none with no figure asks the usual month (income), it never means no income')
  // Rule 5: a done stop closes "anyone else"; a gap in a record is asked as that record's field.
  const a = fromAppPlan(STARTS.mohamed)
  ok(!a.questions.some((q: Loose) => q.id.startsWith('debts.more')), 'rule 5: Debts done closes "anyone else?"')
  ok(a.questions.some((q: Loose) => q.id === 'due:debt.valu'), 'rule 5: valU has no due day: asked as that debt\'s field')
  // Rule 1 again (start B): Savings "none" but a gold record: the gold is held and savings are not asked.
  const b = fromAppPlan(STARTS.rana)
  ok(!b.questions.some((q: Loose) => q.id === 'savings.any') && b.n.stores.some((x: Loose) => x.id === 'hold.gold'), 'rule 1: a gold record beats Savings "none"')
  // Free to spend is the balance less the pockets inside the account.
  ok(a.cashflow.opening === 2919900 && a.reserve.now === 1500000, `pockets: free to spend ${a.cashflow.opening}, safety net ${a.reserve.now}`)
  // The engine reads no app shape: nothing app-specific reaches its profile.
  ok(!/paymentMethods|incomeSources|savingsAccounts|financialProfile|budgetProfile/.test(JSON.stringify(fromApp(STARTS.mohamed).profile)), 'the engine profile holds no app field names')
})
test('ADAPT-ONE-PATH', 'every earlier person, converted to app records, gives the same plan back through the adapter (one path for everyone)', () => {
  const { resolve: rs, apply: ap } = { resolve, apply }
  for (const p of PERSONAS) {
    const start = structuredClone(p.base)
    const prof = p.candidates ? ap(start, rs(start, p.candidates, { utterance: p.narrative.text, planCur: start.planCur }), p.decisions ?? {}, { source: p.narrative.mode, at: '2026-12-01', utterance: `${p.id}.u1` }) : start
    const back = fromApp(appFromProfile(prof)).profile
    ok(quick(back).meta.inputHash === quick(prof).meta.inputHash, `${p.id}: the plan through the app records differs`)
  }
})
test('ACCEPT-A', 'start A (Mohamed, full tour) against the onboarding mockup: free to spend, Dahab a month, next payday, % known', () => {
  const plan = buildPlan(fromApp(STARTS.mohamed).profile, SNAPSHOT, { sensitivity: false })
  const free = plan.cashflow.opening
  const dahab = plan.goals.find((g) => g.id === 'goal.dahab')
  const nextPay = plan.cashflow.periods.find((x) => x.income > 0)?.start ?? null
  const snapped = STARTS.mohamed.incomeSources[0].nextPayday
  const k = plan.quality.known
  // The reason when "% known" goes down: after "I rent", bills become a part still missing, at its estimate.
  const rent = buildPlan({ ...fromApp(STARTS.mohamed).profile, housing: { status: 'rent' } }, SNAPSHOT, { sensitivity: false }).quality.known
  const had = new Set(k.lines.filter((l: Loose) => !l.known).map((l: Loose) => l.id))
  const fresh = rent.lines.find((l: Loose) => !l.known && !had.has(l.id))
  ok(free === 2919900, `free to spend ${free}`)
  // Expert review (c): the Dahab price question is unanswered and the trip is 7 months away, so it rises by default:
  // 2,298 a month (the mockup's 2,143 is the typed price, which "The price is fixed" still gives).
  ok(Math.round(dahab.needed / 100) === 2298, `Dahab ${dahab.needed}`)
  ok(k.percent !== null && k.percent < 100, '% known is a number below 100 at entry')
  // The app's payday model snaps the 25th (a Friday) to Thursday 24 December; the record's next payday is used as given.
  ok(nextPay === '2026-12-24' && nextPay === snapped, `payday: engine ${nextPay}, app ${snapped}`)
  // Nothing the tour recorded is asked again: only the record fields it left empty.
  const forbidden = /^(income\.any|income\.net|subs\.any|savings\.any|goals\.any|debts\.any|debts\.more|owed\.to\.you|goal\.earmark|goal\.details|account\.|card\.balance)/
  ok(!plan.questions.some((q) => forbidden.test(q.id)), `a tour topic asked again: ${plan.questions.map((q) => q.id).filter((x) => forbidden.test(x))}`)
})

// "I'm not sure, estimate it for me" puts Buddgy's estimate into the plan (engine/policy.js estimateFor): a share of the
// person's own usual income, by household size, from the country's survey shares; a fixed figure only with no income.
const { estimateFor }: Loose = await import('../policy')
const estBase = (extra: Loose = {}) => ({ ...base(), answered: base().answered.filter((x: Loose) => !['food.groceries', 'health.any'].includes(x)), ...extra })
const acceptEst = (p: Loose, qid: Loose) => {
  const plan = quick(p)
  const q = plan.questions.find((x: Loose) => x.id === qid)
  const est = estimateFor(q, p, plan)
  const amountKey = q.fields.find((f: Loose) => f.kind === 'amount' && !f.optional).key
  const r = answerFromFields(p, q.id, { [amountKey]: String(est.value.amt) }, { question: q, at: '2026-12-01', asOf: '2026-12-01', estimate: est.basis })
  return { plan, q, est, r, after: quick(r.profile) }
}
test('EST-2', 'an accepted estimate is in the plan\'s lines and totals, unknown in "% known" (which does not rise); a typed amount replaces it, one line', () => {
  const p = estBase()
  const { plan, est, r, after } = acceptEst(p, 'food.groceries')
  ok(r.result === 'applied', `applied (${r.reason})`)
  const food = after.alloc.lines.filter((l: Loose) => l.cat === 'food.groceries')
  ok(food.length === 1 && food[0].want === est.minor && food[0].tier === 'needs', `one food line at the estimate, in needs: ${JSON.stringify(food.map((l: Loose) => [l.want, l.tier]))}`)
  ok(food[0].prov.status === 'estimate' && food[0].prov.basis.by === 'share', 'its provenance is the estimate, with its basis')
  const needs = (x: Loose) => x.alloc.parts.filter((y: Loose) => y.tier === 'needs').reduce((s: Loose, y: Loose) => s + y.want, 0)
  ok(needs(after) - needs(plan) === est.minor, `needs grew by the estimate: ${needs(after) - needs(plan)} vs ${est.minor}`)
  ok(after.quality.known.lines.find((l: Loose) => l.id === food[0].id)?.known === false, 'unknown in % known')
  ok(after.quality.knownPercent <= plan.quality.knownPercent, `% known rose from an estimate: ${plan.quality.knownPercent} to ${after.quality.knownPercent}`)
  ok(after.quality.estimates.some((x: Loose) => x.id === food[0].id), 'listed with the estimates')
  const cq = after.questions.find((x: Loose) => x.id === `estimate.confirm:${food[0].id}`)
  ok(cq && cq.fields.length === 1 && cq.fields[0].kind === 'amount', 'the real amount is asked on the same record')
  const r2 = answerFromFields(r.profile, cq.id, { [cq.fields[0].key]: '3,100' }, { question: cq, at: '2026-12-01', asOf: '2026-12-01' })
  const real = quick(r2.profile)
  const food2 = real.alloc.lines.filter((l: Loose) => l.cat === 'food.groceries')
  ok(r2.result === 'applied' && food2.length === 1 && food2[0].want === 310000 && food2[0].prov.status !== 'estimate', `the typed amount replaces the estimate: ${JSON.stringify(food2.map((l: Loose) => [l.want, l.prov?.status]))}`)
  ok(!real.questions.some((x: Loose) => x.id.startsWith('estimate.confirm:')) && real.quality.knownPercent > after.quality.knownPercent, 'and % known rises once it is real')
  // Every family with an estimate: health, a car's fuel, the household allowance (fixed, no question it replaces).
  for (const [extra, qid] of [[{}, 'health.any'], [{ car: { owned: true, financed: false } }, 'car.fuel'], [{ household: { adults: 2, partner: { earns: false } } }, 'household.allowance']]) {
    const x = acceptEst(estBase(extra), qid)
    const out = (pl: Loose) => pl.alloc.lines.filter((l: Loose) => ['spend', 'known', 'debt_min', 'commitment'].includes(l.kind)).reduce((s: Loose, l: Loose) => s + l.want, 0)
    ok(x.r.result === 'applied' && out(x.after) - out(x.plan) === x.est.minor, `${qid}: outgo moved by ${out(x.after) - out(x.plan)}, estimate ${x.est.minor}`)
    ok(x.after.quality.knownPercent <= x.plan.quality.knownPercent, `${qid}: % known rose`)
  }
  // A car's fuel also closes "how do you get around" (transport.any): the estimate weighs at least that missing part.
  const car = acceptEst(estBase({ car: { owned: true, financed: false }, answered: estBase().answered.filter((x: Loose) => x !== 'transport.any') }), 'car.fuel')
  ok(car.plan.quality.known.lines.some((l: Loose) => l.missing === 'transport') && !car.after.quality.known.lines.some((l: Loose) => l.missing === 'transport'), 'the transport part was missing and the fuel closes it')
  ok(car.after.quality.known.unknown >= car.plan.quality.known.unknown && car.after.quality.knownPercent <= car.plan.quality.knownPercent, `fuel shrank the unknown: ${car.plan.quality.known.unknown} to ${car.after.quality.known.unknown}`)
})
test('EST-3', 'Mohamed: his food estimate, and his acceptance figures unchanged by accepting it', () => {
  const p = fromApp(STARTS.mohamed).profile
  const { est, after } = acceptEst(p, 'food.groceries')
  ok(est.value.amt === 4400 && est.basis.pct === 14 && est.basis.size === 1, `Mohamed's food estimate ${JSON.stringify(est)}`)
  ok(Math.round(after.goals.find((g: Loose) => g.id === 'goal.dahab').needed / 100) === 2298, 'Dahab unchanged')
  ok(after.cashflow.periods.find((x: Loose) => x.income > 0)?.start === '2026-12-24', 'next payday unchanged')
})

// ---- QA round 7 (logic and maths, 2026-12-09): one test per finding of qa/qa1-logic.md and the engine, intake and adapter findings of qa2 and qa4.
const { readNumber } = await import('../intake/typed')
const { reread } = await import('../intake/reread')
test('QA1-4', 'a number typed with both marks reads by the one written last: 1.234,56 is 1234.56, 1,234.56 is 1234.56, 1.234.567 is 1234567', () => {
  for (const [raw, want] of [['1.234,56', 1234.56], ['1,234.56', 1234.56], ['1.234.567', 1234567], ['1,234,567', 1234567], ['1234,56', 1234.56], ['12,5', 12.5], ['5.000,5', 5000.5], ['1.5', 1.5]]) ok(readNumber(raw) === want, `${raw} -> ${readNumber(raw)}`)
})
test('QA1-7-9', 'adapter: a yearly subscription is due in the month of its next billing date; an instalment paid weekly is planned at its monthly equivalent; a paused subscription costs nothing', () => {
  const app = { ...structuredClone(STARTS.mohamed), subscriptions: [
    { id: 's.y', name: 'Yearly', amount: 1200, currency: 'EGP', billingCycle: 'yearly', nextBillingDate: '2027-08-15', status: 'active' },
    { id: 's.p', name: 'Paused', amount: 99, currency: 'EGP', billingCycle: 'monthly', status: 'paused' }],
  debts: [{ id: 'd.w', name: 'Weekly', debtType: 'installment', direction: 'i_owe', currency: 'EGP', balance: 12000, installmentAmount: 1000, installmentFrequency: 'weekly' }] }
  const p = fromApp(app).profile
  ok(stable(p.spend.find((x: Loose) => x.id === 's.y').cadence) === stable({ type: 'annual', month: 8, day: 15 }), 'yearly cadence from the next billing date')
  ok(!p.spend.some((x: Loose) => x.id === 's.p'), 'paused subscription is left out')
  ok(p.debts.find((x: Loose) => x.id === 'd.w').payment.amt === 4333.33, `weekly 1,000 is ${p.debts.find((x: Loose) => x.id === 'd.w').payment.amt} a month`)
})
test('QA2-1', 'one sentence with several amounts: each is read with its own clause, its own quote and its own suggested part of life', () => {
  const f = reread({ oldText: '', newText: 'I pay rent 4000, electricity 500, groceries 3000 and I owe my brother 2000' }).found
  ok(f.length === 4 && f.map((x: Loose) => x.amount).join() === '4000,500,3000,2000', `${f.length} amounts`)
  ok(f.every((x: Loose) => x.quote.includes(String(x.amount)) && f.every((y: Loose) => y === x || !x.quote.includes(String(y.amount)))), 'every quote holds its own amount only')
  ok(f[0].suggest === 'housing.rent' && f[1].suggest === 'utilities.electricity' && f[2].suggest === 'food.groceries' && f[3].suggest === null, 'each amount suggests its own part of life, the debt none')
  ok(reread({ oldText: '', newText: 'Rent is EGP 4,000' }).found.length === 1 && reread({ oldText: '', newText: 'I pay rent, 4000' }).found[0].suggest === 'housing.rent', 'a thousands comma is not a cut; "rent, 4000" keeps its words')
})
test('QA2-7', 'the checklist never lists a part nobody asked about as "nothing here": it is still needed until a record or an answer closes it', () => {
  const omar = fromAppPlan(STARTS.omar).quality.checklist
  ok(omar.every((d: Loose) => d.status !== 'nothing'), omar.map((d: Loose) => `${d.id}:${d.status}`).join(' '))
  const said = quick({ ...base(), answered: [...base().answered, 'utilities.bills'] }).quality.checklist
  ok(said.find((d: Loose) => d.id === 'utilities').status === 'nothing', 'an explicit none still closes it')
})
test('QA4-30', 'the adapter reads the tour\'s onboarding.incomeVaries (kind and average); not_earning and supported close income with nothing coming in', () => {
  const vary = (iv: Loose) => fromApp(tourApp({ income: 'none' }, { onboarding: { incomeVaries: iv } })).profile
  const v = vary({ kind: 'varies', average: 9000 })
  ok(v.incomes?.[0]?.value.amt === 9000 && v.incomes[0].stability === 'variable', 'varies with an average becomes a varying income')
  ok(!vary({ kind: 'varies' }).incomes?.length && !vary({ kind: 'not_earning' }).incomes?.length && vary({ kind: 'supported' }).answered.includes('income.any'), 'no average: asked; not earning or supported: income closed')
})

test('QA7-R1', 'review: Arabic digits are not cut at a thousands comma; a joined "و" starts a new item only before a part of life (وكهرباء), never inside a word (وقود)', () => {
  const f = reread({ oldText: '', newText: 'إيجار ٤,٥٠٠ وكهرباء ٥٠٠' }).found
  ok(f.map((x: Loose) => x.amount).join() === '4500,500' && f[1].quote.includes('٥٠٠') && !f[0].quote.includes('كهرباء'), `${f.map((x: Loose) => `${x.amount}:${x.quote}`).join(' | ')}`)
  const g = reread({ oldText: '', newText: 'وقود ٣٠٠' }).found
  ok(g.length === 1 && g[0].amount === 300 && g[0].quote === 'وقود ٣٠٠', 'a word that starts with و is not cut')
})
test('QA7-R2', 'review: a weekly instalment keeps its balance (52 payments of 1,000 are about 52,000, not 52 months of 4,333)', () => {
  const app = { ...structuredClone(STARTS.mohamed), debts: [{ id: 'd.w', name: 'Weekly', debtType: 'installment', direction: 'i_owe', currency: 'EGP', installmentAmount: 1000, installmentFrequency: 'weekly', installmentCount: 52 }] }
  const d = fromApp(app).profile.debts.find((x: Loose) => x.id === 'd.w')
  const bal = d.payment.amt * d.remaining
  ok(d.remaining === 12 && Math.abs(bal - 52000) < 50, `${d.remaining} months of ${d.payment.amt} = ${bal}`)
})
