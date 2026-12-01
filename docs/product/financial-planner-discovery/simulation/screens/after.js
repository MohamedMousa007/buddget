// Screen 15 (two things that keep the plan true), the leaving sheet, and the states gallery.
import { esc, btn, choice, toggle } from '../ui.js'
import { headline, money, LEVEL, t } from '../copy.js'
import { emptyPlan, mustOf } from '../model.js'
import { emptyState, confetti, heroBand, learningNote, buddgyHead } from './kit.js'

export function sKeep(c) {
  const { s } = c
  const sms = s.sms === null
    ? `<div class="card"><b>${t('after.track_bank_messages_automatically')}</b><div class="meta">${t('after.when_your_bank_or_wallet')}</div>
      <div class="kv"><span>${t('after.what_is_read')}</span><span>${t('after.bank_and_wallet_messages_only')}</span></div>
      <div class="kv"><span>${t('after.where_it_goes')}</span><span>${t('after.to_buddget_s_server_to')}</span></div>
      <div class="kv"><span>${t('after.how_long_it_is_kept')}</span><span>${t('after.the_message_for_days_then')}</span></div>
      <div class="kv"><span>${t('after.turning_it_off')}</span><span>${t('after.any_time_in_settings')}</span></div>
      <div class="row">${btn(t('after.continue'), 'smsOn', {}, { cls: 'primary' })}${btn(t('after.not_now'), 'smsOff', {}, { cls: 'ghost' })}</div>
      <p class="fine">${t('after.nothing_is_switched_on_until')}</p></div>`
    : `<div class="card"><b>${t('after.bank_messages')}</b><div class="meta" role="status">${s.sms === 'on' ? t('after.you_chose_to_continue_in') : t('after.not_now_you_can_turn')}</div>${btn(t('after.change_this_choice'), 'smsAgain', {}, { cls: 'ghost tiny' })}</div>`
  const rem = s.sms === null ? '' : !s.remindersDone
    ? `<div class="card"><b>${t('after.reminders')}</b><div class="meta">${t('after.choose_what_you_want_to')}</div>
      ${toggle(t('after.pay_day_what_to_set'), s.reminders.payday, 'remind', { id: 'payday' })}${toggle(t('after.a_bill_is_due_in'), s.reminders.bill, 'remind', { id: 'bill' })}${toggle(t('after.a_line_is_running_over'), s.reminders.over, 'remind', { id: 'over' })}
      <div class="row">${btn(t('after.continue'), 'remindDone', {}, { cls: 'primary' })}</div><p class="fine">${t('after.continue_opens_your_phone_s')}</p></div>`
    : `<div class="card"><b>${t('after.reminders')}</b><div class="meta" role="status">${Object.values(s.reminders).some(Boolean) ? `${t('after.reminders_on')} ${[['payday', t('after.pay_day')], ['bill', t('after.bills_due')], ['over', t('after.lines_running_over')]].filter(([k]) => s.reminders[k]).map(([, l]) => l).join(', ')}.` : t('after.all_off_you_can_turn')}</div></div>
      <div class="row">${btn(t('after.go_to_my_plan'), 'go', { to: 'plan' }, { cls: 'primary' })}</div>`
  return `${s.confetti ? confetti() : ''}${s.confetti ? `<div class="banner good" role="status"><b>${t('keep.accepted')}</b></div>` : ''}<h2 tabindex="-1">${t('after.two_things_that_keep_the')}</h2>
  <p class="lead">${t('after.asked_now_after_your_first')}</p>
  ${sms}${rem}`
}

export const leaveSheet = () => `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grab"></div>
  <b id="sheet-title">${t('after.your_answers_are_saved_leave')}</b>
  <p class="fine">${t('after.when_you_come_back_on')}</p>
  <div class="row">${btn(t('after.stay'), 'stay', {}, { cls: 'primary' })}${btn(t('after.leave'), 'leave', {}, { cls: 'ghost' })}</div></div>`

const VIEW_LABEL = () => ({ loading: t('after.loading'), offline: t('after.offline'), error: t('after.error_on_save'), empty: t('after.empty') })

