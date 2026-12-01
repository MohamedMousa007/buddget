// Adversarial probes for the planning engine prototype (document 17). Read-only use of the engine.
// Run: node simulation/review/probes.mjs
import { buildPlan } from '../engine/plan.js'
import { stable, hash, toMinor } from '../engine/money.js'
import { SNAPSHOT } from '../data/snapshot.js'
import { PERSONAS, stages } from '../data/personas.js'
import { resolve } from '../intake/resolve.js'
import { cashflow } from '../engine/cashflow.js'
import { POLICY } from '../engine/policy.js'

const S = (id) => structuredClone(stages(PERSONAS.find((p) => p.id === id)).s2)
const E = (amt) => ({ amt, cur: 'EGP' })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const line = (plan, id) => plan.alloc.lines.find((l) => l.id === id)
const egp = (m) => (m == null ? m : Math.round(m / 100))
const probe = (name, fn) => {
  console.log(`\n### ${name}`)
  try { fn() } catch (e) { console.log('  CRASH:', e.message) }
}
const inv = (plan) => {
  const funded = plan.alloc.lines.reduce((s, l) => s + l.funded, 0)
  return { inv1: funded + plan.alloc.free === plan.alloc.income, inv2: plan.alloc.lines.every((l) => l.funded >= 0 && l.funded <= l.want) }
}
const base = () => ({
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(20000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries'],
  spend: [], debts: [], goals: [], irregular: [],
})

probe('P1 known cost due before first payday never hits cash', () => {
  const p = base()
  p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: E(6000), cadence: { type: 'monthly', day: 1 }, prov: conf }]
  p.irregular = [{ id: 'ir.school', cat: 'education.school', label: 'School fees', value: E(15000), due: '2026-12-20', prov: conf }]
  const plan = buildPlan(p, SNAPSHOT)
  const s = plan.sinking[0]
  console.log('  mode', plan.alloc.mode, 'school pace', egp(s.pace), 'funded', egp(s.funded), 'shortAtDue', egp(s.shortAtDue))
  console.log('  ledger firstGapDate', plan.cashflow.firstGapDate, 'minBalance', egp(plan.cashflow.minBalance), 'level', plan.quality.level)
  console.log('  first period', plan.cashflow.periods[0].start, '->', plan.cashflow.periods[0].end, 'income', egp(plan.cashflow.periods[0].income), 'transfer', egp(plan.cashflow.periods[0].transfer))
})

probe('P2 costly-debt pace ignores interest', () => {
  for (const [apr, min] of [[36, 900], [40, 600]]) {
    const p = base()
    p.debts = [{ id: 'd.card', label: 'Card', creditor: 'Visa', kind: 'credit_card', value: E(45000), payment: E(min), cadence: { type: 'monthly', day: 5 }, apr, prov: conf }]
    const plan = buildPlan(p, SNAPSHOT)
    const extra = line(plan, 'd.card#extra')
    const total = (extra?.funded ?? 0) + line(plan, 'd.card#min').funded
    console.log(`  apr ${apr} min ${min}: min+extra = ${egp(total)}/month, policy says clear in ${POLICY.costlyDebtMonths}; projection clears in ${plan.debts.chosen.debts[0].months} months; interest ${egp(plan.debts.chosen.totalInterest)}`)
  }
  const k = buildPlan(S('karim'), SNAPSHOT)
  console.log('  karim 36% card: costly extra line exists?', Boolean(line(k, 'debts.k8#extra')), 'card months', k.debts.perDebt.find((d) => d.kind === 'credit_card').months)
})

probe('P3 negative / NaN / string / huge inputs', () => {
  for (const amt of [-5000, NaN, '7500', 1e15, undefined]) {
    const p = base()
    p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: { amt, cur: 'EGP' }, cadence: { type: 'monthly', day: 1 }, prov: conf }, { id: 'sp.out', cat: 'food.eating_out', value: E(30000), cadence: { type: 'monthly' }, prov: conf }]
    const plan = buildPlan(p, SNAPSHOT)
    console.log(`  rent=${String(amt)}: rent funded ${egp(line(plan, 'sp.rent').funded)}, eating out funded ${egp(line(plan, 'sp.out').funded)} of 30000, free ${egp(plan.alloc.free)}, mode ${plan.alloc.mode}`, inv(plan), 'level', plan.quality.level)
  }
  const p = base(); p.incomes[0].value = E(-20000)
  const plan = buildPlan(p, SNAPSHOT)
  console.log('  negative income: income', egp(plan.alloc.income), 'mode', plan.alloc.mode, 'level', plan.quality.level)
})

