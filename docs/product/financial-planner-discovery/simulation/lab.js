// The reviewer panel: people, quick changes, and what is under the hood. For the owner and reviewers, not for the
// person using the app, so it stays in English and outside the interface's catalogue (copy.js).
import { DEBT_ORDERS, HORIZONS } from './state.js'
import { compute } from './model.js'
import { esc, btn, tap, choice } from './ui.js'
import { money, dayY } from './copy.js'
import { PEOPLE } from './demo-people.js'

const BEFORE_AFTER = [
  ['Salary', 'Asked as one monthly figure in onboarding; type, frequency and pay day asked again in the builder; a correction made there is not stored.', 'The tour writes one income record. The builder reads it through the adapter and asks nothing about it; a correction is made in the income\'s own sheet.'],
  ['Weekly pay', 'A 1 to 31 day-of-month grid; "every two weeks" does not exist.', 'A weekday or a next pay date; the plan is laid on pay dates and says what to hold back for rent.'],
  ['Seasonal pay', 'Not representable.', 'An amount for each month. Planned on the average month; the low months are named and the dated view shows when cash runs short (K8).'],
  ['Free text', 'Mandatory while online, reduced to 50 fixed answers, deleted after reading.', '"Tell Buddgy instead" on the question card (pending the owner): read deterministically, each number needs a tap, and only gaps are filled.'],
  ['Same thing twice', 'Salary said in onboarding and again in text is counted twice or overwritten silently.', '"Same as this one?" before anything is written: update it, keep what I have, or add it (A2).'],
  ['Debts', 'One total per kind; no interest rate; a family debt is a single number.', 'One record per debt with its own schedule and standing. A debt in gold stays in grams.'],
  ['Money short', 'Activation blocked while over income.', 'What you need to live is paid first; then the person ranks everything else owed; cheques or a trust receipt are flagged as legal risk and suggested first, never applied by the engine (A5, K3).'],
  ['Savings', 'Asked to choose 10, 20 or 30 percent.', 'No percentage, and lifestyle is never cut by the plan. Named trims the person accepts one by one, and three versions of the month: as you live now, with the trims you chose, with every trim (A3, K1).'],
  ['Prices', 'Recalculated silently.', 'A plan keeps the prices it was made with. On a material change: "Prices updated on [date]" with the effect on the person\'s own numbers and one tap to make a new version (A10).'],
  ['Amounts', 'The model may move flexible lines by 25% and may set any unlocked line.', 'The model never sets an amount. Every figure traces to a fact, a date and a rule.'],
  ['Review', 'Reasons and risks are generated but never shown; one "estimated" flag.', 'Each line opens to its source; what is confirmed, said roughly and estimated is shown; a shortfall is said plainly with what can be done.'],
  ['Quality', 'A progress percent based on questions answered.', 'A checklist of the parts of your money with a status in words, a level, and "% known" (D42): the share of this month\'s money that comes from numbers the person gave, never a count of questions.'],
  ['Leaving', 'Device back exits the builder; Skip leaves onboarding with no confirmation.', 'Every answer is saved at once (budgetProfile); Back goes back one screen; leaving asks once and resumes on the question card.'],
]

