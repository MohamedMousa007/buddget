// Every change to the page's state goes through reduce(state, action). Pure: no DOM, no clock, no randomness, so the
// smoke test can drive the page in Node with the same actions the browser sends.
import { answerFromFields } from './intake/resolve.js'
import { reread } from './intake/reread.js'
import { matchTopic } from './engine/explain.js'
import { canPlanIn, usualCurrency, ALL_COUNTRIES, PLAN_CURRENCIES, OTHER_CURRENCIES, WALLETS } from './places.js'
import { fullPlan, wordsOf, candidatesOf, leftOf } from './model.js'
import { compute, fitsOf, personOf, parseAmount, cadenceFor, nextWeekday, personaAnswer, rankOrder, AT, LIBRARY } from './model.js'
import { t } from './copy.js'

/** The journey, in order. The step list, Back and Continue all read this. */
export const JOURNEY = [
  ['you', t('state.you')], ['how', t('state.how_to_tell_me')], ['income', t('state.money_in')], ['accounts', t('state.where_it_lives')], ['fixed', t('state.the_big_things')],
  ['words', t('state.your_words')], ['understood', t('state.what_i_understood')], ['picture', t('state.what_buddgy_knows')], ['questions', t('state.questions')],
  ['rank', t('state.when_money_is_short')], ['trims', t('state.suggested_trims')], ['plan', t('state.your_plan')], ['dates', t('state.pay_dates')],
  ['prices', t('state.prices_updated')], ['keep', t('state.keeping_it_true')], ['manual', t('state.build_it_yourself')],
]
/** Screens outside the journey: reached from the reviewer panel. */
export const EXTRA_SCREENS = [['states', t('state.screen_states')], ['reveal', t('state.reveal_screen')], ['start', t('state.who_to_test')]]
/** The app mockup's Test menu stages: [label key, screen]. Later stages start from the person's finished answers. */
export const STAGES = [['chapter.about', 'you'], ['chapter.money', 'income'], ['chapter.questions', 'questions'], ['chapter.plan', 'plan'], ['state.pay_dates', 'dates'], ['state.keeping_it_true', 'keep'], ['state.build_it_yourself', 'manual']]
export const SCREEN_IDS = new Set([...JOURNEY, ...EXTRA_SCREENS].map(([id]) => id))
export const STATE_VIEWS = ['loading', 'offline', 'error', 'empty']
export const DEBT_ORDERS = ['avalanche', 'snowball']
export const HORIZONS = [12, 24, 36]

