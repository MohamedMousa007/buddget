// S2: the check-n2.mjs tests S1 deferred (they need intake, the adapter or the validation people).
import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp } from './support/modules'
import { brokenTexts, rawKeys } from './support/texts'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }



const E = (amt: Loose, cur: Loose = 'EUR'): Loose => ({ amt, cur })
const conf: Loose = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })


const TEXT_KEYS = new Set(['text', 'ask', 'why', 'detail', 'what', 'reason', 'note', 'template', 'title', 'label', 'basisNote', 'help'])


  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const money = await imp('./engine/money.js')
  const R = await imp('./intake/resolve.js')
  const quick = (p: Loose, opts: Loose = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra: Loose = {}) => ({
    id: 'n', country: 'DE', planCur: 'EUR', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(2000), cadence: monthly(28), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(300), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(700), cadence: monthly(1), prov: conf }],
    answered: ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any'],
    ...extra,
  })
  const shuffled = (p: Loose, seed: Loose) => {
    let s = seed
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
    const out = structuredClone(p)
    for (const k of Object.keys(out)) if (Array.isArray(out[k])) { const a = out[k]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } }
    return out
  }


  await test('N2-2', 'a card tapped at setup and the same card in the words are one thing; card questions update the card; no nested ids; "anyone else?" at most twice', async () => {
    const base = person({ cards: [{ id: 'card.credit', label: 'Credit card', type: 'credit', prov: conf }], accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(-480), prov: conf }] })
    const words = 'I owe 2700 on my credit card and pay 90 a month. My Giro overdraft is 480.'
    const props = R.resolve(base, [
      { id: 'c1', domain: 'debts', data: { label: 'Credit card', creditor: 'Bank', kind: 'credit_card', value: E(2700), payment: E(90) }, quote: 'I owe 2700 on my credit card and pay 90 a month' },
      { id: 'c2', domain: 'debts', data: { label: 'Giro overdraft', creditor: 'Bank', kind: 'overdraft', value: E(480) }, quote: 'My Giro overdraft is 480' },
    ], { utterance: words })
    ok(props[0].action === 'clarify' && props[0].sameAs.includes('card.credit'), 'the card debt in the words is asked against the card tapped at setup')
    ok(props[1].action === 'clarify' && props[1].sameAs.includes('acc'), 'the overdraft in the words is asked against the overdrawn account')
    let st = R.apply(base, props, { c1: { answer: 'update' }, c2: { answer: 'update' } }, { at: 'x' })
    const plan = quick(st)
    ok(plan.debts.perDebt.filter((d: Loose) => d.kind === 'credit_card').length === 1 && plan.debts.perDebt.filter((d: Loose) => d.kind === 'overdraft').length === 1, `one card debt and one overdraft (${plan.debts.perDebt.map((d: Loose) => d.kind)})`)
    const pay = plan.alloc.lines.filter((l: Loose) => l.kind === 'debt_min').reduce((a: Loose, l: Loose) => a + l.want, 0)
    ok(pay === 9000, `one card payment of 90 (got ${pay / 100})`)
    // Every question about the card updates the card; nothing new is created; ids never nest.
    for (let k = 0; k < 20; k++) {
      const q = quick(st).questions.find((x: Loose) => x.id.includes('card.credit'))
      if (!q) break
      const before = Object.values(st).filter(Array.isArray).reduce((a, x) => a + x.length, 0)
      const out = R.answerFromFields(st, q.id, Object.fromEntries(q.fields.map((f: Loose) => [f.key, f.kind === 'amount' ? '90' : f.kind === 'day' ? 5 : f.kind === 'rate' ? 18 : f.kind === 'choice' ? (f.multi ? [f.options[0]] : f.options[0]) : f.kind === 'date' ? '2027-03-01' : undefined])), { question: q })
      ok(out.result === 'applied', `${q.id}: ${out.reason}`)
      st = out.profile
      ok(Object.values(st).filter(Array.isArray).reduce((a, x) => a + x.length, 0) <= before + 1 && !(st.debts ?? []).some((d: Loose) => d.id.includes(':')), `${q.id}: created a record or nested an id`)
    }
    ok(quick(st).questions.every((q: Loose) => (q.id.match(/:/g) ?? []).length <= 1 || q.id.startsWith('fix:')), 'no question id nests another')
    let more = person({ debts: [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(1000), payment: E(100), consequence: 'standard', cadence: monthly(3), prov: conf }], answered: [...person().answered, 'debts.any'] })
    let asked = 0
    for (let k = 0; k < 5; k++) {
      const q = quick(more).questions.find((x: Loose) => x.id.startsWith('debts.more'))
      if (!q) break
      asked++
      more = R.answerChecked(more, q.id, [{ domain: 'debts', data: { label: `L${k}`, creditor: `C${k}`, kind: 'other', value: E(100 + k), payment: E(10), cadence: monthly(4), consequence: 'standard' } }]).profile
    }
    ok(asked <= 2, `"anyone else?" asked ${asked} times`)
    const no = R.answerChecked(person({ debts: more.debts.slice(0, 1), answered: [...person().answered, 'debts.any'] }), 'debts.more:1', []).profile
    const no2 = { ...no, debts: [...no.debts, { id: 'z', label: 'Z', creditor: 'Z', kind: 'other', value: E(5), payment: E(5), cadence: monthly(5), consequence: 'standard', prov: conf }] }
    ok(!quick(no2).questions.some((q: Loose) => q.id.startsWith('debts.more')), 'never asked again after "no"')
  })


  await test('N2-4', 'a schedule choice and a fact in one answer: both apply, or the answer is refused; never half', async () => {
    const p = person({ spend: [...person().spend, { id: 'food', cat: 'food.groceries', value: E(1500) }] })
    const out = R.answerChecked(p, 'schedule:food', [{ choice: 'Every week', anchor: '2026-12-05' }, { domain: 'spend', data: { cat: 'food.groceries', value: E(700) } }])
    const f = out.profile.spend.find((x: Loose) => x.id === 'food')
    ok((out.result === 'applied' && f.value.amt === 700 && f.cadence.type === 'weekly') || (out.result === 'rejected' && f.value.amt === 1500 && !f.cadence), `${out.result}: ${JSON.stringify(f.value)} ${JSON.stringify(f.cadence)}`)
  })

  await test('N2-5', 'a card option is applicable as offered: already on file closes; a missing amount has a field', async () => {
    const p = person({ debts: [{ id: 'g', label: 'Gamal', creditor: 'Gamal', kind: 'family', value: { mg: 15000, purity: 875 }, prov: conf }],
      pending: [{ id: 'c4', domain: 'accounts', quote: 'gold from my uncle', checks: [], options: [{ key: 'own', label: 'Gold I hold', data: { label: 'Gold', type: 'gold', role: 'store', balance: { mg: 15000, purity: 875 } } }, { key: 'borrowed', label: 'Gold I borrowed and must return to my uncle', domain: 'debts', data: { label: 'Gold borrowed from uncle Gamal', creditor: 'Uncle Gamal', kind: 'family' } }] }] })
    const out = R.answerChecked(p, 'card:c4', [{ choice: 'borrowed' }])
    ok(out.result === 'applied' && out.profile.debts.length === 1 && !(out.profile.pending ?? []).length, `already on file: closes (${out.result} ${out.reason ?? ''}, ${out.profile.debts.length} debts)`)
    const q = { id: 'card:c4' }
    const fresh = { ...p, debts: [] }
    const spec = (await imp('./engine/fields.js')).fieldsFor(q, fresh)
    ok(spec.some((f: Loose) => f.kind === 'amount'), 'the card offers an amount for an option that needs one')
    const withAmt = R.answerFromFields(fresh, 'card:c4', { choice: 'Gold I borrowed and must return to my uncle', amount: '300' }, { question: q })
    ok(withAmt.result === 'applied' && withAmt.profile.debts.length === 1 && withAmt.profile.debts[0].value?.amt === 300, `${withAmt.result} ${withAmt.reason ?? ''}`)
  })

  await test('N2-6', 'every option a question shows is accepted', async () => {
    const { PERSONAS, stages } = await imp('./data/personas.js')
    const synth = (f: Loose) => f.kind === 'amount' ? '100' : f.kind === 'day' ? 5 : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? 10 : f.kind === 'count' ? 2 : f.kind === 'text' ? 'X' : f.kind === 'list' ? [Object.fromEntries(f.rows.filter((r: Loose) => !r.optional).map((r: Loose) => [r.key, synth(r)]))] : f.kind === 'choice' ? f.options[0] : undefined
    for (const p of PERSONAS) for (const st of [stages(p).s0, stages(p).s1, stages(p).s2]) {
      for (const q of quick(st).questions.filter((x: Loose) => x.options?.length)) {
        for (const opt of q.options) {
          const out = R.answerChecked(st, q.id, [{ choice: opt }])
          const extra = q.fields.filter((f: Loose) => f.kind !== 'choice').some((f: Loose) => !f.optional)
          if (!extra) ok(out.result !== 'rejected' || /needs|add "/.test(out.reason), `${p.id} ${q.id} "${opt}": ${out.reason}`)
          const values = Object.fromEntries(q.fields.map((f: Loose) => [f.key, f.kind === 'choice' && f.options.includes(opt) ? (f.multi ? [opt] : opt) : synth(f)]))
          const viaFields = R.answerFromFields(st, q.id, values, { question: q })
          ok(viaFields.result !== 'rejected' || (q.id.startsWith('schedule') && /month|date|anchor/.test(viaFields.reason)), `${p.id} ${q.id} "${opt}" via fields: ${viaFields.reason}`)
        }
      }
    }
  })

  await test('N2-7', 'a second payment of the same thing is offered as "another payment", and keeps both', async () => {
    const p = person({ spend: [...person().spend, { id: 'sch', cat: 'education.school', label: 'School fees', value: E(4500), cadence: { type: 'annual', month: 9 }, prov: conf }] })
    const [c] = R.resolve(p, [{ id: 'c9', domain: 'irregular', data: { cat: 'education.school', label: 'School second term', value: E(2400), due: '2027-01-15' }, quote: 'the second term is 2400 due on January 15th' }], { utterance: 'the second term is 2400 due on January 15th' })
    const another = c.options?.find((o: Loose) => o.key === 'another')
    ok(another, `options: ${c.options?.map((o: Loose) => o.key)}`)
    const st = R.apply(p, [c], { c9: { answer: 'another' } }, { at: 'x' })
    ok(st.spend.find((x: Loose) => x.id === 'sch').value.amt === 4500 && st.irregular?.some((x: Loose) => x.value.amt === 2400 && x.partOf === 'sch'), 'both kept, linked')
  })

  await test('N2-8', 'a slow month above the usual amount is refused', async () => {
    const p = person({ incomes: [{ id: 'm', label: 'Shop Jan', value: E(2000), cadence: { type: 'annual', month: 1 }, net: true, stability: 'variable', prov: conf }] })
    const out = R.answerChecked(p, 'income.low:m', [{ domain: 'incomes', data: { low: E(30000) } }])
    ok(out.result === 'rejected' && /slow month/.test(out.reason), out.reason)
    ok(R.answerChecked(p, 'income.low:m', [{ domain: 'incomes', data: { low: E(1500) } }]).result === 'applied', 'a lower one is accepted')
  })

  await test('N2-9', 'a yearly cost the person pays is a known cost paced monthly, not a goal; only a wish or target is a goal', async () => {
    const p = person({ spend: [...person().spend, { id: 'club', cat: 'leisure.entertainment', label: 'Club membership', value: E(1200), cadence: { type: 'annual', month: 3 }, prov: conf }], irregular: [{ id: 'fl', cat: 'leisure.travel', label: 'Flight home', value: E(600), due: '2027-04-10', prov: conf }] })
    const plan = quick(p)
    for (const id of ['club', 'fl']) {
      const parts = plan.alloc.parts.filter((x: Loose) => x.ref === id)
      ok(parts.some((x: Loose) => x.tier === 'known' && x.funded > 0) && !parts.some((x: Loose) => x.tier === 'goals'), `${id}: ${parts.map((x: Loose) => `${x.tier} ${x.funded}`)}`)
    }
    const [g] = R.resolve(person(), [{ id: 'g1', domain: 'goals', data: { label: 'Flight home', target: E(600) }, quote: 'I fly home every year for about 600' }], { utterance: 'I fly home every year for about 600' })
    ok(g.action === 'clarify' && g.options.some((o: Loose) => o.key === 'yearly'), 'a "goal" said with a yearly schedule asks whether it is a yearly cost')
  })


  await test('N2-11', 'Egyptian number words: a million and a half, a thousand and a half, half of it', async () => {
    const { wordNumbersIn } = await imp('./intake/numbers.js')
    ok(wordNumbersIn('بمليون ونص جنيه')[0].value === 1500000 && wordNumbersIn('ألف ونص')[0].value === 1500 && wordNumbersIn('مليون وربع')[0].value === 1250000, 'parsed')
    const q = 'بمليون ونص جنيه وأدفع نصها كاش سنة ٢٠٢٩'
    const [c] = R.resolve({}, [{ id: 'c7', domain: 'goals', data: { label: 'Flat', target: E(1500000, 'EGP'), deadline: '2029-01-01' }, quote: q, options: [{ key: 'price', data: { label: 'Flat', target: E(1500000, 'EGP') } }, { key: 'half', data: { label: 'Flat (cash half)', target: E(750000, 'EGP') } }] }], { utterance: q })
    ok(!c.checks.includes('amount_not_in_quote') && c.checks.includes('needs_readback'), `checks ${c.checks}`)
  })


  // D39: the plan is sized on the usual month; the lean month is a second figure.
  const A = await imp('./intake/answers.js')
  const three = (extra: Loose = {}, rent = 700) => person({
    incomes: [
      { id: 'shop', label: 'Shop', value: E(2100), low: E(1000), cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'day', label: 'Day work', value: E(1500), low: E(0), cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'pen', label: 'Pension', value: E(1000), cadence: monthly(28), net: true, stability: 'fixed', prov: conf },
    ],
    accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(3000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(rent), cadence: monthly(1), prov: conf }],
    ...extra,
  })
  const together = (p: Loose, v: Loose) => ({ ...p, household: { ...p.household, slowTogether: v }, answered: [...p.answered, 'income.slowTogether'] })

  await test('D39-1', 'three varying-or-steady incomes plan on the usual month; the lean month follows the "slow together?" answer', async () => {
    const p = three()
    const a = quick(p)
    ok(a.alloc.income === 460000, `planned on ${a.alloc.income}`)
    ok(a.questions.some((q: Loose) => q.id === 'income.slowTogether' && q.options?.join('|') === 'Yes|No|Not sure'), 'two varying incomes: asked once whether slow months come together')
    ok(a.n.lean.income === 200000 && a.n.lean.basis === 'all_slow', `unanswered: ${JSON.stringify(a.n.lean)}`)
    ok(quick(together(p, 'yes')).n.lean.income === 200000 && quick(together(p, 'not_sure')).n.lean.basis === 'all_slow', 'yes or not sure: every income slow at once')
    const no = quick(together(p, 'no'))
    ok(no.n.lean.income === 310000 && no.n.lean.basis === 'one_slow' && /one income has a slow month/.test(no.n.lean.label), JSON.stringify(no.n.lean))
    ok(!quick(together(p, 'no')).questions.some((q: Loose) => q.id === 'income.slowTogether'), 'asked once')
    const hinge = quick(three({}, 2600))
    ok(hinge.questions.find((q: Loose) => q.id === 'income.slowTogether')?.critical === true && hinge.verdict.covered === null, 'when the answer decides whether needs are paid in a slow month, it is needed before the verdict')
    ok(A.answerChecked(p, 'income.slowTogether', [{ choice: 'Not sure' }]).profile?.household?.slowTogether === 'not_sure', 'answered as the ANSWERER example says')
    ok(a.n.lean && quick(together(three({}, 2500), 'yes')).verdict.lean.labelStrings?.key, 'the label has its own key')
    const out = A.answerFromFields(p, 'income.slowTogether', { choice: 'No' }, '2026-12-01')
    ok(out.result === 'applied' && out.profile.household.slowTogether === 'no', JSON.stringify(out.reason ?? out.result))
  })







  // Data round: the Saudi pack from the second check, the gold source, and no null in any sentence.
  const sa = (extra: Loose = {}) => person({ country: 'SA', planCur: 'SAR', incomes: [{ id: 'inc', label: 'Pay', value: E(9000, 'SAR'), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }], accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(6000, 'SAR'), prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(3000, 'SAR'), cadence: monthly(1), prov: conf }], ...extra })


  await test('DATA-GOLD', 'gold: 24, 21 and 18 karat from the one 21 karat price, with the one-price note; a Saudi resident gets "no local gold price held"', async () => {
    const g = (mg: Loose, purity: Loose) => quick(person({ country: 'EG', planCur: 'EGP', incomes: [{ id: 'inc', label: 'Pay', value: E(20000, 'EGP'), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(5000, 'EGP'), cadence: monthly(1), prov: conf }], accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(9000, 'EGP'), prov: conf }, { id: 'gold', label: 'Gold', type: 'gold', role: 'store', balance: { mg, purity }, prov: conf }] }))
    const val = (p: Loose) => p.n.stores.find((x: Loose) => x.id === 'gold')?.minor
    ok(val(g(10000, 875)) === 5810000 && val(g(10000, 750)) === 4980000 && val(g(10000, 1000)) === 6640000, `${val(g(10000, 875))} ${val(g(10000, 750))} ${val(g(10000, 1000))}`)
    const p = g(10000, 750)
    ok(p.n.goldNote?.text === "Valued at one market price; a dealer's buying price is lower." && p.n.goldNote.strings?.key, JSON.stringify(p.n.goldNote))
    const COUNTRIES = (await imp('./data/countries.js')).COUNTRIES
    ok(/asset_prices/.test(COUNTRIES.EG.gold21k.source) && COUNTRIES.EG.gold24k?.value === 6640 && COUNTRIES.EG.gold18k?.value === 4980 && /derived/.test(COUNTRIES.EG.gold18k.source), 'the Egypt pack names the app\'s price table and the derived karats')
    const s = quick(sa({ accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(6000, 'SAR'), prov: conf }, { id: 'gold', label: 'Gold', type: 'gold', role: 'store', balance: { mg: 10000, purity: 875 }, prov: conf }] }))
    ok(s.warnings.some((w: Loose) => w.id === 'gold' && /no local gold price held/.test(w.detail)) && !s.n.stores.some((x: Loose) => x.id === 'gold'), JSON.stringify(s.warnings.map((w: Loose) => w.detail)))
    const F = await imp('./engine/fields.js')
    const out = A.answerFromFields(person({ country: 'EG', planCur: 'EGP', answered: [] }), 'savings.any', { savings: [{ kind: 'Gold (grams of 21 karat)', amount: '10', karat: '18 karat' }] }, '2026-12-01')
    ok(out.result === 'applied' && out.profile.accounts.some((a: Loose) => a.balance?.purity === 750 && a.balance.mg === 10000), `18 karat accepted in an answer: ${out.reason ?? ''}`)
    ok(F, 'fields loaded')
  })

