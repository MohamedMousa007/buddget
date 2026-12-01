// Fixes after the second independent accuracy run (n2, n3). Each test is synthetic: a general rule, not a person.
// Run by check.mjs; on its own, `node check-n2.mjs` runs all and lists failures (used to show each failing first).
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const E = (amt, cur = 'EUR') => ({ amt, cur })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const imp = (p) => import(new URL(p, import.meta.url))


const TEXT_KEYS = new Set(['text', 'ask', 'why', 'detail', 'what', 'reason', 'note', 'template', 'title', 'label', 'basisNote', 'help'])
/** Every user-facing engine string in a plan, and the explain paragraphs for every topic, that shows null, undefined or NaN. */
export async function brokenTexts(plan, profile) {
  const { topicsFor, explain } = await import(new URL('./engine/explain.js', import.meta.url))
  const bad = []
  const BAD = /\bnull\b|\bundefined\b|\bNaN\b/
  const walk = (x, path, depth) => {
    if (depth > 8 || x === null || typeof x !== 'object') return
    for (const [k, v] of Object.entries(x)) {
      if (k === 'n' && path === '') { walk({ incomes: v.incomes, lean: v.lean, warnings: v.warnings, threshold: v.threshold }, 'n', depth + 1); continue }
      if (typeof v === 'string' && TEXT_KEYS.has(k) && BAD.test(v)) bad.push(`${path}.${k}: ${v}`)
      else if (v && typeof v === 'object') walk(v, `${path}.${k}`, depth + 1)
    }
  }
  walk({ ...plan, projection: undefined, sensitivity: undefined }, '', 0)
  for (const t of topicsFor(plan)) for (const para of explain(plan, profile, t.id)?.paragraphs ?? []) if (BAD.test(para)) bad.push(`explain ${t.id}: ${para}`)
  return bad
}

