// The app's own pieces, reproduced in plain HTML so the production build is a swap (UI_NOTES.md lists each one and
// what differs): Buddgy's face (BuddgyIcon + BuddgyHead), the chapter frame (JourneyFrame), the reveal band
// (HeroBand + BandBar), Buddgy's speech bubble (the onboarding v5 kit), FreeCapsule, LearningNote, PickerRow, SegmentedControl, SelectableCard tiles,
// the progress fill bar, EmptyState and the goal confetti. Lucide outline icons are inline SVG.
import { esc, btn, tap } from '../ui.js'
import { t } from '../copy.js'

// ---- Lucide outline icons (paths from lucide.dev, 24 x 24, stroke 2) ----
const P = (d) => `<path d="${d}"/>`
const C = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`
const R = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`
const ICONS = {
  info: C(12, 12, 10) + P('M12 16v-4') + P('M12 8h.01'),
  back: P('m15 18-6-6 6-6'),
  next: P('m9 18 6-6-6-6'),
  down: P('m6 9 6 6 6-6'),
  close: P('M18 6 6 18') + P('m6 6 12 12'),
  check: P('M20 6 9 17l-5-5'),
  house: P('M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8') + P('M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'),
  key: P('M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z') + C(16.5, 7.5, 0.5),
  users: P('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2') + C(9, 7, 4) + P('M22 21v-2a4 4 0 0 0-3-3.87') + P('M16 3.13a4 4 0 0 1 0 7.75'),
  briefcase: P('M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16') + R(2, 6, 20, 14, 2),
  baby: P('M9 12h.01') + P('M15 12h.01') + P('M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5') + P('M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1'),
  gem: P('M6 3h12l4 6-10 13L2 9Z') + P('M11 3 8 9l4 13 4-13-3-6') + P('M2 9h20'),
  truck: P('M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2') + P('M15 18H9') + P('M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14') + C(17, 18, 2) + C(7, 18, 2),
  school: P('M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z') + P('M22 10v6') + P('M6 12.5V16a6 3 0 0 0 12 0v-3.5'),
  bank: P('M3 22h18') + P('M6 18v-7') + P('M10 18v-7') + P('M14 18v-7') + P('M18 18v-7') + P('M12 2 20 7H4z'),
  wallet: P('M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1') + P('M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'),
  grip: C(9, 12, 1) + C(9, 5, 1) + C(9, 19, 1) + C(15, 12, 1) + C(15, 5, 1) + C(15, 19, 1),
  calendar: P('M8 2v4') + P('M16 2v4') + R(3, 4, 18, 18, 2) + P('M3 10h18'),
  search: C(11, 11, 8) + P('m21 21-4.3-4.3'),
  pill: P('m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z') + P('m8.5 8.5 7 7'),
  banknote: R(2, 6, 20, 12, 2) + C(12, 12, 2) + P('M6 12h.01') + P('M18 12h.01'),
  receipt: P('M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z') + P('M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8') + P('M12 17.5v-11'),
  food: P('M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2') + P('M7 2v22') + P('M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7'),
  none: C(12, 12, 10) + P('m4.9 4.9 14.2 14.2'),
  coins: C(8, 8, 6) + P('M18.09 10.37A6 6 0 1 1 10.34 18') + P('M7 6h1v4') + P('m16.71 13.88.7.71-2.82 2.82'),
  target: C(12, 12, 10) + C(12, 12, 6) + C(12, 12, 2),
  landmark: P('M10 18v-7') + P('M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z') + P('M14 18v-7') + P('M18 18v-7') + P('M3 22h18') + P('M6 18v-7'),
  clock: C(12, 12, 10) + P('M12 6v6l4 2'),
  listchecks: P('m3 17 2 2 4-4') + P('m3 7 2 2 4-4') + P('M13 6h8') + P('M13 12h8') + P('M13 18h8'),
  plus: P('M5 12h14') + P('M12 5v14'),
  keyboard: P('M10 8h.01') + P('M12 12h.01') + P('M14 8h.01') + P('M16 12h.01') + P('M18 8h.01') + P('M6 8h.01') + P('M7 16h10') + P('M8 12h.01') + R(2, 4, 20, 16, 2),
  mic: P('M12 19v3') + P('M19 10v2a7 7 0 0 1-14 0v-2') + R(9, 2, 6, 13, 3),
  sparkles: P('M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z'),
}
export const icon = (name, size = 20) => `<svg class="ic${name === 'back' || name === 'next' ? ' flip' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ICONS.info}</svg>`

