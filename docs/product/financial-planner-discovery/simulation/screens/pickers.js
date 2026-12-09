// The picker sheets, each reproducing an app component inside the ModalShell + PickerSheet frame: DayOfMonthSheet,
// UnifiedDatePicker, CurrencySheet, CountrySelect, CategoryPickerSheet, ProviderPickerSheet, NumberPickerSheet,
// OptionSheet and AccountPicker. A choice is held in the sheet; Done applies it; Close (or Escape, or Back) discards.
import { esc, btn, tap, field, searchField } from '../ui.js'
import { t, ord, MONTHS, MONTHS_LONG, DAYS, engPlain, labelText } from '../copy.js'
import { icon, sheet } from './kit.js'
import { ALL_COUNTRIES, PLAN_CURRENCIES, OTHER_CURRENCIES, curName, countryName, usualCurrency, EG_BANKS, WALLETS } from '../places.js'
import { LIBRARY } from '../model.js'
import { APP_OPTS } from '../recmap.js'

// OptionSheet's row: title, and the round tick (a dot when chosen).
const tick = (on) => `<span class="opt-tick${on ? ' on' : ''}">${on ? '<span class="opt-dot"></span>' : ''}</span>`
const opt = (label, value, on, extra = '') => tap(`<span class="opt-t"><span class="opt-title">${esc(label)}</span>${extra}</span>${tick(on)}`, 'pickSet', { key: value }, { cls: `pick-opt${on ? ' on' : ''}`, pressed: Boolean(on) })
const optList = (rows) => (rows ? `<div class="opt-list">${rows}</div>` : '')
const searchBox = (p, label) => searchField({ id: 'f-pick-search', label, type: 'pickSearch', value: p.search ?? '', icon: icon('search', 18) })
/** The sign a currency is written with; the three letters when it has none (the app shows the code once, never both). */
const SIGNS = { KWD: 'KD', QAR: 'QR', BHD: 'BD', OMR: 'RO', MAD: 'DH', TND: 'DT', JOD: 'JD', EGP: 'E£' }
const signOf = (k) => {
  if (SIGNS[k]) return SIGNS[k]
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: k, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((x) => x.type === 'currency')?.value ?? k } catch { return k }
}
const match = (p, text) => !p.search || String(text).toLowerCase().includes(p.search.toLowerCase())

