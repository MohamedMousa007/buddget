// The plan with a sheet behind every number, the plan on pay dates, and "Prices updated".
import { esc, btn, tap, chip, field } from '../ui.js'
import { heroBand, stepParts, learningNote, fillBar, icon, confetti, STEP_COLOR, sheet, ledgerRow, tinted, STEP_ICON } from './kit.js'
import { onCard, onCardNote, cardsBody, notPlaced } from './cards.js'
import { LEVEL, STEP, STEP_WHY, SOURCE, GROUP_LABEL, money, plural, day, dayY, pct, said, headline, lineLabel, reachText, t, eng, engPlain, labelText, ltr, askText, estBasis } from '../copy.js'
import { pricesFor, sensitivityOf, fullPlan, mustOf, leftOf } from '../model.js'
import { topicsFor, explain } from '../engine/explain.js'
import { POLICY } from '../engine/policy.js'
import { SNAPSHOT } from '../data/snapshot.js'
import { LATER_PRICES } from '../demo-market.js'

const banner = (h, action = '') => `<div class="banner ${h.tone}"><b>${esc(h.title)}</b>${h.text ? `<span>${esc(h.text)}</span>` : ''}${action}</div>`
const sourceChip = (l) => (!l.prov ? chip(t('plan.worked_out')) : l.prov.basis ? chip(t('est.chip'), 'warn') : l.prov.status === 'estimate' ? chip(t('plan.estimate'), 'warn') : chip(l.prov.status === 'stated' ? `${t('plan.a_roughly', { a: SOURCE[l.prov.source] ?? t('plan.you_said') })}` : SOURCE[l.prov.source] ?? t('plan.you_told_me'), 'good'))

/** Buddgy's estimate on a line: its one-line basis, and the way to the real amount (its amount question). */
const estBasisLine = (l) => (l.prov?.basis ? `<small class="fine est-basis" data-est-basis="1">${esc(estBasis(l.prov.basis))}</small>` : '')
const realAmount = (c, l) => (l.prov?.basis && c.plan.questions.some((x) => x.id === `estimate.confirm:${l.id}`) ? btn(t('est.real'), 'qReal', { id: l.id }, { cls: 'ghost tiny' }) : '')

/** The costly-debt yardstick, in words. */
function yardstick(plan) {
  const tx = plan.n.threshold
  if (tx.basis === 'none') return t('plan.no_local_saving_rate_is')
  return tx.basis === 'own' ? `${t('plan.you_said_your_savings_earn', { a: tx.apr })}` : tx.basis === 'liquid' ? `${t('plan.a_savings_account_you_can', { a: tx.apr, b: tx.src })}` : tx.basis === 'term' ? `${t('plan.a_three_year_savings_certificate', { a: tx.apr, b: tx.src })}` : `${t('plan.no_savings_rate_is_known', { a: tx.apr })}`
}

/** Why this number, in plain words. */
function why(l, c) {
  const { plan } = c
  const f = (x) => money(x, plan.cur)
  const n = plan.n
  if (l.kind === 'spend') {
    const cut = l.trim > 0 ? ` ${t('plan.you_chose_to_trim_a', { a: f(l.trim) })}` : l.funded < l.want - l.trim ? ` ${t('plan.this_month_there_is_not', { a: f(l.want - l.trim - l.funded) })}` : ''
    if (l.need === 'fixed' || l.need === 'flexneed') return `${t('plan.something_you_need_it_is', { a: cut })}`
    if (l.need === 'commitment') return `${t('plan.money_you_give_to_family', { a: cut })}`
    return `${t('plan.part_of_how_you_live', { a: cut, b: l.assumedMonthly ? t('plan.you_did_not_say_how') : '' })}`
  }
  if (l.kind === 'commitment') {
    const p = n.payouts.find((x) => x.id === `${l.id}.payout`)
    if (l.collected) return t('plan.you_already_collected_the_payout')
    return `${t('plan.your_payment_to_the_savings', { a: p ? ` ${t('plan.the_a_you_collect_on', { a: f(p.amount), b: dayY(p.date) })}` : t('plan.tell_me_how_much_you') })}`
  }
  const debt = l.ref ? n.debts.find((d) => d.id === l.ref) : null
  if (l.kind === 'debt_min' && debt) return `${t('plan.the_payment_you_agreed_to', { a: debt.legalRisk ? t('plan.you_signed_cheques_or_a') : debt.standing === 'priority' ? t('plan.missing_it_could_cost_you') : '', b: debt.once ? ` ${t('plan.it_is_paid_in_one', { a: dayY(debt.once.date) })}` : '', c: debt.dueAssumed ? t('plan.i_took_the_st_as') : '', d: l.funded < l.want ? ` ${t('plan.there_is_not_enough_this', { a: f(l.funded), b: f(l.want) })}` : '' })}`
  if (l.kind === 'debt_extra' && debt && !debt.costly && plan.meta.intent === 'debt') return t('plan.extra_by_intent', { a: labelText(debt.label) })
  if (l.kind === 'debt_extra' && debt) return `${t('plan.a_b_paying_it_down', { a: debt.aprUnknown ? t('plan.the_interest_rate_on_this') : debt.negAm ? t('plan.the_payment_does_not_cover') : `${t('plan.this_debt_costs_about_a', { a: debt.effApr, b: debt.rateType === 'flat' ? ` ${t('plan.the_lender_quotes_a_flat', { a: debt.apr })}` : '' })}`, b: yardstick(plan), c: POLICY.costlyDebtMonths, d: plan.alloc.strategy === 'snowball' ? t('plan.smallest_amount_owed_first_as') : t('plan.highest_rate_first') })}`
  if (l.kind === 'debt_flex' && debt) return `${t('plan.a_it_comes_after_the', { a: debt.expected ? `${t('plan.nothing_fixed_was_agreed_they', { a: debt.expectMonths })}` : `${t('plan.nothing_fixed_was_agreed_and', { a: POLICY.informalHorizonMonths })}`, b: l.funded < l.want ? t('plan.there_is_no_room_for') : '' })}`
  if (l.kind === 'known') {
    const x = n.irregular.find((i) => i.id === l.ref)
    if (!x) return STEP_WHY.known
    return `${t('plan.a_is_due_on_b', { a: f(x.amount), b: dayY(x.due), c: x.saved ? ` ${t('plan.known_saved', { a: f(x.saved) })}` : '', d: x.inflow ? ` ${t('plan.known_inflow', { a: f(x.inflow) })}` : '', e: f(x.steady), f: x.pace > x.steady ? ` ${t('plan.to_have_it_all_by', { a: f(x.pace), b: plural(x.months, t('word.month')) })}` : '' })}`
  }
  if (l.id === 'reserve.starter') return `${t('plan.a_small_cushion_so_one', { a: plural(n.reserve.starterWeeks, t('word.week')), b: n.anyCostly ? t('plan.kept_small_while_an_expensive') : '', c: f(n.reserve.starterTarget), d: f(n.reserve.now), e: POLICY.starterFundMonths })}`
  if (l.id === 'reserve.full') return `${t('plan.a_fuller_cushion_of_a', { a: plural(n.reserve.months, t('word.month')), b: n.reserve.reasons.map((r) => t('plan.reason', { n: ltr(r.months), why: engPlain(r.why) })).join('; '), c: f(n.reserve.fullTarget) })}`
  if (l.kind === 'goal') {
    const g = plan.goals.find((x) => x.id === l.ref)
    if (!g) return STEP_WHY.goals
    const s = c.snap.inflation
    return `${t('plan.a_b_c_d_it', { a: f(g.target), b: g.target !== g.targetToday ? ` ${t('plan.a_in_today_s_prices', { a: f(g.targetToday), b: pct(s.low), c: pct(s.high), d: pct(s.base) })}` : '', c: g.deadline ? ` ${t('rec.by', { a: dayY(g.deadline) })}` : '', d: g.saved ? `${t('plan.goal_saved', { a: f(g.saved) })} ` : '', e: f(g.needed), f: g.funded < g.needed ? ` ${t('plan.the_plan_can_give_it', { a: f(g.funded) })}` : '' })}`
  }
  if (l.kind === 'longterm') return `${t('plan.money_you_already_put_away', { a: l.funded < l.want ? t('plan.this_month_there_is_not_2') : '' })}`
  return STEP_WHY[l.tier] ?? t('plan.worked_out_by_the_plan')
}