probe('P4 unconvertible outflows dropped, readiness unaffected', () => {
  const a = buildPlan(S('salma'), SNAPSHOT)
  const b = buildPlan(S('salma'), { ...SNAPSHOT, fx: {} })
  console.log('  with rate: income', egp(a.alloc.income), 'free', egp(a.alloc.free), 'level', a.quality.level, 'goals', a.goals.map((g) => g.label).join('/'))
  console.log('  no USD rate: income', egp(b.alloc.income), 'free', egp(b.alloc.free), 'level', b.quality.level, 'goals', b.goals.map((g) => g.label).join('/'), 'warnings', b.warnings.length)
  // a SAR-priced goal with no SAR rate
  const n = S('nour'); n.goals.push({ id: 'g.sar', label: 'Hajj (priced in riyals)', target: { amt: 200000, cur: 'SAR' }, deadline: '2027-06-01', priority: 1, prov: conf })
  const c = buildPlan(n, SNAPSHOT)
  console.log('  SAR goal: present in goals?', c.goals.some((g) => g.id === 'g.sar'), 'level', c.quality.level, 'questions about it', c.questions.filter((q) => q.id.includes('g.sar')).length)
})

probe('P5 debt with a payment but no balance vanishes', () => {
  const k = S('karim')
  k.debts.push({ id: 'd.loan', label: 'Personal loan', creditor: 'Bank X', kind: 'bank_loan', payment: E(5000), cadence: { type: 'monthly', day: 3 }, apr: 25, consequence: 'standard', prov: conf })
  const plan = buildPlan(k, SNAPSHOT)
  console.log('  loan in alloc?', plan.alloc.lines.some((l) => l.id.startsWith('d.loan')), 'in ledger?', plan.cashflow.periods.some((pp) => pp.due.some((e) => e.label.includes('Personal'))))
  console.log('  mode', plan.alloc.mode, 'level', plan.quality.level, 'warnings', plan.warnings.map((w) => w.code).join(','), 'questions', plan.questions.map((q) => q.id).join(',') || 'none')
})

probe('P6 cheapest path to "detailed"', () => {
  const p = base()
  p.spend = [{ id: 'sp.mob', cat: 'utilities.mobile', value: E(70), cadence: { type: 'monthly' }, prov: conf }]
  const plan = buildPlan(p, SNAPSHOT)
  console.log('  level', plan.quality.level, 'free', egp(plan.alloc.free), 'of income', egp(plan.alloc.income), 'checklist', plan.quality.checklist.map((c) => `${c.id}:${c.status}`).join(' '))
  const stated = PERSONAS.map((pp) => { const q = buildPlan(stages(pp).s2, SNAPSHOT).quality; return `${pp.id} stated=${q.outgo.stated} est=${q.outgo.estimate}` })
  console.log('  ', stated.join('; '))
  const kar = PERSONAS.find((x) => x.id === 'karim')
  const sch = stages(kar).s1.irregular.find((x) => x.cat === 'education.school')
  console.log('  karim "about 40000" (certainty approximate) stored prov.status =', sch.prov.status)
})

probe('P7 invariant 8: adding confirmed information lowers the level', () => {
  const k = S('karim')
  const before = buildPlan(k, SNAPSHOT).quality.level
  const g = structuredClone(k); g.goals = [...(g.goals ?? []), { id: 'g.car', label: 'New car someday', target: E(500000), prov: conf }]
  const d = structuredClone(k); d.debts.push({ id: 'd.x', label: 'Shop', creditor: 'Shop', kind: 'store', value: E(3000), prov: conf })
  console.log('  karim', before, '-> +goal without date', buildPlan(g, SNAPSHOT).quality.level, '-> +debt without payment', buildPlan(d, SNAPSHOT).quality.level)
})

