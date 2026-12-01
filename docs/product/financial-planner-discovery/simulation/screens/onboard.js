// Screens 1 to 5: who you are, how you want to tell me, money in, where it lives, the big fixed things.
import { esc, btn, tap, choice, field, select, off, chip } from '../ui.js'
import { DAYS, MONTHS_LONG, day, dayY, weekday, ord, money, plural, said, schedule } from '../copy.js'
import { AT, addDays } from '../model.js'

const errFor = (s, key) => (s.err?.key === key ? s.err.text : null)

export function sYou(c) {
  const { s, persona } = c
  return `<h2 tabindex="-1">Hello. Let's start with you.</h2>
  <p class="lead">Four quick things. You can change any of them later.</p>
  ${field({ id: 'f-name', label: 'What should I call you?', type: 'setName', value: s.name, mode: 'text' })}
  <div class="label">Where you live</div>
  <div class="pick"><span class="pill on">${persona.base.country === 'EG' ? 'Egypt' : 'Your country'}</span>${off('Another country')}</div>
  <p class="fine">Prices in this demo are for Egypt only.</p>
  <div class="label">Language</div>
  <div class="pick">${choice('English', 'setLang', { id: 'en' }, s.lang === 'en')}${choice('العربية', 'setLang', { id: 'ar' }, s.lang === 'ar')}</div>
  ${s.lang === 'ar' ? '<p class="fine">The Arabic screens are not written yet: they need a native writer. This demo stays in English, and your own Arabic words are shown as you said them.</p>' : ''}
  <div class="label">The currency your plan is in</div>
  <div class="pick"><span class="pill on">Egyptian pound (EGP)</span>${off('US dollar')}${off('Saudi riyal')}</div>
  <p class="fine">Money in other currencies is still welcome: it is converted at a dated rate, and you see the rate.</p>
  <div class="row">${btn('Continue', 'go', { to: 'how' }, { cls: 'primary' })}</div>`
}

export function sHow(c) {
  const { s, persona } = c
  const opt = (id, title, text) => tap(`<b>${title}</b><span>${text}</span>${persona.narrative?.mode === id ? chip(`${persona.name} chose this`, 'brand') : ''}`, 'pickHow', { id }, { cls: `opt ${s.how === id ? 'on' : ''}`, pressed: s.how === id })
  const words = s.how === 'voice' || s.how === 'typed'
  return `<h2 tabindex="-1">How would you like to tell me about your money?</h2>
  <p class="lead">Thanks, ${esc(s.name)}. Whichever is easiest. Nothing is saved until you have seen it written back.</p>
  ${opt('voice', 'Talk to me', 'Say it in your own words, in Arabic or English.')}${opt('typed', 'Type it out', 'A few sentences is plenty.')}${opt('ask', 'Just ask me', 'Short questions, one at a time. No typing needed.')}
  ${words ? `<div class="card consent"><b>Before I read your words</b><p class="fine">To understand what you say or type, Buddgy sends your words, your country and your currency to its AI service. They are used to fill in your money picture and nothing else. You can take this back at any time in Settings.</p></div>
  <div class="row">${btn('Agree and continue', 'agree', {}, { cls: 'primary' })}${btn('Not now, ask me instead', 'askInstead', {}, { cls: 'ghost' })}</div>`
  : `<div class="row">${s.how === 'ask' ? btn('Continue', 'go', { to: 'income' }, { cls: 'primary' }) : '<p class="fine wait">Pick one of the three to continue.</p>'}</div>`}`
}

function perPay(i, c) {
  const n = c.plan.n.incomes.find((x) => x.id === i.id)
  if (!i.value?.cur) return said(i.value)
  if (i.cadence?.type === 'monthly') return `${said(i.value)} a month`
  if (i.cadence?.type === 'irregular') return `${said(i.value)} in a typical month`
  return `${said(i.value)} each pay${n ? `, about ${money(n.typical, c.plan.cur)} a month` : ''}`
}

