// Pure rendering: state in, HTML strings out. No DOM access, so every screen renders in Node (smoke.mjs). Every
// figure comes from the engine's plan object through model.js; every control comes from ui.js.
import { JOURNEY, EXTRA_SCREENS, initialState, DEBT_ORDERS, HORIZONS } from './state.js'
import { compute, fitsOf, livingShortOf } from './model.js'
import { esc, btn, tap, choice } from './ui.js'
import { money, dayY, t, setLang, engPlain, EN, AR_RUN, END } from './copy.js'
import { PEOPLE } from './demo-people.js'
import { SNAPSHOT } from './data/snapshot.js'
import { sYou, sHow, sIncome, sAccounts, sFixed } from './screens/onboard.js'
import { sWords, sUnderstood } from './screens/words.js'
import { sPicture, sQuestions, sRank, sTrims, sManual } from './screens/build.js'
import { sPlan, sDates, sPrices, lineSheet, stepSheet, whatIfSheet, askSheet } from './screens/plan.js'
import { sKeep, sStates, leaveSheet, sReveal, cheerSheet } from './screens/after.js'
import { pickerSheet } from './screens/pickers.js'
import { sStart, testMenuSheet } from './screens/tester.js'
import './copy.ar.js'
import { journeyFrame, buddgyHead, toast } from './screens/kit.js'

export { initialState, compute }
export const SCREENS = [...JOURNEY, ...EXTRA_SCREENS]

const RENDER = { reveal: sReveal, you: sYou, how: sHow, income: sIncome, accounts: sAccounts, fixed: sFixed, words: sWords, understood: sUnderstood, picture: sPicture, questions: sQuestions, rank: sRank, trims: sTrims, plan: sPlan, dates: sDates, prices: sPrices, keep: sKeep, manual: sManual, states: sStates, start: sStart }

function sheetOf(c, sheet) {
  if (!sheet) return ''
  if (sheet === 'leave') return leaveSheet()
  if (sheet === 'ask') return askSheet(c)
  if (sheet.startsWith('line:')) return lineSheet(c, sheet.slice(5))
  if (sheet.startsWith('step:')) return stepSheet(c, sheet.slice(5))
  if (sheet.startsWith('whatif:')) return whatIfSheet(c, sheet.slice(7))
  if (sheet === 'pick') return pickerSheet(c)
  if (sheet === 'test' && c.s.mode === 'app') return testMenuSheet(c)
  return ''
}

/** The chapter each screen belongs to (JourneyFrame with four named parts). */
const CHAPTER = { you: 'about', how: 'about', income: 'money', accounts: 'money', fixed: 'money', words: 'money', understood: 'money', reveal: 'money', start: 'about', picture: 'questions', questions: 'questions', rank: 'questions', trims: 'questions', plan: 'plan', dates: 'plan', prices: 'plan', keep: 'plan', manual: 'plan', states: 'plan' }
/** Buddgy's mood: it follows the screen, and on the plan the status; never happy when money is short. */
export function moodOf(c) {
  const { s, plan } = c
  // Short only in a slow month: thoughtful, not worried and never happy.
  const leanOnly = plan.status === 'timing_gap' && plan.verdict.lean?.shortOnNeeds > 0 && !plan.cashflow.firstGapDate
  const byStatus = fitsOf(plan) ? 'happy' : plan.status === 'needs_info' || leanOnly || livingShortOf(plan) ? 'thinking' : 'worried'
  if (s.screen === 'plan') return byStatus
  if (s.screen === 'picture') return fitsOf(plan) ? 'happy' : plan.status === 'needs_info' ? 'curious' : leanOnly || livingShortOf(plan) ? 'thinking' : 'worried'
  if (s.screen === 'states') return { loading: 'thinking', offline: 'offline', error: 'worried', empty: 'sleepy' }[s.view] ?? 'thinking'
  return { you: 'awake', how: 'awake', income: 'curious', accounts: 'curious', fixed: 'curious', words: s.wedit ? 'thinking' : 'listening', understood: 'thinking', reveal: 'done', questions: 'curious', rank: 'worried', trims: plan.status === 'shortfall' ? 'worried' : 'wink', dates: 'thinking', prices: 'thinking', keep: 'awake', manual: 'curious' }[s.screen] ?? 'awake'
}

