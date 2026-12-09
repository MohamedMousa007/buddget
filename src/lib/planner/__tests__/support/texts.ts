// Text checks shared by the suites (check-n2 brokenTexts, check-n6 rawKeys): no engine sentence shows null, undefined
// or NaN, and none shows a raw key.
import { explain, topicsFor } from '../../engine/explain'
import type { Loose, Plan, Profile } from '../../types'

const TEXT_KEYS = new Set(['text', 'ask', 'why', 'detail', 'what', 'reason', 'note', 'template', 'title', 'label', 'basisNote', 'help'])
const BAD = /\bnull\b|\bundefined\b|\bNaN\b/
const RAW_KEY = /\b[a-z]+\.[a-z_]+[a-z]\b|\b[a-z]+_[a-z_]+\b/

/** Every user-facing engine string in a plan, and the explain paragraphs for every topic, that shows null, undefined or NaN. */
export async function brokenTexts(plan: Plan, profile: Profile): Promise<string[]> {
  const bad: string[] = []
  const walk = (x: Loose, path: string, depth: number) => {
    if (depth > 8 || x === null || typeof x !== 'object') return
    for (const [k, v] of Object.entries<Loose>(x)) {
      if (k === 'n' && path === '') { walk({ incomes: v.incomes, lean: v.lean, warnings: v.warnings, threshold: v.threshold }, 'n', depth + 1); continue }
      if (typeof v === 'string' && TEXT_KEYS.has(k) && BAD.test(v)) bad.push(`${path}.${k}: ${v}`)
      else if (v && typeof v === 'object') walk(v, `${path}.${k}`, depth + 1)
    }
  }
  walk({ ...plan, projection: undefined, sensitivity: undefined }, '', 0)
  for (const t of topicsFor(plan)) for (const para of explain(plan, profile, t.id)?.paragraphs ?? []) if (BAD.test(para)) bad.push(`explain ${t.id}: ${para}`)
  return bad
}

/** Every question, option, warning, sentence and explanation that shows a raw key instead of words. */
export async function rawKeys(plan: Plan, profile: Profile): Promise<string[]> {
  const bad: string[] = []
  // A cited source (a web address or a file name) is a citation, not a key.
  const cited = (s: string) => s.replace(/\S*\/\S*/g, ' ').replace(/[\w.-]+\.(md|com|org|net|json|js|mjs|gov|io|eg|sa)\b/g, ' ')
  const see = (where: string, s: unknown) => { if (typeof s === 'string' && RAW_KEY.test(cited(s))) bad.push(`${where}: ${s}`) }
  for (const q of plan.questions) { see(`${q.id} ask`, q.ask); see(`${q.id} why`, q.why); for (const o of q.options ?? []) see(`${q.id} option`, o) }
  for (const c of profile.pending ?? []) for (const o of c.options) see(`card ${c.id} option`, o.label)
  for (const w of plan.warnings) { see(`warning ${w.code}`, w.what); see(`warning ${w.code}`, w.detail) }
  for (const s of [plan.verdict.lean?.text, plan.verdict.livingText?.text, plan.cashflow.note?.text, plan.cashflow.closeGap?.text, ...(plan.cards ?? []).flatMap((c: Loose) => [c.modeText?.text, c.growthText?.text, c.limitText?.text])]) see('sentence', s)
  for (const t of topicsFor(plan)) { see(`topic ${t.id}`, t.ask); for (const p of explain(plan, profile, t.id)?.paragraphs ?? []) see(`explain ${t.id}`, p) }
  return bad
}
