// S2: the check-n5.mjs tests S1 deferred (they need intake, the adapter or the validation people).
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
const DONE: Loose = ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any', 'debts.any', 'gameya.any', 'stock.any', 'utilities.bills', 'debts.more:no']


  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const R = await imp('./intake/resolve.js')
  const A = await imp('./intake/answers.js')
  const { explain, topicsFor } = await imp('./engine/explain.js')
  const quick = (p: Loose, opts: Loose = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra: Loose = {}) => ({
    id: 'n', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(30000), cadence: monthly(25), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(20000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', label: 'Groceries', value: E(3000), cadence: monthly(), prov: conf }],
    answered: [...DONE],
    ...extra,
  })
  const card = (extra: Loose = {}) => ({ id: 'card.credit', label: 'Credit card', type: 'credit', accountId: 'acc', balance: E(31000), limit: E(45000), apr: 36, consequence: 'standard', prov: conf, ...extra })
  const openOf = (p: Loose) => quick(p).questions.map((q: Loose) => q.id)

  await test('N5-1', 'a card\'s payment is never lost: an answer about a card\'s payment writes the card, and "Keep what I have" keeps every figure on file', async () => {
    const p = person({ cards: [card()] })
    const out = A.answerChecked(p, 'debt.payment:card.credit', [{ domain: 'debts', data: { creditor: 'Credit card', kind: 'credit_card', payment: E(1550), cadence: monthly(20) } }])
    ok(out.result === 'applied' && out.profile.cards[0].payment?.amt === 1550 && out.profile.cards[0].balance.amt === 31000 && !(out.profile.pending ?? []).length, `${out.result} ${out.reason ?? ''} ${JSON.stringify(out.profile.cards[0])} ${JSON.stringify(out.profile.pending)}`)
    const d = quick(out.profile).debts.perDebt.find((x: Loose) => x.id === 'card.credit')
    ok(d && d.monthly === 155000, `the plan pays it: ${JSON.stringify(d?.monthly)}`)
    // The same figure arriving as a "same as" card: keep fills what the held record lacks and overwrites nothing.
    const [c] = R.resolve(p, [{ id: 'c1', domain: 'debts', data: { creditor: 'Credit card', kind: 'credit_card', payment: E(1550), cadence: monthly(20) }, quote: 'I pay 1,550 on the card on the 20th', certainty: 'explicit' }], { utterance: 'I pay 1,550 on the card on the 20th' })
    const kept = A.answerChecked(R.apply(p, [c], {}, {}), 'card:c1', [{ choice: 'Keep what I have' }]).profile
    ok(kept.cards[0].payment?.amt === 1550 && kept.cards[0].balance.amt === 31000 && (kept.debts ?? []).length === 0, JSON.stringify(kept.cards[0]))
  })

  await test('N5-2', 'a batch applies in order and again after each answer, so a question opened by an earlier answer is accepted; what still matches nothing is kept and shown first', async () => {
    const p = person({ car: undefined })
    const out = A.answerBatch(p, [{ q: 'car.fuel', facts: [{ domain: 'spend', data: { cat: 'transport.fuel', value: E(1200), cadence: monthly() } }] }, { q: 'car.owned', facts: [{ choice: 'Yes' }] }], { openOf, at: '2026-12-01' })
    ok(out.results.map((r: Loose) => r.result).join() === 'applied,applied' && out.profile.spend.some((s: Loose) => s.cat === 'transport.fuel' && s.value.amt === 1200), JSON.stringify(out.results))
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
    const q = questionsView(p, SNAPSHOT, []).questions.find((x: Loose) => x.id === 'payments:fee')
    ok(q?.fields?.some((f: Loose) => f.key === 'count') && q.fields.some((f: Loose) => f.key === 'months'), JSON.stringify(q?.fields))
    const bad = A.answerChecked(p, 'payments:fee', [{ choice: 'One payment of several' }])
    ok(bad.result === 'rejected' && /"count"/.test(bad.reason) && /"months"/.test(bad.reason) && /\{ "choice": "One payment of several", "count": 2, "months": "2, 9" \}/.test(bad.reason), bad.reason)
    const good = A.answerChecked(p, 'payments:fee', [{ choice: 'One payment of several', count: 2, months: '2, 9' }])
    ok(good.result === 'applied' && good.profile.irregular[0].payments.length === 2, good.reason)
  })

  // ---- D40: credit cards ----
  const payer = (mode: Loose, extra: Loose = {}) => person({
    cards: [card({ paysInFull: mode, ...(mode === 'yes' ? { balance: E(3000) } : { payment: E(1500) }), dueDay: 5, ...extra })],
    spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', label: 'Groceries', value: E(3000), cadence: monthly(), paidBy: 'card.credit', prov: conf }],
    answered: [...DONE, 'card.inFull:card.credit', 'card.costs:card.credit', 'card.due:card.credit'],
  })

  await test('D40-4', 'each credit card is asked once whether it is paid in full, which costs go on it, and its due day', async () => {
    const p = person({ cards: [card()] })
    const qs = quick(p).questions
    const inFull = qs.find((q: Loose) => q.id === 'card.inFull:card.credit')
    const costs = qs.find((q: Loose) => q.id === 'card.costs:card.credit')
    const due = qs.find((q: Loose) => q.id === 'card.due:card.credit')
    ok(inFull?.ask === 'Do you usually pay this card in full each month?' && inFull.options.join('|') === 'Yes|No|Not sure', JSON.stringify(inFull))
    ok(costs?.ask === 'Which of your costs go on this card?' && costs.options.includes('Groceries') && costs.options.includes('Rent'), JSON.stringify(costs))
    ok(due?.ask === "Which day is the card's payment due?", JSON.stringify(due))
    let st = A.answerFromFields(p, 'card.inFull:card.credit', { choice: 'No', payment: '1500' }, { question: inFull }).profile
    st = A.answerFromFields(st, 'card.costs:card.credit', { choice: ['Groceries'] }, { question: costs }).profile
    st = A.answerFromFields(st, 'card.due:card.credit', { day: 5 }, { question: due }).profile
    ok(st.cards[0].paysInFull === 'no' && st.cards[0].payment.amt === 1500 && st.cards[0].dueDay === 5 && st.spend.find((s: Loose) => s.id === 'f').paidBy === 'card.credit', JSON.stringify({ c: st.cards[0], s: st.spend }))
    ok(!quick(st).questions.some((q: Loose) => q.id.startsWith('card.inFull') || q.id.startsWith('card.costs') || q.id.startsWith('card.due')), 'asked once')
  })



  await test('D40-8', 'removing a card asks about its debt and clears its links; removing a card\'s debt reopens the card balance question; no debt points at a missing card', async () => {
    const p = payer('no')
    const out = A.answerChecked(p, 'card.due:card.credit', [{ domain: 'cards', remove: true }])
    ok(out.result === 'applied' && !out.profile.cards.some((c: Loose) => c.id === 'card.credit') && !out.profile.spend.some((s: Loose) => s.paidBy), JSON.stringify(out.profile.spend))
    const plan = quick(out.profile)
    ok(plan.warnings.some((w: Loose) => w.code === 'paid_by_cleared') && plan.questions.some((q: Loose) => q.id === 'card:removed.card.credit'), plan.questions.map((q: Loose) => q.id).join())
    const keep = A.answerChecked(out.profile, 'card:removed.card.credit', [{ choice: 'Keep it as a plain debt' }]).profile
    ok(keep.debts.some((d: Loose) => d.value.amt === 31000 && !d.cardId && d.payment.amt === 1500), JSON.stringify(keep.debts))
    const drop = A.answerChecked(out.profile, 'card:removed.card.credit', [{ choice: 'Remove its debt too' }]).profile
    ok(!(drop.debts ?? []).length && !quick(drop).n.debts.length, 'removed with it')
    const linked = person({ cards: [card()], debts: [{ id: 'dv', label: 'Visa', creditor: 'Bank', kind: 'credit_card', value: E(31000), payment: E(1550), cardId: 'card.credit', prov: conf }], answered: [...DONE, 'card.balance:card.credit'] })
    const gone = A.answerChecked(linked, 'debt.apr:dv', [{ domain: 'debts', remove: true }]).profile
    ok(!quick(gone).n.debts.some((d: Loose) => d.id === 'card.credit') && quick(gone).questions.some((q: Loose) => q.id === 'card.balance:card.credit'), 'nothing re-created silently: the balance question reopens')
    const orphan = quick(person({ debts: [{ id: 'dv', label: 'Visa', creditor: 'Bank', kind: 'credit_card', value: E(5000), payment: E(500), cardId: 'card.none', prov: conf }] }))
    ok(orphan.n.debts.every((d: Loose) => !d.cardId) && orphan.warnings.some((w: Loose) => w.code === 'card_missing'), 'a debt naming a missing card is kept as a plain debt, with a warning')
  })

