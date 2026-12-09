// The app's own pieces as the screens use them. Each is the markup of the component named beside it (origin/main),
// written with short hook classes; kit/real.js holds each component's class strings and app.js applies them
// (UI_NOTES.md maps every screen and sheet to its source). Icons are lucide-react's own (kit/icons.js).
import { esc, btn, tap } from '../ui.js'
import { t } from '../copy.js'
import { icon as kitIcon, buddgy } from '../kit/partials.js'

export const icon = (name, size = 20, sw = 2, cls = '') => kitIcon(name, size, sw, cls)

/** An icon for a choice that is a thing (studio/optionIcons.ts where it has one, the nearest Lucide icon otherwise). */
export function iconFor(label) {
  const l = String(label).toLowerCase()
  return l.includes('baby') ? 'baby' : l.includes('wedding') ? 'gem' : l.includes('move') ? 'truck' : l.includes('job') || l.includes('work') ? 'briefcase'
    : l.includes('school') ? 'school' : l.includes('medicine') || l.includes('doctor') ? 'stethoscope' : l.includes('debt') || l.includes('instalment') ? 'banknote'
    : l.includes('rent') ? 'key' : l.includes('bill') ? 'receipt' : l.includes('food') ? 'utensils-crossed' : l.startsWith('none') || l === 'neither' ? 'ban'
    : l.includes('own') ? 'house' : l.includes('family') ? 'users' : l.includes('bank') ? 'landmark' : l.includes('card') ? 'credit-card'
    : l.includes('shop') ? 'shopping-bag' : l.includes('friend') || l.includes('someone') ? 'user' : l.includes('salary') ? 'banknote'
    : l.includes('gold') ? 'gem' : l.includes('cash') ? 'banknote' : l.includes('certificate') ? 'landmark' : l.includes('car') ? 'car' : 'check'
}

/** BuddgyIcon with the mood (ai/BuddgyIcon.tsx). */
export const buddgyFace = (mood = 'awake', size = 38) => buddgy(mood, size, { stroke: 2, filled: false })
/** Buddgy speaks (the onboarding v5 kit: .ob-say-av beside .ob-say-bub). One speaker style for the whole builder. */
export const say = (mood, title, text = '') => `<div class="say-row" data-say="1"><div class="ob-say-av">${buddgy(mood, 40)}</div><div class="ob-say-bub"><p class="ob-g-title">${esc(title)}</p>${text ? `<p class="ob-g-text">${esc(text)}</p>` : ''}</div></div>`
/** The mark beside a title (StudioHeading: the bare BuddgyIcon, 44 px, no tile). */
export const buddgyHead = (mood, size = 44) => `<span class="bhead" data-mood="${mood}">${buddgy(mood, size, { stroke: 2, filled: false })}</span>`

// ---- The builder's frame: three named parts as segments (StudioPage's stage bar), Back and Skip ----
export const CHAPTERS = ['budget', 'questions', 'plan']
export function journeyFrame(chapter, labels, leaveOpen = false, header = '') {
  const i = Math.max(0, CHAPTERS.indexOf(chapter))
  return `<div class="appbar">${header}<div class="qbar-row">${tap(icon('back'), 'back', {}, { cls: 'icon-tap', label: t('frame.back_label') })}
    <div class="qbar-mid" role="img" aria-label="${esc(t('frame.chapter_of', { n: i + 1, total: CHAPTERS.length, name: labels[i] }))}"><small class="ch-name">${esc(labels[i])}</small><div class="segs">${CHAPTERS.map((c, k) => `<span class="seg${k <= i ? ' on' : ''}"></span>`).join('')}</div></div>
    ${btn(t('frame.close'), 'close', {}, { cls: 'ghost tiny skip-b', label: t('frame.close_label'), controls: leaveOpen ? 'open' : 'shut' })}</div></div>`
}

/** A sheet: ModalShell's scrim and panel with the grab strip, V3SheetHeader (title, subtitle, the round close button),
 * the scrolling body and the pinned footer (`.sheet-cta`). `attrs` carries the sheet's own data attributes. */
export function sheet({ title, sub = '', body = '', footer = '', cls = '', attrs = '', close = true, center = false, lead = '', titleId = 'sh-title' }) {
  return `<div class="sheet${cls ? ` ${cls}` : ''}" role="dialog" aria-modal="true" aria-labelledby="${titleId}"${attrs}><div class="scrim" aria-hidden="true"></div><div class="panel"><div class="grab" aria-hidden="true"><div class="grab-bar"></div></div>
  ${title ? `<div class="sh-head${sub ? ' sub' : ''}">${lead}<div class="sh-ht"><h2 class="sh-title${center ? ' center' : ''}" id="${titleId}">${esc(title)}</h2>${sub ? `<p class="sh-sub">${esc(sub)}</p>` : ''}</div>${close ? `<div class="sh-actions">${tap(icon('x', 16), 'sheetClose', {}, { cls: 'sh-x', label: t('common.close') })}</div>` : ''}</div>` : ''}
  <div class="sh-body">${body}</div>${footer ? `<div class="sh-cta">${footer}</div>` : ''}</div></div>`
}