/** An icon for a choice that is a thing (housing, life events, what support covers, how to tell me). */
export function iconFor(label) {
  const l = String(label).toLowerCase()
  return l.includes('baby') ? 'baby' : l.includes('wedding') ? 'gem' : l.includes('move') ? 'truck' : l.includes('job') || l.includes('work') ? 'briefcase'
    : l.includes('school') ? 'school' : l.includes('medicine') || l.includes('doctor') ? 'pill' : l.includes('debt') || l.includes('instalment') ? 'banknote'
    : l.includes('rent') ? 'house' : l.includes('bill') ? 'receipt' : l.includes('food') ? 'food' : l.startsWith('none') || l === 'neither' ? 'none'
    : l.includes('own') ? 'key' : l.includes('family') ? 'users' : 'check'
}

// ---- Buddgy's face (BuddgyIcon), only the moods this page uses ----
const SHELL = [
  'M3.5 12.5a8.5 8.5 0 0 1 17 0V16a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5z',
  'M10 8.5h4a3.5 3.5 0 0 1 3.5 3.5v2.5a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5V12a3.5 3.5 0 0 1 3.5-3.5z',
  'M20.5 12h.5a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-.5',
  'M3.5 12H3a1.5 1.5 0 0 0-1.5 1.5v2A1.5 1.5 0 0 0 3 17h.5',
  'M16.3 5.2 17.5 2.5',
]
const EYES = [['M9.75 12.5v1.75', 'bg-fb bg-blink'], ['M14.25 12.5v1.75', 'bg-fb bg-blink']]
const TONE = { brand: 'var(--color-brand-primary-bright)', green: 'var(--color-brand-green)', gold: 'var(--color-brand-gold)', amber: 'var(--color-brand-amber)', muted: 'var(--color-brand-text-muted)' }
export const FACES = {
  awake: { tone: 'brand', paths: EYES },
  listening: { tone: 'brand', paths: [['M9 12.5v1.5', 'bg-fb bg-listen', 0], ['M12 11v4.5', 'bg-fb bg-listen', 120], ['M15 12v2.5', 'bg-fb bg-listen', 240]] },
  thinking: { tone: 'brand', paths: [['M9 13.5h.01', 'bg-fb bg-dot bg-think', 0], ['M12 13.5h.01', 'bg-fb bg-dot bg-think', 180], ['M15 13.5h.01', 'bg-fb bg-dot bg-think', 360]] },
  curious: { tone: 'brand', icon: 'bg-tilt', paths: [['M9.75 13v1.25', 'bg-fb bg-blink'], ['M14.25 12v2.25', 'bg-fb bg-blink'], ['M13.25 10.5l2-.5']] },
  done: { tone: 'green', paths: [['M9.25 13.5 11 15.25l3.75-3.75', 'bg-draw']] },
  happy: { tone: 'gold', face: 'bg-fb bg-hop', paths: [['M8.5 14a1.75 1.75 0 0 1 3 0'], ['M12.5 14a1.75 1.75 0 0 1 3 0']] },
  wink: { tone: 'gold', face: 'bg-fb bg-hop', paths: [EYES[0], ['M13.25 13.75l1-1 1 1'], ['M10.75 16a1.75 1.75 0 0 0 2.5 0']] },
  worried: { tone: 'amber', face: 'bg-fb bg-wobble', paths: [['M9.75 13v1'], ['M14.25 13v1'], ['M8.75 11.75 10.5 11'], ['M15.25 11.75 13.5 11'], ['M10.75 16.5a2 2 0 0 1 2.5 0']] },
  sleepy: { tone: 'muted', face: 'bg-fb bg-breathe', paths: [['M8.75 14h2'], ['M13.25 14h2'], ['M18.75 4.25h1.75l-1.75 2h1.75', 'bg-fb bg-zzz']] },
  offline: { tone: 'muted', paths: [['M8.5 13.75h2.5'], ['M13 13.75h2.5']] },
}
export function buddgyFace(mood = 'awake', size = 38) {
  const m = FACES[mood] ?? FACES.awake
  const shell = mood === 'offline' ? TONE.muted : 'currentColor'
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" overflow="visible"><g class="bg-fb bg-alive"><g class="${m.icon ?? ''}"><g stroke="${shell}">${SHELL.map((d) => P(d)).join('')}</g><g stroke="${TONE[m.tone]}" class="bg-fb bg-face-in"><g class="${m.face ?? ''}">${m.paths.map(([d, cls, delay]) => `<path d="${d}"${cls ? ` class="${cls}"` : ''}${cls?.includes('bg-draw') ? ' pathLength="10"' : ''}${delay ? ` style="animation-delay:${delay}ms"` : ''}/>`).join('')}</g></g></g></g></svg>`
}
/** Buddgy speaks (the onboarding v5 kit, kit.css .ob-say-av and .ob-say-bub): the avatar beside a bubble that hugs its
 * content. One speaker style for the whole builder. */