const FREQ = [['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['semimonthly', 'Twice a month'], ['monthly', 'Monthly'], ['irregular', 'It varies']]

function picker(i, c) {
  const { s } = c
  const cd = i.cadence ?? { type: 'monthly' }
  if (cd.type === 'weekly') return `<div class="sublabel">Which day are you paid?</div><div class="pick">${DAYS.map((d, n) => choice(d.slice(0, 3), 'incWeekday', { id: i.id, n }, d === weekday(cd.anchor), { label: d })).join('')}</div>`
  if (cd.type === 'biweekly') return select({ id: `f-next-${i.id}`, label: 'Your next pay day', type: 'incNext', params: { id: i.id }, value: cd.anchor, options: Array.from({ length: 14 }, (_, k) => { const d = addDays(AT, k); return [d, `${weekday(d)} ${dayY(d)}`] }) })
  if (cd.type === 'semimonthly') return `<div class="two">${[0, 1].map((k) => select({ id: `f-days-${k}-${i.id}`, label: k ? 'Second pay day' : 'First pay day', type: 'incDays', params: { id: i.id, n: k }, value: cd.days[k], options: Array.from({ length: 31 }, (_, d) => [d + 1, `The ${ord(d + 1)}`]) })).join('')}</div>${errFor(s, `days:${i.id}`) ? `<small class="err" role="alert">${esc(errFor(s, `days:${i.id}`))}</small>` : ''}`
  if (cd.type === 'monthly') {
    const daySel = select({ id: `f-day-${i.id}`, label: 'Day of the month you are paid', type: 'incDay', params: { id: i.id }, value: cd.day ?? 1, options: Array.from({ length: 31 }, (_, d) => [d + 1, `The ${ord(d + 1)}`]) })
    if (!i.byMonth) return daySel
    const low = c.plan.n.incomes.find((x) => x.id === i.id)?.lowMonths ?? []
    return `${daySel}<div class="sublabel">It changes by season: what each month brings</div>
      <div class="months">${i.byMonth.map((v, m) => field({ id: `f-m${m}-${i.id}`, label: MONTHS_LONG[m], type: 'incMonth', params: { id: i.id, n: m }, value: v, err: errFor(s, `m${m}:${i.id}`) })).join('')}</div>
      ${low.length ? `<p class="fine">The plan uses your average month. These months bring less: ${low.map((m) => MONTHS_LONG[m - 1]).join(', ')}. The pay-date view shows when that runs short.</p>` : ''}`
  }
  return `${field({ id: `f-low-${i.id}`, label: 'What a slow month brings', type: 'incLow', params: { id: i.id }, value: i.low?.amt ?? '', hint: 'The plan is built on a month you can count on.', err: errFor(s, `low:${i.id}`) })}`
}

export function sIncome(c) {
  const { s, start } = c
  const acc = (id) => start.accounts?.find((a) => a.id === id)?.label
  const list = [...start.incomes, ...s.extraInc.filter((x) => !x.amt).map((x) => ({ id: x.id, label: x.label, value: { amt: 0, cur: start.planCur }, cadence: x.cadence, added: true }))]
  const added = new Set(s.extraInc.map((x) => x.id))
  const card = (i) => {
    const amt = s.inc[i.id]?.amt ?? i.value?.amt ?? 0
    return `<div class="card"><div class="top"><b>${esc(i.label || 'Another income')}</b><span class="num">${i.value?.amt ? esc(perPay(i, c)) : 'no amount yet'}</span></div>
    <div class="meta">${esc(schedule(i.cadence))}${i.accountId && acc(i.accountId) ? ` · into ${esc(acc(i.accountId))}` : ''} · ${i.net === false ? 'before deductions' : 'what reaches you'}</div>
    ${added.has(i.id) ? field({ id: `f-label-${i.id}`, label: 'What is it called?', type: 'incLabel', params: { id: i.id }, value: s.extraInc.find((x) => x.id === i.id)?.label ?? '', mode: 'text' }) : ''}
    ${i.value?.amt !== undefined && i.value.mg === undefined ? field({ id: `f-amt-${i.id}`, label: i.cadence?.type === 'monthly' ? 'Amount each month' : i.cadence?.type === 'irregular' ? 'A typical month' : 'Amount each pay', type: 'incAmt', params: { id: i.id }, value: amt || '', hint: i.value.cur !== start.planCur ? `In ${i.value.cur}, as you are paid.` : undefined, err: errFor(s, `amt:${i.id}`) }) : ''}
    <div class="sublabel">How often</div><div class="pick">${FREQ.map(([t, l]) => choice(l, 'incFreq', { id: i.id, key: t }, (i.cadence?.type ?? 'monthly') === t)).join('')}</div>
    ${picker(i, c)}
    ${added.has(i.id) ? `<div class="row">${btn('Remove this income', 'incRemove', { id: i.id }, { cls: 'ghost tiny' })}</div>` : ''}</div>`
  }
  return `<h2 tabindex="-1">Money in</h2><p class="lead">Every income, each with its own schedule. A pay that is not monthly shows both what each pay brings and what that makes in a month.</p>
  ${list.map(card).join('')}
  <div class="row">${btn(`Add another income (${list.length} so far)`, 'incAdd', {}, { cls: 'ghost' })}</div>
  <div class="row">${btn('Continue', 'go', { to: 'accounts' }, { cls: 'primary' })}</div>`
}

const ROLE = { spending: 'day-to-day money', savings: 'savings', store: 'kept as a store of value' }
const TYPE = { bank: 'Bank account', cash: 'Cash', wallet: 'Mobile wallet', savings: 'Savings account', certificate: 'Certificate', gold: 'Gold' }

export function sAccounts(c) {
  const { s, start } = c
  const accounts = start.accounts ?? []
  const cards = start.cards ?? []
  const extraA = new Set(s.extraAcc.map((x) => x.id))
  const extraC = new Set(s.extraCards.map((x) => x.id))
  const cardRow = (k) => {
    if (!extraC.has(k.id)) return `<div class="sub">${esc(k.label)} · ${k.type === 'credit' ? 'credit card' : 'debit card'}${k.accountId ? ' on this account' : ''}</div>`
    const x = s.extraCards.find((y) => y.id === k.id)
    return `<div class="sub stack">${field({ id: `f-cl-${k.id}`, label: 'Card name', type: 'cardLabel', params: { id: k.id }, value: x.label, mode: 'text' })}
      <div class="pick">${choice('Debit', 'cardType', { id: k.id, key: 'debit' }, x.type === 'debit')}${choice('Credit', 'cardType', { id: k.id, key: 'credit' }, x.type === 'credit')}</div>
      ${select({ id: `f-on-${k.id}`, label: 'Which account is it on?', type: 'cardOn', params: { id: k.id }, value: x.on ?? '', options: [['', 'It stands alone'], ...accounts.map((a) => [a.id, a.label])] })}
      ${btn('Remove this card', 'cardRemove', { id: k.id }, { cls: 'ghost tiny' })}</div>`
  }
  const accCard = (a) => {
    const x = s.extraAcc.find((y) => y.id === a.id)
    const locked = a.maturesOn && a.maturesOn > AT
    return `<div class="card"><div class="top"><b>${esc(a.label)}</b><span class="num">${esc(said(a.balance))}</span></div>
    <div class="meta">${esc(TYPE[a.type] ?? 'Account')} · ${ROLE[a.role] ?? 'money'}</div>
    ${locked ? `<div class="row">${chip(`Locked until ${dayY(a.maturesOn)}`, 'warn')}</div><p class="fine">You cannot take this out before ${dayY(a.maturesOn)}${a.maturityValue ? `, when it pays ${esc(said(a.maturityValue))}` : ''}. It counts toward your safety net from that date, not before.</p>` : ''}
    ${x ? `${field({ id: `f-al-${a.id}`, label: 'Account name', type: 'accLabel', params: { id: a.id }, value: x.label, mode: 'text' })}
      <div class="pick">${['bank', 'cash', 'wallet', 'savings'].map((t) => choice(TYPE[t], 'accType', { id: a.id, key: t }, x.type === t)).join('')}</div>
      ${field({ id: `f-ab-${a.id}`, label: 'How much is in it now', type: 'accBal', params: { id: a.id }, value: x.bal || '', err: errFor(s, `bal:${a.id}`) })}
      <div class="row">${btn('Remove this account', 'accRemove', { id: a.id }, { cls: 'ghost tiny' })}</div>` : ''}
    ${cards.filter((k) => k.accountId === a.id).map(cardRow).join('')}</div>`
  }
  const alone = cards.filter((k) => !k.accountId)
  return `<h2 tabindex="-1">Where your money lives: ${plural(accounts.length, 'account')} and ${plural(cards.length, 'card')}</h2>
  <p class="lead">Add every place you keep money and every card you use. A card sits under its account, or on its own.</p>
  ${accounts.map(accCard).join('')}
  ${alone.map((k) => `<div class="card"><div class="top"><b>${esc(k.label || 'Card')}</b>${chip('stands alone')}</div>${extraC.has(k.id) ? cardRow(k) : `<div class="meta">${k.type === 'credit' ? 'Credit card' : 'Debit card'}, not tied to an account here</div>`}</div>`).join('')}
  <div class="row">${btn('Add another account', 'accAdd', {}, { cls: 'ghost' })}${btn('Add a card', 'cardAdd', {}, { cls: 'ghost' })}</div>
  <p class="fine">Only a name, a type and a balance. Never a card number, a PIN or a password.</p>
  <div class="row">${btn('Continue', 'go', { to: 'fixed' }, { cls: 'primary' })}</div>`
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
  return `<h2 tabindex="-1">The big things</h2><p class="lead">Three short questions. They decide which questions come later, so you are never asked about things that do not apply.</p>
  <div class="card"><b>Where do you live?</b><div class="meta">Housing is usually the largest cost that comes back every month.</div>
    <div class="pick">${[['rent', 'I rent'], ['own', 'My own home'], ['family', 'With family'], ['work', 'Provided by work']].map(([id, l]) => choice(l, 'home', { id }, homeOn(id))).join('')}</div></div>
  <div class="card"><b>Who depends on you?</b><div class="meta">Children change what a household needs each month.</div>
    <div class="label">Children</div><div class="pick">${[0, 1, 2, 3].map((n) => choice(n === 3 ? '3 or more' : String(n), 'kids', { n }, kids === n || (n === 3 && kids > 3))).join('')}</div>
    <div class="label">Do you regularly support parents or relatives?</div><div class="pick">${choice('Yes', 'support', { id: 'yes' }, support === 'yes')}${choice('No', 'support', { id: 'no' }, support === 'no')}</div></div>
  <div class="card"><b>Do you owe money to anyone?</b><div class="meta">A bank, a card, a shop, family or friends. Saying yes only means I will ask about each one.</div>
    <div class="pick">${[['yes', 'Yes'], ['no', 'No'], ['later', 'Tell you later']].map(([id, l]) => choice(l, 'owe', { id }, owe === id)).join('')}</div>
    ${owes ? `<p class="fine">I already have ${plural(owes, 'debt')} from what you told me.</p>` : ''}</div>
  <p class="fine">Each answer is saved as soon as you tap it.</p>
  <div class="row">${btn('Continue', 'go', { to: (s.how === 'voice' || s.how === 'typed') && c.persona.narrative ? 'words' : 'picture' }, { cls: 'primary' })}</div>`
}
