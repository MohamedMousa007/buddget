// What an answer did to the plan, for the one line the flow shows under the next question (document 25, point 9 and 10):
// how "left after what you must pay" moved, why "% known" went down, which questions an estimate held back, and whether
// the topic just finished.
import type { Loose } from '../types'
import type { PlannerDraft, StepHow, Topic } from './draft'
import { freshOf, knownDrop, leftOf, topicOf } from './queue'

export interface Progress {
  move: { was: number; now: number } | null
  down: { part: string | null; label: string | null; from: number; to: number } | null
  /** An accepted estimate's "what do you actually pay" questions, held for the end of this pass. */
  held: string[]
  cleared: Topic | null
}

export function progressOf(before: Loose, after: Loose, q: Loose, how: StepHow, skip: PlannerDraft['skip']): Progress {
  const was = leftOf(before)
  const now = leftOf(after)
  const drop = knownDrop(before.quality.known, after.quality.known)
  const held = how === 'estimate'
    ? after.questions.filter((x: Loose) => String(x.id).startsWith('estimate.confirm:') && !before.questions.some((y: Loose) => y.id === x.id)).map((x: Loose) => x.id as string)
    : []
  const open = { ...skip, ...Object.fromEntries(held.map((id: string) => [id, 'unsure'])) }
  const topic = topicOf(q)
  const stillAsking = freshOf(after.questions, open, [{ q: q.id, topic, how }]).some((x) => topicOf(x) === topic)
  return {
    move: was !== now ? { was, now } : null,
    down: drop ? { ...drop, from: before.quality.known.percent, to: after.quality.known.percent } : null,
    held,
    cleared: stillAsking ? null : topic,
  }
}
