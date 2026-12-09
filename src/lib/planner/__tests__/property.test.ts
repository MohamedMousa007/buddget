// check.mjs part 5: a few hundred seeded random profiles keep the invariants, show no null, undefined, NaN or raw
// key, and give one plan whatever order their lists come in. The generator is the prototype's, unchanged; its 300
// profiles run as six tests of 50, each with the n6 edge states (built through intake).
import { describe, test } from 'vitest'
import { buildPlan } from '../engine/plan'
import { SCENARIOS } from '../engine/allocate'
import { stable } from '../money'
import { SNAPSHOT } from '../__fixtures__/snapshot'
import type { Loose } from '../types'
import { base, conf, E, invariants, ok } from './support/invariants'
import { brokenTexts, rawKeys } from './support/texts'
import { edgeStates } from './support/cards'

interface Case { k: number; first: Loose; later: Loose; shuffled: Loose }
function generate(): Case[] {
  let seed = 20261201
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const pick = (xs: Loose) => xs[Math.floor(rnd() * xs.length)]
  const amt = (max: Loose) => Math.round(rnd() * max * 100) / 100
  const cadences = [{ type: 'monthly' }, { type: 'monthly', day: 5 }, { type: 'weekly', anchor: '2026-12-03' }, { type: 'semimonthly', days: [1, 15] }, { type: 'annual', month: 6 }, { type: 'once', date: '2027-02-10' }, { type: 'quarterly', anchor: '2026-12-20' }, undefined]
  const cats = ['housing.rent', 'food.groceries', 'utilities.mobile', 'food.eating_out', 'family.support', 'giving.zakat', 'education.school', 'leisure.travel', 'transport.fuel']
  const out: Case[] = []
  for (let k = 0; k < 300; k++) {
    const p = base()
    const seasonal = rnd() < 0.15
    p.incomes = [{ id: 'i1', label: 'Pay', value: E(amt(40000)), cadence: seasonal ? { type: 'monthly', day: 28 } : pick([{ type: 'monthly', day: 27 }, { type: 'weekly', anchor: '2026-12-04' }, { type: 'irregular' }, { type: 'monthly', window: [10, 20] }]), net: true, stability: seasonal ? 'seasonal' : pick(['fixed', 'variable']), ...(seasonal ? { byMonth: Array.from({ length: 12 }, () => amt(30000)) } : {}), prov: conf }]
    p.accounts = [{ id: 'a1', label: 'Bank', role: 'spending', balance: E(amt(20000)), prov: conf }, { id: 'a2', label: 'Save', role: 'savings', balance: E(amt(50000)), prov: conf }]
    if (rnd() < 0.2) p.accounts.push({ id: 'a3', label: 'Cert', type: 'certificate', role: 'savings', balance: E(amt(60000)), maturesOn: pick([undefined, '2027-05-01']), prov: conf })
    p.spend = Array.from({ length: 1 + Math.floor(rnd() * 6) }, (_, i) => ({ id: `s${i}`, cat: pick(cats), value: E(amt(9000)), cadence: pick(cadences), prov: conf }))
    p.debts = Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => ({ id: `d${i}`, label: `D${i}`, creditor: `C${i}`, kind: pick(['bank_loan', 'credit_card', 'installment', 'family', 'other']), value: E(amt(100000)), payment: rnd() < 0.8 ? E(amt(5000)) : undefined, apr: rnd() < 0.6 ? Math.round(rnd() * 60) : undefined, rateType: rnd() < 0.2 ? 'flat' : undefined, horizonMonths: rnd() < 0.3 ? 12 : undefined, cadence: rnd() < 0.15 ? { type: 'once', date: '2027-03-20' } : undefined, consequence: pick([undefined, 'legal', 'priority', 'standard']), prov: conf }))
    p.goals = Array.from({ length: Math.floor(rnd() * 3) }, (_, i) => ({ id: `g${i}`, label: `G${i}`, target: E(amt(200000)), deadline: pick(['2027-03-01', '2027-09-01', '2028-06-01', undefined]), priority: 1 + Math.floor(rnd() * 3), saved: rnd() < 0.3 ? E(amt(5000)) : undefined, heldIn: pick([undefined, 'a1', 'a2']), prov: conf }))
    p.gameya = rnd() < 0.3 ? [{ id: 'gm', label: 'Circle', contribution: E(amt(3000)), payout: E(amt(30000)), payoutDate: pick(['2026-10-01', '2027-04-01']), endsOn: pick([undefined, '2027-08-01']), prov: conf }] : []
    const owedIds = [...p.debts.map((d: Loose) => d.id), ...p.spend.map((s: Loose) => s.id), 'gm']
    p.prefs = {
      ...(rnd() < 0.4 ? { debtOrder: [...owedIds].sort(() => rnd() - 0.5).slice(0, Math.floor(rnd() * owedIds.length) + 1) } : {}),
      ...(rnd() < 0.3 ? { trims: Object.fromEntries(p.spend.map((s: Loose) => [s.id, amt(3000)])) } : {}),
      ...(rnd() < 0.3 ? { savingsRate: Math.round(rnd() * 25) } : {}),
    }
    // Any plan currency the snapshot holds (or none), any country (with a pack, a proposed one, or none).
    p.planCur = pick(['EGP', 'EGP', 'USD', 'KWD', 'JPY', 'SAR', 'EUR', 'AFN'])
    p.country = pick(['EG', 'EG', 'SA', 'FR', 'US'])
    const firstState = structuredClone(p)
    // and the same hash. Order inside a record (a ranking, twelve months) is meaning and is kept.
    if (rnd() < 0.3) p.incomes.push({ id: 'i2', label: 'Side work', value: E(amt(9000)), low: E(amt(2000)), cadence: { type: 'monthly', day: 15 }, net: true, stability: 'variable', prov: conf })
    // D40: a credit card sometimes, paid in full or not, with costs on it, and a debt that may name a card that is gone.
    if (rnd() < 0.35) {
      p.cards = [{ id: 'k1', label: 'Card', type: 'credit', balance: E(amt(20000)), limit: E(amt(60000)), apr: Math.round(rnd() * 40), payment: E(amt(3000)), paysInFull: pick(['yes', 'no', 'not_sure', undefined]), dueDay: pick([undefined, 5, 20]), prov: conf }]
      for (const x of p.spend) if (rnd() < 0.4) x.paidBy = 'k1'
      if (rnd() < 0.3) p.debts.push({ id: 'dk', label: 'Card debt', creditor: 'Bank', kind: 'credit_card', value: E(amt(9000)), payment: E(amt(900)), cardId: pick(['k1', 'k9']), prov: conf })
    }
    p.answered = ['debts.any', 'goals.any', 'subs.any', ...(rnd() < 0.5 ? ['income.slowTogether'] : [])]
    p.rejected = [{ id: 'debts.x.0', quote: null, at: null, removedBy: 'q:a' }, { id: 'debts.x.0', quote: null, at: null, removedBy: 'q:b' }, { id: 'c1', quote: 'z' }]
    const q = structuredClone(p)
    for (const key of Object.keys(q)) if (Array.isArray(q[key])) q[key].sort(() => rnd() - 0.5).reverse()
    out.push({ k, first: firstState, later: p, shuffled: q })
  }
  return out
}

