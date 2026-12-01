// Pure rendering for the simulation page: state in, HTML strings out. No DOM access here, so every screen can be
// rendered in Node as a check (see smoke.mjs). All figures come from the engine's plan object; nothing is typed in.
import { buildPlan } from './engine/plan.js'
import { TIERS } from './engine/allocate.js'
import { CATS, GROUPS } from './engine/catalog.js'
import { POLICY } from './engine/policy.js'
import { fmt } from './engine/money.js'
import { resolve, apply, answer } from './intake/resolve.js'
import { PERSONAS, AT } from './data/personas.js'
import { SNAPSHOT } from './data/snapshot.js'

export const SCREENS = [
  ['start', 'Start'], ['income', 'Money in'], ['accounts', 'Where it lives'], ['tell', 'Tell Buddgy'], ['understood', 'Understood'],
  ['checklist', 'What Buddgy knows'], ['questions', 'Questions'], ['plan', 'Your plan'], ['dates', 'Pay dates'], ['permissions', 'Permissions'],
]

export const initialState = (pid = 'karim') => ({ pid, told: true, k: 99, decisions: {}, scenario: 'recommended', edits: { income: 0, protect: [], strategy: null, horizon: null }, screen: 'plan', sheet: null, tab: 'engine' })

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const KARAT = { 1000: '24k', 999: '24k', 916: '22k', 875: '21k', 750: '18k' }
const val = (v) => (!v ? '' : v.mg !== undefined ? `${v.mg / 1000} g of ${KARAT[v.purity] ?? v.purity} gold` : `${v.cur} ${v.amt.toLocaleString('en-US')}`)
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = (iso) => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`
const dayY = (iso) => `${day(iso)} ${iso.slice(0, 4)}`
const weekday = (iso) => DAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]
const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
const schedule = (c) =>
  c.type === 'weekly' ? `Every ${weekday(c.anchor)}`
  : c.type === 'biweekly' ? `Every two weeks, next on ${weekday(c.anchor)} ${day(c.anchor)}`
  : c.type === 'semimonthly' ? `On the ${c.days.map(ord).join(' and ')} of each month`
  : c.type === 'monthly' ? (c.day ? `On the ${ord(c.day)} of each month` : 'Each month')
  : c.type === 'annual' ? `Once a year, in ${MONTHS[c.month - 1]}`
  : 'No fixed day'

/** Everything the page shows, computed from the state by the same code paths the checks exercise. */
export function compute(state) {
  const persona = PERSONAS.find((p) => p.id === state.pid)
  const proposals = persona.candidates ? resolve(persona.base, persona.candidates) : []
  const decisions = { ...(persona.decisions ?? {}), ...state.decisions }
  let profile = persona.base
  const told = state.told || !persona.candidates
  if (told && persona.candidates) profile = apply(profile, proposals, decisions, { source: persona.narrative.mode, at: AT, utterance: `${persona.id}.u1` })
  const k = told ? Math.min(state.k, persona.answers.length) : 0
  profile = persona.answers.slice(0, k).reduce((p, a) => answer(p, a.q, a.facts, { at: AT }), profile)
  profile = structuredClone(profile)
  const e = state.edits
  if (e.income && profile.incomes[0]) profile.incomes[0].value.amt = Math.max(0, profile.incomes[0].value.amt + e.income)
  for (const s of profile.spend ?? []) if (e.protect.includes(s.id)) s.protect = true
  profile.prefs = { ...(profile.prefs ?? {}), ...(e.strategy ? { debtStrategy: e.strategy } : {}), ...(e.horizon ? { reserveHorizonMonths: e.horizon } : {}) }
  const plan = buildPlan(profile, SNAPSHOT, { scenario: state.scenario })
  return { persona, proposals, decisions, profile, plan, k, told }
}

const m = (c) => (minor) => fmt(minor, c.plan.cur)
const chip = (text, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`
const btn = (label, act, extra = '', cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${extra}>${esc(label)}</button>`

function describe(c) {
  const d = c.data
  if (c.domain === 'answered') return { savings: 'Savings: none yet' }[String(d).split('.')[0]] ?? `${d}: none`
  if (c.domain === 'set') {
    if (c.path === 'household.children') return `Children: ${d.length}`
    if (c.path === 'household.partner') return `Partner: ${d.earns ? 'has an income' : 'not earning at the moment'}`
    if (c.path === 'housing') return `Home: ${{ rent: 'rented', own_paying: 'own, still paying', own_paid: 'own, paid', family: 'with family' }[d.status]}`
    if (c.path === 'car') return `Car: yes${d.financed ? ', on instalments' : ''}`
    if (c.path === 'prefs.priorities') return 'Wants: a safety net'
    if (c.path === 'household.allowanceCovers') return `The allowance covers: ${d.join(', ')}`
    return c.path
  }
  if (c.domain === 'incomes') return `${d.label}: ${val(d.value)}${d.low ? `, slow month ${val(d.low)}` : ''}`
  if (c.domain === 'spend') return `${d.label ?? CATS[d.cat].label}${d.value ? `: ${val(d.value)}` : ''}${d.cadence?.day ? `, due on the ${ord(d.cadence.day)}` : d.cadence?.type === 'annual' ? ' a year' : ''}`
  if (c.domain === 'debts') {
    const parts = [d.value ? val(d.value) : '', d.payment ? `${val(d.payment)} a month` : '', d.remaining ? `${d.remaining} payments left` : '', d.apr ? `${d.apr}% a year` : '', d.horizonMonths ? `no fixed schedule, about ${d.horizonMonths} months` : '']
    return `${d.label ?? d.creditor}: ${parts.filter(Boolean).join(', ')}`
  }
  if (c.domain === 'gameya') return `${d.label}: ${[d.contribution ? `${val(d.contribution)} a month` : '', d.payout ? `collects ${val(d.payout)} on ${dayY(d.payoutDate)}` : ''].filter(Boolean).join(', ')}`
  if (c.domain === 'irregular') return `${d.label}: ${val(d.value)}, due ${dayY(d.due)}${d.saved ? `, ${val(d.saved)} already set aside` : ''}`
  if (c.domain === 'goals') return `${d.label}: ${val(d.target)}${d.deadline ? ` by ${dayY(d.deadline)}` : ''}${d.saved ? `, ${val(d.saved)} saved` : ''}`
  if (c.domain === 'accounts') return `${d.label}: ${val(d.balance)}`
  if (c.domain === 'longterm') return `${d.label}: ${val(d.value)} a month`
  return c.domain
}

const DOMAIN = { set: 'About you', answered: 'About you', incomes: 'Money in', spend: 'Bills and spending', debts: 'Debts', gameya: 'Savings circle', irregular: 'Yearly costs', goals: 'Goals', accounts: 'Savings and accounts', longterm: 'Long term' }

function sStart(c) {
  const mode = c.persona.narrative?.mode ?? 'ask'
  const opt = (id, title, text) => `<div class="opt ${mode === id ? 'on' : ''}"><b>${title}</b><span>${text}</span>${mode === id ? chip(`${c.persona.name} chose this`, 'brand') : ''}</div>`
  return `<h2>How would you like to tell me about your money?</h2>
  <p class="lead">Whichever is easiest. You can switch at any point, and nothing is saved until you have seen it written back.</p>
  ${opt('voice', 'Talk to me', 'Say it in your own words, Arabic or English.')}${opt('typed', 'Type it out', 'A few sentences is plenty.')}${opt('ask', 'Just ask me', 'Short questions, one at a time.')}
  <p class="fine">To read what you say or type, Buddgy sends it to its AI service. It is used to fill in your profile and nothing else.</p>
  <div class="row">${btn('Agree and continue', 'go', 'data-to="income"', 'primary')}${btn('Not now, ask me instead', 'go', 'data-to="income"', 'ghost')}</div>`
}

function sIncome(c) {
  const acc = (id) => c.profile.accounts?.find((a) => a.id === id)?.label
  const picker = (cd) =>
    cd.type === 'weekly' ? `<div class="pick">${DAYS.map((d) => `<span class="${d === weekday(cd.anchor) ? 'on' : ''}">${d.slice(0, 3)}</span>`).join('')}</div>`
    : cd.type === 'biweekly' ? `<div class="field"><label>Your next pay day</label><b>${weekday(cd.anchor)} ${dayY(cd.anchor)}</b></div>`
    : cd.type === 'semimonthly' ? `<div class="pick">${cd.days.map((d) => `<span class="on">${ord(d)}</span>`).join('')}<span>+ day</span></div>`
    : cd.type === 'monthly' ? `<div class="pick">${[1, 15, 25, 27, 28].map((d) => `<span class="${d === cd.day ? 'on' : ''}">${ord(d)}</span>`).join('')}<span>Other</span></div>`
    : `<div class="field"><label>A typical month and a slow month</label><b>No fixed day</b></div>`
  return `<h2>Money in</h2><p class="lead">One place for every income. The plan, the pay-day view and Buddgy all read this same record.</p>
  ${c.profile.incomes.map((i) => `<div class="card"><div class="top"><b>${esc(i.label)}</b><span class="num">${esc(val(i.value))}</span></div>
    <div class="meta">${esc(schedule(i.cadence))}${i.accountId ? ` · into ${esc(acc(i.accountId))}` : ''} · ${i.net ? 'take-home' : 'before deductions?'}${i.stability === 'variable' ? ' · varies' : ''}${i.low ? ` · slow month ${esc(val(i.low))}` : ''}</div>
    <div class="label">How often</div><div class="pick">${[['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['semimonthly', 'Twice a month'], ['monthly', 'Monthly'], ['irregular', 'It varies']].map(([t, l]) => `<span class="${i.cadence.type === t ? 'on' : ''}">${l}</span>`).join('')}</div>
    <div class="label">When</div>${picker(i.cadence)}</div>`).join('')}
  <div class="row">${btn(`Add another income (${c.profile.incomes.length} so far)`, 'noop', '', 'ghost')}${btn('Continue', 'go', 'data-to="accounts"', 'primary')}</div>`
}

function sAccounts(c) {
  const cards = c.profile.cards ?? []
  const accounts = c.profile.accounts ?? []
  return `<h2>Where your money lives</h2><p class="lead">${accounts.length} account${accounts.length === 1 ? '' : 's'} and ${cards.length} card${cards.length === 1 ? '' : 's'} so far. Add as many as you use.</p>
  ${accounts.map((a) => `<div class="card"><div class="top"><b>${esc(a.label)}</b><span class="num">${esc(val(a.balance))}</span></div><div class="meta">${esc(a.type)} · ${a.role === 'spending' ? 'day-to-day money' : a.role === 'savings' ? 'savings' : 'kept as a store of value'}</div>
    ${cards.filter((k) => k.accountId === a.id).map((k) => `<div class="sub">${esc(k.label)} · ${esc(k.type)} card on this account</div>`).join('')}</div>`).join('')}
  ${cards.filter((k) => !k.accountId).map((k) => `<div class="card"><div class="top"><b>${esc(k.label)}</b>${chip('stands alone')}</div><div class="meta">${esc(k.type)} card, not tied to an account here</div></div>`).join('')}
  <div class="row">${btn('Add another account', 'noop', '', 'ghost')}${btn('Add a card', 'noop', '', 'ghost')}</div>
  <p class="fine">Only a name, a type, a currency and a balance. Never a card number, a PIN or a password.</p>
  <div class="row">${btn('Continue', 'go', `data-to="${c.persona.candidates ? 'tell' : 'checklist'}"`, 'primary')}</div>`
}

function sTell(c) {
  const n = c.persona.narrative
  if (!n) return `<h2>Tell Buddgy about yourself</h2><p class="lead">${esc(c.persona.name)} skipped this and chose short questions. It is optional, and it stays available from the checklist.</p><div class="row">${btn('Go to the checklist', 'go', 'data-to="checklist"', 'primary')}</div>`
  return `<h2>${n.mode === 'voice' ? 'Here is what I heard' : 'In your own words'}</h2>
  <p class="lead">${n.mode === 'voice' ? 'Check the words before I read them. Tap any part to correct it.' : 'Write as much or as little as you like.'}</p>
  <div class="note" dir="${n.lang.startsWith('ar') ? 'rtl' : 'ltr'}" lang="${n.lang}">${esc(n.text)}</div>
  ${n.gloss ? `<p class="fine"><b>For the reviewer (not shown to the user):</b> ${esc(n.gloss)}</p>` : ''}
  <div class="row">${chip(n.mode === 'voice' ? 'Voice note, audio not kept' : 'Typed')}${chip('Your words are kept so you can come back to them')}</div>
  <div class="row">${btn('Looks right, read it', 'go', 'data-to="understood"', 'primary')}${btn('Edit', 'noop', '', 'ghost')}</div>`
}

function sUnderstood(c) {
  if (!c.persona.candidates) return sTell(c)
  const badge = { create: ['New', 'brand'], update: ['Updates what you entered', 'warn'], duplicate: ['Already known', ''], set: ['About you', ''], answered: ['Noted', ''], clarify: ['Which one?', 'warn'] }
  const groups = {}
  for (const p of c.proposals) (groups[DOMAIN[p.domain]] ??= []).push(p)
  const card = (p) => {
    const d = c.decisions[p.id]
    const off = d === 'reject'
    const picked = p.options?.find((o) => o.key === d?.answer)
    return `<div class="card fact ${off ? 'off' : ''}"><div class="top"><b>${esc(picked ? describe({ ...p, data: picked.data }) : describe(p))}</b>${btn(off ? 'Put back' : 'Remove', 'reject', `data-id="${p.id}"`, 'tiny')}</div>
      <div class="quote" dir="auto">${esc(p.quote)}</div>
      <div class="row">${chip(...badge[p.action])}${p.certainty === 'approximate' ? chip('about') : ''}${p.certainty === 'implied' ? chip('implied, please confirm', 'warn') : ''}${p.checks.includes('currency_assumed') ? chip('currency assumed: EGP', 'warn') : ''}${p.checks.includes('amount_not_in_quote') ? chip('please check the amount', 'bad') : ''}</div>
      ${p.options ? `<div class="pick">${p.options.map((o) => `<span class="${d?.answer === o.key ? 'on' : ''}" data-act="choose" data-id="${p.id}" data-key="${o.key}">${esc(o.label)}</span>`).join('')}</div>` : ''}</div>`
  }
  const kept = c.proposals.filter((p) => c.decisions[p.id] !== 'reject' && p.action !== 'duplicate').length
  return `<h2>Here is what I understood</h2><p class="lead">Nothing is saved yet. Remove anything that is wrong; you can edit the rest later.</p>
  ${Object.entries(groups).map(([g, ps]) => `<div class="label">${esc(g)}</div>${ps.map(card).join('')}`).join('')}
  <div class="row">${btn(`Save these ${kept}`, 'told', 'data-to="checklist"', 'primary')}${btn('See my words again', 'go', 'data-to="tell"', 'ghost')}</div>`
}

const LEVEL = {
  needs_clarification: ['Not enough yet', 'I need to know what comes in before I can plan.'],
  indicative: ['A first sketch', 'Enough for a rough picture. Some parts are estimates or still open.'],
  usable: ['A plan you can use', 'The big things are confirmed. A few details would sharpen it.'],
  detailed: ['A detailed plan', 'Every part is something you told me. It gets sharper again once it is checked against real spending.'],
}
const STATUS = { confirmed: ['Confirmed', 'good'], estimated: ['Estimate', 'warn'], question: ['A question left', 'warn'], needed: ['Needed', 'bad'], nothing: ['Nothing here', ''] }
const levelChip = (q) => chip(LEVEL[q.level][0], q.level === 'detailed' || q.level === 'usable' ? 'good' : 'warn')

function evidenceBar(c) {
  const o = c.plan.quality.outgo
  if (!o.total) return '<p class="fine">No outgoings entered yet.</p>'
  const pct = (x) => Math.round((x / o.total) * 100)
  return `<div class="bar"><i class="good" style="width:${pct(o.confirmed)}%"></i><i class="mid" style="width:${pct(o.stated)}%"></i><i class="warn" style="width:${pct(o.estimate)}%"></i></div>
  <div class="legend"><span><i class="good"></i>You confirmed ${pct(o.confirmed)}%</span><span><i class="mid"></i>Said once ${pct(o.stated)}%</span><span><i class="warn"></i>Estimated ${pct(o.estimate)}%</span><span><i class="none"></i>Seen in your transactions 0% (not connected yet)</span></div>`
}

function sChecklist(c) {
  const q = c.plan.quality
  const open = c.plan.questions.length
  return `<h2>What Buddgy knows</h2><div class="level">${levelChip(q)}<span>${LEVEL[q.level][1]}</span></div>
  ${q.checklist.map((d) => `<div class="line"><span>${esc(d.label)}</span>${chip(...STATUS[d.status])}</div>`).join('')}
  <div class="label">What the money in your plan rests on</div>${evidenceBar(c)}
  <div class="row">${btn(open ? `Answer ${open} open question${open === 1 ? '' : 's'}` : 'Nothing left to ask', 'go', 'data-to="questions"', 'primary')}${c.persona.narrative ? btn('What I told you', 'go', 'data-to="tell"', 'ghost') : ''}</div>
  <div class="row">${btn('Build my plan now', 'go', 'data-to="plan"', 'ghost')}</div>`
}

function sQuestions(c) {
  const next = c.persona.answers[c.k]
  const open = c.plan.questions
  const asked = next && open.find((x) => x.id === next.q)
  return `<h2>${open.length ? 'A few things I still need' : 'Nothing left to ask'}</h2>
  <p class="lead">Only what is still missing, most important first. Each one says what it changes.</p>
  ${open.slice(0, 4).map((x) => `<div class="card ${x.critical ? 'crit' : ''}"><b>${esc(x.ask)}</b><div class="meta">${esc(x.why)}</div>${x.options ? `<div class="pick">${x.options.map((o) => `<span>${esc(o)}</span>`).join('')}</div>` : ''}<div class="row">${x.critical ? chip('Needed for the plan', 'bad') : ''}${chip('None')}${chip('Not sure')}${chip('Later')}</div></div>`).join('')}
  ${open.length > 4 ? `<p class="fine">and ${open.length - 4} more, lower down.</p>` : ''}
  ${next ? `<div class="card sim"><div class="label">Simulation: ${esc(c.persona.name)} answers the next one (${c.k + 1} of ${c.persona.answers.length})</div><b>${esc(asked?.ask ?? next.q)}</b>
    <div class="meta">${next.facts.length ? next.facts.map((f) => esc(describe(f))).join('<br>') : 'None.'}</div><div class="row">${btn('Give this answer', 'answer', '', 'primary')}</div></div>` : ''}
  <div class="row">${btn('Build my plan now', 'go', 'data-to="plan"', next ? 'ghost' : 'primary')}${btn('Back to the checklist', 'go', 'data-to="checklist"', 'ghost')}</div>`
}

const GROUP_LABEL = { ...GROUPS, commitments: 'Commitments', debts: 'Debts', reserve: 'Safety net', goals: 'Goals', longterm: 'Long term' }
const SOURCE = { voice: 'You said this', typed: 'You wrote this', question: 'Your answer', calculator: 'Estimate', benchmark: 'Estimate' }

function provChip(l) {
  if (!l.prov) return chip('Worked out', '')
  if (l.prov.status === 'estimate') return chip('Estimate', 'warn')
  return chip(SOURCE[l.prov.source] ?? 'You told me', 'good')
}

function why(l, c) {
  const { plan } = c
  const f = m(c)
  const n = plan.n
  const s = SNAPSHOT
  if (l.kind === 'spend') {
    const cut = l.trim > 0 ? (plan.alloc.mode === 'shortfall' ? ` This month there is not enough for all of it: ${f(l.trim)} is not covered.` : ` ${f(l.trim)} is offered as a trim so the starter reserve and costly debt are funded first. Protect the line to keep it.`) : ''
    if (l.need === 'fixed') return `A bill you told me about. It is paid in full, before lifestyle, savings and goals.${cut}`
    if (l.need === 'flexneed') return `A need. Most of it counts as essential and the rest is protected; I only touch it if income cannot cover the essentials.${cut}`
    return `Lifestyle. Half is protected in the recommended plan.${cut}`
  }
  if (l.kind === 'commitment') {
    const p = n.payouts.find((x) => x.id === `${l.id}.payout`)
    return `Your contribution to the savings circle, treated as a commitment.${p ? ` The payout of ${f(p.amount)} on ${dayY(p.date)} is counted once, toward what it is for.` : ' Tell me the payout and date so I can count it.'}`
  }
  const debt = l.ref && n.debts.find((d) => d.id === l.ref)
  if (l.kind === 'debt_min') return `Required payment${debt.consequence === 'priority' ? '; missing it risks losing what it pays for' : debt.consequence === 'relational' ? ', as you agreed' : ''}.${l.funded < l.want ? ` Income does not cover every required payment this month. Lenders of the same standing share what is left in proportion, so this one gets ${f(l.funded)} of ${f(l.want)}. Talk to the lender before the due date.` : ''}`
  if (l.kind === 'debt_extra') return `This debt costs ${debt.apr}% a year. A safe saving product pays ${s.safeReturn.apr}% (${s.safeReturn.src}, ${dayY(s.safeReturn.asOf)}), so paying this down early is worth more than saving the same money. ${plan.alloc.strategy === 'snowball' ? 'Smallest balance first, as you chose.' : 'Highest rate first.'}`
  if (l.kind === 'debt_flex') return `No repayment schedule was agreed, so this is planned over ${debt.horizon ?? POLICY.informalHorizonMonths} months, after the safety net${l.funded < l.want ? '. There is no room for all of it yet this month' : ''}.`
  if (l.kind === 'sinking') {
    const x = n.irregular.find((i) => i.id === l.ref)
    return `${f(x.amount)} is due on ${dayY(x.due)}.${x.saved ? ` ${f(x.saved)} is already set aside.` : ''}${x.inflow ? ` ${f(x.inflow)} is on its way from your savings circle.` : ''} That leaves ${f(x.pace)} a month for ${x.months} month${x.months === 1 ? '' : 's'}${x.paceAfter ? `, then ${f(x.paceAfter)} a month once the first one is paid` : ''}.`
  }
  if (l.id === 'reserve.starter') return `A first cushion: ${POLICY.starterWeeks} weeks of essentials and required payments is ${f(n.reserve.starterTarget)}. You hold ${f(n.reserve.now)}. Built over ${POLICY.starterFundMonths} months.`
  if (l.id === 'reserve.full') return `The fuller cushion is ${n.reserve.months} months (${n.reserve.reasons.map((r) => `${r.months} for ${r.why}`).join('; ')}), which is ${f(n.reserve.fullTarget)}. This is a common convention, not a rule: you can change it.`
  if (l.kind === 'goal') {
    const g = plan.goals.find((x) => x.id === l.ref)
    return `${f(g.target)}${g.target !== g.targetToday ? ` (${f(g.targetToday)} today, grown by inflation of ${Math.round(s.inflationYoY.rate * 1000) / 10}% a year: an estimate)` : ''}${g.deadline ? ` by ${dayY(g.deadline)}` : ''}. ${g.saved ? `${f(g.saved)} saved. ` : ''}Needs ${f(g.needed)} a month.${g.funded < g.needed ? ` The plan can give it ${f(g.funded)}.` : ''}`
  }
  if (l.kind === 'longterm') return `What you already put aside for the long term. I do not suggest an amount; I only show whether the plan has room for it.${l.funded < l.want ? ' This month it does not.' : ''}`
  return ''
}

function lineSheet(c) {
  const l = c.plan.alloc.lines.find((x) => x.id === c.sheetId)
  if (!l) return ''
  const f = m(c)
  const via = l.conv?.via
  const isWant = l.kind === 'spend' && l.need === 'want'
  return `<div class="sheet"><div class="grab"></div><div class="top"><b>${esc(l.label)}</b><span class="num">${f(l.funded)}</span></div>
  ${l.funded !== l.want ? `<div class="meta">of ${f(l.want)} ${l.kind === 'spend' ? 'you spend now' : 'needed'}</div>` : ''}
  <p>${esc(why(l, c))}</p>
  <div class="label">Where this number comes from</div>
  <div class="kv"><span>Source</span><span>${l.prov ? `${esc(SOURCE[l.prov.source] ?? l.prov.source)}${l.prov.status === 'estimate' ? '' : `, confirmed ${dayY(l.prov.at)}`}` : 'Worked out by the plan from the figures above'}</span></div>
  ${l.prov?.quote ? `<div class="kv"><span>Your words</span><span dir="auto">${esc(l.prov.quote)}</span></div>` : ''}
  ${l.prov?.note ? `<div class="kv"><span>How</span><span>${esc(l.prov.note)} (${esc(l.prov.ref)}, ${dayY(l.prov.at)})</span></div>` : ''}
  ${via ? `<div class="kv"><span>Original</span><span>${esc(val(l.conv.orig))}, ${via.kind === 'fx' ? `at ${via.rate} on ${dayY(via.asOf)}` : `at ${via.price.toLocaleString('en-US')} a gram of 24k on ${dayY(via.asOf)}`} (${esc(via.src)})</span></div>` : ''}
  <div class="kv"><span>Step in the plan</span><span>${esc(TIERS[l.tier])}</span></div>
  <div class="row">${isWant ? btn(c.protect.includes(l.id) ? 'Protected' : 'Protect this line', 'protect', `data-id="${esc(l.id)}"`, 'ghost') : ''}${btn('Close', 'sheet', 'data-id=""', 'primary')}</div></div>`
}

function sPlan(c) {
  const { plan } = c
  const a = plan.alloc
  const f = m(c)
  const q = plan.quality
  const tierSum = (t) => a.parts.filter((p) => p.tier === t).reduce((s, p) => s + p.funded, 0)
  const groups = {}
  for (const l of a.lines) if (l.want > 0) (groups[l.group] ??= []).push(l)
  const head = a.income === 0
    ? `<div class="banner warn"><b>I need to know what comes in before I can plan.</b><span>Add an income and the plan appears here.</span></div>`
    : a.mode === 'shortfall'
    ? `<div class="banner bad"><b>Your required payments are ${f(a.shortfall)} more than your income this month.</b><span>Essentials are covered first. The first payment that cannot be met in full is ${esc(a.firstMissed)}. Below is what can be paid, and what would close the gap.</span></div>`
    : `<div class="banner good"><b>Everything that must be paid is covered.</b><span>${a.free > 0 ? `${f(a.free)} is not assigned to anything yet.` : 'Every pound has a job this month.'}</span></div>`
  const name = { current: 'As you live now', recommended: 'Recommended', ambitious: 'Ambitious' }
  const scen = plan.scenarios.map((s) => `<button type="button" class="${s.scenario === plan.meta.scenario ? 'on' : ''}" data-act="scenario" data-id="${s.scenario}"><b>${name[s.scenario]}</b><small>${s.trims ? `trims ${f(s.trims)}` : 'no trims'}${s.free ? `, ${f(s.free)} free` : ''}</small></button>`).join('')
  const r = plan.reserve
  const months = (x) => (x === 0 ? 'reached' : x === null ? 'not funded yet' : `${x} month${x === 1 ? '' : 's'}`)
  const debts = plan.debts.perDebt.filter((d) => d.balance > 0)
  const two = debts.filter((d) => d.kind !== 'installment').length > 1 && plan.debts.extra > 0
  const steps = [['essentials', 'Essentials'], ['obligations', 'Required payments'], ['sinking', 'Known costs coming up'], ['living', 'Lifestyle'], ['starter', 'Starter reserve'], ['costly', 'Extra on costly debt'], ['reserve', 'Full reserve'], ['goals', 'Goals and flexible debts'], ['longterm', 'Long term']]
  const sharpen = q.estimates.length || plan.questions.length
  return `${head}
  <div class="level">${levelChip(q)}<span>${LEVEL[q.level][1]}</span></div>
  <div class="label">Three ways to run this month</div><div class="scen">${scen}</div>
  <div class="label">Where ${f(a.income)} goes</div>
  ${steps.map(([t, label]) => (tierSum(t) > 0 ? `<div class="line"><span>${label}</span><span class="num">${f(tierSum(t))}</span></div>` : '')).join('')}
  <div class="line total"><span>Not assigned</span><span class="num">${f(a.free)}</span></div>
  ${Object.entries(groups).map(([g, ls]) => `<div class="label">${esc(GROUP_LABEL[g] ?? g)}</div>${ls.map((l) => `<button type="button" class="line tap" data-act="sheet" data-id="${esc(l.id)}"><span>${esc(l.label)} ${provChip(l)}${l.conv?.via ? chip(l.conv.via.kind === 'gold' ? 'in gold' : l.conv.orig.cur) : ''}</span><span class="num">${f(l.funded)}${l.funded < l.want ? `<small> of ${f(l.want)}</small>` : ''}</span></button>`).join('')}`).join('')}

  <div class="label">Safety net</div><div class="card"><div class="kv"><span>You hold</span><span>${f(r.now)}${q.wellbeing.shock.weeksCovered !== null ? `, about ${q.wellbeing.shock.weeksCovered} weeks of essentials` : ''}</span></div>
  <div class="kv"><span>Starter (${f(r.starterTarget)})</span><span>${months(r.starterMonths)}</span></div><div class="kv"><span>Fuller cushion (${f(r.fullTarget)}, ${r.months} months)</span><span>${months(r.fullMonths)}</span></div></div>

  ${debts.length ? `<div class="label">Debts</div><div class="card">${debts.map((d) => `<div class="kv"><span>${esc(d.label)}<small>${d.conv.via ? ` ${esc(val(d.orig))}, ` : ' '}${f(d.balance)}${d.apr ? `, ${d.apr}%` : ''}</small></span><span>${d.paymentUnknown ? 'payment needed' : d.never ? (d.monthly ? 'payment does not cover the interest' : 'no room yet') : `clear in ${d.months} months${d.interest ? `, ${f(d.interest)} interest` : ''}`}</span></div>`).join('')}
  ${two ? `<div class="meta">Highest rate first: ${f(plan.debts.avalanche.totalInterest)} interest in total. Smallest balance first: ${f(plan.debts.snowball.totalInterest)}, first debt gone in ${plan.debts.snowball.firstWinMonths} months.</div>` : ''}</div>` : ''}

  ${plan.goals.length ? `<div class="label">Goals</div><div class="card">${plan.goals.map((g) => `<div class="kv"><span>${esc(g.label)}<small> needs ${f(g.needed)} a month</small></span><span>${g.funded === 0 ? 'no room this month' : g.onTime ? `on time, ${dayY(g.date)}` : g.date ? `late: ${dayY(g.date)}` : `${f(g.funded)} a month`}</span></div>`).join('')}</div>` : ''}

  ${plan.sinking.some((x) => x.shortAtDue > 0 || x.catchUp > 0) ? `<div class="label">Known costs</div><div class="card">${plan.sinking.filter((x) => x.shortAtDue > 0 || x.catchUp > 0).map((x) => `<div class="kv"><span>${esc(x.label)}<small> due ${dayY(x.due)}</small></span><span>${x.shortAtDue > 0 ? `${f(x.shortAtDue)} short on the day` : `first year needs ${f(x.catchUp)} extra; savings could cover it`}</span></div>`).join('')}</div>` : ''}

  ${plan.freeing.length ? `<div class="label">Money that frees up later</div><div class="card">${plan.freeing.map((x) => `<div class="kv"><span>${esc(x.label)}</span><span>${f(x.amount)} a month from ${dayY(x.date)}</span></div>`).join('')}</div>` : ''}

  <div class="label">If things change</div><div class="card">${plan.sensitivity.map((s) => `<div class="kv"><span>${esc(s.label)}</span><span>${s.mode === 'shortfall' ? `short by ${f(s.shortfall)}` : s.reduced.length ? `${s.reduced.map((t) => TIERS[t].toLowerCase()).join(', ')} lose funding` : 'the plan holds'}${s.debtChange ? `; you owe ${f(s.debtChange)} more` : ''}</span></div>`).join('')}</div>

  ${sharpen ? `<div class="label">What would sharpen this plan</div><div class="card">${q.estimates.map((e) => `<div class="kv"><span>${esc(e.label)} is an estimate</span><span>${esc(e.note)}</span></div>`).join('')}${plan.questions.slice(0, 3).map((x) => `<div class="kv"><span>${esc(x.ask)}</span><span>${x.critical ? 'needed' : 'open'}</span></div>`).join('')}</div>` : ''}
  <div class="row">${btn('Use this plan', 'noop', '', 'primary')}${btn('Change something', 'go', 'data-to="checklist"', 'ghost')}</div><div class="row">${btn('Ask Buddgy about it', 'noop', '', 'ghost')}${btn('See the pay dates', 'go', 'data-to="dates"', 'ghost')}</div>
  <p class="fine">Figures are for planning. Buddgy gives information, not financial advice.</p>`
}

function sDates(c) {
  const cf = c.plan.cashflow
  const f = m(c)
  return `<h2>Pay date by pay date</h2><p class="lead">A month can add up and still run dry before pay day. This is the same plan laid on real dates, from ${dayY(cf.from)}, starting with ${f(cf.opening)} in hand.</p>
  ${cf.firstGapDate ? `<div class="banner bad"><b>Cash runs out on ${dayY(cf.firstGapDate)}.</b><span>${f(cf.timingGap)} short at the lowest point. Moving a due date or holding more back from an earlier pay would close it.</span></div>` : ''}
  ${cf.periods.slice(0, 8).map((p) => `<div class="card"><div class="top"><b>${day(p.start)} to ${day(p.end)}</b><span class="num">${p.income ? `+${f(p.income)}` : 'no pay'}</span></div>
    ${p.due.length ? `<div class="meta">${p.due.map((d) => `${day(d.date)} ${esc(d.label)} ${f(d.amount)}`).join(' · ')}</div>` : ''}
    <div class="kv"><span>Everyday spending</span><span>${f(p.perDay)} a day for ${p.days} days</span></div>
    ${p.transfer || p.deferred ? `<div class="kv"><span>Move to savings and goals</span><span>${f(p.transfer)}${p.deferred ? `, ${f(p.deferred)} waits for a later pay` : ''}</span></div>` : ''}
    ${p.holdForNext ? `<div class="kv hold"><span>Hold back for bills due after your next pay</span><span>${f(p.holdForNext)}</span></div>` : ''}
    <div class="kv"><span>Left at the end</span><span class="${p.endBalance < 0 ? 'neg' : ''}">${f(p.endBalance)}</span></div></div>`).join('')}
  ${cf.payouts.length ? `<div class="card">${cf.payouts.map((p) => `<div class="kv"><span>${esc(p.label)}</span><span>${f(p.amount)} on ${dayY(p.date)}, goes straight to what it is for</span></div>`).join('')}</div>` : ''}
  <div class="row">${btn('Back to the plan', 'go', 'data-to="plan"', 'primary')}</div>`
}

function sPermissions() {
  return `<h2>Two things that keep the plan true</h2><p class="lead">Asked now, after your first plan, so you can see what they are for. Both are optional and both can be changed later.</p>
  <div class="card"><b>Track bank messages automatically</b><div class="meta">When your bank texts you about a payment, Buddgy records it, so the plan can be checked against what really happens. It reads bank and wallet messages only, never personal ones.</div>
    <div class="row">${btn('Turn on automatic tracking', 'noop', '', 'primary')}${btn('Not now', 'noop', '', 'ghost')}</div><div class="fine">Android asks for permission on the next screen. On iPhone it is a two-minute setup with Shortcuts.</div></div>
  <div class="card"><b>Reminders</b><div class="meta">Choose what you want to hear about.</div>
    <div class="line"><span>Pay day: what to set aside</span>${chip('On', 'good')}</div><div class="line"><span>A bill is due in three days</span>${chip('On', 'good')}</div><div class="line"><span>A line is running over</span>${chip('Off')}</div>
    <div class="row">${btn('Allow notifications', 'noop', '', 'primary')}${btn('Not now', 'noop', '', 'ghost')}</div></div>`
}

const RENDER = { start: sStart, income: sIncome, accounts: sAccounts, tell: sTell, understood: sUnderstood, checklist: sChecklist, questions: sQuestions, plan: sPlan, dates: sDates, permissions: sPermissions }

export function renderPhone(state) {
  const c = { ...compute(state), sheetId: state.sheet, protect: state.edits.protect }
  return `<div class="screen" data-screen="${state.screen}">${RENDER[state.screen](c)}</div>${state.sheet ? lineSheet(c) : ''}`
}

const BEFORE_AFTER = [
  ['Salary', 'Asked as one monthly figure in onboarding; type, frequency and pay day asked again in the builder; a correction made there is not stored.', 'One income record with the right schedule picker. The builder reads it and asks nothing about it.'],
  ['Weekly pay', 'A 1 to 31 day-of-month grid; "every two weeks" does not exist.', 'A real pay date; the plan is laid on pay dates and says what to hold back for rent.'],
  ['Free text', 'Mandatory while online, reduced to 50 fixed answers, deleted after reading; gold and other holdings read then ignored.', 'Optional, by voice or text, kept, shown back as cards with the words they came from; everything said becomes a record.'],
  ['Debts', 'One total per kind; no interest rate; a family debt is a single number; gold cannot be entered in the builder.', 'One record per debt with its own schedule, standing and unit. A debt in gold stays in grams.'],
  ['Savings', 'Asked to choose 10, 20 or 30 percent.', 'No percentage. A starter reserve with a date, and three versions of the month to compare.'],
  ['Amounts', 'The model may move flexible lines by 25% and may set any unlocked line.', 'The model never sets an amount. Every figure traces to a fact, a date and a rule.'],
  ['Review', 'Reasons and risks are generated but never shown; one "estimated" flag.', 'Each line opens to its source; what is confirmed, estimated and open is shown; shortfall is said plainly.'],
  ['Quality', 'A progress percent based on questions answered.', 'A checklist of the parts of your money, and a level that needs the unasked parts closed too.'],
  ['Leaving', 'Device back exits the builder; Skip leaves onboarding with no confirmation.', 'Every answer is saved as a fact at once; back goes back; leaving asks once and resumes anywhere.'],
  ['Buddgy later', 'Chat cannot read most of what the builder learned.', 'Chat reads the same profile and proposes new facts through the same cards.'],
]

export function renderLab(state) {
  const c = compute(state)
  const { plan } = c
  const f = m(c)
  const a = plan.alloc
  const funded = a.lines.reduce((s, l) => s + l.funded, 0)
  const tick = (ok, text) => `<div class="kv"><span>${text}</span><span class="${ok ? 'pos' : 'neg'}">${ok ? 'holds' : 'BROKEN'}</span></div>`
  const personas = PERSONAS.map((p) => `<button type="button" class="persona ${p.id === state.pid ? 'on' : ''}" data-act="persona" data-id="${p.id}"><b>${esc(p.name)}</b><span>${esc(p.blurb)}</span></button>`).join('')
  const tabs = [['engine', 'Under the hood'], ['before', 'Today and proposed'], ['about', 'About this page']].map(([id, l]) => `<button type="button" class="tab ${state.tab === id ? 'on' : ''}" data-act="tab" data-id="${id}">${l}</button>`).join('')
  const engine = `<div class="panel"><h3>Checks on this plan, computed live</h3>
    ${tick(funded + a.free === a.income, `Funded ${f(funded)} + not assigned ${f(a.free)} = income ${f(a.income)}`)}
    ${tick(a.lines.every((l) => l.funded >= 0 && l.funded <= l.want), 'No line above what it asks, none below zero')}
    ${tick(a.mode === 'ok' ? a.lines.filter((l) => l.kind === 'spend' && l.need === 'fixed').every((l) => l.funded === l.want) : a.free === 0, a.mode === 'ok' ? 'No confirmed bill was cut' : 'Shortfall: nothing below the required steps is funded')}
    ${tick(plan.n.reserve.now + plan.n.earmarked <= plan.n.savings || plan.n.reserve.now === 0, `Reserve ${f(plan.n.reserve.now)} excludes ${f(plan.n.earmarked)} already set aside`)}
    ${tick(plan.cashflow.transfersMade <= plan.cashflow.transfersPlanned, 'Dated transfers never exceed the plan')}
    <div class="kv"><span>Input hash</span><span class="mono">${plan.meta.inputHash}</span></div><div class="kv"><span>Engine, policy, snapshot</span><span class="mono">${plan.meta.engine} · ${plan.meta.policy} · ${plan.meta.snapshot}</span></div></div>
  <div class="panel"><h3>Market snapshot used</h3>
    <div class="kv"><span>1 USD</span><span>${SNAPSHOT.fx.USD.perUnit} EGP · ${dayY(SNAPSHOT.fx.USD.asOf)} · ${esc(SNAPSHOT.fx.USD.src)}</span></div>
    <div class="kv"><span>Gold, 24k per gram</span><span>${SNAPSHOT.gold.perGram24k.toLocaleString('en-US')} EGP · ${dayY(SNAPSHOT.gold.asOf)} · ${esc(SNAPSHOT.gold.src)}</span></div>
    <div class="kv"><span>Safe saving rate</span><span>${SNAPSHOT.safeReturn.apr}% · ${dayY(SNAPSHOT.safeReturn.asOf)} · ${esc(SNAPSHOT.safeReturn.src)}</span></div>
    <div class="kv"><span>Inflation</span><span>${Math.round(SNAPSHOT.inflationYoY.rate * 1000) / 10}% · ${esc(SNAPSHOT.inflationYoY.src)}</span></div>
    ${plan.quality.freshness.map((x) => `<div class="kv"><span>${x.what}</span><span>${x.state}${x.inUse ? `, ${x.ageDays} day${x.ageDays === 1 ? '' : 's'} old` : ''}</span></div>`).join('')}
    ${plan.warnings.map((w) => `<div class="kv"><span class="neg">${esc(w.code)}</span><span>${esc(w.what)}: ${esc(w.detail)}</span></div>`).join('')}</div>`
  const before = `<div class="panel"><h3>Today (from the code audit) and proposed</h3><p class="fine">The "today" column describes how the current code behaves, read from source on 1 December 2026. No screenshots were available for this review.</p>
    <div class="tablewrap"><table><thead><tr><th></th><th>Today</th><th>Proposed</th></tr></thead><tbody>${BEFORE_AFTER.map(([t, b, n]) => `<tr><th>${t}</th><td>${b}</td><td>${n}</td></tr>`).join('')}</tbody></table></div></div>`
  const about = `<div class="panel"><h3>What this page is</h3><p>A working simulation of the proposed planning engine and journey. The phone shows proposed screens; every figure on them is computed in your browser by the prototype engine from the invented person selected here. Nothing on this page is production code, and no real person's data is used.</p>
    <p>The one step a language model performs in the real product, reading the free text, is shown as a recorded output so the page behaves the same every time. Everything after it (checking amounts against the quoted words, matching to existing records, the cards, the plan) runs live.</p>
    <p>Market values come from the research file and carry their source and date. The research could verify about half of the Egyptian price topics; unverified ones are left out rather than guessed.</p></div>`
  return `<div class="personas">${personas}</div>
  <div class="panel"><h3>Try a change</h3><div class="row">${btn('Start from the beginning', 'restart', '', 'ghost')}${btn('Jump to the finished plan', 'finish', '', 'ghost')}</div>
    <div class="row"><span class="lbl">First income</span>${btn('- 2,000', 'income', 'data-d="-2000"', 'tiny')}${btn('+ 2,000', 'income', 'data-d="2000"', 'tiny')}<span class="lbl">${state.edits.income ? `${state.edits.income > 0 ? '+' : ''}${state.edits.income.toLocaleString('en-US')}` : 'as entered'}</span></div>
    <div class="row"><span class="lbl">Debt order</span>${btn('Highest rate first', 'strategy', 'data-id="avalanche"', `tiny ${a.strategy === 'avalanche' ? 'on' : ''}`)}${btn('Smallest first', 'strategy', 'data-id="snowball"', `tiny ${a.strategy === 'snowball' ? 'on' : ''}`)}</div>
    <div class="row"><span class="lbl">Build the full reserve over</span>${[12, 24, 36].map((h) => btn(`${h} months`, 'horizon', `data-id="${h}"`, `tiny ${plan.n.reserve.horizon === h ? 'on' : ''}`)).join('')}</div></div>
  <div class="tabs">${tabs}</div>${state.tab === 'engine' ? engine : state.tab === 'before' ? before : about}`
}

export function renderNav(state) {
  return SCREENS.map(([id, label], i) => `<button type="button" class="step ${state.screen === id ? 'on' : ''}" data-act="go" data-to="${id}"><i>${i + 1}</i>${label}</button>`).join('')
}