/** The sheet behind a line: why, where from, the person's words, the original amount and rate, the step. */
export function lineSheet(c, id) {
  const { plan, s } = c
  const l = plan.alloc.lines.find((x) => x.id === id)
  if (!l) return ''
  const f = (x) => money(x, plan.cur)
  const via = l.conv?.via
  const trim = plan.suggestions.find((tx) => tx.lineId === l.id && !s.declined.includes(l.id) && !s.trims[l.id])
  return sheet({ title: lineLabel(l), lead: tinted(STEP_ICON[l.tier] ?? 'layers', STEP_COLOR[l.tier] ?? '--color-cat-1'), body: `<div class="line-hero"><p class="line-big" dir="ltr">${f(l.funded)}</p>${onCard(plan, l.id)}
  ${l.funded !== l.want ? `<p class="ah-line">${t('plan.of_a_b', { a: f(l.want), b: l.kind === 'spend' ? t('plan.you_spend_now') : t('plan.it_asks_for') })}</p>` : ''}</div>
  <div class="sh-note">${icon('sparkles', 20)}<p>${esc(why(l, c))}</p></div>
  ${onCardNote(plan, l.id)}
  <div class="label">${t('plan.where_this_number_comes_from')}</div>
  <div class="card"><div class="kv"><span>${t('plan.source')}</span><span>${l.prov ? `${esc(SOURCE[l.prov.source] ?? t('plan.you_told_me'))}${l.prov.basis ? '' : l.prov.status === 'estimate' ? t('plan.an_estimate') : l.prov.at ? t('plan.told_on', { a: dayY(l.prov.at) }) : ''}` : t('plan.worked_out_by_the_plan_2')}</span></div>
  ${l.prov?.basis ? `<div class="kv"><span>${t('est.chip')}</span><span>${esc(estBasis(l.prov.basis))}</span></div><div class="row">${realAmount(c, l)}</div>` : ''}
  ${l.prov?.quote ? `<div class="kv"><span>${t('plan.your_words')}</span><span dir="auto">“${esc(l.prov.quote)}”</span></div>` : ''}
  ${l.prov?.firstQuote && l.prov.firstQuote !== l.prov.quote ? `<div class="kv"><span>${t('plan.what_you_said_first')}</span><span dir="auto">“${esc(l.prov.firstQuote)}”</span></div>` : ''}
  ${via ? `<div class="kv"><span>${t('plan.original_amount')}</span><span>${esc(said(l.conv.orig))}</span></div><div class="kv"><span>${t('plan.rate_used')}</span><span>${via.kind === 'fx' ? `1 ${esc(l.conv.orig.cur)} = ${via.rate} ${esc(plan.cur)}, ${dayY(via.asOf)}` : `${t('plan.a_b_a_gram_of', { a: Math.round(via.price).toLocaleString('en-US'), b: esc(plan.cur), c: ltr(esc(via.karat)), d: dayY(via.asOf), e: via.sideKnown ? '' : t('plan.one_price_for_buying_and') })}`}</span></div><p class="fine">${t('plan.source_of_the_rate_a', { a: esc(via.src) })}</p>` : ''}
  ${via?.kind === 'gold' && plan.n.goldNote ? `<p class="fine" data-gold-note="1">${esc(eng(plan.n.goldNote.strings, plan.n.goldNote.text))}</p>` : ''}
  <div class="kv"><span>${t('plan.step_of_the_plan')}</span><span>${esc(STEP[l.tier] ?? t('plan.the_plan'))}</span></div></div>
  ${trim ? `<div class="card"><b class="card-b">${t('plan.a_trim_you_could_accept')}</b><div class="meta">${t('plan.trim_this_by_a_a', { a: f(trim.by), b: esc(reachText(trim, f)) })}</div><div class="row">${btn(t('plan.accept_this_trim'), 'trimYes', { id: l.id }, { cls: 'tiny' })}${btn(t('plan.not_now'), 'trimNo', { id: l.id }, { cls: 'tiny' })}</div></div>` : ''}`, footer: btn(t('plan.close'), 'sheetClose', {}, { cls: 'primary' }) })
}