probe('P8 invariant 9: more income lowers a funded line', () => {
  const y = S('youssef')
  let violations = 0
  let example = null
  let prev = buildPlan(y, SNAPSHOT, { sensitivity: false })
  for (let step = 1; step <= 300; step++) {
    const r = structuredClone(y); r.incomes[0].value.amt = 14000 + step * 0.01
    const cur = buildPlan(r, SNAPSHOT, { sensitivity: false })
    for (const l of prev.alloc.lines) {
      const now = cur.alloc.lines.find((x) => x.id === l.id)?.funded ?? 0
      if (now < l.funded) { violations++; example ??= `${l.id} ${l.funded} -> ${now} at salary ${14000 + step * 0.01}` }
    }
    prev = cur
  }
  console.log('  0.01 EGP salary steps: violations', violations, 'e.g.', example)
  // structural: a small extra variable income raises the reserve target and starves goals
  const n = S('layla')
  const a = buildPlan(n, SNAPSHOT, { sensitivity: false })
  n.incomes.push({ id: 'inc.gig', label: 'Weekend gig', value: E(600), cadence: { type: 'monthly', day: 15 }, net: true, stability: 'variable', prov: conf })
  const b = buildPlan(n, SNAPSHOT, { sensitivity: false })
  const gl = (pl) => pl.alloc.lines.filter((l) => l.kind === 'goal').map((l) => egp(l.funded)).join('/')
  const rf = (pl) => egp(line(pl, 'reserve.full')?.funded ?? 0)
  console.log('  layla: income', egp(a.alloc.income), '->', egp(b.alloc.income), '; full reserve funded', rf(a), '->', rf(b), '; goals', gl(a), '->', gl(b), '; reserve months', a.reserve.months, '->', b.reserve.months, '; free', egp(a.alloc.free), '->', egp(b.alloc.free))
})

probe('P9 determinism: whole plan and inputHash under reordering and JSON round trip', () => {
  const k = S('karim')
  const a = buildPlan(k, SNAPSHOT)
  const mixed = { ...k, spend: [...k.spend].reverse(), debts: [...k.debts].reverse() }
  const b = buildPlan(mixed, SNAPSHOT)
  console.log('  alloc equal', stable(a.alloc) === stable(b.alloc), '| whole plan equal', stable(a) === stable(b), '| inputHash', a.meta.inputHash, b.meta.inputHash)
  const json = JSON.parse(JSON.stringify(k))
  console.log('  JSON round-trip inputHash', buildPlan(json, SNAPSHOT).meta.inputHash, '(undefined fields:', JSON.stringify(k).length !== stable(k).length, ')')
  const withU = { ...k, note: undefined }
  console.log('  profile with an undefined key hashes differently:', hash(withU) !== hash(k))
  // duplicate ids: two lines with the same id
  const d1 = base(); d1.incomes[0].value = E(5000)
  d1.spend = [{ id: 'dup', cat: 'housing.rent', value: E(4000), cadence: { type: 'monthly', day: 1 }, prov: conf }, { id: 'dup', cat: 'food.groceries', value: E(4000), cadence: { type: 'monthly' }, prov: conf }]
  const d2 = { ...d1, spend: [...d1.spend].reverse() }
  const f = (pl) => pl.alloc.parts.filter((x) => x.kind === 'spend').map((x) => `${x.id}:${egp(x.funded)}`).join(' ')
  console.log('  duplicate ids, order A:', f(buildPlan(d1, SNAPSHOT)), '| order B:', f(buildPlan(d2, SNAPSHOT)))
  console.log('  toMinor(1.005)=', toMinor(1.005), 'toMinor(1.015)=', toMinor(1.015), 'toMinor(2.675)=', toMinor(2.675))
})

