// The app's own records inside the builder (document 24, rules 5 and 6). Where the app has a sheet for a record, a
// question about it opens THAT sheet, reproduced from its source with its fields in their order, its copy and its
// button: income (modals/AddIncomeSheet -> IncomeSheetForm -> income/PaydayFormBody), debt (debts/redesign
// AddDebtOptionSheet, AddBorrowForm, AddInstallmentForm; a card debt is payments/PaymentMethodSetupSheet as
// AddCreditCardSheet opens it), money owed to you (AddBorrowForm on "Owed to me"), goal (goals/new/NewGoalFlow),
// subscription (subscriptions/AddSubscriptionSheet, the configure step), savings (savings-v3/AddHoldingSheet).
// Every Save goes through fSave, the one write path per record (rule 6). Fields the engine reads are wired to the
// question's own fields; the app's other fields show as the app shows them, with their default values.
import { esc, btn, tap, chip, amountHero, inputRow, nameField } from '../ui.js'
import { t, money, said, askText, eng, engPlain, labelText, dayY, ord, STATUS } from '../copy.js'
import { toMinor } from '../engine/money.js'
import { questionForm, savesOnTap, curPicker } from './fields.js'
import { pickerRow, staticRow, sheetGroup, segmented, segmentedShown, icon, sheet } from './kit.js'
import { countryName, curName, packOf, packDate } from '../places.js'
import { recordOf, recordKindOf, AMOUNT_FIELD } from '../model.js'
export { recordKindOf }
import { notPlaced } from './cards.js'
import { OFTEN, OFTEN_UI, WHO, KIND_UI, SAV_UI } from '../recmap.js'
import { CATS } from '../engine/catalog.js'

/** Each pay and a month, as the income sheet shows it ("15,000 each pay, about EGP 30,000 a month"). */
export function perPay(i, plan) {
  const n = plan.n.incomes.find((x) => x.id === i.id)
  if (!i.value?.cur) return said(i.value)
  if (i.cadence?.type === 'monthly') return t('income.per_month', { a: said(i.value) })
  if (i.cadence?.type === 'irregular') return t('income.typical_month', { a: said(i.value) })
  return `${t('income.each_pay', { a: said(i.value) })}${n ? t('income.about_a_month', { a: money(n.typical, plan.cur) }) : ''}`
}

// ---- reading one record question: its first row (a sheet adds one record), each field's key, value and error ----
function rowOf(c, q) {
  const lf = q.fields.find((f) => f.kind === 'list')
  const form = c.s.form[q.id] ?? {}
  const errs = c.s.formErr[q.id]?.errors ?? []
  const key = (k) => (lf ? `${lf.key}.0.${k}` : k)
  const def = (k) => (lf ? lf.rows.find((r) => r.key === k) : q.fields.find((f) => f.key === k))
  const val = (k) => (lf ? form[lf.key]?.[0]?.[k] : form[k])
  const err = (k) => errs.filter((e) => e.key === key(k) || (!lf && e.key === k)).map((e) => engPlain(e.message)).join(' ') || null
  const id = (k) => `rec-${q.id}-${k}`.replace(/[^\w-]/g, '_')
  const label = (k) => eng(def(k)?.strings?.label, def(k)?.label)
  const curKey = lf ? lf.key : (q.fields.find((f) => f.kind === 'amount')?.key ?? 'amount')
  const cur = form[`${curKey}@cur`] ?? (lf ? lf.rows.find((r) => r.kind === 'amount')?.cur : q.fields.find((f) => f.kind === 'amount')?.cur) ?? c.plan.cur
  const loose = errs.filter((e) => !e.key || ![...(lf ? lf.rows : q.fields)].some((f) => e.key === key(f.key))).map((e) => engPlain(e.message)).join(' ')
  const unit = curPicker(c.s, `q|${q.id}|${curKey}`, cur)
  return { lf, key, def, val, err, id, label, cur, unit, loose, has: (k) => Boolean(def(k)), fe: c.s.formErr[q.id] }
}
const fset = (q, r, k) => ({ type: 'fSet', params: { id: q.id, key: r.key(k) } })
const dayValue = (v) => (v ? t('fields.the_a', { a: ord(Number(v)) }) : t('app.choose'))
const dayRow = (q, r, k, label) => pickerRow(label ?? r.label(k), dayValue(r.val(k)), `day|q|${q.id}|${r.key(k)}`, { pill: 'calendar' })
const dateRow = (q, r, k, label) => pickerRow(label ?? r.label(k), r.val(k) && /^\d{4}-\d{2}-\d{2}$/.test(r.val(k)) ? dayY(r.val(k)) : t('app.choose'), `date|q|${q.id}|${r.key(k)}`, { pill: 'calendar' })
const errLine = (r, k) => (r.err(k) ? `<small class="err" id="${r.id(k)}-err">${esc(r.err(k))}</small>` : '')
const tail = (c, r) => `${r.loose ? `<small class="err">${esc(r.loose)}</small>` : ''}${r.fe?.reason ? `<small class="err">${esc(t(r.fe.reason))}</small>` : ''}`
/** The 64 px tile at the top of an add sheet (the type's tint and icon). */
const tile = (ic, tone) => `<span class="rec-tile" style="background:color-mix(in oklab, ${tone} 13%, transparent);color:${tone}">${icon(ic, 28)}</span>`
/** OptionChip (sm, card surface) drawn as the sheet's default choice: the app's own field, not one the plan reads. */
const chipShown = (label, ic, on) => `<span class="oc${on ? ' on' : ''}">${icon(ic, 16)}${esc(label)}</span>`
const pencil = () => icon('pencil', 16, 2, 'hn-pen')
const firstAccount = (c) => (c.app.paymentMethods ?? []).find((p) => p.balance !== undefined)?.name ?? t('app.choose')

