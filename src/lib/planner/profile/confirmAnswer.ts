import type { PlannerAnswer } from '@/lib/store/types'
import { deepEqual } from '@/lib/supabase/remote/diff'

/**
 * The one write path for Budget Builder answers. The log is append-only: a changed answer drops its question's rows and
 * adds a new one (the server turns the drop into a tombstone), so two devices answering different questions both survive.
 * The body is a local type until S1 lands: `{ values?, facts?, estimate?, remove?, leaveout? }` as `applyAnswers` reads it.
 */
export type AnswerBody = Record<string, unknown>

/** The server's check on `planner_answers` (migration 0385). */
export const MAX_QUESTION_CHARS = 120
export const MAX_BODY_BYTES = 4096

/** The part of the finance store this module touches. */
export interface AnswerStore {
  plannerAnswers: readonly PlannerAnswer[]
  writePlannerAnswer: (answer: PlannerAnswer, supersedeIds: readonly string[]) => void
}

/** Replay order of the log: `answeredAt`, then `id`. */
export function replayAnswers(rows: readonly PlannerAnswer[]): PlannerAnswer[] {
  return [...rows].sort((a, b) => Date.parse(a.answeredAt) - Date.parse(b.answeredAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** The answer in force per question: the last one in replay order. */
export function currentAnswers(rows: readonly PlannerAnswer[]): Map<string, PlannerAnswer> {
  const out = new Map<string, PlannerAnswer>()
  for (const a of replayAnswers(rows)) out.set(a.q, a)
  return out
}

export interface ConfirmDeps {
  now?: () => Date
  newId?: () => string
}

/** Records `body` as the answer to `q`. Returns the row in force; writes nothing when the answer did not change. */
export function confirmAnswer(store: AnswerStore, q: string, body: AnswerBody, deps: ConfirmDeps = {}): PlannerAnswer {
  if (q.length < 1 || q.length > MAX_QUESTION_CHARS) throw new RangeError(`planner answer question id must be 1 to ${MAX_QUESTION_CHARS} characters`)
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new TypeError('planner answer body must be an object')
  if (new TextEncoder().encode(JSON.stringify(body)).length > MAX_BODY_BYTES) throw new RangeError(`planner answer body is over ${MAX_BODY_BYTES} bytes`)

  const same = replayAnswers(store.plannerAnswers.filter((a) => a.q === q))
  const latest = same[same.length - 1]
  if (latest && deepEqual(latest.body, body)) return latest

  // Never sort before the answer it replaces, even when this device's clock is behind the one that wrote it.
  const at = Math.max((deps.now?.() ?? new Date()).getTime(), latest ? Date.parse(latest.answeredAt) + 1 : 0)
  const stamp = new Date(at).toISOString()
  const answer: PlannerAnswer = { id: (deps.newId ?? (() => crypto.randomUUID()))(), q, body, answeredAt: stamp, v: 1, createdAt: stamp, updatedAt: stamp }
  store.writePlannerAnswer(answer, same.map((a) => a.id))
  return answer
}
