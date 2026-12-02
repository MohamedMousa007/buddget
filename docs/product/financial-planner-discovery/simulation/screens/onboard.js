// Screens 1 to 5: who you are, how you want to tell me, money in, where it lives, the big fixed things.
import { esc, btn, tap, choice, field, chip } from '../ui.js'
import { DAYS, MONTHS_LONG, day, dayY, weekday, ord, money, plural, said, schedule, t, isArabic, EN, AR_RUN, END } from '../copy.js'
import { AT, addDays } from '../model.js'
import { curPicker } from './fields.js'
import { countryName, curName, packOf, packDate } from '../places.js'
import { pickerRow, segmented, tiles, learningNote } from './kit.js'
import { cardSummary } from './cards.js'

const errFor = (s, key) => (s.err?.key === key ? t(s.err.text) : null)

export function sYou(c) {
  const { s, start, persona, plan } = c
  const here = start.country
  const mk = plan.n.market
  // Held in part (Saudi Arabia: inflation yes, saving rates and gold no): say which parts use the person's own numbers.
  const pack = packOf(here) === 'held' && mk?.values?.inflation && mk.noLocalRates && mk.noLocalGold ? 'partial' : packOf(here)
  const words = s.how === 'voice' || s.how === 'typed'
  const ways = [['voice', t('onboard.talk_to_me'), 'mic'], ['typed', t('onboard.type_it_out'), 'keyboard'], ['ask', t('onboard.just_ask_me'), 'chat']]
  return `<h2 tabindex="-1">${t('you.title')}</h2>
  <p class="lead">${persona.empty ? t('you.lead_empty') : t('you.lead_short')}</p>
  <div class="lang-toggle">${segmented(t('you.language'), [['en', `${EN}English${END}`], ['ar', `${AR_RUN}العربية${END}`]], s.lang, 'setLang', (v) => ({ id: v }))}</div>
  ${field({ id: 'f-name', label: t('you.name'), type: 'setName', value: s.name, mode: 'text', autocomplete: 'given-name' })}
  <div class="rows">${pickerRow(t('you.where'), countryName(here), 'country|you')}${pickerRow(t('you.cur'), curName(start.planCur), 'plancur|you')}</div>
  <p class="fine">${t(`you.pack.${pack}`, { country: esc(countryName(here)), date: packDate(here) ? dayY(packDate(here)) : '' })}</p>
  <div class="label">${t('you.how_label')}</div>
  ${tiles(ways.map(([id, label, ic]) => ({ id, label, icon: ic })), (o) => s.how === o.id, 'pickHow', (o) => ({ id: o.id }))}
  ${persona.narrative && s.mode !== 'app' ? `<p class="fine reviewer">${t('you.persona_chose', { name: esc(persona.name), way: ways.find((w) => w[0] === persona.narrative.mode)?.[1] ?? '' })}</p>` : ''}
  ${words ? `<div class="card consent"><b>${t('onboard.before_i_read_your_words')}</b><p class="fine">${t('onboard.to_understand_what_you_say')}</p></div>
  <div class="row">${btn(t('onboard.agree_and_continue'), 'agree', {}, { cls: 'primary' })}${btn(t('onboard.not_now_ask_me_instead'), 'askInstead', {}, { cls: 'ghost' })}</div>`
  : `<div class="row">${s.how === 'ask' ? btn(t('common.continue'), 'go', { to: 'income' }, { cls: 'primary' }) : `<p class="fine wait">${t('onboard.html_pick_one_of_the_three')}</p>`}</div>`}`
}

