// Screen 15 (two things that keep the plan true), the leaving sheet, and the states gallery.
import { esc, btn, choice, toggle } from '../ui.js'
import { headline, money, LEVEL } from '../copy.js'
import { emptyPlan } from '../model.js'

export function sKeep(c) {
  const { s } = c
  const sms = s.sms === null
    ? `<div class="card"><b>Track bank messages automatically</b><div class="meta">When your bank or wallet texts you about a payment, Buddgy records it, so the plan can be checked against what really happens.</div>
      <div class="kv"><span>What is read</span><span>Bank and wallet messages only. Personal messages never leave your phone.</span></div>
      <div class="kv"><span>Where it goes</span><span>To Buddget's server, to become a transaction. A message it cannot read is passed to its AI service.</span></div>
      <div class="kv"><span>How long it is kept</span><span>The message for 30 days, then only the transaction.</span></div>
      <div class="kv"><span>Turning it off</span><span>Any time, in Settings.</span></div>
      <div class="row">${btn('Continue', 'smsOn', {}, { cls: 'primary' })}${btn('Not now', 'smsOff', {}, { cls: 'ghost' })}</div>
      <p class="fine">Nothing is switched on until you continue. On Android your phone then asks its own question; on iPhone a two-minute setup with Shortcuts follows. “Not now” changes nothing else in the app.</p></div>`
    : `<div class="card"><b>Bank messages</b><div class="meta" role="status">${s.sms === 'on' ? 'You chose to continue. In the real app your phone now asks its own question; this demo stops here.' : 'Not now. You can turn it on later in Settings. Everything else works without it.'}</div>${btn('Change this choice', 'smsAgain', {}, { cls: 'ghost tiny' })}</div>`
  const rem = s.sms === null ? '' : !s.remindersDone
    ? `<div class="card"><b>Reminders</b><div class="meta">Choose what you want to hear about. Amounts are never shown in a notification.</div>
      ${toggle('Pay day: what to set aside', s.reminders.payday, 'remind', { id: 'payday' })}${toggle('A bill is due in three days', s.reminders.bill, 'remind', { id: 'bill' })}${toggle('A line is running over', s.reminders.over, 'remind', { id: 'over' })}
      <div class="row">${btn('Continue', 'remindDone', {}, { cls: 'primary' })}</div><p class="fine">“Continue” opens your phone's own question. The app works fully without notifications.</p></div>`
    : `<div class="card"><b>Reminders</b><div class="meta" role="status">${Object.values(s.reminders).some(Boolean) ? `On: ${[['payday', 'pay day'], ['bill', 'bills due'], ['over', 'lines running over']].filter(([k]) => s.reminders[k]).map(([, l]) => l).join(', ')}.` : 'All off. You can turn any of them on later.'}</div></div>
      <div class="row">${btn('Go to my plan', 'go', { to: 'plan' }, { cls: 'primary' })}</div>`
  return `<h2 tabindex="-1">Two things that keep the plan true</h2>
  <p class="lead">Asked now, after your first plan, so you can see what they are for. Each is its own choice, both are optional, and both can be changed later.</p>
  ${sms}${rem}`
}

export const leaveSheet = () => `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grab"></div>
  <b id="sheet-title">Your answers are saved. Leave for now?</b>
  <p class="fine">When you come back, on this phone or another, you start on What Buddgy knows with everything you told me.</p>
  <div class="row">${btn('Stay', 'stay', {}, { cls: 'primary' })}${btn('Leave', 'leave', {}, { cls: 'ghost' })}</div></div>`

const VIEW_LABEL = { loading: 'Loading', offline: 'Offline', error: 'Error on save', empty: 'Empty' }

export function sStates(c) {
  const { s, plan } = c
  const f = (x) => money(x, plan.cur)
  const pick = `<div class="pick">${Object.entries(VIEW_LABEL).map(([id, l]) => choice(l, 'statesShow', { id }, s.view === id)).join('')}</div>`
  let body
  if (s.view === 'loading') {
    body = `<div aria-busy="true"><h3>Your plan</h3><div class="skel"></div><div class="skel short"></div><h3>Where your money goes this month</h3><div class="skel"></div><div class="skel"></div><div class="skel short"></div><p class="fine" role="status">Working out your plan on this phone.</p></div>`
  } else if (s.view === 'offline') {
    const h = headline(plan)
    body = `<div class="banner warn" role="status"><b>You are offline.</b><span>Your plan and the questions work on this phone. Your words are kept, and read when you are back online.</span></div>
    <h3>Your plan</h3><div class="banner ${h.tone}"><b>${esc(h.title)}</b></div><div class="line total"><span>Money left over, with no job yet</span><span class="num">${f(plan.alloc.free)}</span></div>`
  } else if (s.view === 'error') {
    body = `<h3>Which day of the month is the rent due?</h3><div class="pick"><span class="pill on">The 1st</span></div>
    ${s.saved ? '<div class="banner good" role="status"><b>Saved.</b><span>Your answer is in the plan.</span></div><div class="row">' + btn('Show the error again', 'statesShow', { id: 'error' }, { cls: 'ghost' }) + '</div>' : `<div class="banner bad" role="alert"><b>Could not save. Try again.</b><span>Your answer is still here; nothing is lost.</span></div><div class="row">${btn('Try again', 'retry', {}, { cls: 'primary' })}</div>`}`
  } else {
    const e = emptyPlan(s)
    const h = headline(e)
    body = `<h3>What Buddgy knows</h3><div class="level"><b>${esc(LEVEL[e.quality.level][0])}</b><span>${esc(LEVEL[e.quality.level][1])}</span></div>
    <div class="banner ${h.tone}" role="status"><b>${esc(h.title)}</b><span>${esc(h.text)}</span></div>
    <p class="fine">The first question is: ${esc(e.questions[0]?.ask ?? 'What money comes in?')}</p>`
  }
  const primary = s.view === 'error' && !s.saved ? '' : btn('Back', 'back', {}, { cls: 'primary' })
  return `<h2 tabindex="-1">Screen states</h2><p class="lead">The same screen as a person would see it while loading, offline, after a failed save, and before anything is entered. For the reviewer.</p>
  ${pick}<div class="frame-state">${body}</div><div class="row">${primary}</div>`
}