probe('P10 silent drops by cadence', () => {
  const cases = [
    ['spend once', { cat: 'education.school', value: E(9000), cadence: { type: 'once', date: '2027-01-15' } }],
    ['spend weekly no anchor', { cat: 'food.groceries', value: E(1000), cadence: { type: 'weekly' } }],
    ['spend semimonthly no days', { cat: 'family.allowance', value: E(2000), cadence: { type: 'semimonthly' } }],
    ['spend annual no month', { cat: 'transport.car_licence', value: E(3000), cadence: { type: 'annual' } }],
    ['spend quarterly no anchor', { cat: 'utilities.water', value: E(600), cadence: { type: 'quarterly' } }],
    ['spend irregular', { cat: 'health.medical', value: E(2000), cadence: { type: 'irregular' } }],
  ]
  for (const [name, s] of cases) {
    try {
      const p = base(); p.spend = [{ id: 'sp.t', prov: conf, ...s }]
      const plan = buildPlan(p, SNAPSHOT)
      const l = line(plan, 'sp.t')
      const inLedger = plan.cashflow.periods.reduce((t, pp) => t + pp.due.length, 0) + plan.cashflow.periods.reduce((t, pp) => t + pp.spread, 0)
      console.log(`  ${name}: want ${egp(l?.want)} funded ${egp(l?.funded)} ledger outflow-items/spread ${egp(inLedger)} level ${plan.quality.level} warnings ${plan.warnings.length}`)
    } catch (e) { console.log(`  ${name}: CRASH ${e.message}`) }
  }
  for (const [name, d] of [
    ['debt once (balloon)', { value: E(20000), payment: E(20000), cadence: { type: 'once', date: '2027-01-15' } }],
    ['debt remaining 0', { payment: E(1000), remaining: 0 }],
    ['debt balance 0 with payment', { value: E(0), payment: E(1000) }],
    ['debt payment > balance', { value: E(500), payment: E(3000) }],
    ['debt min below interest', { value: E(100000), payment: E(1000), apr: 30 }],
  ]) {
    try {
      const p = base(); p.debts = [{ id: 'd.t', label: name, creditor: 'C', kind: 'bank_loan', consequence: 'standard', apr: d.apr ?? 20, prov: conf, ...d }]
      const plan = buildPlan(p, SNAPSHOT)
      const l = line(plan, 'd.t#min')
      const pd = plan.debts.perDebt[0]
      console.log(`  ${name}: min want ${egp(l?.want)} funded ${egp(l?.funded)}, months ${pd?.months}, never ${pd?.never}, mode ${plan.alloc.mode}, level ${plan.quality.level}, warnings ${plan.warnings.map((w) => w.code)}`)
    } catch (e) { console.log(`  ${name}: CRASH ${e.message}`) }
  }
  const g = S('karim'); g.gameya[0].endsOn = '2026-10-01'
  const pg = buildPlan(g, SNAPSHOT)
  console.log('  gam\'eya already ended: still funded', egp(line(pg, g.gameya[0].id).funded), '(ledger omits it:', !pg.cashflow.periods.some((pp) => pp.due.some((e) => e.label.includes("Gam"))), ')')
})

probe('P11 dates', () => {
  const p = base()
  p.goals = [{ id: 'g.past', label: 'Past deadline', target: E(60000), deadline: '2026-06-01', priority: 1, prov: conf }]
  const plan = buildPlan(p, SNAPSHOT)
  const g = plan.goals[0]
  console.log('  goal deadline in past: pace', egp(g.needed), 'funded', egp(g.funded), 'onTime', g.onTime, 'date', g.date)
  const q = base(); q.irregular = [{ id: 'ir.p', cat: 'transport.car_licence', label: 'Licence (overdue)', value: E(30000), due: '2026-09-01', prov: conf }]
  const pq = buildPlan(q, SNAPSHOT)
  console.log('  known cost overdue 30000 on 20000 income: mode', pq.alloc.mode, 'shortfall', egp(pq.alloc.shortfall), 'firstMissed', pq.alloc.firstMissed)
  const r = base(); r.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: E(6000), cadence: { type: 'monthly', day: 31 }, prov: conf }]
  const pr = buildPlan(r, SNAPSHOT, { asOf: '2028-02-29' })
  console.log('  rent on 31st from 2028-02-29:', pr.cashflow.periods.flatMap((pp) => pp.due.map((e) => e.date)).join(','))
  try { buildPlan(base(), SNAPSHOT, { asOf: '2026-13-45' }); console.log('  invalid asOf accepted silently') } catch (e) { console.log('  invalid asOf: CRASH', e.message) }
  const t = base(); t.irregular = [{ id: 'ir.today', cat: 'transport.car_licence', label: 'Due today', value: E(3000), due: '2026-12-01', prov: conf }]
  const pt = buildPlan(t, SNAPSHOT)
  console.log('  known cost due today: months', pt.n.irregular[0].months, 'pace', egp(pt.n.irregular[0].pace), 'ledger outflow on due date?', pt.cashflow.periods.some((pp) => pp.due.some((e) => e.label.includes('Due today'))))
})

