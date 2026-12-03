// The app's own records inside the builder (document 24, rules 5 and 6). Where the app has a sheet for a record
// (income, account, card, debt, money lent, goal, subscription, savings), a question about it opens a sheet named after
// that real sheet, and a correction is made there: one write path per record. "What I know" (the Studio's KnownSheet)
// lists what the tour left, with the country and currency and a way to add an account.
import { esc, btn, field, chip } from '../ui.js'
import { t, money, said, askText, eng, engPlain, labelText, dayY, STATUS } from '../copy.js'
import { toMinor } from '../engine/money.js'
import { questionForm, savesOnTap } from './fields.js'
import { pickerRow, icon } from './kit.js'
import { countryName, curName, packOf, packDate } from '../places.js'
import { recordOf, recordKindOf, AMOUNT_FIELD } from '../model.js'
export { recordKindOf }
import { notPlaced } from './cards.js'
import { CATS } from '../engine/catalog.js'

/** Each pay and a month, as the income sheet shows it ("15,000 each pay, about EGP 30,000 a month"). */
export function perPay(i, plan) {
  const n = plan.n.incomes.find((x) => x.id === i.id)
  if (!i.value?.cur) return said(i.value)
  if (i.cadence?.type === 'monthly') return t('income.per_month', { a: said(i.value) })
  if (i.cadence?.type === 'irregular') return t('income.typical_month', { a: said(i.value) })
  return `${t('income.each_pay', { a: said(i.value) })}${n ? t('income.about_a_month', { a: money(n.typical, plan.cur) }) : ''}`
}

const head = (kind, title, sub) => `<div class="sheet-head v3"><div><small class="micro">${esc(t(`rec.${kind}`))}</small><b id="sheet-title">${esc(title)}</b>${sub ? `<p class="fine">${esc(sub)}</p>` : ''}</div>${btn(t('common.close'), 'sheetClose', {}, { cls: 'ghost tiny', label: t('common.close') })}</div>`

/** A question about a record, answered in that record's sheet: the question's own fields, saved to the record. */
export function recordSheet(c, qid) {
  const { plan, s } = c
  const q = plan.questions.find((x) => x.id === qid)
  const kind = recordKindOf(q)
  if (!q || !kind) return ''
  const fe = s.formErr[q.id]
  return `<div class="sheet rec-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" data-record="${kind}">${head(kind, askText(q), eng(q.strings?.why, q.why))}
  <div class="sheet-body card form">${questionForm(q, s.form[q.id], fe?.errors ?? [], s)}${fe?.reason ? `<small class="err">${esc(t(fe.reason))}</small>` : ''}</div>
  <p class="fine">${t('rec.writes_to', { a: t(`rec.${kind}`) })}</p>
  <div class="row">${savesOnTap(q) ? `<p class="fine wait">${t('build.tap_to_save')}</p>` : btn(t('rec.save'), 'fSave', { id: q.id }, { cls: 'primary' })}</div></div>`
}

