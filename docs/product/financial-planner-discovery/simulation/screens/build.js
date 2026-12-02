// Screens 8 to 11 and 16: the first picture, questions one at a time, ranking what is owed, suggested trims, and
// building the plan by hand from the category library.
import { esc, btn, tap, choice, field, chip, dragRow } from '../ui.js'
import { helper } from './tester.js'
import { LEVEL, STATUS, STEP, money, plural, dayY, describe, headline, GROUP_LABEL, said, reachText, t, eng, engPlain, labelText, lineLabel, ltr, isArabic, askText } from '../copy.js'
import { queueOf, personaAnswer, rankOrder, manualPlan, LIBRARY, leftOf, compute } from '../model.js'
import { questionForm, curPicker } from './fields.js'
import { capsule, learningNote, stepParts, icon, pickerRow } from './kit.js'
import { onCard, notPlaced } from './cards.js'
import { CATS } from '../engine/catalog.js'

const banner = (h, extra = '') => `<div class="banner ${h.tone}"><b>${esc(h.title)}</b>${h.text ? `<span>${esc(h.text)}</span>` : ''}${extra}</div>`

/** What the money rests on, as words and amounts. No bar and no score (document 11, section 6). */
function restsOn(c) {
  const o = c.plan.quality.outgo
  const f = (x) => money(x, c.plan.cur)
  if (!o.total) return `<p class="fine">${t('build.html_no_costs_entered_yet_so')}</p>`
  const share = (x) => (x === 0 ? t('word.none') : x === o.total ? t('build.all_of_it') : `${t('build.about_a_in_every', { a: Math.max(1, Math.round((x / o.total) * 100)) })}`)
  const row = (label, x, note) => `<div class="kv"><span>${label}${note ? `<small> ${note}</small>` : ''}</span><span>${f(x)}<small> · ${share(x)}</small></span></div>`
  return `<div class="card">${row(t('build.seen_in_your_transactions'), o.observed, t('build.not_connected_yet'))}${row(t('build.you_confirmed'), o.confirmed)}${row(t('build.you_said_roughly'), o.stated)}${row(t('build.estimated'), o.estimate)}</div>`
}