export function initialState(pid = 'karim') {
  return {
    pid, mode: 'lab', screen: 'you', history: [], sheet: null, welcome: false,
    name: personOf(pid).name, lang: 'en',
    how: null, consent: false,
    inc: {}, extraInc: [], extraAcc: [], extraCards: [], fixed: {},
    told: false, decisions: {}, draft: {}, editing: null, err: null,
    log: [], skip: {}, form: {}, formErr: {}, fold: [],
    debtOrder: null, trims: {}, declined: [], scenario: 'chosen', snap: 'now',
    sms: null, reminders: { payday: true, bill: true, over: false }, remindersDone: false,
    man: { lines: [], edits: {}, paid: {}, open: null, cname: '', cgroup: null, n: 0 },
    view: 'loading', saved: false, seq: 0,
    edits: { income: 0, strategy: null, horizon: null },
    tab: 'engine', theme: 'auto',
    cur: null, country: null, suggestCur: null, open: null, pick: null, learn: [], toast: null, move: null, cheered: false, confetti: false, revealKind: null, revealNext: null,
    words: { text: null, edits: {}, extra: [], rec: false }, wedit: null,
    ask: { topic: null, text: '', miss: false },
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
  return n === null ? { ...s, err: { key, text: 'state.please_type_the_amount_in' } } : ok(n)
}
// Each logged answer remembers whether its question was needed, so the questions screen can count "Needed: 2 of 3".
// It also records how the capsule moved ("was, now") and, when a part of the checklist closes, one toast line.
const logAnswer = (s, entry) => {
  const before = compute(s).plan
  const crit = Boolean(before.questions.find((x) => x.id === entry.q)?.critical)
  const next = { ...s, log: [...s.log.filter((e) => e.q !== entry.q), { ...entry, crit }], skip: omit(s.skip, entry.q), form: omit(s.form, entry.q), formErr: omit(s.formErr, entry.q) }
  const after = compute(next).plan
  const was = leftOf(before)
  const now = leftOf(after)
  const closed = after.quality.checklist.find((r) => ['confirmed', 'nothing'].includes(r.status) && !['confirmed', 'nothing'].includes(before.quality.checklist.find((x) => x.id === r.id)?.status))
  return { ...next, move: was !== now ? { was, now } : null, toast: closed ? { part: closed.label } : next.toast }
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

// Changes reached only through a picker sheet (pickDone applies them), so the sheet is the one way in.
const OPS = {
  setCountry: (s, a) => {
    const c = a.id ?? a.value
    if (!ALL_COUNTRIES.some(([k]) => k === c) || c === (s.country ?? personOf(s.pid).base.country)) return s
    const sug = usualCurrency(c)
    return { ...s, country: c, suggestCur: sug && canPlanIn(sug) ? sug : null, open: null }
  },
  setCur: (s, a) => { const c = a.id ?? a.value; return canPlanIn(c) && c !== (s.cur ?? personOf(s.pid).base.planCur) ? { ...s, cur: c, open: null } : s },
  curPick: (s, a) => {
    const c = a.value
    if (![...PLAN_CURRENCIES, ...OTHER_CURRENCIES].includes(c)) return s
    const [kind, id, key] = String(a.id).split('|')
    const done = (x) => ({ ...x, open: null })
    if (kind === 'inc') return done(s.extraInc.some((x) => x.id === id) ? { ...s, extraInc: s.extraInc.map((x) => (x.id === id ? { ...x, cur: c } : x)) } : { ...s, inc: { ...s.inc, [id]: { ...(s.inc[id] ?? {}), cur: c } } })
    if (kind === 'acc') return done({ ...s, extraAcc: s.extraAcc.map((x) => (x.id === id ? { ...x, cur: c } : x)) })
    if (kind === 'man') return done({ ...s, man: { ...s.man, lines: s.man.lines.map((l) => (l.id === id ? { ...l, cur: c } : l)) } })
    if (kind === 'q') return done({ ...s, form: { ...s.form, [id]: { ...(s.form[id] ?? {}), [`${key}@cur`]: c } } })
    return s
  },

  incNext: (s, a) => (/^\d{4}-\d{2}-\d{2}$/.test(a.value ?? '') ? setInc(s, a.id, { cadence: { type: 'biweekly', anchor: a.value } }) : s),
  incDay: (s, a) => { const d = Number(a.value); return d >= 1 && d <= 31 ? setInc(s, a.id, { cadence: { type: 'monthly', day: d } }) : s },
  incDays: (s, a) => {
    const i = incomeOf(s, a.id)
    const d = Number(a.value)
    if (!i || i.cadence?.type !== 'semimonthly' || !(d >= 1 && d <= 31)) return s
    const days = [...i.cadence.days]
    days[Number(a.n) === 1 ? 1 : 0] = d
    if (days[0] === days[1]) return { ...s, err: { key: `days:${a.id}`, text: 'state.pick_two_different_days' } }
    return setInc(s, a.id, { cadence: { type: 'semimonthly', days: days.sort((x, y) => x - y) } })
  },
  kids: (s, a) => { const n = Number(a.n); return n >= 0 && n <= 3 ? logAnswer({ ...s, fixed: { ...s.fixed, kids: n } }, { q: 'fixed.children', by: 'fixed', facts: [{ domain: 'set', path: 'household.children', data: Array.from({ length: n }, () => ({})) }] }) : s },
  accAdd: (s) => ({ ...s, seq: s.seq + 1, extraAcc: [...s.extraAcc, { id: `acc.added.${s.seq + 1}`, label: '', type: 'bank', bal: 0 }] }),
  cardOn: (s, a) => ({ ...s, extraCards: s.extraCards.map((x) => (x.id === a.id ? { ...x, on: a.value || null } : x)) }),
}

/** One handler per action name. The element helper refuses any name that is not a key here. */
export const HANDLERS = {
  // Moving around
  go: (s, a) => {
    const next = go(s, a.to)
    // Start empty: the words screen opens on an empty box to type in (the re-read turns each number into a card).
    return a.to === 'words' && personOf(s.pid).empty && next.words.text === null && !next.wedit ? { ...next, wedit: { text: '', checked: false, pick: {} } } : next
  },
  // The app mockup: the person chooser, the Test menu's jump to a stage, and the recorded words as a tester's helper.
  chooser: (s) => ({ ...s, screen: 'start', sheet: null }),
  jump: (s, a) => {
    const to = STAGES.find(([, x]) => x === a.to)?.[1]
    if (!to) return s
    const late = ['plan', 'dates', 'keep', 'manual'].includes(to) && !personOf(s.pid).empty
    return late ? { ...finishedState(s.pid, { tab: s.tab, theme: s.theme, lang: s.lang, mode: s.mode, cur: s.cur, country: s.country }), screen: to, cheered: true } : { ...go(s, to), sheet: null }
  },
  wRecorded: (s) => (personOf(s.pid).narrative?.text ? { ...s, words: { ...s.words, rec: true } } : s),
  back: (s) => {
    if (s.sheet) return { ...s, sheet: null }
    if (s.screen === 'plan' && !s.cheered && fitsOf(compute(s).plan)) return { ...s, cheered: true } // the cheer sheet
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

  // Where you live and the plan's currency. A country suggests its currency; it never sets it.
  // The currency of one amount: an income, an added account, a manual line, or an answer's field.
  // Screen 6: editing the words. Nothing is saved until "Use my changes"; each offer needs its own tap.
  wEdit: (s) => ({ ...s, wedit: { text: wordsOf(s, personOf(s.pid)), checked: false, pick: {} } }),
  wText: (s, a) => (s.wedit ? { ...s, wedit: { ...s.wedit, text: String(a.value ?? ''), checked: false, pick: {} } } : s),
  wCheck: (s) => (s.wedit ? { ...s, wedit: { ...s.wedit, checked: true } } : s),
  wCancel: (s) => ({ ...s, wedit: null }),
  wPick: (s, a) => (s.wedit?.checked ? { ...s, wedit: { ...s.wedit, pick: { ...s.wedit.pick, [a.id]: a.key ?? a.value } } } : s),
  wUse: (s) => {
    const w = s.wedit
    if (!w?.checked) return s
    const persona = personOf(s.pid)
    const r = rereadOf(s)
    const edits = { ...s.words.edits }
    const extra = [...s.words.extra]
    const decisions = { ...s.decisions }
    let editing = null
    for (const card of r.cards) {
      const choice = w.pick[`card:${card.id}`]
      const cand = candidatesOf(s, persona).find((x) => x.id === card.id)
      if (!cand || !choice) continue
      if (card.status === 'amountChanged' && choice === 'update') {
        const f = ['value', 'payment', 'contribution', 'target', 'balance'].find((k) => cand.data?.[k]?.amt !== undefined)
        if (f && card.to !== null) { edits[card.id] = { quote: card.newQuote, data: { ...cand.data, [f]: { ...cand.data[f], amt: card.to } } }; decisions[card.id] = 'accept' }
      }
      if (card.status === 'quoteGone') {
        if (choice === 'remove') decisions[card.id] = 'reject'
        if (choice === 'keep' || choice === 'change') decisions[card.id] = 'accept'
        if (choice === 'change') editing = card.id
      }
    }
    r.found.forEach((x, i) => {
      const cat = w.pick[`found:${i}`]
      if (!cat || cat === 'dismiss') return
      const id = `w${extra.length + 1}`
      extra.push({ id, domain: 'spend', data: { cat, value: { amt: x.amount, cur: compute(s).start.planCur }, cadence: { type: 'monthly' } }, quote: x.quote, certainty: 'explicit' })
      decisions[id] = 'accept'
    })
    const next = { ...s, words: { text: w.text, edits, extra }, decisions, draft: { ...decisions }, wedit: null }
    return editing ? { ...next, screen: 'understood', history: [...s.history, s.screen], editing } : next
  },

  // Ask Buddgy: a fixed list of questions answered from the plan's own numbers. No model is called.
  askOpen: (s) => ({ ...s, sheet: 'ask', ask: { topic: null, text: '', miss: false } }),
  askTopic: (s, a) => ({ ...s, ask: { ...s.ask, topic: a.id, miss: false } }),
  askText: (s, a) => { const text = String(a.value ?? '').slice(0, 200); const topic = matchTopic(fullPlan(s), text); return { ...s, ask: { text, topic, miss: !topic } } },
  askBack: (s) => ({ ...s, ask: { topic: null, text: '', miss: false } }),

  // Picker sheets (DayOfMonthSheet, UnifiedDatePicker, CurrencySheet, CountrySelect, CategoryPickerSheet,
  // ProviderPickerSheet, NumberPickerSheet, OptionSheet, AccountPicker): open, choose, Done applies, Close discards.
  pickOpen: (s, a) => {
    const [kind, ...rest] = String(a.id ?? '').split('|')
    if (!PICK_KINDS.has(kind)) return s
    const target = rest.join('|')
    // Tapping the row of the picker already open closes it, like any toggle.
    if (s.sheet === 'pick' && s.pick?.kind === kind && s.pick?.target === target) return { ...s, sheet: null, pick: null }
    return { ...s, sheet: 'pick', pick: { kind, target, value: a.value ?? currentPick(s, kind, target), view: null, search: '', name: '' } }
  },
  pickSet: (s, a) => (s.pick ? { ...s, pick: { ...s.pick, value: a.key ?? a.value ?? (a.n !== undefined ? Number(a.n) : null) } } : s),
  pickNav: (s, a) => (s.pick ? { ...s, pick: { ...s.pick, view: shiftMonth(s.pick.view ?? String(s.pick.value ?? AT).slice(0, 7), Number(a.n) || 0) } } : s),
  pickSearch: (s, a) => (s.pick ? { ...s, pick: { ...s.pick, search: String(a.value ?? '').slice(0, 40) } } : s),
  pickName: (s, a) => (s.pick ? { ...s, pick: { ...s.pick, name: String(a.value ?? '').trim().slice(0, 40), value: String(a.value ?? '').trim() ? `custom:${String(a.value).trim().slice(0, 40)}` : s.pick.value } } : s),
  pickDone: (s) => {
    const p = s.pick
    if (!p || p.value === null || p.value === undefined || p.value === '') return s
    const closed = { ...s, sheet: null, pick: null }
    const [a, b, c2] = p.target.split('|')
    const v = p.value
    if (p.kind === 'country') return OPS.setCountry(closed, { value: v })
    if (p.kind === 'plancur') return OPS.setCur(closed, { value: v })
    if (p.kind === 'cur') return OPS.curPick(closed, { id: p.target, value: v })
    if (p.kind === 'day' && a === 'inc') return OPS.incDay(closed, { id: b, value: v })
    if (p.kind === 'day' && a === 'semi') return OPS.incDays(closed, { id: b, n: c2, value: v })
    if (p.kind === 'date' && a === 'inc') return OPS.incNext(closed, { id: b, value: v })
    if (['day', 'date', 'number', 'month'].includes(p.kind) && a === 'q') return HANDLERS.fSet(closed, { id: b, key: c2, value: String(v) })
    if (p.kind === 'opt' && a === 'q') return HANDLERS.fPick(closed, { id: b, key: c2, n: v })
    if (p.kind === 'number' && a === 'kids') return OPS.kids(closed, { n: v })
    // Build it yourself: what a line is paid with (cash or account, or a credit card).
    if (p.kind === 'paidwith' && a === 'man') return { ...closed, man: { ...closed.man, paid: { ...(closed.man.paid ?? {}), [b]: v === 'cash' ? null : v } } }
    if (p.kind === 'category' && a === 'found') return HANDLERS.wPick(closed, { id: `found:${b}`, value: v })
    if (p.kind === 'provider') {
      const name = String(v).startsWith('custom:') ? String(v).slice(7) : v
      const added = OPS.accAdd(closed)
      const id = added.extraAcc[added.extraAcc.length - 1].id
      return { ...added, extraAcc: added.extraAcc.map((x) => (x.id === id ? { ...x, label: name, type: WALLETS.includes(name) ? 'wallet' : 'bank' } : x)) }
    }
    if (p.kind === 'account' && a === 'card') return OPS.cardOn(closed, { id: b, value: v === 'none' ? '' : v })
    if (p.kind === 'account' && a === 'inc') return { ...closed, inc: { ...closed.inc, [b]: { ...(closed.inc[b] ?? {}), accountId: v } } }
    return closed
  },
  learn: (s, a) => (a.id ? { ...s, learn: s.learn.includes(a.id) ? s.learn.filter((x) => x !== a.id) : [...s.learn, a.id] } : s),
  toastClose: (s) => ({ ...s, toast: null }),
  // A reveal (RevealScreen): a real number and Buddgy's line between two steps.
  reveal: (s, a) => (['day', 'picture'].includes(a.key) && SCREEN_IDS.has(a.to) ? go({ ...s, revealKind: a.key, revealNext: a.to }, 'reveal') : s),

  // The interface language (LanguageToggle). Display only: it never reaches the engine or the plan.
  setLang: (s, a) => (['en', 'ar'].includes(a.id) && a.id !== s.lang ? { ...s, lang: a.id } : s),

  // Screen 2
  pickHow: (s, a) => (['voice', 'typed', 'ask'].includes(a.id) ? { ...s, how: a.id, consent: a.id === 'ask' ? false : s.consent } : s),
  agree: (s) => go({ ...s, consent: true }, 'income'),
  askInstead: (s) => go({ ...s, how: 'ask', consent: false }, 'income'),

  // Screen 3
  incFreq: (s, a) => { const i = incomeOf(s, a.id); return i ? setInc(s, a.id, { cadence: cadenceFor(a.key, i.cadence) }) : s },
  incWeekday: (s, a) => setInc(s, a.id, { cadence: { type: 'weekly', anchor: nextWeekday(Number(a.n) % 7) } }),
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
  accLabel: (s, a) => ({ ...s, extraAcc: s.extraAcc.map((x) => (x.id === a.id ? { ...x, label: String(a.value ?? '').slice(0, 40) } : x)) }),
  accType: (s, a) => (['bank', 'cash', 'wallet', 'savings'].includes(a.key) ? { ...s, extraAcc: s.extraAcc.map((x) => (x.id === a.id ? { ...x, type: a.key } : x)) } : s),
  accBal: (s, a) => amountOr(s, `bal:${a.id}`, a.value, (n) => ({ ...s, err: null, extraAcc: s.extraAcc.map((x) => (x.id === a.id ? { ...x, bal: n } : x)) })),
  accRemove: (s, a) => ({ ...s, extraAcc: s.extraAcc.filter((x) => x.id !== a.id), extraCards: s.extraCards.map((k) => (k.on === a.id ? { ...k, on: null } : k)) }),
  cardAdd: (s) => ({ ...s, seq: s.seq + 1, extraCards: [...s.extraCards, { id: `card.added.${s.seq + 1}`, label: '', type: 'debit', on: null }] }),
  cardLabel: (s, a) => ({ ...s, extraCards: s.extraCards.map((x) => (x.id === a.id ? { ...x, label: String(a.value ?? '').slice(0, 40) } : x)) }),
  cardType: (s, a) => (['debit', 'credit'].includes(a.key) ? { ...s, extraCards: s.extraCards.map((x) => (x.id === a.id ? { ...x, type: a.key } : x)) } : s),
  cardRemove: (s, a) => ({ ...s, extraCards: s.extraCards.filter((x) => x.id !== a.id) }),

  // Screen 5: each tap is an answer, saved at once, and replaces an earlier one to the same question.
  home: (s, a) => (['rent', 'own', 'family', 'work'].includes(a.id) ? logAnswer({ ...s, fixed: { ...s.fixed, home: a.id } }, { q: 'housing.status', by: 'fixed', facts: [{ domain: 'set', path: 'housing', data: { status: a.id } }] }) : s),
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
    if (n === null || n === 0) return { ...s, err: { key: `fact:${a.id}`, text: 'state.please_type_the_amount_in' } }
    return { ...s, err: null, draft: { ...s.draft, [a.id]: { edit: { ...p.data, [f]: { ...p.data[f], amt: n } } } } }
  },
  save: (s) => go({ ...s, told: true, decisions: { ...s.draft }, editing: null, revealKind: 'picture', revealNext: 'picture' }, 'reveal'),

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
    const form = s.form[a.id] ?? {}
    // An amount typed in another currency: the field (or every amount in a list's rows) carries the currency picked.
    const pick = (f) => form[`${f.key}@cur`]
    const asked = { ...q, fields: q.fields.map((f) => (!pick(f) ? f : f.kind === 'amount' ? { ...f, cur: pick(f) } : f.kind === 'list' ? { ...f, rows: f.rows.map((r) => (r.kind === 'amount' ? { ...r, cur: pick(f) } : r)) } : f)) }
    const values = valuesFor(asked, form)
    const r = answerFromFields(compute(s).profile, q.id, values, { question: asked, at: AT, asOf: AT })
    if (r.result === 'applied') return logAnswer(s, { q: q.id, by: 'fields', values, question: asked })
    return { ...s, formErr: { ...s.formErr, [q.id]: { errors: r.errors ?? [], reason: r.result === 'no_effect' ? 'state.that_changes_nothing_on_file' : r.errors?.length ? null : 'state.that_answer_could_not_be' } } }
  },
  qUnsure: (s, a) => ({ ...s, skip: { ...s.skip, [a.id]: 'unsure' } }),
  qLater: (s, a) => ({ ...s, seq: s.seq + 1, skip: { ...omit(s.skip, a.id), [a.id]: `later:${s.seq + 1}` } }),
  qAgain: (s) => ({ ...s, skip: {} }),
  qUndo: (s) => (s.log.length ? { ...s, log: s.log.slice(0, -1) } : s),

  // Screen 10
  // Drag to reorder (the Reorder pattern of SplitSavingsSheet); Move up and Move down stay for keyboards and screen readers.
  rankMove: (s, a) => { const order = rankOrder(compute(s), s); const from = order.indexOf(a.id); const to = Math.max(0, Math.min(order.length - 1, Number(a.n))); if (from < 0 || !Number.isInteger(to) || from === to) return s; const next = [...order]; next.splice(from, 1); next.splice(to, 0, a.id); return { ...s, debtOrder: next } },
  rankUse: (s) => ({ ...s, debtOrder: rankOrder(compute(s), s) }),
  rankUp: (s, a) => { const order = rankOrder(compute(s), s); const next = move(order, a.id, -1); return next === order ? s : { ...s, debtOrder: next } },
  rankDown: (s, a) => { const order = rankOrder(compute(s), s); const next = move(order, a.id, 1); return next === order ? s : { ...s, debtOrder: next } },

  // Screen 11
  trimYes: (s, a) => { const tx = compute(s).plan.suggestions.find((x) => x.lineId === a.id); return tx ? { ...s, trims: { ...s.trims, [tx.lineId]: tx.by } } : s },
  trimNo: (s, a) => ({ ...s, declined: [...new Set([...s.declined, a.id])] }),
  trimUndo: (s, a) => ({ ...s, trims: omit(s.trims, a.id), declined: s.declined.filter((x) => x !== a.id) }),
  scenario: (s, a) => (['current', 'chosen', 'all_trims'].includes(a.id) ? { ...s, scenario: a.id } : s),

  // Screens 12 to 14
  // Confetti only when the plan accepted is covered; the first plan built is cheered once, never a shortfall.
  usePlan: (s) => go({ ...s, confetti: fitsOf(compute(s).plan) }, 'keep'),
  cheer: (s) => ({ ...s, cheered: true, sheet: null }),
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
  tab: (s, a) => (['engine', 'before', 'about'].includes(a.id) ? { ...s, tab: a.id } : s),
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

export const PICK_KINDS = new Set(['month', 'country', 'plancur', 'cur', 'day', 'date', 'number', 'opt', 'category', 'provider', 'account', 'paidwith'])
const shiftMonth = (ym, d) => { const [y, m] = ym.split('-').map(Number); const k = y * 12 + (m - 1) + d; return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}` }
/** What a picker shows as chosen when it opens: the value already held. */
function currentPick(s, kind, target) {
  const c = compute(s)
  const [a, b, k] = target.split('|')
  if (kind === 'country') return c.start.country
  if (kind === 'plancur') return c.start.planCur
  if (kind === 'cur') return a === 'q' ? s.form[b]?.[`${k}@cur`] ?? null : a === 'inc' ? (c.start.incomes.find((i) => i.id === b)?.value?.cur ?? s.extraInc.find((x) => x.id === b)?.cur ?? c.start.planCur) : a === 'acc' ? s.extraAcc.find((x) => x.id === b)?.cur ?? c.start.planCur : a === 'man' ? s.man.lines.find((l) => l.id === b)?.cur ?? c.start.planCur : c.start.planCur
  const inc = a === 'inc' || a === 'semi' ? (c.start.incomes.find((i) => i.id === b) ?? s.extraInc.find((x) => x.id === b)) : null
  if (kind === 'day' && a === 'inc') return inc?.cadence?.day ?? 1
  if (kind === 'day' && a === 'semi') return inc?.cadence?.days?.[Number(k)] ?? 1
  if (kind === 'date' && a === 'inc') return inc?.cadence?.anchor ?? AT
  if (a === 'q') { const v = s.form[b]?.[k]; return kind === 'opt' ? null : v ?? null }
  if (kind === 'number' && a === 'kids') return c.profile.household?.children?.length ?? 0
  if (kind === 'account' && a === 'inc') return inc?.accountId ?? null
  if (kind === 'account' && a === 'card') return s.extraCards.find((x) => x.id === b)?.on ?? 'none'
  if (kind === 'paidwith') return (b in (s.man.paid ?? {}) ? s.man.paid[b] : [...(c.profile.spend ?? [])].find((x) => x.id === b)?.paidBy) ?? 'cash'
  return null
}

/** The re-reading of the edited words against the cards as they stand: computed, never stored. */
export function rereadOf(s) {
  const persona = personOf(s.pid)
  const c = compute(s)
  const cards = c.proposals.filter((p) => p.quote).map((p) => ({ id: p.id, quote: p.quote, data: p.data }))
  return reread({ oldText: wordsOf(s, persona), newText: s.wedit?.text ?? '', cards, profile: c.profile })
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

export { AT }