// ---- HeroBand (features/hero/HeroBand.tsx) with BudgetHero's SplitBar and the three cells ----
export function heroBand({ label, chip, big, unit, parts = [], cells = [] }) {
  return `<section class="hero" data-reveal="1"><div class="hero-in"><div class="hero-top"><span class="hero-label">${esc(label)}</span>${chip ? `<span class="hero-chip">${esc(chip)}</span>` : ''}</div>
    <p class="hero-num"><span class="hero-big" data-big="${esc(big)}">${esc(big)}</span><span class="hero-unit">${esc(unit)}</span></p>
    ${parts.length ? `<div class="hero-bar" aria-hidden="true">${parts.map((p) => `<span class="band-seg" style="inline-size:${Math.max(2, Math.round(p.share * 100))}%;background:var(${p.color})"></span>`).join('')}</div>` : ''}</div>
    ${cells.length ? `<div class="hero-cells">${cells.map((c, i) => `<div class="hero-cell${i ? ' next' : ''}"><p class="hero-cell-l"><span style="--n:${String(c.label).length}">${esc(c.label)}</span></p><p class="hero-cell-v" style="--n:${String(c.value).length}">${esc(c.value)}</p></div>`).join('')}</div>` : ''}</section>`
}

// ---- FreeCapsule (builder/FreeCapsule.tsx): what is left after what must be paid, the last move as "was, now" ----
export function capsule({ left, cur, fmt, parts, move }) {
  const tone = left < 0 ? 'bad' : left === 0 ? 'warn' : 'good'
  const word = left < 0 ? t('capsule.short') : left === 0 ? t('capsule.nothing_left') : t('capsule.left')
  return `<div class="capsule" data-left="${left}"><div class="cap-top"><div class="cap-l"><small class="cap-word">${esc(word)}</small><b class="cap-big ${tone}">${esc(fmt(Math.abs(left), cur))}</b></div>
    ${move ? `<span class="cap-move" data-was="${move.was}" data-now="${move.now}">${esc(t('capsule.was_now', { was: fmt(move.was, cur), now: fmt(move.now, cur) }))}</span>` : ''}</div>
    <div class="cap-bar" aria-hidden="true">${parts.map((p) => `<span class="band-seg" style="inline-size:${p.share * 100}%;background:var(${p.color})"></span>`).join('')}</div></div>`
}

// ---- LearningNote (budget/LearningNote.tsx): one sentence, and a "why" that opens ----
export function learningNote(s, id, line, why) {
  const open = s.learn.includes(id)
  return `<div class="learn" role="note" data-learn="${id}">${icon('info', 16)}<div><p>${esc(line)}</p>${why ? `${open ? `<p class="why">${esc(why)}</p>` : ''}${btn(open ? t('learn.less') : t('learn.why'), 'learn', { id }, { cls: 'ghost tiny link', controls: open ? 'open' : 'shut' })}` : ''}</div></div>`
}

// ---- PickerRow (ui/PickerRow.tsx): a label and its value in a divided card, opening a picker sheet ----
export const pickerRow = (label, value, id, o = {}) => tap(`<span class="pr-label">${esc(label)}</span><span class="pr-value">${o.pill ? `<span class="pill">${icon(o.pill, 16)}<span>${esc(value)}</span></span>` : o.empty ? `<span class="pr-empty">${esc(value)}</span>` : esc(value)}${o.pill ? '' : icon('next', 16, 2, 'pr-chev')}</span>`, 'pickOpen', { id }, { cls: 'picker-row', label: `${label}: ${value}`, describedby: o.describedby || undefined })
/** A PickerRow drawn, not tapped: a value the sheet shows from the record (the app's own fields, kept as they are). */
export const staticRow = (label, value, o = {}) => `<div class="in-row"><span class="in-row-l">${esc(label)}</span><span class="pr-value">${o.pill ? `<span class="pill">${icon(o.pill, 16)}<span>${esc(value)}</span></span>` : o.muted ? `<span class="pr-empty">${esc(value)}</span>` : esc(value)}</span></div>`
/** SheetGroup (debts/lt/SheetParts): an optional micro label, a divided card of rows, an optional note. */
export const sheetGroup = (rows, label = '', note = '') => `<section class="sg">${label ? `<h3 class="sg-l">${esc(label)}</h3>` : ''}<div class="sg-card">${rows}</div>${note ? `<p class="sg-note">${esc(note)}</p>` : ''}</section>`