export function sHow(c) {
  const { s, persona } = c
  const opt = (id, title, text) => tap(`<b>${title}</b><span>${text}</span>${persona.narrative?.mode === id && s.mode !== 'app' && !persona.empty ? chip(t('how.chose_this', { name: esc(persona.name) }), 'brand') : ''}`, 'pickHow', { id }, { cls: `opt ${s.how === id ? 'on' : ''}`, pressed: s.how === id })
  const words = s.how === 'voice' || s.how === 'typed'
  return `<h2 tabindex="-1">${t('onboard.how_would_you_like_to')}</h2>
  <p class="lead">${s.name.trim() ? t('onboard.thanks_a_whichever_is_easiest', { a: esc(s.name) }) : t('onboard.whichever_is_easiest')}</p>
  ${opt('voice', t('onboard.talk_to_me'), t('onboard.say_it_in_your_own'))}${opt('typed', t('onboard.type_it_out'), t('onboard.a_few_sentences_is_plenty'))}${opt('ask', t('onboard.just_ask_me'), t('onboard.short_questions_one_at_a'))}
  ${words ? `<div class="card consent"><b>${t('onboard.before_i_read_your_words')}</b><p class="fine">${t('onboard.to_understand_what_you_say')}</p></div>
  <div class="row">${btn(t('onboard.agree_and_continue'), 'agree', {}, { cls: 'primary' })}${btn(t('onboard.not_now_ask_me_instead'), 'askInstead', {}, { cls: 'ghost' })}</div>`
  : `<div class="row">${s.how === 'ask' ? btn(t('onboard.continue'), 'go', { to: 'income' }, { cls: 'primary' }) : `<p class="fine wait">${t('onboard.html_pick_one_of_the_three')}</p>`}</div>`}`
}

function perPay(i, c) {
  const n = c.plan.n.incomes.find((x) => x.id === i.id)
  if (!i.value?.cur) return said(i.value)
  if (i.cadence?.type === 'monthly') return t('income.per_month', { a: said(i.value) })
  if (i.cadence?.type === 'irregular') return t('income.typical_month', { a: said(i.value) })
  return `${t('income.each_pay', { a: said(i.value) })}${n ? `${t('onboard.about_a_a_month', { a: money(n.typical, c.plan.cur) })}` : ''}`
}

const FREQ = () => ([['weekly', t('onboard.weekly')], ['biweekly', t('onboard.every_weeks')], ['semimonthly', t('onboard.twice_a_month')], ['monthly', t('onboard.monthly')], ['irregular', t('onboard.it_varies')]])

function picker(i, c) {
  const { s } = c
  const cd = i.cadence ?? { type: 'monthly' }
  if (cd.type === 'weekly') return `<div class="sublabel">${t('onboard.which_day_are_you_paid')}</div>${segmented(t('onboard.which_day_are_you_paid'), DAYS.map((d, n) => [n, d.slice(0, 3)]), DAYS.indexOf(weekday(cd.anchor)), 'incWeekday', (n) => ({ id: i.id, n }))}`
  if (cd.type === 'biweekly') return pickerRow(t('onboard.your_next_pay_day'), `${weekday(cd.anchor)} ${dayY(cd.anchor)}`, `date|inc|${i.id}`, { icon: 'calendar' })
  if (cd.type === 'semimonthly') return `${[0, 1].map((k) => pickerRow(k ? t('onboard.second_pay_day') : t('onboard.first_pay_day'), t('onboard.the_a', { a: ord(cd.days[k]) }), `day|semi|${i.id}|${k}`)).join('')}${errFor(s, `days:${i.id}`) ? `<small class="err">${esc(errFor(s, `days:${i.id}`))}</small>` : ''}`
  if (cd.type === 'monthly') {
    const daySel = pickerRow(t('onboard.day_of_the_month_you'), t('onboard.the_a', { a: ord(cd.day ?? 1) }), `day|inc|${i.id}`)
    if (!i.byMonth) return daySel
    const low = c.plan.n.incomes.find((x) => x.id === i.id)?.lowMonths ?? []
    return `${daySel}<div class="sublabel">${t('onboard.it_changes_by_season_what')}</div>
      <div class="months">${i.byMonth.map((v, m) => field({ id: `f-m${m}-${i.id}`, label: isArabic() ? MONTHS_LONG[m] : MONTHS_LONG[m].slice(0, 3), name: t('onboard.month_income', { m: MONTHS_LONG[m] }), type: 'incMonth', params: { id: i.id, n: m }, value: v, err: errFor(s, `m${m}:${i.id}`) })).join('')}</div>
      ${low.length ? `<p class="fine">${t('onboard.the_plan_uses_your_average', { a: low.map((m) => MONTHS_LONG[m - 1]).join(', ') })}</p>` : ''}`
  }
  return `${field({ id: `f-low-${i.id}`, label: t('onboard.what_a_slow_month_brings'), type: 'incLow', params: { id: i.id }, value: i.low?.amt ?? '', hint: t('onboard.the_plan_is_built_on'), err: errFor(s, `low:${i.id}`) })}`
}

