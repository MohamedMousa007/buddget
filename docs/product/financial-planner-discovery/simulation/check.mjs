// Self-check for the planning engine prototype. Run from the repo root or this folder:
//   node docs/product/financial-planner-discovery/simulation/check.mjs
// It fails loudly if the engine invents money, counts money twice, changes with input order or with a second run,
// mixes currencies, loses an original amount, or cuts a confirmed bill.
import assert from 'node:assert/strict'
import { buildPlan } from './engine/plan.js'
import { SCENARIOS } from './engine/allocate.js'
import { fmt, stable } from './engine/money.js'
import { SNAPSHOT } from './data/snapshot.js'
import { PERSONAS, stages } from './data/personas.js'
import { resolve } from './intake/resolve.js'

const verbose = process.argv.includes('-v')
let checks = 0
const ok = (cond, msg) => { checks++; assert.ok(cond, msg) }
const LEVELS = ['needs_clarification', 'indicative', 'usable', 'detailed']
const shuffle = (xs) => [...xs].reverse()

for (const persona of PERSONAS) {
  const st = stages(persona)
  const levels = []
  for (const [stage, profile] of [['s0', st.s0], ['s1', st.s1], ['s2', st.s2]]) {
    for (const scenario of SCENARIOS) {
      const plan = buildPlan(profile, SNAPSHOT, { scenario })
      const { alloc, n, cashflow: cf } = plan
      const tag = `${persona.id}/${stage}/${scenario}`
      const funded = alloc.lines.reduce((s, l) => s + l.funded, 0)

      // 1. Every pound of planned income is accounted for exactly once.
      ok(funded + alloc.free === alloc.income, `${tag}: funded + free must equal income`)
      ok(alloc.parts.reduce((s, p) => s + p.funded, 0) === funded, `${tag}: parts and lines disagree`)
      // 2. Nothing is funded above what it asks, nothing is negative.
      for (const l of alloc.lines) ok(l.funded >= 0 && l.funded <= l.want, `${tag}: ${l.label} funded outside 0..want`)
      ok(alloc.free >= 0, `${tag}: free is negative`)
      // 3. A shortfall never coexists with money handed to lower steps.
      if (alloc.mode === 'shortfall') {
        ok(alloc.free === 0, `${tag}: free money during a shortfall`)
        ok(alloc.parts.filter((p) => !['essentials', 'obligations', 'sinking'].includes(p.tier)).every((p) => p.funded === 0), `${tag}: lower steps funded during a shortfall`)
      }
      // 4. A confirmed fixed bill is never cut unless the plan is in shortfall.
      if (alloc.mode === 'ok') for (const l of alloc.lines) if (l.kind === 'spend' && l.need === 'fixed') ok(l.funded === l.want, `${tag}: fixed bill ${l.label} was cut`)
      // 5. Money is counted once: the reserve is savings minus what is already set aside for something else.
      ok(n.reserve.now + n.earmarked <= n.savings || n.reserve.now === 0, `${tag}: reserve double-counts earmarked savings`)
      // 6. The dated ledger never moves more to savings and goals than was planned, and never from cash that is needed.
      ok(cf.transfersMade <= cf.transfersPlanned, `${tag}: transfers exceed plan`)
      for (const p of cf.periods) ok(p.transfer >= 0, `${tag}: negative transfer`)
      // 7. Same inputs, same plan: a second run and a run with records in another order.
      const again = buildPlan(profile, SNAPSHOT, { scenario })
      ok(stable(again) === stable(plan), `${tag}: second run differs`)
      const mixed = { ...profile, spend: shuffle(profile.spend ?? []), debts: shuffle(profile.debts ?? []), incomes: shuffle(profile.incomes), goals: shuffle(profile.goals ?? []) }
      ok(stable(buildPlan(mixed, SNAPSHOT, { scenario }).alloc) === stable(alloc), `${tag}: record order changed the plan`)
      if (scenario === 'recommended') levels.push(plan.quality.level)
    }
  }
  // 8. More confirmed information never lowers the readiness level.
  ok(LEVELS.indexOf(levels[2]) >= LEVELS.indexOf(levels[0]), `${persona.id}: readiness fell as data was added (${levels})`)
  if (verbose) console.log(persona.id.padEnd(8), levels.join(' -> '))
}

const byId = (id) => stages(PERSONAS.find((p) => p.id === id))

// 9. Insufficient income: the engine reports the gap and funds nothing it cannot pay for.
{
  const plan = buildPlan(byId('youssef').s2, SNAPSHOT)
  ok(plan.alloc.mode === 'shortfall' && plan.alloc.shortfall > 0, 'youssef: expected a shortfall')
  ok(plan.alloc.lines.reduce((s, l) => s + l.funded, 0) === plan.alloc.income, 'youssef: shortfall plan must use exactly the income, no more')
  const std = plan.alloc.parts.filter((p) => p.kind === 'debt_min' && p.funded < p.want)
  ok(std.length >= 2, 'youssef: creditors of equal standing should share the shortage')
}