// ---- AddIncomeSheet: IncomeSheetForm mode "payday" with PaydayFormBody ----
function incomeSheet(c, q, r) {
  const often = r.def('often')
  const pick = r.val('often') ?? OFTEN.monthly
  const salary = /salary/i.test(r.val('name') ?? '') || !r.val('name')
  const types = ['salary', 'bonus', 'side_hustle', 'rental', 'gift', 'refund', 'other']
  const TYPE_IC = { salary: 'briefcase', bonus: 'gift', side_hustle: 'laptop', rental: 'building-2', gift: 'gift', refund: 'undo-2', other: 'wallet' }
  const amt = Number(String(r.val('amount') ?? '').replace(/,/g, ''))
  const line = !amt ? t(salary ? 'app.inc.each_salary' : 'app.inc.each_time') : ''
  const seg = often ? segmented(t('app.inc.how_often'), OFTEN_UI.map(([o, k]) => [often.options.indexOf(o), t(k)]).filter(([n]) => n >= 0), often.options.indexOf(pick), 'fPick', (n) => ({ id: q.id, key: r.key('often'), n })) : ''
  const rows = [
    pick === OFTEN.varies ? '' : dayRow(q, r, 'day', t(salary ? 'app.inc.salary_day' : 'app.inc.arrives_on')),
    pick === OFTEN.twice && r.has('day2') ? dayRow(q, r, 'day2') : '',
    pick === OFTEN.weekly && r.has('next') ? dateRow(q, r, 'next') : '',
    staticRow(t('app.inc.into'), firstAccount(c)),
  ].join('')
  const body = `<div class="rec-chips">${types.map((k) => chipShown(t(`app.inc.type.${k}`), TYPE_IC[k], salary ? k === 'salary' : k === 'other')).join('')}</div>
  ${amountHero({ id: r.id('amount'), label: t('app.inc.amount'), ...fset(q, r, 'amount'), value: r.val('amount') ?? '', unit: r.unit, line, err: r.err('amount'), top: `<div class="rec-hero">${tile(salary ? 'briefcase' : 'wallet', salary ? '#6366F1' : '#9898B0')}${nameField({ id: r.id('name'), label: t('app.inc.name'), ...fset(q, r, 'name'), value: r.val('name') ?? '', placeholder: t('app.type_name'), pencil: pencil(), err: r.err('name') })}</div>` })}
  ${seg ? `<section class="sg"><h3 class="sg-l">${t('app.inc.how_often')}</h3>${seg}</section>` : ''}
  ${sheetGroup(rows)}${errLine(r, 'day')}${errLine(r, 'often')}
  ${sheetGroup(`<p class="in-row">${t(pick === OFTEN.varies ? 'app.inc.no_fixed' : 'app.inc.expects')}</p>`, t(pick === OFTEN.varies ? 'app.inc.how_it_works' : salary ? 'app.inc.next_salaries' : 'app.inc.next_dates'))}${tail(c, r)}`
  return sheet({ title: t('app.inc.title'), attrs: ' data-record="income"', body, footer: `${!amt ? `<p class="fine wait">${t('app.inc.need_amount')}</p>` : ''}${btn(t('app.inc.cta'), 'fSave', { id: q.id }, { cls: 'primary' })}` })
}

