// The app's own records inside the builder (document 24, rules 5 and 6). Every question the app files on a record opens
// THAT record's real sheet, reproduced from its source with its fields in their order, its copy and its button:
// income (modals/AddIncomeSheet -> IncomeSheetForm -> income/PaydayFormBody), debt (debts/redesign AddDebtOptionSheet,
// AddBorrowForm, AddInstallmentForm; a card is payments/PaymentMethodSetupSheet as AddCreditCardSheet opens it), money
// owed to you (AddBorrowForm on "Owed to me"), goal (goals/new/NewGoalFlow), subscription (AddSubscriptionSheet,
// the configure step), savings (savings-v3/AddHoldingSheet), account (accounts/AddAccountSheet).
// A question about one detail (a card's due day, a debt's payment) opens the same sheet in edit mode with the record's
// values: its own field sits in its slot, and anything the sheet has no slot for is asked at the top of the sheet.
// The fields the plan reads are the question's own (fSet, fPick, the pickers); the app's other fields are editable too
// (appSet, appPick, pickers with an "app|" target) and are saved on the record as appFields. Save goes through fSave,
// the one write path per record (rule 6).
import { esc, btn, tap, chip, amountHero, inputRow, nameField } from '../ui.js'
import { t, money, said, askText, eng, engPlain, labelText, dayY, ord, STATUS } from '../copy.js'
import { toMinor } from '../engine/money.js'
import { questionForm, savesOnTap, curPicker } from './fields.js'
import { pickerRow, staticRow, sheetGroup, segmented, segmentedShown, icon, sheet } from './kit.js'
import { countryName, curName, packOf, packDate } from '../places.js'
import { recordOf, recordKindOf, AMOUNT_FIELD } from '../model.js'
export { recordKindOf }
import { notPlaced } from './cards.js'
import { OFTEN, OFTEN_UI, WHO, KIND_UI, SAV_UI, APP_OPTS, REC_PROP, SLOT_ALIAS, FREQ } from '../recmap.js'
import { CATS } from '../engine/catalog.js'

/** Each pay and a month, as the income sheet shows it ("15,000 each pay, about EGP 30,000 a month"). */
export function perPay(i, plan) {
  const n = plan.n.incomes.find((x) => x.id === i.id)
  if (!i.value?.cur) return said(i.value)
  if (i.cadence?.type === 'monthly') return t('income.per_month', { a: said(i.value) })
  if (i.cadence?.type === 'irregular') return t('income.typical_month', { a: said(i.value) })
  return `${t('income.each_pay', { a: said(i.value) })}${n ? t('income.about_a_month', { a: money(n.typical, plan.cur) }) : ''}`
}

/** The app record a question is about (the id after the family), with the debt behind a card. */
function recOfQ(c, q) {
  const id = String(q.id).split(':')[1]
  const x = id ? recordOf(c.app, id) : null
  const debt = x?.kind === 'paymentMethods' ? (c.app.debts ?? []).find((d) => d.linkedPaymentMethodId === id) : null
  return x ? { ...(debt ?? {}), ...x.r, kind: x.kind, debtType: debt?.debtType ?? x.r.debtType } : null
}

