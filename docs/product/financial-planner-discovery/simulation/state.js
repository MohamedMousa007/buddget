// Every change to the page's state goes through reduce(state, action). Pure: no DOM, no clock, no randomness, so the
// smoke test can drive the page in Node with the same actions the browser sends.
import { answerFromFields } from './intake/resolve.js'
import { compute, personOf, parseAmount, cadenceFor, nextWeekday, personaAnswer, rankOrder, AT, LIBRARY } from './model.js'

/** The journey, in order. The step list, Back and Continue all read this. */
export const JOURNEY = [
  ['you', 'You'], ['how', 'How to tell me'], ['income', 'Money in'], ['accounts', 'Where it lives'], ['fixed', 'The big things'],
  ['words', 'Your words'], ['understood', 'What I understood'], ['picture', 'What Buddgy knows'], ['questions', 'Questions'],
  ['rank', 'When money is short'], ['trims', 'Suggested trims'], ['plan', 'Your plan'], ['dates', 'Pay dates'],
  ['prices', 'Prices updated'], ['keep', 'Keeping it true'], ['manual', 'Build it yourself'],
]
/** Screens outside the journey: reached from the reviewer panel. */
export const EXTRA_SCREENS = [['states', 'Screen states']]
export const SCREEN_IDS = new Set([...JOURNEY, ...EXTRA_SCREENS].map(([id]) => id))
export const STATE_VIEWS = ['loading', 'offline', 'error', 'empty']
export const DEBT_ORDERS = ['avalanche', 'snowball']
export const HORIZONS = [12, 24, 36]

export function initialState(pid = 'karim') {
  return {
    pid, screen: 'you', history: [], sheet: null, welcome: false,
    name: personOf(pid).name, lang: personOf(pid).narrative?.lang?.startsWith('ar') ? 'ar' : 'en',
    how: null, consent: false,
    inc: {}, extraInc: [], extraAcc: [], extraCards: [], fixed: {},
    told: false, decisions: {}, draft: {}, editing: null, err: null,
    log: [], skip: {}, form: {}, formErr: {}, fold: [],
    debtOrder: null, trims: {}, declined: [], scenario: 'chosen', snap: 'now',
    sms: null, reminders: { payday: true, bill: true, over: false }, remindersDone: false,
    man: { lines: [], edits: {}, open: null, cname: '', cgroup: null, n: 0 },
    view: 'loading', saved: false, seq: 0,
    edits: { income: 0, strategy: null, horizon: null },
    tab: 'engine', theme: 'auto',
  }
}

/** The person's own finished journey: their words saved with their choices, every recorded answer given. */
export function finishedState(pid, keep = {}) {
  const p = personOf(pid)
  return {
    ...initialState(pid), ...keep, screen: 'plan', how: p.narrative?.mode ?? 'ask', consent: Boolean(p.narrative),
    told: Boolean(p.candidates), decisions: { ...(p.decisions ?? {}) }, draft: { ...(p.decisions ?? {}) },
    log: p.answers.map((a, i) => ({ q: a.q, by: 'persona', i })),
  }
}

