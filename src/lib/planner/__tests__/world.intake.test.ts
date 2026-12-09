// S2: the check-world.mjs tests S1 deferred (they need intake, the adapter or the validation people).
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp } from './support/modules'
import { brokenTexts, rawKeys } from './support/texts'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }



const E = (amt: Loose, cur: Loose = 'EGP'): Loose => ({ amt, cur })
const conf: Loose = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })


  const { buildPlan, pricesUpdated } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const { PERSONAS, stages } = await imp('./data/personas.js')
  const money = await imp('./engine/money.js')
  const quick = (p: Loose, snap = SNAPSHOT, opts: Loose = {}) => buildPlan(p, snap, { sensitivity: false, options: false, ...opts })
  const person = (cur: Loose, country: Loose, extra: Loose = {}) => ({
    id: 'w', country, planCur: cur, household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Salary', value: E(3000, cur), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(2500, cur), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(1200, cur), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', value: E(500, cur), cadence: monthly(), prov: conf }],
    answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any'],
    ...extra,
  })




  await test('LIST-CUR', 'each row of a list answer may carry its own currency', async () => {
    const { answerFromFields } = await imp('./intake/resolve.js')
    const p = person('EGP', 'EG')
    const q = quick(p).questions.find((x: Loose) => x.id === 'bills.other') ?? { id: 'utilities.bills' }
    const qq = q.id === 'bills.other' ? q : { id: 'utilities.bills' }
    const out = answerFromFields(p, qq.id, { bills: [{ name: 'Electricity', amount: '600' }, { name: 'Internet', amount: '20', cur: 'USD' }] }, { question: qq })
    ok(out.result === 'applied', out.reason)
    const s = out.profile.spend
    ok(s.some((x: Loose) => x.value.cur === 'EGP' && x.value.amt === 600) && s.some((x: Loose) => x.value.cur === 'USD' && x.value.amt === 20), 'one EGP row and one USD row')
    ok(answerFromFields(p, qq.id, { bills: [{ name: 'Internet', amount: '20', cur: 'usd dollars' }] }, { question: qq }).errors?.[0]?.message.includes('currency'), 'a currency that is not a code is refused')
  })



  await test('V9-11', 'the three new validation people build from their base files with the held rates', async () => {
    const { readFileSync } = await import('node:fs')
    const { SNAPSHOT_VALIDATION } = await imp('./validation/snapshot.js')
    for (const id of ['v9', 'v10', 'v11']) {
      const b = JSON.parse(readFileSync(join(__dirname, '..', '__fixtures__', 'validation', 'people', id, 'base.json'), 'utf8'))
      const plan = buildPlan(b, SNAPSHOT_VALIDATION, { sensitivity: false })
      ok(plan.cur === b.planCur && plan.alloc.income > 0 && !plan.warnings.some((w: Loose) => w.drops), `${id}: ${plan.status}, ${plan.warnings.filter((w: Loose) => w.drops).map((w: Loose) => `${w.code} ${w.id}`).join(',')}`)
    }
  })





  await test('CTRY-LEAK', 'a non-Egypt, non-EGP person through every question: nothing Egyptian is used, defaults included', async () => {
    const { answerFromFields } = await imp('./intake/resolve.js')
    const synth = (f: Loose, k: Loose) => f.kind === 'amount' ? String(100 + k) : f.kind === 'day' ? 5 : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? 4 : f.kind === 'count' ? 2
      : f.kind === 'text' ? `Item ${k}` : f.kind === 'choice' ? (f.multi ? (f.ordered ? f.options : [f.options[0]]) : f.options[0]) : f.kind === 'list' ? [Object.fromEntries(f.rows.map((r: Loose) => [r.key, synth(r, k)]))] : undefined
    const EGYPT = /EGP|Egypt|cheque|trust receipt|gam'?eya|jam'?iya|\bEid\b|microbus|tuk-tuk|21 ?k(arat)?|certificate|gas cylinder|Ramadan|zakat/i
    let state = { id: 'fr', country: 'FR', planCur: 'EUR', household: { adults: 1 }, incomes: [{ id: 'inc', label: 'Salary', value: E(2800, 'EUR'), cadence: monthly(28), net: true, stability: 'fixed', prov: conf }], accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(1500, 'EUR'), prov: conf }] }
    for (let k = 0; k < 80; k++) {
      const plan = quick(state)
      const text = JSON.stringify({ q: plan.questions, w: plan.warnings, n: { inflationRange: plan.n.inflationRange, threshold: plan.n.threshold, market: plan.n.market } })
      ok(!EGYPT.test(text), `round ${k}: Egyptian content: ${(text.match(EGYPT) ?? [])[0]}`)
      ok(plan.n.inflationRange === null && plan.n.threshold.basis !== 'term' && plan.n.threshold.basis !== 'liquid' && plan.n.threshold.basis !== 'fallback', `round ${k}: Egyptian rates used`)
      ok(plan.warnings.some((w: Loose) => w.code === 'no_local_prices'), 'says "no local prices held"')
      const q = plan.questions[0]
      if (!q) break
      const out = answerFromFields(state, q.id, Object.fromEntries(q.fields.map((f: Loose) => [f.key, synth(f, k)])), { question: q })
      ok(out.result === 'applied', `round ${k}: ${q.id}: ${out.reason}`)
      state = out.profile
    }
    const plan = quick({ ...state, debts: [{ id: 'd', label: 'Car loan', creditor: 'Bank', kind: 'bank_loan', value: E(5000, 'EUR'), payment: E(200, 'EUR'), consequence: 'legal', cadence: monthly(3), prov: conf }] })
    ok(!plan.n.debts[0].legalRisk && !plan.questions.some((q: Loose) => /cheque|trust/i.test(q.ask)), 'no legal-risk model outside Egypt')
    ok(!plan.n.goals.some((g: Loose) => g.indexed) && plan.n.accounts.every((a: Loose) => !a.conv?.via), 'no Egyptian inflation, no Egyptian gold')
  })

  await test('NUM-TYPED', 'typed numbers in any script and with any separators read as the same amount', async () => {
    const { readNumber } = await imp('./intake/typed.js')
    for (const [raw, want] of [['5000', 5000], ['5,000', 5000], ['5 000', 5000], ['٥٠٠٠', 5000], ['۵۰۰۰', 5000], ['٥٬٠٠٠', 5000], ['١٢٫٥', 12.5], ['12.5', 12.5], ['1,234.56', 1234.56]]) ok(readNumber(raw) === want, `${raw} -> ${readNumber(raw)}`)
    ok(readNumber('12a0') === null, 'letters are not a number')
    const { answerFromFields } = await imp('./intake/resolve.js')
    const k = stages(PERSONAS[0]).s1
    const q = quick(k).questions.find((x: Loose) => x.id === 'food.groceries') ?? { id: 'food.groceries' }
    const a = answerFromFields(k, 'food.groceries', { amount: '5000' }, { question: q }).profile
    const b = answerFromFields(k, 'food.groceries', { amount: '٥٬٠٠٠' }, { question: q }).profile
    ok(quick(a).meta.inputHash === quick(b).meta.inputHash, 'a field typed in Arabic-Indic digits gives the same plan hash')
  })



  await test('REREAD', 'transcript edits are re-read deterministically, and nothing is written', async () => {
    const { reread } = await imp('./intake/reread.js')
    const oldText = 'Rent is 7500 a month. Groceries are about 6000. I pay 400 for internet.'
    const newText = 'Rent is 8000 a month. I pay 400 for internet. My brother sends me خمسة آلاف. School trip ٥٠٠٠. I also help my mother.'
    const cards = [
      { id: 'c1', domain: 'spend', data: { cat: 'housing.rent', value: E(7500) }, quote: 'Rent is 7500 a month' },
      { id: 'c2', domain: 'spend', data: { cat: 'food.groceries', value: E(6000) }, quote: 'Groceries are about 6000' },
      { id: 'c3', domain: 'spend', data: { cat: 'utilities.internet', value: E(400) }, quote: 'I pay 400 for internet' },
      { id: 'c4', domain: 'spend', data: { cat: 'utilities.internet', value: E(400) }, quote: 'I pay 400 for internet' },
    ]
    const profile = { planCur: 'EGP', spend: [{ id: 'spend.c1', cat: 'housing.rent', value: E(7500), cadence: monthly(), prov: { quote: 'Rent is 7500 a month' } }] }
    const before = money.stable(profile)
    const r = reread({ oldText, newText, cards, profile })
    ok(money.stable(profile) === before, 'nothing written')
    const of = (id: Loose) => r.cards.find((c: Loose) => c.id === id)
    ok(of('c1').status === 'amountChanged' && of('c1').from === 7500 && of('c1').to === 8000, 'a changed number: amountChanged with both values')
    ok(of('c2').status === 'quoteGone', 'a deleted sentence orphans its card')
    ok(of('c3').status === 'unchanged' && of('c4').status === 'unchanged', 'two cards on the same words are each reported')
    const five = r.found.filter((f: Loose) => f.amount === 5000)
    ok(five.length === 2 && five.every((f: Loose) => f.cat === null), 'خمسة آلاف and ٥٠٠٠ are found as 5,000 with no category')
    ok(r.unread.some((u: Loose) => /help my mother/.test(u.quote)), 'a new sentence with no number is unread')
    const sug = reread({ oldText: '', newText: 'Electricity is 600.', cards: [], profile }).found[0]
    ok(sug.cat === null && sug.suggest === 'utilities.electricity', 'a catalogue word in the sentence is only a suggestion')
  })
