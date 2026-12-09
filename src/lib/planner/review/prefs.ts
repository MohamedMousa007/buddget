// The person's own choices on the review (`prefs.debtOrder`, `prefs.trims`), read back from the one answer row that
// holds every preference, and written through `setPrefs` so a change keeps the others (flow/answers.ts).
import type { PlannerAnswer } from '@/lib/store/types'
import { currentAnswers, type AnswerStore } from '../profile/confirmAnswer'
import { setPrefs, type SaveOutcome } from '../flow/answers'

export interface HeldPrefs {
  /** Debt ids in the order the person ranked them; null = not ranked yet. */
  debtOrder: string[] | null
  /** Minor units trimmed per line id. */
  trims: Record<string, number>
}

/** What the preferences row holds now. */
export function heldPrefs(answers: readonly PlannerAnswer[]): HeldPrefs {
  const facts = (currentAnswers(answers).get('prefs')?.body.facts ?? []) as { domain: string; path: string; data: unknown }[]
  const at = (path: string) => facts.find((f) => f.domain === 'set' && f.path === `prefs.${path}`)?.data
  const order = at('debtOrder')
  const trims = at('trims')
  return {
    debtOrder: Array.isArray(order) ? order.filter((x): x is string => typeof x === 'string') : null,
    trims: trims && typeof trims === 'object' ? Object.fromEntries(Object.entries(trims as Record<string, unknown>).filter(([, v]) => typeof v === 'number' && v > 0) as [string, number][]) : {},
  }
}

/** Saves the order the person confirmed (never on every move: the proposed order is only a suggestion until then, D44). */
export const saveDebtOrder = (store: AnswerStore, order: readonly string[]): SaveOutcome => setPrefs(store, { debtOrder: [...order] })

/** Which of the three ways to run the month the plan shows. */
export const saveScenario = (store: AnswerStore, scenario: string): SaveOutcome => setPrefs(store, { scenario })

/** Saves the trims as a whole; an empty set removes them. */
export const saveTrims = (store: AnswerStore, trims: Record<string, number>): SaveOutcome => setPrefs(store, { trims: Object.keys(trims).length ? trims : null })
