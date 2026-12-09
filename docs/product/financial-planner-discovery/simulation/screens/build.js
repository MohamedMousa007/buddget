// The builder after the questions (the question flow is screens/question.js): ranking what is owed, suggested trims,
// and Build it yourself (Blank) from the category library.
import { esc, btn, tap, choice, field, chip, dragRow } from '../ui.js'
import { STEP, money, plural, dayY, headline, reachText, t, engPlain, labelText, lineLabel, ltr, isArabic } from '../copy.js'
import { rankOrder, LIBRARY, leftOf, compute } from '../model.js'
import { curRow } from './fields.js'
import { capsule, learningNote, stepParts, icon, pickerRow, say, tinted } from './kit.js'
import { onCard } from './cards.js'
import { CATS } from '../engine/catalog.js'

const banner = (h, extra = '') => `<div class="banner ${h.tone}"><b>${esc(h.title)}</b>${h.text ? `<span>${esc(h.text)}</span>` : ''}${extra}</div>`

export function sRank(c) {
  const { s, plan } = c
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const needs = a.parts.filter((p) => p.tier === 'needs' || p.tier === 'known')
  const line = (p) => a.lines.find((l) => l.id === (p.kind === 'spend' || p.kind === 'known' ? p.ref : p.id))
  const needRows = needs.map((p) => `<div class="kv"><span>${esc(line(p) ? lineLabel(line(p)) : t('build.a_need'))}</span><span>${p.funded >= p.want || line(p)?.onCard ? `${f(p.funded)} <small>${t('build.covered')}</small>` : `${t('build.a_of_b', { a: f(p.funded), b: f(p.want) })} <small>${t('build.not_fully_covered')}</small>`}</span></div>`).join('')
  const order = rankOrder(c, s)
  const owed = order.map((id) => a.owed.find((o) => o.id === id)).filter(Boolean)
  const fundedOf = (o) => a.parts.find((p) => p.tier === 'owed' && p.id === o.part)?.funded ?? 0
  const needed = a.rankNeeded || (a.ranked && a.ranked.length)
  const unranked = plan.debts.perDebt.filter((d) => (d.balance === null || d.balance > 0) && !owed.some((o) => o.id === d.id))
  const rows = owed.map((o, i) => dragRow(`<div class="rank-row"><span class="grip" aria-hidden="true">${icon('grip', 18)}</span>${tinted('landmark', '--color-cat-3')}<span class="lr-t"><span class="lr-name">${ltr(i + 1)}. ${esc(labelText(o.label))}</span>${o.legalRisk ? `<span class="lr-sub">${chip(t('build.legal_risk'), 'warn')}</span>` : ''}</span><span class="lr-fig"><span class="lr-amt">${s.debtOrder || !a.rankNeeded ? f(fundedOf(o)) : f(o.want)}</span>${s.debtOrder || !a.rankNeeded ? `<span class="lr-of">${t('build.of_a', { a: f(o.want) })}</span>` : ''}</span>
    <span class="rank-moves">${i > 0 ? tap(icon('chevron-up', 20), 'rankUp', { id: o.id }, { cls: 'icon-tap mv', label: `${t('build.move_a_up', { a: labelText(o.label) })}` }) : ''}${i < owed.length - 1 ? tap(icon('chevron-down', 20), 'rankDown', { id: o.id }, { cls: 'icon-tap mv', label: `${t('build.move_a_down', { a: labelText(o.label) })}` }) : ''}</span></div>
    ${o.legalRisk ? `<p class="fine">${t('build.marked_and_shown_first_as')}</p>` : ''}`, o.id, i)).join('')
  if (!needed) {
    return `<h2 tabindex="-1">${t('build.when_money_is_short')}</h2>
    <p class="lead">${t('build.a_if_money_gets_short', { a: a.owed.length ? t('build.this_month_there_is_enough') : t('build.you_do_not_owe_anything') })}</p>
    ${needRows ? `<div class="label">${t('build.what_you_need_to_live')}</div><div class="card">${needRows}</div>` : ''}
    <div class="row">${btn(t('build.continue'), 'go', { to: plan.suggestions.length ? 'trims' : 'plan' }, { cls: 'primary' })}</div>`
  }
  return `<h2 tabindex="-1">${t('build.which_would_you_pay_first')}</h2>
  <p class="lead">${t('build.what_you_must_pay_this', { a: f(a.undistributed + owed.reduce((tx, o) => tx + fundedOf(o), 0)) })}</p>
  ${a.rankNeeded && !s.debtOrder ? `<p class="lead" data-suggested="1"><b>${t('rank.suggested')}</b> ${t('rank.suggested_why')}</p>` : ''}
  <div class="label" id="owed-label">${t('build.everything_else_you_owe_in')}</div><ol class="rank-list" aria-labelledby="owed-label">${rows}</ol>
  ${unranked.length ? `<div class="rows">${unranked.map((d) => `<div class="ledger-row">${tinted('landmark', '--color-cat-3')}<span class="lr-t"><span class="lr-name">${esc(labelText(d.label))}</span><span class="lr-sub">${t('build.not_ranked')}${d.expectedBy ? ` · ${t('rec.by', { a: dayY(d.expectedBy) })}` : ''}</span></span></div>`).join('')}</div>` : ''}
  ${tap(`<span><b>${esc(t('build.what_you_need_to_live'))}</b></span><span class="chev" aria-hidden="true">${icon(s.fold.includes('needs') ? 'chevron-down' : 'next', 16)}</span>`, 'fold', { id: 'needs' }, { cls: 'tap fold-b', controls: s.fold.includes('needs') ? 'open' : 'shut' })}${s.fold.includes('needs') ? `<div class="card">${needRows || `<p class="fine">${t('build.html_no_needs_entered_yet')}</p>`}</div>` : ''}
  ${a.rankNeeded ? `<p class="fine">${t('build.until_you_choose_a_is', { a: f(a.undistributed) })}</p>` : `<p class="fine">${t('build.done_the_plan_pays_in', { a: a.firstMissed ? ` ${t('build.the_first_payment_that_cannot', { a: esc(labelText(a.firstMissed)) })}` : '' })}</p>`}
  <div class="row">${a.rankNeeded ? btn(t('build.use_this_order'), 'rankUse', {}, { cls: 'primary' }) : btn(t('build.continue'), 'go', { to: plan.suggestions.length ? 'trims' : 'plan' }, { cls: 'primary' })}</div>`
}