const CASES = generate()

describe('PROP seeded random profiles', () => {
  for (let chunk = 0; chunk < 6; chunk++) {
    test(`PROP profiles ${chunk * 50} to ${chunk * 50 + 49}`, { timeout: 120_000 }, async () => {
      for (const { k, first: p, later, shuffled } of CASES.slice(chunk * 50, chunk * 50 + 50)) {
        for (const scenario of SCENARIOS) {
          const plan = buildPlan(p, SNAPSHOT, { sensitivity: false, options: k % 10 === 0, scenario })
          invariants(plan, `random #${k} ${scenario}`)
          const bad = await brokenTexts(plan, p)
          const raw = await rawKeys(plan, p)
          ok(raw.length === 0, `random #${k} ${scenario}: a raw key is shown: ${raw[0]}`)
          ok(bad.length === 0, `random #${k} ${scenario} ${p.country}/${p.planCur}: ${bad[0]}`)
        }
        // n6: the states that reach the rarer strings, in this profile's country and currency.
        for (const [name, st] of Object.entries<Loose>(await edgeStates(p))) {
          const ep = buildPlan(st, SNAPSHOT, { sensitivity: false, options: false })
          const bad = [...await brokenTexts(ep, st), ...await rawKeys(ep, st)]
          ok(bad.length === 0, `random #${k} ${name} ${p.country}/${p.planCur}: ${bad[0]}`)
        }
        const one = buildPlan(later, SNAPSHOT, { sensitivity: false, options: false })
        const two = buildPlan(shuffled, SNAPSHOT, { sensitivity: false, options: false })
        ok(one.meta.inputHash === two.meta.inputHash && stable(one) === stable(two), `random #${k}: shuffled lists change the plan`)
      }
    })
  }
})
