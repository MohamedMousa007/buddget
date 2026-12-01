// Pure rendering: state in, HTML strings out. No DOM access, so every screen renders in Node (smoke.mjs). Every
// figure comes from the engine's plan object through model.js; every control comes from ui.js.
import { JOURNEY, EXTRA_SCREENS, initialState, DEBT_ORDERS, HORIZONS } from './state.js'
import { compute } from './model.js'
import { esc, btn, tap, choice } from './ui.js'
import { money, dayY } from './copy.js'
import { PEOPLE } from './demo-people.js'
import { SNAPSHOT } from './data/snapshot.js'
import { sYou, sHow, sIncome, sAccounts, sFixed } from './screens/onboard.js'
import { sWords, sUnderstood } from './screens/words.js'
import { sPicture, sQuestions, sRank, sTrims, sManual } from './screens/build.js'
import { sPlan, sDates, sPrices, lineSheet, stepSheet, whatIfSheet } from './screens/plan.js'
import { sKeep, sStates, leaveSheet } from './screens/after.js'

export { initialState, compute }
export const SCREENS = [...JOURNEY, ...EXTRA_SCREENS]

const RENDER = { you: sYou, how: sHow, income: sIncome, accounts: sAccounts, fixed: sFixed, words: sWords, understood: sUnderstood, picture: sPicture, questions: sQuestions, rank: sRank, trims: sTrims, plan: sPlan, dates: sDates, prices: sPrices, keep: sKeep, manual: sManual, states: sStates }

function sheetOf(c, sheet) {
  if (!sheet) return ''
  if (sheet === 'leave') return leaveSheet()
  if (sheet.startsWith('line:')) return lineSheet(c, sheet.slice(5))
  if (sheet.startsWith('step:')) return stepSheet(c, sheet.slice(5))
  if (sheet.startsWith('whatif:')) return whatIfSheet(c, sheet.slice(7))
  return ''
}

export function renderPhone(state) {
  const c = { s: state, ...compute(state) }
  const i = JOURNEY.findIndex(([id]) => id === state.screen)
  const title = i >= 0 ? `Step ${i + 1} of ${JOURNEY.length}: ${JOURNEY[i][1]}` : 'For the reviewer'
  const bar = `<div class="appbar">${btn('Back', 'back', {}, { cls: 'ghost tiny', label: 'Back one screen' })}<span class="where" aria-live="polite">${esc(title)}</span>${btn('Close', 'close', {}, { cls: 'ghost tiny', label: 'Close and leave for now', controls: state.sheet === 'leave' ? 'open' : 'shut' })}</div>`
  const html = `${bar}<div class="screen" data-screen="${state.screen}">${RENDER[state.screen](c)}</div>${sheetOf(c, state.sheet)}`
  // Engine text can carry dates as YYYY-MM-DD; a person reads "1 Aug 2027". Only text between tags is changed.
  return html.replace(/>([^<]*)</g, (m, t) => `>${t.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (d) => dayY(d))}<`)
}

export function renderNav(state) {
  return `${JOURNEY.map(([id, label], i) => btn(`${i + 1}. ${label}`, 'go', { to: id }, { cls: `step ${state.screen === id ? 'on' : ''}`, current: state.screen === id })).join('')}${btn(`${JOURNEY.length + 1}. Leaving`, 'close', {}, { cls: `step ${state.sheet === 'leave' ? 'on' : ''}`, controls: state.sheet === 'leave' ? 'open' : 'shut' })}`
}

const BEFORE_AFTER = [
  ['Salary', 'Asked as one monthly figure in onboarding; type, frequency and pay day asked again in the builder; a correction made there is not stored.', 'One income record with the picker that fits its schedule, each pay and a month both shown. The builder reads it and asks nothing about it.'],
  ['Weekly pay', 'A 1 to 31 day-of-month grid; "every two weeks" does not exist.', 'A weekday or a next pay date; the plan is laid on pay dates and says what to hold back for rent.'],
  ['Seasonal pay', 'Not representable.', 'An amount for each month. Planned on the average month; the low months are named and the dated view shows when cash runs short (K8).'],
  ['Free text', 'Mandatory while online, reduced to 50 fixed answers, deleted after reading.', 'Optional, by voice or text, kept, shown back as cards with the words they came from. A spoken amount needs its own tap; an amount not in the words is flagged.'],
  ['Same thing twice', 'Salary said in onboarding and again in text is counted twice or overwritten silently.', '"Same as this one?" before anything is written: update it, keep what I have, or add it (A2).'],
  ['Debts', 'One total per kind; no interest rate; a family debt is a single number.', 'One record per debt with its own schedule and standing. A debt in gold stays in grams.'],
  ['Money short', 'Activation blocked while over income.', 'What you need to live is paid first; then the person ranks everything else owed; cheques or a trust receipt are flagged as legal risk and suggested first, never applied by the engine (A5, K3).'],
  ['Savings', 'Asked to choose 10, 20 or 30 percent.', 'No percentage, and lifestyle is never cut by the plan. Named trims the person accepts one by one, and three versions of the month: as you live now, with the trims you chose, with every trim (A3, K1).'],
  ['Prices', 'Recalculated silently.', 'A plan keeps the prices it was made with. On a material change: "Prices updated on [date]" with the effect on the person\'s own numbers and one tap to make a new version (A10).'],
  ['Amounts', 'The model may move flexible lines by 25% and may set any unlocked line.', 'The model never sets an amount. Every figure traces to a fact, a date and a rule.'],
  ['Review', 'Reasons and risks are generated but never shown; one "estimated" flag.', 'Each line opens to its source; what is confirmed, said roughly and estimated is shown; a shortfall is said plainly with what can be done.'],
  ['Quality', 'A progress percent based on questions answered.', 'A checklist of the parts of your money with a status in words, and a level. No bar and no score.'],
  ['Leaving', 'Device back exits the builder; Skip leaves onboarding with no confirmation.', 'Every answer is saved as a fact at once; Back goes back one screen; leaving asks once and resumes on What Buddgy knows.'],
]