/** The sheet behind a step total: what the step is, and the lines in it. */
export function stepSheet(c, step) {
  const { plan } = c
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const lines = a.lines.filter((l) => l.tier === step && l.funded > 0)
  const total = step === 'free' ? a.free : step === 'held' ? a.undistributed : lines.reduce((tx, l) => tx + l.funded, 0)
  if (!['free', 'held'].includes(step) && !STEP[step]) return ''
  const name = ['free', 'held'].includes(step) ? t(`plan.seg_${step}`) : STEP[step]
  const why = ['free', 'held'].includes(step) ? t(`plan.seg_${step}_why`) : esc(STEP_WHY[step])
  const color = step === 'held' ? '--color-brand-amber' : STEP_COLOR[step] ?? '--color-cat-1'
  // SegmentPage's block card: the tile, the name, the figure and its share; the info line; the block's lines.
  const row = (l) => `<div class="ledger-row">${tinted(STEP_ICON[l.tier] ?? 'layers', STEP_COLOR[l.tier] ?? '--color-cat-1')}<span class="lr-t"><span class="lr-name">${esc(lineLabel(l))}${onCard(c.plan, l.id)}</span></span><span class="lr-fig"><span class="lr-amt">${f(l.funded)}</span>${l.funded < l.want ? `<span class="lr-of">${t('plan.of_a', { a: f(l.want) })}</span>` : ''}</span></div>`
  const body = `<div class="seg-card"><div class="seg-top">${tinted(STEP_ICON[step] ?? 'layers', color, 'lr-tile lg')}<p class="seg-name">${esc(name)}</p></div>
    <div class="seg-fig"><div class="seg-figl"><span class="seg-cap">${t('app.seg.planned')}</span><span class="seg-big" dir="ltr">${f(total)}</span></div><span class="seg-of">${t('app.share', { p: ltr(`${Math.round((100 * total) / (a.income || 1))}%`) })}</span></div>
    <p class="seg-info">${icon('info', 16)}<span>${why}</span></p></div>
  ${step === 'starter' || step === 'reserve' ? learningNote(c.s, 'net', t('learn.net_line'), t('learn.net_why')) : ''}
  ${lines.length ? `<div class="rows">${lines.map(row).join('')}</div>` : ''}`
  return sheet({ title: name, body, footer: btn(t('plan.close'), 'sheetClose', {}, { cls: 'primary' }) })
}

/** An outlook row that opens the sheet of the plan line behind it, or a plain row when there is no such line. */
function rowTo(c, line, inner) {
  return line ? tap(inner, 'sheet', { id: `line:${line.id}` }, { cls: 'kv tap-kv', controls: c.s.sheet === `line:${line.id}` ? 'open' : 'shut' }) : `<div class="kv">${inner}</div>`
}

/** Which debt gets the extra payment and why, in the proposed order (D44): legal risk, then the highest rate. */
function extraNote(plan, f) {
  const l = plan.alloc.lines.find((x) => x.kind === 'debt_extra' && x.funded > 0)
  const d = l && plan.n.debts.find((x) => x.id === l.ref)
  if (!d) return ''
  const why = plan.alloc.strategy === 'snowball' ? t('plan.extra_why_small') : d.legalRisk ? t('plan.extra_why_legal') : d.aprUnknown ? t('plan.extra_why_unknown') : t('plan.extra_why_rate', { a: ltr(`${d.effApr}%`) })
  return `<p class="fine" data-extra="${esc(d.id)}">${t('plan.extra_goes', { a: esc(labelText(d.label)), b: f(l.funded), c: why })}</p>`
}

/** The plan's way to the three screens behind it: who is paid first (when money is short), the suggested trims, and what
 * later prices would change. Each shows only when it has something to say; each is a row like a fold, going there. */
function moreRows(c) {
  const { plan, s } = c
  const a = plan.alloc
  const row = (to, title, sub) => tap(`<span><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="chev" aria-hidden="true">${icon('next', 16)}</span>`, 'go', { to }, { cls: 'tap fold-b' })
  const ranked = a.rankNeeded || (a.ranked && a.ranked.length)
  const offered = plan.suggestions.filter((tx) => !s.declined.includes(tx.lineId) && !s.trims[tx.lineId])
  // The later prices are worked out only in the app mockup (where there is no step list to reach that screen from).
  const moved = s.mode === 'app' ? pricesFor(s).effects.filter((e) => e.change !== 0) : []
  return `${ranked ? row('rank', t('state.when_money_is_short'), t(a.rankNeeded ? 'plan.rank_row_open' : 'plan.rank_row_done')) : ''}${offered.length ? row('trims', t('state.suggested_trims'), t('plan.trims_row_sub', { n: offered.length })) : ''}${moved.length ? row('prices', t('state.prices_updated'), t('plan.prices_row_sub', { n: moved.length })) : ''}`
}

