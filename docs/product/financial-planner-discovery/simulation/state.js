// Every change to the page's state goes through reduce(state, action). Pure: no DOM, no clock, no randomness, so the
// smoke test can drive the page in Node with the same actions the browser sends.
import { answerFromFields } from './intake/resolve.js'
import { reread } from './intake/reread.js'
import { matchTopic } from './engine/explain.js'
import { INTENTS } from './engine/allocate.js'
import { canPlanIn, ALL_COUNTRIES, PLAN_CURRENCIES, OTHER_CURRENCIES, WALLETS } from './places.js'
import { APP_OPTS, OFTEN } from './recmap.js'
import { fullPlan, compute, fitsOf, personOf, parseAmount, personaAnswer, rankOrder, leftOf, knownDrop, recordOf, recordKindOf, recordWrite, AMOUNT_FIELD, AT, LIBRARY, topicOf, freshOf, TOPICS } from './model.js'
import { t, setLang, labelText } from './copy.js'
import { CATS } from './engine/catalog.js'
import { savesOnTap } from './screens/fields.js'
import { estimateFor } from './engine/policy.js'

/** The builder, in order (document 24): the Budget page's empty state, then only what is missing, then the plan. */
export const JOURNEY = [
  ['budget', t('state.budget')], ['questions', t('state.questions')], ['rank', t('state.when_money_is_short')], ['trims', t('state.suggested_trims')],
  ['plan', t('state.your_plan')], ['dates', t('state.pay_dates')], ['prices', t('state.prices_updated')], ['manual', t('state.build_it_yourself')],
]
/** Screens outside the journey: reached from the reviewer panel. */
export const EXTRA_SCREENS = [['states', t('state.screen_states')], ['start', t('state.who_to_test')]]
/** The app mockup's Test menu stages: [label key, screen]. Later stages start from the person's recorded answers. */
export const STAGES = [['state.budget', 'budget'], ['state.questions', 'questions'], ['state.when_money_is_short', 'rank'], ['state.suggested_trims', 'trims'], ['state.your_plan', 'plan'], ['state.pay_dates', 'dates'], ['state.prices_updated', 'prices'], ['state.build_it_yourself', 'manual']]
export const SCREEN_IDS = new Set([...JOURNEY, ...EXTRA_SCREENS].map(([id]) => id))
export const STATE_VIEWS = ['loading', 'offline', 'error', 'empty']
export const DEBT_ORDERS = ['avalanche', 'snowball']
export const HORIZONS = [12, 24, 36]
/** Template and Copy a plan are the app's own features, out of scope for this builder: they open a short sheet. */
export const OUTSIDE = ['template', 'copy']

export function initialState(pid = 'mohamed') {
  return {
    pid, mode: 'lab', screen: 'budget', history: [], sheet: null, welcome: false, lang: 'en',
    intent: null, intentGoal: null, newGoals: [], newGoal: { name: '', target: '', deadline: null }, approved: false, rec: {}, added: [], appf: {}, err: null,
    log: [], skip: {}, form: {}, formErr: {}, fold: [], trail: [], ends: [], cleared: null, goalSkip: false, changing: null,
    debtOrder: null, trims: {}, declined: [], scenario: 'chosen', snap: 'now',
    man: { lines: [], edits: {}, paid: {}, open: null, cname: '', cgroup: null, n: 0 },
    tell: { text: '', read: false, pick: {}, lines: [], n: 0, listening: false }, opened: false,
    view: 'loading', saved: false, seq: 0,
    edits: { income: 0, strategy: null, horizon: null },
    tab: 'engine', theme: 'auto',
    cur: null, country: null, pick: null, learn: [], move: null, down: null, cheered: false, confetti: false, focus: null,
    ask: { topic: null, text: '', miss: false },
  }
}

/** The person's own finished build: every recorded answer given, on the plan. */
export function finishedState(pid, keep = {}) {
  const p = personOf(pid)
  return { ...initialState(pid), opened: true, ...keep, screen: 'plan', log: p.answers.map((a, i) => ({ q: a.q, by: 'persona', i })) }
}

