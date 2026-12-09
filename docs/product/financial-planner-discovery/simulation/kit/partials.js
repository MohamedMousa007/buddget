// The app's chrome and icons as plain strings, so every screen renders in Node (smoke.mjs) and in the page alike.
// Ported from the onboarding v5 mockup's src/partials.js (branch claude/buddget-onboarding-redesign-99c340), which
// copies each part from the app component named beside it: Lucide icons (lucide-react, via kit/icons.js), BuddgyIcon
// (src/components/ai/BuddgyIcon.tsx), the buddget wordmark, the iOS status bar (frame chrome), the mobile header
// (src/components/layout/DesktopHeaderBar.tsx + BudgetHeaderButton.tsx) and the bottom nav (BottomNav.tsx).
// Class strings here are written as short hooks; kit/real.js holds the components' class strings for each hook.
import { ICONS, WORDMARK } from './icons.js'

/** The prototype's older icon names, kept so the screens read the same: each is the Lucide icon the app uses. */
const ALIAS = { back: 'chevron-left', next: 'chevron-right', down: 'chevron-down', close: 'x', listchecks: 'list-checks', food: 'utensils-crossed', bank: 'landmark', grip: 'grip-vertical', none: 'ban', truck: 'truck' }
const FLIP = new Set(['chevron-left', 'chevron-right', 'arrow-left', 'arrow-right'])

/** A Lucide icon, stroke 2 like lucide-react's default; chevrons turn in right to left (`rtl:rotate-180`, as the app). */
export function icon(name, size = 20, sw = 2, cls = '') {
  const n = ALIAS[name] ?? name
  if (!ICONS[n]) throw new Error(`kit: no icon "${name}" (add it to kit/gen-icons.mjs)`)
  const c = [FLIP.has(n) ? 'rtl:rotate-180' : '', cls].filter(Boolean).join(' ')
  return `<svg${c ? ` class="${c}"` : ''} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`
}

// BuddgyIcon: shell + mood face, with buddgy-motion.css classes (in the app's compiled CSS).
const TONE = { ink: 'currentColor', brand: 'var(--color-brand-primary-bright)', green: 'var(--color-brand-green)', gold: 'var(--color-brand-gold)', amber: 'var(--color-brand-amber)', danger: 'var(--color-brand-red)', muted: 'var(--color-brand-text-muted)' }
const FACES = {
  idle: ['ink', ['M10.25 10.75v5', 'M10.25 10.75h2a1.25 1.25 0 0 1 0 2.5h-2', 'M10.25 13.25h2.5a1.25 1.25 0 0 1 0 2.5h-2.5'], ''],
  awake: ['brand', ['M9.75 12.5v1.75', 'M14.25 12.5v1.75'], 'blink'],
  happy: ['gold', ['M8.5 14a1.75 1.75 0 0 1 3 0', 'M12.5 14a1.75 1.75 0 0 1 3 0'], 'hop'],
  done: ['green', ['M9.25 13.5 11 15.25l3.75-3.75'], 'draw'],
  thinking: ['brand', ['M9 13.5h.01', 'M12 13.5h.01', 'M15 13.5h.01'], 'think'],
  listening: ['brand', ['M9 12.5v1.5', 'M12 11v4.5', 'M15 12v2.5'], 'listen'],
  curious: ['brand', ['M9.75 13v1.25', 'M14.25 12v2.25', 'M13.25 10.5l2-.5'], 'tilt'],
  wink: ['gold', ['M9.75 12.5v1.75', 'M13.25 13.75l1-1 1 1', 'M10.75 16a1.75 1.75 0 0 0 2.5 0'], 'hop'],
  talking: ['brand', ['M9.75 11.75v1.5', 'M14.25 11.75v1.5', 'M11.25 15.25h1.5a.75.75 0 0 1 0 1.5h-1.5a.75.75 0 0 1 0-1.5z'], 'talk'],
  worried: ['amber', ['M9.75 13v1', 'M14.25 13v1', 'M8.75 11.75 10.5 11', 'M15.25 11.75 13.5 11', 'M10.75 16.5a2 2 0 0 1 2.5 0'], 'wobble'],
  alert: ['amber', ['M12 10.75v2.5', 'M12 15.75h.01'], 'shake'],
  sleepy: ['muted', ['M8.75 14h2', 'M13.25 14h2', 'M18.75 4.25h1.75l-1.75 2h1.75'], 'breathe'],
  offline: ['muted', ['M8.5 13.75h2.5', 'M13 13.75h2.5'], ''],
}
export function buddgy(mood = 'awake', size = 48, { stroke = 1.75, filled = true, alive = true } = {}) {
  const [tone, paths, motion] = FACES[mood] ?? FACES.awake
  const fill = (v) => (filled ? ` fill="${v}"` : '')
  const face = paths.map((d, i) => {
    let cls = 'bg-fb'
    let style = ''
    if (motion === 'blink' || ((mood === 'talking' || mood === 'curious') && i < 2)) cls += ' bg-blink'
    if (motion === 'think') { cls += ' bg-think'; style = `animation-delay:${i * 180}ms` }
    if (motion === 'listen') { cls += ' bg-listen'; style = `animation-delay:${i * 120}ms` }
    if (motion === 'draw') cls += ' bg-draw'
    if (mood === 'talking' && i === 2) cls += ' bg-talk'
    if (mood === 'sleepy' && i === 2) cls += ' bg-zzz'
    return `<path class="${cls}"${style ? ` style="${style}"` : ''} d="${d}"${motion === 'think' ? ' stroke-width="2.3"' : ''}${motion === 'draw' ? ' pathLength="10"' : ''}/>`
  }).join('')
  const faceMotion = { hop: 'bg-hop', wobble: 'bg-wobble', breathe: 'bg-breathe' }[motion] ?? ''
  const iconMotion = { tilt: 'bg-tilt', shake: 'bg-shake' }[motion] ?? ''
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" overflow="visible" aria-hidden="true" data-mood="${mood}"><g class="bg-fb${alive ? ' bg-alive' : ''}"><g class="${iconMotion}"><g stroke="${mood === 'sleepy' || mood === 'offline' ? TONE.muted : 'currentColor'}"><path${fill('var(--color-brand-elevated)')} d="M3.5 12.5a8.5 8.5 0 0 1 17 0V16a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5z"/><path${fill('var(--color-brand-sunken)')} d="M10 8.5h4a3.5 3.5 0 0 1 3.5 3.5v2.5a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5V12a3.5 3.5 0 0 1 3.5-3.5z"/><path${fill('var(--color-brand-elevated)')} d="M20.5 12h.5a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-.5"/><path${fill('var(--color-brand-elevated)')} d="M3.5 12H3a1.5 1.5 0 0 0-1.5 1.5v2A1.5 1.5 0 0 0 3 17h.5"/><path d="M16.3 5.2 17.5 2.5"/></g><g stroke="${TONE[tone]}" class="bg-fb bg-face-in"><g class="bg-fb ${faceMotion}">${face}</g></g></g></g></svg>`
}