// ---- Debts: AddDebtOptionSheet's kinds, then AddBorrowForm, AddInstallmentForm or the credit-card sheet ----
function debtChooser(q, r) {
  const who = r.def('who')
  return sheet({ title: t('app.debt.add_title'), sub: t('app.debt.add_sub'), attrs: ' data-record="debt"', body: `<div class="opt-list" role="group" aria-label="${esc(t('app.debt.add_title'))}">${who.options.map((o, n) => btnRow(q, r, o, n)).join('')}</div>` })
}
// The app's own title and subtitle where its chooser has the kind (card, installment plan); borrowed money otherwise.
const KIND_COPY = { [WHO.card]: ['app.debt.opt.card', 'app.debt.opt.card_sub'], [WHO.shop]: ['app.debt.opt.install', 'app.debt.opt.install_sub'] }
const btnRow = (q, r, o, n) => tapOpt(KIND_COPY[o] ? t(KIND_COPY[o][0]) : engPlain(o), KIND_COPY[o] ? t(KIND_COPY[o][1]) : t('app.debt.opt.borrow_sub'), KIND_UI[o] ?? ['user', 'var(--color-brand-amber)'], { id: q.id, key: r.key('who'), n })
const tapOpt = (title, sub, [ic, tone], params) => tap(`<span class="opt-ic" style="background:color-mix(in oklab, ${tone} 14%, transparent);color:${tone}">${icon(ic, 18)}</span><span class="opt-t"><span class="opt-title">${esc(title)}</span><span class="opt-sub">${esc(sub)}</span></span><span class="opt-tick"></span>`, 'fPick', params, { cls: 'pick-opt' })

function borrowSheet(c, q, r, theyOwe) {
  const nameK = 'name'
  const amtK = theyOwe ? 'amount' : 'owed'
  const person = r.val(nameK)
  const line = theyOwe ? t('app.debt.owes_you', { p: person || t('app.debt.someone') }) : t('app.debt.you_owe', { p: person || t('app.debt.them') })
  const rows = [
    inputRow({ id: r.id(nameK), label: t('app.debt.person'), ...fset(q, r, nameK), value: person ?? '', placeholder: t('app.debt.person_ph'), err: r.err(nameK) }),
    staticRow(t('app.debt.date'), t('app.today'), { pill: 'calendar' }),
    theyOwe && r.has('when') ? dateRow(q, r, 'when') : '',
  ].join('')
  const plan = !theyOwe && (r.has('payment') || r.has('day')) ? sheetGroup([
    r.has('payment') ? inputRow({ id: r.id('payment'), label: r.label('payment'), ...fset(q, r, 'payment'), value: r.val('payment') ?? '', placeholder: '0', mode: 'decimal', amount: true, err: r.err('payment') }) : '',
    staticRow(t('app.debt.every'), t('app.month'), { pill: 'repeat' }),
    r.has('day') ? dayRow(q, r, 'day') : '',
  ].join(''), t('app.debt.plan')) : ''
  const body = `${amountHero({ id: r.id(amtK), label: t('app.inc.amount'), ...fset(q, r, amtK), value: r.val(amtK) ?? '', unit: r.unit, line, err: r.err(amtK) })}
  ${segmentedShown(t('app.debt.direction'), [['i', t('app.debt.i_owe')], ['o', t('app.debt.owed_to_me')]], theyOwe ? 'o' : 'i')}
  ${sheetGroup(rows)}${errLine(r, 'when')}${plan}${errLine(r, 'day')}${tail(c, r)}`
  return sheet({ title: t('app.debt.borrow_title'), attrs: ` data-record="${theyOwe ? 'lent' : 'debt'}"`, body, footer: btn(t('app.debt.cta_borrow'), 'fSave', { id: q.id }, { cls: 'primary' }) })
}

