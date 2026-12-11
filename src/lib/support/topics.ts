import type { Chosen, TicketKind } from './triage'

/** The four topic cards of the v1 form (DECISIONS.md item 9) and what each means to triage. */
export const TOPICS = ['problem', 'question', 'idea', 'billing'] as const
export type Topic = (typeof TOPICS)[number]

export const TOPIC_CHOICE: Readonly<Record<Topic, { chosen: Chosen; kind: TicketKind | null }>> = {
  problem: { chosen: 'bug', kind: null },
  question: { chosen: 'question', kind: null },
  idea: { chosen: 'idea', kind: null },
  billing: { chosen: 'question', kind: 'billing' },
}

export const MESSAGE_MIN = 10
const SUBJECT_MAX = 80

/** A subject from the message: its first line, cut at a word near 80 characters. At least 3 characters (DB check). */
export function deriveSubject(message: string): string {
  const line = message.trim().split(/\r?\n/)[0]!.replace(/\s+/g, ' ').trim()
  if (line.length <= SUBJECT_MAX) return line.length >= 3 ? line : `${line}...`.slice(0, SUBJECT_MAX)
  const cut = line.slice(0, SUBJECT_MAX)
  const space = cut.lastIndexOf(' ')
  return `${(space > 40 ? cut.slice(0, space) : cut).trim()}…`
}