export const say = (mood, title, text = '') => `<div class="say-row" data-say="1"><div class="ob-say-av">${buddgyFace(mood, 40)}</div><div class="ob-say-bub"><p class="ob-g-title">${esc(title)}</p>${text ? `<p class="ob-g-text">${esc(text)}</p>` : ''}</div></div>`
/** BuddgyHead: the face on a soft teal tile, beside a screen's title. */
export const buddgyHead = (mood, size = 48) => `<span class="bhead-tile" data-mood="${mood}" style="inline-size:${size}px;block-size:${size}px;border-radius:${Math.round(size * 0.33)}px">${buddgyFace(mood, Math.round(size * 0.63))}</span>`

// ---- JourneyFrame: back, the builder's three named parts as a segmented bar, Skip ----
export const CHAPTERS = ['budget', 'questions', 'plan']
export function journeyFrame(chapter, labels, leaveOpen = false, draft = false) {
  const i = Math.max(0, CHAPTERS.indexOf(chapter))
  return `<div class="appbar">${btn(t('frame.back'), 'back', {}, { cls: 'ghost tiny icon-btn', label: t('frame.back_label') })}
    <div class="chapters" role="img" aria-label="${esc(t('frame.chapter_of', { n: i + 1, total: CHAPTERS.length, name: labels[i] }))}"><div class="segs">${CHAPTERS.map((c, k) => `<span class="seg ${k <= i ? 'on' : ''}"></span>`).join('')}</div><small class="ch-name">${esc(labels[i])}</small></div>
    ${draft ? `<span class="draft-chip" data-draft="1">${esc(t('frame.draft'))}</span>` : ''}${btn(t('frame.skip'), 'close', {}, { cls: 'ghost tiny', label: t('frame.skip_label'), controls: leaveOpen ? 'open' : 'shut' })}</div>`
}

// ---- RevealScreen's hero band with BandBar ----
export function heroBand({ label, chip, big, unit, parts = [], cells = [] }) {
  return `<div class="hero" data-reveal="1"><div class="hero-top"><span class="hero-label">${esc(label)}</span>${chip ? `<span class="hero-chip">${esc(chip)}</span>` : ''}</div>
    <p class="hero-num"><span class="big num" data-big="${esc(big)}">${esc(big)}</span><span class="unit">${esc(unit)}</span></p>
    ${parts.length ? `<div class="bandbar" aria-hidden="true">${parts.map((p) => `<span style="inline-size:${Math.max(2, Math.round(p.share * 100))}%;background:var(${p.color})"></span>`).join('')}</div>` : ''}
    ${cells.length ? `<div class="hero-cells">${cells.map((c) => `<div><small>${esc(c.label)}</small><b class="num">${esc(c.value)}</b></div>`).join('')}</div>` : ''}</div>`
}