export function renderPhone(state) {
  const dir = state.lang === 'ar' ? 'rtl' : 'ltr'
  setLang(state.lang)
  const c = { s: state, ...compute(state) }
  const bar = journeyFrame(CHAPTER[state.screen] ?? 'about', [t('chapter.about'), t('chapter.money'), t('chapter.questions'), t('chapter.plan')], state.sheet === 'leave', state.lang === 'ar')
  const mood = moodOf(c)
  // Buddgy beside every screen's title (BuddgyHead), in the mood that fits.
  const body = RENDER[state.screen](c).replace(/<h2 tabindex="-1">([\s\S]*?)<\/h2>/, (m, h) => `<div class="title-row">${buddgyHead(mood)}<h2 tabindex="-1">${h}</h2></div>`)
  const cheer = cheerShown(state, c.plan) ? cheerSheet(c) : ''
  const sheet = sheetOf(c, state.sheet) + cheer
  // While a sheet is open, the screen and the top bar behind it are inert (no focus, no taps, hidden from readers).
  const inert = sheet ? ' inert' : ''
  const app = state.mode === 'app'
  // The app mockup: no top bar on the person chooser; the Test menu button sits above the primary button area.
  const top = app && state.screen === 'start' ? '' : bar.replace('<div class="appbar"', `<div class="appbar"${inert}`)
  const menu = app ? `<div class="test-fab"${inert}>${btn(t('menu.open'), 'sheet', { id: 'test' }, { cls: 'fab-b' })}</div>` : ''
  const html = `<div class="frame" dir="${dir}" lang="${state.lang}"${app ? ' data-mode="app"' : ''}>${top}<div class="screen" data-screen="${state.screen}"${inert}>${body}</div>${state.toast ? toast(t('toast.part_done', { part: state.toast.part })) : ''}${menu}${sheet}</div>`
  // Engine text can carry dates as YYYY-MM-DD; a person reads "1 Aug 2027". Only text between tags is changed.
  // A run in the other language (held English in Arabic, the word العربية in English) gets its own lang and dir.
  const runs = (tx) => tx.replaceAll(EN, '<span lang="en" dir="ltr">').replaceAll(AR_RUN, '<span lang="ar" dir="rtl">').replaceAll(END, '</span>')
  const out = html.replace(/>([^<]*)</g, (m, tx) => `>${runs(tx.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (d) => dayY(d)))}<`)
    .replace(/[\uE000\uE002]/g, '\u2066').replaceAll(END, '\u2069')
  setLang('en') // the step list and the reviewer panel stay in English
  return out
}

/** The first covered plan is cheered once, as a sheet (Escape and Back close it, like any sheet). */
export const cheerShown = (state, plan) => state.screen === 'plan' && !state.cheered && !state.sheet && fitsOf(plan)

/** What the live region outside the phone says after an action: the capsule's "was, now", a toast, a reorder, or a
 * refused answer's first error. Pure, so the smoke test reads it; app.js only writes it. */
export function announce(prev, state, action) {
  if (!prev) return ''
  setLang(state.lang)
  try {
    const out = []
    const cur = compute(state).plan.cur
    if (state.err && state.err !== prev.err) out.push(t(state.err.text))
    for (const [qid, fe] of Object.entries(state.formErr ?? {})) {
      if (fe === prev.formErr?.[qid]) continue
      const e = fe.errors?.[0]
      out.push(e ? engPlain(e.message) : fe.reason ? t(fe.reason) : '')
    }
    if (state.move && state.move !== prev.move) out.push(t('capsule.was_now', { was: money(state.move.was, cur), now: money(state.move.now, cur) }))
    if (state.toast && state.toast !== prev.toast) out.push(t('toast.part_done', { part: state.toast.part }))
    if (['rankMove', 'rankUp', 'rankDown'].includes(action?.type) && state.debtOrder !== prev.debtOrder) out.push(t('live.moved', { n: state.debtOrder.indexOf(action.id) + 1 }))
    return out.filter(Boolean).join(' ').replace(/[\uE000-\uE002]/g, '')
  } finally { setLang('en') }
}

export function renderNav(state) {
  return `${JOURNEY.map(([id, label], i) => btn(`${i + 1}. ${label}`, 'go', { to: id }, { cls: `step ${state.screen === id ? 'on' : ''}`, current: state.screen === id })).join('')}${btn(`${t('view.a_leaving', { a: JOURNEY.length + 1 })}`, 'close', {}, { cls: `step ${state.sheet === 'leave' ? 'on' : ''}`, controls: state.sheet === 'leave' ? 'open' : 'shut' })}`
}

export { renderLab } from './lab.js'
export { SNAPSHOT }
