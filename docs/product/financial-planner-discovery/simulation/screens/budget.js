// The Budget page's empty state, where the builder starts (document 24): builder/CreateChooser.tsx on main, inside
// the page body. Three intent cards open the builder; "or build it yourself" offers Blank (Build it yourself),
// Template and Copy a plan. Template and Copy a plan are the app's own features, outside this builder: they open a
// short sheet that says so, with a way back.
import { esc, btn, tap } from '../ui.js'
import { t } from '../copy.js'
import { icon, buddgyHead, sheet } from './kit.js'

const INTENT_UI = { save: { icon: 'coins', cat: 1 }, goal: { icon: 'target', cat: 2 }, debt: { icon: 'landmark', cat: 3 } }
// TintedTile: the category colour on a 16% mix with the card.
const tint = (cat) => `color:var(--color-cat-${cat});background:color-mix(in srgb, var(--color-cat-${cat}) 16%, var(--color-brand-card))`
const ownBtn = (label, ic, type, params, o = {}) => tap(`${icon(ic, 18)}<span>${esc(label)}</span>`, type, params, { cls: 'btn tiny own', ...o })

export function sBudget(c) {
  const { s } = c
  const card = (id) => tap(`<span class="tint-tile" style="${tint(INTENT_UI[id].cat)}">${icon(INTENT_UI[id].icon, 24)}</span><span class="intent-text"><span class="intent-name">${esc(t(`budget.${id}`))}</span><span class="intent-sub">${esc(t(`budget.${id}_sub`))}</span></span>${icon('next', 18)}`, 'intent', { id }, { cls: `intent-card${s.intent === id ? ' on' : ''}` })
  return `<div class="cc-top"><span class="cc-time">${icon('clock', 12)}${esc(t('budget.about'))}</span></div>
  <div class="cc-head">${buddgyHead('curious', 52)}<div class="cc-head-t"><span class="micro">${t('budget.builder')}</span><h2 class="cc-title" tabindex="-1">${t('budget.title')}</h2></div></div>
  <p class="lead">${t('budget.sub')}</p>
  <div class="intents">${['save', 'goal', 'debt'].map(card).join('')}</div>
  <div class="or-line"><span class="or-rule"></span><span class="or-text">${t('budget.or_build')}</span><span class="or-rule"></span></div>
  <div class="build-own">${ownBtn(t('budget.blank'), 'file-plus', 'blank', {})}${ownBtn(t('budget.template'), 'layout-template', 'sheet', { id: 'outside:template' }, { controls: s.sheet === 'outside:template' ? 'open' : 'shut' })}${ownBtn(t('budget.copy'), 'copy', 'sheet', { id: 'outside:copy' }, { controls: s.sheet === 'outside:copy' ? 'open' : 'shut' })}</div>
  <p class="fine wait">${t('budget.pick')}</p>`
}

/** Template or Copy a plan: the app's own features, not part of this builder. Back returns to the Budget page. */
export const outsideSheet = (which) => sheet({
  title: t(`budget.${which}`),
  body: `<p class="lead">${t('budget.outside')}</p>`,
  footer: `${btn(t('budget.outside_back'), 'sheetClose', {}, { cls: 'primary' })}${btn(t('budget.blank'), 'blank', {}, { cls: 'ghost' })}`,
})
