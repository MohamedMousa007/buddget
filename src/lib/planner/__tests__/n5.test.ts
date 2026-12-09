import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp } from './support/modules'
import { brokenTexts, rawKeys } from './support/texts'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }



const E = (amt: Loose, cur: Loose = 'EGP'): Loose => ({ amt, cur })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const DONE = ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any', 'debts.any', 'gameya.any', 'stock.any', 'utilities.bills', 'debts.more:no']


  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const { explain, topicsFor } = await imp('./engine/explain.js')
  const quick = (p: Loose, opts: Loose = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra: Loose = {}): Loose => ({
    id: 'n', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(30000), cadence: monthly(25), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(20000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', label: 'Groceries', value: E(3000), cadence: monthly(), prov: conf }],
    answered: [...DONE],
    ...extra,
  })
  const card = (extra: Loose = {}): Loose => ({ id: 'card.credit', label: 'Credit card', type: 'credit', accountId: 'acc', balance: E(31000), limit: E(45000), apr: 36, consequence: 'standard', prov: conf, ...extra })
  const openOf = (p: Loose) => quick(p).questions.map((q: Loose) => q.id)

  // ---- D40: credit cards ----
  const payer = (mode: Loose, extra: Loose = {}) => person({
    cards: [card({ paysInFull: mode, ...(mode === 'yes' ? { balance: E(3000) } : { payment: E(1500) }), dueDay: 5, ...extra })],
    spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', label: 'Groceries', value: E(3000), cadence: monthly(), paidBy: 'card.credit', prov: conf }],
    answered: [...DONE, 'card.inFull:card.credit', 'card.costs:card.credit', 'card.due:card.credit'],
  })

  test('D40-5/6', 'a cost on the card is spending for the month but leaves cash on the card\'s due day; full payers pay last statement, no interest; carriers grow the balance and are told so', async () => {
    const full = quick(payer('yes'))
    const pf = full.cards.find((c: Loose) => c.id === 'card.credit')
    ok(full.alloc.lines.some((l: Loose) => l.id === 'f' && l.want === 300000), 'groceries are spending in the month')
    const due = full.cashflow.periods.flatMap((x: Loose) => x.due)
    ok(!due.some((e: Loose) => e.label === 'Groceries') && due.some((e: Loose) => e.label === 'Credit card payment' && e.date === '2026-12-05' && e.amount === 300000), JSON.stringify(due.filter((e: Loose) => /card|Groceries/i.test(e.label))))
    ok(pf.available === 4200000 && pf.mode === 'full' && pf.interestMonthly === 0 && !full.n.debts.some((d: Loose) => d.id === 'card.credit'), JSON.stringify(pf))
    ok(!full.alloc.lines.some((l: Loose) => l.ref === 'card.credit'), 'counted once: no second amount for the card in the month')
    const carry = quick(payer('no'))
    const pc = carry.cards.find((c: Loose) => c.id === 'card.credit')
    ok(pc.mode === 'carry' && pc.payment === 150000 && pc.growing === true && /^You put EGP 3,000 on the card each month and pay EGP 1,500: the balance grows by about EGP [\d,]+ a month\.$/.test(pc.growthText?.text ?? '') && pc.growthText.strings?.key, JSON.stringify(pc.growthText))
    ok(typeof pc.limitReachedOn === 'string' && /reaches its limit/.test(pc.limitText?.text ?? ''), JSON.stringify(pc.limitText))
    ok(!carry.cashflow.periods.flatMap((x: Loose) => x.due).some((e: Loose) => e.label === 'Groceries'), 'carrier: card spending is not cash out')
    const d = carry.debts.perDebt.find((x: Loose) => x.id === 'card.credit')
    ok(d && d.monthly === 150000 && !d.date, 'the stated payment is debt service and the balance does not clear while it grows')
    const unsure = quick(payer('not_sure'))
    const pu = unsure.cards.find((c: Loose) => c.id === 'card.credit')
    ok(pu.mode === 'carry' && pu.assumed === true && unsure.status !== 'ok' && unsure.questions.some((q: Loose) => q.id === 'card.inFull:card.credit' && q.critical), `${unsure.status} ${JSON.stringify(pu.assumed)}`)
  })

  test('D40-7', 'never counted twice: over a year, cash out for the card equals spending plus interest minus the change in balance, to the minor unit', async () => {
    for (const mode of ['yes', 'no']) {
      const c = quick(payer(mode)).cards[0]
      const y = c.year
      ok(y.cashOut === y.spending + y.interest - y.balanceChange && y.spending === 12 * 300000 && (mode === 'yes' ? y.interest === 0 : y.interest > 0), `${mode}: ${JSON.stringify(y)}`)
      const ledger = quick(payer(mode)).cashflow.periods.flatMap((x: Loose) => x.due).filter((e: Loose) => e.label === 'Credit card payment').map((e: Loose) => e.amount)
      ok(ledger.every((a: Loose, k: Loose) => a === c.months[k].payment), `${mode}: ledger payments ${ledger} match the card months`)
    }
  })

  test('D40-9', 'explanations: how the card works in this plan, and why a cost is not taken from cash on its day', async () => {
    const p = payer('no')
    const plan = quick(p)
    const ids = topicsFor(plan).map((x: Loose) => x.id)
    ok(ids.includes('card:card.credit') && ids.includes('paidby:f'), ids.join())
    const a = explain(plan, p, 'card:card.credit')
    const b = explain(plan, p, 'paidby:f')
    ok(a.title === 'How does my card work in this plan?' && a.paragraphs.some((x: Loose) => x.includes(plan.cards[0].growthText.text)), JSON.stringify(a.paragraphs))
    ok(b.title === 'Why is this cost not taken from my cash on its day?' && b.paragraphs.some((x: Loose) => /goes on Credit card/.test(x)), JSON.stringify(b.paragraphs))
  })