probe('P12 horizon end and full-year transfers', () => {
  const h = S('hassan')
  for (const days of [85, 88, 90, 92, 95, 100]) {
    const plan = buildPlan(h, SNAPSHOT, { policy: { horizonDays: days }, sensitivity: false })
    console.log(`  hassan horizon ${days}: periods ${plan.cashflow.periods.length}, transfers made ${egp(plan.cashflow.transfersMade)}, min balance ${egp(plan.cashflow.minBalance)}, gap ${plan.cashflow.firstGapDate}`)
  }
  for (const id of ['karim', 'hassan', 'layla', 'nour']) {
    const plan = buildPlan(S(id), SNAPSHOT, { policy: { horizonDays: 365 }, sensitivity: false })
    const monthlyT = plan.alloc.lines.filter((l) => ['reserve', 'debt_extra', 'debt_flex', 'goal', 'sinking', 'longterm'].includes(l.kind)).reduce((s, l) => s + l.funded, 0)
    console.log(`  ${id} 365d: planned ${egp(plan.cashflow.transfersPlanned)} vs 12 x monthly ${egp(12 * monthlyT)}; made ${egp(plan.cashflow.transfersMade)}; min ${egp(plan.cashflow.minBalance)}`)
  }
  // last-period transfer that takes cash needed just after the horizon
  const k = S('karim')
  const p92 = buildPlan(k, SNAPSHOT, { sensitivity: false })
  const p120 = buildPlan(k, SNAPSHOT, { policy: { horizonDays: 120 }, sensitivity: false })
  const last = p92.cashflow.periods.at(-1)
  const same = p120.cashflow.periods.find((pp) => pp.start === last.start)
  console.log(`  karim period from ${last.start}: transfer ${egp(last.transfer)} (92d) vs ${egp(same.transfer)} (120d); hold ${egp(last.holdForNext)} vs ${egp(same.holdForNext)}`)
})

probe('P13 timing gap with a balanced month does not touch mode or level', () => {
  const h = S('hassan'); h.accounts = h.accounts.map((a) => ({ ...a, balance: E(0) }))
  const plan = buildPlan(h, SNAPSHOT)
  console.log('  hassan opening 0: mode', plan.alloc.mode, 'free', egp(plan.alloc.free), 'gap', plan.cashflow.firstGapDate, 'timingGap', egp(plan.cashflow.timingGap), 'level', plan.quality.level)
  const s = S('salma'); s.accounts = s.accounts.map((a) => ({ ...a, balance: a.role === 'spending' ? { ...a.balance, amt: 0 } : a.balance }))
  const ps = buildPlan(s, SNAPSHOT)
  const undated = ps.cashflow.periods.some((pp) => pp.incomeLabels.length)
  console.log('  salma opening 0, freelance placed on', ps.cashflow.periods.filter((pp) => pp.income > 0).map((pp) => pp.start).join(','), 'gap', ps.cashflow.firstGapDate, 'any undated flag in cashflow output?', JSON.stringify(ps.cashflow).includes('undated'), undated)
})