// ---- one sheet's reading of its question: each slot's field (wired) or the record's value (shown) ----
function rowOf(c, q, kind) {
  const lf = q.fields.find((f) => f.kind === 'list')
  const form = c.s.form[q.id] ?? {}
  const errs = c.s.formErr[q.id]?.errors ?? []
  const alias = SLOT_ALIAS[String(q.id).split(':')[0]] ?? {}
  const fk = (slot) => alias[slot] ?? slot
  const key = (slot) => (lf ? `${lf.key}.0.${fk(slot)}` : fk(slot))
  const def = (slot) => (lf ? lf.rows.find((r) => r.key === fk(slot)) : q.fields.find((f) => f.key === fk(slot)))
  const used = new Set()
  const has = (slot) => { const d = def(slot); if (d) used.add(d.key); return Boolean(d) }
  const rec = lf ? null : recOfQ(c, q)
  const prop = REC_PROP[kind] ?? {}
  const val = (slot) => (lf ? form[lf.key]?.[0]?.[fk(slot)] : def(slot) ? form[fk(slot)] : undefined)
  /** What the slot shows: the typed value, else (a detail question) the record's own. */
  const shown = (slot) => val(slot) ?? (rec && prop[slot] ? rec[prop[slot]] : undefined)
  const err = (slot) => errs.filter((e) => e.key === key(slot)).map((e) => engPlain(e.message)).join(' ') || null
  const id = (slot) => `rec-${q.id}-${slot}`.replace(/[^\w-]/g, '_')
  const label = (slot) => eng(def(slot)?.strings?.label, def(slot)?.label)
  const curKey = lf ? lf.key : (q.fields.find((f) => f.kind === 'amount')?.key ?? 'amount')
  const cur = form[`${curKey}@cur`] ?? (lf ? lf.rows.find((r) => r.kind === 'amount')?.cur : q.fields.find((f) => f.kind === 'amount')?.cur) ?? rec?.currency ?? c.plan.cur
  const keys = lf ? lf.rows.map((x) => `${lf.key}.0.${x.key}`) : q.fields.map((f) => f.key)
  const loose = () => errs.filter((e) => !e.key || !keys.some((k) => String(e.key) === k || String(e.key).startsWith(`${k}.`))).map((e) => engPlain(e.message)).join(' ')
  const hasAmount = lf ? true : q.fields.some((f) => f.kind === 'amount')
  const unit = hasAmount ? curPicker(c.s, `q|${q.id}|${curKey}`, cur) : `<span class="ah-unit">${esc(cur)}</span>`
  return { lf, key, def, val, shown, err, id, label, cur, unit, loose, has, used, rec, fe: c.s.formErr[q.id], owner: q.id }
}
const fset = (q, r, k) => ({ type: 'fSet', params: { id: q.id, key: r.key(k) } })
const dayValue = (v) => (v ? t('fields.the_a', { a: ord(Number(v)) }) : t('app.choose'))
const isoValue = (v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? dayY(v) : t('app.choose'))
const errLine = (r, k) => (r.err(k) ? `<small class="err" id="${r.id(k)}-err">${esc(r.err(k))}</small>` : '')
/** A day slot: the question's own day picker, or the record's day shown. */
const daySlot = (q, r, k, label) => (r.has(k) ? pickerRow(label ?? r.label(k), dayValue(r.val(k)), `day|q|${q.id}|${r.key(k)}`, { pill: 'calendar' }) : r.shown(k) ? staticRow(label ?? '', dayValue(r.shown(k)), { pill: 'calendar' }) : '')
const dateSlot = (q, r, k, label) => (r.has(k) ? pickerRow(label ?? r.label(k), isoValue(r.val(k)), `date|q|${q.id}|${r.key(k)}`, { pill: 'calendar' }) : r.shown(k) ? staticRow(label ?? '', isoValue(r.shown(k)), { pill: 'calendar' }) : '')
/** An amount in a row (InputRow): the question's field, or the record's figure shown. */
const amtSlot = (q, r, k, label, ph = '0') => (r.has(k) ? inputRow({ id: r.id(k), label: label ?? r.label(k), ...fset(q, r, k), value: r.val(k) ?? '', placeholder: ph, mode: 'decimal', amount: true, err: r.err(k) }) : r.shown(k) != null ? staticRow(label ?? '', Number(r.shown(k)).toLocaleString('en-US')) : '')
/** The sheet's AmountHero on a slot: wired, or the record's figure shown in the same place. */
const heroSlot = (q, r, k, label, line = '', top = '') => (r.has(k)
  ? amountHero({ id: r.id(k), label: label ?? r.label(k), ...fset(q, r, k), value: r.val(k) ?? '', unit: r.unit, line, err: r.err(k), top })
  : `<div class="amount-hero">${top}<div class="ah-row" dir="ltr"><span class="ah-label">${esc(r.shown(k) != null ? Number(r.shown(k)).toLocaleString('en-US') : '0')}</span><span class="ah-unit">${esc(r.cur)}</span></div>${line ? `<p class="ah-line">${esc(line)}</p>` : ''}</div>`)
/** HeroNameField on a slot: wired, or the record's name shown. */
const nameSlot = (q, r, k, label, ph) => (r.has(k) ? nameField({ id: r.id(k), label, ...fset(q, r, k), value: r.val(k) ?? '', placeholder: ph, pencil: pencil(), err: r.err(k) }) : `<p class="hn-label"><span class="hn-shown">${esc(r.shown(k) ?? '')}</span></p>`)
const textSlot = (q, r, k, label, ph) => (r.has(k) ? inputRow({ id: r.id(k), label, ...fset(q, r, k), value: r.val(k) ?? '', placeholder: ph, err: r.err(k) }) : r.shown(k) ? staticRow(label, r.shown(k)) : '')