const idx = (id) => JOURNEY.findIndex(([x]) => x === id)
// The question flow's trail (what Back undoes) belongs to one visit: entering or leaving the questions starts it afresh.
const trailFor = (s, to) => (s.screen === 'questions' || to === 'questions' ? [] : s.trail)
const go = (s, to) => (!SCREEN_IDS.has(to) || to === s.screen ? s : { ...s, screen: to, history: [...s.history, s.screen].slice(-60), sheet: null, err: null, welcome: false, trail: trailFor(s, to), cleared: null })
const amountOr = (s, key, raw, ok) => {
  if (String(raw ?? '').trim() === '') return ok(0)
  const n = parseAmount(raw)
  return n === null ? { ...s, err: { key, text: 'state.please_type_the_amount_in' } } : ok(n)
}
// Each logged answer remembers whether its question was needed. It also records how "left after what you must pay"
// moved ("was, now"), why "% known" went down, and the step on the trail Back walks (document 25).
const logAnswer = (s, entry, how = 'answer') => {
  const before = compute(s).plan
  const q = questionOf(s, entry.q)
  const crit = Boolean(q?.critical)
  let next = { ...s, changing: s.changing?.id === entry.q ? null : s.changing, log: [...s.log.filter((e) => e.q !== entry.q), { ...entry, crit }], skip: omit(s.skip, entry.q), form: omit(s.form, entry.q), formErr: omit(s.formErr, entry.q) }
  const after = compute(next).plan
  // An accepted estimate's "what do you actually pay?" waits for the end of this pass, listed there as estimated.
  const held = how === 'estimate' ? after.questions.filter((x) => x.id.startsWith('estimate.confirm:') && !before.questions.some((y) => y.id === x.id)).map((x) => x.id) : []
  if (held.length) next = { ...next, skip: { ...next.skip, ...Object.fromEntries(held.map((id) => [id, 'unsure'])) } }
  const was = leftOf(before)
  const now = leftOf(after)
  const drop = knownDrop(before.quality.known, after.quality.known)
  return stepped({ ...next, move: was !== now ? { was, now } : null, down: drop ? { ...drop, from: before.quality.known.percent, to: after.quality.known.percent } : null }, q, how, held)
}
/** One step of the question flow on the trail (answered, none, skipped, estimated), and the topic it just finished. */
function stepped(s, q, how, held = []) {
  if (!q) return s
  const topic = topicOf(q)
  const cleared = freshOf(compute(s), s).some((x) => topicOf(x) === topic) ? null : topic
  return { ...s, trail: [...s.trail.filter((x) => x.q !== q.id), { q: q.id, topic, how, ...(held.length ? { held } : {}) }].slice(-80), cleared }
}
/** Rule 6: an answer to a question about a record is written to that record (null when the engine refuses it);
 * any other answer is a builder answer, kept in budgetProfile. */
const answerOrWrite = (s, entry) => {
  if (!recordKindOf(questionOf(s, entry.q))) return logAnswer(s, entry)
  const write = recordWrite(s, entry)
  return write ? logAnswer(s, { q: entry.q, by: 'record', write }) : null
}
const questionOf = (s, id) => compute(s).plan.questions.find((x) => x.id === id) ?? (s.changing?.id === id ? changedQuestion(s) : null)
/** The question an answer is being changed on: its definition as it was asked, with the old answer taken out only for
 * this lookup. The old answer itself stays in the log until a new one is saved. */
