// The Budget page's empty state, where the builder starts (document 24): CreateChooser on main and the onboarding v5
// screen 60-budget "Arrive". Three intent cards open the builder; "or build it yourself" offers Blank (Build it
// yourself), Template and Copy a plan. Template and Copy a plan are the app's own features, outside this builder: they
// open a short sheet that says so, with a way back.
import { esc, btn, tap } from '../ui.js'
import { t } from '../copy.js'
import { icon } from './kit.js'

const INTENT_UI = { save: { icon: 'coins', cat: 1 }, goal: { icon: 'target', cat: 2 }, debt: { icon: 'landmark', cat: 3 } }

export function sBudget(c) {
  const { s } = c
  const card = (id) => tap(`<span class="tint-tile" style="--tint:var(--color-cat-${INTENT_UI[id].cat})">${icon(INTENT_UI[id].icon, 22)}</span><span class="intent-text"><b>${esc(t(`budget.${id}`))}</b><small>${esc(t(`budget.${id}_sub`))}</small></span>${icon('next', 16)}`, 'intent', { id }, { cls: `intent-card${s.intent === id ? ' on' : ''}` })
  return `<div class="row end"><span class="time-chip">${icon('clock', 12)}${esc(t('budget.about'))}</span></div>
  <p class="micro">${t('budget.builder')}</p>
  <h2 tabindex="-1">${t('budget.title')}</h2>
  <p class="lead">${t('budget.sub')}</p>
  <div class="intents">${['save', 'goal', 'debt'].map(card).join('')}</div>
  <div class="or-line"><span></span><small>${t('budget.or_build')}</small><span></span></div>
  <div class="build-own">${btn(t('budget.blank'), 'blank', {}, { cls: 'ghost' })}${btn(t('budget.template'), 'sheet', { id: 'outside:template' }, { cls: 'ghost', controls: s.sheet === 'outside:template' ? 'open' : 'shut' })}${btn(t('budget.copy'), 'sheet', { id: 'outside:copy' }, { cls: 'ghost', controls: s.sheet === 'outside:copy' ? 'open' : 'shut' })}</div>
  <p class="fine wait">${t('budget.pick')}</p>`
}

/** Template or Copy a plan: the app's own features, not part of this builder. Back returns to the Budget page. */
export const outsideSheet = (which) => `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grab"></div>
  <b id="sheet-title">${t(`budget.${which}`)}</b>
  <p>${t('budget.outside')}</p>
  <div class="row">${btn(t('budget.outside_back'), 'sheetClose', {}, { cls: 'primary' })}${btn(t('budget.blank'), 'blank', {}, { cls: 'ghost' })}</div></div>`
