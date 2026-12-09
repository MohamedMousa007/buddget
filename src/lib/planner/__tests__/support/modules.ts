// The ported suites keep the prototype's `await imp('./engine/plan.js')` lines; this maps each prototype path to the
// ported module. A path the port has no module for (the prototype's page) throws.
import * as allocate from '../../engine/allocate'
import * as cards from '../../engine/cards'
import * as cashflow from '../../engine/cashflow'
import * as debts from '../../engine/debts'
import * as explain from '../../engine/explain'
import * as fields from '../../engine/fields'
import * as normalize from '../../engine/normalize'
import * as options from '../../engine/options'
import * as plan from '../../engine/plan'
import * as project from '../../engine/project'
import * as questions from '../../engine/questions'
import * as readiness from '../../engine/readiness'
import * as catalog from '../../catalog'
import * as keys from '../../keys'
import * as money from '../../money'
import * as policy from '../../policy'
import * as reference from '../../reference'
import * as schedule from '../../schedule'
import * as countries from '../../market/countries'
import * as guard from '../../market/guard'
import * as packs from '../../market/packs'
import * as typed from '../../intake/typed'
import * as resolveM from '../../intake/resolve'
import * as answersM from '../../intake/answers'
import * as numbersM from '../../intake/numbers'
import * as rereadM from '../../intake/reread'
import * as harness from './harness'
import * as replayM from './replay'
import HELD from '../../market/heldRates.json'
import { SNAPSHOT } from '../../__fixtures__/snapshot'
import * as personas from '../../__fixtures__/personas'
import * as texts from './texts'
import type { Loose } from '../../types'

export { SNAPSHOT }
/** validation/snapshot.js re-exports the same snapshot. */
export const SNAPSHOT_V = SNAPSHOT

const MODULES: Record<string, Loose> = {
  './engine/allocate.js': allocate, './engine/cards.js': cards, './engine/cashflow.js': cashflow, './engine/debts.js': debts,
  './engine/explain.js': explain, './engine/fields.js': fields, './engine/normalize.js': normalize, './engine/options.js': options,
  './engine/plan.js': plan, './engine/project.js': project, './engine/questions.js': questions, './engine/readiness.js': readiness,
  './engine/catalog.js': catalog, './engine/keys.js': keys, './engine/money.js': money, './engine/policy.js': policy,
  './engine/reference.js': reference, './engine/schedule.js': schedule, './data/countries.js': countries, './market/guard.js': guard,
  './market/packs.js': packs, './intake/typed.js': typed, './data/held-rates.js': HELD, './data/snapshot.js': { SNAPSHOT },
  './validation/snapshot.js': { SNAPSHOT_VALIDATION: SNAPSHOT, SNAPSHOT_PACKAGE: SNAPSHOT }, './data/personas.js': personas,
  './check-n2.mjs': texts, './check-n6.mjs': texts,
  './intake/resolve.js': resolveM, './intake/answers.js': answersM, './intake/numbers.js': numbersM, './intake/reread.js': rereadM,
  './validation/harness.mjs': harness, './replay.mjs': replayM,
}

export const imp = async (p: string): Promise<Loose> => {
  const m = MODULES[p]
  if (!m) throw new Error(`not ported: ${p}`)
  return m
}
