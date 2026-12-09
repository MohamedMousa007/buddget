// Shared by the S4 suites: a market cut for a profile and the plan built on it, with ids a uuid column accepts.
import { buildPlan } from '../../engine/plan'
import { currenciesIn, cutPlannerSnapshot } from '../../market/snapshot'
import type { Loose, Profile } from '../../types'

let counter = 0
export const uuid = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`
export const NOW = '2026-12-01'

export const cut = (profile: Profile, over: Loose = {}) =>
  cutPlannerSnapshot({ base: profile.planCur, country: profile.country ?? null, now: NOW, currencies: currenciesIn(profile), rates: null, ratesFetchedOn: null, goldPerGram24k: null, goldFetchedOn: null, ...over })

export const buildOn = (profile: Profile, over: Loose = {}) => {
  const snapshot = cut(profile, over)
  return { snapshot, plan: buildPlan(profile, snapshot, { asOf: NOW, sensitivity: false, options: false }) }
}
