// Screens 8 to 11 and 16: the first picture, questions one at a time, ranking what is owed, suggested trims, and
// building the plan by hand from the category library.
import { esc, btn, tap, choice, field, off, chip } from '../ui.js'
import { LEVEL, STATUS, STEP, money, plural, dayY, describe, headline, GROUP_LABEL, said, reachText } from '../copy.js'
import { queueOf, personaAnswer, rankOrder, manualPlan, LIBRARY } from '../model.js'
import { questionForm } from './fields.js'
import { CATS } from '../engine/catalog.js'

const banner = (h, extra = '') => `<div class="banner ${h.tone}" role="status"><b>${esc(h.title)}</b>${h.text ? `<span>${esc(h.text)}</span>` : ''}${extra}</div>`

/** What the money rests on, as words and amounts. No bar and no score (document 11, section 6). */
function restsOn(c) {
  const o = c.plan.quality.outgo
  const f = (x) => money(x, c.plan.cur)
  if (!o.total) return '<p class="fine">No costs entered yet, so there is nothing to weigh.</p>'
  const share = (x) => (x === 0 ? 'none' : x === o.total ? 'all of it' : `about ${Math.max(1, Math.round((x / o.total) * 100))} in every 100`)
  const row = (label, x, note) => `<div class="kv"><span>${label}${note ? `<small> ${note}</small>` : ''}</span><span>${f(x)}<small> · ${share(x)}</small></span></div>`
  return `<div class="card">${row('Seen in your transactions', o.observed, '(not connected yet)')}${row('You confirmed', o.confirmed)}${row('You said roughly', o.stated)}${row('Estimated', o.estimate)}</div>`
}

