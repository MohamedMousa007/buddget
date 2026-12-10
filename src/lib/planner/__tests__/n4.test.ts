import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp } from './support/modules'
import { brokenTexts, rawKeys } from './support/texts'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }



const E = (amt: Loose, cur: Loose = 'EGP'): Loose => ({ amt, cur })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const said = (quote: Loose): Loose => ({ source: 'typed', status: 'confirmed', certainty: 'explicit', at: '2026-12-01', quote })
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const DONE = ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any', 'debts.any', 'gameya.any', 'stock.any', 'utilities.bills']


  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const F = await imp('./engine/fields.js')
  const quick = (p: Loose, opts: Loose = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra: Loose = {}): Loose => ({
    id: 'n', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(30000), cadence: monthly(25), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(20000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }],
    answered: [...DONE],
    ...extra,
  })
  const asks = (plan: Loose, id: Loose) => plan.questions.find((q: Loose) => q.id === id)
  const fill = (f: Loose, k: Loose = 0) => f.kind === 'amount' ? '100' : f.kind === 'day' ? 5 : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? 4 : f.kind === 'count' ? 2
    : f.kind === 'text' ? `Item ${k}` : f.kind === 'choice' ? (f.multi ? [f.options[0]] : f.options[0]) : f.kind === 'list' ? [Object.fromEntries(f.rows.map((r: Loose) => [r.key, fill(r, k)]))] : undefined
  const nanny = { id: 'c8', domain: 'spend', data: { cat: 'family.childcare', label: 'Nanny', value: E(5000), cadence: monthly() }, certainty: 'explicit', quote: 'The nanny is 5,000 a month',
    options: [{ key: 'usual', label: 'Nanny is 5,000 a month', data: { cat: 'family.childcare', label: 'Nanny', value: E(5000), cadence: monthly() } }, { key: 'last', label: 'Nanny was 4,500 last month', data: { cat: 'family.childcare', label: 'Nanny', value: E(4500), cadence: monthly() } }] }
  const utter = 'The nanny is 5,000 a month. Last month she took 4,500.'

  test('N4-6', 'a debt paid out of money sent to family is shown as paid from it, with its own clear date; never "pays 0, clears never"', async () => {
    const p = person({
      spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'sup', cat: 'family.support', label: 'Parents', value: E(5000), cadence: monthly(), covers: ['loan'], prov: conf }],
      debts: [{ id: 'd', label: 'Parents\' loan', creditor: 'Bank', kind: 'bank_loan', value: E(12000), payment: E(1000), apr: 0, cadence: monthly(5), paidFrom: 'Parents', prov: conf }],
    })
    const d = quick(p).debts.perDebt.find((x: Loose) => x.id === 'd')
    ok(d.paidFrom === 'Parents' && d.monthly === 100000 && d.never === false && d.months === 12 && d.date, JSON.stringify(d))
  })

  test('N4-7', 'month-by-month income records are the slow and usual months: no fallback guess', async () => {
    const months = [30000, 80000, 40000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000]
    const p = person({ incomes: months.map((amt, k): Loose => ({ id: `m${k + 1}`, label: `Shop month ${k + 1}`, value: E(amt), cadence: { type: 'annual', month: k + 1 }, net: true, stability: 'variable', prov: conf })) })
    const plan = quick(p)
    ok(!plan.n.incomes.some((i: Loose) => i.basisFallback) && !plan.questions.some((q: Loose) => q.id.startsWith('income.low:')), 'no fallback, no slow-month question')
    ok(plan.n.lean?.basis === 'household_low' && plan.n.lean.income === 200000, JSON.stringify(plan.n.lean))
    const bonus = quick(person({ incomes: [...person().incomes, { id: 'b', label: 'Bonus', value: E(10000), cadence: { type: 'annual', month: 6 }, net: true, stability: 'variable', prov: conf }] }))
    ok(bonus.status === 'ok' && !bonus.verdict.lean?.shortOnNeeds, `a yearly bonus does not make a slow month: ${bonus.status} ${JSON.stringify(bonus.verdict.lean)}`)
  })

  test('N4-8', 'a short week the person\'s own un-earmarked savings cover is ok, with a note; timing_gap only when nothing reachable covers it', async () => {
    const tight = { accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(100), prov: conf }] }
    const free = quick(person({ accounts: [...tight.accounts, { id: 'sav', label: 'Savings', type: 'savings', role: 'savings', balance: E(24000), prov: conf }] }))
    ok(free.cashflow.timingGap > 0 && free.status === 'ok' && /^Your savings cover a short week of EGP [\d,]+ on \d{4}-\d{2}-\d{2}\.$/.test(free.cashflow.note?.text ?? '') && free.cashflow.note.strings?.key, `${free.status} ${JSON.stringify(free.cashflow.note)}`)
    const earmarked = quick(person({ accounts: [...tight.accounts, { id: 'sav', label: 'Savings', type: 'savings', role: 'savings', balance: E(24000), prov: conf }], goals: [{ id: 'g', label: 'Car', target: E(90000), saved: E(24000), heldIn: 'sav', deadline: '2028-01-01', prov: conf }] }))
    ok(earmarked.status === 'timing_gap', `earmarked savings do not count: ${earmarked.status}`)
    ok(quick(person(tight)).status === 'timing_gap', 'nothing reachable: timing_gap')
  })


  test('K6-TEXT', 'a dated payment funded under K6 states its arithmetic and labels its dates; the figures are the plan\'s', async () => {
    const { explain } = await imp('./engine/explain.js')
    const p = person({ debts: [{ id: 'tr', label: 'Trust receipt', creditor: 'Trader', kind: 'other', value: E(60000), cadence: { type: 'once', date: '2027-03-20' }, consequence: 'legal', prov: conf }] })
    const plan = quick(p)
    const d = plan.debts.perDebt.find((x: Loose) => x.id === 'tr')
    const line = plan.alloc.lines.find((l: Loose) => l.id === 'tr#min')
    const s = d.setAside
    ok(s && s.amount === d.balance && s.perMonth === line.want && s.months === 3 && s.due === '2027-03-20', JSON.stringify(s))
    ok(s.text === 'EGP 60,000 is due on 20 Mar 2027, in 3 months, so EGP 20,000 a month is set aside.' && s.strings?.key, s.text)
    ok(s.dateText === `Set aside in full by ${s.fullByText}; paid on 20 Mar 2027.` && s.dateStrings?.key && !/clears/.test(s.dateText), s.dateText)
    ok(line.why?.text === s.text, 'the line carries the sentence')
    const all = [...explain(plan, p, 'debt:tr').paragraphs, ...explain(plan, p, 'line:tr#min').paragraphs, ...explain(plan, p, 'debts.when').paragraphs].join(' ')
    ok(all.includes(s.text) && all.includes(s.dateText) && !/Trust receipt clears|it clears on/.test(all), all)
  })