export function sPlan(c) {
  const { plan, s } = c
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const q = plan.quality
  const h = headline(plan)
  const stepSum = (tx) => a.parts.filter((p) => p.tier === tx).reduce((x, p) => x + p.funded, 0)
  const groups = {}
  for (const l of a.lines) if (l.want > 0) (groups[l.group] ??= []).push(l)
  const next = h.next === 'rank' ? btn(t('plan.choose_who_is_paid_first'), 'go', { to: 'rank' }, { cls: 'tiny' }) : h.next === 'questions' ? btn(t('plan.answer_it'), 'go', { to: 'questions' }, { cls: 'tiny' }) : h.next === 'income' ? btn(t('plan.add_an_income'), 'go', { to: 'questions' }, { cls: 'tiny' }) : h.next === 'dates' ? btn(t('plan.see_the_dates'), 'go', { to: 'dates' }, { cls: 'tiny' }) : h.next === 'trims' && (plan.suggestions.length || h.living) ? btn(t('plan.see_what_would_help'), 'go', { to: 'trims' }, { cls: 'tiny' }) : ''
  const r = plan.reserve
  const lineOf = (id) => a.lines.find((l) => l.id === id)
  const when = (x, d) => (x === 0 ? t('word.reached') : x === null || !d ? t('plan.not_within_three_years_at') : `${t('plan.a_in_b', { a: dayY(d), b: plural(x, t('word.month')) })}`)
  const debts = plan.debts.perDebt.filter((d) => d.balance === null || d.balance > 0)
  const two = debts.filter((d) => d.kind !== 'installment').length > 1 && plan.debts.extra > 0
  const sharpen = q.estimates.length || plan.questions.length
  const sens = sensitivityOf(s)
  const share = (x) => t('app.share', { p: ltr(`${Math.round((100 * x) / (a.income || 1))}%`) })
  const fold = (id, title, summary, body) => `${tap(`<span><b>${esc(title)}</b><small>${esc(summary)}</small></span><span class="chev" aria-hidden="true">${icon(s.fold.includes(id) ? 'chevron-down' : 'next', 16)}</span>`, 'fold', { id }, { cls: 'tap fold-b', controls: s.fold.includes(id) ? 'open' : 'shut' })}${s.fold.includes(id) ? `<div class="fold-body">${body}</div>` : ''}`
  // A debt to family or friends that gets less than it asks while everything else is covered: said in one sentence.
  const waiting = a.lines.filter((l) => l.kind === 'debt_flex' && l.funded < l.want)
  const trimHelps = plan.suggestions.some((tx) => tx.buys.some((b) => b.tier === 'goals'))
  const waitNote = waiting.length ? `<div class="card note-line"><p class="meta">${waiting.map((l) => t(l.funded ? 'plan.wait_some' : 'plan.wait_note', { name: esc(labelText(String(l.label).replace(/^Repay /, ''))), a: f(l.funded), b: f(l.want) })).join(' ')}${trimHelps ? t('plan.a_trim_would_start_it') : ''}</p>${trimHelps ? btn(t('plan.see_the_trims'), 'go', { to: 'trims' }, { cls: 'ghost tiny' }) : ''}</div>` : ''
  const cleared = debts.filter((d) => d.date).map((d) => d.date).sort()
  const diff = two ? plan.debts.snowball.totalInterest - plan.debts.avalanche.totalInterest : 0
  const order = two ? (diff === 0 ? `${t('plan.highest_rate_first_or_smallest', { a: f(plan.debts.avalanche.totalInterest) })}` : `${t('plan.highest_rate_first_a_interest', { a: f(plan.debts.avalanche.totalInterest), b: f(plan.debts.snowball.totalInterest), c: plural(plan.debts.snowball.firstWinMonths, t('word.month')), d: f(Math.abs(diff)), e: diff > 0 ? t('word.more') : t('word.less') })}`) : ''
  const whatIf = (x) => (x.mode === 'shortfall' ? `what you must pay would be ${f(x.shortfall)} more than comes in` : `everything you must pay is still covered${x.reduced.length ? `${t('plan.a_less', { a: plural(x.reduced.length, t('plan.other_step_gets'), t('plan.other_steps_get')) })}` : ''}`) + (x.debtChange ? `${t('plan.you_would_owe_a_more', { a: f(x.debtChange) })}` : '')
  const nLines = Object.values(groups).reduce((tx, ls) => tx + ls.length, 0)
  // D44: the proposed order, beside the other one, when there is more than one debt.
  const proposed = debts.length > 1 ? (plan.debts.proposedOrder ?? []).map((id) => debts.find((d) => d.id === id)?.label).filter(Boolean) : []
  // D45: what went on cards this month and is not paid yet, beside the month's spending.
  const charged = plan.charged?.notPaid > 0 ? `<div class="kv charged" data-charged="${plan.charged.notPaid}"><span>${t('card.charged')}</span><span class="num">${f(plan.charged.notPaid)}</span></div>` : ''
  if (plan.verdict?.empty) return `<div class="pf-head"><h2 class="pf-title" tabindex="-1">${t('plan.your_plan')}</h2></div>
  <div class="banner warn review" data-reveal="1"><b>${t('plan.no_income_is_known_yet')}</b></div>
  <div class="bnote" role="note">\u0002<p>${t('plan.add_an_income_to_see')}</p></div>
  <div class="pf-foot">${btn(t('plan.add_an_income'), 'go', { to: 'questions' }, { cls: 'primary' })}</div>`
  return `${s.confetti && s.approved ? confetti() : ''}${s.approved ? `<div class="banner good" data-approved="1"><b>${t('plan.approved')}</b><span>${t('plan.approved_tour')}</span></div>` : ''}${s.snap === 'later' ? `<div class="banner good"><b>${t('plan.this_version_uses_the_prices', { a: dayY(LATER_PRICES.asOf) })}</b><span>${t('plan.made_when_you_tapped_make')}</span></div>` : ''}
  <div class="pf-head"><h2 class="pf-title" tabindex="-1">${t('plan.your_plan')}</h2></div>
  ${plan.meta.intent ? `<p class="fine" data-intent="${plan.meta.intent}">${t('plan.built_for', { a: t(`budget.${plan.meta.intent}`) })}${plan.meta.intentGoal ? ` ${t('plan.goal_first', { a: esc(plan.goals.find((g) => g.id === plan.meta.intentGoal)?.label ?? '') })}` : ''}</p>` : ''}
  ${notPlaced(c)}
  ${heroBand({ label: t('plan.hero_label'), chip: t(`plan.hero_chip_${plan.status}`), big: f(a.income), unit: t('plan.hero_unit'), parts: stepParts(plan), cells: [{ label: t('plan.hero_must'), value: f(mustOf(plan)) }, { label: leftOf(plan) < 0 ? t('plan.hero_short') : t('plan.hero_left'), value: f(Math.abs(leftOf(plan))) }, { label: t('plan.hero_free'), value: f(a.free) }] })}
  <div class="banner ${h.tone} review"><b>${esc(h.title)}</b>${h.text ? `<span>${esc(h.text)}</span>` : ''}
    <small class="micro">${t('plan.where_your_a_goes_this', { a: f(a.income) })}</small>${stackedBar(c)}${legend(c)}
    ${next ? `<div class="row">${next}</div>` : ''}${btn(t('ask.open'), 'askOpen', {}, { cls: 'ghost tiny link', controls: s.sheet === 'ask' ? 'open' : 'shut' })}</div>
  ${waitNote}
  <div class="bnote" role="note">\u0002<p><b>${esc(LEVEL[q.level][0])}</b> ${esc(LEVEL[q.level][1])}</p></div>
  ${charged}
  ${extraNote(plan, f)}
  ${movesOf(plan).length ? `<div class="label">${t('plan.next_moves')}</div><ol class="moves">${movesOf(plan).map((m) => `<li class="move-row" data-move-date="${m.date}" data-move-amount="${m.amount}">${icon('calendar', 16)}<span><b>${esc(dayY(m.date))}</b> ${esc(t(`plan.move_${m.kind}`, { label: labelText(m.label), amount: f(m.amount) }))}</span></li>`).join('')}</ol>` : ''}
  <div class="rows">${Object.keys(STEP).map((tx) => (stepSum(tx) > 0 ? ledgerRow({ ic: STEP_ICON[tx] ?? 'layers', color: STEP_COLOR[tx], nameHtml: esc(STEP[tx]), sub: esc(share(stepSum(tx))), amount: f(stepSum(tx)), type: 'sheet', params: { id: `step:${tx}` }, controls: s.sheet === `step:${tx}` ? 'open' : 'shut' }) : '')).join('')}
  ${a.undistributed ? ledgerRow({ ic: STEP_ICON.held, color: '--color-brand-amber', nameHtml: t('plan.kept_aside_until_you_choose'), sub: esc(share(a.undistributed)), amount: f(a.undistributed), type: 'sheet', params: { id: 'step:held' }, controls: s.sheet === 'step:held' ? 'open' : 'shut' }) : ''}
  ${a.free ? ledgerRow({ ic: STEP_ICON.free, color: '--color-cat-1', nameHtml: t('plan.money_left_over_with_no'), sub: esc(share(a.free)), amount: f(a.free), type: 'sheet', params: { id: 'step:free' }, controls: s.sheet === 'step:free' ? 'open' : 'shut' }) : `<div class="line total"><span>${t('plan.money_left_over_with_no')}</span><span class="num">${f(a.free)}</span></div>`}</div>
  <div class="row">${btn(t('plan.change_something'), 'go', { to: 'questions' }, { cls: 'ghost' })}${s.approved ? '' : btn(t('plan.see_the_pay_dates'), 'go', { to: 'dates' }, { cls: 'ghost' })}</div>
  <div class="label">${t('plan.the_details')}</div>
  ${fold('lines', t('plan.every_line_by_kind'), `${t('plan.a_tap_one_to_see', { a: plural(nLines, t('word.line')) })}`, Object.entries(groups).map(([g, ls]) => `<div class="sublabel">${esc(GROUP_LABEL[g] ?? t('plan.other'))}</div><div class="rows">${ls.map((l) => `${ledgerRow({ ic: STEP_ICON[l.tier] ?? 'layers', color: STEP_COLOR[l.tier] ?? '--color-cat-1', nameHtml: `${esc(lineLabel(l))} ${sourceChip(l)}${onCard(plan, l.id)}${l.conv?.via ? chip(l.conv.via.kind === 'gold' ? t('plan.in_gold') : t('plan.in_cur', { a: l.conv.orig.cur })) : ''}${l.assumedMonthly ? chip(t('plan.each_month'), 'warn') : ''}${estBasisLine(l)}`, amount: f(l.funded), of: l.funded < l.want ? t('plan.of_a', { a: f(l.want) }) : '', type: 'sheet', params: { id: `line:${l.id}` }, controls: s.sheet === `line:${l.id}` ? 'open' : 'shut' })}${realAmount(c, l)}`).join('')}</div>`).join(''))}
  ${fold('net', t('plan.when_your_safety_net_is'), r.starterMonths === 0 ? t('plan.a_first_safety_net_is') : t('plan.first_net_when', { a: when(r.starterMonths, r.starterDate) }), `<div class="kv"><span>${t('plan.you_hold')}</span><span>${f(r.now)}${q.wellbeing.shock.weeksCovered > 0 ? `${t('plan.about_a_of_what_you', { a: plural(q.wellbeing.shock.weeksCovered, t('word.week')) })}` : ''}</span></div>
    ${r.locked ? `<div class="kv"><span>${t('plan.locked_until_a_date')}</span><span>${f(r.locked)}</span></div>` : ''}
    ${rowTo(c, lineOf('reserve.starter'), `<span>${t('plan.a_first_safety_net_of', { a: f(r.starterTarget) })}</span><span>${when(r.starterMonths, r.starterDate)}</span>`)}${rowTo(c, lineOf('reserve.full'), `<span>${t('plan.a_fuller_one_of_a', { a: f(r.fullTarget), b: plural(r.months, t('word.month')) })}</span><span>${when(r.fullMonths, r.fullDate)}</span>`)}`)}
  ${debts.length ? fold('debts', t('plan.when_each_debt_is_cleared'), cleared.length ? `${t('plan.a_the_last_date_shown', { a: plural(debts.length, t('word.debt')), b: dayY(cleared[cleared.length - 1]) })}` : plural(debts.length, t('word.debt')), `${debts.map((d) => rowTo(c, a.lines.find((l) => l.ref === d.id && l.want > 0), `<span>${esc(d.label)}<small>${d.conv?.via ? ` ${t('plan.a_about', { a: esc(said(d.orig)) })}` : ''} ${d.balance === null ? t('plan.amount_not_known') : f(d.balance)}${d.legalRisk ? t('plan.legal_risk') : ''}</small></span><span>${d.late ? `${t('plan.expected_back_by_a_b', { a: dayY(d.expectedBy), b: d.date ? t('plan.cleared_by', { a: dayY(d.date) }) : t('plan.not_cleared_within_three_years') })}` : d.paymentUnknown ? t('plan.payment_needed') : d.balanceUnknown ? t('plan.amount_owed_needed') : d.never ? (d.monthly ? t('plan.the_payment_does_not_cover_2') : t('plan.no_room_yet')) : `${d.date ? t('plan.cleared_by', { a: dayY(d.date) }) : d.months ? t('plan.cleared_in', { a: plural(d.months, t('word.month')) }) : t('plan.not_cleared_within_three_years')}${d.interest ? `${t('plan.a_interest', { a: f(d.interest) })}` : ''}`}</span>`)).join('')}${proposed.length ? `<div class="meta" data-proposed="1">${esc(t('plan.proposed_order', { a: proposed.map(labelText).join(', ') }))}</div>` : ''}${order ? `<div class="meta">${esc(order)}</div>` : ''}`) : ''}
  ${plan.cards?.length ? fold('cards', t('card.your_cards'), plan.cards.map((k) => `${k.label}: ${k.mode === 'full' ? t('card.full_short') : t('card.carry_short')}`).join(', '), cardsBody(c)) : ''}
  ${plan.goals.length ? fold('goals', t('plan.when_each_goal_is_reached'), plural(plan.goals.length, t('word.goal')), plan.goals.map((g) => rowTo(c, a.lines.find((l) => l.kind === 'goal' && l.ref === g.id), `<span>${esc(g.label)}<small> ${t('plan.needs_a_a_month', { a: f(g.needed) })}</small></span><span>${g.past ? t('plan.the_date_has_passed') : g.onTime ? `${t('plan.on_time_a', { a: dayY(g.date) })}` : g.date ? `${g.deadline ? t('plan.after_your_date') : ''}${dayY(g.date)}` : g.funded === 0 ? t('plan.no_room_this_month') : t('plan.after_three_years')}</span>`)).join('')) : ''}
  ${plan.sinking.length && s.fold.includes('bills') ? learningNote(s, 'bills', t('learn.bills_line'), t('learn.bills_why')) : ''}${plan.sinking.length ? fold('bills', t('plan.bills_with_a_date'), `${plural(plan.sinking.length, t('word.bill'))}${plan.sinking.some((x) => x.shortAtDue > 0) ? t('plan.one_or_more_short_on') : t('plan.each_ready_on_the_day')}`, plan.sinking.map((x) => rowTo(c, a.lines.find((l) => l.kind === 'known' && l.ref === x.id), `<span>${esc(labelText(x.label))}<small> ${t('plan.a_due_b', { a: f(x.amount), b: dayY(x.due) })}</small>${fillBar(x.amount ? (x.saved ?? 0) / x.amount : 0, t('plan.bill_saved', { a: f(x.saved ?? 0) }), t('plan.bill_pace', { a: f(x.pace ?? x.steady ?? 0) }))}</span><span>${x.past ? t('plan.the_date_has_passed_was') : x.shortAtDue > 0 ? t('plan.short_on_the_day', { a: f(x.shortAtDue) }) : t('plan.ready_on_the_day')}</span>`)).join('')) : ''}
  ${plan.freeing.length ? fold('free', t('plan.money_that_frees_up_later'), `${t('plan.a_a_month_from_b', { a: f(plan.freeing[0].amount), b: dayY(plan.freeing[0].date) })}${plan.freeing.length > 1 ? t('plan.and_more') : ''}`, plan.freeing.map((x) => `<div class="kv"><span>${esc(x.label)}</span><span>${t('plan.a_a_month_from_b', { a: f(x.amount), b: dayY(x.date) })}</span></div>`).join('')) : ''}
  ${sens.length ? fold('whatif', t('plan.if_income_or_prices_move'), `${engPlain(sens[0].label)}: ${sens[0].mode === 'shortfall' ? t('plan.short_word') : t('plan.still_covered')}`, sens.map((x, i) => tap(`<span>${esc(engPlain(x.label))}</span><span>${esc(whatIf(x))}</span>`, 'sheet', { id: `whatif:${i}` }, { cls: 'kv tap-kv', controls: s.sheet === `whatif:${i}` ? 'open' : 'shut' })).join('')) : ''}
  ${moreRows(c)}
  ${sharpen ? fold('sharpen', t('plan.what_would_make_this_plan'), `${plural(plan.questions.length, t('plan.open_question'))}${q.estimates.length ? `, ${plural(q.estimates.length, t('word.estimate'))}` : ''}`, `${q.estimates.map((e) => `<div class="kv"><span>${t('plan.a_is_an_estimate', { a: esc(e.label) })}</span><span>${t('plan.your_own_figure_would_replace')}</span></div>`).join('')}${plan.questions.slice(0, 3).map((x) => `<div class="kv"><span>${esc(askText(x))}</span><span>${x.critical ? t('word.needed') : t('word.open')}</span></div>`).join('')}${plan.questions.length ? `<div class="row">${btn(t('plan.answer_them'), 'go', { to: 'questions' }, { cls: 'ghost tiny' })}</div>` : ''}`) : ''}
  <p class="fine">${t('plan.figures_are_for_planning_buddgy', { a: dayY(c.snap.asOf) })}</p>
  <div class="pf-foot">${s.approved ? btn(t('plan.see_the_pay_dates'), 'go', { to: 'dates' }, { cls: 'primary' }) : btn(t('plan.use_this_plan'), 'sheet', { id: 'activate' }, { cls: 'primary', controls: s.sheet === 'activate' ? 'open' : 'shut' })}</div>`
}