const idx = (id) => JOURNEY.findIndex(([x]) => x === id)
const go = (s, to) => (!SCREEN_IDS.has(to) || to === s.screen ? s : { ...s, screen: to, history: [...s.history, s.screen].slice(-60), sheet: null, editing: null, err: null, welcome: false })
const setInc = (s, id, patch) => {
  const extra = s.extraInc.find((x) => x.id === id)
  if (extra) return { ...s, err: null, extraInc: s.extraInc.map((x) => (x.id === id ? { ...x, ...patch } : x)) }
  const known = (personOf(s.pid).base.incomes ?? []).some((i) => i.id === id)
  return known ? { ...s, err: null, inc: { ...s.inc, [id]: { ...(s.inc[id] ?? {}), ...patch } } } : s
}
const incomeOf = (s, id) => compute(s).start.incomes.find((i) => i.id === id) ?? s.extraInc.find((x) => x.id === id)
const amountOr = (s, key, raw, ok) => {
  if (String(raw ?? '').trim() === '') return ok(0)
  const n = parseAmount(raw)
  return n === null ? { ...s, err: { key, text: 'Please type the amount in numbers, for example 1500.' } } : ok(n)
}
// Each logged answer remembers whether its question was needed, so the questions screen can count "Needed: 2 of 3".
const logAnswer = (s, entry) => {
  const crit = Boolean(compute(s).plan.questions.find((x) => x.id === entry.q)?.critical)
  return { ...s, log: [...s.log.filter((e) => e.q !== entry.q), { ...entry, crit }], skip: omit(s.skip, entry.q), form: omit(s.form, entry.q), formErr: omit(s.formErr, entry.q) }
}
const questionOf = (s, id) => compute(s).plan.questions.find((x) => x.id === id) ?? null
/** A field by key; a field inside a list row is "list.row.sub". */
function fieldAt(q, key) {
  const [k, i, sub] = String(key).split('.')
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
const mainField = (data) => ['value', 'payment', 'contribution', 'target', 'balance'].find((k) => data?.[k]?.amt !== undefined)

/** One handler per action name. The element helper refuses any name that is not a key here. */
export const HANDLERS = {
  // Moving around
  go: (s, a) => go(s, a.to),
  back: (s) => {
    if (s.sheet) return { ...s, sheet: null }
    if (s.history.length) return { ...s, screen: s.history[s.history.length - 1], history: s.history.slice(0, -1), editing: null, err: null, welcome: false }
    const i = idx(s.screen)
    return i > 0 ? { ...s, screen: JOURNEY[i - 1][0], editing: null, err: null, welcome: false } : { ...s, sheet: 'leave' }
  },
  close: (s) => ({ ...s, sheet: 'leave' }),
  stay: (s) => ({ ...s, sheet: null }),
  leave: (s) => ({ ...s, sheet: null, screen: 'picture', history: [], welcome: true, editing: null }),
  sheet: (s, a) => (a.id ? { ...s, sheet: a.id } : s),
  sheetClose: (s) => ({ ...s, sheet: null }),

  // Screen 1
  setName: (s, a) => ({ ...s, name: String(a.value ?? '').trim().slice(0, 40) || personOf(s.pid).name }),
  setLang: (s, a) => (['en', 'ar'].includes(a.id) ? { ...s, lang: a.id } : s),

  // Screen 2
  pickHow: (s, a) => (['voice', 'typed', 'ask'].includes(a.id) ? { ...s, how: a.id, consent: a.id === 'ask' ? false : s.consent } : s),
  agree: (s) => go({ ...s, consent: true }, 'income'),
  askInstead: (s) => go({ ...s, how: 'ask', consent: false }, 'income'),

  // Screen 3
  incFreq: (s, a) => { const i = incomeOf(s, a.id); return i ? setInc(s, a.id, { cadence: cadenceFor(a.key, i.cadence) }) : s },
  incWeekday: (s, a) => setInc(s, a.id, { cadence: { type: 'weekly', anchor: nextWeekday(Number(a.n) % 7) } }),
  incNext: (s, a) => (/^\d{4}-\d{2}-\d{2}$/.test(a.value ?? '') ? setInc(s, a.id, { cadence: { type: 'biweekly', anchor: a.value } }) : s),
  incDay: (s, a) => { const d = Number(a.value); return d >= 1 && d <= 31 ? setInc(s, a.id, { cadence: { type: 'monthly', day: d } }) : s },
  incDays: (s, a) => {
    const i = incomeOf(s, a.id)
    const d = Number(a.value)
    if (!i || i.cadence?.type !== 'semimonthly' || !(d >= 1 && d <= 31)) return s
    const days = [...i.cadence.days]
    days[Number(a.n) === 1 ? 1 : 0] = d
    if (days[0] === days[1]) return { ...s, err: { key: `days:${a.id}`, text: 'Pick two different days.' } }
    return setInc(s, a.id, { cadence: { type: 'semimonthly', days: days.sort((x, y) => x - y) } })
  },
  incAmt: (s, a) => amountOr(s, `amt:${a.id}`, a.value, (n) => setInc(s, a.id, { amt: n })),
  incLow: (s, a) => amountOr(s, `low:${a.id}`, a.value, (n) => setInc(s, a.id, { low: n || undefined })),
  incMonth: (s, a) => {
    const i = incomeOf(s, a.id)
    if (!i?.byMonth) return s
    return amountOr(s, `m${a.n}:${a.id}`, a.value, (n) => { const byMonth = [...i.byMonth]; byMonth[Number(a.n)] = n; return setInc(s, a.id, { byMonth }) })
  },
  incLabel: (s, a) => (s.extraInc.some((x) => x.id === a.id) ? setInc(s, a.id, { label: String(a.value ?? '').slice(0, 40) }) : s),
  incAdd: (s) => ({ ...s, seq: s.seq + 1, extraInc: [...s.extraInc, { id: `inc.added.${s.seq + 1}`, label: '', amt: 0, cadence: { type: 'monthly', day: 1 } }] }),
  incRemove: (s, a) => ({ ...s, extraInc: s.extraInc.filter((x) => x.id !== a.id) }),

  // Screen 4
  accAdd: (s) => ({ ...s, seq: s.seq + 1, extraAcc: [...s.extraAcc, { id: `acc.added.${s.seq + 1}`, label: '', type: 'bank', bal: 0 }] }),
  accLabel: (s, a) => ({ ...s, extraAcc: s.extraAcc.map((x) => (x.id === a.id ? { ...x, label: String(a.value ?? '').slice(0, 40) } : x)) }),
  accType: (s, a) => (['bank', 'cash', 'wallet', 'savings'].includes(a.key) ? { ...s, extraAcc: s.extraAcc.map((x) => (x.id === a.id ? { ...x, type: a.key } : x)) } : s),
  accBal: (s, a) => amountOr(s, `bal:${a.id}`, a.value, (n) => ({ ...s, err: null, extraAcc: s.extraAcc.map((x) => (x.id === a.id ? { ...x, bal: n } : x)) })),
  accRemove: (s, a) => ({ ...s, extraAcc: s.extraAcc.filter((x) => x.id !== a.id), extraCards: s.extraCards.map((k) => (k.on === a.id ? { ...k, on: null } : k)) }),
  cardAdd: (s) => ({ ...s, seq: s.seq + 1, extraCards: [...s.extraCards, { id: `card.added.${s.seq + 1}`, label: '', type: 'debit', on: null }] }),
  cardLabel: (s, a) => ({ ...s, extraCards: s.extraCards.map((x) => (x.id === a.id ? { ...x, label: String(a.value ?? '').slice(0, 40) } : x)) }),
  cardType: (s, a) => (['debit', 'credit'].includes(a.key) ? { ...s, extraCards: s.extraCards.map((x) => (x.id === a.id ? { ...x, type: a.key } : x)) } : s),
  cardOn: (s, a) => ({ ...s, extraCards: s.extraCards.map((x) => (x.id === a.id ? { ...x, on: a.value || null } : x)) }),
  cardRemove: (s, a) => ({ ...s, extraCards: s.extraCards.filter((x) => x.id !== a.id) }),

  // Screen 5: each tap is an answer, saved at once, and replaces an earlier one to the same question.
  home: (s, a) => (['rent', 'own', 'family', 'work'].includes(a.id) ? logAnswer({ ...s, fixed: { ...s.fixed, home: a.id } }, { q: 'housing.status', by: 'fixed', facts: [{ domain: 'set', path: 'housing', data: { status: a.id } }] }) : s),
  kids: (s, a) => { const n = Number(a.n); return n >= 0 && n <= 3 ? logAnswer({ ...s, fixed: { ...s.fixed, kids: n } }, { q: 'fixed.children', by: 'fixed', facts: [{ domain: 'set', path: 'household.children', data: Array.from({ length: n }, () => ({})) }] }) : s },
  support: (s, a) => (a.id === 'no' ? logAnswer({ ...s, fixed: { ...s.fixed, support: 'no' } }, { q: 'support.family', by: 'fixed', facts: [] }) : a.id === 'yes' ? { ...s, fixed: { ...s.fixed, support: 'yes' }, log: s.log.filter((e) => !(e.q === 'support.family' && e.by === 'fixed')) } : s),
  owe: (s, a) => (a.id === 'no' ? logAnswer({ ...s, fixed: { ...s.fixed, owe: 'no' } }, { q: 'debts.any', by: 'fixed', facts: [] }) : ['yes', 'later'].includes(a.id) ? { ...s, fixed: { ...s.fixed, owe: a.id }, log: s.log.filter((e) => !(e.q === 'debts.any' && e.by === 'fixed')) } : s),

  // Screen 7: nothing is written until Save; the draft holds every choice.
  factKeep: (s, a) => ({ ...s, draft: { ...s.draft, [a.id]: 'accept' } }),
  factRemove: (s, a) => ({ ...s, draft: { ...s.draft, [a.id]: 'reject' }, editing: s.editing === a.id ? null : s.editing }),
  factPut: (s, a) => ({ ...s, draft: omit(s.draft, a.id) }),
  factChoose: (s, a) => ({ ...s, draft: { ...s.draft, [a.id]: { answer: a.key } } }),
  factEdit: (s, a) => ({ ...s, editing: s.editing === a.id ? null : a.id, err: null }),
  factAmt: (s, a) => {
    const p = compute(s).proposals.find((x) => x.id === a.id)
    const f = mainField(p?.data)
    if (!f) return s
    const n = parseAmount(a.value)
    if (n === null || n === 0) return { ...s, err: { key: `fact:${a.id}`, text: 'Please type the amount in numbers, for example 1500.' } }
    return { ...s, err: null, draft: { ...s.draft, [a.id]: { edit: { ...p.data, [f]: { ...p.data[f], amt: n } } } } }
  },
  save: (s) => go({ ...s, told: true, decisions: { ...s.draft }, editing: null }, 'picture'),

  // Screen 9: one question at a time.
  qPersona: (s, a) => { const pa = personaAnswer(personOf(s.pid), s, a.id); return pa ? logAnswer(s, { q: a.id, by: 'persona', i: pa.i }) : s },
  qNone: (s, a) => (a.id === 'debts.rank' ? { ...s, skip: { ...s.skip, [a.id]: 'unsure' } } : logAnswer(s, String(a.id).startsWith('card:') ? { q: a.id, by: 'leaveout' } : { q: a.id, by: 'none' })),
  qKeep: (s, a) => logAnswer(s, { q: a.id, by: 'none' }),
  qRemove: (s, a) => logAnswer(s, { q: a.id, by: 'remove' }),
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
      // "None" in a list of several clears the others, and choosing another clears "None".
      next = list.includes(label) ? list.filter((x) => x !== label) : isNone(label) ? [label] : [...list.filter((x) => !isNone(x)), label]
    }
    return { ...s, form: { ...s.form, [a.id]: setVal(form, a.key, next) } }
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
    const values = valuesFor(q, s.form[a.id] ?? {})
    const r = answerFromFields(compute(s).profile, q.id, values, { question: q, at: AT, asOf: AT })
    if (r.result === 'applied') return logAnswer(s, { q: q.id, by: 'fields', values, question: q })
    return { ...s, formErr: { ...s.formErr, [q.id]: { errors: r.errors ?? [], reason: r.result === 'no_effect' ? 'That changes nothing on file, so the question stays open.' : r.errors?.length ? null : 'That answer could not be used.' } } }
  },
  qUnsure: (s, a) => ({ ...s, skip: { ...s.skip, [a.id]: 'unsure' } }),
  qLater: (s, a) => ({ ...s, seq: s.seq + 1, skip: { ...omit(s.skip, a.id), [a.id]: `later:${s.seq + 1}` } }),
  qAgain: (s) => ({ ...s, skip: {} }),
  qUndo: (s) => (s.log.length ? { ...s, log: s.log.slice(0, -1) } : s),

  // Screen 10
  rankUse: (s) => ({ ...s, debtOrder: rankOrder(compute(s), s) }),
  rankUp: (s, a) => { const order = rankOrder(compute(s), s); const next = move(order, a.id, -1); return next === order ? s : { ...s, debtOrder: next } },
  rankDown: (s, a) => { const order = rankOrder(compute(s), s); const next = move(order, a.id, 1); return next === order ? s : { ...s, debtOrder: next } },

  // Screen 11
  trimYes: (s, a) => { const t = compute(s).plan.suggestions.find((x) => x.lineId === a.id); return t ? { ...s, trims: { ...s.trims, [t.lineId]: t.by } } : s },
  trimNo: (s, a) => ({ ...s, declined: [...new Set([...s.declined, a.id])] }),
  trimUndo: (s, a) => ({ ...s, trims: omit(s.trims, a.id), declined: s.declined.filter((x) => x !== a.id) }),
  scenario: (s, a) => (['current', 'chosen', 'all_trims'].includes(a.id) ? { ...s, scenario: a.id } : s),

  // Screens 12 to 14
  usePlan: (s) => go(s, 'keep'),
  pricesNew: (s) => go({ ...s, snap: 'later' }, 'plan'),
  pricesOld: (s) => ({ ...s, snap: 'now' }),

  // Screen 15
  smsOn: (s) => ({ ...s, sms: 'on' }),
  smsOff: (s) => ({ ...s, sms: 'off' }),
  smsAgain: (s) => ({ ...s, sms: null, remindersDone: false }),
  remind: (s, a) => (a.id in s.reminders ? { ...s, reminders: { ...s.reminders, [a.id]: !s.reminders[a.id] } } : s),
  remindDone: (s) => ({ ...s, remindersDone: true }),

  // Screen 16
  manGroup: (s, a) => ({ ...s, man: { ...s.man, open: s.man.open === a.id ? null : a.id } }),
  manAdd: (s, a) => {
    const cat = LIBRARY.flatMap((g) => g.cats).find((c) => c.cat === a.id)
    return cat ? { ...s, man: { ...s.man, n: s.man.n + 1, lines: [...s.man.lines, { id: `m${s.man.n + 1}`, cat: cat.cat, label: cat.label, amt: 0 }] } } : s
  },
  manAmt: (s, a) => amountOr(s, `man:${a.id}`, a.value, (n) => ({ ...s, err: null, man: { ...s.man, lines: s.man.lines.map((l) => (l.id === a.id ? { ...l, amt: n } : l)) } })),
  manEdit: (s, a) => amountOr(s, `edit:${a.id}`, a.value, (n) => ({ ...s, err: null, man: { ...s.man, edits: { ...s.man.edits, [a.id]: n } } })),
  fold: (s, a) => (a.id ? { ...s, fold: s.fold.includes(a.id) ? s.fold.filter((x) => x !== a.id) : [...s.fold, a.id] } : s),
  manDel: (s, a) => ({ ...s, man: { ...s.man, lines: s.man.lines.filter((l) => l.id !== a.id) } }),
  customName: (s, a) => ({ ...s, man: { ...s.man, cname: String(a.value ?? '').slice(0, 40) } }),
  customGroup: (s, a) => (LIBRARY.some((g) => g.g === a.id) ? { ...s, man: { ...s.man, cgroup: a.id } } : s),
  customAdd: (s) => {
    const g = LIBRARY.find((x) => x.g === s.man.cgroup)
    const name = s.man.cname.trim()
    if (!g || !name) return { ...s, err: { key: 'custom', text: 'Give it a name and pick the group it belongs to.' } }
    return { ...s, err: null, man: { ...s.man, n: s.man.n + 1, cname: '', cgroup: null, lines: [...s.man.lines, { id: `m${s.man.n + 1}`, cat: g.cats[0].cat, label: name, amt: 0, custom: g.label }] } }
  },

  // States gallery
  statesShow: (s, a) => (STATE_VIEWS.includes(a.id) ? { ...s, view: a.id, saved: false } : s),
  retry: (s) => ({ ...s, saved: true }),

  // Reviewer panel
  persona: (s, a) => (personOf(a.id).id === a.id ? { ...initialState(a.id), tab: s.tab, theme: s.theme } : s),
  restart: (s) => ({ ...initialState(s.pid), tab: s.tab, theme: s.theme }),
  finish: (s) => finishedState(s.pid, { tab: s.tab, theme: s.theme }),
  tab: (s, a) => (['engine', 'before', 'about'].includes(a.id) ? { ...s, tab: a.id } : s),
  theme: (s, a) => (['auto', 'light', 'dark'].includes(a.id) ? { ...s, theme: a.id } : s),
  income: (s, a) => { const d = Number(a.n); return Number.isFinite(d) && d !== 0 ? { ...s, edits: { ...s.edits, income: s.edits.income + d } } : s },
  strategy: (s, a) => (DEBT_ORDERS.includes(a.id) ? { ...s, edits: { ...s.edits, strategy: a.id } } : s),
  horizon: (s, a) => (HORIZONS.includes(Number(a.n)) ? { ...s, edits: { ...s.edits, horizon: Number(a.n) } } : s),
  labReset: (s) => ({ ...s, edits: { income: 0, strategy: null, horizon: null } }),
  states: (s) => go(s, 'states'),
}

export const HANDLED = new Set(Object.keys(HANDLERS))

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

export { AT }