probe('P14 competing dated goals: waterfall vs earliest-deadline schedule', () => {
  const p = base()
  p.incomes[0].value = E(15500) // leaves about 5,500 a month after rent+groceries
  p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: E(5000), cadence: { type: 'monthly', day: 1 }, prov: conf }, { id: 'sp.food', cat: 'food.groceries', value: E(5000), cadence: { type: 'monthly' }, prov: conf }]
  p.accounts = [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }, { id: 'sav', label: 'Savings', role: 'savings', balance: E(200000), prov: conf }]
  p.goals = [
    { id: 'g.a', label: 'A: 60,000 in 12 months', target: E(60000), deadline: '2027-12-01', priority: 1, prov: conf },
    { id: 'g.b', label: 'B: 4,000 in 2 months', target: E(4000), deadline: '2027-02-01', priority: 2, prov: conf },
  ]
  const plan = buildPlan(p, SNAPSHOT, { sensitivity: false })
  const avail = plan.goals.reduce((s, g) => s + g.funded, 0) + plan.alloc.free
  console.log('  money for goals each month', egp(avail))
  for (const g of plan.goals) console.log(`   ${g.label}: needs ${egp(g.needed)}/m, funded ${egp(g.funded)}, onTime ${g.onTime}, date ${g.date}`)
  // EDF over 12 months with the same monthly amount
  let a = 0; let b = 0
  for (let m = 1; m <= 12; m++) {
    let pool = avail
    if (m <= 2) { const x = Math.min(pool, Math.ceil((400000 - b) / (3 - m))); b += x; pool -= x }
    a += pool
  }
  console.log(`   earliest-deadline schedule: B ${egp(b)} by month 2, A ${egp(a)} by month 12 -> both met: ${b >= 400000 && a >= 6000000}`)
  const sc = plan.scenarios.map((s) => `${s.scenario}:free=${egp(s.free)}`).join(' ')
  console.log('   scenarios', sc)
})

probe('P15 stationary outlooks (Nour)', () => {
  const plan = buildPlan(S('nour'), SNAPSHOT)
  for (const g of plan.goals) console.log(`  ${g.label}: funded ${egp(g.funded)} of ${egp(g.needed)}, date ${g.date}, onTime ${g.onTime}`)
  console.log('  freeing events', plan.freeing.map((f) => `${f.date} ${f.label}`).join('; ') || 'none', '| sinking due dates', plan.sinking.map((s) => `${s.label}@${s.due}:${egp(s.funded)}`).join('; '))
  console.log('  longterm investing funded', egp(line(plan, 'lt' ) ?.funded), plan.alloc.lines.filter((l) => l.kind === 'longterm').map((l) => `${l.label} ${egp(l.funded)}/${egp(l.want)}`).join(''))
})

probe('P16 debt baseline and unknown APR', () => {
  const k1 = stages(PERSONAS.find((p) => p.id === 'karim')).s1
  const plan = buildPlan(k1, SNAPSHOT)
  const card = plan.debts.perDebt.find((d) => d.kind === 'credit_card')
  console.log('  karim s1 card: apr', card.apr, 'monthly', egp(card.monthly), 'months', card.months, 'never', card.never, '| alloc lines for card', plan.alloc.lines.filter((l) => l.ref === card.id || l.id.startsWith(card.id)).length, '| mode', plan.alloc.mode, 'free', egp(plan.alloc.free), 'lifestyle kept', egp(plan.quality.wellbeing.room.lifestyleKept))
  const k = buildPlan(S('karim'), SNAPSHOT)
  console.log('  karim s2 brother loan:', JSON.stringify(k.debts.perDebt.find((d) => d.kind === 'family'), ['label', 'monthly', 'months', 'never']), 'mode', k.alloc.mode, 'level', k.quality.level)
})

probe('P17 shortfall ordering: zakat, family support, gam\'eya vs priority debt, food trimmed for card', () => {
  const y = S('youssef')
  y.spend.push({ id: 'sp.zakat', cat: 'giving.zakat', value: E(500), cadence: { type: 'monthly' }, prov: conf })
  y.spend.push({ id: 'sp.support', cat: 'family.support', value: E(800), cadence: { type: 'monthly', day: 3 }, prov: conf })
  y.gameya = [{ id: 'gm', label: "Gam'eya", contribution: E(1000), cadence: { type: 'monthly', day: 1 }, prov: conf }]
  y.debts.push({ id: 'd.car', label: 'Tuk-tuk instalment', creditor: 'Dealer', kind: 'installment', payment: E(1500), remaining: 10, consequence: 'priority', cadence: { type: 'monthly', day: 6 }, prov: conf })
  const plan = buildPlan(y, SNAPSHOT, { sensitivity: false })
  for (const id of ['sp.zakat', 'sp.support', 'gm', 'd.car#min', 'debts.y3#min', 'debts.y4#min']) { const l = line(plan, id); console.log(`  ${id}: ${egp(l?.funded)} of ${egp(l?.want)}`) }
  const y2 = buildPlan(S('youssef'), SNAPSHOT)
  const food = line(y2, 'spend.y2') // not food
  console.log('  youssef groceries', egp(y2.alloc.lines.find((l) => l.cat === 'food.groceries').funded), 'of 6000 while card gets', egp(y2.alloc.lines.find((l) => l.label === 'Credit card payment').funded))
  // two priority debts in shortfall: id order decides
  const t = base(); t.incomes[0].value = E(5000)
  t.debts = [
    { id: 'a.car', label: 'Car', creditor: 'A', kind: 'bank_loan', value: E(50000), payment: E(4000), consequence: 'priority', prov: conf },
    { id: 'b.home', label: 'Home', creditor: 'B', kind: 'bank_loan', value: E(500000), payment: E(4000), consequence: 'priority', prov: conf },
  ]
  const pt = buildPlan(t, SNAPSHOT)
  console.log('  two priority debts, 5000 income:', ['a.car#min', 'b.home#min'].map((id) => `${id} ${egp(line(pt, id).funded)}`).join(', '))
})