export function renderLab(state) {
  const c = compute(state)
  const { plan } = c
  const f = (x) => money(x, plan.cur)
  const a = plan.alloc
  const funded = a.lines.reduce((s, l) => s + l.funded, 0)
  const tick = (ok, text) => `<div class="kv"><span>${text}</span><span class="${ok ? 'pos' : 'neg'}">${ok ? 'holds' : 'BROKEN'}</span></div>`
  const people = PEOPLE.map((p) => tap(`<b>${esc(p.name)}</b><span>${esc(p.blurb)}</span>`, 'persona', { id: p.id }, { cls: `persona ${p.id === state.pid ? 'on' : ''}`, pressed: p.id === state.pid })).join('')
  const tabs = [['engine', 'Under the hood'], ['before', 'Today and proposed'], ['about', 'About this page']].map(([id, l]) => choice(l, 'tab', { id }, state.tab === id, { cls: 'tab' })).join('')
  const snap = c.snap
  const engine = `<div class="panel"><h3>Checks on this plan, computed live</h3>
    ${tick(funded + a.undistributed + a.free === a.income, `Funded ${f(funded)} + held for ranking ${f(a.undistributed)} + not assigned ${f(a.free)} = income ${f(a.income)}`)}
    ${tick(a.lines.every((l) => l.funded >= 0 && l.funded <= l.want), 'No line above what it asks, none below zero')}
    ${tick(a.mode === 'ok' ? a.lines.filter((l) => l.kind === 'spend' && l.need === 'fixed').every((l) => l.funded === l.want) : a.free === 0, a.mode === 'ok' ? 'No confirmed bill was cut' : 'Shortfall: nothing below the required steps is funded')}
    ${tick(plan.cashflow.transfersMade <= plan.cashflow.transfersPlanned, 'Dated transfers never exceed the plan')}
    <div class="kv"><span>Status, level</span><span class="mono">${plan.status} · ${plan.quality.level}</span></div>
    <div class="kv"><span>Input hash</span><span class="mono">${esc(plan.meta.inputHash)}</span></div><div class="kv"><span>Engine, policy, snapshot</span><span class="mono">${esc(plan.meta.engine)} · ${esc(plan.meta.policy)} · ${esc(plan.meta.snapshot)}</span></div></div>
  <div class="panel"><h3>Market snapshot used${state.snap === 'later' ? ' (invented later prices)' : ''}</h3>
    <div class="kv"><span>1 USD</span><span>${snap.fx.USD.perUnit} EGP (buy ${snap.fx.USD.buy}, sell ${snap.fx.USD.sell}) · ${dayY(snap.fx.USD.asOf)} · ${esc(snap.fx.USD.src)}</span></div>
    <div class="kv"><span>Gold, 21k per gram</span><span>${snap.gold.local21k.price.toLocaleString('en-US')} EGP · ${dayY(snap.gold.local21k.asOf)} · ${esc(snap.gold.local21k.src)}</span></div>
    <div class="kv"><span>Liquid saving rate</span><span>${snap.liquidRate ? `${snap.liquidRate.apr}%` : 'not verified; the term rate is used'}</span></div>
    <div class="kv"><span>Term saving rate</span><span>${snap.safeReturn.apr}% · ${dayY(snap.safeReturn.asOf)} · ${esc(snap.safeReturn.src)}</span></div>
    <div class="kv"><span>Inflation range</span><span>${Math.round(snap.inflation.low * 1000) / 10}% to ${Math.round(snap.inflation.high * 1000) / 10}%, base ${Math.round(snap.inflation.base * 1000) / 10}%, latest ${Math.round(snap.inflation.latest * 1000) / 10}% · ${esc(snap.inflation.src)}</span></div>
    ${plan.quality.freshness.map((x) => `<div class="kv"><span>${esc(x.what)}</span><span>${esc(x.state)}${x.inUse && x.ageDays !== null ? `, ${x.ageDays} day${x.ageDays === 1 ? '' : 's'} old` : ''}</span></div>`).join('')}
    ${plan.quality.caps.map((x) => `<div class="kv"><span>Level held at ${esc(x.level)}</span><span>${esc(x.why)}</span></div>`).join('')}</div>
  <div class="panel"><h3>Warnings (${plan.warnings.length})</h3>${plan.warnings.length ? plan.warnings.map((w) => `<div class="kv"><span class="neg">${esc(w.code)}</span><span>${esc(w.what)}: ${esc(w.detail)}</span></div>`).join('') : '<p class="fine">None: every record entered the plan.</p>'}
    ${plan.verdict.heldOut.length ? `<p class="fine">Held out of the plan: ${plan.verdict.heldOut.map((h) => esc(h.what)).join(', ')}.</p>` : ''}</div>`
  const before = `<div class="panel"><h3>Today (from the code audit) and proposed, after the adopted rulings</h3><p class="fine">The "today" column describes how the current code behaves, read from source on 1 December 2026. No screenshots were available for this review.</p>
    <div class="tablewrap"><table><thead><tr><th></th><th>Today</th><th>Proposed</th></tr></thead><tbody>${BEFORE_AFTER.map(([t, b, n]) => `<tr><th>${esc(t)}</th><td>${esc(b)}</td><td>${esc(n)}</td></tr>`).join('')}</tbody></table></div></div>`
  const about = `<div class="panel"><h3>What this page is</h3>
    <p><b>Real:</b> the planning engine, the intake checks (amounts against the quoted words, "same as this one?", read-back), the questions and their order, the plan, the dated ledger and the price comparison. All run in your browser on every tap. Every interaction goes through one pure function that the smoke test drives thousands of times.</p>
    <p><b>Recorded:</b> the one step a language model performs in the real product, reading the free text, is a fixed recorded output, so the page behaves the same every time. A person's answers to questions are recorded too, and offered as "Answer as [name]".</p>
    <p><b>Invented:</b> every person and every sentence. Dina exists only on this page, to show a spoken amount, a misheard amount and the "looks low" check; her comparison range is invented and marked verified only for the demo (no verified range exists yet, ruling K7). The later prices on "Prices updated" are invented. The market values for 1 December come from the research file with their source and date.</p>
    <p><b>Language:</b> the interface is in English. The Arabic interface needs a native writer and is not invented here; only a person's own Arabic words appear, right to left.</p>
    <p><b>Not part of this demo:</b> controls tagged that way are disabled and wired to nothing: typing your own answer to a question, choosing another country or currency, editing a transcript, Ask Buddgy.</p></div>`
  return `<div class="personas">${people}</div>
  <div class="panel"><h3>Try a change</h3><div class="row">${btn('Start from the beginning', 'restart', {}, { cls: 'ghost' })}${btn('Jump to the finished plan', 'finish', {}, { cls: 'ghost' })}${state.screen !== 'states' ? btn('See the screen states', 'states', {}, { cls: 'ghost' }) : ''}</div>
    <div class="row"><span class="lbl">First income</span>${btn('- 2,000', 'income', { n: -2000 }, { cls: 'tiny', label: 'Lower the first income by 2,000' })}${btn('+ 2,000', 'income', { n: 2000 }, { cls: 'tiny', label: 'Raise the first income by 2,000' })}<span class="lbl">${state.edits.income ? `${state.edits.income > 0 ? '+' : ''}${state.edits.income.toLocaleString('en-US')}` : 'as entered'}</span></div>
    <div class="row"><span class="lbl">Order for extra debt payments</span>${DEBT_ORDERS.map((id) => choice(id === 'avalanche' ? 'Highest rate first' : 'Smallest first', 'strategy', { id }, a.strategy === id, { cls: 'tiny' })).join('')}</div>
    <div class="row"><span class="lbl">Build the fuller safety net over</span>${HORIZONS.map((h) => choice(`${h} months`, 'horizon', { n: h }, plan.n.reserve.horizon === h, { cls: 'tiny' })).join('')}</div>
    <div class="row">${state.edits.income || state.edits.strategy || state.edits.horizon ? btn('Reset these changes', 'labReset', {}, { cls: 'ghost tiny' }) : ''}<span class="lbl">Theme</span>${['auto', 'light', 'dark'].map((t) => choice(t === 'auto' ? 'Match device' : t === 'light' ? 'Light' : 'Dark', 'theme', { id: t }, state.theme === t, { cls: 'tiny' })).join('')}</div></div>
  <div class="tabs">${tabs}</div>${state.tab === 'engine' ? engine : state.tab === 'before' ? before : about}`
}

export { SNAPSHOT }