// ---- FreeCapsule: what is left after what must be paid, with the last move as "was, now" ----
export function capsule({ left, cur, fmt, parts, move }) {
  const tone = left < 0 ? 'bad' : left === 0 ? 'warn' : 'good'
  const word = left < 0 ? t('capsule.short') : left === 0 ? t('capsule.nothing_left') : t('capsule.left')
  return `<div class="capsule ${tone}" data-left="${left}"><div class="cap-top"><div><small>${esc(word)}</small><b class="num">${esc(fmt(Math.abs(left), cur))}</b></div>
    ${move ? `<span class="cap-move" data-was="${move.was}" data-now="${move.now}">${esc(t('capsule.was_now', { was: fmt(move.was, cur), now: fmt(move.now, cur) }))}</span>` : ''}</div>
    <div class="cap-bar" aria-hidden="true">${parts.map((p) => `<span style="inline-size:${p.share * 100}%;background:var(${p.color})"></span>`).join('')}</div></div>`
}

// ---- LearningNote / CoachCard: one sentence, and a "why" that opens ----
export function learningNote(s, id, line, why) {
  const open = s.learn.includes(id)
  return `<div class="learn" role="note" data-learn="${id}">${icon('info', 16)}<div><p>${esc(line)}</p>${why ? `${open ? `<p class="why">${esc(why)}</p>` : ''}${btn(open ? t('learn.less') : t('learn.why'), 'learn', { id }, { cls: 'ghost tiny link', controls: open ? 'open' : 'shut' })}` : ''}</div></div>`
}

// ---- PickerRow: a label and its value in a divided card, opening a picker sheet ----
export const pickerRow = (label, value, id, o = {}) => tap(`<span class="pr-label">${o.icon ? icon(o.icon, 18) : ''}${esc(label)}</span><span class="pr-value">${esc(value)}${icon('next', 16)}</span>`, 'pickOpen', { id }, { cls: 'picker-row', label: `${label}: ${value}`, describedby: o.describedby || undefined })

// ---- SegmentedControl: two to five choices in one row ----
export function segmented(name, options, value, type, params) {
  return `<div class="segmented" role="group" aria-label="${esc(name)}">${options.map(([v, l]) => tap(esc(l), type, { ...params(v) }, { cls: `seg-b ${String(v) === String(value) ? 'on' : ''}`, pressed: String(v) === String(value) })).join('')}</div>`
}

// ---- SelectableCard tiles with a Lucide icon and the tick ----
export function tiles(options, isOn, type, params) {
  return `<div class="tiles">${options.map((o, n) => tap(`${icon(o.icon ?? iconFor(o.label), 22)}<span>${esc(o.label)}</span>${isOn(o, n) ? `<span class="tick">${icon('check', 14)}</span>` : ''}`, type, params(o, n), { cls: `tile ${isOn(o, n) ? 'on' : ''}`, pressed: Boolean(isOn(o, n)) })).join('')}</div>`
}

// ---- ui/progress with two labels: a bill's money set aside against its amount ----
export const fillBar = (share, left, right) => `<div class="fill" role="img" aria-label="${esc(`${left}, ${right}`)}"><div class="fill-track"><span style="inline-size:${Math.max(0, Math.min(100, Math.round(share * 100)))}%"></span></div><div class="fill-labels"><small>${esc(left)}</small><small>${esc(right)}</small></div></div>`

// ---- EmptyState with Buddgy in the illustration slot ----
export const emptyState = (mood, title, body) => `<div class="empty">${buddgyHead(mood, 72)}<b>${esc(title)}</b><p class="fine">${esc(body)}</p></div>`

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
