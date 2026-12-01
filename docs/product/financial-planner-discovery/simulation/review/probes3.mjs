// Third probe: adding a small variable income lowers a goal (invariant 9 in spirit).
import { buildPlan } from '../engine/plan.js'
import { SNAPSHOT } from '../data/snapshot.js'
const E = (amt) => ({ amt, cur: 'EGP' })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const egp = (m) => Math.round(m / 100)
const p = {
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(15000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }, { id: 'sav', label: 'Savings', role: 'savings', balance: E(10000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries'],
  spend: [{ id: 'sp.food', cat: 'housing.rent', value: E(10000), cadence: { type: 'monthly', day: 1 }, prov: conf }],
  goals: [{ id: 'g', label: 'Wedding', target: E(200000), deadline: '2027-12-01', priority: 1, prov: conf }],
}
const a = buildPlan(p, SNAPSHOT, { sensitivity: false })
const q = structuredClone(p); q.incomes.push({ id: 'inc.gig', label: 'Weekend gig', value: E(500), cadence: { type: 'monthly', day: 15 }, net: true, stability: 'variable', prov: conf })
const b = buildPlan(q, SNAPSHOT, { sensitivity: false })
const f = (pl, id) => egp(pl.alloc.lines.find((l) => l.id === id)?.funded ?? 0)
console.log(`income ${egp(a.alloc.income)} -> ${egp(b.alloc.income)}; reserve months ${a.reserve.months} -> ${b.reserve.months}; full reserve ${f(a, 'reserve.full')} -> ${f(b, 'reserve.full')}; goal ${f(a, 'g')} -> ${f(b, 'g')}`)
