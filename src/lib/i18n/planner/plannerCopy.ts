// The Budget Builder's words (flag planner_v3): the interface catalogue in English and Arabic, and the engine's own
// sentences and labels read in the person's language. The engine takes no locale; it hands over { key, template, params }
// (planner/keys.ts) and the page renders the template here. A held text (legal-risk wording) shows in English with a note.
import { render } from '@/lib/planner/keys'
import { PLANNER_EN } from './plannerCopy.en'
import { PLANNER_AR, PLANNER_HELD } from './plannerCopy.ar'
import { ENGINE_AR, HELD_ENGINE, HELD_TEXT, lab, plainAr } from './plannerEngineAr'

export type PlannerCopyKey = keyof typeof PLANNER_EN
export type PlannerLocale = 'en' | 'ar'
export type CopyParams = Record<string, string | number>

/** An engine sentence: its English template and the parts of it that are the person's own. */
export interface KeyedText { key: string; template: string; params: Record<string, string> }

export const HELD_NOTE = 'هذا النص ينتظر مراجعة قانونية قبل ترجمته'

export { PLANNER_EN, PLANNER_AR, PLANNER_HELD }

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
const held = (en: string) => `${en} (${HELD_NOTE})`

export function createPlannerCopy(locale: PlannerLocale): PlannerCopy {
  const ar = locale === 'ar'
  const t: PlannerCopy['t'] = (key, params = {}) => {
    const en = PLANNER_EN[key]
    if (!ar) return fill(en, params)
    if (PLANNER_HELD.has(key)) return held(fill(en, params))
    return fill(PLANNER_AR[key] ?? en, params)
  }
  const plain: PlannerCopy['plain'] = (text) => {
    if (!ar || text == null) return text
    const x = plainAr(String(text))
    if (x === HELD_ENGINE) return held(String(text))
    return x ?? String(text)
  }
  const eng: PlannerCopy['eng'] = (k, fallback = '') => {
    if (!k) return plain(fallback)
    const en = render(k.template, k.params)
    if (!ar) return en
    if (HELD_TEXT.test(k.template)) return held(en)
    const hit = ENGINE_AR[k.template]
    if (hit !== undefined) return render(hit, k.params)
    const x = plainAr(en)
    if (x === HELD_ENGINE) return held(en)
    return x ?? en
  }
  const label: PlannerCopy['label'] = (raw) => (ar ? lab(raw) : String(raw ?? ''))
  return { locale, t, eng, plain, label }
}

export const plannerCopyEn = createPlannerCopy('en')
export const plannerCopyAr = createPlannerCopy('ar')