probe('P18 double counting', () => {
  const k = S('karim')
  k.spend.push({ id: 'sp.groc', cat: 'food.groceries', value: E(6000), cadence: { type: 'monthly' }, prov: conf })
  const plan = buildPlan(k, SNAPSHOT)
  console.log('  karim allowance covers groceries =', JSON.stringify(k.household.allowanceCovers), '; allowance', egp(plan.alloc.lines.find((l) => l.cat === 'family.allowance').funded), '+ groceries', egp(line(plan, 'sp.groc').funded), 'both funded; mode', plan.alloc.mode, 'level', plan.quality.level)
  const n = S('nour')
  const save = n.goals.find((g) => g.label === 'Replace the car'); delete save.heldIn
  const pn = buildPlan(n, SNAPSHOT)
  const p0 = buildPlan(S('nour'), SNAPSHOT)
  console.log('  nour car goal saved 50k without heldIn: reserve.now', egp(p0.reserve.now), '->', egp(pn.reserve.now), '(goal still counts its 50k saved:', egp(pn.goals.find((g) => g.label === 'Replace the car').saved), ')')
  const n2 = S('nour'); n2.goals.find((g) => g.label === 'Replace the car').heldIn = 'acc.main'
  const p2 = buildPlan(n2, SNAPSHOT)
  console.log('  heldIn a spending account: opening cash', egp(p0.cashflow.opening), '->', egp(p2.cashflow.opening), '(unchanged, so the 50k is both goal money and spendable cash)')
})