export function sPicture(c) {
  const { s, plan, persona } = c
  const q = plan.quality
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const must = a.parts.filter((p) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((tx, p) => tx + p.want, 0)
  const sum = plan.questionSummary ?? { needed: 0, sharpen: 0 }
  return `${s.welcome ? `<div class="banner good"><b>${t('build.welcome_back_a', { a: esc(s.name) })}</b><span>${t('build.everything_you_told_me_is')}</span></div>` : ''}
  <h2 tabindex="-1">${t('build.knows_title')}</h2>
  ${notPlaced(c)}
  ${a.income ? capsule({ left: leftOf(plan), cur: plan.cur, fmt: money, parts: stepParts(plan), move: s.move }) : ''}
  ${learningNote(s, 'first', t('learn.first_line'), t('learn.first_why'))}
  ${a.income ? `<div class="card"><div class="kv"><span>${t('build.what_comes_in_in_a')}</span><span>${f(a.income)}</span></div>
    <div class="kv"><span>${t('build.what_you_must_pay')}</span><span>${f(must)}</span></div>
    <div class="kv"><span>${a.income - must < 0 ? t('build.short_by') : t('build.what_is_left_after_that')}</span><span class="${a.income - must < 0 ? 'neg' : ''}">${f(Math.abs(a.income - must))}</span></div></div>`
  : banner(headline(plan))}
  <div class="label">${t('build.parts_of_money')}</div>
  <div class="level"><b>${esc(LEVEL[q.level][0])}</b><span>${esc(LEVEL[q.level][1])}</span></div>
  ${q.checklist.map((d) => `<div class="line"><span>${['confirmed', 'nothing'].includes(d.status) ? `<span class="done-tick${s.toast?.part === d.label ? ' pop' : ''}">${icon('check', 14)}</span>` : ''}${esc(engPlain(d.label))}</span>${chip(...STATUS[d.status])}</div>`).join('')}
  <div class="label">${t('build.what_the_money_in_your')}</div>${restsOn(c)}
  <div class="row">${sum.needed ? btn(sum.needed === 1 ? t('build.answer_quick_question') : `${t('build.answer_a_quick_questions', { a: sum.needed })}`, 'go', { to: 'questions' }, { cls: 'primary' }) : btn(t('build.see_my_plan'), 'go', { to: 'plan' }, { cls: 'primary' })}</div>
  ${sum.sharpen ? `<div class="row"><p class="fine grow">${t('build.a_more_would_make_it', { a: sum.sharpen })}</p>${sum.needed ? '' : btn(t('build.answer_them_now'), 'go', { to: 'questions' }, { cls: 'ghost tiny' })}</div>` : ''}
  <div class="row">${sum.needed ? btn(t('build.see_my_plan_now'), 'go', { to: 'plan' }, { cls: 'ghost' }) : ''}${persona.narrative && s.told ? btn(t('build.what_i_told_you'), 'go', { to: 'words' }, { cls: 'ghost' }) : ''}${btn(t('build.build_it_myself_instead'), 'go', { to: 'manual' }, { cls: 'ghost' })}</div>`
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
  const undo = last && last.by !== 'fixed' ? btn(t('build.change_my_last_answer'), 'qUndo', {}, { cls: 'ghost' }) : ''
  const skipped = plan.questions.filter((x) => s.skip[x.id])
  const pr = progress(c)
  const build = (primary) => btn(t('build.build_my_plan_now'), 'go', { to: plan.alloc.rankNeeded ? 'rank' : 'plan' }, { cls: primary ? 'primary' : 'ghost' })
  if (!q) {
    return `<h2 tabindex="-1">${plan.questions.length ? t('build.nothing_more_to_ask_right') : t('build.nothing_left_to_ask')}</h2>
    <p class="lead">${plan.questions.length ? `${t('build.a_open_because_you_said', { a: plural(skipped.length, t('build.question_stays'), t('build.questions_stay')) })}` : t('build.every_part_of_your_picture')}</p>
    ${skipped.map((x) => `<div class="line"><span>${esc(askText(x))}</span>${chip(String(s.skip[x.id]).startsWith('later') ? t('build.later') : t('build.not_sure'), x.critical ? 'warn' : '')}</div>`).join('')}
    <div class="row">${btn(t('build.build_my_plan'), 'go', { to: plan.alloc.rankNeeded ? 'rank' : 'plan' }, { cls: 'primary' })}${skipped.length ? btn(t('build.ask_me_those_again'), 'qAgain', {}, { cls: 'ghost' }) : ''}${undo}</div>`
  }
  const mine = personaAnswer(persona, s, q.id)
  const fe = s.formErr[q.id]
  const anyNeeded = pr.needed > 0
  const hasNone = q.fields?.some((f) => f.kind === 'choice' && f.options.some((o) => /^none/i.test(o)))
  const looksOff = q.id.startsWith('plausible:')
  // Questions come in groups by part of life, each opened with one line.
  let run = 0
  while (run < queue.length && queue[run].domain === q.domain) run++
  const partRaw = plan.quality.checklist.find((r) => r.id === q.domain)?.label
  const part = partRaw ? (isArabic() ? engPlain(partRaw) : partRaw.toLowerCase()) : t('questions.part_other').toLowerCase()
  const opener = run > 1 ? t('questions.opener_many', { n: run, part }) : t('questions.opener_one', { part })
  const note = /^(debt\.apr|debt\.rate|debt\.flat|savings\.rate)/.test(q.id) ? learningNote(s, 'costly', t('learn.costly_line'), t('learn.costly_why'))
    : q.id.startsWith('gameya.payout') ? learningNote(s, 'circle', t('learn.circle_line'), t('learn.circle_why')) : ''
  return `${plan.alloc.income ? capsule({ left: leftOf(plan), cur: plan.cur, fmt: money, parts: stepParts(plan), move: s.move }) : ''}
  <p class="step-note">${q.critical ? t('questions.needed_progress', { n: Math.min(pr.done + 1, pr.total), total: pr.total }) : t('questions.optional_progress')}${!q.critical && pr.sharpen > 1 ? ` ${t('build.a_left', { a: pr.sharpen })}` : ''}</p>
  <p class="opener">${esc(opener)}</p>
  <h2 tabindex="-1">${esc(askText(q))}</h2>
  <p class="lead">${esc(eng(q.strings?.why, q.why))}</p>
  ${note}
  ${looksOff && q.reference ? `<p class="fine">${t('build.households_like_yours_usually_spend', { a: esc(q.reference.low.cur), b: q.reference.low.amt.toLocaleString('en-US'), c: q.reference.high.amt.toLocaleString('en-US'), d: esc(q.reference.src.split(':')[0]), e: dayY(q.reference.asOf) })}</p>` : ''}
  ${refused && lastResult.q === q.id ? `<div class="banner warn"><b>${t('build.that_answer_could_not_be')}</b><span>${t('build.try_another_answer_or_not')}</span></div>` : ''}
  ${q.id === 'debts.rank' ? `<div class="row">${btn(t('build.choose_the_order_on_its'), 'go', { to: 'rank' }, { cls: 'ghost' })}</div>` : ''}
  <div class="card form">${questionForm(q, s.form[q.id], fe?.errors ?? [], s)}
    ${fe?.reason ? `<small class="err">${esc(t(fe.reason))}</small>` : ''}
    <div class="row">${btn(t('build.save_my_answer'), 'fSave', { id: q.id }, { cls: anyNeeded || mine ? 'primary' : 'ghost' })}${looksOff ? btn(t('build.yes_it_is_right'), 'qKeep', { id: q.id }, { cls: 'ghost' }) : ''}${q.id.startsWith('fix:') ? btn(t('build.leave_it_out_of_the'), 'qRemove', { id: q.id }, { cls: 'ghost' }) : ''}</div></div>
  ${mine && s.mode === 'app' ? helper(t('helper.answer', { a: persona.name }), 'qPersona', { id: q.id }) : ''}
  ${mine && s.mode !== 'app' ? `<div class="card sim"><div class="label">${t('build.simulation_a_s_own_answer', { a: esc(persona.name) })}</div><div class="meta">${mine.facts.filter((x) => x.domain !== 'answered').length ? mine.facts.filter((x) => x.domain !== 'answered').map((x) => esc(describe(x, { cheques: plan.n.market.legalRisk }))).join('<br>') : t('build.none')}</div>${btn(`${t('build.answer_as_a', { a: persona.name })}`, 'qPersona', { id: q.id }, { cls: 'ghost' })}</div>` : ''}
  <div class="pick">${hasNone ? '' : btn(t('build.none_2'), 'qNone', { id: q.id }, { cls: 'pill' })}${btn(t('build.not_sure'), 'qUnsure', { id: q.id }, { cls: 'pill' })}${btn(t('build.later'), 'qLater', { id: q.id }, { cls: 'pill' })}</div>
  <p class="fine">${q.id === 'debts.rank' ? t('build.none_and_not_sure_keep') : q.id.startsWith('card:') ? t('build.none_leaves_it_out_nothing') : t('build.none_means_it_does_not')}</p>
  ${left ? `<p class="fine">${t('build.a_after_this', { a: plural(left, t('build.more_question')) })}</p>` : `<p class="fine">${t('build.html_this_is_the_last_open')}</p>`}
  <div class="row">${anyNeeded ? '' : build(!mine)}${undo}</div>`
}

export function sRank(c) {
  const { s, plan } = c
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const needs = a.parts.filter((p) => p.tier === 'needs' || p.tier === 'known')
  const line = (p) => a.lines.find((l) => l.id === (p.kind === 'spend' || p.kind === 'known' ? p.ref : p.id))
  const needRows = needs.map((p) => `<div class="kv"><span>${esc(line(p) ? lineLabel(line(p)) : t('build.a_need'))}</span><span>${p.funded >= p.want ? `${f(p.funded)} <small>${t('build.covered')}</small>` : `${t('build.a_of_b', { a: f(p.funded), b: f(p.want) })} <small>${t('build.not_fully_covered')}</small>`}</span></div>`).join('')
  const order = rankOrder(c, s)
  const owed = order.map((id) => a.owed.find((o) => o.id === id)).filter(Boolean)
  const fundedOf = (o) => a.parts.find((p) => p.tier === 'owed' && p.id === o.part)?.funded ?? 0
  const needed = a.rankNeeded || (a.ranked && a.ranked.length)
  const rows = owed.map((o, i) => dragRow(`<div class="top"><span class="grip" aria-hidden="true">${icon('grip', 18)}</span><b>${ltr(i + 1)}. ${esc(labelText(o.label))}</b><span class="num">${s.debtOrder || !a.rankNeeded ? `${f(fundedOf(o))}<small> ${t('build.of_a', { a: f(o.want) })}</small>` : f(o.want)}</span></div>
    ${o.legalRisk ? `<div class="row">${chip(t('build.legal_risk'), 'warn')}</div><p class="fine">${t('build.marked_and_shown_first_as')}</p>` : ''}
    <div class="row">${i > 0 ? btn(t('build.move_up'), 'rankUp', { id: o.id }, { cls: 'tiny', label: `${t('build.move_a_up', { a: labelText(o.label) })}` }) : ''}${i < owed.length - 1 ? btn(t('build.move_down'), 'rankDown', { id: o.id }, { cls: 'tiny', label: `${t('build.move_a_down', { a: labelText(o.label) })}` }) : ''}</div>`, o.id, i)).join('')
  if (!needed) {
    return `<h2 tabindex="-1">${t('build.when_money_is_short')}</h2>
    <p class="lead">${t('build.a_if_money_gets_short', { a: a.owed.length ? t('build.this_month_there_is_enough') : t('build.you_do_not_owe_anything') })}</p>
    ${needRows ? `<div class="label">${t('build.what_you_need_to_live')}</div><div class="card">${needRows}</div>` : ''}
    <div class="row">${btn(t('build.continue'), 'go', { to: plan.suggestions.length ? 'trims' : 'plan' }, { cls: 'primary' })}</div>`
  }
  return `<h2 tabindex="-1">${t('build.which_would_you_pay_first')}</h2>
  <p class="lead">${t('build.what_you_must_pay_this', { a: f(a.undistributed + owed.reduce((tx, o) => tx + fundedOf(o), 0)) })}</p>
  <div class="label">${t('build.what_you_need_to_live')}</div><div class="card">${needRows || `<p class="fine">${t('build.html_no_needs_entered_yet')}</p>`}</div>
  <div class="label" id="owed-label">${t('build.everything_else_you_owe_in')}</div><ol class="rank-list" aria-labelledby="owed-label">${rows}</ol>
  ${a.rankNeeded ? `<p class="fine">${t('build.until_you_choose_a_is', { a: f(a.undistributed) })}</p>` : `<p class="fine">${t('build.done_the_plan_pays_in', { a: a.firstMissed ? ` ${t('build.the_first_payment_that_cannot', { a: esc(labelText(a.firstMissed)) })}` : '' })}</p>`}
  <div class="row">${a.rankNeeded ? btn(t('build.use_this_order'), 'rankUse', {}, { cls: 'primary' }) : btn(t('build.continue'), 'go', { to: plan.suggestions.length ? 'trims' : 'plan' }, { cls: 'primary' })}</div>`
}

/** What a trim buys, seen: the month's split now and with this trim (compute stands on the same profile). */
function trimBars(c, tx) {
  const after = compute({ ...c.s, trims: { ...c.s.trims, [tx.lineId]: tx.by } }).plan
  const bar = (plan) => `<div class="bandbar mini">${stepParts(plan).map((p) => `<span style="inline-size:${Math.max(2, Math.round(p.share * 100))}%;background:var(${p.color})"></span>`).join('')}</div>`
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
  ${offered.map((tx) => `<div class="card"><b>${t('build.trim_a_by_b_a', { a: esc(isArabic() ? labelText(tx.label) : labelText(tx.label).toLowerCase()), b: f(tx.by) })}</b>
    <div class="meta">${tx.buys.length ? `${t('build.that_goes_to_a', { a: tx.buys.map((b) => `${esc(STEP[b.tier]?.toLowerCase() ?? b.label)} (${f(b.amount)})`).join(', ') })}` : t('build.it_frees_money_with_no')} ${reach(tx)}</div>
    ${trimBars(c, tx)}
    <div class="row">${btn(t('build.accept_this_trim'), 'trimYes', { id: tx.lineId }, { cls: 'tiny' })}${btn(t('build.no_thank_you'), 'trimNo', { id: tx.lineId }, { cls: 'tiny' })}</div></div>`).join('')}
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
    ${s.man.open === g.g ? `<div class="pick">${g.cats.map((x) => btn(`+ ${labelText(x.label)}`, 'manAdd', { id: x.cat }, { cls: 'pill' })).join('')}</div>` : ''}</div>`).join('')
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
  ${s.man.lines.length ? `<div class="label">${t('build.lines_you_added')}</div>${s.man.lines.map((l) => `<div class="card">${field({ id: `f-man-${l.id}`, label: `${t('build.a_b_each_month_c', { a: l.label, b: l.custom ? ` ${t('build.in_a', { a: l.custom })}` : '', c: l.cur ?? c.start.planCur })}`, type: 'manAmt', params: { id: l.id }, value: l.amt || '', err: err(`man:${l.id}`) })}${curPicker(s, `man|${l.id}`, l.cur ?? c.start.planCur)}${paidWith(`sp.man.${l.id}`)}${btn(t('build.remove'), 'manDel', { id: l.id }, { cls: 'ghost tiny' })}</div>`).join('')}` : ''}
  <div class="label">${t('build.add_a_line')}</div>${lib}
  <div class="card"><b>${t('build.something_not_in_the_list')}</b>${field({ id: 'f-cname', label: t('build.what_is_it_called'), type: 'customName', value: s.man.cname, mode: 'text' })}
    <div class="fld"><span>${t('build.which_group_does_it_belong')}</span><div class="pick">${LIBRARY.map((g) => choice(engPlain(g.label), 'customGroup', { id: g.g }, s.man.cgroup === g.g)).join('')}</div></div>
    ${s.man.cname.trim() && s.man.cgroup ? btn(t('build.add_this_line'), 'customAdd', {}, { cls: 'tiny' }) : `<p class="fine">${t('build.html_give_it_a_name_and')}</p>`}</div>
  <p class="fine">${t('build.a_line_of_your_own')}</p>
  <div class="row">${btn(t('build.use_this_plan'), 'usePlan', {}, { cls: 'primary' })}</div>`
}
