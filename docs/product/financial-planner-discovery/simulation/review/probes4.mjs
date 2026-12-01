// Fourth probe: R-01 with a plan in "ok" mode, and R-05 through apply().
import { buildPlan } from '../engine/plan.js'
import { SNAPSHOT } from '../data/snapshot.js'
import { resolve, apply } from '../intake/resolve.js'
const E = (amt) => ({ amt, cur: 'EGP' })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const egp = (m) => Math.round(m / 100)
const p = {
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(40000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(8000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries'],
  spend: [{ id: 'sp.rent', cat: 'housing.rent', value: E(6000), cadence: { type: 'monthly', day: 1 }, prov: conf }, { id: 'sp.util', cat: 'utilities.electricity', value: E(500), cadence: { type: 'monthly', day: 10 }, prov: conf }],
  irregular: [{ id: 'ir.school', cat: 'education.school', label: 'School fees', value: E(15000), due: '2026-12-20', prov: conf }],
}
const plan = buildPlan(p, SNAPSHOT)
const s = plan.sinking[0]
console.log(`R-01: mode ${plan.alloc.mode}, school funded ${egp(s.funded)} of ${egp(s.amount)}, shortAtDue ${egp(s.shortAtDue)}, ledger gap ${plan.cashflow.firstGapDate}, min balance ${egp(plan.cashflow.minBalance)}, level ${plan.quality.level}`)
const p0 = plan.cashflow.periods[0]
console.log(`  first period ${p0.start}..${p0.end}: income ${egp(p0.income)}, due ${egp(p0.dueTotal)}, spread ${egp(p0.spread)}, transfer ${egp(p0.transfer)}, end balance ${egp(p0.endBalance)}; cash on hand on 2026-12-20 is at most ${egp(8000 * 100 - 6000 * 100 - 500 * 100)} against a 15000 bill`)

const prof = { spend: [{ id: 's1', cat: 'family.support', value: E(3000), label: 'Mother', cadence: { type: 'monthly' } }], debts: [{ id: 'd1', creditor: 'CIB', kind: 'bank_loan', label: 'Car loan', value: E(90000), payment: E(3000) }] }
const props = resolve(prof, [
  { id: 'n1', domain: 'spend', data: { cat: 'family.support', label: 'Sister', value: E(1000), cadence: { type: 'monthly' } }, quote: 'I give my sister 1000' },
  { id: 'n2', domain: 'debts', data: { creditor: 'CIB', kind: 'bank_loan', label: 'Personal loan', value: E(40000) }, quote: 'another CIB loan of 40000' },
])
const acc = apply(prof, props, {}, { at: 'x' })
console.log('R-05 accept:', JSON.stringify(acc.spend.map((x) => [x.label, x.value.amt])), JSON.stringify(acc.debts.map((x) => [x.label, x.value.amt, x.payment?.amt])))
const rej = apply(prof, props, { n1: 'reject', n2: 'reject' }, { at: 'x' })
console.log('R-05 reject:', JSON.stringify(rej.spend.map((x) => [x.label, x.value.amt])), JSON.stringify(rej.debts.map((x) => [x.label, x.value.amt])))
