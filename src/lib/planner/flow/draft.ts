// Where the person is in the question flow, kept on the device so leaving loses nothing (`budgetPlannerDraft`). Answers
// are already saved as they land (planner_answers), so this holds position only: the intent, which pages are done, what
// was skipped, and the steps Back walks. Pure reducers over a plain object.
import type { CreateIntent } from '@/lib/budget/templates'

export type Topic = 'home' | 'everyday' | 'debts' | 'goals' | 'plan'
/** How a step on the trail ended: an answer, a "none", a skip, an accepted estimate, or a record saved in its own sheet. */
export type StepHow = 'answer' | 'none' | 'skip' | 'estimate' | 'record'
export interface TrailStep {
  q: string
  topic: Topic
  how: StepHow
  /** A record saved in its own sheet: Back reopens that record rather than the question. */
  recordId?: string
  /** Which of the app's sheets saved it, so Back reopens that one. */
  sheet?: 'debt' | 'card' | 'income'
  /** An accepted estimate: the "what do you actually pay" questions it held back until the end of this pass. */
  held?: string[]
}

export interface PlannerDraft {
  /** Shape of the draft; one from an older flow is dropped, not resumed into the wrong pages. */
  v: 1
  intent: CreateIntent | null
  intentGoal: string | null
  /** The first page (describe it once) is done or skipped. */
  opened: boolean
  /** "Plan a big goal": the person left the choice of goal to Buddgy. */
  goalSkip: boolean
  /** Questions left open for now: "later:<n>" (skipped) or "unsure" (estimated, real amount asked at the end). */
  skip: Record<string, string>
  /** Topics whose "enough for a solid plan" page was passed with Keep going. */
  ends: Topic[]
  trail: TrailStep[]
  seq: number
  savedAt: number
}

export const DRAFT_VERSION = 1
export const MAX_TRAIL = 80
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

export const initialDraft = (intent: CreateIntent | null, now: number): PlannerDraft =>
  ({ v: DRAFT_VERSION, intent, intentGoal: null, opened: intent === null, goalSkip: false, skip: {}, ends: [], trail: [], seq: 0, savedAt: now })

/** The draft to continue, or null when there is none, it was for another starting point, or it went stale. */
export function resumeDraft(draft: PlannerDraft | null | undefined, intent: CreateIntent | null, now: number): PlannerDraft | null {
  if (!draft || draft.v !== DRAFT_VERSION || draft.intent !== intent) return null
  return now - draft.savedAt <= MAX_AGE_MS ? draft : null
}

const omit = <T,>(o: Record<string, T>, k: string): Record<string, T> => { const { [k]: _gone, ...rest } = o; return rest }
const withStep = (d: PlannerDraft, step: TrailStep): PlannerDraft => ({ ...d, trail: [...d.trail.filter((x) => x.q !== step.q), step].slice(-MAX_TRAIL) })

/** An answer, a "none", an estimate or a saved record moves the flow on: one step on the trail. */
export function stepDone(d: PlannerDraft, step: TrailStep): PlannerDraft {
  const next = withStep(d, step)
  return { ...next, skip: step.how === 'skip' ? next.skip : omit(next.skip, step.q) }
}

/** Skip: the question stays open in the plan, which says what it is missing. */
export function skipQuestion(d: PlannerDraft, q: string, topic: Topic): PlannerDraft {
  const seq = d.seq + 1
  return withStep({ ...d, seq, skip: { ...d.skip, [q]: `later:${seq}` } }, { q, topic, how: 'skip' })
}

/** An accepted estimate: its "what do you actually pay" waits for the end of this pass, listed there as estimated. */
export function holdQuestions(d: PlannerDraft, ids: readonly string[]): PlannerDraft {
  return ids.length ? { ...d, skip: { ...d.skip, ...Object.fromEntries(ids.map((id) => [id, 'unsure'])) } } : d
}

/** Keep going: that topic's "enough" page is not offered again. */
export const keepGoing = (d: PlannerDraft, topic: Topic): PlannerDraft => (d.ends.includes(topic) ? d : { ...d, ends: [...d.ends, topic] })

/** "Ask me those again": skipped questions come back. */
export const askAgain = (d: PlannerDraft): PlannerDraft => ({ ...d, skip: {}, ends: [], trail: d.trail.filter((x) => x.how !== 'skip') })

/**
 * Back: the step on top of the trail is taken off. A skip is undone here (the question is fresh again). An answer is not
 * deleted: the caller reopens that question with its old answer held until a new one is saved, so Back never loses
 * what was told, and never removes a record.
 */
export function popStep(d: PlannerDraft): { draft: PlannerDraft; step: TrailStep | null } {
  const step = d.trail[d.trail.length - 1] ?? null
  if (!step) return { draft: d, step: null }
  const rest: PlannerDraft = { ...d, trail: d.trail.slice(0, -1), ends: d.ends.filter((x) => x !== step.topic) }
  if (step.how === 'skip') return { draft: { ...rest, skip: omit(rest.skip, step.q) }, step }
  return { draft: { ...rest, skip: (step.held ?? []).reduce(omit, rest.skip) }, step }
}
