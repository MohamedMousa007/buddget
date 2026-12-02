// The picker sheets, each reproducing an app component inside the ModalShell + PickerSheet frame: DayOfMonthSheet,
// UnifiedDatePicker, CurrencySheet, CountrySelect, CategoryPickerSheet, ProviderPickerSheet, NumberPickerSheet,
// OptionSheet and AccountPicker. A choice is held in the sheet; Done applies it; Close (or Escape, or Back) discards.
import { esc, btn, tap, field } from '../ui.js'
import { t, ord, MONTHS, MONTHS_LONG, DAYS, engPlain, labelText } from '../copy.js'
import { icon } from './kit.js'
import { ALL_COUNTRIES, PLAN_CURRENCIES, OTHER_CURRENCIES, curName, countryName, usualCurrency, EG_BANKS, WALLETS } from '../places.js'
import { LIBRARY } from '../model.js'

const opt = (label, value, on, extra = '') => tap(`<span>${esc(label)}</span>${extra}${on ? icon('check', 16) : ''}`, 'pickSet', { key: value }, { cls: `pick-opt ${on ? 'on' : ''}`, pressed: Boolean(on) })
const searchBox = (p, label) => field({ id: 'f-pick-search', label, type: 'pickSearch', value: p.search, mode: 'text' })
const match = (p, text) => !p.search || String(text).toLowerCase().includes(p.search.toLowerCase())