export function sIncome(c) {
  const { s, start } = c
  const acc = (id) => start.accounts?.find((a) => a.id === id)?.label
  const list = [...start.incomes, ...s.extraInc.filter((x) => !x.amt).map((x) => ({ id: x.id, label: x.label, value: { amt: 0, cur: x.cur ?? start.planCur }, cadence: x.cadence, added: true }))]
  const added = new Set(s.extraInc.map((x) => x.id))
  const card = (i) => {
    const amt = s.inc[i.id]?.amt ?? i.value?.amt ?? 0
    return `<div class="card"><div class="top"><b>${esc(i.label || (list.length === 1 ? t('onboard.your_income') : t('onboard.another_income')))}</b><span class="num">${i.value?.amt ? esc(perPay(i, c)) : t('onboard.no_amount_yet')}</span></div>
    ${c.plan.warnings.some((w) => w.id === i.id && w.code === 'no_conversion') ? `<div class="row">${chip(t('cur.left_out'), 'warn')}</div>` : ''}
    <div class="meta">${esc(schedule(i.cadence))}${i.accountId && acc(i.accountId) ? ` ${t('onboard.into_a', { a: esc(acc(i.accountId)) })}` : ''} · ${i.net === false ? t('onboard.before_deductions') : t('onboard.what_reaches_you')}</div>
    ${added.has(i.id) ? field({ id: `f-label-${i.id}`, label: t('onboard.what_is_it_called'), type: 'incLabel', params: { id: i.id }, value: s.extraInc.find((x) => x.id === i.id)?.label ?? '', mode: 'text' }) : ''}
    ${i.value?.amt !== undefined && i.value.mg === undefined ? `<div class="amount-hero">${field({ id: `f-amt-${i.id}`, label: i.cadence?.type === 'monthly' ? t('onboard.amount_each_month') : i.cadence?.type === 'irregular' ? t('onboard.a_typical_month') : t('onboard.amount_each_pay'), type: 'incAmt', params: { id: i.id }, value: amt || '', hint: i.value.cur !== start.planCur ? `${t('onboard.in_a_as_you_are', { a: i.value.cur })}` : undefined, err: errFor(s, `amt:${i.id}`) })}${curPicker(s, `inc|${i.id}`, i.value.cur)}</div>` : ''}
    <div class="sublabel">${t('onboard.how_often')}</div>${segmented(t('onboard.how_often'), FREQ(), i.cadence?.type ?? 'monthly', 'incFreq', (v) => ({ id: i.id, key: v }))}
    ${(start.accounts ?? []).length ? pickerRow(t('income.lands_in'), acc(i.accountId) ?? t('income.choose_account'), `account|inc|${i.id}`, { icon: 'wallet' }) : ''}
    ${picker(i, c)}
    ${added.has(i.id) ? `<div class="row">${btn(t('onboard.remove_this_income'), 'incRemove', { id: i.id }, { cls: 'ghost tiny' })}</div>` : ''}</div>`
  }
  return `<h2 tabindex="-1">${t('onboard.money_in')}</h2><p class="lead">${t('onboard.every_income_each_with_its')}</p>
  ${list.map(card).join('')}
  <div class="row">${btn(list.length ? t('onboard.add_another_income_a_so', { a: list.length }) : t('onboard.add_your_income'), 'incAdd', {}, { cls: 'ghost' })}</div>
  <div class="row">${btn(t('onboard.continue'), 'reveal', { key: 'day', to: 'accounts' }, { cls: 'primary' })}</div>`
}