export function changedQuestion(s) {
  const id = s.changing?.id
  if (!id) return null
  return compute({ ...s, changing: null, log: s.log.filter((e) => e.q !== id), skip: omit(s.skip, id) }).plan.questions.find((x) => x.id === id) ?? null
}
/** The typed form of an answer already given, so Change opens on it (strings, as a form holds them). */
function formOf(entry) {
  if (!entry?.values) return null
  const str = (v) => (Array.isArray(v) ? v.map((r) => (r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).map(([k, x]) => [k, String(x)])) : String(r))) : String(v))
  return Object.fromEntries(Object.entries(entry.values).map(([k, v]) => [k, str(v)]))
}
/** A field by key; a field inside a list row is "list.row.sub". */
function fieldAt(q, key) {
  const [k, , sub] = String(key).split('.')
  const f = q?.fields?.find((x) => x.key === k)
  return sub === undefined ? f : f?.rows?.find((r) => r.key === sub)
}
/** Reads and writes one value of a question's form; a row value lives in the list's array of row objects. */
const getVal = (form, key) => { const [k, i, sub] = String(key).split('.'); return sub === undefined ? form[k] : form[k]?.[Number(i)]?.[sub] }
function setVal(form, key, v) {
  const [k, i, sub] = String(key).split('.')
  if (sub === undefined) return { ...form, [k]: v }
  const rows = [...(form[k] ?? [])]
  rows[Number(i)] = { ...(rows[Number(i)] ?? {}), [sub]: v }
  return { ...form, [k]: rows }
}
const isNone = (label) => /^none/i.test(String(label))
/** The typed values as the engine reads them: days, counts and rates as numbers when they are whole digits. */
function valuesFor(q, form) {
  const num = (f, v) => (['day', 'count'].includes(f.kind) && /^\d+$/.test(String(v ?? '').trim()) ? Number(v) : v)
  const out = {}
  for (const f of q.fields ?? []) {
    const v = form[f.key]
    if (v === undefined || v === '') continue
    out[f.key] = f.kind === 'list' ? v.map((row) => Object.fromEntries(Object.entries(row).filter(([, x]) => x !== '' && x !== undefined).map(([rk, x]) => [rk, num(f.rows.find((r) => r.key === rk) ?? {}, x)]))) : num(f, v)
  }
  return out
}
const omit = (o, k) => { const { [k]: _, ...rest } = o; return rest }
const move = (list, id, d) => {
  const i = list.indexOf(id)
  const j = i + d
  if (i < 0 || j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

/** "Tell Buddgy instead" (document 24, 6.1, pending the owner): the typed words read with the deterministic re-read. */
/** The cards found in the words and confirmed: each becomes a line of its part of life (only gaps are filled). */
function useTold(s) {
  const found = tellOf(s).found.filter((x) => x.cat && x.cat !== 'dismiss' && !x.held)
  if (!found.length) return s
  let n = s.tell.n
  const lines = [...s.tell.lines, ...found.map((x) => ({ id: `t${++n}`, cat: x.cat, amt: x.amount, quote: x.quote }))]
  return { ...s, tell: { text: '', read: false, pick: {}, lines, n }, sheet: null }
}

/** What a test person says into the mic: their recorded amounts, in the interface language. */
function recordedWords(s) {
  // What they would say about the parts still open first (their recorded answers to those questions).
  const open = new Set(compute(s).plan.questions.map((q) => q.id))
  const facts = (personOf(s.pid).answers ?? []).filter((x) => open.has(x.q)).flatMap((x) => x.facts ?? []).filter((f) => f.domain === 'spend' && f.data?.value?.amt && CATS[f.data.cat]).slice(0, 3)
  if (!facts.length) return ''
  setLang(s.lang)
  try { return facts.map((f) => t('opener.said', { a: labelText(CATS[f.data.cat].label), b: Number(f.data.value.amt).toLocaleString('en-US') })).join(' ') } finally { setLang('en') }
}
const readFound = (s) => { const c = compute(s); return reread({ oldText: '', newText: s.tell.text, cards: [], profile: c.profile }).found.map((x, i) => ({ ...x, i })) }
export function tellOf(s) {
  const c = compute(s)
  if (!s.tell.read || !s.tell.text.trim()) return { found: [], unread: [] }
  const r = reread({ oldText: '', newText: s.tell.text, cards: [], profile: c.profile })
  const held = new Set([...(c.profile.spend ?? []), ...(c.profile.irregular ?? [])].map((x) => x.cat))
  // Only gaps are filled: a number whose part of life is already held is shown, and left as it is.
  return { found: r.found.map((x, i) => { const cat = s.tell.pick[`found:${i}`] ?? null; return { ...x, i, cat, held: Boolean(cat && cat !== 'dismiss' && held.has(cat)) } }), unread: r.unread }
}

// Changes reached only through a picker sheet (pickDone applies them), so the sheet is the one way in.
const OPS = {
  setCountry: (s, a) => {
    const c = a.id ?? a.value
    if (!ALL_COUNTRIES.some(([k]) => k === c) || c === compute(s).start.country) return s
    return { ...s, country: c }
  },
  setCur: (s, a) => { const c = a.id ?? a.value; return canPlanIn(c) && c !== compute(s).start.planCur ? { ...s, cur: c } : s },
  curPick: (s, a) => {
    const c = a.value
    if (![...PLAN_CURRENCIES, ...OTHER_CURRENCIES].includes(c)) return s
    const [kind, id, key] = String(a.id).split('|')
    if (kind === 'man') return { ...s, man: { ...s.man, lines: s.man.lines.map((l) => (l.id === id ? { ...l, cur: c } : l)) } }
    if (kind === 'q') return { ...s, form: { ...s.form, [id]: { ...(s.form[id] ?? {}), [`${key}@cur`]: c } } }
    return s
  },
}

/** One handler per action name. The element helper refuses any name that is not a key here. */
export const HANDLERS = {
  // Moving around
  go: (s, a) => go(s, a.to),
  // The Budget page's empty state (CreateChooser): an intent card opens the builder; Blank is Build it yourself.
  // An intent card opens the builder on its first page: tell Buddgy in your own words, or skip to the questions.
  intent: (s, a) => (INTENTS.includes(a.id) ? { ...go(s, 'questions'), intent: a.id, goalSkip: false, opened: false, tell: { ...s.tell, text: '', read: false, pick: {}, listening: false } } : s),
  blank: (s) => ({ ...go(s, 'manual'), intent: null }),
  // "Plan a big goal": which goal comes first, or a new goal from the goal sheet (written as a goal record).
  pickGoal: (s, a) => (compute(s).app.goals.some((g) => g.id === a.id) && s.intentGoal !== a.id ? { ...s, intentGoal: a.id } : s),
  goalName: (s, a) => ({ ...s, newGoal: { ...s.newGoal, name: String(a.value ?? '').trim().slice(0, 40) } }),
  goalTarget: (s, a) => (parseAmount(a.value) === null && String(a.value ?? '').trim() ? { ...s, err: { key: 'goal:target', text: 'state.please_type_the_amount_in' } } : { ...s, err: null, newGoal: { ...s.newGoal, target: String(a.value ?? '').trim() } }),
  goalSave: (s) => {
    const g = s.newGoal
    const target = parseAmount(g.target)
    if (!g.name || !target || !g.deadline) return { ...s, err: { key: 'goal:new', text: 'state.goal_needs' } }
    const id = `goal.new.${s.seq + 1}`
    return { ...s, seq: s.seq + 1, err: null, sheet: null, intentGoal: id, newGoal: { name: '', target: '', deadline: null }, newGoals: [...s.newGoals, { id, name: g.name, targetAmount: target, targetDate: g.deadline, status: 'active', priority: 0 }] }
  },
  // The app mockup: the person chooser and the Test menu's jump to a stage.
  chooser: (s) => ({ ...s, screen: 'start', sheet: null }),
  jump: (s, a) => {
    const to = STAGES.find(([, x]) => x === a.to)?.[1]
    if (!to) return s
    const late = ['rank', 'trims', 'plan', 'dates', 'prices', 'manual'].includes(to)
    return late ? { ...finishedState(s.pid, { tab: s.tab, theme: s.theme, lang: s.lang, mode: s.mode, cur: s.cur, country: s.country, intent: s.intent, intentGoal: s.intentGoal, newGoals: s.newGoals }), screen: to, cheered: true } : { ...go(s, to), sheet: null }
  },
  back: (s) => {
    if (s.sheet) return { ...s, sheet: null }
    if (s.screen === 'plan' && !s.cheered && fitsOf(compute(s).plan)) return { ...s, cheered: true } // the cheer sheet
    if (s.history.length) return { ...s, screen: s.history[s.history.length - 1], history: s.history.slice(0, -1), err: null, welcome: false, trail: trailFor(s, s.history[s.history.length - 1]), cleared: null }
    const i = idx(s.screen)
    return i > 0 ? { ...s, screen: JOURNEY[i - 1][0], err: null, welcome: false, trail: trailFor(s, JOURNEY[i - 1][0]), cleared: null } : { ...s, sheet: 'leave' }
  },
  close: (s) => ({ ...s, sheet: 'leave' }),
  stay: (s) => ({ ...s, sheet: null }),
  // Leaving keeps every answer; coming back resumes on the question card.
  leave: (s) => ({ ...s, sheet: null, screen: 'questions', history: [], welcome: true, trail: [], cleared: null }),
  sheet: (s, a) => (a.id ? { ...s, sheet: a.id } : s),
  sheetClose: (s) => ({ ...s, sheet: null }),

  // The app's own fields on a record's sheet that the plan does not read (income type, received in, a note, a card's
  // last four...): typed (appSet) or tapped (appPick, the value from recmap.APP_OPTS); kept per question or per record
  // and saved on the record as appFields.
  appSet: (s, a) => (a.id && a.key ? { ...s, appf: { ...s.appf, [a.id]: { ...(s.appf?.[a.id] ?? {}), [a.key]: String(a.value ?? '').trim().slice(0, 60) } } } : s),
  appPick: (s, a) => { const v = APP_OPTS[a.key]?.[Number(a.n)]; return a.id && v !== undefined ? { ...s, appf: { ...s.appf, [a.id]: { ...(s.appf?.[a.id] ?? {}), [a.key]: v } } } : s },
  // A record corrected in its own sheet (one write path per record): its main amount.
  recAmt: (s, a) => {
    const x = recordOf(compute(s).app, a.id)
    if (!x) return s
    const n = parseAmount(a.value)
    return n === null ? { ...s, err: { key: `rec:${a.id}`, text: 'state.please_type_the_amount_in' } } : { ...s, err: null, rec: { ...s.rec, [a.id]: n } }
  },

  // "Tell Buddgy instead": typed words, re-read deterministically; each number needs a tap; only gaps are filled.
  tellText: (s, a) => ({ ...s, tell: { ...s.tell, text: String(a.value ?? '').slice(0, 600), read: false, pick: {} } }),
  tellPick: (s, a) => (!s.tell.read ? s : a.key === 'undo' ? { ...s, tell: { ...s.tell, pick: ((sug) => (sug ? { ...s.tell.pick, [a.id]: sug } : omit(s.tell.pick, a.id)))(readFound(s).find((x) => `found:${x.i}` === a.id)?.suggest) } } : { ...s, tell: { ...s.tell, pick: { ...s.tell.pick, [a.id]: a.key ?? a.value } } }),
  // The first page after an intent: Continue reads the words (each number's part of life pre-chosen where the reader
  // can tell), then confirms the cards found and goes on to the questions still open; with no words it goes straight on.
  openerSkip: (s) => ({ ...s, opened: true, tell: { ...s.tell, listening: false } }),
  openerGo: (s) => {
    if (!s.tell.text.trim()) return HANDLERS.openerSkip(s)
    if (!s.tell.read) {
      const read = { ...s, tell: { ...s.tell, read: true, listening: false } }
      const pick = Object.fromEntries(tellOf(read).found.filter((x) => x.suggest).map((x) => [`found:${x.i}`, x.suggest]))
      return { ...read, tell: { ...read.tell, pick } }
    }
    return HANDLERS.openerSkip(useTold(s))
  },
  // The mic in the text box (the app's voice pattern): a test person's recorded words arrive as the transcript; with
  // nothing recorded (Start empty) it shows that it is listening, and a second tap stops.
  tellMic: (s) => {
    if (s.tell.listening) return { ...s, tell: { ...s.tell, listening: false } }
    const words = recordedWords(s)
    return words ? { ...s, tell: { ...s.tell, text: words, read: false, pick: {}, listening: false } } : { ...s, tell: { ...s.tell, listening: true } }
  },
  // "Check my answers": change an answer (it is taken back and asked again, first), or go to a part still needed.
  qChange: (s, a) => {
    const entry = s.log.find((e) => e.q === a.id)
    if (!entry && !s.skip[a.id]) return s
    const open = { ...s, changing: { id: a.id } }
    if (entry && !changedQuestion(open)) return s
    const form = formOf(entry)
    return { ...open, screen: 'questions', sheet: null, opened: true, move: null, down: null, cleared: null, focus: a.id, skip: omit(s.skip, a.id), form: form ? { ...s.form, [a.id]: form } : omit(s.form, a.id), formErr: omit(s.formErr, a.id) }
  },
  // Back, or Skip, on a question being changed: the old answer was never taken away, so it simply stays.
  qKeepOld: (s) => (s.changing ? { ...s, changing: null, focus: null, form: omit(s.form, s.changing.id), formErr: omit(s.formErr, s.changing.id), move: null, down: null } : s),
  qFocus: (s, a) => (questionOf(s, a.id) ? { ...s, screen: 'questions', sheet: null, opened: true, skip: omit(s.skip, a.id), focus: a.id } : s),


  // Ask Buddgy: a fixed list of questions answered from the plan's own numbers. No model is called.
  askOpen: (s) => ({ ...s, sheet: 'ask', ask: { topic: null, text: '', miss: false } }),
  askTopic: (s, a) => ({ ...s, ask: { ...s.ask, topic: a.id, miss: false } }),
  askText: (s, a) => { const text = String(a.value ?? '').slice(0, 200); const topic = matchTopic(fullPlan(s), text); return { ...s, ask: { text, topic, miss: !topic } } },
  askBack: (s) => ({ ...s, ask: { topic: null, text: '', miss: false } }),

  // Picker sheets (DayOfMonthSheet, UnifiedDatePicker, CurrencySheet, CountrySelect, CategoryPickerSheet,
  // ProviderPickerSheet, NumberPickerSheet, OptionSheet): open, choose, Done applies, Close discards.
  pickOpen: (s, a) => {
    const [kind, ...rest] = String(a.id ?? '').split('|')
    if (!PICK_KINDS.has(kind)) return s
    const target = rest.join('|')
    if (s.sheet === 'pick' && s.pick?.kind === kind && s.pick?.target === target) return { ...s, sheet: null, pick: null }
    return { ...s, sheet: 'pick', pick: { kind, target, value: a.value ?? currentPick(s, kind, target), view: null, search: '', name: '', back: s.sheet && s.sheet !== 'pick' ? s.sheet : null } }
  },
  pickSet: (s, a) => (s.pick ? { ...s, pick: { ...s.pick, value: a.key ?? a.value ?? (a.n !== undefined ? Number(a.n) : null) } } : s),
  pickNav: (s, a) => (s.pick ? { ...s, pick: { ...s.pick, view: shiftMonth(s.pick.view ?? String(s.pick.value ?? AT).slice(0, 7), Number(a.n) || 0) } } : s),
  pickSearch: (s, a) => (s.pick ? { ...s, pick: { ...s.pick, search: String(a.value ?? '').slice(0, 40) } } : s),
  pickName: (s, a) => (s.pick ? { ...s, pick: { ...s.pick, name: String(a.value ?? '').trim().slice(0, 40), value: String(a.value ?? '').trim() ? `custom:${String(a.value).trim().slice(0, 40)}` : s.pick.value } } : s),
  pickDone: (s) => {
    const p = s.pick
    if (!p || p.value === null || p.value === undefined || p.value === '') return s
    // A picker opened from a sheet (What I know, a record's sheet) returns to that sheet.
    const closed = { ...s, sheet: p.back ?? null, pick: null }
    const [a, b, c2] = p.target.split('|')
    const v = p.value
    if (p.kind === 'country') return OPS.setCountry(closed, { value: v })
    if (p.kind === 'plancur') return OPS.setCur(closed, { value: v })
    if (p.kind === 'cur') return OPS.curPick(closed, { id: p.target, value: v })
    if (['day', 'date', 'number', 'month'].includes(p.kind) && a === 'q') return HANDLERS.fSet(closed, { id: b, key: c2, value: String(v) })
    if (p.kind === 'opt' && a === 'q') return HANDLERS.fPick(closed, { id: b, key: c2, n: v })
    if (p.kind === 'paidwith' && a === 'man') return { ...closed, man: { ...closed.man, paid: { ...(closed.man.paid ?? {}), [b]: v === 'cash' ? null : v } } }
    if (p.kind === 'date' && a === 'goal') return { ...closed, newGoal: { ...closed.newGoal, deadline: v } }
    if (p.kind === 'category' && a === 'tell') return HANDLERS.tellPick(closed, { id: `found:${b}`, value: v })
    if (p.kind === 'appopt') return HANDLERS.appPick(closed, { id: b, key: c2, n: v })
    // A picker for one of the app's own fields (app|record or question|field): the value is kept like a typed one.
    if (a === 'app') return HANDLERS.appSet(closed, { id: b, key: c2, value: String(v).startsWith('custom:') ? String(v).slice(7) : String(v) })
    if (p.kind === 'provider') {
      // AddAccountSheet: a bank or wallet from the list, or one typed; its balance is set in its own sheet.
      const name = String(v).startsWith('custom:') ? String(v).slice(7) : v
      const id = `pm.added.${s.seq + 1}`
      return { ...closed, seq: s.seq + 1, added: [...s.added, { id, name, type: WALLETS.includes(name) ? 'wallet' : 'bank_account', balance: 0, fresh: true }], sheet: `edit:${id}` }
    }
    return closed
  },
  learn: (s, a) => (a.id ? { ...s, learn: s.learn.includes(a.id) ? s.learn.filter((x) => x !== a.id) : [...s.learn, a.id] } : s),

  // The interface language (LanguageToggle). Display only: it never reaches the engine or the plan.
  setLang: (s, a) => (['en', 'ar'].includes(a.id) && a.id !== s.lang ? { ...s, lang: a.id } : s),

  // The question card: one question at a time.
  qPersona: (s, a) => { const pa = personaAnswer(personOf(s.pid), s, a.id); const next = pa && answerOrWrite(s, { q: a.id, by: 'persona', i: pa.i }); return next ? { ...next, sheet: null } : s },
  qNone: (s, a) => { const next = answerOrWrite(s, String(a.id).startsWith('card:') ? { q: a.id, by: 'leaveout' } : { q: a.id, by: 'none' }); return next ? { ...next, sheet: null, trail: next.trail.map((x, i) => (i === next.trail.length - 1 && next.trail !== s.trail && x.q === a.id ? { ...x, how: 'none' } : x)) } : s },
  qKeep: (s, a) => logAnswer(s, { q: a.id, by: 'none' }),
  // A record's "do you have any" question: a kind tile opens the record's own sheet with one row preset to that kind.
  qRecTile: (s, a) => {
    const q = questionOf(s, a.id)
    const f = q?.fields?.find((x) => x.kind === 'list')
    if (!f || !recordKindOf(q)) return s
    const kindKey = f.rows.find((r) => r.kind === 'choice' && !r.optional && ['who', 'kind'].includes(r.key))?.key
    const nameKey = f.rows.find((r) => r.kind === 'text')?.key
    const n = a.n === undefined ? null : Number(a.n)
    const row = a.to === 'opt' && kindKey && f.rows.find((r) => r.key === kindKey).options[n] !== undefined ? { [kindKey]: f.rows.find((r) => r.key === kindKey).options[n] }
      : a.to === 'sug' && nameKey && f.suggest?.[n] !== undefined ? { [nameKey]: f.suggest[n] } : {}
    // The income sheet opens on Monthly, as PaydayFormBody does.
    const often = f.rows.find((r) => r.key === 'often' && r.options?.includes(OFTEN.monthly))
    return { ...s, sheet: `rec:${q.id}`, form: { ...s.form, [q.id]: { [f.key]: [often ? { often: OFTEN.monthly, ...row } : row] } }, formErr: omit(s.formErr, q.id) }
  },
  // The topic-end screen's "Keep going": that boundary is not offered again.
  keepGoing: (s, a) => (TOPICS.includes(a.id) && !s.ends.includes(a.id) ? { ...s, ends: [...s.ends, a.id] } : s),
  // "Plan a big goal" without choosing one now.
  goalSkip: (s) => (s.goalSkip ? s : { ...s, goalSkip: true }),
  qRemove: (s, a) => answerOrWrite(s, { q: a.id, by: 'remove' }) ?? s,
  // A question's own fields: typed, picked, rows added and removed, then saved through the engine's checks.
  fSet: (s, a) => { if (!questionOf(s, a.id)) return s; return { ...s, form: { ...s.form, [a.id]: setVal(s.form[a.id] ?? {}, a.key, String(a.value ?? '')) } } },
  fPick: (s, a) => {
    const q = questionOf(s, a.id)
    const f = fieldAt(q, a.key)
    const label = f?.options?.[Number(a.n)]
    if (label === undefined) return s
    const form = s.form[a.id] ?? {}
    const cur = getVal(form, a.key)
    let next
    if (!f.multi) next = label
    else {
      const list = Array.isArray(cur) ? cur : []
      next = list.includes(label) ? list.filter((x) => x !== label) : isNone(label) ? [label] : [...list.filter((x) => !isNone(x)), label]
    }
    const picked = { ...s, form: { ...s.form, [a.id]: setVal(form, a.key, next) } }
    // One single choice and nothing else: the tap is the answer (the Studio card).
    return savesOnTap(q) && !String(a.key).includes('.') ? HANDLERS.fSave(picked, { id: a.id }) : picked
  },
  fRowAdd: (s, a) => {
    const q = questionOf(s, a.id)
    const f = q?.fields?.find((x) => x.key === a.key)
    if (f?.kind !== 'list') return s
    const name = a.n !== undefined ? f.suggest?.[Number(a.n)] : undefined
    const nameKey = f.rows.find((r) => r.kind === 'text')?.key
    const form = s.form[a.id] ?? {}
    return { ...s, form: { ...s.form, [a.id]: { ...form, [a.key]: [...(form[a.key] ?? []), name && nameKey ? { [nameKey]: name } : {}] } } }
  },
  fRowDel: (s, a) => { const form = s.form[a.id] ?? {}; const rows = form[a.key] ?? []; const n = Number(a.n); return n >= 0 && n < rows.length ? { ...s, form: { ...s.form, [a.id]: { ...form, [a.key]: rows.filter((_, i) => i !== n) } } } : s },
  fSave: (s, a) => {
    const q = questionOf(s, a.id)
    if (!q) return s
    const form = s.form[a.id] ?? {}
    // An amount typed in another currency: the field (or every amount in a list's rows) carries the currency picked.
    const pick = (f) => form[`${f.key}@cur`]
    const asked = { ...q, fields: q.fields.map((f) => (!pick(f) ? f : f.kind === 'amount' ? { ...f, cur: pick(f) } : f.kind === 'list' ? { ...f, rows: f.rows.map((r) => (r.kind === 'amount' ? { ...r, cur: pick(f) } : r)) } : f)) }
    const values = valuesFor(asked, form)
    const r = answerFromFields(compute(s).profile, q.id, values, { question: asked, at: AT, asOf: AT })
    // Saved from a record's sheet, the sheet closes with the answer written to that record.
    const next = r.result === 'applied' && answerOrWrite(s, { q: q.id, by: 'fields', values, question: asked, appFields: s.appf?.[q.id] })
    if (next) return { ...next, sheet: null }
    return { ...s, formErr: { ...s.formErr, [q.id]: { errors: r.errors ?? [], reason: r.result === 'no_effect' ? 'state.that_changes_nothing_on_file' : r.errors?.length ? null : 'state.that_answer_could_not_be' } } }
  },
  // "I'm not sure: use about X for now" (amount screens): Buddgy's estimate, worked out here and never taken from the
  // action, is written through the same answer path as a typed amount, with provenance "estimate" and its basis.
  qUnsure: (s, a) => {
    const c = compute(s)
    const q = questionOf(s, a.id)
    const est = q && estimateFor(q, c.profile, c.plan)
    const f = q?.fields.find((x) => x.kind === 'amount' && !x.optional)
    return est && f && !recordKindOf(q) ? logAnswer(s, { q: q.id, by: 'estimate', values: { [f.key]: String(est.value.amt) }, question: q, estimate: est.basis }, 'estimate') : s
  },
  // "Enter the real amount" on an estimated line: its amount question, first on the question card.
  qReal: (s, a) => {
    const id = `estimate.confirm:${a.id}`
    return questionOf(s, id) ? { ...go(s, 'questions'), sheet: null, skip: omit(s.skip, id), focus: id } : s
  },
  // Skip (the top bar): the question stays open in the plan.
  qLater: (s, a) => { if (s.changing?.id === a.id) return HANDLERS.qKeepOld(s); const q = questionOf(s, a.id); return q ? stepped({ ...s, move: null, down: null, seq: s.seq + 1, skip: { ...omit(s.skip, a.id), [a.id]: `later:${s.seq + 1}` } }, q, 'skip') : s },
  qAgain: (s) => ({ ...s, skip: {}, ends: [], trail: s.trail.filter((x) => x.how !== 'skip') }),
  // The top bar's Back on the question card: undoes the last step (an answer, a None, a skip or an estimate).
  qUndo: (s) => {
    const last = s.trail[s.trail.length - 1]
    const base = { ...s, move: null, down: null, cleared: null, sheet: null }
    if (!last) return s
    const rest = { ...base, trail: s.trail.slice(0, -1), ends: s.ends.filter((x) => x !== last.topic) }
    return last.how === 'skip' ? { ...rest, skip: omit(s.skip, last.q) } : { ...rest, log: s.log.filter((e) => e.q !== last.q), skip: (last.held ?? []).reduce(omit, s.skip) }
  },

  // When money is short. Drag to reorder (the Reorder pattern of SplitSavingsSheet); Move up and Move down stay for
  // keyboards and screen readers. Buddgy's suggested order is pre-filled and applied only on "Use this order" (D44).
  rankMove: (s, a) => { const order = rankOrder(compute(s), s); const from = order.indexOf(a.id); const to = Math.max(0, Math.min(order.length - 1, Number(a.n))); if (from < 0 || !Number.isInteger(to) || from === to) return s; const next = [...order]; next.splice(from, 1); next.splice(to, 0, a.id); return { ...s, debtOrder: next } },
  rankUse: (s) => ({ ...s, debtOrder: rankOrder(compute(s), s) }),
  rankUp: (s, a) => { const order = rankOrder(compute(s), s); const next = move(order, a.id, -1); return next === order ? s : { ...s, debtOrder: next } },
  rankDown: (s, a) => { const order = rankOrder(compute(s), s); const next = move(order, a.id, 1); return next === order ? s : { ...s, debtOrder: next } },

  // Suggested trims
  trimYes: (s, a) => { const tx = compute(s).plan.suggestions.find((x) => x.lineId === a.id); return tx ? { ...s, trims: { ...s.trims, [tx.lineId]: tx.by } } : s },
  trimNo: (s, a) => ({ ...s, declined: [...new Set([...s.declined, a.id])] }),
  trimUndo: (s, a) => ({ ...s, trims: omit(s.trims, a.id), declined: s.declined.filter((x) => x !== a.id) }),
  scenario: (s, a) => (['current', 'chosen', 'all_trims'].includes(a.id) ? { ...s, scenario: a.id } : s),

  // The plan. "Use this plan" approves it: the tour's Budget stop is done (onboarding.tour.status.budget). Confetti only
  // when the plan accepted fits; the first plan built is cheered once, never a shortfall.
  // ActivateSheet's "Make active": the plan is approved and the sheet closes.
  usePlan: (s) => (s.approved ? { ...s, sheet: null } : { ...s, approved: true, confetti: fitsOf(compute(s).plan), cheered: true, sheet: null }),
  cheer: (s) => ({ ...s, cheered: true, sheet: null }),
  pricesNew: (s) => go({ ...s, snap: 'later' }, 'plan'),
  pricesOld: (s) => ({ ...s, snap: 'now' }),

  // Build it yourself (Blank)
  manGroup: (s, a) => ({ ...s, man: { ...s.man, open: s.man.open === a.id ? null : a.id } }),
  manAdd: (s, a) => {
    const cat = LIBRARY.flatMap((g) => g.cats).find((c) => c.cat === a.id)
    return cat ? { ...s, man: { ...s.man, n: s.man.n + 1, lines: [...s.man.lines, { id: `m${s.man.n + 1}`, cat: cat.cat, label: cat.label, amt: 0 }] } } : s
  },
  manAmt: (s, a) => amountOr(s, `man:${a.id}`, a.value, (n) => ({ ...s, err: null, man: { ...s.man, lines: s.man.lines.map((l) => (l.id === a.id ? { ...l, amt: n } : l)) } })),
  // A held line that is an app record (a subscription) is corrected on the record itself: one write path.
  manEdit: (s, a) => amountOr(s, `edit:${a.id}`, a.value, (n) => (recordOf(compute(s).app, a.id) ? { ...s, err: null, rec: { ...s.rec, [a.id]: n } } : { ...s, err: null, man: { ...s.man, edits: { ...s.man.edits, [a.id]: n } } })),
  fold: (s, a) => (a.id ? { ...s, fold: s.fold.includes(a.id) ? s.fold.filter((x) => x !== a.id) : [...s.fold, a.id] } : s),
  manDel: (s, a) => ({ ...s, man: { ...s.man, lines: s.man.lines.filter((l) => l.id !== a.id) } }),
  customName: (s, a) => ({ ...s, man: { ...s.man, cname: String(a.value ?? '').slice(0, 40) } }),
  customGroup: (s, a) => (LIBRARY.some((g) => g.g === a.id) ? { ...s, man: { ...s.man, cgroup: a.id } } : s),
  customAdd: (s) => {
    const g = LIBRARY.find((x) => x.g === s.man.cgroup)
    const name = s.man.cname.trim()
    if (!g || !name) return { ...s, err: { key: 'custom', text: 'state.give_it_a_name_and' } }
    return { ...s, err: null, man: { ...s.man, n: s.man.n + 1, cname: '', cgroup: null, lines: [...s.man.lines, { id: `m${s.man.n + 1}`, cat: g.cats[0].cat, label: name, amt: 0, custom: g.label }] } }
  },

  // States gallery
  statesShow: (s, a) => (STATE_VIEWS.includes(a.id) ? { ...s, view: a.id, saved: false } : s),
  retry: (s) => ({ ...s, saved: true }),

  // Reviewer panel
  persona: (s, a) => (personOf(a.id).id === a.id ? { ...initialState(a.id), tab: s.tab, theme: s.theme, lang: s.lang, mode: s.mode } : s),
  restart: (s) => ({ ...initialState(s.pid), tab: s.tab, theme: s.theme, lang: s.lang, mode: s.mode }),
  finish: (s) => finishedState(s.pid, { tab: s.tab, theme: s.theme, lang: s.lang, mode: s.mode }),
  tab: (s, a) => (['engine', 'app', 'before', 'about'].includes(a.id) ? { ...s, tab: a.id } : s),
  theme: (s, a) => (['auto', 'light', 'dark'].includes(a.id) ? { ...s, theme: a.id } : s),
  income: (s, a) => { const d = Number(a.n); return Number.isFinite(d) && d !== 0 ? { ...s, edits: { ...s.edits, income: s.edits.income + d } } : s },
  strategy: (s, a) => (DEBT_ORDERS.includes(a.id) ? { ...s, edits: { ...s.edits, strategy: a.id } } : s),
  horizon: (s, a) => (HORIZONS.includes(Number(a.n)) ? { ...s, edits: { ...s.edits, horizon: Number(a.n) } } : s),
  labCur: (s, a) => (canPlanIn(a.id) ? { ...s, cur: a.id } : s),
  labCountry: (s, a) => (ALL_COUNTRIES.some(([k]) => k === a.id) ? { ...s, country: a.id } : s),
  labReset: (s) => ({ ...s, edits: { income: 0, strategy: null, horizon: null } }),
  states: (s) => go(s, 'states'),
}

export const HANDLED = new Set(Object.keys(HANDLERS))

export const PICK_KINDS = new Set(['appopt', 'month', 'country', 'plancur', 'cur', 'day', 'date', 'number', 'opt', 'category', 'provider', 'paidwith', 'account'])
/** What an app field shows before it is touched (the default of the sheet that holds it). */
const APP_DEFAULT = { cycle: 'monthly' }
const shiftMonth = (ym, d) => { const [y, m] = ym.split('-').map(Number); const k = y * 12 + (m - 1) + d; return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}` }
/** What a picker shows as chosen when it opens: the value already held. */
function currentPick(s, kind, target) {
  const c = compute(s)
  const [a, b, k] = target.split('|')
  if (kind === 'country') return c.start.country
  if (kind === 'plancur') return c.start.planCur
  if (kind === 'cur') return a === 'q' ? s.form[b]?.[`${k}@cur`] ?? null : a === 'man' ? s.man.lines.find((l) => l.id === b)?.cur ?? c.start.planCur : c.start.planCur
  if (a === 'q') { const v = s.form[b]?.[k]; return kind === 'opt' ? null : v ?? null }
  if (kind === 'appopt') return APP_OPTS[k].indexOf(s.appf?.[b]?.[k] ?? APP_DEFAULT[k])
  if (a === 'app') return s.appf?.[b]?.[k] ?? null
  if (kind === 'date' && a === 'goal') return s.newGoal.deadline ?? '2027-12-01'
  if (kind === 'category' && a === 'tell') return s.tell.pick[`found:${b}`] ?? tellOf(s).found[Number(b)]?.suggest ?? null
  if (kind === 'paidwith') return (b in (s.man.paid ?? {}) ? s.man.paid[b] : [...(c.profile.spend ?? [])].find((x) => x.id === b)?.paidBy) ?? 'cash'
  return null
}

export function reduce(state, action) {
  const h = HANDLERS[action?.type]
  if (!h) throw new Error(`reduce: no handler for "${action?.type}"`)
  return h(state, action)
}

/** The one place a clicked or changed element becomes an action: used by app.js and by the smoke test. */
export function actionFrom(data, value) {
  const a = { type: data.act }
  for (const k of ['id', 'to', 'key', 'n']) if (data[k] !== undefined) a[k] = data[k]
  if (value !== undefined) a.value = value
  return a
}

export { AT, AMOUNT_FIELD }