const ITEMS = [['phone', 'smartphone'], ['laptop', 'laptop'], ['appliance', 'refrigerator'], ['furniture', 'sofa'], ['car', 'car'], ['other', 'package']]
function installmentSheet(c, q, r) {
  const body = `<div class="rec-chips">${ITEMS.map(([k, ic], i) => chipShown(t(`app.debt.item.${k}`), ic, i === 0)).join('')}</div>
  ${amountHero({ id: r.id('owed'), label: r.label('owed'), ...fset(q, r, 'owed'), value: r.val('owed') ?? '', unit: r.unit, err: r.err('owed'), top: `<div class="rec-hero">${tile('smartphone', 'var(--color-brand-primary)')}${nameField({ id: r.id('name'), label: t('app.debt.item_name'), ...fset(q, r, 'name'), value: r.val('name') ?? '', placeholder: t('app.type_name'), pencil: pencil(), err: r.err('name') })}</div>` })}
  ${segmentedShown(t('app.debt.enter_how'), [['total', t('app.debt.total_price')], ['per', t('app.debt.per_payment')]], 'total')}
  ${sheetGroup([staticRow(t('app.debt.provider'), t('app.choose'), { muted: true }), staticRow(t('app.debt.starts'), t('app.today'), { pill: 'calendar' }), staticRow(t('app.debt.paid_with'), firstAccount(c))].join(''))}
  ${sheetGroup([r.has('payment') ? inputRow({ id: r.id('payment'), label: r.label('payment'), ...fset(q, r, 'payment'), value: r.val('payment') ?? '', placeholder: '0', mode: 'decimal', amount: true, err: r.err('payment') }) : '', staticRow(t('app.debt.every'), t('app.month'), { pill: 'repeat' }), r.has('day') ? dayRow(q, r, 'day') : ''].join(''), t('app.debt.payment_plan'))}${errLine(r, 'day')}${tail(c, r)}`
  return sheet({ title: t('app.debt.install_title'), attrs: ' data-record="debt"', body, footer: btn(t('app.debt.cta_install'), 'fSave', { id: q.id }, { cls: 'primary' }) })
}

function cardSheet(c, q, r) {
  const owedK = r.has('owed') ? 'owed' : 'balance'
  const body = `<span class="oc on">${icon('credit-card', 16)}${esc(t('app.card.locked'))}${icon('lock', 14)}</span>
  ${sheetGroup([staticRow(t('app.card.bank_or_wallet'), t('app.choose'), { muted: true }), staticRow(t('app.card.last4'), t('app.optional'), { muted: true }),
    r.has('name') ? inputRow({ id: r.id('name'), label: t('app.acc.name'), ...fset(q, r, 'name'), value: r.val('name') ?? '', placeholder: t('app.optional'), err: r.err('name') }) : '',
    staticRow(t('app.card.pays_from'), t('app.decide_later'), { muted: true }), staticRow(t('app.card.currency'), r.cur)].join(''))}
  <h3 class="h3-sec">${t('app.card.credit')}</h3>
  ${sheetGroup([r.has('limit') ? inputRow({ id: r.id('limit'), label: t('app.card.limit'), ...fset(q, r, 'limit'), value: r.val('limit') ?? '', placeholder: '30,000', mode: 'decimal', amount: true, err: r.err('limit') }) : staticRow(t('app.card.limit'), '30,000', { muted: true }),
    r.has(owedK) ? inputRow({ id: r.id(owedK), label: t('app.card.owed_now'), ...fset(q, r, owedK), value: r.val(owedK) ?? '', placeholder: '8,420', mode: 'decimal', amount: true, err: r.err(owedK) }) : '',
    r.has('payment') ? inputRow({ id: r.id('payment'), label: r.label('payment'), ...fset(q, r, 'payment'), value: r.val('payment') ?? '', placeholder: '0', mode: 'decimal', amount: true, err: r.err('payment') }) : '',
    r.has('rate') ? inputRow({ id: r.id('rate'), label: `${r.label('rate')} (${t('field.rate_unit')})`, ...fset(q, r, 'rate'), value: r.val('rate') ?? '', placeholder: '0', mode: 'decimal', amount: true, err: r.err('rate') }) : '',
    r.has('day') ? dayRow(q, r, 'day', t('app.card.due_day')) : staticRow(t('app.card.due_day'), t('app.choose'), { pill: 'calendar' })].join(''))}${errLine(r, 'day')}
  ${sheetGroup(staticRow(t('app.card.default_new'), t('app.sub.off'), { muted: true }))}${tail(c, r)}`
  return sheet({ title: t('app.card.title_credit'), attrs: ' data-record="debt"', body, footer: btn(t('app.card.cta_credit'), 'fSave', { id: q.id }, { cls: 'primary' }) })
}

