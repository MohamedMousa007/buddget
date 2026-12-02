// Fixes after the third independent run (n4). Each test is synthetic: a general rule, not a person.
// Run by check.mjs; on its own, `node check-n4.mjs` runs all and lists failures (used to show each failing first).
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const E = (amt, cur = 'EGP') => ({ amt, cur })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const said = (quote) => ({ source: 'typed', status: 'confirmed', certainty: 'explicit', at: '2026-12-01', quote })
const monthly = (day) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const imp = (p) => import(new URL(p, import.meta.url))
const DONE = ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any', 'debts.any', 'gameya.any', 'stock.any', 'utilities.bills']

export async function runN4(t) {
  const { ok, test } = t
  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const R = await imp('./intake/resolve.js')
  const A = await imp('./intake/answers.js')
  const F = await imp('./engine/fields.js')
  const quick = (p, opts = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra = {}) => ({
    id: 'n', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(30000), cadence: monthly(25), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(20000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }],
    answered: [...DONE],
    ...extra,
  })
  const asks = (plan, id) => plan.questions.find((q) => q.id === id)
  const fill = (f, k = 0) => f.kind === 'amount' ? '100' : f.kind === 'day' ? 5 : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? 4 : f.kind === 'count' ? 2
    : f.kind === 'text' ? `Item ${k}` : f.kind === 'choice' ? (f.multi ? [f.options[0]] : f.options[0]) : f.kind === 'list' ? [Object.fromEntries(f.rows.map((r) => [r.key, fill(r, k)]))] : undefined
  const nanny = { id: 'c8', domain: 'spend', data: { cat: 'family.childcare', label: 'Nanny', value: E(5000), cadence: monthly() }, certainty: 'explicit', quote: 'The nanny is 5,000 a month',
    options: [{ key: 'usual', label: 'Nanny is 5,000 a month', data: { cat: 'family.childcare', label: 'Nanny', value: E(5000), cadence: monthly() } }, { key: 'last', label: 'Nanny was 4,500 last month', data: { cat: 'family.childcare', label: 'Nanny', value: E(4500), cadence: monthly() } }] }
  const utter = 'The nanny is 5,000 a month. Last month she took 4,500.'

  await test('N4-1', 'a card is judged option by option, and a dropped card that carried an amount is asked about and warned until answered or dismissed', async () => {
    const [c] = R.resolve(person(), [nanny], { utterance: utter })
    ok(!c.checks.includes('amount_not_in_quote'), `the 5,000 is in the words: ${c.checks}`)
    ok(c.options.find((o) => o.key === 'last').checks?.includes('amount_not_in_quote'), 'the option whose amount is not in the quote is marked on its own')
    for (const [how, decisions] of [['rejected', { c8: 'reject' }], ['left untapped with a red check', {}]]) {
      const red = how === 'rejected' ? c : { ...c, checks: [...c.checks, 'amount_not_in_quote'], action: 'create', options: undefined }
      const p = R.apply(person(), [red], decisions, { at: '2026-12-01' })
      const plan = quick(p)
      const q = asks(plan, 'mentioned:c8')
      ok(q && q.critical && q.ask === 'You mentioned "The nanny is 5,000 a month". What is the amount, and how often?' && q.strings?.ask?.key, `${how}: ${JSON.stringify(q)}`)
      ok(plan.warnings.some((w) => w.code === 'mentioned_not_planned' && w.id === 'c8'), `${how}: warned`)
      const out = A.answerFromFields(p, 'mentioned:c8', { choice: 'No, leave it out' }, { question: q })
      ok(out.result === 'applied' && !asks(quick(out.profile), 'mentioned:c8') && !quick(out.profile).warnings.some((w) => w.code === 'mentioned_not_planned'), `${how}: dismissed by the person: ${out.reason}`)
      const add = A.answerFromFields(p, 'mentioned:c8', { choice: 'Yes, add it', amount: '5000', often: 'Every month' }, { question: q })
      ok(add.result === 'applied' && add.profile.spend.some((s) => s.cat === 'family.childcare' && s.value.amt === 5000) && !asks(quick(add.profile), 'mentioned:c8'), `${how}: added: ${add.reason}`)
    }
    const plain = R.apply(person(), [{ id: 'x', action: 'create', domain: 'answered', data: 'subs.any', checks: [] }], { x: 'reject' }, {})
    ok(!quick(plain).questions.some((q) => q.id.startsWith('mentioned:')), 'nothing carried an amount: nothing to ask')
  })

  await test('N4-2', '"same as this one?" offers keep, use the new one, keep both, the bundle options when one may contain the other, and a way out; dropping an explicit figure is said', async () => {
    const base = person({ spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'med', cat: 'health.medicine', label: 'Medicine', value: E(800), cadence: monthly(), prov: said('800 for medicine') }] })
    const [c] = R.resolve(base, [{ id: 'c1', domain: 'spend', data: { cat: 'health.medicine', label: 'Medicines', value: E(850), cadence: monthly() }, certainty: 'explicit', quote: 'medicines about 850 a month' }], { utterance: 'medicines about 850 a month' })
    ok(c.action === 'clarify' && c.options.map((o) => o.key).join() === 'keep,update,add,none', c.options.map((o) => o.key).join())
    ok(c.options[0].label === 'Keep what I have' && /^Use the new one/.test(c.options[1].label) && /this drops your 800 for Medicine/.test(c.options[1].label) && c.options[2].label === 'They are two different things: keep both' && c.options[3].label === 'None of these: I will add it myself', c.options.map((o) => o.label).join(' | '))
    ok(c.options.every((o) => o.strings?.key), 'every option has a key')
    const p = R.apply(base, [c], {}, {})
    ok(A.answerChecked(p, 'card:c1', [{ choice: 'Same as "Medicine": update it' }]).result === 'applied', 'the old label still picks "use the new one"')
    const kept = A.answerChecked(p, 'card:c1', [{ choice: 'Keep what I have' }]).profile
    ok(kept.spend.find((s) => s.id === 'med').value.amt === 800, 'keep keeps the figure')
    const bundle = person({ spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'b', cat: 'health.insurance', label: 'Insurance, school bus and club', value: E(9500), cadence: monthly(), prov: said('9,500 for insurance, the school bus and the club') }] })
    const [d] = R.resolve(bundle, [{ id: 'c2', domain: 'spend', data: { cat: 'health.insurance', label: 'Insurance', value: E(2000), cadence: monthly() }, certainty: 'explicit', quote: 'insurance is 2,000 a month' }], { utterance: 'insurance is 2,000 a month' })
    ok(d.options.map((o) => o.key).join() === 'keep,update,add,inside,split,none' && /already inside "Insurance, school bus and club"/.test(d.options[3].label) && /^Replace "Insurance, school bus and club" with separate amounts/.test(d.options[4].label), d.options.map((o) => o.label).join(' | '))
    const pb = R.apply(bundle, [d], {}, {})
    const inside = A.answerChecked(pb, 'card:c2', [{ choice: 'inside' }]).profile
    ok(inside.spend.length === 2 && quick(inside).alloc.lines.filter((l) => l.group === 'health' || l.id === 'b').reduce((s, l) => s + l.want, 0) === 950000, 'already inside: nothing added, no double count')
    const split = A.answerChecked(pb, 'card:c2', [{ choice: 'split' }]).profile
    const total = split.spend.filter((s) => s.id !== 'r').reduce((s, x) => s + x.value.amt, 0)
    ok(split.spend.length === 3 && total === 9500 && split.spend.some((s) => s.label === 'Insurance' && s.value.amt === 2000), `split keeps the total: ${JSON.stringify(split.spend.map((s) => [s.label, s.value.amt]))}`)
    const two = person({ incomes: [{ id: 'i1', label: 'Day work', value: E(2100), cadence: { type: 'irregular' }, stability: 'variable', net: true, prov: conf }, { id: 'i2', label: 'Brother', value: E(1000), cadence: monthly(), net: true, prov: conf }] })
    const [e] = R.resolve(two, [{ id: 'c3', domain: 'incomes', data: { label: 'Day work (sewing and cleaning)', value: E(3000), cadence: { type: 'irregular' }, stability: 'variable' }, certainty: 'approximate', quote: 'in the best month 3,000' }], { utterance: 'in the best month 3,000' })
    ok(e.options[0].key === 'keep' && e.options[0].label === 'Keep what I have', 'several lookalikes: keep is still there, first')
  })

  await test('N4-3', 'every card option is usable through the card\'s own fields; grams come from the words; every card has a way out that clears it', async () => {
    const gold = { id: 'c4', domain: 'accounts', data: { label: 'Gold', type: 'gold', role: 'store', balance: { mg: 15000 } }, certainty: 'explicit', quote: 'I took 15 grams of gold from my uncle Gamal',
      options: [{ key: 'holding', label: 'Gold I hold (15 grams)', data: { label: 'Gold', type: 'gold', role: 'store', balance: { mg: 15000 } } }, { key: 'borrowed', label: 'Gold I borrowed from my uncle and owe back', domain: 'debts', data: { label: 'Gold from uncle', creditor: 'Uncle', kind: 'family', consequence: 'relational' } }] }
    const p = R.apply(person(), R.resolve(person(), [gold], { utterance: 'I took 15 grams of gold from my uncle Gamal' }), {}, {})
    const plan = quick(p)
    const q = asks(plan, 'card:c4')
    ok(q && q.options.at(-1) === 'None of these: I will add it myself', JSON.stringify(q?.options))
    const fields = F.fieldsFor(q, p)
    ok(fields.some((f) => f.key === 'karat'), `the card asks the karat it needs: ${fields.map((f) => f.key)}`)
    const out = A.answerFromFields(p, 'card:c4', { choice: 'Gold I borrowed from my uncle and owe back', karat: '21 karat' }, { question: q })
    ok(out.result === 'applied' && out.profile.debts.some((d) => d.value?.mg === 15000 && d.value.purity === 875) && !out.profile.pending, `borrowed gold: ${out.reason}`)
    // Every option of every card kind, through the card's own fields only.
    const cards = [gold, nanny, { id: 'c5', domain: 'irregular', data: { cat: 'insurance.health', label: 'Insurance', value: E(420), due: '2027-02-15' }, quote: 'insurance bill comes in February, 420 I think', options: [{ key: 'health', label: 'Health insurance', data: { cat: 'health.insurance', label: 'Health insurance', value: E(420), due: '2027-02-15' } }, { key: 'car', label: 'Car insurance', data: { cat: 'transport.car_insurance', label: 'Car insurance', value: E(420), due: '2027-02-15' } }] }]
    for (const c of cards) {
      const words = `${c.quote}. Last month she took 4,500.`
      const pp = R.apply(person(), R.resolve(person(), [c], { utterance: words }), {}, {})
      const qq = asks(quick(pp), `card:${c.id}`)
      for (const label of qq.options) {
        const fs = F.fieldsFor(qq, pp)
        const values = Object.fromEntries(fs.filter((f) => f.key !== 'choice').map((f) => [f.key, f.key === 'karat' ? '21 karat' : fill(f)]))
        const r = A.answerFromFields(pp, `card:${c.id}`, { ...values, choice: label }, { question: qq })
        ok(r.result === 'applied' && !(r.profile.pending ?? []).some((x) => x.id === c.id), `card ${c.id} "${label}": ${r.reason}`)
      }
      const none = A.answerChecked(pp, `card:${c.id}`, [{ choice: 'None of these: I will add it myself' }]).profile
      ok(quick(none).status !== 'needs_info' && !quick(none).questions.some((x) => x.id === `mentioned:${c.id}`), `card ${c.id}: the way out clears the plan and is the person's own dismissal`)
    }
  })

  await test('N4-4', 'a known cost may have several dated payments a year; the card asks whole year or one of several; pacing follows each date', async () => {
    const fee = { id: 'fee', cat: 'education.school', label: 'School fees', value: E(24000), due: '2027-02-10', prov: said('school fees 24,000 a term') }
    const p = person({ irregular: [fee] })
    const q = asks(quick(p), 'payments:fee')
    ok(q && q.ask === 'Is EGP 24,000 the whole year or one payment of several?' && q.strings?.ask?.key, JSON.stringify(q?.ask))
    const one = A.answerFromFields(p, 'payments:fee', { choice: 'One payment of several', count: 2, months: '2, 9' }, { question: q })
    const ir = quick(one.profile).n.irregular.filter((x) => x.label.startsWith('School fees'))
    ok(one.result === 'applied' && ir.length === 2 && ir.every((x) => x.amount === 2400000) && ir.map((x) => x.due).join() === '2027-02-10,2027-09-10', `${one.reason} ${JSON.stringify(ir.map((x) => [x.due, x.amount]))}`)
    const whole = A.answerFromFields(p, 'payments:fee', { choice: 'The whole year', count: 3, months: '2, 6, 10' }, { question: q })
    const w = quick(whole.profile).n.irregular.filter((x) => x.label.startsWith('School fees'))
    ok(w.length === 3 && w.reduce((s, x) => s + x.amount, 0) === 2400000, JSON.stringify(w.map((x) => [x.due, x.amount])))
    ok(!asks(quick(one.profile), 'payments:fee'), 'answered once')
    // "Another payment of the same thing": one record, two dated payments, never a wrong yearly figure plus a term.
    const [c] = R.resolve(p, [{ id: 'c7', domain: 'irregular', data: { cat: 'education.school', label: 'School fees second term', value: E(24000), due: '2027-09-15' }, certainty: 'explicit', quote: 'the second term is 24,000 due on September 15th' }], { utterance: 'the second term is 24,000 due on September 15th' })
    const after = A.answerChecked(R.apply(p, [c], {}, {}), 'card:c7', [{ choice: 'another' }]).profile
    const items = quick(after).n.irregular
    ok(after.irregular.length === 1 && items.length === 2 && items.reduce((s, x) => s + x.amount, 0) === 4800000, JSON.stringify(after.irregular))
  })

  await test('N4-5', 'a date not in the words is held as assumed and asked; a goal from words asks full price or saving, and by when', async () => {
    const mk = (quote) => R.resolve(person(), [{ id: 'c1', domain: 'irregular', data: { cat: 'education.school', label: 'School fees', value: E(24000), due: '2027-01-15' }, certainty: 'explicit', quote }], { utterance: quote })[0]
    ok(mk('school fees 24,000').checks.includes('date_not_in_quote') && !R.RED_CHECKS.has('date_not_in_quote'), 'no date in the words')
    ok(!mk('school fees 24,000 due January 15th').checks.includes('date_not_in_quote') && !mk('مصاريف المدرسة 24,000 في يناير').checks.includes('date_not_in_quote') && !mk('school fees 24,000 next month').checks.includes('date_not_in_quote'), 'a month or a relative date in the words counts')
    const p = R.apply(person(), [mk('school fees 24,000')], {}, { at: '2026-12-01' })
    const rec = p.irregular[0]
    ok(rec.prov.dateAssumed === true, 'stored as assumed')
    const q = asks(quick(p), `date.when:${rec.id}`)
    ok(q && q.critical && q.ask === 'When is School fees due?', JSON.stringify(q))
    const out = A.answerFromFields(p, `date.when:${rec.id}`, { date: '2027-02-01' }, { question: q })
    ok(out.result === 'applied' && out.profile.irregular[0].due === '2027-02-01' && !asks(quick(out.profile), `date.when:${rec.id}`), out.reason)
    const g = person({ goals: [{ id: 'g', label: 'Flat', target: E(1500000), deadline: '2029-01-01', prov: { ...said('a flat for a million and a half'), dateAssumed: true } }] })
    const gp = quick(g)
    ok(asks(gp, 'goal.price:g')?.ask === 'Is EGP 1,500,000 the full price, or what you need to save?' && asks(gp, 'goal.when:g')?.ask === 'By when do you want Flat?', gp.questions.map((x) => x.id).join())
    const saving = A.answerFromFields(g, 'goal.price:g', { choice: 'The full price', amount: '500000' }, { question: asks(gp, 'goal.price:g') })
    ok(saving.result === 'applied' && saving.profile.goals[0].target.amt === 500000 && saving.profile.goals[0].price?.amt === 1500000, `${saving.reason} ${JSON.stringify(saving.profile.goals[0])}`)
  })

  await test('N4-6', 'a debt paid out of money sent to family is shown as paid from it, with its own clear date; never "pays 0, clears never"', async () => {
    const p = person({
      spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'sup', cat: 'family.support', label: 'Parents', value: E(5000), cadence: monthly(), covers: ['loan'], prov: conf }],
      debts: [{ id: 'd', label: 'Parents\' loan', creditor: 'Bank', kind: 'bank_loan', value: E(12000), payment: E(1000), apr: 0, cadence: monthly(5), paidFrom: 'Parents', prov: conf }],
    })
    const d = quick(p).debts.perDebt.find((x) => x.id === 'd')
    ok(d.paidFrom === 'Parents' && d.monthly === 100000 && d.never === false && d.months === 12 && d.date, JSON.stringify(d))
  })

  await test('N4-7', 'month-by-month income records are the slow and usual months: no fallback guess', async () => {
    const months = [30000, 80000, 40000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000]
    const p = person({ incomes: months.map((amt, k) => ({ id: `m${k + 1}`, label: `Shop month ${k + 1}`, value: E(amt), cadence: { type: 'annual', month: k + 1 }, net: true, stability: 'variable', prov: conf })) })
    const plan = quick(p)
    ok(!plan.n.incomes.some((i) => i.basisFallback) && !plan.questions.some((q) => q.id.startsWith('income.low:')), 'no fallback, no slow-month question')
    ok(plan.n.lean?.basis === 'household_low' && plan.n.lean.income === 200000, JSON.stringify(plan.n.lean))
    const bonus = quick(person({ incomes: [...person().incomes, { id: 'b', label: 'Bonus', value: E(10000), cadence: { type: 'annual', month: 6 }, net: true, stability: 'variable', prov: conf }] }))
    ok(bonus.status === 'ok' && !bonus.verdict.lean?.shortOnNeeds, `a yearly bonus does not make a slow month: ${bonus.status} ${JSON.stringify(bonus.verdict.lean)}`)
  })

  await test('N4-8', 'a short week the person\'s own un-earmarked savings cover is ok, with a note; timing_gap only when nothing reachable covers it', async () => {
    const tight = { accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(100), prov: conf }] }
    const free = quick(person({ accounts: [...tight.accounts, { id: 'sav', label: 'Savings', type: 'savings', role: 'savings', balance: E(24000), prov: conf }] }))
    ok(free.cashflow.timingGap > 0 && free.status === 'ok' && /^Your savings cover a short week of EGP [\d,]+ on \d{4}-\d{2}-\d{2}\.$/.test(free.cashflow.note?.text ?? '') && free.cashflow.note.strings?.key, `${free.status} ${JSON.stringify(free.cashflow.note)}`)
    const earmarked = quick(person({ accounts: [...tight.accounts, { id: 'sav', label: 'Savings', type: 'savings', role: 'savings', balance: E(24000), prov: conf }], goals: [{ id: 'g', label: 'Car', target: E(90000), saved: E(24000), heldIn: 'sav', deadline: '2028-01-01', prov: conf }] }))
    ok(earmarked.status === 'timing_gap', `earmarked savings do not count: ${earmarked.status}`)
    ok(quick(person(tight)).status === 'timing_gap', 'nothing reachable: timing_gap')
  })

  await test('N4-9', 'an update from the words keeps the name the person gave at setup and stores the new wording as an alias; either name finds the record', async () => {
    const p = person({ accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(20000), prov: conf }, { id: 'umrah', label: 'Umrah savings account', type: 'savings', role: 'savings', balance: E(60000), prov: { source: 'setup', status: 'confirmed' } }] })
    const [c] = R.resolve(p, [{ id: 'c19', domain: 'accounts', data: { label: 'Umrah account', type: 'savings', role: 'savings', balance: E(60000) }, certainty: 'explicit', quote: '60,000 in a separate account for Umrah' }], { utterance: '60,000 in a separate account for Umrah' })
    const after = A.answerChecked(R.apply(p, [c], {}, {}), 'card:c19', [{ choice: 'update' }]).profile
    const acc = after.accounts.find((x) => x.id === 'umrah')
    ok(acc.label === 'Umrah savings account' && acc.aliases?.includes('Umrah account'), JSON.stringify(acc))
    const g = { ...after, goals: [{ id: 'g', label: 'Umrah', target: E(90000), deadline: '2027-10-01', prov: conf }] }
    for (const name of ['Umrah savings account', 'Umrah account']) {
      const out = A.answerChecked(g, 'goal.earmark:g', [{ domain: 'goals', data: { saved: E(60000), heldIn: name } }])
      ok(out.result === 'applied' && out.profile.goals[0].heldIn === 'umrah', `${name}: ${out.reason} ${out.profile.goals[0].heldIn}`)
    }
  })

  await test('N4-10/11', 'the harness prints the plan\'s own status and verdict, and the run-out date with the version it belongs to', async () => {
    const { summarise } = await imp('./validation/harness.mjs')
    const noIncome = person({ incomes: [], accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(40000), prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'out', cat: 'food.eating_out', value: E(1400), cadence: monthly(), prov: conf }] })
    const plan = buildPlan(noIncome, SNAPSHOT, { sensitivity: false })
    const text = summarise(plan, 'synthetic')
    ok(text.includes(`verdict: ${plan.status}`) && text.includes(`runs out: ${plan.verdict.runsOutOn} (as you live now: lifestyle in full, nothing moved to savings)`), text.split('\n').filter((l) => /verdict|runs out/.test(l)).join(' / '))
    const open = buildPlan({ ...person(), housing: undefined }, SNAPSHOT, { sensitivity: false })
    const t2 = summarise(open, 'synthetic')
    ok(open.status === 'needs_info' && !/\(ok\)/.test(t2) && t2.includes('verdict: needs_info'), t2.split('\n').filter((l) => /shortfall|verdict/.test(l)).join(' / '))
  })


  await test('K6-TEXT', 'a dated payment funded under K6 states its arithmetic and labels its dates; the figures are the plan\'s', async () => {
    const { explain } = await imp('./engine/explain.js')
    const p = person({ debts: [{ id: 'tr', label: 'Trust receipt', creditor: 'Trader', kind: 'other', value: E(60000), cadence: { type: 'once', date: '2027-03-20' }, consequence: 'legal', prov: conf }] })
    const plan = quick(p)
    const d = plan.debts.perDebt.find((x) => x.id === 'tr')
    const line = plan.alloc.lines.find((l) => l.id === 'tr#min')
    const s = d.setAside
    ok(s && s.amount === d.balance && s.perMonth === line.want && s.months === 3 && s.due === '2027-03-20', JSON.stringify(s))
    ok(s.text === 'EGP 60,000 is due on 20 Mar 2027, in 3 months, so EGP 20,000 a month is set aside.' && s.strings?.key, s.text)
    ok(s.dateText === `Set aside in full by ${s.fullByText}; paid on 20 Mar 2027.` && s.dateStrings?.key && !/clears/.test(s.dateText), s.dateText)
    ok(line.why?.text === s.text, 'the line carries the sentence')
    const all = [...explain(plan, p, 'debt:tr').paragraphs, ...explain(plan, p, 'line:tr#min').paragraphs, ...explain(plan, p, 'debts.when').paragraphs].join(' ')
    ok(all.includes(s.text) && all.includes(s.dateText) && !/Trust receipt clears|it clears on/.test(all), all)
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let checks = 0
  const failed = []
  const passed = []
  await runN4({
    ok: (c, m) => { checks++; assert.ok(c, m) },
    test: async (id, name, fn) => { try { await fn(); passed.push(id) } catch (e) { failed.push(`${id}: ${e.message.split('\n')[0]}`) } },
  })
  console.log(`n4 checks: ${checks}; passed ${passed.join(', ') || 'none'}`)
  for (const f of failed) console.log(`FAILED ${f}`)
  if (failed.length) process.exitCode = 1
}