const ROLE = () => ({ spending: t('onboard.day_to_day_money'), savings: t('onboard.savings_role'), store: t('onboard.kept_as_a_store_of') })
const TYPE = () => ({ bank: t('onboard.bank_account'), cash: t('onboard.cash'), wallet: t('onboard.mobile_wallet'), savings: t('onboard.savings_account'), certificate: t('onboard.certificate'), gold: t('onboard.gold') })

export function sAccounts(c) {
  const { s, start } = c
  const accounts = start.accounts ?? []
  const cards = start.cards ?? []
  const extraA = new Set(s.extraAcc.map((x) => x.id))
  const extraC = new Set(s.extraCards.map((x) => x.id))
  const cardRow = (k) => {
    const pc = k.type === 'credit' ? (c.plan.cards ?? []).find((x) => x.id === k.id) : null
    if (!extraC.has(k.id)) return `<div class="sub${pc ? ' stack' : ''}"><span>${esc(k.label)} · ${k.type === 'credit' ? t('onboard.credit_card') : t('onboard.debit_card')}${k.accountId ? t('onboard.on_this_account') : ''}</span>${pc ? cardSummary(c.plan, pc) : ''}</div>`
    const x = s.extraCards.find((y) => y.id === k.id)
    return `<div class="sub stack">${field({ id: `f-cl-${k.id}`, label: t('onboard.card_name'), type: 'cardLabel', params: { id: k.id }, value: x.label, mode: 'text' })}
      ${segmented(t('onboard.card_name'), [['debit', t('onboard.debit')], ['credit', t('onboard.credit')]], x.type, 'cardType', (v) => ({ id: k.id, key: v }))}
      ${pickerRow(t('onboard.which_account_is_it_on'), accounts.find((a) => a.id === x.on)?.label ?? t('onboard.it_stands_alone'), `account|card|${k.id}`, { icon: 'bank' })}
      ${btn(t('onboard.remove_this_card'), 'cardRemove', { id: k.id }, { cls: 'ghost tiny' })}</div>`
  }
  const accCard = (a) => {
    const x = s.extraAcc.find((y) => y.id === a.id)
    const locked = a.maturesOn && a.maturesOn > AT
    return `<div class="card"><div class="top"><span class="acc-name"><span class="initial" aria-hidden="true">${esc(String(a.label).slice(0, 1))}</span><b>${esc(a.label)}</b></span><span class="num">${esc(said(a.balance))}</span></div>
    <div class="meta">${esc(TYPE()[a.type] ?? t('onboard.account'))} · ${ROLE()[a.role] ?? t('word.money')}</div>
    ${locked ? `<div class="row">${chip(`${t('onboard.locked_until_a', { a: dayY(a.maturesOn) })}`, 'warn')}</div><p class="fine">${t('onboard.you_cannot_take_this_out', { a: dayY(a.maturesOn), b: a.maturityValue ? `${t('onboard.when_it_pays_a', { a: esc(said(a.maturityValue)) })}` : '' })}</p>` : ''}
    ${x ? `${field({ id: `f-al-${a.id}`, label: t('onboard.account_name'), type: 'accLabel', params: { id: a.id }, value: x.label, mode: 'text' })}
      <div class="pick">${['bank', 'cash', 'wallet', 'savings'].map((tx) => choice(TYPE()[tx], 'accType', { id: a.id, key: tx }, x.type === tx)).join('')}</div>
      ${field({ id: `f-ab-${a.id}`, label: `${t('onboard.how_much_is_in_it', { a: x.cur ?? start.planCur })}`, type: 'accBal', params: { id: a.id }, value: x.bal || '', err: errFor(s, `bal:${a.id}`) })}${curPicker(s, `acc|${a.id}`, x.cur ?? start.planCur)}
      <div class="row">${btn(t('onboard.remove_this_account'), 'accRemove', { id: a.id }, { cls: 'ghost tiny' })}</div>` : ''}
    ${cards.filter((k) => k.accountId === a.id).map(cardRow).join('')}</div>`
  }
  const alone = cards.filter((k) => !k.accountId)
  return `<h2 tabindex="-1">${accounts.length || cards.length ? t('onboard.where_your_money_lives_a', { a: plural(accounts.length, t('word.account')), b: plural(cards.length, t('word.card')) }) : t('onboard.where_your_money_lives')}</h2>
  <p class="lead">${t('onboard.add_every_place_you_keep')}</p>
  ${(c.plan.cards ?? []).length ? learningNote(s, 'cards', t('learn.cards_line'), t('learn.cards_why')) : ''}
  ${accounts.map(accCard).join('')}
  ${alone.map((k) => `<div class="card"><div class="top"><b>${esc(k.label || t('onboard.card'))}</b>${chip(t('onboard.stands_alone'))}</div>${extraC.has(k.id) ? cardRow(k) : `<div class="meta">${t('onboard.a_not_tied_to_an', { a: k.type === 'credit' ? t('onboard.credit_card_2') : t('onboard.debit_card_2') })}</div>`}</div>`).join('')}
  <div class="row">${btn(accounts.length ? t('onboard.add_another_account') : t('onboard.add_your_first_account'), 'pickOpen', { id: 'provider|acc' }, { cls: 'ghost' })}${btn(t('onboard.add_a_card'), 'cardAdd', {}, { cls: 'ghost' })}</div>
  <p class="fine">${t('onboard.only_a_name_a_type')}</p>
  <div class="row">${btn(t('onboard.continue'), 'go', { to: 'fixed' }, { cls: 'primary' })}</div>`
}

