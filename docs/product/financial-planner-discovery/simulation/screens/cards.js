// Credit cards (D40): a card is a way to pay as well as a balance owed. The card's summary, the "on [card]" tag on a
// line, the "Your cards" group, and what the engine could not place yet (plan.notApplied and its warnings).
import { esc, btn, chip } from '../ui.js'
import { t, eng, money, describe, ord, lineLabel } from '../copy.js'
import { learningNote } from './kit.js'

const said = (x) => (x ? eng(x.strings, x.text) : '')
export const cardOfLine = (plan, lineId) => (plan.cards ?? []).find((k) => k.lineIds?.includes(lineId))

/** The small "on [card name]" tag wherever a line paid by a card is listed. */
export function onCard(plan, lineId) {
  const k = cardOfLine(plan, lineId)
  return k ? ` ${chip(t('card.on', { a: k.label }), 'brand')}` : ''
}

/** The sentence in a line's sheet: spending this month, the cash leaves when the card is paid. */
export function onCardNote(plan, lineId) {
  const k = cardOfLine(plan, lineId)
  if (!k) return ''
  return `<p class="fine" data-on-card="${esc(k.id)}">${k.dueDay ? t('card.line_note', { a: ord(k.dueDay) }) : t('card.line_note_nodue')}</p>`
}

/** Limit, owed, available and how it is paid, with the "assumed" mark when the engine assumed it. */
export function cardSummary(plan, k) {
  const f = (x) => (x === null || x === undefined ? t('card.not_known') : money(x, plan.cur))
  return `<div class="kv"><span>${t('card.limit')}</span><span class="num">${f(k.limit)}</span></div>
    <div class="kv"><span>${t('card.owed')}</span><span class="num">${f(k.balance)}</span></div>
    <div class="kv"><span>${t('card.available')}</span><span class="num">${f(k.available)}</span></div>
    <p class="fine" data-card-mode="${k.mode}">${esc(said(k.modeText))}${k.assumed ? ` ${chip(t('card.assumed'), 'warn')}` : ''}</p>`
}

/** Growing balance or limit reached: amber, red only when the whole plan is short. */
function cardWarnings(plan, k) {
  const tone = plan.status === 'shortfall' ? 'bad' : 'warn'
  return [k.growthText, k.limitText].filter(Boolean).map((x) => `<div class="banner ${tone}" data-card-warn="1"><span>${esc(said(x))}</span></div>`).join('')
}

/** The plan's "Your cards" group body: per card, its summary, the costs on it and any warning. */
export function cardsBody(c) {
  const { plan, s } = c
  return `${learningNote(s, 'cards', t('learn.cards_line'), t('learn.cards_why'))}${plan.cards.map((k) => `<div class="card" data-card="${esc(k.id)}"><b class="card-b">${esc(k.label)}</b>${cardSummary(plan, k)}${k.lineIds?.length ? `<div class="meta">${t('card.costs_on_it', { a: k.lineIds.map((id) => plan.alloc.lines.find((l) => l.id === id)).filter(Boolean).map((l) => esc(lineLabel(l))).join(', ') })}</div>` : ''}${cardWarnings(plan, k)}</div>`).join('')}`
}

/** What the engine could not place yet, said plainly with a way to answer it: never hidden. */
export function notPlaced(c) {
  const { plan } = c
  const items = [
    ...(plan.notApplied ?? []).map((x, i) => ({ id: `na${i}`, what: (x.facts ?? []).filter((y) => y.domain !== 'answered').map((y) => describe(y, {})).filter(Boolean).join(', ') || eng(x.strings, x.why ?? x.q) })),
    ...plan.warnings.filter((w) => w.code === 'paid_by_cleared' || w.code === 'card_missing').map((w) => ({ id: w.code, what: eng(w.strings, `${w.what}: ${w.detail}`) })),
  ]
  if (!items.length) return ''
  return `<div class="card" data-not-placed="${items.length}">${items.map((x) => `<p class="fine">${esc(t('card.not_placed', { a: x.what }))}</p>`).join('')}<div class="row">${btn(t('card.answer_it'), 'go', { to: 'manual' }, { cls: 'ghost tiny' })}</div></div>`
}