// ---- NewGoalFlow (one page): category chips, the target with the goal's tile and name, finish line, fund it ----
const GOAL_CHIPS = [['vacation', 'plane'], ['house', 'house'], ['car', 'car'], ['education', 'graduation-cap'], ['wedding', 'heart'], ['custom', 'coins']]
function goalBody({ amount, name, finish, note }) {
  return `<div class="rec-chips">${GOAL_CHIPS.map(([k, ic]) => chipShown(t(k === 'custom' ? 'app.goal.custom' : `app.goal.cat.${k}`), ic, k === 'custom')).join('')}</div>
  ${amount(`<div class="rec-hero">${tile('coins', 'var(--color-cat-2)')}${name}</div>`)}
  ${sheetGroup(`${finish}${staticRow(t('app.goal.fund_it'), t('app.goal.add_myself'))}`)}
  <p class="sh-note">${icon('coins', 16)}<span dir="auto">${esc(note)}</span></p>`
}
function goalListSheet(c, q, r) {
  const body = goalBody({
    amount: (top) => amountHero({ id: r.id('amount'), label: t('app.goal.target'), ...fset(q, r, 'amount'), value: r.val('amount') ?? '', unit: r.unit, err: r.err('amount'), top }),
    name: nameField({ id: r.id('name'), label: t('app.goal.name_aria'), ...fset(q, r, 'name'), value: r.val('name') ?? '', placeholder: t('app.goal.name_ph'), pencil: pencil(), err: r.err('name') }),
    finish: r.has('by') ? dateRow(q, r, 'by', t('app.goal.finish_line')) : '',
    note: t('app.goal.pocket', { name: r.val('name') || t('app.goal.name_ph') }),
  })
  return sheet({ title: t('app.goal.title'), attrs: ' data-record="goal"', body: `${body}${errLine(r, 'by')}${tail(c, r)}`, footer: btn(t('app.goal.cta'), 'fSave', { id: q.id }, { cls: 'primary' }) })
}

// ---- AddSubscriptionSheet, the configure step for a service typed by name ----
function subSheet(c, q, r) {
  const name = r.val('name')
  const shown = name ? engPlain(name) : ''
  const initials = (shown || '?').slice(0, 2).toUpperCase()
  const body = `${amountHero({ id: r.id('amount'), label: t('app.inc.amount'), ...fset(q, r, 'amount'), value: r.val('amount') ?? '', unit: r.unit, err: r.err('amount'), top: `<div class="rec-hero"><span class="sub-tile">${esc(initials)}</span></div>` })}
  ${sheetGroup([inputRow({ id: r.id('name'), label: t('app.sub.service'), ...fset(q, r, 'name'), value: name ?? '', placeholder: t('app.optional'), err: r.err('name') }), staticRow(t('app.sub.first_charge'), t('app.today'), { pill: 'calendar' }), staticRow(t('app.debt.every'), t('app.month'), { pill: 'repeat' }), staticRow(t('app.debt.paid_with'), firstAccount(c)), staticRow(t('app.sub.remind'), t('app.sub.on'))].join(''), '', t('app.sub.tracked'))}${tail(c, r)}`
  return sheet({ title: t('app.sub.title'), attrs: ' data-record="subscription"', body, footer: btn(shown ? t('app.sub.cta', { name: shown }) : t('app.sub.title'), 'fSave', { id: q.id }, { cls: 'primary' }) })
}