/** What a trim buys, seen: the month's split now and with this trim (compute stands on the same profile). */
function trimBars(c, tx) {
  const after = compute({ ...c.s, trims: { ...c.s.trims, [tx.lineId]: tx.by } }).plan
  const bar = (plan) => `<div class="bandbar mini">${stepParts(plan).map((p) => `<span class="band-seg" style="inline-size:${Math.max(2, Math.round(p.share * 100))}%;background:var(${p.color})"></span>`).join('')}</div>`
  return `<div class="trim-bars"><small>${t('trims.now')}</small>${bar(c.plan)}<small>${t('trims.with_trim')}</small>${bar(after)}</div>`
}

export function sTrims(c) {
  const { s, plan } = c
  const f = (x) => money(x, plan.cur)
  const offered = plan.suggestions.filter((tx) => !s.declined.includes(tx.lineId) && !s.trims[tx.lineId])
  const chosen = Object.entries(s.trims).map(([id, by]) => ({ id, by, label: plan.alloc.lines.find((l) => l.id === id)?.label ?? t('build.a_line') }))
  const reach = (tx) => esc(reachText(tx, f))
  const scen = plan.scenarios.map((x) => tap(`<b>${esc(t(`scenario.${x.scenario}`))}</b><small>${x.trims ? t('trims.amount', { a: f(x.trims) }) : t('build.no_trims')}${x.mode === 'shortfall' ? t('trims.short', { a: f(x.shortfall) }) : x.free ? `${t('build.a_left_over', { a: f(x.free) })}` : ''}</small>`, 'scenario', { id: x.scenario }, { cls: `scen-b ${x.scenario === plan.meta.scenario ? 'on' : ''}`, pressed: x.scenario === plan.meta.scenario })).join('')
  return `<h2 tabindex="-1">${t('build.suggested_trims')}</h2>
  <p class="lead">${t('build.nothing_you_spend_is_changed')}</p>
  ${plan.suggestions.length ? learningNote(s, 'trims', t('learn.trims_line'), t('learn.trims_why')) : ''}
  ${offered.map((tx) => `<div class="prop-card"><div class="prop-row"><p class="prop-t"><b>${t('build.trim_a_by_b_a', { a: esc(isArabic() ? labelText(tx.label) : labelText(tx.label).toLowerCase()), b: f(tx.by) })}</b> ${tx.buys.length ? `${t('build.that_goes_to_a', { a: tx.buys.map((b) => `${esc(STEP[b.tier]?.toLowerCase() ?? b.label)} (${f(b.amount)})`).join(', ') })}` : t('build.it_frees_money_with_no')} ${reach(tx)}</p>${btn(t('build.accept_this_trim'), 'trimYes', { id: tx.lineId }, { cls: 'apply' })}</div>
    ${trimBars(c, tx)}
    <div class="row">${btn(t('build.no_thank_you'), 'trimNo', { id: tx.lineId }, { cls: 'ghost tiny' })}</div></div>`).join('')}
  ${!offered.length ? `<p class="fine">${plan.suggestions.length || chosen.length ? t('build.no_more_trims_on_offer') : t('build.every_step_of_your_plan')}</p>` : ''}
  ${chosen.length ? `<div class="label">${t('build.trims_you_accepted')}</div>${chosen.map((tx) => `<div class="line"><span>${t('build.a_b_less_a_month', { a: esc(tx.label), b: f(tx.by) })}</span>${btn(t('build.undo'), 'trimUndo', { id: tx.id }, { cls: 'tiny' })}</div>`).join('')}` : ''}
  ${s.declined.length ? `<p class="fine">${t('build.a_declined', { a: plural(s.declined.length, t('word.trim')) })}</p>${s.declined.map((id) => btn(`${t('build.offer_a_again', { a: plan.alloc.lines.find((l) => l.id === id)?.label ?? t('word.it') })}`, 'trimUndo', { id }, { cls: 'ghost tiny' })).join('')}` : ''}
  <div class="label">${t('build.three_ways_to_run_this')}</div><div class="scen">${scen}</div>
  <div class="row">${btn(t('build.see_my_plan'), 'go', { to: 'plan' }, { cls: 'primary' })}</div>`
}