// ---- the app's own fields: editable, saved on the record (appFields) ----
const appVal = (c, owner, k, d) => c.s.appf?.[owner]?.[k] ?? d
const chipsApp = (c, owner, k, def, label, ic) => `<div class="rec-chips" role="group" aria-label="${esc(label)}">${APP_OPTS[k].map((v, n) => { const on = appVal(c, owner, k, def) === v; return tap(`${icon(ic(v), 16)}<span>${esc(t(`${k === 'goalCat' ? 'app.goal.cat' : k === 'itemType' ? 'app.debt.item' : 'app.inc.type'}.${v}`))}</span>`, 'appPick', { id: owner, key: k, n }, { cls: `oc${on ? ' on' : ''}`, pressed: on }) }).join('')}</div>`
const segApp = (c, owner, k, def, name, lab) => segmented(name, APP_OPTS[k].map((v, n) => [n, lab(v)]), APP_OPTS[k].indexOf(appVal(c, owner, k, def)), 'appPick', (n) => ({ id: owner, key: k, n }))
const textApp = (c, owner, k, label, ph = '', mode = 'text') => inputRow({ id: `app-${owner}-${k}`.replace(/[^\w-]/g, '_'), label, type: 'appSet', params: { id: owner, key: k }, value: appVal(c, owner, k, ''), placeholder: ph, mode })
const accLabel = (c, id) => (c.start.accounts ?? []).find((a) => a.id === id)?.label ?? (c.app.paymentMethods ?? []).find((p) => p.id === id)?.name ?? id
const firstAccount = (c) => (c.app.paymentMethods ?? []).find((p) => p.balance !== undefined)?.id ?? null
const accountApp = (c, owner, k, label, def = firstAccount(c)) => { const v = appVal(c, owner, k, def); return pickerRow(label, v ? accLabel(c, v) : t('app.choose'), `account|app|${owner}|${k}`, { empty: !v }) }
const dateApp = (c, owner, k, label, def = null) => { const v = appVal(c, owner, k, def); return pickerRow(label, v ? isoValue(v) : t('app.today'), `date|app|${owner}|${k}`, { pill: 'calendar' }) }
const dayApp = (c, owner, k, label) => { const v = appVal(c, owner, k, null); return pickerRow(label, v ? dayValue(v) : t('app.choose'), `day|app|${owner}|${k}`, { pill: 'calendar' }) }
const providerApp = (c, owner, k, label) => { const v = appVal(c, owner, k, null); return pickerRow(label, v ?? t('app.choose'), `provider|app|${owner}|${k}`, { empty: !v }) }
// AddConfigureStep's "Every": a PickerRow with the value as a pill (a Repeat icon), opening an OptionSheet.
const optApp = (c, owner, k, label, def, lab) => pickerRow(label, lab(appVal(c, owner, k, def)), `appopt|app|${owner}|${k}`, { pill: 'repeat' })
const onOff = (c, owner, k, label, def) => `<div class="in-row"><span class="in-row-l">${esc(label)}</span><span class="pr-value">${segApp(c, owner, k, def, label, (v) => t(v === 'on' ? 'app.sub.on' : 'app.sub.off'))}</span></div>`

/** Whatever the question asks that the sheet has no slot for, asked at the top of the sheet in the real controls. */
function asked(c, q, r) {
  if (r.lf) return ''
  const rest = q.fields.filter((f) => !r.used.has(f.key))
  if (!rest.length) return ''
  const fe = c.s.formErr[q.id]
  return `<section class="sg"><h3 class="sg-l">${esc(askText(q))}</h3><div class="answer">${questionForm({ ...q, fields: rest, idPrefix: 'sh' }, c.s.form[q.id], (fe?.errors ?? []).filter((e) => rest.some((f) => String(e.key).split('.')[0] === f.key)), c.s)}</div></section>`
}
const tail = (c, r) => { const l = r.loose(); return `${l ? `<small class="err">${esc(l)}</small>` : ''}${r.fe?.reason ? `<small class="err">${esc(t(r.fe.reason))}</small>` : ''}` }
/** The footer: the sheet's add button, "Save changes" for a detail question, or the tap-to-save note. */
const save = (q, r, label) => (savesOnTap(q) ? `<p class="fine wait">${t('build.tap_to_save')}</p>` : btn(r.lf ? label : t('app.save_changes'), 'fSave', { id: q.id }, { cls: 'primary' }))
/** The 64 px tile at the top of an add sheet (the type's tint and icon). */
const tile = (ic, tone) => `<span class="rec-tile" style="background:color-mix(in oklab, ${tone} 13%, transparent);color:${tone}">${icon(ic, 28)}</span>`
const pencil = () => icon('pencil', 16, 2, 'hn-pen')