export function sFixed(c) {
  const { s, profile } = c
  const home = profile.housing?.status
  const kids = profile.household?.children?.length
  const owes = (profile.debts ?? []).length
  const homeOn = (id) => home === id || (id === 'own' && ['own_paying', 'own_paid'].includes(home))
  const answered = (q) => (profile.answered ?? []).includes(q)
  const support = s.fixed.support ?? (answered('support.family') ? 'no' : (profile.spend ?? []).some((x) => x.cat === 'family.support') ? 'yes' : null)
  const owe = s.fixed.owe ?? (owes ? 'yes' : answered('debts.any') ? 'no' : null)
  return `<h2 tabindex="-1">${t('onboard.the_big_things')}</h2><p class="lead">${t('onboard.three_short_questions_they_decide')}</p>
  <div class="card"><b>${t('onboard.where_do_you_live')}</b><div class="meta">${t('onboard.housing_is_usually_the_largest')}</div>
    ${tiles([['rent', t('onboard.i_rent'), 'house'], ['own', t('onboard.my_own_home'), 'key'], ['family', t('onboard.with_family'), 'users'], ['work', t('onboard.provided_by_work'), 'briefcase']].map(([id, label, ic]) => ({ id, label, icon: ic })), (o) => homeOn(o.id), 'home', (o) => ({ id: o.id }))}</div>
  <div class="card"><b>${t('onboard.who_depends_on_you')}</b><div class="meta">${t('onboard.children_change_what_a_household')}</div>
    ${pickerRow(t('onboard.children'), kids === undefined ? t('fields.choose_a_number') : String(kids), 'number|kids', { icon: 'users' })}
    <div class="sublabel">${t('onboard.do_you_regularly_support_parents')}</div>${segmented(t('onboard.do_you_regularly_support_parents'), [['yes', t('onboard.yes')], ['no', t('onboard.no')]], support, 'support', (v) => ({ id: v }))}</div>
  <div class="card"><b>${t('onboard.do_you_owe_money_to')}</b><div class="meta">${t('onboard.a_bank_a_card_a')}</div>
    ${segmented(t('onboard.do_you_owe_money_to'), [['yes', t('onboard.yes')], ['no', t('onboard.no')], ['later', t('onboard.tell_you_later')]], owe, 'owe', (v) => ({ id: v }))}
    ${owes ? `<p class="fine">${t('onboard.i_already_have_a_from', { a: plural(owes, t('word.debt')) })}</p>` : ''}</div>
  <p class="fine">${t('onboard.each_answer_is_saved_as')}</p>
  <div class="row">${btn(t('onboard.continue'), 'go', { to: (s.how === 'voice' || s.how === 'typed') && c.persona.narrative ? 'words' : 'picture' }, { cls: 'primary' })}</div>`
}
