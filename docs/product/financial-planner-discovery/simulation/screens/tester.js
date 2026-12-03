// The app mockup's tester parts (mockup.html, state.mode 'app'): the person chooser, the Test menu sheet and the
// test-helper chips. Everything here is for the person testing the app; none of it is part of the product itself.
import { esc, btn, tap, choice } from '../ui.js'
import { t, EN, AR_RUN, END } from '../copy.js'
import { APP_PEOPLE } from '../demo-people.js'
import { STAGES } from '../state.js'
import { countryName } from '../places.js'
import { segmented } from './kit.js'
import { freshOf, personaAnswer } from '../model.js'

/** A tester's helper: dashed, labelled "Test helper", visibly not the product. */
export const helper = (label, type, params) => `<div class="helper-row">${btn(label, type, params, { cls: 'helper' })}</div>`

const langToggle = (s) => `<div class="lang-toggle">${segmented(t('menu.language'), [['en', `${EN}English${END}`], ['ar', `${AR_RUN}العربية${END}`]], s.lang, 'setLang', (v) => ({ id: v }))}</div>`

/** "Who would you like to test as?": Start empty (start C, the profile only) first, then a card per person, each with
 * a one-line description and a tag (the four starts of document 24 first). */
export function sStart(c) {
  const { s } = c
  const people = APP_PEOPLE.map((p) => tap(`<span class="initial" aria-hidden="true">${esc(t(`people.${p.id}.name`).slice(0, 1))}</span><span class="who"><b>${esc(t(`people.${p.id}.name`))}</b><small>${esc(t(`people.${p.id}.blurb`))}</small><span class="chip brand">${esc(t(`people.${p.id}.tag`))}</span></span>`, 'persona', { id: p.id }, { cls: 'who-card' })).join('')
  return `<h2 tabindex="-1">${t('start.title')}</h2>
  <p class="lead">${t('start.lead')}</p>
  ${langToggle(s)}
  <div class="card">${btn(t('start.empty'), 'persona', { id: 'omar' }, { cls: 'primary' })}<p class="fine">${t('start.empty_note')}</p></div>
  <div class="label">${t('start.people')}</div>
  <div class="who-list">${people}</div>`
}

/** On the question card, the recorded answer to the question on screen fills it from here (never on the card). */
function helperRow(c) {
  const { s, persona } = c
  const q = s.screen === 'questions' ? freshOf(c, s)[0] : null
  return q && personaAnswer(persona, s, q.id) ? helper(t('helper.answer', { a: t(`people.${persona.id}.name`) }), 'qPersona', { id: q.id }) : ''
}

/** The Test menu: switch person, restart, a stage, language, theme, plan currency and the "what would change" switches. */
export function testMenuSheet(c) {
  const { s, plan, start } = c
  const row = (label, html) => `<div class="menu-row"><span class="label">${esc(label)}</span><div class="pick">${html}</div></div>`
  return `<div class="sheet test-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grab"></div>
  <div class="sheet-head"><b id="sheet-title">${t('menu.title')}</b>${btn(t('common.close'), 'sheetClose', {}, { cls: 'ghost tiny' })}</div>
  <p class="fine">${t('menu.note')}</p>
  ${helperRow(c)}
  ${row(t('menu.person'), [...APP_PEOPLE.map((p) => choice(t(`people.${p.id}.name`), 'persona', { id: p.id }, s.pid === p.id))].join(''))}
  <div class="row">${btn(t('menu.restart'), 'restart', {}, { cls: 'ghost tiny' })}${btn(t('menu.chooser'), 'chooser', {}, { cls: 'ghost tiny' })}</div>
  ${row(t('menu.stage'), STAGES.map(([k, to]) => choice(t(k), 'jump', { to }, s.screen === to)).join(''))}
  ${row(t('menu.language'), langToggle(s))}
  ${row(t('menu.theme'), segmented(t('menu.theme'), [['auto', t('menu.auto')], ['light', t('menu.light')], ['dark', t('menu.dark')]], s.theme, 'theme', (v) => ({ id: v })))}
  ${row(t('menu.cur'), ['EGP', 'SAR', 'USD', 'EUR', 'KWD'].map((k) => choice(k, 'labCur', { id: k }, plan.cur === k)).join(''))}
  ${row(t('menu.change'), `${btn(t('menu.income_down'), 'income', { n: -2000 }, { cls: 'tiny' })}${btn(t('menu.income_up'), 'income', { n: 2000 }, { cls: 'tiny' })}`)}
  ${row(t('menu.country'), ['EG', 'SA', 'DE'].map((k) => choice(countryName(k), 'labCountry', { id: k }, start.country === k)).join(''))}
  <div class="row">${btn(t('menu.close'), 'sheetClose', {}, { cls: 'primary' })}</div></div>`
}
