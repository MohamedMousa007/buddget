// The leaving sheet, the states gallery and the first-plan cheer.
import { esc, btn, choice } from '../ui.js'
import { headline, money, LEVEL, t } from '../copy.js'
import { emptyPlan } from '../model.js'
import { emptyState, buddgyHead, sheet } from './kit.js'

// A decision: V3SheetHeader's DialogTitle variant (centred title, no close), two stacked buttons (ActivateSheet's footer).
export const leaveSheet = () => sheet({ title: t('after.your_answers_are_saved_leave'), center: true, close: false, body: `<p class="fine center">${t('after.when_you_come_back_on')}</p>`, footer: `${btn(t('after.stay'), 'stay', {}, { cls: 'primary' })}${btn(t('after.leave'), 'leave', {}, { cls: 'ghost' })}` })

const VIEW_LABEL = () => ({ loading: t('after.loading'), offline: t('after.offline'), error: t('after.error_on_save'), empty: t('after.empty') })

export function sStates(c) {
  const { s, plan } = c
  const f = (x) => money(x, plan.cur)
  const pick = `<div class="pick">${Object.entries(VIEW_LABEL()).map(([id, l]) => choice(l, 'statesShow', { id }, s.view === id)).join('')}</div>`
  let body
  if (s.view === 'loading') {
    body = `${emptyState('thinking', t('state.loading_title'), t('state.loading_body'))}<div aria-busy="true" class="frame-state"><h3 class="h3">${t('after.your_plan')}</h3><div class="skel"></div><div class="skel short"></div><h3 class="h3">${t('after.where_your_money_goes_this')}</h3><div class="skel"></div><div class="skel"></div><div class="skel short"></div><p class="fine">${t('after.working_out_your_plan_on')}</p></div>`
  } else if (s.view === 'offline') {
    const h = headline(plan)
    body = `${emptyState('offline', t('after.you_are_offline'), t('state.offline_body'))}<div class="banner warn"><b>${t('after.you_are_offline')}</b><span>${t('after.your_plan_and_the_questions')}</span></div>
    <h3 class="h3">${t('after.your_plan')}</h3><div class="banner ${h.tone}"><b>${esc(h.title)}</b></div><div class="line total"><span>${t('after.money_left_over_with_no')}</span><span class="num">${f(plan.alloc.free)}</span></div>`
  } else if (s.view === 'error') {
    body = `<h3 class="h3">${t('after.which_day_of_the_month')}</h3><div class="pick"><span class="pill on">${t('after.the_st')}</span></div>
    ${s.saved ? `<div class="banner good"><b>${t('after.saved')}</b><span>${t('after.html_your_answer_is_in_the')}</span></div><div class="row">` + btn(t('after.show_the_error_again'), 'statesShow', { id: 'error' }, { cls: 'ghost' }) + '</div>' : `<div class="banner bad" role="alert"><b>${t('after.could_not_save_try_again')}</b><span>${t('after.your_answer_is_still_here')}</span></div><div class="row">${btn(t('after.try_again'), 'retry', {}, { cls: 'primary' })}</div>`}`
  } else {
    const e = emptyPlan(s)
    const h = headline(e)
    body = `${emptyState('sleepy', t('state.empty_title'), t('state.empty_body'))}<h3 class="h3">${t('after.what_buddgy_knows')}</h3><div class="level"><b>${esc(LEVEL[e.quality.level][0])}</b><span>${esc(LEVEL[e.quality.level][1])}</span></div>
    <div class="banner ${h.tone}"><b>${esc(h.title)}</b><span>${esc(h.text)}</span></div>
    <p class="fine">${t('after.the_first_question_is_a', { a: esc(e.questions[0]?.ask ?? t('after.what_money_comes_in')) })}</p>`
  }
  const primary = s.view === 'error' && !s.saved ? '' : btn(t('after.back'), 'back', {}, { cls: 'primary' })
  return `<h2 tabindex="-1">${t('after.screen_states')}</h2><p class="lead">${t('after.the_same_screen_as_a')}</p>
  ${pick}<div class="frame-state">${body}</div><div class="row">${primary}</div>`
}


/** MilestoneCheerSheet: once, when the first plan is built and the month is covered. */
export const cheerSheet = (c) => sheet({ cls: 'cheer', titleId: 'cheer-title', body: `<div class="cheer-body">${buddgyHead('happy', 72)}<h2 class="cheer-title" id="cheer-title">${t('cheer.title')}</h2><p>${t('cheer.body')}</p></div>`, footer: btn(t('cheer.see'), 'cheer', {}, { cls: 'primary' }) })
