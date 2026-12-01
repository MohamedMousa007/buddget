// Screens 12 to 14: the plan with a sheet behind every number, the plan on pay dates, and "Prices updated".
import { esc, btn, tap, off, chip } from '../ui.js'
import { LEVEL, STEP, STEP_WHY, SOURCE, GROUP_LABEL, money, plural, day, dayY, pct, said, headline, lineLabel, reachText } from '../copy.js'
import { pricesFor, sensitivityOf } from '../model.js'
import { POLICY } from '../engine/policy.js'
import { SNAPSHOT } from '../data/snapshot.js'
import { LATER_PRICES } from '../demo-market.js'

const banner = (h, action = '') => `<div class="banner ${h.tone}" role="status"><b>${esc(h.title)}</b>${h.text ? `<span>${esc(h.text)}</span>` : ''}${action}</div>`
const sourceChip = (l) => (!l.prov ? chip('Worked out') : l.prov.status === 'estimate' ? chip('Estimate', 'warn') : chip(l.prov.status === 'stated' ? `${SOURCE[l.prov.source] ?? 'You said'}, roughly` : SOURCE[l.prov.source] ?? 'You told me', 'good'))

/** The costly-debt yardstick, in words. */
function yardstick(plan) {
  const t = plan.n.threshold
  return t.basis === 'own' ? `You said your savings earn about ${t.apr}% a year.` : t.basis === 'liquid' ? `A savings account you can take money out of pays about ${t.apr}% (${t.src}).` : t.basis === 'term' ? `A three-year savings certificate pays about ${t.apr}% (${t.src}). That money is locked away, so it is only a guide.` : `No savings rate is known, so ${t.apr}% is used as a guide.`
}