// ---- SegmentedControl (ui/SegmentedControl.tsx): two to five choices in one row ----
export function segmented(name, options, value, type, params) {
  const dense = options.length > 3 ? ' dense' : ''
  return `<div class="segmented" role="group" aria-label="${esc(name)}">${options.map(([v, l]) => tap(`<span class="seg-t">${esc(l)}</span>`, type, { ...params(v) }, { cls: `seg-b${dense}${String(v) === String(value) ? ' on' : ''}`, pressed: String(v) === String(value) })).join('')}</div>`
}
/** The same control drawn, not tapped, where the sheet's choice is fixed by the question being answered. */
export const segmentedShown = (name, options, value) => `<div class="segmented" role="group" aria-label="${esc(name)}">${options.map(([v, l]) => `<span class="seg-b${options.length > 3 ? ' dense' : ''}${String(v) === String(value) ? ' on' : ''}"><span class="seg-t">${esc(l)}</span></span>`).join('')}</div>`

// ---- SelectableCard tiles as QuestionControl lays them out: icon tile, label, the round tick ----
export function tiles(options, isOn, type, params) {
  const one = options.some((o) => String(o.label).length > 24) || options.length === 1
  return `<div class="tiles${one ? ' one' : ''}">${options.map((o, n) => tap(`<span class="tile-ic">${icon(o.icon ?? iconFor(o.label), 18)}</span><span class="tile-l">${esc(o.label)}</span><span class="tick${isOn(o, n) ? ' on' : ''}">${isOn(o, n) ? icon('check', 14, 3) : ''}</span>`, type, params(o, n), { cls: `tile${isOn(o, n) ? ' on' : ''}`, pressed: Boolean(isOn(o, n)) })).join('')}</div>`
}

// ---- ui/progress with two labels: a bill's money set aside against its amount ----
export const fillBar = (share, left, right) => `<div class="fill" role="img" aria-label="${esc(`${left}, ${right}`)}"><div class="fill-track"><span class="fill-bar" style="inline-size:${Math.max(0, Math.min(100, Math.round(share * 100)))}%"></span></div><div class="fill-labels"><small>${esc(left)}</small><small>${esc(right)}</small></div></div>`

// ---- EmptyState (ui/EmptyState.tsx) with Buddgy in the illustration slot ----
export const emptyState = (mood, title, body) => `<div class="empty">${buddgyHead(mood, 64)}<b>${esc(title)}</b><p>${esc(body)}</p></div>`

// ---- The goal confetti: only when a covered plan is accepted ----
export const confetti = () => `<div class="confetti" aria-hidden="true" data-confetti="1">${Array.from({ length: 18 }, (_, i) => `<i class="goal-confetti" style="inset-inline-start:${(i * 37) % 100}%;animation-delay:${(i % 6) * 0.25}s;background:var(--color-cat-${(i % 6) + 1})"></i>`).join('')}</div>`

/** Each plan step's colour, from the category colour tokens (--color-cat-1..6). */
export const STEP_COLOR = { needs: '--color-cat-1', known: '--color-cat-2', owed: '--color-cat-3', living: '--color-cat-4', catchup: '--color-cat-2', starter: '--color-cat-5', costly: '--color-cat-3', reserve: '--color-cat-5', goals: '--color-cat-6', longterm: '--color-cat-6' }
/** The capsule's bar: what each step takes, as shares of the income (or of what is asked, when more). */
export function stepParts(plan) {
  const a = plan.alloc
  const by = {}
  for (const p of a.parts) by[p.tier] = (by[p.tier] ?? 0) + p.funded
  const denom = Math.max(a.income, Object.values(by).reduce((x, y) => x + y, 0)) || 1
  return Object.entries(by).filter(([, v]) => v > 0).map(([tier, v]) => ({ tier, amount: v, share: v / denom, color: STEP_COLOR[tier] ?? '--color-cat-1' }))
}

// ---- LedgerRow (budget/LedgerRow.tsx) in LedgerList's divided Card: TintedTile, name and a short line, the figure ----
/** TintedTile (budget/TintedTile.tsx): a token colour on a 16% mix with the card. */
export const tinted = (ic, color, cls = 'lr-tile') => `<span class="${cls}" style="color:var(${color});background:color-mix(in srgb, var(${color}) 16%, var(--color-brand-card))">${icon(ic, 18)}</span>`
export const STEP_ICON = { needs: 'house', known: 'calendar-days', owed: 'landmark', living: 'shopping-basket', catchup: 'calendar-days', starter: 'shield-check', costly: 'credit-card', reserve: 'shield-check', goals: 'target', longterm: 'sprout', held: 'layers', free: 'wallet' }
/** One row: `nameHtml` is markup already escaped (it may hold badges). */
export const ledgerRow = ({ ic, color, nameHtml, sub = '', amount, of = '', type, params, controls, label }) => tap(`${tinted(ic, color)}<span class="lr-t"><span class="lr-name">${nameHtml}</span>${sub ? `<span class="lr-sub">${sub}</span>` : ''}</span><span class="lr-fig"><span class="lr-amt">${amount}</span>${of ? `<span class="lr-of">${of}</span>` : ''}</span>${icon('next', 16, 2, 'pr-chev')}`, type, params, { cls: 'ledger-row', controls, label })