// ---- AddHoldingSheet (Pocket and Investment tabs) with PocketFormSheet's amount ----
function savingsSheet(c, q, r) {
  const kind = r.def('kind')
  const v = r.val('kind')
  const gold = /gold/i.test(v ?? '')
  const kinds = kind ? `<p class="sg-l">${t('app.sav.kind')}</p><div class="prov-list">${kind.options.map((o, n) => tapKind(engPlain(o), SAV_UI[o] ?? ['wallet', '#35D46F'], v === o, { id: q.id, key: r.key('kind'), n })).join('')}</div>` : ''
  const karat = gold && r.has('karat') ? `<section class="sg"><h3 class="sg-l">${esc(r.label('karat'))}</h3>${segmented(r.label('karat'), r.def('karat').options.map((o, n) => [n, engPlain(o)]), r.def('karat').options.indexOf(r.val('karat')), 'fPick', (n) => ({ id: q.id, key: r.key('karat'), n }))}</section>` : ''
  const body = `${segmentedShown(t('app.sav.tabs'), [['p', t('app.sav.pocket')], ['i', t('app.sav.investment')]], gold ? 'i' : 'p')}${kinds}${errLine(r, 'kind')}
  ${amountHero({ id: r.id('amount'), label: r.label('amount'), ...fset(q, r, 'amount'), value: r.val('amount') ?? '', unit: gold ? `<span class="ah-unit">g</span>` : r.unit, err: r.err('amount') })}
  ${r.has('name') ? sheetGroup(inputRow({ id: r.id('name'), label: t('app.acc.name'), ...fset(q, r, 'name'), value: r.val('name') ?? '', placeholder: t('app.optional'), err: r.err('name') })) : ''}${karat}${tail(c, r)}`
  return sheet({ title: gold ? t('app.sav.cta_invest') : t('app.sav.title'), sub: t('app.sav.sub'), attrs: ' data-record="savings"', body, footer: btn(gold ? t('app.sav.cta_invest') : t('app.sav.cta'), 'fSave', { id: q.id }, { cls: 'primary' }) })
}
const tapKind = (title, [ic, tone], on, params) => tap(`<span class="opt-ic" style="background:color-mix(in oklab, ${tone} 16%, transparent);color:${tone}">${icon(ic, 20)}</span><span class="opt-title">${esc(title)}</span>`, 'fPick', params, { cls: `prov kind${on ? ' on' : ''}`, pressed: on })

/** The record's real sheet for a question about it; questions the app files on a record but asks of one detail (a
 * card's due day, a debt's rate) keep the sheet's frame with the question's own fields. */
export function recordSheet(c, qid) {
  const { plan, s } = c
  const q = plan.questions.find((x) => x.id === qid)
  const kind = recordKindOf(q)
  if (!q || !kind) return ''
  const r = rowOf(c, q)
  const fam = q.id.split(':')[0]
  if (fam === 'income.any') return incomeSheet(c, q, r)
  if (fam === 'debts.any' || fam === 'debts.more') {
    const who = r.val('who')
    if (!who) return debtChooser(q, r)
    if (who === WHO.card) return cardSheet(c, q, r)
    if (who === WHO.shop) return installmentSheet(c, q, r)
    return borrowSheet(c, q, r, false)
  }
  if (fam === 'owed.to.you') return borrowSheet(c, q, r, true)
  if (fam === 'goals.any') return goalListSheet(c, q, r)
  if (fam === 'subs.any') return subSheet(c, q, r)
  if (fam === 'savings.any') return savingsSheet(c, q, r)
  if (fam === 'card.balance') return cardSheet(c, q, r)
  const fe = s.formErr[q.id]
  return sheet({ title: askText(q), sub: eng(q.strings?.why, q.why), attrs: ` data-record="${kind}"`, body: `<div class="answer">${questionForm(q, s.form[q.id], fe?.errors ?? [], s)}</div>${fe?.reason ? `<small class="err">${esc(t(fe.reason))}</small>` : ''}`, footer: savesOnTap(q) ? `<p class="fine wait">${t('build.tap_to_save')}</p>` : btn(t('rec.save'), 'fSave', { id: q.id }, { cls: 'primary' }) })
}