/** Why this number, in plain words. */
function why(l, c) {
  const { plan } = c
  const f = (x) => money(x, plan.cur)
  const n = plan.n
  if (l.kind === 'spend') {
    const cut = l.trim > 0 ? ` You chose to trim ${f(l.trim)} from it.` : l.funded < l.want - l.trim ? ` This month there is not enough for all of it: ${f(l.want - l.trim - l.funded)} is not covered.` : ''
    if (l.need === 'fixed' || l.need === 'flexneed') return `Something you need. It is paid in full before debts, savings and goals.${cut}`
    if (l.need === 'commitment') return `Money you give to family or to good causes. It is paid after what you need and after bills with a date.${cut}`
    return `Part of how you live. It is kept in full unless you accept a trim.${cut}${l.assumedMonthly ? ' You did not say how often this is paid, so I took it as each month.' : ''}`
  }
  if (l.kind === 'commitment') {
    const p = n.payouts.find((x) => x.id === `${l.id}.payout`)
    if (l.collected) return 'You already collected the payout, so the payments left are owed to the other members.'
    return `Your payment to the savings circle.${p ? ` The ${f(p.amount)} you collect on ${dayY(p.date)} is counted once, toward what it is for.` : ' Tell me how much you collect, and when, so I can count it.'}`
  }
  const debt = l.ref ? n.debts.find((d) => d.id === l.ref) : null
  if (l.kind === 'debt_min' && debt) return `The payment you agreed to${debt.standing === 'legal' ? '. You signed cheques or a trust receipt for it, which carries legal risk' : debt.standing === 'priority' ? '. Missing it could cost you what it pays for' : ''}.${debt.once ? ` It is paid in one sum on ${dayY(debt.once.date)}; each month carries a share.` : ''}${debt.dueAssumed ? ' I took the 1st as the due day until you tell me.' : ''}${l.funded < l.want ? ` There is not enough this month for everything you owe, so this gets ${f(l.funded)} of ${f(l.want)}, in the order you chose. Talking to the lender before the due date helps.` : ''}`
  if (l.kind === 'debt_extra' && debt) return `${debt.aprUnknown ? 'The interest rate on this card is not known yet, so it is treated as expensive.' : debt.negAm ? 'The payment does not cover the interest, so what you owe grows.' : `This debt costs about ${debt.effApr}% a year${debt.rateType === 'flat' ? ` (the lender quotes ${debt.apr}% flat)` : ''}. Interest is the extra you pay for borrowing.`} ${yardstick(plan)} Paying it down over ${POLICY.costlyDebtMonths} months saves more than saving the same money would earn. ${plan.alloc.strategy === 'snowball' ? 'Smallest amount owed first, as chosen.' : 'Highest rate first.'}`
  if (l.kind === 'debt_flex' && debt) return `${debt.expected ? `Nothing fixed was agreed. They expect it back in about ${debt.expectMonths} months, so it is planned over that time` : `Nothing fixed was agreed and no date was given, so it is planned over ${POLICY.informalHorizonMonths} months`}. It comes after the safety net and before your goals${l.funded < l.want ? '. There is no room for all of it this month' : ''}.`
  if (l.kind === 'known') {
    const x = n.irregular.find((i) => i.id === l.ref)
    if (!x) return STEP_WHY.known
    return `${f(x.amount)} is due on ${dayY(x.due)}.${x.saved ? ` ${f(x.saved)} is already set aside.` : ''}${x.inflow ? ` ${f(x.inflow)} is on its way from your savings circle.` : ''} A bill that comes once is easier as a small amount each month: this month carries ${f(x.steady)}.${x.pace > x.steady ? ` To have it all by the date takes ${f(x.pace)} a month for ${plural(x.months, 'month')}.` : ''}`
  }
  if (l.id === 'reserve.starter') return `A small cushion, so one surprise bill does not become a new debt: ${plural(n.reserve.starterWeeks, 'week')} of what you need and must pay${n.anyCostly ? ', kept small while an expensive debt is open' : ''}, which is ${f(n.reserve.starterTarget)}. You hold ${f(n.reserve.now)}. Built over ${POLICY.starterFundMonths} months.`
  if (l.id === 'reserve.full') return `A fuller cushion of ${plural(n.reserve.months, 'month')} (${n.reserve.reasons.map((r) => `${r.months} for ${r.why}`).join('; ')}), which is ${f(n.reserve.fullTarget)}. Many guides say three to six months; your figure comes from your own situation, and you can change it.`
  if (l.kind === 'goal') {
    const g = plan.goals.find((x) => x.id === l.ref)
    if (!g) return STEP_WHY.goals
    const s = c.snap.inflation
    return `${f(g.target)}${g.target !== g.targetToday ? ` (${f(g.targetToday)} in today's prices; prices rise, and nobody knows exactly how fast, so between ${pct(s.low)} and ${pct(s.high)} a year is assumed, ${pct(s.base)} in the middle)` : ''}${g.deadline ? ` by ${dayY(g.deadline)}` : ''}. ${g.saved ? `${f(g.saved)} saved. ` : ''}It needs ${f(g.needed)} a month.${g.funded < g.needed ? ` The plan can give it ${f(g.funded)}.` : ''}`
  }
  if (l.kind === 'longterm') return `Money you already put away for the long term. I do not suggest an amount; I only show whether there is room for it.${l.funded < l.want ? ' This month there is not.' : ''}`
  return STEP_WHY[l.tier] ?? 'Worked out by the plan.'
}

/** The sheet behind a line: why, where from, the person's words, the original amount and rate, the step. */
export function lineSheet(c, id) {
  const { plan, s } = c
  const l = plan.alloc.lines.find((x) => x.id === id)
  if (!l) return ''
  const f = (x) => money(x, plan.cur)
  const via = l.conv?.via
  const trim = plan.suggestions.find((t) => t.lineId === l.id && !s.declined.includes(l.id) && !s.trims[l.id])
  return `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grab"></div>
  <div class="top"><b id="sheet-title">${esc(lineLabel(l))}</b><span class="num">${f(l.funded)}</span></div>
  ${l.funded !== l.want ? `<div class="meta">of ${f(l.want)} ${l.kind === 'spend' ? 'you spend now' : 'it asks for'}</div>` : ''}
  <p>${esc(why(l, c))}</p>
  <div class="label">Where this number comes from</div>
  <div class="kv"><span>Source</span><span>${l.prov ? `${esc(SOURCE[l.prov.source] ?? 'You told me')}${l.prov.status === 'estimate' ? ', an estimate' : l.prov.at ? `, on ${dayY(l.prov.at)}` : ''}` : 'Worked out by the plan from your other figures'}</span></div>
  ${l.prov?.quote ? `<div class="kv"><span>Your words</span><span dir="auto">“${esc(l.prov.quote)}”</span></div>` : ''}
  ${l.prov?.firstQuote && l.prov.firstQuote !== l.prov.quote ? `<div class="kv"><span>What you said first</span><span dir="auto">“${esc(l.prov.firstQuote)}”</span></div>` : ''}
  ${via ? `<div class="kv"><span>Original amount</span><span>${esc(said(l.conv.orig))}</span></div><div class="kv"><span>Rate used</span><span>${via.kind === 'fx' ? `1 ${esc(l.conv.orig.cur)} = ${via.rate} ${esc(plan.cur)}, ${dayY(via.asOf)}` : `${Math.round(via.price).toLocaleString('en-US')} ${esc(plan.cur)} a gram of ${esc(via.karat)}, ${dayY(via.asOf)}${via.sideKnown ? '' : ', one price for buying and selling'}`}</span></div><p class="fine">Source of the rate: ${esc(via.src)}</p>` : ''}
  <div class="kv"><span>Step of the plan</span><span>${esc(STEP[l.tier] ?? 'The plan')}</span></div>
  ${trim ? `<div class="card"><b>A trim you could accept</b><div class="meta">Trim this by ${f(trim.by)} a month. ${esc(reachText(trim, f))} It stays as it is unless you accept.</div><div class="row">${btn('Accept this trim', 'trimYes', { id: l.id }, { cls: 'tiny' })}${btn('Not now', 'trimNo', { id: l.id }, { cls: 'tiny' })}</div></div>` : ''}
  <div class="row">${btn('Close', 'sheetClose', {}, { cls: 'primary' })}</div></div>`
}

/** The sheet behind a step total: what the step is, and the lines in it. */
export function stepSheet(c, step) {
  const { plan } = c
  const f = (x) => money(x, plan.cur)
  const lines = plan.alloc.lines.filter((l) => l.tier === step && l.funded > 0)
  if (!STEP[step]) return ''
  return `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grab"></div>
  <div class="top"><b id="sheet-title">${esc(STEP[step])}</b><span class="num">${f(lines.reduce((t, l) => t + l.funded, 0))}</span></div>
  <p>${esc(STEP_WHY[step])}</p>
  ${lines.map((l) => `<div class="kv"><span>${esc(lineLabel(l))}</span><span>${f(l.funded)}</span></div>`).join('')}
  <div class="row">${btn('Close', 'sheetClose', {}, { cls: 'primary' })}</div></div>`
}

/** An outlook row that opens the sheet of the plan line behind it, or a plain row when there is no such line. */
function rowTo(c, line, inner) {
  return line ? tap(inner, 'sheet', { id: `line:${line.id}` }, { cls: 'kv tap-kv', controls: c.s.sheet === `line:${line.id}` ? 'open' : 'shut' }) : `<div class="kv">${inner}</div>`
}

export function sPlan(c) {
  const { plan, s } = c
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const q = plan.quality
  const h = headline(plan)
  const stepSum = (t) => a.parts.filter((p) => p.tier === t).reduce((x, p) => x + p.funded, 0)
  const groups = {}
  for (const l of a.lines) if (l.want > 0) (groups[l.group] ??= []).push(l)
  const next = h.next === 'rank' ? btn('Choose who is paid first', 'go', { to: 'rank' }, { cls: 'tiny' }) : h.next === 'questions' ? btn('Answer it', 'go', { to: 'questions' }, { cls: 'tiny' }) : h.next === 'income' ? btn('Add an income', 'go', { to: 'income' }, { cls: 'tiny' }) : h.next === 'dates' ? btn('See the dates', 'go', { to: 'dates' }, { cls: 'tiny' }) : h.next === 'trims' && plan.suggestions.length ? btn('See what would help', 'go', { to: 'trims' }, { cls: 'tiny' }) : ''
  const r = plan.reserve
  const lineOf = (id) => a.lines.find((l) => l.id === id)
  const when = (x, d) => (x === 0 ? 'reached' : x === null || !d ? 'not within three years at this pace' : `${dayY(d)}, in ${plural(x, 'month')}`)
  const debts = plan.debts.perDebt.filter((d) => d.balance === null || d.balance > 0)
  const two = debts.filter((d) => d.kind !== 'installment').length > 1 && plan.debts.extra > 0
  const sharpen = q.estimates.length || plan.questions.length
  const sens = sensitivityOf(s)
  const fold = (id, title, summary, body) => `${tap(`<span><b>${esc(title)}</b><small>${esc(summary)}</small></span><span class="chev" aria-hidden="true">${s.fold.includes(id) ? '−' : '+'}</span>`, 'fold', { id }, { cls: 'tap fold-b', controls: s.fold.includes(id) ? 'open' : 'shut' })}${s.fold.includes(id) ? `<div class="fold-body">${body}</div>` : ''}`
  // A loan to family or friends that gets less than it asks while everything else is covered: said in one sentence.
  const waiting = a.lines.filter((l) => l.kind === 'debt_flex' && l.funded < l.want)
  const trimHelps = plan.suggestions.some((t) => t.buys.some((b) => b.tier === 'goals'))
  const waitNote = waiting.length ? `<div class="card note-line"><p class="fine">${waiting.map((l) => `${esc(lineLabel(l).replace(/^Repay /, ''))} gets ${l.funded ? `${f(l.funded)} of ${f(l.want)}` : 'nothing'} this month: it comes after the safety net.`).join(' ')}${trimHelps ? ' A trim would start it.' : ''}</p>${trimHelps ? btn('See the trims', 'go', { to: 'trims' }, { cls: 'ghost tiny' }) : ''}</div>` : ''
  const cleared = debts.filter((d) => d.date).map((d) => d.date).sort()
  const diff = two ? plan.debts.snowball.totalInterest - plan.debts.avalanche.totalInterest : 0
  const order = two ? (diff === 0 ? `Highest rate first or smallest amount first: either order costs the same here, ${f(plan.debts.avalanche.totalInterest)} in interest.` : `Highest rate first: ${f(plan.debts.avalanche.totalInterest)} interest in total. Smallest amount first: ${f(plan.debts.snowball.totalInterest)}, the first one gone in ${plural(plan.debts.snowball.firstWinMonths, 'month')}. Smallest first costs ${f(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'}.`) : ''
  const whatIf = (x) => (x.mode === 'shortfall' ? `what you must pay would be ${f(x.shortfall)} more than comes in` : `everything you must pay is still covered${x.reduced.length ? `; ${plural(x.reduced.length, 'other step gets', 'other steps get')} less` : ''}`) + (x.debtChange ? `; you would owe ${f(x.debtChange)} more` : '')
  const nLines = Object.values(groups).reduce((t, ls) => t + ls.length, 0)
  return `${s.snap === 'later' ? `<div class="banner good" role="status"><b>This version uses the prices of ${dayY(LATER_PRICES.asOf)}.</b><span>Made when you tapped “Make a new version”.</span></div>` : ''}
  <h2 tabindex="-1">Your plan</h2>
  ${banner(h, next ? `<div class="row">${next}</div>` : '')}
  ${waitNote}
  <div class="level"><b>${esc(LEVEL[q.level][0])}</b><span>${esc(LEVEL[q.level][1])}</span></div>
  <div class="label">Where your ${f(a.income)} goes this month</div>
  ${Object.keys(STEP).map((t) => (stepSum(t) > 0 ? tap(`<span>${esc(STEP[t])}</span><span class="num">${f(stepSum(t))}</span>`, 'sheet', { id: `step:${t}` }, { cls: 'line tap', controls: s.sheet === `step:${t}` ? 'open' : 'shut' }) : '')).join('')}
  ${a.undistributed ? `<div class="line"><span>Kept aside until you choose who is paid first</span><span class="num">${f(a.undistributed)}</span></div>` : ''}
  <div class="line total"><span>Money left over, with no job yet</span><span class="num">${f(a.free)}</span></div>
  <div class="row">${btn('Use this plan', 'usePlan', {}, { cls: 'primary' })}</div>
  <div class="row">${btn('Change something', 'go', { to: 'picture' }, { cls: 'ghost' })}${btn('See the pay dates', 'go', { to: 'dates' }, { cls: 'ghost' })}${off('Ask Buddgy', 'ghost')}</div>
  <div class="label">The details</div>
  ${fold('lines', 'Every line, by kind', `${plural(nLines, 'line')}; tap one to see where its number comes from`, Object.entries(groups).map(([g, ls]) => `<div class="sublabel">${esc(GROUP_LABEL[g] ?? 'Other')}</div>${ls.map((l) => tap(`<span>${esc(lineLabel(l))} ${sourceChip(l)}${l.conv?.via ? chip(l.conv.via.kind === 'gold' ? 'in gold' : `in ${l.conv.orig.cur}`) : ''}${l.assumedMonthly ? chip('each month?', 'warn') : ''}</span><span class="num">${f(l.funded)}${l.funded < l.want ? `<small> of ${f(l.want)}</small>` : ''}</span>`, 'sheet', { id: `line:${l.id}` }, { cls: 'line tap', controls: s.sheet === `line:${l.id}` ? 'open' : 'shut' })).join('')}`).join(''))}
  ${fold('net', 'When your safety net is ready', r.starterMonths === 0 ? 'A first safety net is in place' : `A first safety net: ${when(r.starterMonths, r.starterDate)}`, `<div class="kv"><span>You hold</span><span>${f(r.now)}${q.wellbeing.shock.weeksCovered > 0 ? `, about ${plural(q.wellbeing.shock.weeksCovered, 'week')} of what you need` : ''}</span></div>
    ${r.locked ? `<div class="kv"><span>Locked until a date</span><span>${f(r.locked)}</span></div>` : ''}
    ${rowTo(c, lineOf('reserve.starter'), `<span>A first safety net of ${f(r.starterTarget)}</span><span>${when(r.starterMonths, r.starterDate)}</span>`)}${rowTo(c, lineOf('reserve.full'), `<span>A fuller one of ${f(r.fullTarget)} (${plural(r.months, 'month')})</span><span>${when(r.fullMonths, r.fullDate)}</span>`)}`)}
  ${debts.length ? fold('debts', 'When each debt is cleared', cleared.length ? `${plural(debts.length, 'debt')}; the last date shown is ${dayY(cleared[cleared.length - 1])}` : plural(debts.length, 'debt'), `${debts.map((d) => rowTo(c, a.lines.find((l) => l.ref === d.id && l.want > 0), `<span>${esc(d.label)}<small>${d.conv?.via ? ` ${esc(said(d.orig))}, about` : ''} ${d.balance === null ? 'amount not known' : f(d.balance)}${d.legalRisk ? ', legal risk' : ''}</small></span><span>${d.late ? `expected back by ${dayY(d.expectedBy)}; ${d.date ? `cleared by ${dayY(d.date)}` : 'not cleared within three years'}` : d.paymentUnknown ? 'payment needed' : d.balanceUnknown ? 'amount owed needed' : d.never ? (d.monthly ? 'the payment does not cover the interest' : 'no room yet') : `cleared ${d.date ? `by ${dayY(d.date)}` : `in ${plural(d.months, 'month')}`}${d.interest ? `, ${f(d.interest)} interest` : ''}`}</span>`)).join('')}${order ? `<div class="meta">${esc(order)}</div>` : ''}`) : ''}
  ${plan.goals.length ? fold('goals', 'When each goal is reached', plural(plan.goals.length, 'goal'), plan.goals.map((g) => rowTo(c, a.lines.find((l) => l.kind === 'goal' && l.ref === g.id), `<span>${esc(g.label)}<small> needs ${f(g.needed)} a month</small></span><span>${g.past ? 'the date has passed' : g.onTime ? `on time, ${dayY(g.date)}` : g.date ? `${g.deadline ? 'after your date: ' : ''}${dayY(g.date)}` : g.funded === 0 ? 'no room this month' : 'after three years'}</span>`)).join('')) : ''}
  ${plan.sinking.length ? fold('bills', 'Bills with a date', `${plural(plan.sinking.length, 'bill')}${plan.sinking.some((x) => x.shortAtDue > 0) ? ', one or more short on the day' : ', each ready on the day'}`, plan.sinking.map((x) => rowTo(c, a.lines.find((l) => l.kind === 'known' && l.ref === x.id), `<span>${esc(x.label)}<small> ${f(x.amount)}, due ${dayY(x.due)}</small></span><span>${x.past ? 'the date has passed: was it paid?' : x.shortAtDue > 0 ? `${f(x.shortAtDue)} short on the day` : 'ready on the day'}</span>`)).join('')) : ''}
  ${plan.freeing.length ? fold('free', 'Money that frees up later', `${f(plan.freeing[0].amount)} a month from ${dayY(plan.freeing[0].date)}${plan.freeing.length > 1 ? ', and more' : ''}`, plan.freeing.map((x) => `<div class="kv"><span>${esc(x.label)}</span><span>${f(x.amount)} a month from ${dayY(x.date)}</span></div>`).join('')) : ''}
  ${sens.length ? fold('whatif', 'If income or prices move', `${sens[0].label}: ${sens[0].mode === 'shortfall' ? 'short' : 'still covered'}`, sens.map((x, i) => tap(`<span>${esc(x.label)}</span><span>${esc(whatIf(x))}</span>`, 'sheet', { id: `whatif:${i}` }, { cls: 'kv tap-kv', controls: s.sheet === `whatif:${i}` ? 'open' : 'shut' })).join('')) : ''}
  ${sharpen ? fold('sharpen', 'What would make this plan sharper', `${plural(plan.questions.length, 'open question')}${q.estimates.length ? `, ${plural(q.estimates.length, 'estimate')}` : ''}`, `${q.estimates.map((e) => `<div class="kv"><span>${esc(e.label)} is an estimate</span><span>your own figure would replace it</span></div>`).join('')}${plan.questions.slice(0, 3).map((x) => `<div class="kv"><span>${esc(x.ask)}</span><span>${x.critical ? 'needed' : 'open'}</span></div>`).join('')}${plan.questions.length ? `<div class="row">${btn('Answer them', 'go', { to: 'questions' }, { cls: 'ghost tiny' })}</div>` : ''}`) : ''}
  <p class="fine">Figures are for planning. Buddgy gives information, not financial advice. Prices used: ${dayY(c.snap.asOf)}.</p>`
}

/** The sheet behind a what-if row: which steps would get less. */
export function whatIfSheet(c, i) {
  const x = sensitivityOf(c.s)[Number(i)]
  if (!x) return ''
  const f = (v) => money(v, c.plan.cur)
  return `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grab"></div>
  <b id="sheet-title">${esc(x.label)}</b>
  <p>${x.mode === 'shortfall' ? `What you must pay would be ${f(x.shortfall)} more than what comes in.` : 'Everything you must pay would still be covered.'}</p>
  ${x.reduced.length ? `<div class="label">These would get less</div>${x.reduced.map((t) => `<div class="kv"><span>${esc(STEP[t] ?? 'A step of the plan')}</span><span></span></div>`).join('')}` : '<p class="fine">No step would get less.</p>'}
  ${x.debtChange ? `<p class="fine">You would owe ${f(x.debtChange)} more.</p>` : ''}
  <div class="row">${btn('Close', 'sheetClose', {}, { cls: 'primary' })}</div></div>`
}

export function sDates(c) {
  const { plan } = c
  const cf = plan.cashflow
  const f = (x) => money(x, plan.cur)
  const noIncome = plan.alloc.income === 0
  return `<h2 tabindex="-1">Pay date by pay date</h2>
  <p class="lead">A month can add up and still run dry before pay day. This is the same plan on real dates, from ${dayY(cf.from)}, starting with ${f(cf.opening)} in hand.</p>
  ${cf.firstGapDate ? `<div class="banner bad" role="status"><b>Cash runs short on ${dayY(cf.firstGapDate)}.</b><span>${f(cf.timingGap)} short at the lowest point. Holding back a little from an earlier pay, or moving a due date, would close it.</span></div>` : ''}
  ${noIncome || (!cf.firstGapDate && cf.runsOutOn) ? `<div class="banner ${cf.runsOutOn ? 'bad' : 'warn'}" role="status"><b>${cf.runsOutOn ? `At this pace the money runs out on ${dayY(cf.runsOutOn)}.` : 'No income is known yet.'}</b><span>${noIncome ? 'Add an income to see what each pay covers.' : 'That is if nothing is moved to savings. The plan above shows what would help.'}</span></div>` : ''}
  ${cf.periods.slice(0, 8).map((p) => `<div class="card"><div class="top"><b>${day(p.start)} to ${day(p.end)}</b><span class="num">${p.income ? `+${f(p.income)}` : 'no pay'}</span></div>
    ${p.due.length ? `<div class="sublabel">Due</div>${p.due.map((d) => `<div class="kv"><span>${day(d.date)} · ${esc(d.label)}${d.dueAssumed ? ' <small>(day assumed)</small>' : ''}</span><span>${f(d.amount)}</span></div>`).join('')}` : ''}
    ${(p.maturities ?? []).map((m) => `<div class="kv"><span>${esc(m.label)} can be taken out</span><span>+${f(m.amount)}</span></div>`).join('')}
    ${p.undatedIncome ? '<p class="fine">This pay has no fixed date, so it is placed on the last day of the month.</p>' : ''}
    <div class="kv"><span>Everyday spending</span><span>${f(p.perDay)} a day for ${plural(p.days, 'day')}</span></div>
    ${p.transfer || p.deferred ? `<div class="kv"><span>Move to savings and goals</span><span>${p.transfer ? f(p.transfer) : 'nothing now'}${p.deferred ? `; ${f(p.deferred)} waits for a later pay` : ''}</span></div>` : ''}
    ${p.holdForNext ? `<div class="kv hold"><span>Hold back for bills due after your next pay</span><span>${f(p.holdForNext)}</span></div>` : ''}
    <div class="kv"><span>Left at the end</span><span class="${p.endBalance < 0 ? 'neg' : ''}">${p.endBalance < 0 ? `${f(-p.endBalance)} short` : f(p.endBalance)}</span></div></div>`).join('')}
  ${cf.payouts.length ? `<div class="card">${cf.payouts.map((p) => `<div class="kv"><span>${esc(p.label)}</span><span>${f(p.amount)} on ${dayY(p.date)}, goes straight to what it is for</span></div>`).join('')}</div>` : ''}
  <div class="row">${btn('Back to the plan', 'go', { to: 'plan' }, { cls: 'primary' })}</div>`
}

const EFFECT = { 'Income planned on': 'What comes in, in a month you can count on', Shortfall: 'Short this month', 'Not assigned': 'Money left over' }
const effectLabel = (w) => EFFECT[w] ?? w.replace(/: owed$/, ': what you owe').replace(/: target$/, ': what it costs').replace(/: amount$/, ': the amount')

export function sPrices(c) {
  const { s, plan } = c
  const u = pricesFor(s)
  const f = (x) => money(x, plan.cur)
  const material = u.effects.filter((e) => e.change !== 0)
  const infl = u.inflation
  return `<h2 tabindex="-1">Prices updated on ${dayY(u.date)}</h2>
  <p class="lead">Your plan was made with the prices of ${dayY(SNAPSHOT.asOf)}. It is never changed without you. Your own figures did not change.</p>
  ${material.length ? `<div class="label">What changes in your plan</div><div class="card">${material.map((e) => `<div class="kv"><span>${esc(effectLabel(e.what))}</span><span>${f(e.before)} → ${f(e.after)}</span></div>`).join('')}</div>` : '<div class="card"><p class="fine">Nothing in your plan depends on the dollar or on gold, so no figure changes.</p></div>'}
  ${u.replanPrompt && infl ? `<div class="banner warn" role="status"><b>Prices are rising faster than this plan assumed.</b><span>The latest reading is ${pct(infl.latest)} a year; the plan allowed for ${pct(infl.low)} to ${pct(infl.high)}. Goals priced in today's money would cost more by their dates.</span></div>` : ''}
  <p class="fine">These later prices are invented for this demonstration.</p>
  <div class="row">${s.snap === 'later' ? btn('Go back to the earlier prices', 'pricesOld', {}, { cls: 'primary' }) : btn('Make a new version with these prices', 'pricesNew', {}, { cls: 'primary' })}${btn('Keep this version', 'go', { to: 'plan' }, { cls: 'ghost' })}</div>`
}