// 10. Gold debt: the original grams and purity survive; the pound value moves with the price and nothing else.
{
  const profile = byId('youssef').s2
  const base = buildPlan(profile, SNAPSHOT).debts.perDebt.find((d) => d.kind === 'gold')
  const dear = buildPlan(profile, { ...SNAPSHOT, gold: { ...SNAPSHOT.gold, perGram24k: SNAPSHOT.gold.perGram24k * 2 } }).debts.perDebt.find((d) => d.kind === 'gold')
  ok(base.orig.mg === 50000 && base.orig.purity === 875 && dear.orig.mg === 50000, 'gold debt lost its original unit')
  ok(dear.balance === base.balance * 2, 'gold debt value must follow the gold price exactly')
  ok(base.balance === Math.round(50 * 0.875 * SNAPSHOT.gold.perGram24k * 100), 'gold debt valuation is wrong')
}

// 11. Currencies: with no rate, the dollar income is left out and reported; it is never added as if it were pounds.
{
  const profile = byId('salma').s2
  const withRate = buildPlan(profile, SNAPSHOT)
  const noRate = buildPlan(profile, { ...SNAPSHOT, fx: {} })
  ok(noRate.warnings.some((w) => w.code === 'no_conversion'), 'missing rate was not reported')
  ok(noRate.alloc.income === 600000, 'without a dollar rate only the pound income may be planned')
  ok(withRate.alloc.income === 600000 + Math.round(700 * 54.41 * 100), 'dollar income must be planned on the stated slow month at the snapshot rate')
  ok(withRate.n.incomes.find((i) => i.id === 'inc.freelance').conv.orig.cur === 'USD', 'original currency was lost')
  ok(withRate.sensitivity.some((s) => s.id === 'fx-10:USD'), 'a dollar earner must get an exchange-rate sensitivity')
}

// 12. Timing: a weekly earner with rent on the first must hold cash back across pay dates.
{
  const plan = buildPlan(byId('hassan').s2, SNAPSHOT)
  ok(plan.cashflow.periods.some((p) => p.holdForNext > 0), 'hassan: expected cash held for a bill due after a later pay date')
  ok(plan.cashflow.periods.length >= 12, 'hassan: weekly pay should give weekly periods')
}

// 13. What the model heard is checked before it becomes a record.
{
  const karim = PERSONAS.find((p) => p.id === 'karim')
  const tampered = karim.candidates.map((c) => (c.id === 'k8' ? { ...c, data: { ...c.data, value: { amt: 54000, cur: 'EGP' } } } : c))
  const flagged = resolve(karim.base, tampered).find((p) => p.id === 'k8')
  ok(flagged.checks.includes('amount_not_in_quote'), 'an amount that is not in the quoted words must be flagged')
  ok(resolve(karim.base, karim.candidates).every((p) => !p.checks.includes('amount_not_in_quote')), 'karim: a correct amount was flagged')
  const salma = byId('salma')
  ok(salma.proposals.find((p) => p.id === 's1').action === 'update', 'salma: restated income should update the existing record')
  ok(salma.proposals.find((p) => p.id === 's2').action === 'duplicate', 'salma: an unchanged fact should not create a second record')
  ok(salma.s1.incomes.length === 2, 'salma: income was duplicated')
  ok(salma.proposals.find((p) => p.id === 's6').action === 'clarify', 'salma: an ambiguous balance should be asked, not guessed')
}

// 14. An edit recalculates: more income changes the hash and never lowers what is funded.
{
  const profile = byId('karim').s2
  const a = buildPlan(profile, SNAPSHOT)
  const richer = structuredClone(profile)
  richer.incomes[0].value.amt += 5000
  const b = buildPlan(richer, SNAPSHOT)
  ok(a.meta.inputHash !== b.meta.inputHash, 'input hash did not change with the input')
  for (const l of a.alloc.lines) ok((b.alloc.lines.find((x) => x.id === l.id)?.funded ?? 0) >= l.funded, `more income reduced ${l.label}`)
}

// 15. A payout already on its way is not saved for twice.
{
  const plan = buildPlan(byId('karim').s2, SNAPSHOT)
  const school = plan.n.irregular.find((x) => x.cat === 'education.school')
  ok(school.inflow === 3600000 && school.pace === Math.ceil((4000000 - 3600000) / school.months), 'school fees must net off the savings-circle payout')
}

console.log(`engine self-check: ${checks} checks passed for ${PERSONAS.length} personas, 3 stages, ${SCENARIOS.length} scenarios`)
if (verbose) {
  for (const persona of PERSONAS) {
    const plan = buildPlan(stages(persona).s2, SNAPSHOT)
    const f = (m) => fmt(m, plan.cur)
    console.log(`\n${persona.name}: income ${f(plan.alloc.income)}, mode ${plan.alloc.mode}, shortfall ${f(plan.alloc.shortfall)}, free ${f(plan.alloc.free)}, level ${plan.quality.level}, confirmed ${(plan.quality.outgo.confirmedShare * 100).toFixed(0)}%`)
    for (const l of plan.alloc.lines) if (l.want > 0) console.log(`  ${l.tier.padEnd(11)} ${l.label.padEnd(34)} ${f(l.funded).padStart(12)} of ${f(l.want).padStart(12)}`)
    console.log(`  cash: opening ${f(plan.cashflow.opening)}, lowest ${f(plan.cashflow.minBalance)}, gap date ${plan.cashflow.firstGapDate ?? 'none'}, deferred ${f(plan.cashflow.transfersPlanned - plan.cashflow.transfersMade)}`)
    console.log(`  next questions: ${plan.questions.slice(0, 4).map((q) => q.id).join(', ') || 'none'}`)
  }
}