/** The sheet behind a what-if row: which steps would get less. */
export function whatIfSheet(c, i) {
  const x = sensitivityOf(c.s)[Number(i)]
  if (!x) return ''
  const f = (v) => money(v, c.plan.cur)
  return sheet({ title: engPlain(x.label), body: `<p class="lead">${x.mode === 'shortfall' ? `${t('plan.what_you_must_pay_would', { a: f(x.shortfall) })}` : t('plan.everything_you_must_pay_would')}</p>
  ${x.reduced.length ? `<div class="label">${t('plan.these_would_get_less')}</div>${x.reduced.map((tx) => `<div class="kv"><span>${esc(STEP[tx] ?? t('plan.a_step_of_the_plan'))}</span><span></span></div>`).join('')}` : `<p class="fine">${t('plan.html_no_step_would_get_less')}</p>`}
  ${x.debtChange ? `<p class="fine">${t('plan.you_would_owe_a_more_2', { a: f(x.debtChange) })}</p>` : ''}`, footer: btn(t('plan.close'), 'sheetClose', {}, { cls: 'primary' }) })
}

export function sDates(c) {
  const { plan } = c
  const cf = plan.cashflow
  const f = (x) => money(x, plan.cur)
  const noIncome = plan.alloc.income === 0
  return `<h2 tabindex="-1">${t('plan.pay_date_by_pay_date')}</h2>
  <p class="lead">${t('plan.a_month_can_add_up', { a: dayY(cf.from), b: f(cf.opening) })}</p>
  ${learningNote(c.s, 'paydates', t('learn.paydates_line'), t('learn.paydates_why'))}
  ${cf.firstGapDate ? `<div class="banner warn"><b>${t('plan.cash_runs_short_on_a', { a: dayY(cf.firstGapDate) })}</b><span>${t('plan.a_short_at_the_lowest', { a: f(cf.timingGap) })}</span></div>` : ''}
  ${cf.lean ? `<div class="banner warn" data-lean="1"><b>${esc(eng(cf.lean.strings, cf.lean.text))}</b></div>` : ''}
  ${noIncome || (!cf.firstGapDate && cf.runsOutOn) ? `<div class="banner warn"><b>${cf.runsOutOn ? `${t('plan.at_this_pace_the_money', { a: dayY(cf.runsOutOn) })}` : t('plan.no_income_is_known_yet')}</b><span>${noIncome ? t('plan.add_an_income_to_see') : t('plan.that_is_if_nothing_is')}</span></div>` : ''}
  ${cf.periods.slice(0, 8).map((p) => `<div class="card ${p === lowest(cf) ? 'lowest' : ''}">${p === lowest(cf) ? `<span class="chip warn">${t('plan.lowest_point')}</span>` : ''}<div class="top"><b>${t('plan.a_to_b', { a: day(p.start), b: day(p.end) })}</b><span class="num">${p.income ? `+${f(p.income)}` : t('plan.no_pay')}</span></div>
    ${p.due.length ? `<div class="sublabel">${t('plan.due')}</div><div class="rows">${p.due.map((d) => `<div class="ledger-row">${tinted('calendar-days', '--color-cat-4')}<span class="lr-t"><span class="lr-name">${esc(labelText(d.label))}</span><span class="lr-sub">${day(d.date)}${d.dueAssumed ? ` · ${t('plan.day_assumed')}` : ''}${d.short ? ` · ${t('plan.due_short')}` : ''}</span></span><span class="lr-fig"><span class="lr-amt">${f(d.amount)}</span></span></div>`).join('')}</div>` : ''}
    ${(p.maturities ?? []).map((m) => `<div class="kv"><span>${t('plan.a_can_be_taken_out', { a: esc(m.label) })}</span><span>+${f(m.amount)}</span></div>`).join('')}
    ${(p.repayments ?? []).map((m) => `<div class="kv" data-repaid="1"><span>${esc(t('plan.paid_back', { a: labelText(m.label.replace(/ paid back$/, '')) }))}</span><span>+${f(m.amount)}</span></div>`).join('')}
    ${p.undatedIncome ? `<p class="fine">${t('plan.html_this_pay_has_no_fixed')}</p>` : ''}
    <div class="kv stack"><span>${t('plan.everyday_spending')}</span><span>${t('plan.a_a_day_for_b', { a: f(p.perDay), b: plural(p.days, t('word.day')) })}</span></div>
    ${p.transfer || p.deferred ? `<div class="kv"><span>${t('plan.move_to_savings_and_goals')}</span><span>${p.transfer ? f(p.transfer) : t('plan.nothing_now')}${p.deferred ? `${t('plan.a_waits_for_a_later', { a: f(p.deferred) })}` : ''}</span></div>` : ''}
    ${p.holdForNext ? `<div class="kv hold"><span>${t('plan.hold_back_for_bills_due')}</span><span>${f(p.holdForNext)}</span></div>` : ''}
    <div class="kv"><span>${t('plan.left_at_the_end')}</span><span class="${p.endBalance < 0 ? 'neg' : ''}">${p.endBalance < 0 ? t('plan.short_amount', { a: f(-p.endBalance) }) : f(p.endBalance)}</span></div></div>`).join('')}
  ${cf.payouts.length ? `<div class="card">${cf.payouts.map((p) => `<div class="kv"><span>${esc(labelText(p.label))}</span><span>${t('plan.a_on_b_goes_straight', { a: f(p.amount), b: dayY(p.date) })}</span></div>`).join('')}</div>` : ''}
  <div class="row">${btn(t('plan.back_to_the_plan'), 'go', { to: 'plan' }, { cls: 'primary' })}</div>`
}

