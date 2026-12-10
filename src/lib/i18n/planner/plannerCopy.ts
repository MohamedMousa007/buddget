// The Budget Builder's words (flag planner_v3): the interface catalogue in English and Arabic, and the engine's own
// sentences and labels read in the person's language. The engine takes no locale; it hands over { key, template, params }
// (planner/keys.ts) and the page renders the template here.
import { render } from '@/lib/planner/keys'
import { inlineOrder } from '@/lib/planner/money'
import { PLANNER_EN } from './plannerCopy.en'
import { PLANNER_AR } from './plannerCopy.ar'
import { ENGINE_AR, lab, plainAr } from './plannerEngineAr'

export type PlannerCopyKey = keyof typeof PLANNER_EN
export type PlannerLocale = 'en' | 'ar'
export type CopyParams = Record<string, string | number>

/** An engine sentence: its English template and the parts of it that are the person's own. */
export interface KeyedText { key: string; template: string; params: Record<string, string> }

export { PLANNER_EN, PLANNER_AR }

export interface PlannerCopy {
  locale: PlannerLocale
  /** An interface string by key; `{name}` parts are filled from `params`. */
  t: (key: PlannerCopyKey, params?: CopyParams) => string
  /** An engine sentence by its key; `fallback` is the plain English when the engine gave no key. */
  eng: (k: KeyedText | null | undefined, fallback?: string) => string
  /** A plain engine string (an option, a label, a message) with no key. */
  plain: (text: string) => string
  /** A record's or category's name: a category label in Arabic, an engine-built name in parts, the person's own words as said. */
  label: (raw: unknown) => string
}

const fill = (s: string, params: CopyParams) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m))

export function createPlannerCopy(locale: PlannerLocale): PlannerCopy {
  const ar = locale === 'ar'
  const t: PlannerCopy['t'] = (key, params = {}) => {
    const en = PLANNER_EN[key]
    if (!ar) return fill(en, params)
    return fill(PLANNER_AR[key] ?? en, params)
  }
  const plain: PlannerCopy['plain'] = (text) => {
    if (!ar || text == null) return text
    const x = plainAr(String(text))
    return x ?? String(text)
  }
  // An Arabic sentence lays a bare "5,500 EGP" out right to left ("EGP 5,500"): a turned amount is isolated left to right.
  const isolate = (turned: string, was: string) => (ar && turned !== was ? `\u2066${turned}\u2069` : turned)
  const eng: PlannerCopy['eng'] = (k, fallback = '') => {
    if (!k) return plain(fallback)
    // The engine writes amounts code first ("EGP 5,500"); a screen shows them number first, like the rest of the app.
    const params = Object.fromEntries(Object.entries(k.params).map(([p, v]) => [p, isolate(inlineOrder(v), v)]))
    const en = render(k.template, params)
    if (!ar) return en
    const hit = ENGINE_AR[k.template]
    if (hit !== undefined) return render(hit, params)
    const x = plainAr(en)
    return x ?? en
  }
  const label: PlannerCopy['label'] = (raw) => (ar ? lab(raw) : String(raw ?? ''))
  return { locale, t, eng, plain, label }
}

export const plannerCopyEn = createPlannerCopy('en')
export const plannerCopyAr = createPlannerCopy('ar')