/** What the tour left, one row per record, each opening its own sheet to correct the amount. */
function rows(c) {
  const { app, plan } = c
  const f = (amt, cur) => money(toMinor(amt, cur), cur)
  const row = (kind, r, title, value, extra = '') => `<div class="kv rec-row" data-rec="${esc(r.id)}"><span>${esc(title)}${extra}</span><span>${esc(value)}${btn(t('rec.edit'), 'sheet', { id: `edit:${r.id}` }, { cls: 'ghost tiny', label: t('rec.edit_label', { a: title }), controls: c.s.sheet === `edit:${r.id}` ? 'open' : 'shut' })}</span></div>`
  const out = []
  for (const i of app.incomeSources ?? []) { const inc = c.profile.incomes?.find((x) => x.id === i.id); out.push(row('income', i, i.name, inc ? perPay(inc, plan) : f(i.amount, i.currency), i.nextPayday ? `<small> ${t('rec.next_payday', { a: dayY(i.nextPayday) })}</small>` : '')) }
  for (const p of (app.paymentMethods ?? []).filter((x) => x.balance !== undefined)) out.push(row('account', p, p.name, f(p.balance, p.currency)))
  for (const p of (app.paymentMethods ?? []).filter((x) => /card/.test(x.type))) out.push(`<div class="kv rec-row"><span>${esc(p.name)}</span><span>${chip(p.type === 'credit_card' ? t('rec.credit_card') : t('rec.debit_card'))}</span></div>`)
  for (const sv of app.savingsAccounts ?? []) out.push(row('savings', sv, sv.name, f(sv.currentBalance, sv.currency), sv.heldInPaymentMethodId ? `<small> ${t('rec.inside', { a: app.paymentMethods.find((x) => x.id === sv.heldInPaymentMethodId)?.name ?? '' })}</small>` : ''))
  for (const h of app.holdings ?? []) out.push(`<div class="kv rec-row"><span>${esc(h.name)}</span><span class="num">${esc(h.assetType === 'gold' ? t('fmt.gold', { g: h.quantity, karat: t(`fmt.karat.${{ 24: 999, 22: 916, 21: 875, 18: 750 }[h.karat] ?? 875}`) }) : f(h.value, h.currency))}</span></div>`)
  for (const d of (app.debts ?? []).filter((x) => x.direction === 'they_owe')) out.push(row('lent', d, d.name, f(d.balance, d.currency), `<small> ${t('rec.owes_you')}</small>`))
  for (const d of (app.debts ?? []).filter((x) => x.direction !== 'they_owe')) out.push(row('debt', d, d.name, d.balance != null ? f(d.balance, d.currency) : t('card.not_known'), d.installmentAmount ? `<small> ${t('rec.a_month', { a: f(d.installmentAmount, d.currency) })}</small>` : ''))
  for (const g of app.goals ?? []) out.push(row('goal', g, g.name, g.targetAmount != null ? f(g.targetAmount, g.currency) : t('card.not_known'), g.targetDate ? `<small> ${t('rec.by', { a: dayY(g.targetDate) })}</small>` : ''))
  for (const sb of app.subscriptions ?? []) out.push(row('subscription', sb, sb.name, f(sb.amount, sb.currency)))
  return out
}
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

/** What I know (studio/KnownSheet.tsx): the tour's records, where you live and plan, and the parts of your money. */
export function knownSheet(c) {
  const { plan, start, app } = c
  const tour = app.profile.financialProfile.onboarding?.tour
  const list = rows(c)
  const body = `<p class="lead" data-known="${plan.quality.knownPercent ?? ''}">${esc(knownLine(plan))}</p>
  ${notPlaced(c)}
  <div class="label">${t('known.from_app')}</div>
  ${list.length ? `<div class="card">${list.join('')}</div>` : `<p class="fine">${t('known.no_records')}</p>`}
  <div class="row">${btn(t('known.add_account'), 'pickOpen', { id: 'provider|known' }, { cls: 'ghost tiny' })}</div>
  ${tour ? `<p class="fine" data-tour="1">${esc(t('known.tour', { a: TOUR_STOPS.filter((x) => ['done', 'none'].includes(tour.status?.[x])).length, b: TOUR_STOPS.length }))}</p>` : ''}
  <div class="rows">${pickerRow(t('known.where'), countryName(start.country), 'country|known')}${pickerRow(t('known.cur'), curName(start.planCur), 'plancur|known')}</div>
  <p class="fine" data-pack="1">${t(`known.pack.${packNote(plan, start.country)}`, { country: esc(countryName(start.country)), date: packDate(start.country) ? dayY(packDate(start.country)) : '' })}</p>
  <div class="label">${t('build.parts_of_money')}</div>
  <div class="card">${plan.quality.checklist.map((d) => `<div class="kv"><span>${esc(engPlain(d.label))}</span><span>${chip(...STATUS[d.status])}</span></div>`).join('')}</div>`
  return sheet({ title: t('known.title'), cls: 'known-sheet', body, footer: btn(t('known.close'), 'sheetClose', {}, { cls: 'primary' }) })
}

