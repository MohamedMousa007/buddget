// Fixes after the fourth independent run (n5) and credit cards (D40). Each test is synthetic: a general rule.
// Run by check.mjs; on its own, `node check-n5.mjs` runs all and lists failures (used to show each failing first).
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const E = (amt, cur = 'EGP') => ({ amt, cur })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const imp = (p) => import(new URL(p, import.meta.url))
const DONE = ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any', 'debts.any', 'gameya.any', 'stock.any', 'utilities.bills', 'debts.more:no']

export async function runN5(t) {
  const { ok, test } = t
  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const R = await imp('./intake/resolve.js')
  const A = await imp('./intake/answers.js')
  const { explain, topicsFor } = await imp('./engine/explain.js')
  const quick = (p, opts = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra = {}) => ({
    id: 'n', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(30000), cadence: monthly(25), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(20000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', label: 'Groceries', value: E(3000), cadence: monthly(), prov: conf }],
    answered: [...DONE],
    ...extra,
  })
  const card = (extra = {}) => ({ id: 'card.credit', label: 'Credit card', type: 'credit', accountId: 'acc', balance: E(31000), limit: E(45000), apr: 36, consequence: 'standard', prov: conf, ...extra })
  const openOf = (p) => quick(p).questions.map((q) => q.id)

  await test('N5-1', 'a card\'s payment is never lost: an answer about a card\'s payment writes the card, and "Keep what I have" keeps every figure on file', async () => {
    const p = person({ cards: [card()] })
    const out = A.answerChecked(p, 'debt.payment:card.credit', [{ domain: 'debts', data: { creditor: 'Credit card', kind: 'credit_card', payment: E(1550), cadence: monthly(20) } }])
    ok(out.result === 'applied' && out.profile.cards[0].payment?.amt === 1550 && out.profile.cards[0].balance.amt === 31000 && !(out.profile.pending ?? []).length, `${out.result} ${out.reason ?? ''} ${JSON.stringify(out.profile.cards[0])} ${JSON.stringify(out.profile.pending)}`)
    const d = quick(out.profile).debts.perDebt.find((x) => x.id === 'card.credit')
    ok(d && d.monthly === 155000, `the plan pays it: ${JSON.stringify(d?.monthly)}`)
    // The same figure arriving as a "same as" card: keep fills what the held record lacks and overwrites nothing.
    const [c] = R.resolve(p, [{ id: 'c1', domain: 'debts', data: { creditor: 'Credit card', kind: 'credit_card', payment: E(1550), cadence: monthly(20) }, quote: 'I pay 1,550 on the card on the 20th', certainty: 'explicit' }], { utterance: 'I pay 1,550 on the card on the 20th' })
    const kept = A.answerChecked(R.apply(p, [c], {}, {}), 'card:c1', [{ choice: 'Keep what I have' }]).profile
    ok(kept.cards[0].payment?.amt === 1550 && kept.cards[0].balance.amt === 31000 && (kept.debts ?? []).length === 0, JSON.stringify(kept.cards[0]))
  })

  await test('N5-2', 'a batch applies in order and again after each answer, so a question opened by an earlier answer is accepted; what still matches nothing is kept and shown first', async () => {
    const p = person({ car: undefined })
    const out = A.answerBatch(p, [{ q: 'car.fuel', facts: [{ domain: 'spend', data: { cat: 'transport.fuel', value: E(1200), cadence: monthly() } }] }, { q: 'car.owned', facts: [{ choice: 'Yes' }] }], { openOf, at: '2026-12-01' })
    ok(out.results.map((r) => r.result).join() === 'applied,applied' && out.profile.spend.some((s) => s.cat === 'transport.fuel' && s.value.amt === 1200), JSON.stringify(out.results))
    const lost = A.answerBatch(p, [{ q: 'goal.when:nothing', facts: [{ domain: 'goals', data: { label: 'Car', deadline: '2028-01-01' } }] }], { openOf, at: '2026-12-01' })
    ok(lost.results[0].result === 'held' && lost.profile.notApplied?.[0]?.q === 'goal.when:nothing' && lost.profile.notApplied[0].facts[0].data.deadline === '2028-01-01', JSON.stringify(lost))
    ok(quick(lost.profile).notApplied?.length === 1, 'the plan carries what was not applied')
    const { questionsView } = await imp('./validation/harness.mjs')
    const view = questionsView(lost.profile, SNAPSHOT, [])
    ok(view.notApplied?.[0]?.q === 'goal.when:nothing' && Object.keys(view)[0] === 'notApplied', 'the next questions output shows it first, with its figures')
  })

  await test('N5-3', 'the several-payments question offers count and months, and a refused answer says exactly which fields it expects', async () => {
    const p = person({ irregular: [{ id: 'fee', cat: 'education.school', label: 'School fees', value: E(24000), due: '2027-02-10', prov: { ...conf, quote: 'school fees 24,000 a term' } }] })
    const { questionsView } = await imp('./validation/harness.mjs')
    const q = questionsView(p, SNAPSHOT, []).questions.find((x) => x.id === 'payments:fee')
    ok(q?.fields?.some((f) => f.key === 'count') && q.fields.some((f) => f.key === 'months'), JSON.stringify(q?.fields))
    const bad = A.answerChecked(p, 'payments:fee', [{ choice: 'One payment of several' }])
    ok(bad.result === 'rejected' && /"count"/.test(bad.reason) && /"months"/.test(bad.reason) && /\{ "choice": "One payment of several", "count": 2, "months": "2, 9" \}/.test(bad.reason), bad.reason)
    const good = A.answerChecked(p, 'payments:fee', [{ choice: 'One payment of several', count: 2, months: '2, 9' }])
    ok(good.result === 'applied' && good.profile.irregular[0].payments.length === 2, good.reason)
  })

  // ---- D40: credit cards ----
  const payer = (mode, extra = {}) => person({
    cards: [card({ paysInFull: mode, ...(mode === 'yes' ? { balance: E(3000) } : { payment: E(1500) }), dueDay: 5, ...extra })],
    spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', label: 'Groceries', value: E(3000), cadence: monthly(), paidBy: 'card.credit', prov: conf }],
    answered: [...DONE, 'card.inFull:card.credit', 'card.costs:card.credit', 'card.due:card.credit'],
  })

  await test('D40-4', 'each credit card is asked once whether it is paid in full, which costs go on it, and its due day', async () => {
    const p = person({ cards: [card()] })
    const qs = quick(p).questions
    const inFull = qs.find((q) => q.id === 'card.inFull:card.credit')
    const costs = qs.find((q) => q.id === 'card.costs:card.credit')
    const due = qs.find((q) => q.id === 'card.due:card.credit')
    ok(inFull?.ask === 'Do you usually pay this card in full each month?' && inFull.options.join('|') === 'Yes|No|Not sure', JSON.stringify(inFull))
    ok(costs?.ask === 'Which of your costs go on this card?' && costs.options.includes('Groceries') && costs.options.includes('Rent'), JSON.stringify(costs))
    ok(due?.ask === "Which day is the card's payment due?", JSON.stringify(due))
    let st = A.answerFromFields(p, 'card.inFull:card.credit', { choice: 'No', payment: '1500' }, { question: inFull }).profile
    st = A.answerFromFields(st, 'card.costs:card.credit', { choice: ['Groceries'] }, { question: costs }).profile
    st = A.answerFromFields(st, 'card.due:card.credit', { day: 5 }, { question: due }).profile
    ok(st.cards[0].paysInFull === 'no' && st.cards[0].payment.amt === 1500 && st.cards[0].dueDay === 5 && st.spend.find((s) => s.id === 'f').paidBy === 'card.credit', JSON.stringify({ c: st.cards[0], s: st.spend }))
    ok(!quick(st).questions.some((q) => q.id.startsWith('card.inFull') || q.id.startsWith('card.costs') || q.id.startsWith('card.due')), 'asked once')
  })

  await test('D40-5/6', 'a cost on the card is spending for the month but leaves cash on the card\'s due day; full payers pay last statement, no interest; carriers grow the balance and are told so', async () => {
    const full = quick(payer('yes'))
    const pf = full.cards.find((c) => c.id === 'card.credit')
    ok(full.alloc.lines.some((l) => l.id === 'f' && l.want === 300000), 'groceries are spending in the month')
    const due = full.cashflow.periods.flatMap((x) => x.due)
    ok(!due.some((e) => e.label === 'Groceries') && due.some((e) => e.label === 'Credit card payment' && e.date === '2026-12-05' && e.amount === 300000), JSON.stringify(due.filter((e) => /card|Groceries/i.test(e.label))))
    ok(pf.available === 4200000 && pf.mode === 'full' && pf.interestMonthly === 0 && !full.n.debts.some((d) => d.id === 'card.credit'), JSON.stringify(pf))
    ok(!full.alloc.lines.some((l) => l.ref === 'card.credit'), 'counted once: no second amount for the card in the month')
    const carry = quick(payer('no'))
    const pc = carry.cards.find((c) => c.id === 'card.credit')
    ok(pc.mode === 'carry' && pc.payment === 150000 && pc.growing === true && /^You put EGP 3,000 on the card each month and pay EGP 1,500: the balance grows by about EGP [\d,]+ a month\.$/.test(pc.growthText?.text ?? '') && pc.growthText.strings?.key, JSON.stringify(pc.growthText))
    ok(typeof pc.limitReachedOn === 'string' && /reaches its limit/.test(pc.limitText?.text ?? ''), JSON.stringify(pc.limitText))
    ok(!carry.cashflow.periods.flatMap((x) => x.due).some((e) => e.label === 'Groceries'), 'carrier: card spending is not cash out')
    const d = carry.debts.perDebt.find((x) => x.id === 'card.credit')
    ok(d && d.monthly === 150000 && !d.date, 'the stated payment is debt service and the balance does not clear while it grows')
    const unsure = quick(payer('not_sure'))
    const pu = unsure.cards.find((c) => c.id === 'card.credit')
    ok(pu.mode === 'carry' && pu.assumed === true && unsure.status !== 'ok' && unsure.questions.some((q) => q.id === 'card.inFull:card.credit' && q.critical), `${unsure.status} ${JSON.stringify(pu.assumed)}`)
  })

  await test('D40-7', 'never counted twice: over a year, cash out for the card equals spending plus interest minus the change in balance, to the minor unit', async () => {
    for (const mode of ['yes', 'no']) {
      const c = quick(payer(mode)).cards[0]
      const y = c.year
      ok(y.cashOut === y.spending + y.interest - y.balanceChange && y.spending === 12 * 300000 && (mode === 'yes' ? y.interest === 0 : y.interest > 0), `${mode}: ${JSON.stringify(y)}`)
      const ledger = quick(payer(mode)).cashflow.periods.flatMap((x) => x.due).filter((e) => e.label === 'Credit card payment').map((e) => e.amount)
      ok(ledger.every((a, k) => a === c.months[k].payment), `${mode}: ledger payments ${ledger} match the card months`)
    }
  })

  await test('D40-8', 'removing a card asks about its debt and clears its links; removing a card\'s debt reopens the card balance question; no debt points at a missing card', async () => {
    const p = payer('no')
    const out = A.answerChecked(p, 'card.due:card.credit', [{ domain: 'cards', remove: true }])
    ok(out.result === 'applied' && !out.profile.cards.some((c) => c.id === 'card.credit') && !out.profile.spend.some((s) => s.paidBy), JSON.stringify(out.profile.spend))
    const plan = quick(out.profile)
    ok(plan.warnings.some((w) => w.code === 'paid_by_cleared') && plan.questions.some((q) => q.id === 'card:removed.card.credit'), plan.questions.map((q) => q.id).join())
    const keep = A.answerChecked(out.profile, 'card:removed.card.credit', [{ choice: 'Keep it as a plain debt' }]).profile
    ok(keep.debts.some((d) => d.value.amt === 31000 && !d.cardId && d.payment.amt === 1500), JSON.stringify(keep.debts))
    const drop = A.answerChecked(out.profile, 'card:removed.card.credit', [{ choice: 'Remove its debt too' }]).profile
    ok(!(drop.debts ?? []).length && !quick(drop).n.debts.length, 'removed with it')
    const linked = person({ cards: [card()], debts: [{ id: 'dv', label: 'Visa', creditor: 'Bank', kind: 'credit_card', value: E(31000), payment: E(1550), cardId: 'card.credit', prov: conf }], answered: [...DONE, 'card.balance:card.credit'] })
    const gone = A.answerChecked(linked, 'debt.apr:dv', [{ domain: 'debts', remove: true }]).profile
    ok(!quick(gone).n.debts.some((d) => d.id === 'card.credit') && quick(gone).questions.some((q) => q.id === 'card.balance:card.credit'), 'nothing re-created silently: the balance question reopens')
    const orphan = quick(person({ debts: [{ id: 'dv', label: 'Visa', creditor: 'Bank', kind: 'credit_card', value: E(5000), payment: E(500), cardId: 'card.none', prov: conf }] }))
    ok(orphan.n.debts.every((d) => !d.cardId) && orphan.warnings.some((w) => w.code === 'card_missing'), 'a debt naming a missing card is kept as a plain debt, with a warning')
  })

  await test('D40-9', 'explanations: how the card works in this plan, and why a cost is not taken from cash on its day', async () => {
    const p = payer('no')
    const plan = quick(p)
    const ids = topicsFor(plan).map((x) => x.id)
    ok(ids.includes('card:card.credit') && ids.includes('paidby:f'), ids.join())
    const a = explain(plan, p, 'card:card.credit')
    const b = explain(plan, p, 'paidby:f')
    ok(a.title === 'How does my card work in this plan?' && a.paragraphs.some((x) => x.includes(plan.cards[0].growthText.text)), JSON.stringify(a.paragraphs))
    ok(b.title === 'Why is this cost not taken from my cash on its day?' && b.paragraphs.some((x) => /goes on Credit card/.test(x)), JSON.stringify(b.paragraphs))
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let checks = 0
  const failed = []
  const passed = []
  await runN5({
    ok: (c, m) => { checks++; assert.ok(c, m) },
    test: async (id, name, fn) => { try { await fn(); passed.push(id) } catch (e) { failed.push(`${id}: ${e.message.split('\n')[0]}`) } },
  })
  console.log(`n5 checks: ${checks}; passed ${passed.join(', ') || 'none'}`)
  for (const f of failed) console.log(`FAILED ${f}`)
  if (failed.length) process.exitCode = 1
}
