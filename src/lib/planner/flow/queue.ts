// What the question flow asks next, from the plan's open questions (document 25; ported from simulation/model.js and
// screens/question.js). Pure: the plan and the person's position (the draft) go in, a view comes out.
import type { Loose } from '../types'
import type { PlannerDraft, Topic } from './draft'

/** The builder's topics (document 25): the progress bar's segments, in order. "plan" is the end: the plan itself. */
export const TOPICS: readonly Topic[] = ['home', 'everyday', 'debts', 'goals', 'plan']
const TOPIC_OF: Record<string, Topic> = {
  income: 'home', housing: 'home', utilities: 'home', food: 'everyday', transport: 'everyday', household: 'everyday', children: 'everyday',
  lifestyle: 'everyday', subscriptions: 'everyday', health: 'everyday', debts: 'debts', savings: 'goals', irregular: 'goals', goals: 'goals',
}
export const topicOf = (q: Loose | null | undefined): Topic => TOPIC_OF[q?.domain as string] ?? 'everyday'

/** The family of a question id: "debt.payment:d1" is "debt.payment". */
export const familyOf = (q: Loose | null | undefined) => String(q?.id ?? '').split(':')[0]
export const listField = (q: Loose | null | undefined): Loose | undefined => q?.fields?.find((f: Loose) => f.kind === 'list')

/** Families whose question has a real "none" answer: it is a tile, answered through the existing None path. */
const NONE = new Set(['debts.any', 'debts.more', 'savings.any', 'subs.any', 'goals.any', 'owed.to.you', 'support.family', 'children.costs', 'events.coming', 'gameya.any', 'irregular.any', 'health.any', 'bills.other', 'transport.any', 'personal.any', 'lifestyle', 'support.covers', 'allowance.covers', 'goal.earmark', 'stock.any', 'household.allowance', 'car.car_insurance', 'car.car_service', 'savings.rate'])
const hasNoneOption = (q: Loose) => (q.fields ?? []).some((f: Loose) => f.kind === 'choice' && f.options.some((o: string) => /^none/i.test(o)))
export const noneTile = (q: Loose) => NONE.has(familyOf(q)) && !hasNoneOption(q)

/**
 * Whether a field the engine needs is still empty, so Continue waits for it (housing cost: before the due day is picked,
 * Continue was a dead tap with an error). Same rule as the engine's check (engine/fields.ts): a field off screen, an
 * optional one and the rows of a list are not judged here.
 */
export function missingRequired(q: Loose, form: Record<string, unknown>): boolean {
  const empty = (x: unknown) => x === undefined || x === null || (typeof x === 'string' && x.trim() === '') || (Array.isArray(x) && x.length === 0)
  return (q.fields as Loose[]).some((f) => f.kind !== 'list' && !f.optional && !(f.when && !f.when.is.includes(form[f.when.key])) && empty(form[f.key]))
}

/** Up to this many options a single choice is tiles; beyond it, the option sheet. */
export const CHOICE_MAX = 6
/** A question that is one single choice and nothing else saves on the tap. */
export const savesOnTap = (q: Loose | null | undefined) => q?.fields?.length === 1 && q.fields[0].kind === 'choice' && !q.fields[0].multi && q.fields[0].options.length <= CHOICE_MAX
/** One amount and no choice or list: the screen offers Buddgy's estimate, where policy has one. */
export const isAmountScreen = (q: Loose) => !listField(q) && !q.fields.some((f: Loose) => f.kind === 'choice') && q.fields.filter((f: Loose) => f.kind === 'amount' && !f.optional).length === 1 && !/^(plausible|fix):/.test(q.id)

/** The engine's own words for a debt's lender, and for how often income comes (engine/fields.ts). */
export const WHO = { bank: 'A bank', card: 'A card', shop: 'A shop or instalment plan', family: 'Family or a friend', other: 'Someone else' } as const
export const OFTEN = { monthly: 'Every month' } as const

/** Which kind of record a question's answer belongs to, by its family (the way the app files it); null: a plain answer. */
export function recordKindOf(q: Loose | null | undefined): 'income' | 'account' | 'card' | 'debt' | 'lent' | 'goal' | 'subscription' | 'savings' | null {
  const id = String(q?.id ?? '')
  const fam = id.split(':')[0]
  if (['income.any', 'income.net', 'income.low'].includes(fam)) return 'income'
  if (['account.overdraft', 'account.matures'].includes(fam)) return 'account'
  if (['card.balance', 'card.inFull', 'card.costs', 'card.due'].includes(fam) || id.startsWith('card:removed.')) return 'card'
  if (fam.startsWith('debt.') || fam === 'debts.any' || fam === 'debts.more' || (fam === 'due' && q?.domain === 'debts')) return 'debt'
  if (fam === 'owed.to.you') return 'lent'
  if (fam.startsWith('goal.') || fam === 'goals.any' || fam === 'goals.order') return 'goal'
  if (fam === 'subs.any') return 'subscription'
  if (['savings.any', 'savings.rate', 'stock.any'].includes(fam)) return 'savings'
  return null
}

/** The records the app's own sheets can take for a question: debt, card, income and money lent. The rest is answered inline. */
export type SheetKind = 'debt' | 'card' | 'income'
export interface SheetTile { label: string; kind: SheetKind; preset?: { family?: 'personal' | 'installment'; direction?: 'they_owe' }; lenderRow?: boolean }

/**
 * A record's "do you have any" question as tiles, each opening the app's sheet for one kind. Null when the question is
 * answered on the page. Debt kinds follow the engine's own option words; the bank and family tiles ask who the lender is.
 */