probe('P19 extraction guard', () => {
  const t = (quote, data, extra = {}) => resolve({}, [{ id: 'c', domain: 'spend', data: { cat: 'housing.rent', cadence: { type: 'monthly' }, ...data }, quote, ...extra }])[0].checks
  const cases = [
    ['"I pay 50 to the bank" -> 50000', 'I pay 50 to the bank every month', { value: E(50000) }],
    ['"3 a week" -> 3000 (week ends in k)', 'about 3 a week on transport', { value: E(3000) }],
    ['"7 thousand" -> 7', 'rent is 7 thousand', { value: E(7) }],
    ['"2.5 million" -> 2,500,000 (false flag)', 'the flat is 2.5 million', { value: E(2500000) }],
    ['"2.5 million" -> 2.5', 'the flat is 2.5 million', { value: E(2.5) }],
    ['wrong entity: rent 7500, internet 400 -> rent 400', 'rent 7500 and internet 400', { value: E(400) }],
    ['date as amount: "since 2019"', 'I have rented here since 2019', { value: E(2019) }],
    ['"1200 dollars" stored as EGP', 'I make 1200 dollars a month', { value: E(1200) }],
    ['Arabic words "عشرة آلاف"', 'الإيجار عشرة آلاف', { value: E(10000) }],
    ['Arabic decimal "٢٫٥ مليون"', 'الشقة ٢٫٥ مليون', { value: E(2) }],
    ['Persian digits "۷۵۰۰"', 'rent ۷۵۰۰', { value: E(7500) }],
    ['European "7.500" -> 7500 (false flag)', 'rent 7.500', { value: E(7500) }],
    ['quote null bypass', null, { value: E(999999) }],
  ]
  for (const [name, q, d] of cases) console.log(`  ${name}: checks=[${t(q, d)}]`)
  const debt = resolve({}, [{ id: 'd', domain: 'debts', data: { label: 'Car', creditor: 'X', kind: 'installment', payment: E(18), remaining: 4200, apr: 36 }, quote: 'عربية بقسط ٤٢٠٠ لسه عليها ١٨ شهر' }])[0].checks
  console.log('  swapped payment/remaining + invented apr 36: checks=[' + debt + ']')
  const gold = resolve({}, [{ id: 'g', domain: 'accounts', data: { label: 'Gold', role: 'store', balance: { mg: 30000, purity: 999 } }, quote: '30 grams of 21 karat gold' }])[0].checks
  console.log('  gold purity 999 for "21 karat": checks=[' + gold + ']')
  const opt = resolve({}, [{ id: 'o', domain: 'accounts', data: {}, quote: 'I have some savings', options: [{ key: 'a', data: { label: 'S', balance: E(80000) } }] }])[0].checks
  console.log('  amount only in options: checks=[' + opt + ']')
  // record merging by category
  const prof = { spend: [{ id: 's1', cat: 'family.support', value: E(3000), label: 'Mother', cadence: { type: 'monthly' } }], debts: [{ id: 'd1', creditor: 'CIB', kind: 'bank_loan', label: 'Car loan', value: E(90000) }] }
  const r = resolve(prof, [
    { id: 'n1', domain: 'spend', data: { cat: 'family.support', label: 'Sister', value: E(1000), cadence: { type: 'monthly' } }, quote: 'I give my sister 1000' },
    { id: 'n2', domain: 'debts', data: { creditor: 'CIB', kind: 'bank_loan', label: 'Personal loan', value: E(40000) }, quote: 'another CIB loan of 40000' },
  ])
  console.log('  second family-support line ->', r[0].action, '; second loan from same bank ->', r[1].action)
})

probe('P20 freshness ignores safeReturn and inflation dates', () => {
  const old = { ...SNAPSHOT, safeReturn: { ...SNAPSHOT.safeReturn, asOf: '2024-01-01' }, inflationYoY: { ...SNAPSHOT.inflationYoY, asOf: '2023-01-01' } }
  const plan = buildPlan(S('karim'), old)
  console.log('  2-3 year old rate and inflation: freshness', plan.quality.freshness.map((f) => `${f.what}:${f.state}`).join(', '), 'level', plan.quality.level)
})

probe('P21 annual income (bonus) planned as monthly', () => {
  const p = base()
  p.incomes.push({ id: 'inc.bonus', label: 'Yearly bonus', value: E(60000), cadence: { type: 'annual', month: 7 }, net: true, stability: 'fixed', prov: conf })
  p.spend = [{ id: 'sp.out', cat: 'leisure.travel', value: E(5000), cadence: { type: 'monthly' }, prov: conf }]
  const plan = buildPlan(p, SNAPSHOT)
  console.log('  income basis', egp(plan.alloc.income), '(salary 20000 + bonus/12)', 'ledger income in 92 days', egp(plan.cashflow.periods.reduce((s, x) => s + x.income, 0)), 'min balance', egp(plan.cashflow.minBalance), 'deferred', egp(plan.cashflow.transfersPlanned - plan.cashflow.transfersMade))
})

probe('P22 zero income, single weekly pay', () => {
  const z = base(); z.incomes = []
  const pz = buildPlan(z, SNAPSHOT)
  console.log('  zero income: level', pz.quality.level, 'mode', pz.alloc.mode, 'periods', pz.cashflow.periods.length)
  const w = base(); w.incomes = [{ id: 'w', label: 'Wage', value: E(3000), cadence: { type: 'weekly', anchor: '2026-12-31' }, net: true, stability: 'fixed', prov: conf }]
  w.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: E(5000), cadence: { type: 'monthly', day: 1 }, prov: conf }]
  const pw = buildPlan(w, SNAPSHOT)
  console.log('  weekly pay anchored 2026-12-31:', pw.cashflow.periods.slice(0, 3).map((x) => `${x.start}+${egp(x.income)}`).join(' '), 'gap', pw.cashflow.firstGapDate)
})
