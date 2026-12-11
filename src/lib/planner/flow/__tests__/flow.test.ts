// S7: the question flow's pure parts against the real engine: the queue and its views, Back, skip and resume, and every
// way an answer is written (replayed through the same adapter the plan is built from).
import { describe, expect, test } from 'vitest'
import { AT, STARTS } from '../../__fixtures__/appRecords'
import { buildOn } from '../../__tests__/support/plans'
import { fromStore, type BuilderAnswer } from '../../profile/fromStore'
import type { AnswerStore } from '../../profile/confirmAnswer'
import type { PlannerAnswer } from '@/lib/store/types'
import type { Loose } from '../../types'
import { askAgain, holdQuestions, initialDraft, keepGoing, popStep, resumeDraft, skipQuestion, stepDone, type PlannerDraft } from '../draft'
import { flowOf, freshOf, knownDrop, leftOf, noneTile, queueOf, recordKindOf, savesOnTap, sheetTiles, topicOf, TOPICS } from '../queue'
import { saveEstimate, saveFields, saveNone, saveRemove, saveTold, setPrefs } from '../answers'
import { addRow, formOf, getVal, pickOption, removeRow, setVal, valuesFor } from '../form'

const ids = (() => { let n = 0; return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` })()
let tick = 0
const deps = { newId: ids, now: () => new Date(Date.UTC(2026, 11, 1, 0, 0, ++tick)) }

/** An in-memory answer log with the store's own supersede rule. */
function memory(): AnswerStore {
  const store: AnswerStore = {
    plannerAnswers: [],
    writePlannerAnswer: (a: PlannerAnswer, supersede) => { store.plannerAnswers = [...store.plannerAnswers.filter((x) => !supersede.includes(x.id)), a] },
  }
  return store
}
const answersOf = (s: AnswerStore): BuilderAnswer[] => s.plannerAnswers.map((a) => ({ q: a.q, ...(a.body as object) }))
const person = (id: keyof typeof STARTS) => STARTS[id]
function read(id: keyof typeof STARTS, store: AnswerStore) {
  const { profile } = fromStore(person(id), { at: AT, builder: { planner: person(id).builder?.planner, answers: answersOf(store) } })
  return { profile, ...buildOn(profile) }
}
const draft = (over: Partial<PlannerDraft> = {}): PlannerDraft => ({ ...initialDraft('save', 0), opened: true, ...over })
const q = (id: string, domain = 'income', over: Loose = {}): Loose => ({ id, domain, fields: [], ...over })

describe('queue', () => {
  test('topics keep the engine order inside each topic and put skipped questions last', () => {
    const qs = [q('a', 'goals'), q('b', 'income'), q('c', 'food'), q('d', 'income'), q('debts.rank', 'debts')]
    expect(queueOf(qs, {}).map((x) => x.id)).toEqual(['b', 'd', 'c', 'a'])
    expect(queueOf(qs, { b: 'later:2', d: 'later:1' }).map((x) => x.id)).toEqual(['c', 'a', 'd', 'b'])
    expect(freshOf(qs, { b: 'later:2' }).map((x) => x.id)).toEqual(['d', 'c', 'a'])
  })
  test('ranking debts is not a step of the questions', () => {
    expect(queueOf([q('debts.rank', 'debts')], {})).toEqual([])
  })
  test('a record question is told by its family; a choice that saves on tap has at most six options', () => {
    expect(recordKindOf(q('debt.payment:d1', 'debts'))).toBe('debt')
    expect(recordKindOf(q('income.any'))).toBe('income')
    expect(recordKindOf(q('housing.cost', 'housing'))).toBeNull()
    expect(savesOnTap({ fields: [{ kind: 'choice', options: ['a', 'b'] }] })).toBe(true)
    expect(savesOnTap({ fields: [{ kind: 'choice', multi: true, options: ['a'] }] })).toBe(false)
    expect(noneTile(q('debts.any', 'debts', { fields: [{ kind: 'list', rows: [] }] }))).toBe(true)
  })
  test('topicOf maps a domain to a topic of the progress bar', () => {
    expect(TOPICS.map(String)).toEqual(['home', 'everyday', 'debts', 'goals', 'plan'])
    expect(topicOf(q('x', 'savings'))).toBe('goals')
    expect(topicOf(q('x', 'unknown'))).toBe('everyday')
  })
})

describe('flowOf', () => {
  const base = { focus: null, changing: null, neededCount: 2, hasGoals: false }
  const qs = [q('a', 'income'), q('b', 'food')]
  test('the first page after an intent card is the opener, then the questions', () => {
    expect(flowOf({ ...base, questions: qs, draft: draft({ opened: false }) }).view).toBe('opener')
    expect(flowOf({ ...base, questions: qs, draft: draft() }).view).toBe('question')
  })
  test('Plan a big goal asks which goal first, only when there is one', () => {
    const goal = draft({ intent: 'goal' })
    expect(flowOf({ ...base, questions: qs, draft: goal, hasGoals: true }).view).toBe('goal')
    expect(flowOf({ ...base, questions: qs, draft: goal }).view).toBe('question')
    expect(flowOf({ ...base, questions: qs, draft: { ...goal, intentGoal: 'g1' }, hasGoals: true }).view).toBe('question')
    expect(flowOf({ ...base, questions: qs, draft: { ...goal, goalSkip: true }, hasGoals: true }).view).toBe('question')
  })
  test('"enough for a solid plan" shows once every needed question is answered and a topic ends', () => {
    const last = { q: 'z', topic: 'goals' as const, how: 'answer' as const }
    const d = draft({ trail: [last] })
    expect(flowOf({ ...base, questions: qs, draft: d, neededCount: 0 }).view).toBe('enough')
    expect(flowOf({ ...base, questions: qs, draft: d, neededCount: 1 }).view).toBe('question')
    expect(flowOf({ ...base, questions: qs, draft: keepGoing(d, 'home'), neededCount: 0 }).view).toBe('question')
  })
  test('with nothing fresh the flow ends; a question being changed comes first', () => {
    expect(flowOf({ ...base, questions: [], draft: draft() }).view).toBe('end')
    const f = flowOf({ ...base, questions: qs, draft: draft(), changing: q('old', 'housing') })
    expect(f).toMatchObject({ view: 'question', changing: true, topic: 'home' })
    expect(f.q?.id).toBe('old')
  })
  test('a focused question wins over the topic-end page', () => {
    const d = draft({ trail: [{ q: 'z', topic: 'goals' as const, how: 'answer' as const }] })
    expect(flowOf({ ...base, questions: qs, draft: d, neededCount: 0, focus: 'b' }).view).toBe('question')
  })
  test('a focused question is shown first', () => {
    expect(flowOf({ ...base, questions: qs, draft: draft(), focus: 'b' }).q?.id).toBe('b')
  })
})

describe('draft', () => {
  test('skip keeps the question open and is undone by Back; Back never deletes an answer', () => {
    const d = skipQuestion(draft(), 'a', 'home')
    expect(d.skip).toEqual({ a: 'later:1' })
    const popped = popStep(d)
    expect(popped.draft.skip).toEqual({})
    expect(popped.step).toMatchObject({ q: 'a', how: 'skip' })
    const answered = stepDone(draft(), { q: 'b', topic: 'everyday', how: 'answer' })
    const back = popStep(answered)
    expect(back.step?.q).toBe('b')
    expect(back.draft.trail).toEqual([])
    expect(popStep(draft()).step).toBeNull()
  })
  test('an accepted estimate holds its confirm question back, and Back lets it go', () => {
    const held = holdQuestions(stepDone(draft(), { q: 'x', topic: 'home', how: 'estimate', held: ['estimate.confirm:l1'] }), ['estimate.confirm:l1'])
    expect(held.skip['estimate.confirm:l1']).toBe('unsure')
    expect(popStep(held).draft.skip).toEqual({})
  })
  test('Ask me those again brings skipped questions back and clears the pages already passed', () => {
    const d = askAgain(keepGoing(skipQuestion(draft(), 'a', 'home'), 'home'))
    expect(d.skip).toEqual({})
    expect(d.ends).toEqual([])
    expect(d.trail).toEqual([])
  })
  test('the trail keeps the last 80 steps and one step per question', () => {
    let d = draft()
    for (let i = 0; i < 90; i++) d = stepDone(d, { q: `q${i}`, topic: 'home', how: 'answer' })
    expect(d.trail).toHaveLength(80)
    d = stepDone(d, { q: 'q89', topic: 'home', how: 'none' })
    expect(d.trail.filter((x) => x.q === 'q89')).toHaveLength(1)
  })
  test('resume: the same intent within 30 days, never another intent, an old shape or a stale one', () => {
    const d = { ...draft(), savedAt: 1_000 }
    expect(resumeDraft(d, 'save', 2_000)).toBe(d)
    expect(resumeDraft(d, 'debt', 2_000)).toBeNull()
    expect(resumeDraft(d, 'save', 1_000 + 31 * 24 * 3_600_000)).toBeNull()
    expect(resumeDraft({ ...d, v: 0 } as never, 'save', 2_000)).toBeNull()
    expect(resumeDraft(null, 'save', 0)).toBeNull()
  })
})

describe('form', () => {
  test('a row value lives in the list and a pick toggles in a multiple choice', () => {
    let f = setVal({}, 'items.1.name', 'Rent')
    expect(getVal(f, 'items.1.name')).toBe('Rent')
    expect(f.items).toEqual([{}, { name: 'Rent' }])
    f = removeRow(f, 'items', 0)
    expect(f.items).toEqual([{ name: 'Rent' }])
    const field = { multi: true }
    expect(pickOption(field, ['A'], 'B')).toEqual(['A', 'B'])
    expect(pickOption(field, ['A', 'B'], 'A')).toEqual(['B'])
    expect(pickOption(field, ['A'], 'None of these')).toEqual(['None of these'])
    expect(pickOption(field, ['None of these'], 'A')).toEqual(['A'])
    expect(pickOption({}, 'A', 'B')).toBe('B')
  })
  test('values are read as the engine takes them, and an answer given comes back as a form', () => {
    const question = { fields: [{ key: 'amount', kind: 'amount' }, { key: 'day', kind: 'day' }, { key: 'rows', kind: 'list', rows: [{ key: 'n', kind: 'count' }, { key: 'w', kind: 'text' }] }] }
    const v = valuesFor(question, { amount: '1500', day: '25', rows: [{ n: '3', w: 'x' }, { n: '', w: 'y' }] })
    expect(v).toEqual({ amount: '1500', day: 25, rows: [{ n: 3, w: 'x' }, { w: 'y' }] })
    expect(formOf(v)).toEqual({ amount: '1500', day: '25', rows: [{ n: '3', w: 'x' }, { w: 'y' }] })
    expect(formOf(undefined)).toBeNull()
    const qr = { fields: [{ key: 'rows', kind: 'list', rows: [{ key: 'name', kind: 'text' }] }] }
    expect(addRow({}, qr, 'rows', 'Netflix')).toEqual({ rows: [{ name: 'Netflix' }] })
    expect(addRow({}, qr, 'nope')).toEqual({})
  })
})

describe('writing answers', () => {
  test('a typed amount is checked, written once, and replays into the profile', () => {
    const store = memory()
    const { profile, plan } = read('omar', store)
    const ask = plan.questions.find((x: Loose) => x.id === 'food.groceries')!
    const key = ask.fields[0].key
    expect(saveFields(store, profile, ask, { [key]: 'abc' }, AT, deps)).toMatchObject({ ok: false, reason: 'rejected' })
    expect(saveFields(store, profile, ask, {}, AT, deps)).toMatchObject({ ok: false })
    expect(store.plannerAnswers).toHaveLength(0)
    expect(saveFields(store, profile, ask, { [key]: '4,000' }, AT, deps)).toEqual({ ok: true })
    expect(store.plannerAnswers).toHaveLength(1)
    expect(store.plannerAnswers[0].body).toEqual({ values: { [key]: '4,000' }, question: { id: 'food.groceries' } })
    const after = read('omar', store)
    expect(after.plan.questions.some((x: Loose) => x.id === 'food.groceries')).toBe(false)
    expect((after.profile.spend ?? []).some((x: Loose) => x.cat === 'food.groceries' && x.value.amt === 4000)).toBe(true)
  })

  test('"none" closes a do-you-have-any question and replays', () => {
    const store = memory()
    const { profile, plan } = read('omar', store)
    const ask = plan.questions.find((x: Loose) => x.id === 'debts.any')
    expect(ask).toBeTruthy()
    expect(saveNone(store, profile, ask, AT, deps)).toEqual({ ok: true })
    expect(store.plannerAnswers[0]).toMatchObject({ q: ask.id, body: { facts: [] } })
    const after = read('omar', store)
    expect(after.plan.questions.some((x: Loose) => x.id === ask.id)).toBe(false)
  })

  test('answering the same question again replaces its row, not adds one', () => {
    const store = memory()
    const { profile, plan } = read('omar', store)
    const ask = plan.questions.find((x: Loose) => x.id === 'debts.any')!
    saveNone(store, profile, ask, AT, deps)
    saveNone(store, profile, ask, AT, deps)
    expect(store.plannerAnswers.filter((a) => a.q === ask.id)).toHaveLength(1)
  })

  test('the intent is one prefs row; a new value for one choice keeps the others', () => {
    const store = memory()
    setPrefs(store, { intent: 'goal', intentGoal: 'g1' }, deps)
    setPrefs(store, { intentGoal: null }, deps)
    const row = store.plannerAnswers.filter((a) => a.q === 'prefs')
    expect(row).toHaveLength(1)
    expect(row[0].body).toEqual({ facts: [{ domain: 'set', path: 'prefs.intent', data: 'goal' }] })
    setPrefs(store, { intent: 'debt' }, deps)
    const { plan } = read('omar', store)
    expect(plan.meta.intent).toBe('debt')
  })

  test('something said in the describe box becomes a monthly cost under its part of life, and replays', () => {
    const store = memory()
    const before = read('omar', store)
    saveTold(store, [{ quote: 'I pay 900 for groceries', amount: 900, cat: 'food.groceries' }], 'EGP', AT, deps)
    expect(store.plannerAnswers).toHaveLength(1)
    const after = read('omar', store)
    const spend = (after.profile.spend ?? []).filter((x: Loose) => x.cat === 'food.groceries')
    expect(spend.length).toBeGreaterThan((before.profile.spend ?? []).filter((x: Loose) => x.cat === 'food.groceries').length)
  })

  test('two describe-box saves on one day never share a row', () => {
    const store = memory()
    const line = [{ quote: 'rent 900', amount: 900, cat: 'food.groceries' }]
    saveTold(store, line, 'EGP', AT, deps)
    saveTold(store, line, 'EGP', AT, deps)
    expect(store.plannerAnswers).toHaveLength(2)
  })

  test('an answer too big for the server is refused, not thrown', () => {
    const store = memory()
    const { profile } = read('omar', store)
    const rows = Array.from({ length: 400 }, (_, i) => ({ name: `Subscription number ${i}`, amount: '100' }))
    const out = saveFields(store, profile, { id: 'subs.any', domain: 'subscriptions', fields: [{ key: 'items', kind: 'list', rows: [{ key: 'name', kind: 'text' }, { key: 'amount', kind: 'amount', cur: 'EGP' }] }] }, { items: rows } as never, AT, deps)
    expect(out.ok).toBe(false)
    expect(store.plannerAnswers).toHaveLength(0)
  })

  test('a removal needs a record the question is about', () => {
    const store = memory()
    const { profile } = read('omar', store)
    expect(saveRemove(store, profile, { id: 'fix:nothing' })).toMatchObject({ ok: false })
  })
})

describe('record tiles', () => {
  test('a debt question offers a tile per kind, opening the app sheet for it', () => {
    const { plan } = read('omar', memory())
    const ask = plan.questions.find((x: Loose) => x.id === 'debts.any')!
    const tiles = sheetTiles(ask)!
    expect(tiles.map((t) => t.kind)).toContain('card')
    expect(tiles.find((t) => t.label === 'A shop or instalment plan')?.preset).toEqual({ family: 'installment' })
    expect(tiles.find((t) => t.label === 'A bank')?.lenderRow).toBe(true)
  })
})

describe('left and known', () => {
  test('left is income less what must be paid', () => {
    const { plan } = read('mohamed', memory())
    expect(leftOf(plan)).toBe(plan.alloc.income - plan.alloc.parts.filter((p: Loose) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((t: number, p: Loose) => t + p.want, 0))
  })
  test('known going down names the new line; going up or the same names nothing', () => {
    const lines = (...l: Loose[]) => ({ percent: 50, lines: l })
    expect(knownDrop({ percent: 60, lines: [] }, { percent: 50, lines: [{ id: 'x', known: false, missing: 'housing' }] })).toEqual({ part: 'housing', label: null })
    expect(knownDrop({ percent: 60, lines: [] }, { percent: 50, lines: [{ id: 'x', known: false, label: 'Gym' }] })).toEqual({ part: null, label: 'Gym' })
    expect(knownDrop(lines(), { percent: 50, lines: [] })).toBeNull()
    expect(knownDrop({ percent: null, lines: [] }, { percent: 10, lines: [] })).toBeNull()
  })
})

describe('estimate', () => {
  test('Buddgy\'s estimate is worked out from the plan and written with its basis', () => {
    const store = memory()
    const { profile, plan } = read('omar', store)
    const ask = plan.questions.find((x: Loose) => x.id === 'food.groceries')!
    expect(saveEstimate(store, profile, plan, ask, AT, deps)).toEqual({ ok: true })
    expect(store.plannerAnswers.at(-1)?.body).toHaveProperty('estimate')
    expect(store.plannerAnswers.at(-1)?.body).toMatchObject({ question: { id: 'food.groceries' } })
  })
})