export function sPicture(c) {
  const { s, plan, persona } = c
  const q = plan.quality
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const must = a.parts.filter((p) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((t, p) => t + p.want, 0)
  const sum = plan.questionSummary ?? { needed: 0, sharpen: 0 }
  return `${s.welcome ? `<div class="banner good" role="status"><b>Welcome back, ${esc(s.name)}.</b><span>Everything you told me is here. Carry on where you like.</span></div>` : ''}
  <h2 tabindex="-1">Your first picture</h2>
  ${a.income ? `<div class="card"><div class="kv"><span>What comes in, in a month you can count on</span><span>${f(a.income)}</span></div>
    <div class="kv"><span>What you must pay</span><span>${f(must)}</span></div>
    <div class="kv"><span>${a.income - must < 0 ? 'Short by' : 'What is left after that'}</span><span class="${a.income - must < 0 ? 'neg' : ''}">${f(Math.abs(a.income - must))}</span></div></div>`
  : banner(headline(plan))}
  <div class="label">What Buddgy knows</div>
  <div class="level"><b>${esc(LEVEL[q.level][0])}</b><span>${esc(LEVEL[q.level][1])}</span></div>
  ${q.checklist.map((d) => `<div class="line"><span>${esc(d.label)}</span>${chip(...STATUS[d.status])}</div>`).join('')}
  <div class="label">What the money in your plan rests on</div>${restsOn(c)}
  <div class="row">${sum.needed ? btn(sum.needed === 1 ? 'Answer 1 quick question' : `Answer ${sum.needed} quick questions`, 'go', { to: 'questions' }, { cls: 'primary' }) : btn('See my plan', 'go', { to: 'plan' }, { cls: 'primary' })}</div>
  ${sum.sharpen ? `<div class="row"><p class="fine grow">${sum.sharpen} more would make it sharper: answer them any time.</p>${sum.needed ? '' : btn('Answer them now', 'go', { to: 'questions' }, { cls: 'ghost tiny' })}</div>` : ''}
  <div class="row">${sum.needed ? btn('See my plan now', 'go', { to: 'plan' }, { cls: 'ghost' }) : ''}${persona.narrative && s.told ? btn('What I told you', 'go', { to: 'words' }, { cls: 'ghost' }) : ''}${btn('Build it myself instead', 'go', { to: 'manual' }, { cls: 'ghost' })}</div>`
}

/** "Needed: 2 of 3" and "Optional", counted from the plan's own summary and the needed answers already given. */
function progress(c) {
  const { s, plan } = c
  const done = s.log.filter((e) => e.crit).length
  const needed = plan.questionSummary?.needed ?? plan.questions.filter((q) => q.critical).length
  return { done, needed, total: done + needed, sharpen: plan.questionSummary?.sharpen ?? plan.questions.filter((q) => !q.critical).length }
}

export function sQuestions(c) {
  const { s, plan, persona, results } = c
  const queue = queueOf(c, s)
  const q = queue[0]
  const left = queue.length - 1
  const last = s.log[s.log.length - 1]
  const lastResult = results[results.length - 1]
  const refused = lastResult && lastResult.result !== 'applied' && plan.questions.some((x) => x.id === lastResult.q)
  const undo = last && last.by !== 'fixed' ? btn('Change my last answer', 'qUndo', {}, { cls: 'ghost' }) : ''
  const skipped = plan.questions.filter((x) => s.skip[x.id])
  const pr = progress(c)
  const build = (primary) => btn('Build my plan now', 'go', { to: plan.alloc.rankNeeded ? 'rank' : 'plan' }, { cls: primary ? 'primary' : 'ghost' })
  if (!q) {
    return `<h2 tabindex="-1">${plan.questions.length ? 'Nothing more to ask right now' : 'Nothing left to ask'}</h2>
    <p class="lead">${plan.questions.length ? `${plural(skipped.length, 'question stays', 'questions stay')} open because you said “not sure” or “later”. The plan says what each one would change.` : 'Every part of your picture has an answer.'}</p>
    ${skipped.map((x) => `<div class="line"><span>${esc(x.ask)}</span>${chip(String(s.skip[x.id]).startsWith('later') ? 'Later' : 'Not sure', x.critical ? 'warn' : '')}</div>`).join('')}
    <div class="row">${btn('Build my plan', 'go', { to: plan.alloc.rankNeeded ? 'rank' : 'plan' }, { cls: 'primary' })}${skipped.length ? btn('Ask me those again', 'qAgain', {}, { cls: 'ghost' }) : ''}${undo}</div>`
  }
  const mine = personaAnswer(persona, s, q.id)
  const fe = s.formErr[q.id]
  const anyNeeded = pr.needed > 0
  const hasNone = q.fields?.some((f) => f.kind === 'choice' && f.options.some((o) => /^none/i.test(o)))
  const looksOff = q.id.startsWith('plausible:')
  return `<p class="step-note">${q.critical ? `Needed: ${Math.min(pr.done + 1, pr.total)} of ${pr.total}` : `Optional: these make the plan sharper${pr.sharpen > 1 ? ` (${pr.sharpen} left)` : ''}`}</p>
  <h2 tabindex="-1">${esc(q.ask)}</h2>
  <p class="lead">${esc(q.why)}</p>
  ${looksOff && q.reference ? `<p class="fine">Households like yours usually spend ${esc(q.reference.low.cur)} ${q.reference.low.amt.toLocaleString('en-US')} to ${q.reference.high.amt.toLocaleString('en-US')} a month on this (${esc(q.reference.src.split(':')[0])}, ${dayY(q.reference.asOf)}). Your figure stays as you gave it; I only ask in case a digit is missing or it is for a different period.</p>` : ''}
  ${refused && lastResult.q === q.id ? `<div class="banner warn" role="status"><b>That answer could not be used, so the question stays open.</b><span>Try another answer, or “not sure” to come back to it.</span></div>` : ''}
  ${q.id === 'debts.rank' ? `<div class="row">${btn('Choose the order on its own screen', 'go', { to: 'rank' }, { cls: 'ghost' })}</div>` : ''}
  <div class="card form">${questionForm(q, s.form[q.id], fe?.errors ?? [])}
    ${fe?.reason ? `<small class="err" role="alert">${esc(fe.reason)}</small>` : ''}
    <div class="row">${btn('Save my answer', 'fSave', { id: q.id }, { cls: anyNeeded || mine ? 'primary' : 'ghost' })}${looksOff ? btn('Yes, it is right', 'qKeep', { id: q.id }, { cls: 'ghost' }) : ''}${q.id.startsWith('fix:') ? btn('Leave it out of the plan', 'qRemove', { id: q.id }, { cls: 'ghost' }) : ''}</div></div>
  ${mine ? `<div class="card sim"><div class="label">Simulation: ${esc(persona.name)}'s own answer</div><div class="meta">${mine.facts.filter((x) => x.domain !== 'answered').length ? mine.facts.filter((x) => x.domain !== 'answered').map((x) => esc(describe(x))).join('<br>') : 'None.'}</div>${btn(`Answer as ${persona.name}`, 'qPersona', { id: q.id }, { cls: 'ghost' })}</div>` : ''}
  <div class="pick">${hasNone ? '' : btn('None', 'qNone', { id: q.id }, { cls: 'pill' })}${btn('Not sure', 'qUnsure', { id: q.id }, { cls: 'pill' })}${btn('Later', 'qLater', { id: q.id }, { cls: 'pill' })}</div>
  <p class="fine">${q.id === 'debts.rank' ? '“None” and “Not sure” keep the money for what you owe held until you choose.' : q.id.startsWith('card:') ? '“None” leaves it out; nothing is counted twice.' : '“None” means it does not apply to you. “Not sure” keeps it open and the plan says what it is missing.'}</p>
  ${left ? `<p class="fine">${plural(left, 'more question')} after this.</p>` : '<p class="fine">This is the last open question.</p>'}
  <div class="row">${anyNeeded ? '' : build(!mine)}${undo}</div>`
}

export function sRank(c) {
  const { s, plan } = c
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const needs = a.parts.filter((p) => p.tier === 'needs' || p.tier === 'known')
  const line = (p) => a.lines.find((l) => l.id === (p.kind === 'spend' || p.kind === 'known' ? p.ref : p.id))
  const needRows = needs.map((p) => `<div class="kv"><span>${esc(line(p)?.label ?? 'A need')}</span><span>${p.funded >= p.want ? `${f(p.funded)} <small>covered</small>` : `${f(p.funded)} of ${f(p.want)} <small>not fully covered</small>`}</span></div>`).join('')
  const order = rankOrder(c, s)
  const owed = order.map((id) => a.owed.find((o) => o.id === id)).filter(Boolean)
  const fundedOf = (o) => a.parts.find((p) => p.tier === 'owed' && p.id === o.part)?.funded ?? 0
  const needed = a.rankNeeded || (a.ranked && a.ranked.length)
  const rows = owed.map((o, i) => `<div class="card rank"><div class="top"><b>${i + 1}. ${esc(o.label)}</b><span class="num">${s.debtOrder || !a.rankNeeded ? `${f(fundedOf(o))}<small> of ${f(o.want)}</small>` : f(o.want)}</span></div>
    ${o.legalRisk ? `<div class="row">${chip('Legal risk', 'bad')}</div><p class="fine">Marked and shown first as a suggestion only, because cheques or a trust receipt are involved: that can carry legal risk, and it is worth speaking to the lender early. Not legal advice.</p>` : ''}
    <div class="row">${i > 0 ? btn('Move up', 'rankUp', { id: o.id }, { cls: 'tiny', label: `Move ${o.label} up` }) : ''}${i < owed.length - 1 ? btn('Move down', 'rankDown', { id: o.id }, { cls: 'tiny', label: `Move ${o.label} down` }) : ''}</div></div>`).join('')
  if (!needed) {
    return `<h2 tabindex="-1">When money is short</h2>
    <p class="lead">${a.owed.length ? 'This month there is enough for everything you owe, so the order does not matter.' : 'You do not owe anything in this plan, so there is nothing to put in order.'} If money gets short later, this is where you choose who is paid first.</p>
    ${needRows ? `<div class="label">What you need to live</div><div class="card">${needRows}</div>` : ''}
    <div class="row">${btn('Continue', 'go', { to: plan.suggestions.length ? 'trims' : 'plan' }, { cls: 'primary' })}</div>`
  }
  return `<h2 tabindex="-1">Which would you pay first?</h2>
  <p class="lead">What you must pay this month is more than what comes in. What you need to live is paid first. After that there is ${f(a.undistributed + owed.reduce((t, o) => t + fundedOf(o), 0))} for everything you owe, and the choice of order is yours, not mine.</p>
  <div class="label">What you need to live</div><div class="card">${needRows || '<p class="fine">No needs entered yet.</p>'}</div>
  <div class="label">Everything else you owe, in your order</div>${rows}
  ${a.rankNeeded ? `<p class="fine">Until you choose, ${f(a.undistributed)} is kept aside and not shared out. Nothing changes until you choose.</p>` : `<p class="fine">Done: the plan pays in this order. Move any item and the plan updates.${a.firstMissed ? ` The first payment that cannot be paid in full is ${esc(a.firstMissed)}.` : ''}</p>`}
  <div class="row">${a.rankNeeded ? btn('Use this order', 'rankUse', {}, { cls: 'primary' }) : btn('Continue', 'go', { to: plan.suggestions.length ? 'trims' : 'plan' }, { cls: 'primary' })}</div>`
}

export function sTrims(c) {
  const { s, plan } = c
  const f = (x) => money(x, plan.cur)
  const offered = plan.suggestions.filter((t) => !s.declined.includes(t.lineId) && !s.trims[t.lineId])
  const chosen = Object.entries(s.trims).map(([id, by]) => ({ id, by, label: plan.alloc.lines.find((l) => l.id === id)?.label ?? 'A line' }))
  const reach = (t) => esc(reachText(t, f))
  const scen = plan.scenarios.map((x) => tap(`<b>${esc(x.label)}</b><small>${x.trims ? `trims ${f(x.trims)}` : 'no trims'}${x.mode === 'shortfall' ? `, short ${f(x.shortfall)}` : x.free ? `, ${f(x.free)} left over` : ''}</small>`, 'scenario', { id: x.scenario }, { cls: `scen-b ${x.scenario === plan.meta.scenario ? 'on' : ''}`, pressed: x.scenario === plan.meta.scenario })).join('')
  return `<h2 tabindex="-1">Suggested trims</h2>
  <p class="lead">Nothing you spend is changed unless you say so. Each trim says what it frees and what that buys. Decline one and it is not offered again.</p>
  ${offered.map((t) => `<div class="card"><b>Trim ${esc(t.label.toLowerCase())} by ${f(t.by)} a month</b>
    <div class="meta">${t.buys.length ? `That goes to ${t.buys.map((b) => `${esc(STEP[b.tier]?.toLowerCase() ?? b.label)} (${f(b.amount)})`).join(', ')}.` : 'It frees money with no job yet.'} ${reach(t)}</div>
    <div class="row">${btn('Accept this trim', 'trimYes', { id: t.lineId }, { cls: 'tiny' })}${btn('No, thank you', 'trimNo', { id: t.lineId }, { cls: 'tiny' })}</div></div>`).join('')}
  ${!offered.length ? `<p class="fine">${plan.suggestions.length || chosen.length ? 'No more trims on offer.' : 'Every step of your plan has what it needs, so no trim is suggested.'}</p>` : ''}
  ${chosen.length ? `<div class="label">Trims you accepted</div>${chosen.map((t) => `<div class="line"><span>${esc(t.label)}: ${f(t.by)} less a month</span>${btn('Undo', 'trimUndo', { id: t.id }, { cls: 'tiny' })}</div>`).join('')}` : ''}
  ${s.declined.length ? `<p class="fine">${plural(s.declined.length, 'trim')} declined.</p>${s.declined.map((id) => btn(`Offer ${plan.alloc.lines.find((l) => l.id === id)?.label ?? 'it'} again`, 'trimUndo', { id }, { cls: 'ghost tiny' })).join('')}` : ''}
  <div class="label">Three ways to run this month</div><div class="scen">${scen}</div>
  <div class="row">${btn('See my plan', 'go', { to: 'plan' }, { cls: 'primary' })}</div>`
}

export function sManual(c) {
  const { s, plan, profile } = c
  const f = (x) => money(x, plan.cur)
  const a = plan.alloc
  const planned = a.lines.filter((l) => ['spend', 'known', 'debt_min', 'commitment'].includes(l.kind)).reduce((t, l) => t + l.want, 0)
  const lib = LIBRARY.map((g) => `<div class="card lib">${tap(`<b>${esc(g.label)}</b><small>${plural(g.cats.length, 'kind')}</small>`, 'manGroup', { id: g.g }, { cls: 'tap row-b', controls: s.man.open === g.g ? 'open' : 'shut' })}
    ${s.man.open === g.g ? `<div class="pick">${g.cats.map((x) => btn(`+ ${x.label}`, 'manAdd', { id: x.cat }, { cls: 'pill' })).join('')}</div>` : ''}</div>`).join('')
  // Everything already saved, from the words, the answers and onboarding: the same records the guided plan uses.
  const held = [...(profile.spend ?? []), ...(profile.irregular ?? [])].filter((x) => !String(x.id).startsWith('sp.man.') && x.value?.amt !== undefined)
  const err = (k) => (s.err?.key === k ? s.err.text : null)
  return `<h2 tabindex="-1">Build it yourself</h2>
  <p class="lead">Your plan so far, line by line. Change any amount, or add lines from the list. It is the same plan as the guided one.</p>
  ${banner(headline(plan))}
  <div class="card"><div class="kv"><span>Comes in</span><span>${f(a.income)}</span></div><div class="kv"><span>You have planned</span><span>${f(planned)}</span></div><div class="kv"><span>${a.income - planned < 0 ? 'More than comes in, by' : 'Left over'}</span><span class="${a.income - planned < 0 ? 'neg' : ''}">${f(Math.abs(a.income - planned))}</span></div></div>
  ${held.length ? `<div class="label">Already in your plan</div>${held.map((x) => field({ id: `f-held-${x.id}`, label: `${x.label ?? CATS[x.cat]?.label ?? 'A cost'} (${x.value.cur}${x.due ? `, due ${dayY(x.due)}` : x.cadence?.type === 'annual' ? ', each year' : ', each month'})`, type: 'manEdit', params: { id: x.id }, value: x.value.amt, err: err(`edit:${x.id}`) })).join('')}` : '<p class="fine">Nothing is in your plan yet. Add the lines you have below.</p>'}
  ${s.man.lines.length ? `<div class="label">Lines you added</div>${s.man.lines.map((l) => `<div class="card">${field({ id: `f-man-${l.id}`, label: `${l.label}${l.custom ? ` (in ${l.custom})` : ''}: each month`, type: 'manAmt', params: { id: l.id }, value: l.amt || '', err: err(`man:${l.id}`) })}${btn('Remove', 'manDel', { id: l.id }, { cls: 'ghost tiny' })}</div>`).join('')}` : ''}
  <div class="label">Add a line</div>${lib}
  <div class="card"><b>Something not in the list</b>${field({ id: 'f-cname', label: 'What is it called?', type: 'customName', value: s.man.cname, mode: 'text' })}
    <div class="fld"><span>Which group does it belong to?</span><div class="pick">${LIBRARY.map((g) => choice(g.label, 'customGroup', { id: g.g }, s.man.cgroup === g.g)).join('')}</div></div>
    ${s.man.cname.trim() && s.man.cgroup ? btn('Add this line', 'customAdd', {}, { cls: 'tiny' }) : '<p class="fine">Give it a name and pick its group to add it.</p>'}</div>
  <p class="fine">A line of your own is planned like the others in its group. The safety net and goals come after what you must pay, as in the guided plan.</p>
  <div class="row">${btn('Use this plan', 'usePlan', {}, { cls: 'primary' })}</div>`
}
