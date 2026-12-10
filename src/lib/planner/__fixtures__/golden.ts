// Reads golden.json (written by simulation/export-golden.mjs) at run time, so tsc never infers its 800 KB literal.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hash, stable } from '../money'
import type { Loose, BuildOptions, Plan, Profile } from '../types'

export interface GoldenSummary {
  inputHash: string
  status: string
  verdict: [boolean | null, boolean | null, number | null] | null
  lines: [string, string, number, number][]
  free: number
  undistributed: number
  firstGapDate: string | null
  debtMonths: [string, number | null, boolean][]
  goals: [string, string | null, number | null][]
  level: string
  knownPercent: number | null
  hash: string
}
export interface GoldenCase { id: string; profile: Profile; opts: BuildOptions; expect: GoldenSummary }
export interface Golden { meta: { source: string; sha: string; snapshot: string; cases: number; amended?: string }; personas: { id: string; name: string }[]; cases: GoldenCase[] }

export const loadGolden = (): Golden => JSON.parse(readFileSync(join(__dirname, 'golden.json'), 'utf8'))

/** The same figures export-golden.mjs records, read from a plan built by the port. */
export const summaryOf = (plan: Plan): GoldenSummary => ({
  inputHash: plan.meta.inputHash,
  status: plan.status,
  verdict: plan.verdict ? [plan.verdict.covered, plan.verdict.fits, plan.verdict.shortBy] : null,
  lines: plan.alloc.lines.map((l: Loose) => [l.id, l.tier, l.want, l.funded]),
  free: plan.alloc.free,
  undistributed: plan.alloc.undistributed,
  firstGapDate: plan.cashflow.firstGapDate ?? null,
  debtMonths: (plan.debts?.chosen?.debts ?? []).map((d: Loose) => [d.id, d.months, d.never]),
  goals: (plan.goals ?? []).map((g: Loose) => [g.id, g.date ?? null, g.needed ?? null]),
  level: plan.quality.level,
  knownPercent: plan.quality.knownPercent,
  hash: hash(stable(plan)),
})