// The engine's effect names (pricesUpdated) are lookup keys here, not words shown.
const EFFECT = () => ({ 'income planned on': t('plan.what_comes_in_in_a'), shortfall: t('plan.short_this_month'), 'not assigned': t('plan.money_left_over') })
const effectLabel = (w) => {
  const fixed = EFFECT()[String(w).toLowerCase()]
  if (fixed) return fixed
  const m = String(w).match(/^(.+): (owed|target|amount)$/)
  return m ? `${labelText(m[1])}${t({ owed: 'plan.what_you_owe', target: 'plan.what_it_costs', amount: 'plan.the_amount' }[m[2]])}` : labelText(w)
}

export function sPrices(c) {
  const { s, plan } = c
  const u = pricesFor(s)
  const f = (x) => money(x, plan.cur)
  const material = u.effects.filter((e) => e.change !== 0)
  const infl = u.inflation
  return `<h2 tabindex="-1">${t('plan.prices_updated_on_a', { a: dayY(u.date) })}</h2>
  <p class="lead">${t('plan.your_plan_was_made_with', { a: dayY(SNAPSHOT.asOf) })}</p>
  ${learningNote(s, 'prices', t('learn.prices_line'), t('learn.prices_why'))}
  ${material.length ? `<div class="label">${t('plan.what_changes_in_your_plan')}</div><div class="card">${material.map((e) => `<div class="kv"><span>${esc(effectLabel(e.what))}</span><span>${f(e.before)} → ${f(e.after)}</span></div>`).join('')}</div>` : `<div class="card"><p class="fine">${t('plan.html_nothing_in_your_plan_depends')}</p></div>`}
  ${material.length && plan.n.goldNote ? `<p class="fine" data-gold-note="1">${esc(eng(plan.n.goldNote.strings, plan.n.goldNote.text))}</p>` : ''}
  ${u.replanPrompt && infl ? `<div class="banner warn"><b>${t('plan.prices_are_rising_faster_than')}</b><span>${t('plan.the_latest_reading_is_a', { a: pct(infl.latest), b: pct(infl.low), c: pct(infl.high) })}</span></div>` : ''}
  <p class="fine">${t('plan.these_later_prices_are_invented')}</p>
  <div class="row">${s.snap === 'later' ? btn(t('plan.go_back_to_the_earlier'), 'pricesOld', {}, { cls: 'primary' }) : btn(t('plan.make_a_new_version_with'), 'pricesNew', {}, { cls: 'primary' })}${btn(t('plan.keep_this_version'), 'go', { to: 'plan' }, { cls: 'ghost' })}</div>`
}


