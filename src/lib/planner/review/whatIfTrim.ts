// What a trim would do, seen: the same person's plan again with that one trim added (the engine's own run, never an estimate).
import { buildPlan } from '../engine/plan'
import type { Loose, Plan, Profile, Snapshot } from '../types'

/** The plan as it would be with the suggested trim taken on top of the trims already chosen. */
export function planWithTrim(read: { profile: Profile; market: Snapshot }, plan: Plan, tx: { lineId: string; by: number }): Plan {
  const profile = structuredClone(read.profile)
  const held = (profile.prefs?.trims ?? {}) as Record<string, Loose>
  const had = typeof held[tx.lineId] === 'number' ? (held[tx.lineId] as number) : 0
  profile.prefs = { ...profile.prefs, trims: { ...held, [tx.lineId]: had + tx.by } }
  return buildPlan(profile, read.market, { asOf: plan.meta.asOf, scenario: plan.meta.scenario, sensitivity: false, options: false })
}
