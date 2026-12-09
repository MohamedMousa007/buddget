// S2: the check-n6.mjs tests S1 deferred (they need intake, the adapter or the validation people).
import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp } from './support/modules'
import { brokenTexts, rawKeys } from './support/texts'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }
import { cardsResolve, edgeStates } from './support/cards'
const E = (amt: Loose, cur = 'EGP') => ({ amt, cur })
const conf: Loose = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const DONE: Loose = ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any', 'debts.any', 'gameya.any', 'stock.any', 'utilities.bills', 'debts.more:no']
const RAW_KEY = /\b[a-z]+\.[a-z_]+[a-z]\b|\b[a-z]+_[a-z_]+\b/
  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const R = await imp('./intake/resolve.js')
  const A = await imp('./intake/answers.js')
  const quick = (p: Loose, opts: Loose = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra: Loose = {}) => ({
    id: 'n', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(30000), cadence: monthly(25), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(20000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }],
    answered: [...DONE],
    ...extra,
  })

  await test('N6-1', 'another payment of a yearly cost held as spending keeps its category; every option of every card resolves before it is offered', async () => {
    const p = person({ spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'spend.c5', cat: 'education.school', label: 'School fees', value: E(45000), cadence: { type: 'annual', month: 9 }, prov: conf }] })
    const [c] = R.resolve(p, [{ id: 'c6', domain: 'irregular', data: { cat: 'education.school', label: 'School second term', value: E(24000), due: '2027-01-15' }, quote: 'the second term is 24,000 due on January 15th', certainty: 'explicit' }], { utterance: 'the second term is 24,000 due on January 15th' })
    const held = R.apply(p, [c], {}, {})
    const out = A.answerChecked(held, 'card:c6', [{ choice: 'Another payment of "School fees": one cost paid more than once a year' }])
    ok(out.result === 'applied' && !quick(out.profile).warnings.some((w: Loose) => w.drops), `${out.result} ${quick(out.profile).warnings.map((w: Loose) => w.detail).join('; ')}`)
    await cardsResolve(held, ok, 'n6 school')
  })

  await test('N6-2', 'no option label, question text or sentence shows a raw category key', async () => {
    const p = person({ spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'ins', cat: 'transport.car_insurance', value: E(3000), cadence: monthly(), prov: conf }], cards: [{ id: 'k', label: 'Card', type: 'credit', balance: E(1000), prov: conf }], answered: DONE })
    const [c] = R.resolve(p, [{ id: 'c1', domain: 'spend', data: { cat: 'transport.car_insurance', value: E(3500), cadence: monthly() }, quote: 'car insurance is 3,500 a month', certainty: 'explicit' }], { utterance: 'car insurance is 3,500 a month' })
    const st = R.apply(p, [c], {}, {})
    const bad = await rawKeys(quick(st), st)
    ok(bad.length === 0, bad.join(' | '))
  })

  await test('N6-3', 'the headline says when everyday spending as lived does not fit, and `fits` answers one question', async () => {
    const p = person({ spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(20000), cadence: monthly(1), prov: conf }, { id: 'out', cat: 'food.eating_out', label: 'Eating out', value: E(12000), cadence: monthly(), prov: conf }] })
    const plan = quick(p)
    const v = plan.verdict
    ok(plan.status !== 'shortfall' && v.covered === true && v.livingShort > 0 && v.fits === false, JSON.stringify({ s: plan.status, c: v.covered, l: v.livingShort, f: v.fits }))
    ok(v.livingText?.text === `What you must pay is covered. Your everyday spending as you live now is ${(await imp('./engine/money.js')).fmt(v.livingShort, 'EGP')} more than what is left.` && v.livingText.strings?.key, JSON.stringify(v.livingText))
    const fine = quick(person())
    ok(fine.verdict.livingShort === 0 && fine.verdict.fits === true && !fine.verdict.livingText, 'fits when it does')
    const { readingOf } = await imp('./replay.mjs')
    ok(readingOf(plan).verdict === 'short', 'the comparison reads it as short')
  })

  await test('N6-4', 'the removed-card question, the support-overlap question and the missing-card warning name things, never null, an id or a key', async () => {
    const { brokenTexts } = await imp('./check-n2.mjs')
    const st = await edgeStates(person())
    const q = quick(st.removed).questions.find((x: Loose) => x.id === 'card:removed.cards.k7')
    ok(q && q.ask === 'What should happen to what this card carries?', JSON.stringify(q?.ask))
    const named = await edgeStates(person())
    const o = quick(st.overlap).questions.find((x: Loose) => x.id === 'support.overlap:spend.rent0')
    ok(o && /^Rent is listed, and Family support pays/.test(o.ask), JSON.stringify(o?.ask))
    const w = quick(st.gone).warnings.find((x: Loose) => x.code === 'card_missing')
    ok(w && w.what === '"Car insurance"', JSON.stringify(w))
    for (const [k, p] of Object.entries(named)) {
      const plan = quick(p)
      const bad = [...await brokenTexts(plan, p), ...await rawKeys(plan, p)]
      ok(bad.length === 0, `${k}: ${bad.join(' | ')}`)
    }
  })