function body(c, p) {
  const { s } = c
  if (p.kind === 'day') {
    return `<p class="pick-big num">${esc(t('pick.day_big', { day: ord(Number(p.value) || 1) }))}</p><p class="fine center">${t('pick.of_each_month')}</p>
    <div class="daygrid" role="group" aria-label="${esc(t('pick.day_title'))}" dir="ltr">${Array.from({ length: 31 }, (_, i) => tap(String(i + 1), 'pickSet', { n: i + 1 }, { cls: `day ${Number(p.value) === i + 1 ? 'on' : ''}`, pressed: Number(p.value) === i + 1 })).join('')}</div>`
  }
  if (p.kind === 'date') {
    const view = p.view ?? String(p.value ?? c.s.pick?.value ?? '2026-12-01').slice(0, 7)
    const [y, m] = view.split('-').map(Number)
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
    const iso = (d) => `${view}-${String(d).padStart(2, '0')}`
    return `<div class="cal-head">${btn(t('pick.prev_month'), 'pickNav', { n: -1 }, { cls: 'ghost tiny', label: t('pick.prev_month') })}<b>${esc(`${MONTHS_LONG[m - 1]} ${y}`)}</b>${btn(t('pick.next_month'), 'pickNav', { n: 1 }, { cls: 'ghost tiny', label: t('pick.next_month') })}</div>
    <div class="daygrid" dir="ltr">${DAYS.map((d) => `<small class="dow" aria-hidden="true">${esc(d.slice(0, 2))}</small>`).join('')}${'<span></span>'.repeat(first)}${Array.from({ length: days }, (_, i) => tap(String(i + 1), 'pickSet', { key: iso(i + 1) }, { cls: `day ${p.value === iso(i + 1) ? 'on' : ''}`, pressed: p.value === iso(i + 1), label: `${i + 1}, ${i + 1} ${MONTHS_LONG[m - 1]} ${y}` })).join('')}</div>`
  }
  if (p.kind === 'month') {
    // UnifiedDatePicker's month-only mode: for an answer where only the month is known.
    return `<div class="numgrid months-grid">${MONTHS.map((m, i) => tap(esc(m), 'pickSet', { n: i + 1 }, { cls: `day ${Number(p.value) === i + 1 ? 'on' : ''}`, pressed: Number(p.value) === i + 1, label: MONTHS_LONG[i] })).join('')}</div>`
  }
  if (p.kind === 'number') {
    const v = Number(p.value) || 0
    return `<p class="pick-big num">${v}</p><div class="stepper">${v > 0 ? btn(t('pick.less'), 'pickSet', { n: v - 1 }, { cls: 'ghost', label: t('pick.less') }) : ''}${btn(t('pick.more'), 'pickSet', { n: v + 1 }, { cls: 'ghost', label: t('pick.more') })}</div>
    <div class="numgrid">${Array.from({ length: 13 }, (_, i) => tap(String(i), 'pickSet', { n: i }, { cls: `day ${v === i ? 'on' : ''}`, pressed: v === i })).join('')}</div>`
  }
  if (p.kind === 'country') {
    const top = ['EG', 'SA']
    return `${searchBox(p, t('pick.search_country'))}<div class="label">${t('pick.popular')}</div>${top.filter((k) => match(p, countryName(k))).map((k) => opt(countryName(k), k, p.value === k)).join('')}
    <div class="label">${t('pick.all')}</div><div class="pick-list">${ALL_COUNTRIES.filter(([k, n]) => !top.includes(k) && match(p, n)).map(([k, n]) => opt(n, k, p.value === k)).join('')}</div>`
  }
  if (p.kind === 'plancur' || p.kind === 'cur') {
    const usual = usualCurrency(c.start.country)
    const top = [...new Set([usual, c.start.planCur, 'EGP', 'USD', 'SAR'].filter((x) => x && PLAN_CURRENCIES.includes(x)))]
    const rest = PLAN_CURRENCIES.filter((k) => !top.includes(k) && match(p, curName(k)))
    return `${searchBox(p, t('pick.search_currency'))}<div class="label">${t('pick.popular')}</div>${top.filter((k) => match(p, curName(k))).map((k) => opt(curName(k), k, p.value === k)).join('')}
    <div class="label">${t('pick.all')}</div><div class="pick-list">${rest.map((k) => opt(curName(k), k, p.value === k)).join('')}
    ${p.kind === 'cur' ? OTHER_CURRENCIES.filter((k) => match(p, curName(k))).map((k) => opt(t('cur.no_rate', { name: curName(k) }), k, p.value === k)).join('') : ''}</div>`
  }
  if (p.kind === 'category') {
    return `${LIBRARY.map((g) => `<div class="label">${esc(engPlain(g.label))}</div><div class="cat-tiles">${g.cats.map((k) => tap(`<span>${esc(labelText(k.label))}</span>${p.value === k.cat ? icon('check', 14) : ''}`, 'pickSet', { key: k.cat }, { cls: `cat-tile ${p.value === k.cat ? 'on' : ''}`, pressed: p.value === k.cat })).join('')}</div>`).join('')}`
  }
  if (p.kind === 'provider') {
    const eg = c.start.country === 'EG'
    const tileOf = (name) => tap(`<span class="initial" aria-hidden="true">${esc(name.slice(0, 1))}</span><span>${esc(name)}</span>${p.value === name ? icon('check', 14) : ''}`, 'pickSet', { key: name }, { cls: `prov ${p.value === name ? 'on' : ''}`, pressed: p.value === name })
    return `${eg ? `<div class="label">${t('pick.banks')}</div><div class="prov-list">${EG_BANKS.map(tileOf).join('')}</div><div class="label">${t('pick.wallets')}</div><div class="prov-list">${WALLETS.map(tileOf).join('')}</div>` : ''}
    ${field({ id: 'f-pick-name', label: eg ? t('pick.other_bank') : t('pick.type_bank'), type: 'pickName', value: p.name, mode: 'text' })}`
  }
  if (p.kind === 'paidwith') {
    const cards = (c.profile.cards ?? []).filter((k) => k.type === 'credit')
    return `${opt(t('man.cash_or_account'), 'cash', p.value === 'cash')}${cards.map((k) => opt(k.label, k.id, p.value === k.id)).join('')}`
  }
  if (p.kind === 'account') {
    const card = p.target.startsWith('card|')
    return `${(c.start.accounts ?? []).map((a) => opt(a.label, a.id, p.value === a.id)).join('')}${card ? opt(t('pick.stands_alone'), 'none', p.value === 'none') : ''}`
  }
  if (p.kind === 'opt') {
    const [, qid, key] = p.target.split('|')
    const q = c.plan.questions.find((x) => x.id === qid)
    const f = q?.fields?.find((x) => x.key === key)
    return (f?.options ?? []).map((o, n) => tap(`<span>${esc(engPlain(o))}</span>${p.value === n ? icon('check', 16) : ''}`, 'pickSet', { n }, { cls: `pick-opt ${p.value === n ? 'on' : ''}`, pressed: p.value === n })).join('')
  }
  return ''
}

const TITLE = { paidwith: 'man.paid_with', month: 'pick.month_title', day: 'pick.day_title', date: 'pick.date_title', number: 'pick.number_title', country: 'pick.country_title', plancur: 'pick.plancur_title', cur: 'pick.cur_title', category: 'pick.category_title', provider: 'pick.provider_title', account: 'pick.account_title', opt: 'pick.opt_title' }

/** The open picker sheet. */
export function pickerSheet(c) {
  const p = c.s.pick
  if (!p) return ''
  const ready = p.value !== null && p.value !== undefined && p.value !== ''
  return `<div class="sheet pick-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" data-pick="${esc(p.kind)}"><div class="grab"></div>
  <div class="sheet-head"><b id="sheet-title">${esc(t(TITLE[p.kind]))}</b>${btn(t('common.close'), 'sheetClose', {}, { cls: 'ghost tiny', label: t('common.close') })}</div>
  <div class="sheet-body">${body(c, p)}</div>
  <div class="row">${ready ? btn(t('pick.done'), 'pickDone', {}, { cls: 'primary' }) : `<p class="fine wait">${t('pick.choose_first')}</p>`}</div></div>`
}
