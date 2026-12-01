// Second batch of adversarial probes (document 17).
import { buildPlan } from '../engine/plan.js'
import { stable } from '../engine/money.js'
import { SNAPSHOT } from '../data/snapshot.js'
import { PERSONAS, stages } from '../data/personas.js'

const S = (id) => structuredClone(stages(PERSONAS.find((p) => p.id === id)).s2)
const E = (amt) => ({ amt, cur: 'EGP' })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const egp = (m) => (m == null ? m : Math.round(m / 100))
const line = (plan, id) => plan.alloc.lines.find((l) => l.id === id)
const probe = (name, fn) => { console.log(`\n### ${name}`); try { fn() } catch (e) { console.log('  CRASH:', e.message) } }
const base = () => ({
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(20000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries'],
  spend: [], debts: [], goals: [], irregular: [],
})

probe('Q1 negative debt payment invents money', () => {
  const p = base()
  p.spend = [{ id: 'sp.out', cat: 'food.eating_out', value: E(30000), cadence: { type: 'monthly' }, prov: conf }]
  p.debts = [{ id: 'd.neg', label: 'Refund?', creditor: 'Shop', kind: 'store', value: E(5000), payment: E(-5000), consequence: 'priority', prov: conf }]
  const plan = buildPlan(p, SNAPSHOT)
  const funded = plan.alloc.lines.reduce((s, l) => s + Math.max(0, l.funded), 0)
  console.log('  income', egp(plan.alloc.income), 'positive funding handed out', egp(funded), 'eating out', egp(line(plan, 'sp.out').funded), 'level', plan.quality.level)
})

probe('Q2 payment below interest, rate under the costly threshold', () => {
  const p = base()
  p.debts = [{ id: 'd.l', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(100000), payment: E(1000), apr: 15, consequence: 'standard', prov: conf }]
  const plan = buildPlan(p, SNAPSHOT)
  const d = plan.debts.perDebt[0]
  console.log('  never', d.never, 'months', d.months, 'mode', plan.alloc.mode, 'free', egp(plan.alloc.free), 'level', plan.quality.level, 'question about it', plan.questions.filter((q) => q.id.includes('d.l')).map((q) => q.id))
})

probe('Q3 flat-quoted loan classified against an APR threshold', () => {
  // 18% flat over 36 months: payment = P(1 + 0.18*3)/36
  const P = 100000; const pay = Math.round((P * (1 + 0.18 * 3)) / 36)
  let lo = 0; let hi = 2
  for (let k = 0; k < 100; k++) { const r = (lo + hi) / 2; const pv = (pay * (1 - (1 + r / 12) ** -36)) / (r / 12); if (pv > P) lo = r; else hi = r }
  const p = base()
  p.debts = [{ id: 'd.car', label: 'Car loan', creditor: 'Bank', kind: 'bank_loan', value: E(P), payment: E(pay), apr: 18, consequence: 'standard', prov: conf }]
  const plan = buildPlan(p, SNAPSHOT)
  console.log(`  18% flat, 36 months: payment ${pay}, effective APR ${(lo * 100).toFixed(1)}%; engine costly? ${plan.alloc.costlyTarget !== null} (threshold ${plan.alloc.costlyThreshold}); projected interest ${egp(plan.debts.chosen.totalInterest)} vs contractual ${pay * 36 - P}`)
})

probe('Q4 more income lowers a goal (structural, via reserve months)', () => {
  const findCase = () => {
    for (let amt = 1000; amt <= 4000; amt += 100) {
      const a = S('layla'); a.incomes.find((i) => i.id === 'inc.family').value.amt = amt
      const pa = buildPlan(a, SNAPSHOT, { sensitivity: false })
      const b = structuredClone(a); b.incomes.push({ id: 'inc.gig', label: 'Weekend gig', value: E(400), cadence: { type: 'monthly', day: 15 }, net: true, stability: 'variable', prov: conf })
      const pb = buildPlan(b, SNAPSHOT, { sensitivity: false })
      const g = (pl) => pl.alloc.lines.filter((l) => l.kind === 'goal').reduce((s, l) => s + l.funded, 0)
      if (g(pb) < g(pa)) return `family allowance ${amt}: income ${egp(pa.alloc.income)} -> ${egp(pb.alloc.income)}, goal funded ${egp(g(pa))} -> ${egp(g(pb))}, full reserve ${egp(line(pa, 'reserve.full').funded)} -> ${egp(line(pb, 'reserve.full').funded)}`
    }
    return 'no case found'
  }
  console.log(' ', findCase())
})

probe('Q5 which part of the whole plan changes with record order', () => {
  const k = S('karim')
  const a = buildPlan(k, SNAPSHOT)
  const b = buildPlan({ ...k, spend: [...k.spend].reverse(), debts: [...k.debts].reverse() }, SNAPSHOT)
  for (const key of Object.keys(a)) if (stable(a[key]) !== stable(b[key])) console.log('  differs:', key, key === 'meta' ? `${a.meta.inputHash} vs ${b.meta.inputHash}` : '')
})

probe('Q6 annual bonus: ledger silently scales transfers', () => {
  const p = base()
  p.incomes.push({ id: 'inc.bonus', label: 'Yearly bonus', value: E(60000), cadence: { type: 'annual', month: 7 }, net: true, stability: 'fixed', prov: conf })
  p.goals = [{ id: 'g', label: 'Flat deposit', target: E(400000), deadline: '2028-12-01', priority: 1, prov: conf }]
  const plan = buildPlan(p, SNAPSHOT, { sensitivity: false })
  const monthlyT = plan.alloc.lines.filter((l) => ['reserve', 'goal', 'sinking', 'debt_extra', 'debt_flex', 'longterm'].includes(l.kind)).reduce((s, l) => s + l.funded, 0)
  console.log('  monthly plan transfers', egp(monthlyT), 'x3 =', egp(3 * monthlyT), '| ledger planned over 92 days', egp(plan.cashflow.transfersPlanned), 'made', egp(plan.cashflow.transfersMade), 'reported deferred', egp(plan.cashflow.transfersPlanned - plan.cashflow.transfersMade))
})

probe('Q7 horizon truncation: transfers in shared periods change with the window', () => {
  const h = S('hassan')
  const a = buildPlan(h, SNAPSHOT, { policy: { horizonDays: 95 }, sensitivity: false }).cashflow.periods
  const b = buildPlan(h, SNAPSHOT, { policy: { horizonDays: 100 }, sensitivity: false }).cashflow.periods
  for (const pa of a) { const pb = b.find((x) => x.start === pa.start); if (pb && pb.transfer !== pa.transfer) console.log(`  period ${pa.start}: transfer ${egp(pa.transfer)} (95d) vs ${egp(pb.transfer)} (100d), hold ${egp(pa.holdForNext)} vs ${egp(pb.holdForNext)}`) }
})

probe('Q8 gam\'eya after payout is a debt, before payout is savings: engine treats both the same', () => {
  const k = S('karim')
  const g = k.gameya[0]
  const before = buildPlan(k, SNAPSHOT, { sensitivity: false })
  k.gameya[0] = { ...g, payoutDate: '2026-10-01' } // already collected
  const after = buildPlan(k, SNAPSHOT, { sensitivity: false })
  console.log('  contribution funded (payout ahead)', egp(line(before, g.id).funded), '| (payout already taken)', egp(line(after, g.id).funded), '| school fees pace', egp(before.n.irregular.find((x) => x.cat === 'education.school').pace), '->', egp(after.n.irregular.find((x) => x.cat === 'education.school').pace))
})

probe('Q9 reserve target vs inflation over the reserve horizon', () => {
  const k = buildPlan(S('karim'), SNAPSHOT)
  const r = k.reserve
  const months = r.horizon
  const infl = SNAPSHOT.inflationYoY.rate
  console.log(`  full target ${egp(r.fullTarget)} at today's prices; same essentials in ${months} months at ${infl * 100}%: ${egp(Math.round(r.fullTarget * (1 + infl) ** (months / 12)))}; starter weeks basis: 3 weeks of essentials+payments = ${egp(r.starterTarget)}, JPMC 2.8 weeks of take-home income = ${egp(Math.round((k.alloc.income * 12 * 2.8) / 52))}`)
})

probe('Q10 questions: car ranked below subscriptions', () => {
  const p = base(); delete p.car; p.answered = p.answered.filter((x) => x !== 'subs.any')
  const plan = buildPlan(p, SNAPSHOT)
  console.log('  order:', plan.questions.map((q) => `${q.id}(${q.stake})`).join(' > '))
})

probe('Q11 costly threshold uses an illiquid 3-year certificate; card with unknown APR never costly', () => {
  const p = base()
  p.debts = [{ id: 'd.c', label: 'Card', creditor: 'Visa', kind: 'credit_card', value: E(45000), payment: E(900), consequence: 'standard', prov: conf }]
  const plan = buildPlan(p, SNAPSHOT)
  console.log('  costly target', plan.alloc.costlyTarget, 'free', egp(plan.alloc.free), 'card months', plan.debts.perDebt[0].months, 'interest', egp(plan.debts.perDebt[0].interest), 'level', plan.quality.level)
})