export function sStates(c) {
  const { s, plan } = c
  const f = (x) => money(x, plan.cur)
  const pick = `<div class="pick">${Object.entries(VIEW_LABEL()).map(([id, l]) => choice(l, 'statesShow', { id }, s.view === id)).join('')}</div>`
  let body
  if (s.view === 'loading') {
    body = `${emptyState('thinking', t('state.loading_title'), t('state.loading_body'))}<div aria-busy="true"><h3>${t('after.your_plan')}</h3><div class="skel"></div><div class="skel short"></div><h3>${t('after.where_your_money_goes_this')}</h3><div class="skel"></div><div class="skel"></div><div class="skel short"></div><p class="fine" role="status">${t('after.working_out_your_plan_on')}</p></div>`
  } else if (s.view === 'offline') {
    const h = headline(plan)
    body = `${emptyState('offline', t('after.you_are_offline'), t('state.offline_body'))}<div class="banner warn" role="status"><b>${t('after.you_are_offline')}</b><span>${t('after.your_plan_and_the_questions')}</span></div>
    <h3>${t('after.your_plan')}</h3><div class="banner ${h.tone}"><b>${esc(h.title)}</b></div><div class="line total"><span>${t('after.money_left_over_with_no')}</span><span class="num">${f(plan.alloc.free)}</span></div>`
  } else if (s.view === 'error') {
    body = `<h3>${t('after.which_day_of_the_month')}</h3><div class="pick"><span class="pill on">${t('after.the_st')}</span></div>
    ${s.saved ? `<div class="banner good" role="status"><b>${t('after.saved')}</b><span>${t('after.html_your_answer_is_in_the')}</span></div><div class="row">` + btn(t('after.show_the_error_again'), 'statesShow', { id: 'error' }, { cls: 'ghost' }) + '</div>' : `<div class="banner bad" role="alert"><b>${t('after.could_not_save_try_again')}</b><span>${t('after.your_answer_is_still_here')}</span></div><div class="row">${btn(t('after.try_again'), 'retry', {}, { cls: 'primary' })}</div>`}`
  } else {
    const e = emptyPlan(s)
    const h = headline(e)
    body = `${emptyState('sleepy', t('state.empty_title'), t('state.empty_body'))}<h3>${t('after.what_buddgy_knows')}</h3><div class="level"><b>${esc(LEVEL[e.quality.level][0])}</b><span>${esc(LEVEL[e.quality.level][1])}</span></div>
    <div class="banner ${h.tone}" role="status"><b>${esc(h.title)}</b><span>${esc(h.text)}</span></div>
    <p class="fine">${t('after.the_first_question_is_a', { a: esc(e.questions[0]?.ask ?? t('after.what_money_comes_in')) })}</p>`
  }
  const primary = s.view === 'error' && !s.saved ? '' : btn(t('after.back'), 'back', {}, { cls: 'primary' })
  return `<h2 tabindex="-1">${t('after.screen_states')}</h2><p class="lead">${t('after.the_same_screen_as_a')}</p>
  ${pick}<div class="frame-state">${body}</div><div class="row">${primary}</div>`
}


/** RevealScreen: a real number from the plan in the hero band, Buddgy saying what it means, then on. */
export function sReveal(c) {
  const { s, plan } = c
  const f = (x) => money(x, plan.cur)
  const a = plan.alloc
  const must = mustOf(plan)
  const left = a.income - must
  const share = (x) => (a.income > 0 ? Math.max(0, x) / Math.max(a.income, must) : 0)
  const parts = [{ share: share(must), color: '--color-cat-3' }, { share: share(left), color: '--color-cat-1' }]
  const next = s.revealNext ?? 'picture'
  if (s.revealKind === 'day') {
    const perDay = Math.round(a.income / 30)
    return `${heroBand({ label: t('reveal.day_label'), chip: t('reveal.day_chip', { a: f(perDay) }), big: f(a.income), unit: t('reveal.a_month'), parts: must > 0 ? parts : [], cells: [{ label: t('reveal.a_day'), value: f(perDay) }, { label: t('reveal.a_week'), value: f(perDay * 7) }, ...(must > 0 ? [{ label: t('reveal.must_pay'), value: f(must) }] : [])] })}
    <h2 tabindex="-1">${t('reveal.day_title', { a: f(perDay) })}</h2>
    <p class="lead">${t('reveal.day_lead')}</p>
    ${learningNote(s, 'days', t('learn.days_line'), t('learn.days_why'))}
    <div class="row">${btn(t('common.continue'), 'go', { to: next }, { cls: 'primary' })}</div>`
  }
  return `${heroBand({ label: t('reveal.picture_label'), chip: left < 0 ? t('reveal.short_chip') : t('reveal.left_chip', { a: f(left) }), big: f(must), unit: t('reveal.must_unit'), parts, cells: [{ label: t('reveal.comes_in'), value: f(a.income) }, { label: t('reveal.must_pay'), value: f(must) }, { label: left < 0 ? t('reveal.short_by') : t('reveal.left_after'), value: f(Math.abs(left)) }] })}
  <h2 tabindex="-1">${t('reveal.picture_title')}</h2>
  <p class="lead">${left < 0 ? t('reveal.picture_short') : t('reveal.picture_lead')}</p>
  ${learningNote(s, 'first', t('learn.first_line'), t('learn.first_why'))}
  <div class="row">${btn(t('common.continue'), 'go', { to: next }, { cls: 'primary' })}</div>`
}

/** MilestoneCheerSheet: once, when the first plan is built and the month is covered. */
export const cheerSheet = (c) => `<div class="sheet cheer" role="dialog" aria-modal="true" aria-labelledby="cheer-title"><div class="grab"></div>
  <div class="cheer-body">${buddgyHead('happy', 72)}<b id="cheer-title">${t('cheer.title')}</b><p class="fine">${t('cheer.body')}</p></div>
  <div class="row">${btn(t('cheer.see'), 'cheer', {}, { cls: 'primary' })}</div></div>`