/** What the tour left, one row per record, each opening its own sheet to correct the amount. */
function rows(c) {
  const { app, plan } = c
  const f = (amt, cur) => money(toMinor(amt, cur), cur)
  const row = (kind, r, title, value, extra = '') => `<div class="kv rec-row" data-rec="${esc(r.id)}"><span>${icon(KIND_ICON[kind], 16)}${esc(title)}${extra}</span><span class="num">${esc(value)}${btn(t('rec.edit'), 'sheet', { id: `edit:${r.id}` }, { cls: 'ghost tiny', label: t('rec.edit_label', { a: title }), controls: c.s.sheet === `edit:${r.id}` ? 'open' : 'shut' })}</span></div>`
  const out = []
  for (const i of app.incomeSources ?? []) { const inc = c.profile.incomes?.find((x) => x.id === i.id); out.push(row('income', i, i.name, inc ? perPay(inc, plan) : f(i.amount, i.currency), i.nextPayday ? `<small> ${t('rec.next_payday', { a: dayY(i.nextPayday) })}</small>` : '')) }
  for (const p of (app.paymentMethods ?? []).filter((x) => x.balance !== undefined)) out.push(row('account', p, p.name, f(p.balance, p.currency)))
  for (const p of (app.paymentMethods ?? []).filter((x) => /card/.test(x.type))) out.push(`<div class="kv rec-row"><span>${icon('wallet', 16)}${esc(p.name)}</span><span>${chip(p.type === 'credit_card' ? t('rec.credit_card') : t('rec.debit_card'))}</span></div>`)
  for (const sv of app.savingsAccounts ?? []) out.push(row('savings', sv, sv.name, f(sv.currentBalance, sv.currency), sv.heldInPaymentMethodId ? `<small> ${t('rec.inside', { a: app.paymentMethods.find((x) => x.id === sv.heldInPaymentMethodId)?.name ?? '' })}</small>` : ''))
  for (const h of app.holdings ?? []) out.push(`<div class="kv rec-row"><span>${icon('gem', 16)}${esc(h.name)}</span><span class="num">${esc(h.assetType === 'gold' ? t('fmt.gold', { g: h.quantity, karat: t(`fmt.karat.${{ 24: 999, 22: 916, 21: 875, 18: 750 }[h.karat] ?? 875}`) }) : f(h.value, h.currency))}</span></div>`)
  for (const d of (app.debts ?? []).filter((x) => x.direction === 'they_owe')) out.push(row('lent', d, d.name, f(d.balance, d.currency), `<small> ${t('rec.owes_you')}</small>`))
  for (const d of (app.debts ?? []).filter((x) => x.direction !== 'they_owe')) out.push(row('debt', d, d.name, d.balance != null ? f(d.balance, d.currency) : t('card.not_known'), d.installmentAmount ? `<small> ${t('rec.a_month', { a: f(d.installmentAmount, d.currency) })}</small>` : ''))
  for (const g of app.goals ?? []) out.push(row('goal', g, g.name, g.targetAmount != null ? f(g.targetAmount, g.currency) : t('card.not_known'), g.targetDate ? `<small> ${t('rec.by', { a: dayY(g.targetDate) })}</small>` : ''))
  for (const sb of app.subscriptions ?? []) out.push(row('subscription', sb, sb.name, f(sb.amount, sb.currency)))
  return out
}
const KIND_ICON = { income: 'banknote', account: 'bank', card: 'wallet', debt: 'landmark', lent: 'users', goal: 'target', subscription: 'receipt', savings: 'coins' }
const TOUR_STOPS = ['flow', 'accounts', 'sms', 'income', 'subscriptions', 'savings', 'debts', 'goals', 'budget']

/** "% known" in words (D42): the number with its explanation, or the sentence for nothing to measure yet. */
export function knownLine(plan) {
  const k = plan.quality.known
  return k.percent === null ? t('known.nothing') : t('known.explain', { n: k.percent })
}

/** What the plan uses where the person lives: local prices held (with their date), held in part, proposed, or none. */
function packNote(plan, here) {
  const mk = plan.n.market
  return packOf(here) === 'held' && mk?.values?.inflation && mk.noLocalRates && mk.noLocalGold ? 'partial' : packOf(here)
}