function body(c, p) {
  const { s } = c
  if (p.kind === 'day') {
    return `<div><p class="pick-big">${esc(t('pick.day_big', { day: ord(Number(p.value) || 1) }))}</p><p class="fine center">${t('pick.of_each_month')}</p></div>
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
    return `<p class="pick-big">${v}</p><div class="stepper">${v > 0 ? btn(t('pick.less'), 'pickSet', { n: v - 1 }, { cls: 'ghost', label: t('pick.less') }) : ''}${btn(t('pick.more'), 'pickSet', { n: v + 1 }, { cls: 'ghost', label: t('pick.more') })}</div>
    <div class="numgrid">${Array.from({ length: 13 }, (_, i) => tap(String(i), 'pickSet', { n: i }, { cls: `day ${v === i ? 'on' : ''}`, pressed: v === i })).join('')}</div>`
  }
  if (p.kind === 'country') {
    const top = ['EG', 'SA']
    return `${searchBox(p, t('pick.search_country'))}<div class="label">${t('pick.popular')}</div>${optList(top.filter((k) => match(p, countryName(k))).map((k) => opt(countryName(k), k, p.value === k)).join(''))}
    <div class="label">${t('pick.all')}</div>${optList(ALL_COUNTRIES.filter(([k, n]) => !top.includes(k) && match(p, n)).map(([k, n]) => opt(n, k, p.value === k)).join(''))}`
  }
  if (p.kind === 'plancur' || p.kind === 'cur') {
    // CurrencyList: search, a grid of common currencies (sign and code), then everything A to Z (sign, name, code).
    const usual = usualCurrency(c.start.country)
    const top = [...new Set([usual, c.start.planCur, 'EGP', 'USD', 'SAR', 'EUR', 'GBP'].filter((x) => x && PLAN_CURRENCIES.includes(x)))].slice(0, 6)
    const rest = PLAN_CURRENCIES.filter((k) => !top.includes(k) && match(p, curName(k)))
    const others = p.kind === 'cur' ? OTHER_CURRENCIES.filter((k) => match(p, curName(k))) : []
    const bare = (k) => curName(k).replace(/ \([A-Z]{3}\)$/, '')
    const badge = (k, on, cls = '') => { const sg = signOf(k); return `<span class="cur-badge${on ? ' on' : ''}${sg === k ? ' code' : ''}${cls}" dir="ltr">${esc(sg)}</span>` }
    const tile = (k) => tap(`${badge(k, p.value === k, ' sm')}<span class="cur-code">${esc(k)}</span>`, 'pickSet', { key: k }, { cls: `cur-tile${p.value === k ? ' on' : ''}`, pressed: p.value === k, label: `${signOf(k)} ${k}, ${bare(k)}` })
    const row = (k, name) => tap(`${badge(k, p.value === k)}<span class="cur-name"><b>${esc(name)}</b>${signOf(k) !== k ? `<small class="num" dir="ltr">${esc(k)}</small>` : ''}</span>${p.value === k ? icon('check', 20) : ''}`, 'pickSet', { key: k }, { cls: `cur-row${p.value === k ? ' on' : ''}`, pressed: p.value === k })
    const shown = top.filter((k) => match(p, curName(k)))
    return `${searchBox(p, t('pick.search_currency'))}
    ${shown.length ? `<div class="label">${t('pick.popular')}</div><div class="cur-grid">${shown.map(tile).join('')}</div>` : ''}
    ${rest.length || others.length ? `<div class="label">${t('pick.all')}</div><div class="cur-list">${rest.map((k) => row(k, bare(k))).join('')}${others.map((k) => row(k, t('cur.no_rate', { name: bare(k) }))).join('')}</div>` : ''}`
  }
  if (p.kind === 'category') {
    return `${LIBRARY.map((g) => `<div class="label">${esc(engPlain(g.label))}</div><div class="cat-tiles">${g.cats.map((k) => tap(`${p.value === k.cat ? icon('check', 16) : ''}<span>${esc(labelText(k.label))}</span>`, 'pickSet', { key: k.cat }, { cls: `cat-tile${p.value === k.cat ? ' on' : ''}`, pressed: p.value === k.cat })).join('')}</div>`).join('')}`
  }
  if (p.kind === 'appopt') {
    // OptionSheet over one of the app's own choices (a subscription's "Every").
    const key = p.target.split('|')[2]
    return optList(APP_OPTS[key].map((v, n) => tap(`<span class="opt-t"><span class="opt-title">${esc(t(`app.${key}.${v}`))}</span></span>${tick(p.value === n)}`, 'pickSet', { n }, { cls: `pick-opt${p.value === n ? ' on' : ''}`, pressed: p.value === n })).join(''))
  }
  if (p.kind === 'provider') {
    const eg = c.start.country === 'EG'
    const tileOf = (name) => tap(`<span class="initial" aria-hidden="true">${esc(name.slice(0, 1))}</span><span class="tile-l">${esc(name)}</span>${tick(p.value === name)}`, 'pickSet', { key: name }, { cls: `prov${p.value === name ? ' on' : ''}`, pressed: p.value === name })
    return `${eg ? `<div class="label">${t('pick.banks')}</div><div class="prov-list">${EG_BANKS.map(tileOf).join('')}</div><div class="label">${t('pick.wallets')}</div><div class="prov-list">${WALLETS.map(tileOf).join('')}</div>` : ''}
    ${field({ id: 'f-pick-name', label: eg ? t('pick.other_bank') : t('pick.type_bank'), type: 'pickName', value: p.name, mode: 'text' })}`
  }
  if (p.kind === 'paidwith') {
    const cards = (c.profile.cards ?? []).filter((k) => k.type === 'credit')
    return optList(`${opt(t('man.cash_or_account'), 'cash', p.value === 'cash')}${cards.map((k) => opt(k.label, k.id, p.value === k.id)).join('')}`)
  }
  if (p.kind === 'account') {
    const card = p.target.startsWith('card|')
    return optList(`${(c.start.accounts ?? []).map((a) => opt(a.label, a.id, p.value === a.id)).join('')}${card ? opt(t('pick.stands_alone'), 'none', p.value === 'none') : ''}`)
  }
  if (p.kind === 'opt') {
    const [, qid, key] = p.target.split('|')
    const q = c.plan.questions.find((x) => x.id === qid)
    const f = q?.fields?.find((x) => x.key === key)
    return optList((f?.options ?? []).map((o, n) => tap(`<span class="opt-t"><span class="opt-title">${esc(engPlain(o))}</span></span>${tick(p.value === n)}`, 'pickSet', { n }, { cls: `pick-opt${p.value === n ? ' on' : ''}`, pressed: p.value === n })).join(''))
  }
  return ''
}

const TITLE = { appopt: 'app.debt.every', paidwith: 'man.paid_with', month: 'pick.month_title', day: 'pick.day_title', date: 'pick.date_title', number: 'pick.number_title', country: 'pick.country_title', plancur: 'pick.plancur_title', cur: 'pick.cur_title', category: 'pick.category_title', provider: 'pick.provider_title', account: 'pick.account_title', opt: 'pick.opt_title' }

/** The open picker sheet. */
export function pickerSheet(c) {
  const p = c.s.pick
  if (!p) return ''
  const ready = p.value !== null && p.value !== undefined && p.value !== ''
  return sheet({ title: t(TITLE[p.kind]), cls: 'pick-sheet', attrs: ` data-pick="${esc(p.kind)}"`, body: body(c, p), footer: ready ? btn(t('pick.done'), 'pickDone', {}, { cls: 'primary' }) : `<p class="fine wait">${t('pick.choose_first')}</p>` })
}