export function sManual(c) {
  const { s, plan, profile } = c
  const f = (x) => money(x, plan.cur)
  const a = plan.alloc
  const planned = a.lines.filter((l) => ['spend', 'known', 'debt_min', 'commitment'].includes(l.kind)).reduce((tx, l) => tx + l.want, 0)
  const lib = LIBRARY.map((g) => `<div class="card lib">${tap(`<b>${esc(engPlain(g.label))}</b><small>${plural(g.cats.length, t('word.kind'))}</small>`, 'manGroup', { id: g.g }, { cls: 'tap row-b', controls: s.man.open === g.g ? 'open' : 'shut' })}
    ${s.man.open === g.g ? `<div class="pick lib-chips">${g.cats.map((x) => btn(`+ ${labelText(x.label)}`, 'manAdd', { id: x.cat }, { cls: 'pill' })).join('')}</div>` : ''}</div>`).join('')
  // Everything already saved, from the words, the answers and onboarding: the same records the guided plan uses.
  const held = [...(profile.spend ?? []), ...(profile.irregular ?? [])].filter((x) => !String(x.id).startsWith('sp.man.') && x.value?.amt !== undefined)
  const err = (k) => (s.err?.key === k ? t(s.err.text) : null)
  // What a line is paid with (D40), only when there is a credit card to choose: cash or account, or the card.
  const credit = (profile.cards ?? []).filter((k) => k.type === 'credit')
  const paidWith = (id) => (credit.length ? pickerRow(t('man.paid_with'), credit.find((k) => k.id === (id in s.man.paid ? s.man.paid[id] : (profile.spend ?? []).find((x) => x.id === id)?.paidBy))?.label ?? t('man.cash_or_account'), `paidwith|man|${id}`, { icon: 'wallet' }) : '')
  return `<h2 tabindex="-1">${t('build.build_it_yourself')}</h2>
  <p class="lead">${t('build.your_plan_so_far_line')}</p>
  ${a.income ? capsule({ left: leftOf(plan), cur: plan.cur, fmt: money, parts: stepParts(plan), move: s.move }) : ''}
  ${banner(headline(plan))}
  <div class="card"><div class="kv"><span>${t('build.comes_in')}</span><span>${f(a.income)}</span></div><div class="kv"><span>${t('build.you_have_planned')}</span><span>${f(planned)}</span></div><div class="kv"><span>${a.income - planned < 0 ? t('build.more_than_comes_in_by') : t('build.left_over')}</span><span class="${a.income - planned < 0 ? 'neg' : ''}">${f(Math.abs(a.income - planned))}</span></div></div>
  ${held.length ? `<div class="label">${t('build.already_in_your_plan')}</div>${held.map((x) => `${field({ id: `f-held-${x.id}`, label: `${x.label ?? labelText(CATS[x.cat]?.label) ?? t('build.a_cost')} (${x.value.cur}${x.due ? `${t('build.due_a', { a: dayY(x.due) })}` : x.cadence?.type === 'annual' ? t('build.each_year') : t('build.each_month')})`, type: 'manEdit', params: { id: x.id }, value: x.value.amt, err: err(`edit:${x.id}`) })}${onCard(plan, x.id)}${(profile.spend ?? []).includes(x) ? paidWith(x.id) : ''}`).join('')}` : `<p class="fine">${t('build.html_nothing_is_in_your_plan')}</p>`}
  ${s.man.lines.length ? `<div class="label">${t('build.lines_you_added')}</div>${s.man.lines.map((l) => `<div class="card">${field({ id: `f-man-${l.id}`, label: `${t('build.a_b_each_month_c', { a: l.label, b: l.custom ? ` ${t('build.in_a', { a: l.custom })}` : '', c: l.cur ?? c.start.planCur })}`, type: 'manAmt', params: { id: l.id }, value: l.amt || '', err: err(`man:${l.id}`) })}${curRow(`man|${l.id}`, l.cur ?? c.start.planCur)}${paidWith(`sp.man.${l.id}`)}${btn(t('build.remove'), 'manDel', { id: l.id }, { cls: 'ghost tiny' })}</div>`).join('')}` : ''}
  <div class="label">${t('build.add_a_line')}</div>${lib}
  <div class="card"><b class="card-b">${t('build.something_not_in_the_list')}</b>${field({ id: 'f-cname', label: t('build.what_is_it_called'), type: 'customName', value: s.man.cname, mode: 'text' })}
    <div class="fld"><span class="fld-l">${t('build.which_group_does_it_belong')}</span><div class="pick">${LIBRARY.map((g) => choice(engPlain(g.label), 'customGroup', { id: g.g }, s.man.cgroup === g.g)).join('')}</div></div>
    ${s.man.cname.trim() && s.man.cgroup ? btn(t('build.add_this_line'), 'customAdd', {}, { cls: 'tiny' }) : `<p class="fine">${t('build.html_give_it_a_name_and')}</p>`}</div>
  <p class="fine">${t('build.a_line_of_your_own')}</p>
  <div class="row">${s.approved ? btn(t('build.see_my_plan'), 'go', { to: 'plan' }, { cls: 'primary' }) : btn(t('build.use_this_plan'), 'sheet', { id: 'activate' }, { cls: 'primary', controls: s.sheet === 'activate' ? 'open' : 'shut' })}</div>`
}