export function sheetTiles(q: Loose): SheetTile[] | null {
  const kind = recordKindOf(q)
  const f = listField(q)
  if (!f) return null
  if (kind === 'income') return [{ label: 'income', kind: 'income' }]
  if (kind === 'lent') return [{ label: 'lent', kind: 'debt', preset: { direction: 'they_owe' } }]
  if (kind !== 'debt') return null
  const row = f.rows.find((r: Loose) => r.kind === 'choice' && !r.optional && ['who', 'kind'].includes(r.key))
  if (!row) return null
  return (row.options as string[]).map((label): SheetTile => {
    if (label === WHO.card) return { label, kind: 'card' }
    if (label === WHO.shop) return { label, kind: 'debt', preset: { family: 'installment' } }
    return { label, kind: 'debt', preset: { family: 'personal' }, lenderRow: label === WHO.bank || label === WHO.other }
  })
}

/** Open questions in the order they are offered: grouped by topic (the engine's order kept inside each), skipped ones at the end. */
export function queueOf(questions: readonly Loose[], skip: PlannerDraft['skip']): Loose[] {
  // Putting debts in order is the review's job (when money is short), not a step of the questions.
  const open = questions.filter((q) => q.id !== 'debts.rank')
  const fresh = open.map((q, i) => [q, i] as const).filter(([q]) => !skip[q.id]).sort(([a, i], [b, j]) => TOPICS.indexOf(topicOf(a)) - TOPICS.indexOf(topicOf(b)) || i - j).map(([q]) => q)
  const n = (q: Loose) => Number(String(skip[q.id]).split(':')[1] ?? 0)
  const later = open.filter((q) => String(skip[q.id]).startsWith('later')).sort((a, b) => n(a) - n(b))
  return [...fresh, ...later]
}
/** Questions that ask the same thing with the same answer list: once one is answered, skipped or "none" in this draft, the other is not asked (Back brings it back). */
const TWINS: readonly (readonly string[])[] = [['personal.any', 'lifestyle']]
const twinDone = (id: string, trail: PlannerDraft['trail']) => TWINS.some((t) => t.includes(id) && t.some((x) => x !== id && trail.some((s) => s.q === x)))

/** The questions not yet answered, skipped or estimated in this pass: the flow walks only these. */
export const freshOf = (questions: readonly Loose[], skip: PlannerDraft['skip'], trail: PlannerDraft['trail'] = []) =>
  queueOf(questions, skip).filter((q) => !skip[q.id] && !twinDone(q.id, trail))

export type FlowView = 'opener' | 'goal' | 'question' | 'enough' | 'end'
export interface Flow {
  view: FlowView
  /** The question on screen (the one being changed, or the first fresh one). */
  q: Loose | null
  fresh: Loose[]
  topic: Topic
  /** The step Back would undo. */
  last: PlannerDraft['trail'][number] | null
  /** Needed questions still open. */
  needed: number
  changing: boolean
  /** On the topic-end screen: the topic the flow goes on to. */
  next?: Topic
}

export interface FlowInput {
  questions: readonly Loose[]
  draft: PlannerDraft
  focus: string | null
  /** The question being changed, as it was asked. */
  changing: Loose | null
  neededCount: number
  hasGoals: boolean
}

/** Where the flow is: the first page, "Plan a big goal"'s choice, a question, the topic-end screen, or nothing left to ask. */
export function flowOf({ questions, draft, focus, changing, neededCount, hasGoals }: FlowInput): Flow {
  const fresh = freshOf(questions, draft.skip, draft.trail)
  const q = fresh.find((x) => x.id === focus) ?? fresh[0] ?? null
  const last = draft.trail[draft.trail.length - 1] ?? null
  const topic = q ? topicOf(q) : 'plan'
  const base = { fresh, last, needed: neededCount }
  if (changing) return { ...base, view: 'question', q: changing, topic: topicOf(changing), changing: true }
  if (draft.intent && !draft.opened) return { ...base, view: 'opener', q, topic, changing: false }
  if (draft.intent === 'goal' && !draft.intentGoal && !draft.goalSkip && hasGoals) return { ...base, view: 'goal', q, topic, changing: false }
  if (!q) return { ...base, view: 'end', q, topic: 'plan', changing: false }
  // "That's enough for a solid plan": at a topic boundary once every needed question is answered.
  if (neededCount === 0 && !focus && last && last.topic !== topic && !draft.ends.includes(topic)) return { ...base, view: 'enough', q, topic: 'plan', changing: false, next: topic }
  return { ...base, view: 'question', q, topic, changing: false }
}

/** What must be paid this month: needs, dated costs and what is owed. */
export const mustOf = (plan: Loose): number => plan.alloc.parts.filter((p: Loose) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((t: number, p: Loose) => t + p.want, 0)
/** What is left after what must be paid (FreeCapsule's number). */
export const leftOf = (plan: Loose): number => plan.alloc.income - mustOf(plan)

/** Why "% known" went down after an answer: the line that is new and not known, by name. Null when it did not go down. */
export function knownDrop(before: Loose, after: Loose): { part: string | null; label: string | null } | null {
  if (!before || !after || before.percent === null || after.percent === null || after.percent >= before.percent) return null
  const had = new Set(before.lines.filter((l: Loose) => !l.known).map((l: Loose) => l.id))
  const fresh = after.lines.find((l: Loose) => !l.known && !had.has(l.id))
  return fresh ? { part: fresh.missing ?? null, label: fresh.missing ? null : fresh.label } : null
}