export function renderLab(state) {
  const c = compute(state)
  const { plan } = c
  const f = (x) => money(x, plan.cur)
  const a = plan.alloc
  const funded = a.lines.reduce((s, l) => s + l.funded, 0)
  const tick = (ok, text) => `<div class="kv"><span>${text}</span><span class="${ok ? 'pos' : 'neg'}">${ok ? 'holds' : 'BROKEN'}</span></div>`
  const people = PEOPLE.map((p) => tap(`<b>${esc(p.name)}${p.start ? ` (start ${p.start})` : ''}</b><span>${esc(p.blurb)}</span>`, 'persona', { id: p.id }, { cls: `persona ${p.id === state.pid ? 'on' : ''}`, pressed: p.id === state.pid })).join('')
  const tabs = [['engine', 'Under the hood'], ['app', 'App records'], ['before', 'Today and proposed'], ['about', 'About this page']].map(([id, l]) => choice(l, 'tab', { id }, state.tab === id, { cls: 'tab' })).join('')
  const snap = c.snap
  const engine = `<div class="panel"><h3>Checks on this plan, computed live</h3>
    ${tick(funded + a.undistributed + a.free === a.income, `Funded ${f(funded)} + held for ranking ${f(a.undistributed)} + not assigned ${f(a.free)} = income ${f(a.income)}`)}
    ${tick(a.lines.every((l) => l.funded >= 0 && l.funded <= l.want), 'No line above what it asks, none below zero')}
    ${tick(a.mode === 'ok' ? a.lines.filter((l) => l.kind === 'spend' && l.need === 'fixed').every((l) => l.funded === l.want) : a.free === 0, a.mode === 'ok' ? 'No confirmed bill was cut' : 'Shortfall: nothing below the required steps is funded')}
    ${tick(plan.cashflow.transfersMade <= plan.cashflow.transfersPlanned, 'Dated transfers never exceed the plan')}
    <div class="kv"><span>Status, level, % known</span><span class="mono">${plan.status} · ${plan.quality.level} · ${plan.quality.knownPercent ?? 'no number'}</span></div>
    <div class="kv"><span>Intent</span><span class="mono">${plan.meta.intent ?? 'none (Blank)'}</span></div>
    <div class="kv"><span>Free to spend (opening cash)</span><span>${f(plan.cashflow.opening)}</span></div>
    <div class="kv"><span>Charged to cards, not paid yet</span><span>${f(plan.charged?.notPaid ?? 0)}</span></div>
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
  const tour = c.app.profile.financialProfile.onboarding?.tour
  const bp = c.app.profile.financialProfile.budgetProfile ?? {}
  const count = (k) => (c.app[k] ?? []).length
  const app = `<div class="panel"><h3>The app-shaped state (what the builder reads and writes)</h3>
    <div class="kv"><span>Tour</span><span class="mono">${tour ? esc(Object.entries(tour.status ?? {}).map(([k, v]) => `${k}: ${v}`).join(', ') || 'no stop answered') : 'no tour status (older user)'}</span></div>
    <div class="kv"><span>onboarding.tour.status.budget</span><span class="mono" data-budget-status="${esc(tour?.status?.budget ?? 'none')}">${esc(tour?.status?.budget ?? 'not set')}</span></div>
    <div class="kv"><span>Profile</span><span class="mono">${esc(c.app.profile.country)} · ${esc(c.app.profile.currency)}${c.app.profile.secondaryCurrency ? ` · ${esc(c.app.profile.secondaryCurrency)}` : ''}</span></div>
    ${['paymentMethods', 'incomeSources', 'subscriptions', 'savingsAccounts', 'holdings', 'debts', 'goals'].map((k) => `<div class="kv"><span>${k}</span><span class="mono">${count(k)}${count(k) ? `: ${esc(c.app[k].map((r) => r.name).join(', '))}` : ''}</span></div>`).join('')}
    <div class="kv"><span>budgetProfile.answers</span><span class="mono">${(bp.answers ?? []).length}</span></div>
    <div class="kv"><span>budgetProfile.planner</span><span class="mono">${esc(Object.keys(bp.planner ?? {}).join(', ') || 'empty')}</span></div>
    <p class="fine">Every figure the engine uses passes through adapter/fromApp.js; the engine never reads these shapes.</p></div>`
  const before = `<div class="panel"><h3>Today (from the code audit) and proposed, after the adopted rulings</h3><p class="fine">The "today" column describes how the current code behaves, read from source on 1 December 2026. No screenshots were available for this review.</p>
    <div class="tablewrap"><table><thead><tr><th></th><th>Today</th><th>Proposed</th></tr></thead><tbody>${BEFORE_AFTER.map(([t, b, n]) => `<tr><th>${esc(t)}</th><td>${esc(b)}</td><td>${esc(n)}</td></tr>`).join('')}</tbody></table></div></div>`
  const about = `<div class="panel"><h3>What this page is</h3>
    <p><b>Real:</b> the adapter from the app's records to the engine, the planning engine, the intake checks, the questions and their order, the plan, the dated ledger and the price comparison. All run in your browser on every tap, through one pure function that turns an action into the next state.</p>
    <p><b>Recorded:</b> each person's starting records (what the onboarding tour wrote) and their answers to questions, offered as "Answer as [name]". The earlier people's descriptions in their own words were read once and are now their records.</p>
    <p><b>Invented:</b> every person and every sentence. Dina's comparison range is invented and marked verified only for the demo (ruling K7). The later prices on "Prices updated" are invented.</p>
    <p><b>Language:</b> English, with a draft in Arabic (D37); held legal and consent texts show in English.</p>
    <p><b>Outside this builder:</b> Template and Copy a plan are the app's own features; here they open a sheet that says so.</p></div>`
  return `<div class="personas">${people}</div>
  <div class="panel"><h3>Currencies and countries</h3>
    <div class="row"><span class="lbl">Plan in</span>${['EGP', 'USD', 'SAR', 'KWD'].map((k) => choice(k, 'labCur', { id: k }, plan.cur === k, { cls: 'tiny' })).join('')}</div>
    <div class="row"><span class="lbl">Lives in</span>${[['EG', 'Egypt'], ['SA', 'Saudi Arabia'], ['DE', 'Germany (no local prices)']].map(([k, l]) => choice(l, 'labCountry', { id: k }, c.start.country === k, { cls: 'tiny' })).join('')}</div>
    <div class="row"><span class="lbl">Interface</span>${choice('English', 'setLang', { id: 'en' }, state.lang === 'en', { cls: 'tiny' })}${choice('Arabic (draft)', 'setLang', { id: 'ar' }, state.lang === 'ar', { cls: 'tiny' })}</div>
    <p class="fine">Applied to the person selected. Every figure is recomputed by the engine in that currency, with that country's local prices if any are held.</p></div>
  <div class="panel"><h3>Try a change</h3><div class="row">${btn('Start from the beginning', 'restart', {}, { cls: 'ghost' })}${btn('Jump to the finished plan', 'finish', {}, { cls: 'ghost' })}${state.screen !== 'states' ? btn('See the screen states', 'states', {}, { cls: 'ghost' }) : ''}</div>
    <div class="row"><span class="lbl">First income</span>${btn('- 2,000', 'income', { n: -2000 }, { cls: 'tiny', label: 'Lower the first income by 2,000' })}${btn('+ 2,000', 'income', { n: 2000 }, { cls: 'tiny', label: 'Raise the first income by 2,000' })}<span class="lbl">${state.edits.income ? `${state.edits.income > 0 ? '+' : ''}${state.edits.income.toLocaleString('en-US')}` : 'as entered'}</span></div>
    <div class="row"><span class="lbl">Order for extra debt payments</span>${DEBT_ORDERS.map((id) => choice(id === 'avalanche' ? 'Highest rate first' : 'Smallest first', 'strategy', { id }, a.strategy === id, { cls: 'tiny' })).join('')}</div>
    <div class="row"><span class="lbl">Build the fuller safety net over</span>${HORIZONS.map((h) => choice(`${h} months`, 'horizon', { n: h }, plan.n.reserve.horizon === h, { cls: 'tiny' })).join('')}</div>
    <div class="row">${state.edits.income || state.edits.strategy || state.edits.horizon ? btn('Reset these changes', 'labReset', {}, { cls: 'ghost tiny' }) : ''}<span class="lbl">Theme</span>${['auto', 'light', 'dark'].map((t) => choice(t === 'auto' ? 'Match device' : t === 'light' ? 'Light' : 'Dark', 'theme', { id: t }, state.theme === t, { cls: 'tiny' })).join('')}</div></div>
  <div class="tabs">${tabs}</div>${state.tab === 'engine' ? engine : state.tab === 'app' ? app : state.tab === 'before' ? before : about}`
}