/** Ask Buddgy: questions the plan can answer, answered only from the plan's own numbers. */
export function askSheet(c) {
  const { s } = c
  const plan = fullPlan(s)
  const topics = topicsFor(plan)
  const ans = s.ask.topic ? explain(plan, c.profile, s.ask.topic) : null
  // The few that matter first, then the rest by kind; a kind with many questions (one per line of the plan) shows four
  // and "Show all".
  const kindOf = (id) => (id.startsWith('line:') ? 'lines' : /^(debts\.when|debt:)/.test(id) ? 'debts' : /^(card:|paidby:)/.test(id) ? 'cards' : id.startsWith('fx:') ? 'rates' : 'plan')
  const row = (x) => tap(`<span>${esc(engPlain(x.ask))}</span>${icon('next', 16, 2, 'pr-chev')}`, 'askTopic', { id: x.id }, { cls: 'line tap' })
  const list = ['plan', 'debts', 'cards', 'lines', 'rates'].map((g) => {
    const xs = topics.filter((x) => kindOf(x.id) === g)
    if (!xs.length) return ''
    const all = s.fold.includes(`ask:${g}`)
    const shown = all ? xs : xs.slice(0, 4)
    return `<div class="sublabel">${t(`ask.g.${g}`)}</div><div class="rows">${shown.map(row).join('')}</div>${xs.length > 4 ? `<div class="quiet-row">${btn(all ? t('ask.show_less') : t('ask.show_all', { n: xs.length }), 'fold', { id: `ask:${g}` }, { cls: 'quiet', controls: all ? 'open' : 'shut' })}</div>` : ''}`
  }).join('')
  return sheet({ title: t('ask.title'), sub: t('ask.honest'), body: `
  ${ans ? `<div class="card answer"><b>${esc(engPlain(ans.title))}</b>${ans.paragraphs.map((p, i) => `<p>${esc(eng(ans.paragraphKeys?.[i], p))}</p>`).join('')}</div><div class="row">${btn(t('ask.other'), 'askBack', {}, { cls: 'ghost tiny' })}</div>`
  : `${field({ id: 'f-ask', label: t('ask.type'), type: 'askText', value: s.ask.text, mode: 'text' })}
  ${s.ask.miss ? `<p class="fine">${t('ask.miss')}</p>` : ''}${list}`}`, footer: btn(t('common.close'), 'sheetClose', {}, { cls: 'primary' }) })
}

