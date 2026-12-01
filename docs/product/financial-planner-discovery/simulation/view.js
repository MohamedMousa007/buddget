// Pure rendering: state in, HTML strings out. No DOM access, so every screen renders in Node (smoke.mjs). Every
// figure comes from the engine's plan object through model.js; every control comes from ui.js.
import { JOURNEY, EXTRA_SCREENS, initialState, DEBT_ORDERS, HORIZONS } from './state.js'
import { compute } from './model.js'
import { esc, btn, tap, choice } from './ui.js'
import { money, dayY, t, setDir } from './copy.js'
import { PEOPLE } from './demo-people.js'
import { SNAPSHOT } from './data/snapshot.js'
import { sYou, sHow, sIncome, sAccounts, sFixed } from './screens/onboard.js'
import { sWords, sUnderstood } from './screens/words.js'
import { sPicture, sQuestions, sRank, sTrims, sManual } from './screens/build.js'
import { sPlan, sDates, sPrices, lineSheet, stepSheet, whatIfSheet, askSheet } from './screens/plan.js'
import { sKeep, sStates, leaveSheet } from './screens/after.js'

export { initialState, compute }
export const SCREENS = [...JOURNEY, ...EXTRA_SCREENS]

const RENDER = { you: sYou, how: sHow, income: sIncome, accounts: sAccounts, fixed: sFixed, words: sWords, understood: sUnderstood, picture: sPicture, questions: sQuestions, rank: sRank, trims: sTrims, plan: sPlan, dates: sDates, prices: sPrices, keep: sKeep, manual: sManual, states: sStates }

function sheetOf(c, sheet) {
  if (!sheet) return ''
  if (sheet === 'leave') return leaveSheet()
  if (sheet === 'ask') return askSheet(c)
  if (sheet.startsWith('line:')) return lineSheet(c, sheet.slice(5))
  if (sheet.startsWith('step:')) return stepSheet(c, sheet.slice(5))
  if (sheet.startsWith('whatif:')) return whatIfSheet(c, sheet.slice(7))
  return ''
}

export function renderPhone(state) {
  const dir = state.lang === 'ar' ? 'rtl' : 'ltr'
  setDir(dir)
  const c = { s: state, ...compute(state) }
  const i = JOURNEY.findIndex(([id]) => id === state.screen)
  const title = i >= 0 ? `Step ${i + 1} of ${JOURNEY.length}: ${JOURNEY[i][1]}` : t('view.for_the_reviewer')
  const bar = `<div class="appbar">${btn(t('view.back'), 'back', {}, { cls: 'ghost tiny', label: t('view.back_one_screen') })}<span class="where" aria-live="polite">${esc(title)}</span>${btn(t('view.close'), 'close', {}, { cls: 'ghost tiny', label: t('view.close_and_leave_for_now'), controls: state.sheet === 'leave' ? 'open' : 'shut' })}</div>`
  const html = `<div class="frame" dir="${dir}" lang="${state.lang}">${bar}<div class="screen" data-screen="${state.screen}">${RENDER[state.screen](c)}</div>${sheetOf(c, state.sheet)}</div>`
  // Engine text can carry dates as YYYY-MM-DD; a person reads "1 Aug 2027". Only text between tags is changed.
  return html.replace(/>([^<]*)</g, (m, tx) => `>${tx.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (d) => dayY(d))}<`)
}

export function renderNav(state) {
  return `${JOURNEY.map(([id, label], i) => btn(`${i + 1}. ${label}`, 'go', { to: id }, { cls: `step ${state.screen === id ? 'on' : ''}`, current: state.screen === id })).join('')}${btn(`${t('view.a_leaving', { a: JOURNEY.length + 1 })}`, 'close', {}, { cls: `step ${state.sheet === 'leave' ? 'on' : ''}`, controls: state.sheet === 'leave' ? 'open' : 'shut' })}`
}

export { renderLab } from './lab.js'
export { SNAPSHOT }