// ---- AddIncomeSheet: IncomeSheetForm mode "payday" with PaydayFormBody ----
const TYPE_IC = { salary: 'briefcase', bonus: 'gift', side_hustle: 'laptop', rental: 'building-2', gift: 'gift', refund: 'undo-2', other: 'wallet' }
const TYPE_TONE = { salary: '#6366F1', bonus: '#EDC463', side_hustle: '#4DA3FF', rental: 'var(--color-cat-5)', gift: '#F472B6', refund: '#38BDF8', other: '#9898B0' }
function incomeSheet(c, q, r) {
  const o = r.owner
  const often = r.def('often')
  r.has('often')
  const pick = r.val('often') ?? (r.rec ? FREQ[r.rec.recurringFrequency] : null) ?? OFTEN.monthly
  const name = r.shown('name') ?? ''
  const typeDef = r.rec?.sourceType && APP_OPTS.incType.includes(r.rec.sourceType) ? r.rec.sourceType : /salary/i.test(name) || !name ? 'salary' : 'other'
  const type = appVal(c, o, 'incType', typeDef)
  const salary = type === 'salary'
  const amt = Number(String(r.shown('amount') ?? '').replace(/,/g, ''))
  const line = !amt ? t(salary ? 'app.inc.each_salary' : 'app.inc.each_time') : ''
  const seg = often ? segmented(t('app.inc.how_often'), OFTEN_UI.map(([x, k]) => [often.options.indexOf(x), t(k)]).filter(([n]) => n >= 0), often.options.indexOf(pick), 'fPick', (n) => ({ id: q.id, key: r.key('often'), n }))
    : segmentedShown(t('app.inc.how_often'), OFTEN_UI.map(([x, k]) => [x, t(k)]), pick)
  const rows = [
    pick === OFTEN.varies ? '' : daySlot(q, r, 'day', t(salary ? 'app.inc.salary_day' : 'app.inc.arrives_on')),
    pick === OFTEN.twice && r.has('day2') ? daySlot(q, r, 'day2') : '',
    pick === OFTEN.weekly && r.has('next') ? dateSlot(q, r, 'next') : '',
    accountApp(c, o, 'into', t('app.inc.into'), r.rec?.paymentMethodId ?? firstAccount(c)),
  ].join('')
  const body = `\u0001${chipsApp(c, o, 'incType', typeDef, t('app.inc.type.salary'), (v) => TYPE_IC[v])}
  ${heroSlot(q, r, 'amount', t('app.inc.amount'), line, `<div class="rec-hero">${tile(TYPE_IC[type], TYPE_TONE[type])}${nameSlot(q, r, 'name', t('app.inc.name'), t('app.type_name'))}</div>`)}
  <section class="sg"><h3 class="sg-l">${t('app.inc.how_often')}</h3>${seg}</section>
  ${sheetGroup(rows)}${errLine(r, 'day')}${errLine(r, 'often')}
  ${sheetGroup(`<p class="sg-body">${t(pick === OFTEN.varies ? 'app.inc.no_fixed' : 'app.inc.expects')}</p>`, t(pick === OFTEN.varies ? 'app.inc.how_it_works' : salary ? 'app.inc.next_salaries' : 'app.inc.next_dates'))}
  ${sheetGroup(textApp(c, o, 'note', t('app.inc.add_note'), t('app.inc.note_ph')))}${tail(c, r)}`
  return sheet({ title: r.lf ? t('app.inc.title') : name || t('app.inc.title'), sub: r.lf ? '' : askText(q), attrs: ' data-record="income"', body, footer: `${r.lf && !amt ? `<p class="fine wait">${t('app.inc.need_amount')}</p>` : ''}${save(q, r, t('app.inc.cta'))}` })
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
const everyRow = (c, o) => `<div class="in-row"><span class="in-row-l">${t('app.debt.every')}</span><span class="pr-value">${segApp(c, o, 'every', 'month', t('app.debt.every'), (v) => t(`app.every.${v}`))}</span></div>`

function borrowSheet(c, q, r, theyOwe) {
  const o = r.owner
  const amtK = theyOwe ? 'amount' : 'owed'
  const person = r.shown('name')
  const line = theyOwe ? t('app.debt.owes_you', { p: person || t('app.debt.someone') }) : t('app.debt.you_owe', { p: person || t('app.debt.them') })
  const rows = [
    textSlot(q, r, 'name', t('app.debt.person'), t('app.debt.person_ph')),
    textApp(c, o, 'for', t('app.debt.for'), t('app.debt.for_ph')),
    dateApp(c, o, 'date', t('app.debt.date')),
    accountApp(c, o, 'account', t(theyOwe ? 'app.debt.paid_from' : 'app.debt.received_in')),
    theyOwe ? dateSlot(q, r, 'when') : '',
  ].join('')
  const plan = !theyOwe ? sheetGroup([amtSlot(q, r, 'payment'), everyRow(c, o), daySlot(q, r, 'day')].join(''), t('app.debt.plan')) : ''
  const body = `\u0001${heroSlot(q, r, amtK, t('app.inc.amount'), line)}
  ${segmentedShown(t('app.debt.direction'), [['i', t('app.debt.i_owe')], ['o', t('app.debt.owed_to_me')]], theyOwe ? 'o' : 'i')}
  ${sheetGroup(rows)}${errLine(r, 'when')}${plan}${errLine(r, 'day')}${tail(c, r)}`
  return sheet({ title: r.lf ? t('app.debt.borrow_title') : person || t('app.debt.borrow_title'), sub: r.lf ? '' : askText(q), attrs: ` data-record="${theyOwe ? 'lent' : 'debt'}"`, body, footer: save(q, r, t('app.debt.cta_borrow')) })
}

const ITEM_IC = { phone: 'smartphone', laptop: 'laptop', appliance: 'refrigerator', furniture: 'sofa', car: 'car', other: 'package' }
function installmentSheet(c, q, r) {
  const o = r.owner
  const item = appVal(c, o, 'itemType', 'phone')
  const body = `\u0001${chipsApp(c, o, 'itemType', 'phone', t('app.debt.item_name'), (v) => ITEM_IC[v])}
  ${heroSlot(q, r, 'owed', t('app.debt.total_price'), '', `<div class="rec-hero">${tile(ITEM_IC[item], 'var(--color-brand-primary)')}${nameSlot(q, r, 'name', t('app.debt.item_name'), t('app.type_name'))}</div>`)}
  ${segApp(c, o, 'planMode', 'total', t('app.debt.enter_how'), (v) => t(v === 'total' ? 'app.debt.total_price' : 'app.debt.per_payment'))}
  ${sheetGroup([providerApp(c, o, 'provider', t('app.debt.provider')), dateApp(c, o, 'starts', t('app.debt.starts')), accountApp(c, o, 'paidWith', t('app.debt.paid_with'))].join(''))}
  ${sheetGroup([amtSlot(q, r, 'payment'), everyRow(c, o), daySlot(q, r, 'day')].join(''), t('app.debt.payment_plan'))}${errLine(r, 'day')}${tail(c, r)}`
  return sheet({ title: r.lf ? t('app.debt.install_title') : r.shown('name') || t('app.debt.install_title'), sub: r.lf ? '' : askText(q), attrs: ' data-record="debt"', body, footer: save(q, r, t('app.debt.cta_install')) })
}

function cardSheet(c, q, r) {
  const o = r.owner
  const body = `\u0001<span class="oc on">${icon('credit-card', 16)}${esc(t('app.card.locked'))}${icon('lock', 14)}</span>
  ${sheetGroup([providerApp(c, o, 'bank', t('app.card.bank_or_wallet')), textApp(c, o, 'last4', t('app.card.last4'), t('app.optional'), 'numeric'),
    textSlot(q, r, 'name', t('app.acc.name'), t('app.optional')), accountApp(c, o, 'paysFrom', t('app.card.pays_from'), null), staticRow(t('app.card.currency'), r.cur)].join(''))}
  <h3 class="h3-sec">${t('app.card.credit')}</h3>
  ${sheetGroup([r.has('limit') ? amtSlot(q, r, 'limit', t('app.card.limit'), '30,000') : r.shown('limit') != null ? amtSlot(q, r, 'limit', t('app.card.limit')) : textApp(c, o, 'limit', t('app.card.limit'), '30,000', 'decimal'),
    amtSlot(q, r, 'owed', t('app.card.owed_now'), '8,420'), amtSlot(q, r, 'payment'),
    r.has('rate') ? inputRow({ id: r.id('rate'), label: `${r.label('rate')} (${t('field.rate_unit')})`, ...fset(q, r, 'rate'), value: r.val('rate') ?? '', placeholder: '0', mode: 'decimal', amount: true, err: r.err('rate') }) : '',
    r.has('day') || r.shown('day') ? daySlot(q, r, 'day', t('app.card.due_day')) : dayApp(c, o, 'dueDay', t('app.card.due_day'))].join(''))}${errLine(r, 'day')}
  ${sheetGroup(onOff(c, o, 'defaultNew', t('app.card.default_new'), 'off'))}${tail(c, r)}`
  return sheet({ title: r.lf ? t('app.card.title_credit') : r.shown('name') || t('app.card.title_credit'), sub: r.lf ? '' : askText(q), attrs: ' data-record="debt"', body, footer: save(q, r, t('app.card.cta_credit')) })
}

// ---- NewGoalFlow (one page): category chips, the target with the goal's tile and name, finish line, fund it ----
const GOAL_IC = { vacation: 'plane', house: 'house', car: 'car', education: 'graduation-cap', wedding: 'heart', custom: 'coins' }
const goalCat = (c, o) => chipsApp(c, o, 'goalCat', 'custom', t('app.goal.custom'), (v) => GOAL_IC[v])
const fundRow = (c, o) => `<div class="in-row stack"><span class="in-row-l">${t('app.goal.fund_it')}</span><span class="pr-value">${segApp(c, o, 'fundIt', 'share', t('app.goal.fund_it'), (v) => t(v === 'share' ? 'app.goal.share' : 'app.goal.add_myself'))}</span></div>`
const pocketNote = (name) => `<p class="sh-note">${icon('coins', 16)}<span dir="auto">${esc(name ? t('app.goal.pocket', { name }) : t('app.goal.pocket_unnamed'))}</span></p>`
function goalListSheet(c, q, r) {
  const o = r.owner
  const cat = appVal(c, o, 'goalCat', 'custom')
  const body = `\u0001${goalCat(c, o)}
  ${heroSlot(q, r, 'amount', t('app.goal.target'), '', `<div class="rec-hero">${tile(GOAL_IC[cat], 'var(--color-cat-2)')}${nameSlot(q, r, 'name', t('app.goal.name_aria'), t('app.goal.name_ph'))}</div>`)}
  ${sheetGroup(`${dateSlot(q, r, 'by', t('app.goal.finish_line'))}${fundRow(c, o)}`)}${pocketNote(r.shown('name'))}${errLine(r, 'by')}${tail(c, r)}`
  return sheet({ title: r.lf ? t('app.goal.title') : r.shown('name') || t('app.goal.title'), sub: r.lf ? '' : askText(q), attrs: ' data-record="goal"', body, footer: save(q, r, t('app.goal.cta')) })
}

// ---- AddSubscriptionSheet, the configure step for a service typed by name ----
function subSheet(c, q, r) {
  const o = r.owner
  const name = r.shown('name')
  const shown = name ? engPlain(name) : ''
  const initials = (shown || '?').slice(0, 2).toUpperCase()
  const body = `\u0001${heroSlot(q, r, 'amount', t('app.inc.amount'), '', `<div class="rec-hero"><span class="sub-tile">${esc(initials)}</span></div>`)}
  ${sheetGroup([textSlot(q, r, 'name', t('app.sub.service'), t('app.optional')), dateApp(c, o, 'firstCharge', t('app.sub.first_charge')),
    optApp(c, o, 'cycle', t('app.debt.every'), 'monthly', (v) => t(`app.cycle.${v}`)),
    accountApp(c, o, 'paidWith', t('app.debt.paid_with')), onOff(c, o, 'remind', t('app.sub.remind'), 'on')].join(''), '', t('app.sub.tracked'))}${tail(c, r)}`
  return sheet({ title: t('app.sub.title'), attrs: ' data-record="subscription"', body, footer: save(q, r, shown ? t('app.sub.cta', { name: shown }) : t('app.sub.title')) })
}

// ---- AddHoldingSheet (Pocket and Investment tabs) with PocketFormSheet's amount ----
function savingsSheet(c, q, r) {
  const o = r.owner
  const kind = r.def('kind')
  r.has('kind')
  const v = r.val('kind')
  const gold = /gold/i.test(v ?? '') || r.rec?.assetType === 'gold'
  const kinds = kind ? `<p class="sg-l">${t('app.sav.kind')}</p><div class="prov-list">${kind.options.map((x, n) => tapKind(engPlain(x), SAV_UI[x] ?? ['wallet', '#35D46F'], v === x, { id: q.id, key: r.key('kind'), n })).join('')}</div>` : ''
  const karat = gold && r.has('karat') ? `<section class="sg"><h3 class="sg-l">${esc(r.label('karat'))}</h3>${segmented(r.label('karat'), r.def('karat').options.map((x, n) => [n, engPlain(x)]), r.def('karat').options.indexOf(r.val('karat')), 'fPick', (n) => ({ id: q.id, key: r.key('karat'), n }))}</section>` : ''
  const body = `\u0001${segApp(c, o, 'savTab', gold ? 'investment' : 'pocket', t('app.sav.tabs'), (x) => t(x === 'pocket' ? 'app.sav.pocket' : 'app.sav.investment'))}${kinds}${errLine(r, 'kind')}
  ${r.has('amount') || r.shown('amount') != null || r.lf ? heroSlot(q, r, 'amount', r.label('amount') || t('app.inc.amount')) : ''}
  ${r.lf || r.shown('name') ? sheetGroup(textSlot(q, r, 'name', t('app.acc.name'), t('app.optional'))) : ''}${karat}${tail(c, r)}`
  return sheet({ title: r.lf ? (gold ? t('app.sav.cta_invest') : t('app.sav.title')) : r.shown('name') || t('app.sav.title'), sub: r.lf ? t('app.sav.sub') : askText(q), attrs: ' data-record="savings"', body, footer: save(q, r, gold ? t('app.sav.cta_invest') : t('app.sav.cta')) })
}
const tapKind = (title, [ic, tone], on, params) => tap(`<span class="opt-ic" style="background:color-mix(in oklab, ${tone} 16%, transparent);color:${tone}">${icon(ic, 20)}</span><span class="opt-title">${esc(title)}</span>`, 'fPick', params, { cls: `prov kind${on ? ' on' : ''}`, pressed: on })

// ---- AddAccountSheet: Bank or Wallet, Balance today, the provider, last four and name ----
function accountBody(c, o, balance, providerName, isWallet) {
  return `${segApp(c, o, 'accType', isWallet ? 'wallet' : 'bank', t('app.acc.type'), (v) => t(v === 'bank' ? 'app.acc.bank' : 'app.acc.wallet'))}
  ${balance}
  ${sheetGroup(`${staticRow(t(appVal(c, o, 'accType', isWallet ? 'wallet' : 'bank') === 'wallet' ? 'app.acc.wallet' : 'app.acc.bank'), providerName)}${textApp(c, o, 'last4', t('app.acc.last4'), t('app.optional'), 'numeric')}${textApp(c, o, 'accName', t('app.acc.name'), t('app.optional'))}`)}`
}
function accountSheet(c, q, r) {
  const rec = r.rec ?? {}
  const body = `\u0001${accountBody(c, q.id, `<div class="amount-hero"><div class="ah-row" dir="ltr"><span class="ah-label">${esc(Number(rec.balance ?? 0).toLocaleString('en-US'))}</span><span class="ah-unit">${esc(r.cur)}</span></div><p class="ah-line">${t('app.acc.from_bank')}</p></div>`, rec.name ?? '', /wallet/.test(rec.type ?? ''))}${tail(c, r)}`
  return sheet({ title: rec.name || t('app.acc.title'), sub: askText(q), attrs: ' data-record="account"', body, footer: save(q, r, t('app.acc.cta')) })
}

/** The record's real sheet for a question about it: the add sheet for a "do you have any" question, the same sheet in
 * edit mode for a question about one of its details. */
export function recordSheet(c, qid) {
  const { plan } = c
  const q = plan.questions.find((x) => x.id === qid)
  const kind = recordKindOf(q)
  if (!q || !kind) return ''
  const fam = q.id.split(':')[0]
  const rec = recOfQ(c, q)
  const debtKind = kind === 'debt' && rec ? (rec.kind === 'paymentMethods' || rec.debtType === 'credit_card' ? 'card' : rec.debtType === 'installment' ? 'install' : 'borrow') : null
  const r = rowOf(c, q, kind === 'card' || debtKind === 'card' ? 'debt' : kind)
  // What the sheet has no slot for is asked at its top; worked out after the sheet has taken its slots.
  const out = pick(c, q, r, kind, fam, debtKind, rec)
  return out.replace('\u0001', asked(c, q, r))
}
function pick(c, q, r, kind, fam, debtKind, rec) {
  if (kind === 'income') return incomeSheet(c, q, r)
  if (fam === 'debts.any' || fam === 'debts.more') {
    const who = r.val('who')
    r.has('who')
    if (!who) return debtChooser(q, r)
    if (who === WHO.card) return cardSheet(c, q, r)
    if (who === WHO.shop) return installmentSheet(c, q, r)
    return borrowSheet(c, q, r, false)
  }
  if (kind === 'card' || debtKind === 'card') return cardSheet(c, q, r)
  if (debtKind === 'install') return installmentSheet(c, q, r)
  if (kind === 'debt') return borrowSheet(c, q, r, rec?.direction === 'they_owe')
  if (kind === 'lent') return borrowSheet(c, q, r, true)
  if (kind === 'goal') return goalListSheet(c, q, r)
  if (kind === 'subscription') return subSheet(c, q, r)
  if (kind === 'savings') return savingsSheet(c, q, r)
  return accountSheet(c, q, r)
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
 * itself): the sheet's AmountHero, the record's name as the title, and the app's own fields, editable. An account just
 * picked in the provider list opens AddAccountSheet's add form. */
const EDIT_TILE = { income: ['briefcase', '#6366F1'], subscription: ['repeat', 'var(--color-cat-6)'], savings: ['vault', 'var(--color-cat-1)'], debt: ['landmark', 'var(--color-cat-3)'], lent: ['hand-coins', 'var(--color-brand-amber)'], goal: ['target', 'var(--color-cat-2)'] }
export function editSheet(c, id) {
  const { app, s } = c
  const x = recordOf(app, id)
  if (!x) return ''
  const kind = { paymentMethods: 'account', incomeSources: 'income', subscriptions: 'subscription', savingsAccounts: 'savings', debts: x.r.direction === 'they_owe' ? 'lent' : 'debt', goals: 'goal' }[x.kind]
  const cur = x.r.currency ?? c.start.planCur
  const err = s.err?.key === `rec:${id}` ? t(s.err.text) : null
  const hero = (label, line, top = '') => amountHero({ id: `f-rec-${id}`, label, type: 'recAmt', params: { id }, value: x.r[AMOUNT_FIELD[x.kind]] ?? '', unit: `<span class="ah-unit">${esc(cur)}</span>`, line, err, top })
  if (kind === 'account') {
    const fresh = (s.added ?? []).some((a) => a.id === id && a.fresh)
    return sheet({ title: fresh ? t('app.acc.title') : x.r.name, sub: fresh ? '' : t('rec.correct'), attrs: ' data-record="account"', body: accountBody(c, id, hero(t('app.acc.balance_today'), t('app.acc.from_bank')), x.r.name, /wallet/.test(x.r.type ?? '')), footer: btn(fresh ? t('app.acc.cta') : t('rec.done'), 'sheetClose', {}, { cls: 'primary' }) })
  }
  const [ic, tone] = EDIT_TILE[kind]
  const extra = kind === 'income' ? sheetGroup(`${accountApp(c, id, 'into', t('app.inc.into'), x.r.paymentMethodId ?? firstAccount(c))}${textApp(c, id, 'note', t('app.inc.add_note'), t('app.inc.note_ph'))}`)
    : kind === 'subscription' ? sheetGroup(`${accountApp(c, id, 'paidWith', t('app.debt.paid_with'))}${onOff(c, id, 'remind', t('app.sub.remind'), 'on')}`)
    : kind === 'debt' || kind === 'lent' ? sheetGroup(`${textApp(c, id, 'for', t('app.debt.for'), t('app.debt.for_ph'))}${accountApp(c, id, 'account', t(kind === 'lent' ? 'app.debt.paid_from' : 'app.debt.received_in'))}`)
    : kind === 'goal' ? sheetGroup(fundRow(c, id)) : ''
  return sheet({ title: x.r.name, sub: t('rec.correct'), attrs: ` data-record="${kind}"`, body: `${hero(t(`rec.amount.${kind}`, { cur }), '', `<div class="rec-hero">${tile(ic, tone)}</div>`)}${extra}`, footer: btn(t('rec.done'), 'sheetClose', {}, { cls: 'primary' }) })
}

/** The category of a told number, by name (never its key). */
export const catName = (cat) => (CATS[cat] ? labelText(CATS[cat].label) : '')

/** "A new goal", from "Plan a big goal": NewGoalFlow, written as a goal record. */
export function goalSheet(c) {
  const { s } = c
  const g = s.newGoal
  const o = 'goal:new'
  const err = (k) => (s.err?.key === k ? t(s.err.text) : null)
  const cat = appVal(c, o, 'goalCat', 'custom')
  const body = `${goalCat(c, o)}
  ${amountHero({ id: 'f-goal-target', label: t('app.goal.target'), type: 'goalTarget', value: g.target, unit: `<span class="ah-unit">${esc(c.start.planCur)}</span>`, err: err('goal:target'), top: `<div class="rec-hero">${tile(GOAL_IC[cat], 'var(--color-cat-2)')}${nameField({ id: 'f-goal-name', label: t('app.goal.name_aria'), type: 'goalName', value: g.name, placeholder: t('app.goal.name_ph'), pencil: pencil() })}</div>` })}
  ${sheetGroup(`${pickerRow(t('app.goal.finish_line'), g.deadline ? dayY(g.deadline) : t('app.choose'), 'date|goal|deadline', { pill: 'calendar' })}${fundRow(c, o)}`)}${pocketNote(g.name)}
  ${err('goal:new') ? `<small class="err">${esc(err('goal:new'))}</small>` : ''}`
  return sheet({ title: t('app.goal.title'), sub: t('goalpick.sheet_lead'), attrs: ' data-record="goal"', body, footer: btn(t('app.goal.cta'), 'goalSave', {}, { cls: 'primary' }) })
}