/** The period of the dated ledger with the lowest balance at its end: the day a beginner should see coming. */
const lowest = (cf) => cf.periods.slice(0, 8).reduce((m, p) => (!m || p.endBalance < m.endBalance ? p : m), null)

/** "Your next three moves", taken from the dated ledger: what to pay, what to move on pay day, what to keep back. */
export function movesOf(plan) {
  const out = []
  for (const p of plan.cashflow.periods) {
    for (const d of p.due) out.push({ kind: 'pay', date: d.date, amount: d.amount, label: d.label })
    if (p.transfer > 0) out.push({ kind: 'move', date: p.start, amount: p.transfer, label: '' })
    if (p.holdForNext > 0) out.push({ kind: 'hold', date: p.start, amount: p.holdForNext, label: '' })
    if (out.length >= 3) break
  }
  return out.filter((m) => m.amount > 0).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)).slice(0, 3)
}

/** BudgetHero's SplitBar legend: each step's colour, name and share. */
function legend(c) {
  const a = c.plan.alloc
  return `<div class="legend">${stepParts(c.plan).map((p) => `<span class="lg-i"><span class="lg-dot" style="background:var(${p.color})"></span><span class="lg-t">${esc(STEP[p.tier] ?? '')}</span><b class="lg-p">${ltr(`${Math.round((100 * p.amount) / (a.income || 1))}%`)}</b></span>`).join('')}</div>`
}

/** ActivateSheet (budget/sheets/ActivateSheet.tsx): the plan against what is active now (nothing yet: this is the first
 * plan), what changes, and Make active / Cancel. Make active approves the plan. */
export function activateSheet(c) {
  const { plan } = c
  const a = plan.alloc
  const sum = (tiers) => a.parts.filter((p) => tiers.includes(p.tier)).reduce((x, p) => x + p.funded, 0)
  const pct = (x) => ltr(`${Math.round((100 * x) / (a.income || 1))}%`)
  const row = (label, now, next) => `<div class="act-row"><p class="act-l">${esc(label)}</p><div class="act-vals"><span class="act-v">${now}</span>${icon('arrow-right', 16, 2, 'pr-chev rtl:rotate-180')}<span class="act-v new">${next}</span></div></div>`
  const name = c.s.intent ? t('app.plan_of', { a: t(`budget.${c.s.intent}`) }) : t('app.plan_fresh')
  const body = `<div class="act-card"><div class="act-head"><span>${t('app.act.active_now')}</span><span></span><span>${esc(name)}</span></div>
  ${row(t('app.act.savings_rate'), '—', pct(sum(['starter', 'reserve', 'goals', 'longterm'])))}${row(t('app.act.everyday'), '—', money(sum(['living']), plan.cur))}${row(t('app.act.extra'), '—', money(a.lines.filter((l) => l.kind === 'debt_extra').reduce((x, l) => x + l.funded, 0), plan.cur))}</div>
  <div class="act-note">${icon('calendar-days', 16)}<div><b>${t('app.act.note_title')}</b><p>${t('app.act.note_body', { m: t('app.act.month') })}</p></div></div>
  <p class="act-hint">${t('app.act.hint')}</p>`
  return sheet({ title: t('app.act.title', { name }), body, footer: `${btn(t('app.act.confirm'), 'usePlan', {}, { cls: 'primary' })}${btn(t('app.act.cancel'), 'sheetClose', {}, { cls: 'outline-block' })}` })
}

/** "Where your money goes": one stacked bar of the month, a segment per step, each opening the step's sheet. */
export function stackedBar(c) {
  const { plan, s } = c
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const segs = [...stepParts(plan).map((p) => ({ id: p.tier, amount: p.amount, color: p.color, label: STEP[p.tier] })),
    ...(a.undistributed ? [{ id: 'held', amount: a.undistributed, color: '--color-brand-amber', label: t('plan.seg_held') }] : []),
    ...(a.free ? [{ id: 'free', amount: a.free, color: '--color-brand-sunken', label: t('plan.seg_free') }] : [])]
  const total = Math.max(1, segs.reduce((x, y) => x + y.amount, 0))
  // The bar is a picture of the month (segments are too thin to be targets); the rows under it open the same sheets.
  return `<div class="stack" role="img" aria-label="${esc(`${t('plan.where_your_a_goes_this', { a: f(a.income) })}: ${segs.map((g) => `${g.label} ${f(g.amount)}`).join(', ')}`)}">${segs.map((g) => `<span class="seg-part${g.id === 'free' ? ' free' : ''}" data-amount="${g.amount}" style="inline-size:${(g.amount / total) * 100}%;background:var(${g.color})"></span>`).join('')}</div>`
}