/** A record's own sheet in edit mode, to correct its main amount (the tour wrote it; the builder never overwrites it by
 * itself): the sheet's AmountHero, the record's name as the title. */
const EDIT_TILE = { account: ['landmark', 'var(--color-cat-5)'], income: ['briefcase', '#6366F1'], subscription: ['repeat', 'var(--color-cat-6)'], savings: ['vault', 'var(--color-cat-1)'], debt: ['landmark', 'var(--color-cat-3)'], lent: ['hand-coins', 'var(--color-brand-amber)'], goal: ['target', 'var(--color-cat-2)'] }
export function editSheet(c, id) {
  const { app, s } = c
  const x = recordOf(app, id)
  if (!x) return ''
  const kind = { paymentMethods: 'account', incomeSources: 'income', subscriptions: 'subscription', savingsAccounts: 'savings', debts: x.r.direction === 'they_owe' ? 'lent' : 'debt', goals: 'goal' }[x.kind]
  const cur = x.r.currency ?? c.start.planCur
  const err = s.err?.key === `rec:${id}` ? t(s.err.text) : null
  const [ic, tone] = EDIT_TILE[kind]
  // An account: AddAccountSheet in edit mode (Bank or Wallet, Balance today and its line, the provider and name rows).
  if (kind === 'account') return sheet({ title: x.r.name, sub: t('rec.correct'), attrs: ' data-record="account"', body: `${segmentedShown(t('app.acc.type'), [['bank', t('app.acc.bank')], ['wallet', t('app.acc.wallet')]], /wallet/.test(x.r.type) ? 'wallet' : 'bank')}
  ${amountHero({ id: `f-rec-${id}`, label: t('app.acc.balance_today'), type: 'recAmt', params: { id }, value: x.r[AMOUNT_FIELD[x.kind]] ?? '', unit: `<span class="ah-unit">${esc(cur)}</span>`, line: t('app.acc.from_bank'), err })}
  ${sheetGroup(`${staticRow(t(/wallet/.test(x.r.type) ? 'app.acc.wallet' : 'app.acc.bank'), x.r.provider ?? x.r.name)}${staticRow(t('app.acc.name'), x.r.name)}`)}`, footer: btn(t('rec.done'), 'sheetClose', {}, { cls: 'primary' }) })
  return sheet({ title: x.r.name, sub: t('rec.correct'), attrs: ` data-record="${kind}"`, body: amountHero({ id: `f-rec-${id}`, label: t(`rec.amount.${kind}`, { cur }), type: 'recAmt', params: { id }, value: x.r[AMOUNT_FIELD[x.kind]] ?? '', unit: `<span class="ah-unit">${esc(cur)}</span>`, line: t(`rec.amount.${kind}`, { cur }), err, top: `<div class="rec-hero">${tile(ic, tone)}</div>` }), footer: btn(t('rec.done'), 'sheetClose', {}, { cls: 'primary' }) })
}

/** The category of a told number, by name (never its key). */
export const catName = (cat) => (CATS[cat] ? labelText(CATS[cat].label) : '')

/** "A new goal", from "Plan a big goal": NewGoalFlow, written as a goal record. */
export function goalSheet(c) {
  const { s } = c
  const g = s.newGoal
  const err = (k) => (s.err?.key === k ? t(s.err.text) : null)
  const body = goalBody({
    amount: (top) => amountHero({ id: 'f-goal-target', label: t('app.goal.target'), type: 'goalTarget', value: g.target, unit: `<span class="ah-unit">${esc(c.start.planCur)}</span>`, err: err('goal:target'), top }),
    name: nameField({ id: 'f-goal-name', label: t('app.goal.name_aria'), type: 'goalName', value: g.name, placeholder: t('app.goal.name_ph'), pencil: pencil() }),
    finish: pickerRow(t('app.goal.finish_line'), g.deadline ? dayY(g.deadline) : t('app.choose'), 'date|goal|deadline', { pill: 'calendar' }),
    note: t('app.goal.pocket', { name: g.name || t('app.goal.name_ph') }),
  })
  return sheet({ title: t('app.goal.title'), sub: t('goalpick.sheet_lead'), attrs: ' data-record="goal"', body: `${body}${err('goal:new') ? `<small class="err">${esc(err('goal:new'))}</small>` : ''}`, footer: btn(t('app.goal.cta'), 'goalSave', {}, { cls: 'primary' }) })
}
