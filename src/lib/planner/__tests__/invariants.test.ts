// check.mjs part 1: the invariants over eight people, three stages and three versions of the month, and every option of
// every open card resolving (n6 cardsResolve).
import { describe, test } from 'vitest'
import { buildPlan } from '../engine/plan'
import { SCENARIOS } from '../engine/allocate'
import { LEVELS } from '../engine/readiness'
import { stable } from '../money'
import { SNAPSHOT } from '../__fixtures__/snapshot'
import { PERSONAS, stages } from '../__fixtures__/personas'
import type { Loose, Profile } from '../types'
import { invariants, ok, shuffle } from './support/invariants'
import { brokenTexts, rawKeys } from './support/texts'
import { cardsResolve } from './support/cards'

describe('INV personas x stages x versions of the month', () => {
  for (const persona of PERSONAS) {
    test(`INV ${persona.id}`, async () => {
      const st = stages(persona)
      const levels: string[] = []
      for (const [stage, profile] of [['s0', st.s0], ['s1', st.s1], ['s2', st.s2]] as [string, Profile][]) {
        for (const scenario of SCENARIOS) {
          const plan = buildPlan(profile, SNAPSHOT, { scenario })
          const tag = `${persona.id}/${stage}/${scenario}`
          invariants(plan, tag)
          // 7. Same inputs, same plan: a second run and a run with records in another order, compared whole.
          ok(stable(buildPlan(profile, SNAPSHOT, { scenario })) === stable(plan), `${tag}: second run differs`)
          const mixed: Loose = { ...profile, spend: shuffle(profile.spend), debts: shuffle(profile.debts), incomes: shuffle(profile.incomes), goals: shuffle(profile.goals), accounts: shuffle(profile.accounts), irregular: shuffle(profile.irregular) }
          ok(stable(buildPlan(mixed, SNAPSHOT, { scenario })) === stable(plan), `${tag}: record order changed the plan`)
          if (scenario === 'chosen') levels.push(plan.quality.level)
          const raw = await rawKeys(plan, profile)
          ok(raw.length === 0, `${tag}: a raw key is shown: ${raw[0]}`)
          if (scenario === 'chosen') await cardsResolve(profile, ok, tag)
          // No engine sentence shows null, undefined or NaN, here and as a resident of another country in another currency.
          for (const [country, planCur] of [[profile.country, profile.planCur], ['SA', 'SAR'], ['FR', 'USD']] as [string, string][]) {
            const other = { ...profile, country, planCur }
            const bad = await brokenTexts(country === profile.country && planCur === profile.planCur ? plan : buildPlan(other, SNAPSHOT, { scenario, sensitivity: false }), other)
            ok(bad.length === 0, `${tag} ${country}/${planCur}: ${bad[0]}`)
          }
        }
      }
      // 8. As a person's answers close the open questions, the level does not fall.
      ok(LEVELS.indexOf(levels[2]) >= LEVELS.indexOf(levels[0]), `${persona.id}: readiness fell as data was added (${levels})`)
      ok(levels.every((l) => l !== 'detailed'), `${persona.id}: reached the top level without observed data`)
      // Each demonstration person reaches a finished plan: no critical question left open.
      ok(!buildPlan(st.s2, SNAPSHOT).questions.some((q) => q.critical), `${persona.id}: a critical question is still open at the end`)
    })
  }
})