/** What I know (the Studio's KnownSheet): the tour's records, where you live and plan, and the parts of your money. */
export function knownSheet(c) {
  const { plan, start, app, s } = c
  const tour = app.profile.financialProfile.onboarding?.tour
  const list = rows(c)
  return `<div class="sheet known-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grab"></div>
  <div class="sheet-head"><b id="sheet-title">${t('known.title')}</b>${btn(t('common.close'), 'sheetClose', {}, { cls: 'ghost tiny', label: t('common.close') })}</div>
  <div class="sheet-body">
  <p class="fine" data-known="${plan.quality.knownPercent ?? ''}">${esc(knownLine(plan))}</p>
  ${notPlaced(c)}
  <div class="label">${t('known.from_app')}</div>
  ${list.length ? `<div class="card">${list.join('')}</div>` : `<p class="fine">${t('known.no_records')}</p>`}
  <div class="row">${btn(t('known.add_account'), 'pickOpen', { id: 'provider|known' }, { cls: 'ghost tiny' })}</div>
  ${tour ? `<p class="fine" data-tour="1">${esc(t('known.tour', { a: TOUR_STOPS.filter((x) => ['done', 'none'].includes(tour.status?.[x])).length, b: TOUR_STOPS.length }))}</p>` : ''}
  <div class="rows">${pickerRow(t('known.where'), countryName(start.country), 'country|known')}${pickerRow(t('known.cur'), curName(start.planCur), 'plancur|known')}</div>
  <p class="fine" data-pack="1">${t(`known.pack.${packNote(plan, start.country)}`, { country: esc(countryName(start.country)), date: packDate(start.country) ? dayY(packDate(start.country)) : '' })}</p>
  <div class="label">${t('build.parts_of_money')}</div>
  ${plan.quality.checklist.map((d) => `<div class="line"><span>${esc(engPlain(d.label))}</span>${chip(...STATUS[d.status])}</div>`).join('')}
  <div class="row">${btn(t('known.close'), 'sheetClose', {}, { cls: 'primary' })}</div></div></div>`
}

/** A record's own sheet, to correct its main amount (the tour wrote it; the builder never overwrites it by itself). */
export function editSheet(c, id) {
  const { app, s } = c
  const x = recordOf(app, id)
  if (!x) return ''
  const kind = { paymentMethods: 'account', incomeSources: 'income', subscriptions: 'subscription', savingsAccounts: 'savings', debts: x.r.direction === 'they_owe' ? 'lent' : 'debt', goals: 'goal' }[x.kind]
  const cur = x.r.currency ?? c.start.planCur
  const err = s.err?.key === `rec:${id}` ? t(s.err.text) : null
  return `<div class="sheet rec-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" data-record="${kind}">${head(kind, x.r.name, t('rec.correct'))}
  <div class="sheet-body">${field({ id: `f-rec-${id}`, label: t(`rec.amount.${kind}`, { cur }), type: 'recAmt', params: { id }, value: x.r[AMOUNT_FIELD[x.kind]] ?? '', err })}</div>
  <div class="row">${btn(t('rec.done'), 'sheetClose', {}, { cls: 'primary' })}</div></div>`
}

/** The category of a told number, by name (never its key). */
export const catName = (cat) => (CATS[cat] ? labelText(CATS[cat].label) : '')

/** The goal sheet ("A new goal", from "Plan a big goal"): name, target and date, written as a goal record. */
export function goalSheet(c) {
  const { s } = c
  const g = s.newGoal
  const err = (k) => (s.err?.key === k ? t(s.err.text) : null)
  return `<div class="sheet rec-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" data-record="goal">${head('goal', t('goalpick.new'), t('goalpick.sheet_lead'))}
  <div class="sheet-body">${field({ id: 'f-goal-name', label: t('goalpick.name'), type: 'goalName', value: g.name, mode: 'text' })}
  ${field({ id: 'f-goal-target', label: t('rec.amount.goal', { cur: c.start.planCur }), type: 'goalTarget', value: g.target, err: err('goal:target') })}
  <div class="rows">${pickerRow(t('goalpick.date'), g.deadline ? dayY(g.deadline) : t('fields.choose_a_date'), 'date|goal|deadline', { icon: 'calendar' })}</div>
  ${err('goal:new') ? `<small class="err">${esc(err('goal:new'))}</small>` : ''}</div>
  <div class="row">${btn(t('rec.save'), 'goalSave', {}, { cls: 'primary' })}</div></div>`
}