export async function runN2(t) {
  const { ok, test } = t
  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const money = await imp('./engine/money.js')
  const R = await imp('./intake/resolve.js')
  const quick = (p, opts = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra = {}) => ({
    id: 'n', country: 'DE', planCur: 'EUR', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(2000), cadence: monthly(28), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(300), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(700), cadence: monthly(1), prov: conf }],
    answered: ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any'],
    ...extra,
  })
  const shuffled = (p, seed) => {
    let s = seed
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
    const out = structuredClone(p)
    for (const k of Object.keys(out)) if (Array.isArray(out[k])) { const a = out[k]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } }
    return out
  }

  await test('N2-1', 'a plan and its hash do not depend on the order of any array, removed records with the same id included', async () => {
    const p = person({ rejected: [{ id: 'debts.x.0', quote: null, at: null, removedBy: 'q:a' }, { id: 'debts.x.0', quote: null, at: null, removedBy: 'q:b' }, { id: 'debts.x.0', quote: 'w', at: null }, { id: 'c1', quote: 'z' }] })
    const a = quick(p)
    for (let k = 1; k <= 30; k++) { const b = quick(shuffled(p, k)); ok(b.meta.inputHash === a.meta.inputHash && money.stable(b) === money.stable(a), `shuffle ${k}`) }
  })

  await test('N2-2', 'a card tapped at setup and the same card in the words are one thing; card questions update the card; no nested ids; "anyone else?" at most twice', async () => {
    const base = person({ cards: [{ id: 'card.credit', label: 'Credit card', type: 'credit', prov: conf }], accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(-480), prov: conf }] })
    const words = 'I owe 2700 on my credit card and pay 90 a month. My Giro overdraft is 480.'
    const props = R.resolve(base, [
      { id: 'c1', domain: 'debts', data: { label: 'Credit card', creditor: 'Bank', kind: 'credit_card', value: E(2700), payment: E(90) }, quote: 'I owe 2700 on my credit card and pay 90 a month' },
      { id: 'c2', domain: 'debts', data: { label: 'Giro overdraft', creditor: 'Bank', kind: 'overdraft', value: E(480) }, quote: 'My Giro overdraft is 480' },
    ], { utterance: words })
    ok(props[0].action === 'clarify' && props[0].sameAs.includes('card.credit'), 'the card debt in the words is asked against the card tapped at setup')
    ok(props[1].action === 'clarify' && props[1].sameAs.includes('acc'), 'the overdraft in the words is asked against the overdrawn account')
    let st = R.apply(base, props, { c1: { answer: props[0].options[0].key }, c2: { answer: props[1].options[0].key } }, { at: 'x' })
    const plan = quick(st)
    ok(plan.debts.perDebt.filter((d) => d.kind === 'credit_card').length === 1 && plan.debts.perDebt.filter((d) => d.kind === 'overdraft').length === 1, `one card debt and one overdraft (${plan.debts.perDebt.map((d) => d.kind)})`)
    const pay = plan.alloc.lines.filter((l) => l.kind === 'debt_min').reduce((a, l) => a + l.want, 0)
    ok(pay === 9000, `one card payment of 90 (got ${pay / 100})`)
    // Every question about the card updates the card; nothing new is created; ids never nest.
    for (let k = 0; k < 20; k++) {
      const q = quick(st).questions.find((x) => x.id.includes('card.credit'))
      if (!q) break
      const before = Object.values(st).filter(Array.isArray).reduce((a, x) => a + x.length, 0)
      const out = R.answerFromFields(st, q.id, Object.fromEntries(q.fields.map((f) => [f.key, f.kind === 'amount' ? '90' : f.kind === 'day' ? 5 : f.kind === 'rate' ? 18 : f.kind === 'choice' ? (f.multi ? [f.options[0]] : f.options[0]) : f.kind === 'date' ? '2027-03-01' : undefined])), { question: q })
      ok(out.result === 'applied', `${q.id}: ${out.reason}`)
      st = out.profile
      ok(Object.values(st).filter(Array.isArray).reduce((a, x) => a + x.length, 0) <= before + 1 && !(st.debts ?? []).some((d) => d.id.includes(':')), `${q.id}: created a record or nested an id`)
    }
    ok(quick(st).questions.every((q) => (q.id.match(/:/g) ?? []).length <= 1 || q.id.startsWith('fix:')), 'no question id nests another')
    let more = person({ debts: [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(1000), payment: E(100), consequence: 'standard', cadence: monthly(3), prov: conf }], answered: [...person().answered, 'debts.any'] })
    let asked = 0
    for (let k = 0; k < 5; k++) {
      const q = quick(more).questions.find((x) => x.id.startsWith('debts.more'))
      if (!q) break
      asked++
      more = R.answerChecked(more, q.id, [{ domain: 'debts', data: { label: `L${k}`, creditor: `C${k}`, kind: 'other', value: E(100 + k), payment: E(10), cadence: monthly(4), consequence: 'standard' } }]).profile
    }
    ok(asked <= 2, `"anyone else?" asked ${asked} times`)
    const no = R.answerChecked(person({ debts: more.debts.slice(0, 1), answered: [...person().answered, 'debts.any'] }), 'debts.more:1', []).profile
    const no2 = { ...no, debts: [...no.debts, { id: 'z', label: 'Z', creditor: 'Z', kind: 'other', value: E(5), payment: E(5), cadence: monthly(5), consequence: 'standard', prov: conf }] }
    ok(!quick(no2).questions.some((q) => q.id.startsWith('debts.more')), 'never asked again after "no"')
  })

  await test('N2-3', 'a debt the payment never clears prints no interest total', async () => {
    const p = person({ incomes: [{ id: 'inc', label: 'Pay', value: E(730), cadence: monthly(28), net: true, stability: 'fixed', prov: conf }], cards: [{ id: 'cc', label: 'Card', type: 'credit', balance: E(2700), apr: 25, payment: E(20), cadence: monthly(5), consequence: 'standard', prov: conf }] })
    const d = quick(p).debts.perDebt.find((x) => x.id === 'cc')
    ok(d.never === true && d.interest === null, `never ${d.never}, interest ${d.interest}`)
  })

  await test('N2-4', 'a schedule choice and a fact in one answer: both apply, or the answer is refused; never half', async () => {
    const p = person({ spend: [...person().spend, { id: 'food', cat: 'food.groceries', value: E(1500) }] })
    const out = R.answerChecked(p, 'schedule:food', [{ choice: 'Every week', anchor: '2026-12-05' }, { domain: 'spend', data: { cat: 'food.groceries', value: E(700) } }])
    const f = out.profile.spend.find((x) => x.id === 'food')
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
    ok(spec.some((f) => f.kind === 'amount'), 'the card offers an amount for an option that needs one')
    const withAmt = R.answerFromFields(fresh, 'card:c4', { choice: 'Gold I borrowed and must return to my uncle', amount: '300' }, { question: q })
    ok(withAmt.result === 'applied' && withAmt.profile.debts.length === 1 && withAmt.profile.debts[0].value?.amt === 300, `${withAmt.result} ${withAmt.reason ?? ''}`)
  })

  await test('N2-6', 'every option a question shows is accepted', async () => {
    const { PERSONAS, stages } = await imp('./data/personas.js')
    const synth = (f) => f.kind === 'amount' ? '100' : f.kind === 'day' ? 5 : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? 10 : f.kind === 'count' ? 2 : f.kind === 'text' ? 'X' : f.kind === 'list' ? [Object.fromEntries(f.rows.filter((r) => !r.optional).map((r) => [r.key, synth(r)]))] : f.kind === 'choice' ? f.options[0] : undefined
    for (const p of PERSONAS) for (const st of [stages(p).s0, stages(p).s1, stages(p).s2]) {
      for (const q of quick(st).questions.filter((x) => x.options?.length)) {
        for (const opt of q.options) {
          const out = R.answerChecked(st, q.id, [{ choice: opt }])
          const extra = q.fields.filter((f) => f.kind !== 'choice').some((f) => !f.optional)
          if (!extra) ok(out.result !== 'rejected' || /needs|add "/.test(out.reason), `${p.id} ${q.id} "${opt}": ${out.reason}`)
          const values = Object.fromEntries(q.fields.map((f) => [f.key, f.kind === 'choice' && f.options.includes(opt) ? (f.multi ? [opt] : opt) : synth(f)]))
          const viaFields = R.answerFromFields(st, q.id, values, { question: q })
          ok(viaFields.result !== 'rejected' || (q.id.startsWith('schedule') && /month|date|anchor/.test(viaFields.reason)), `${p.id} ${q.id} "${opt}" via fields: ${viaFields.reason}`)
        }
      }
    }
  })

  await test('N2-7', 'a second payment of the same thing is offered as "another payment", and keeps both', async () => {
    const p = person({ spend: [...person().spend, { id: 'sch', cat: 'education.school', label: 'School fees', value: E(4500), cadence: { type: 'annual', month: 9 }, prov: conf }] })
    const [c] = R.resolve(p, [{ id: 'c9', domain: 'irregular', data: { cat: 'education.school', label: 'School second term', value: E(2400), due: '2027-01-15' }, quote: 'the second term is 2400 due on January 15th' }], { utterance: 'the second term is 2400 due on January 15th' })
    const another = c.options?.find((o) => o.key === 'another')
    ok(another, `options: ${c.options?.map((o) => o.key)}`)
    const st = R.apply(p, [c], { c9: { answer: 'another' } }, { at: 'x' })
    ok(st.spend.find((x) => x.id === 'sch').value.amt === 4500 && st.irregular?.some((x) => x.value.amt === 2400 && x.partOf === 'sch'), 'both kept, linked')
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
      const parts = plan.alloc.parts.filter((x) => x.ref === id)
      ok(parts.some((x) => x.tier === 'known' && x.funded > 0) && !parts.some((x) => x.tier === 'goals'), `${id}: ${parts.map((x) => `${x.tier} ${x.funded}`)}`)
    }
    const [g] = R.resolve(person(), [{ id: 'g1', domain: 'goals', data: { label: 'Flight home', target: E(600) }, quote: 'I fly home every year for about 600' }], { utterance: 'I fly home every year for about 600' })
    ok(g.action === 'clarify' && g.options.some((o) => o.key === 'yearly'), 'a "goal" said with a yearly schedule asks whether it is a yearly cost')
  })

  await test('N2-10', 'with no income, the money runs out sooner when lifestyle as lived is counted; the date says which version', async () => {
    const p = person({ incomes: [], answered: [...person().answered, 'income.any'], accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(6000), prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(700), cadence: monthly(1), prov: conf }, { id: 'fun', cat: 'food.eating_out', value: E(800), cadence: monthly(), prov: conf }] })
    const cf = quick(p).cashflow
    ok(cf.runsOutBasis === 'current' && cf.runsOutOn && cf.runsOutOn < '2027-04-15', `runs out ${cf.runsOutOn} (${cf.runsOutBasis})`)
  })

  await test('N2-11', 'Egyptian number words: a million and a half, a thousand and a half, half of it', async () => {
    const { wordNumbersIn } = await imp('./intake/numbers.js')
    ok(wordNumbersIn('بمليون ونص جنيه')[0].value === 1500000 && wordNumbersIn('ألف ونص')[0].value === 1500 && wordNumbersIn('مليون وربع')[0].value === 1250000, 'parsed')
    const q = 'بمليون ونص جنيه وأدفع نصها كاش سنة ٢٠٢٩'
    const [c] = R.resolve({}, [{ id: 'c7', domain: 'goals', data: { label: 'Flat', target: E(1500000, 'EGP'), deadline: '2029-01-01' }, quote: q, options: [{ key: 'price', data: { label: 'Flat', target: E(1500000, 'EGP') } }, { key: 'half', data: { label: 'Flat (cash half)', target: E(750000, 'EGP') } }] }], { utterance: q })
    ok(!c.checks.includes('amount_not_in_quote') && c.checks.includes('needs_readback'), `checks ${c.checks}`)
  })

  await test('N2-12', 'a cash gap says what would close it from the person\'s own savings', async () => {
    const p = person({ accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(100), prov: conf }, { id: 'sav', label: 'Savings', type: 'savings', role: 'savings', balance: E(5000), prov: conf }], goals: [{ id: 'g', label: 'Car', target: E(9000), saved: E(5000), heldIn: 'sav', deadline: '2028-01-01', prov: conf }] })
    const plan = quick(p)
    const c = plan.cashflow.closeGap
    ok(plan.cashflow.timingGap > 0 && c && c.accountId === 'sav' && c.amount >= plan.cashflow.timingGap && c.goalId === 'g' && typeof c.weeks === 'number' && /would cover it/.test(c.text), JSON.stringify(c))
  })

  // D39: the plan is sized on the usual month; the lean month is a second figure.
  const A = await imp('./intake/answers.js')
  const three = (extra = {}, rent = 700) => person({
    incomes: [
      { id: 'shop', label: 'Shop', value: E(2100), low: E(1000), cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'day', label: 'Day work', value: E(1500), low: E(0), cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'pen', label: 'Pension', value: E(1000), cadence: monthly(28), net: true, stability: 'fixed', prov: conf },
    ],
    accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(3000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(rent), cadence: monthly(1), prov: conf }],
    ...extra,
  })
  const together = (p, v) => ({ ...p, household: { ...p.household, slowTogether: v }, answered: [...p.answered, 'income.slowTogether'] })

  await test('D39-1', 'three varying-or-steady incomes plan on the usual month; the lean month follows the "slow together?" answer', async () => {
    const p = three()
    const a = quick(p)
    ok(a.alloc.income === 460000, `planned on ${a.alloc.income}`)
    ok(a.questions.some((q) => q.id === 'income.slowTogether' && q.options?.join('|') === 'Yes|No|Not sure'), 'two varying incomes: asked once whether slow months come together')
    ok(a.n.lean.income === 200000 && a.n.lean.basis === 'all_slow', `unanswered: ${JSON.stringify(a.n.lean)}`)
    ok(quick(together(p, 'yes')).n.lean.income === 200000 && quick(together(p, 'not_sure')).n.lean.basis === 'all_slow', 'yes or not sure: every income slow at once')
    const no = quick(together(p, 'no'))
    ok(no.n.lean.income === 310000 && no.n.lean.basis === 'one_slow' && /one income has a slow month/.test(no.n.lean.label), JSON.stringify(no.n.lean))
    ok(!quick(together(p, 'no')).questions.some((q) => q.id === 'income.slowTogether'), 'asked once')
    const hinge = quick(three({}, 2600))
    ok(hinge.questions.find((q) => q.id === 'income.slowTogether')?.critical === true && hinge.verdict.covered === null, 'when the answer decides whether needs are paid in a slow month, it is needed before the verdict')
    ok(A.answerChecked(p, 'income.slowTogether', [{ choice: 'Not sure' }]).profile?.household?.slowTogether === 'not_sure', 'answered as the ANSWERER example says')
    ok(a.n.lean && quick(together(three({}, 2500), 'yes')).verdict.lean.labelStrings?.key, 'the label has its own key')
    const out = A.answerFromFields(p, 'income.slowTogether', { choice: 'No' }, '2026-12-01')
    ok(out.result === 'applied' && out.profile.household.slowTogether === 'no', JSON.stringify(out.reason ?? out.result))
  })

  await test('D39-2', 'covered in a usual month but short on needs in the lean month never reads "covered"', async () => {
    const plan = quick(together(three({}, 2500), 'yes'))
    const l = plan.verdict.lean
    ok(plan.status === 'timing_gap' && plan.verdict.covered !== true, `status ${plan.status}, covered ${plan.verdict.covered}`)
    ok(l && l.income === 200000 && l.basis === 'all_slow' && l.shortOnNeeds === 50000 && l.holdBack === 50000 && l.holdBackPossible === true, JSON.stringify(l))
    ok(/^Covered in a usual month\. In a slow month you would be short by .+ on what you need\./.test(l.text) && l.strings?.key, l.text)
    ok(plan.cashflow.lean && plan.cashflow.lean.amount > 0 && typeof plan.cashflow.lean.firstGapDate === 'string' && plan.cashflow.lean.strings?.key, JSON.stringify(plan.cashflow.lean))
    const ok2 = quick(together(three({}, 700), 'yes'))
    ok(ok2.status === 'ok' && ok2.verdict.covered === true && ok2.verdict.lean.shortOnNeeds === 0, 'needs paid in the lean month too: covered')
  })

  await test('D39-3', 'a usual month already short is a shortfall sized on the usual month, with the lean figure second and no hold-back', async () => {
    const plan = quick(together(three({}, 5000), 'yes'))
    ok(plan.status === 'shortfall' && plan.verdict.shortBy === 40000, `status ${plan.status} short ${plan.verdict.shortBy}`)
    ok(plan.verdict.lean && plan.verdict.lean.income === 200000 && plan.verdict.lean.holdBack === null && !/aside/i.test(plan.verdict.lean.text), JSON.stringify(plan.verdict.lean))
  })

  await test('D39-4', 'a seasonal income and a day-work income follow the same approach as any two varying incomes', async () => {
    const byMonth = [800, 800, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 800]
    const p = person({ incomes: [
      { id: 'farm', label: 'Farm', value: E(1100), byMonth, cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'day', label: 'Day work', value: E(900), low: E(300), cadence: monthly(28), net: true, stability: 'variable', prov: conf },
    ] })
    const a = quick(p)
    ok(a.alloc.income === 110000 + 90000, `usual ${a.alloc.income}`)
    ok(a.questions.some((q) => q.id === 'income.slowTogether'), 'asked')
    ok(a.n.lean.basis === 'all_slow' && a.n.lean.income === 80000 + 30000, JSON.stringify(a.n.lean))
    ok(quick(together(p, 'no')).n.lean.income === 200000 - 60000, 'one slow: the biggest single drop (day work, 600)')
  })

  await test('D39-5', 'month-by-month figures for every varying income: the lowest household month', async () => {
    const p = person({ incomes: [
      { id: 'a', label: 'Stall', value: E(1000), byMonth: [500, 1000, 1000, 1500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000], cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'b', label: 'Tutoring', value: E(1000), byMonth: [1500, 1000, 1000, 500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000], cadence: monthly(28), net: true, stability: 'variable', prov: conf },
    ] })
    const a = quick(p)
    ok(a.n.lean.basis === 'household_low' && a.n.lean.income === 200000 && !a.questions.some((q) => q.id === 'income.slowTogether'), JSON.stringify(a.n.lean))
  })

  await test('D39-6', 'one varying income: its slow month; no slow figure: the labelled 80% and needs information; a zero from no records is asked', async () => {
    const one = person({ incomes: [{ id: 'inc', label: 'Pay', value: E(2000), low: E(1200), cadence: monthly(28), net: true, stability: 'variable', prov: conf }] })
    const a = quick(one)
    ok(a.alloc.income === 200000 && a.n.lean.income === 120000 && a.n.lean.basis === 'one_slow' && !a.questions.some((q) => q.id === 'income.slowTogether'), JSON.stringify(a.n.lean))
    const none = { ...one, incomes: [{ ...one.incomes[0], low: undefined }] }
    const b = quick(none)
    ok(b.alloc.income === 200000 && b.n.lean.income === 160000 && b.n.lean.fallback === true && /80%/.test(b.n.lean.label) && b.status === 'needs_info', JSON.stringify(b.n.lean))
    const guess = quick({ ...none, spend: [{ id: 'r', cat: 'housing.rent', value: E(1800), cadence: monthly(1), prov: conf }] })
    ok(guess.status === 'needs_info' && guess.verdict.covered === null, `a lean month on a guessed slow figure never says not covered: ${guess.verdict.covered}`)
    ok(!b.questions.find((q) => q.id === 'income.low:inc').why.includes('built on') && b.questions.find((q) => q.id === 'income.low:inc').stake === 40000, 'the slow-month question says what it is for and what it moves')
    const zero = { ...one, incomes: [{ ...one.incomes[0], low: undefined, observedLow: E(0) }] }
    const c = quick(zero)
    ok(c.questions.some((q) => q.id === 'income.low:inc' && q.critical) && c.n.lean.income !== 0, 'a zero month seen in records with nothing behind it is asked, not assumed')
  })

  await test('D39-7', 'hold-back: offered only with room in the usual month; dated slow months that come too soon are said instead', async () => {
    const tight = quick(together(three({ spend: [{ id: 'r', cat: 'housing.rent', value: E(2500), cadence: monthly(1), prov: conf }, { id: 'loan', cat: 'housing.rent', label: 'Second flat', value: E(2050), cadence: monthly(1), prov: conf }] }), 'yes'))
    ok(tight.verdict.lean?.holdBackPossible === false && tight.verdict.lean.holdBack === null, JSON.stringify(tight.verdict.lean))
    const byMonth = [1000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000]
    const soon = quick(person({ incomes: [{ id: 'farm', label: 'Farm', value: E(1900), byMonth, cadence: monthly(28), net: true, stability: 'variable', prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(1600), cadence: monthly(1), prov: conf }] }))
    ok(soon.status === 'timing_gap' && soon.verdict.lean.holdBackPossible === false && /January/.test(soon.verdict.lean.text), JSON.stringify(soon.verdict.lean))
  })

  // Data round: the Saudi pack from the second check, the gold source, and no null in any sentence.
  const sa = (extra = {}) => person({ country: 'SA', planCur: 'SAR', incomes: [{ id: 'inc', label: 'Pay', value: E(9000, 'SAR'), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }], accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(6000, 'SAR'), prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(3000, 'SAR'), cadence: monthly(1), prov: conf }], ...extra })

  await test('DATA-SA', 'a Saudi resident: the Saudi inflation range, nothing Egyptian, and items not held reported rather than borrowed', async () => {
    const plan = quick(sa({ goals: [{ id: 'g', label: 'Car', target: E(40000, 'SAR'), deadline: '2028-12-01', indexed: true, prov: conf }] }))
    const m = plan.n.market
    ok(m.pack === 'approved' && m.values.inflation?.base === 0.018 && m.values.weekend?.join() === 'fri,sat' && m.values.currency === 'SAR', JSON.stringify(m.values))
    const held = Object.fromEntries((m.items ?? []).map((x) => [x.item, x.held]))
    ok(held.inflation === true && held.liquidRate === false && held.termRate === false && held.gold === false, JSON.stringify(m.items))
    ok(plan.n.inflationRange?.low === 0.017 && plan.n.inflationRange?.high === 0.019 && plan.n.goals[0].indexed, JSON.stringify(plan.n.inflationRange))
    ok(plan.n.threshold.basis === 'none' && plan.n.threshold.apr === null, `no local saver rate: ${JSON.stringify(plan.n.threshold)}`)
    ok(plan.warnings.some((w) => w.code === 'not_held' && /saving rate/.test(w.detail) && /gold/.test(w.detail)), 'saving rates and gold reported as not held')
    ok(!/EGP|Egypt|12\.7|18\.75|5,?810/.test(JSON.stringify({ w: plan.warnings, q: plan.questions, t: plan.n.threshold, m: m.values })), 'nothing Egyptian')
    const COUNTRIES = (await imp('./data/countries.js')).COUNTRIES
    ok(COUNTRIES.SA.policyRate?.status === 'information' && /owner/.test(COUNTRIES.SA.inflation.note ?? ''), 'policy rate is information only; the approval note is kept')
  })

  await test('DATA-GOLD', 'gold: 24, 21 and 18 karat from the one 21 karat price, with the one-price note; a Saudi resident gets "no local gold price held"', async () => {
    const g = (mg, purity) => quick(person({ country: 'EG', planCur: 'EGP', incomes: [{ id: 'inc', label: 'Pay', value: E(20000, 'EGP'), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(5000, 'EGP'), cadence: monthly(1), prov: conf }], accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(9000, 'EGP'), prov: conf }, { id: 'gold', label: 'Gold', type: 'gold', role: 'store', balance: { mg, purity }, prov: conf }] }))
    const val = (p) => p.n.stores.find((x) => x.id === 'gold')?.minor
    ok(val(g(10000, 875)) === 5810000 && val(g(10000, 750)) === 4980000 && val(g(10000, 1000)) === 6640000, `${val(g(10000, 875))} ${val(g(10000, 750))} ${val(g(10000, 1000))}`)
    const p = g(10000, 750)
    ok(p.n.goldNote?.text === "Valued at one market price; a dealer's buying price is lower." && p.n.goldNote.strings?.key, JSON.stringify(p.n.goldNote))
    const COUNTRIES = (await imp('./data/countries.js')).COUNTRIES
    ok(/asset_prices/.test(COUNTRIES.EG.gold21k.source) && COUNTRIES.EG.gold24k?.value === 6640 && COUNTRIES.EG.gold18k?.value === 4980 && /derived/.test(COUNTRIES.EG.gold18k.source), 'the Egypt pack names the app\'s price table and the derived karats')
    const s = quick(sa({ accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(6000, 'SAR'), prov: conf }, { id: 'gold', label: 'Gold', type: 'gold', role: 'store', balance: { mg: 10000, purity: 875 }, prov: conf }] }))
    ok(s.warnings.some((w) => w.id === 'gold' && /no local gold price held/.test(w.detail)) && !s.n.stores.some((x) => x.id === 'gold'), JSON.stringify(s.warnings.map((w) => w.detail)))
    const F = await imp('./engine/fields.js')
    const out = A.answerFromFields(person({ country: 'EG', planCur: 'EGP', answered: [] }), 'savings.any', { savings: [{ kind: 'Gold (grams of 21 karat)', amount: '10', karat: '18 karat' }] }, '2026-12-01')
    ok(out.result === 'applied' && out.profile.accounts.some((a) => a.balance?.purity === 750 && a.balance.mg === 10000), `18 karat accepted in an answer: ${out.reason ?? ''}`)
    ok(F, 'fields loaded')
  })

  await test('NULLTEXT', 'no engine sentence shows null, undefined or NaN (lean month with no cash date)', async () => {
    const lean = together(three({}, 2500), 'yes')
    const plan = quick(lean)
    const bad = await brokenTexts(plan, lean)
    ok(bad.length === 0, bad.join(' | '))
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let checks = 0
  const failed = []
  const passed = []
  await runN2({
    ok: (c, m) => { checks++; assert.ok(c, m) },
    test: async (id, name, fn) => { try { await fn(); passed.push(id) } catch (e) { failed.push(`${id}: ${e.message.split('\n')[0]}`) } },
  })
  console.log(`n2 checks: ${checks}; passed ${passed.join(', ') || 'none'}`)
  for (const f of failed) console.log(`FAILED ${f}`)
  if (failed.length) process.exitCode = 1
}