export const wordmark = (h = 24) => `<svg viewBox="66 -720 4011 952" height="${h}" width="${((h * 4011) / 952).toFixed(1)}" aria-hidden="true">${WORDMARK}</svg>`

/** iOS status bar: frame chrome, not app UI (onboarding kit `x-status`). */
export const statusBar = () => `<div class="statusbar" aria-hidden="true"><span class="sb-time">9:41</span><span class="ob-status-r"><svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg><svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0zM3.2 6.6a6.8 6.8 0 0 1 9.6 0l-1.6 1.6a4.5 4.5 0 0 0-6.4 0zM.8 4.2a10.2 10.2 0 0 1 14.4 0L13.6 5.8a7.9 7.9 0 0 0-11.2 0z" fill="currentColor"/></svg><svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="18" height="9" rx="2" fill="currentColor"/><rect x="25" y="4.5" width="1.5" height="4" rx=".75" fill="currentColor" opacity=".4"/></svg></span></div>`

/** The mobile header (DesktopHeaderBar mobile row): wordmark, divider, the section title, the Budget button (brand
 * tint on a budget route, as BudgetHeaderButton) and the avatar. Chrome only: the controls are not part of this demo
 * screen, so they are drawn, not wired. */
export const appHeader = (title, avatarLabel, extra = '') => `<div class="hdr"><span class="hdr-logo">${wordmark(24)}</span><span class="hdr-div"></span><span class="hdr-title">${title}</span><span class="hdr-end">${extra}<span class="hdr-btn-wrap"><span class="hdr-budget">${icon('sliders-horizontal', 18, 1.75)}</span></span><span class="hdr-btn-wrap"><span class="hdr-avatar" title="${avatarLabel}">${icon('user', 16)}</span></span></span></div>`

/** The bottom nav (BottomNav.tsx): Flow, Accounts, the + button, Savings, Debts. None is current inside the builder. */
export function bottomNav(labels) {
  const tab = (ic, label) => `<div class="nav-cell"><span class="nav-tab"><span class="nav-ic">${icon(ic, 24, 1.75)}</span><span class="nav-l">${label}</span></span></div>`
  return `<nav class="tabbar" aria-label="${labels.nav}"><div class="tabbar-grid">${tab('flow-tab', labels.flow)}${tab('wallet', labels.accounts)}<div class="nav-cell"><span class="nav-fab">${icon('plus', 26, 2.25)}</span></div>${tab('coins', labels.savings)}${tab('landmark', labels.debts)}</div></nav>`
}
