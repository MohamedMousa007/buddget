// Screens 6 and 7: the person's own words, and the cards Buddgy wrote back from them. Nothing is saved until Save.
import { esc, btn, choice, field, area, chip } from '../ui.js'
import { t, ltr, labelText, engPlain, eng } from '../copy.js'
import { wordsOf, LIBRARY } from '../model.js'
import { rereadOf } from '../state.js'
import { CATS } from '../engine/catalog.js'
import { pickerRow } from './kit.js'
import { helper } from './tester.js'
import { curName } from '../places.js'
import { CHECK, RED, DOMAIN, describe, said } from '../copy.js'

const rtl = (lang) => (String(lang).startsWith('ar') ? 'rtl' : 'ltr')

export function sWords(c) {
  const { s, persona } = c
  const n = persona.narrative
  if (!n || s.how === 'ask' || !s.how) {
    return `<h2 tabindex="-1">${t('words.your_words')}</h2>
    <p class="lead">${!n ? `${t('words.a_chose_short_questions_so', { a: esc(persona.name) })}` : s.how === 'ask' ? t('words.you_chose_to_answer_short') : t('words.you_have_not_chosen_how')}</p>
    <p class="fine">${t('words.telling_me_in_your_own')}</p>
    <div class="row">${btn(t('words.continue'), 'go', { to: 'picture' }, { cls: 'primary' })}${n ? btn(t('words.tell_me_in_my_own'), 'go', { to: 'how' }, { cls: 'ghost' }) : ''}</div>`
  }
  if (s.wedit) return editWords(c)
  // Nothing written yet (Start empty): an invitation to type, never "here is what you wrote" over an empty box.
  if (!wordsOf(s, persona)) {
    return `<h2 tabindex="-1">${t('words.app_title')}</h2>
    <p class="lead">${t('words.app_lead')}</p>
    <div class="row">${btn(t('words.type_them'), 'wEdit', {}, { cls: 'primary' })}${btn(t('words.answer_questions_instead'), 'go', { to: 'picture' }, { cls: 'ghost' })}</div>`
  }
  if (s.mode === 'app' && n.text && !s.words.rec && s.words.text === null) {
    return `<h2 tabindex="-1">${t('words.app_title')}</h2>
    <p class="lead">${t('words.app_lead')}</p>
    ${helper(t('helper.words', { a: persona.name }), 'wRecorded', {})}
    <div class="row">${btn(t('words.answer_questions_instead'), 'go', { to: 'picture' }, { cls: 'primary' })}</div>`
  }
  const text = wordsOf(s, persona)
  return `<h2 tabindex="-1">${n.mode === 'voice' ? t('words.here_is_what_i_heard') : t('words.here_is_what_you_wrote')}</h2>
  <p class="lead">${n.mode === 'voice' ? t('words.check_the_words_before_i') : t('words.i_read_this_next_and')}</p>
  <div class="note" dir="${rtl(n.lang)}" lang="${esc(n.lang)}">${esc(text)}</div>
  ${s.words.text !== null ? `<p class="fine">${t('words.edited')}</p>` : ''}
  ${n.gloss && s.mode !== 'app' ? `<p class="fine reviewer"><b>${t('words.for_the_reviewer_not_shown')}</b> ${esc(n.gloss)}</p>` : ''}
  <div class="row">${chip(n.mode === 'voice' ? t('words.voice_note_the_sound_is') : t('words.typed'))}${chip(t('words.kept_open_it_again_from'))}</div>
  ${s.told ? `<p class="fine">${t('words.html_you_saved_what_i_understood')}</p>` : ''}
  <div class="row">${btn(t('words.read_my_words'), 'go', { to: 'understood' }, { cls: 'primary' })}${btn(t('words.edit'), 'wEdit', {}, { cls: 'ghost' })}</div>`
}

/** Editing the words: the text, then what changed, each offer with its own tap. Nothing is saved until "Use". */
const describe_ = (p, c) => describe(p, { cheques: c?.plan?.n?.market?.legalRisk })
function editWords(c) {
  const { s, persona } = c
  const n = persona.narrative
  const w = s.wedit
  const head = `<h2 tabindex="-1">${t('words.edit_title')}</h2>
  ${area({ id: 'f-words', label: t('words.edit_label'), type: 'wText', value: w.text, dir: rtl(n.lang), lang: n.lang })}`
  if (!w.checked) return `${head}<p class="fine">${t('words.edit_hint')}</p>
  <div class="row">${btn(t('words.check'), 'wCheck', {}, { cls: 'primary' })}${btn(t('words.cancel'), 'wCancel', {}, { cls: 'ghost' })}</div>`
  const r = rereadOf(s)
  const same = r.cards.filter((x) => x.status === 'unchanged').length
  const pick = (id) => w.pick[id]
  const cardOf = (id) => c.proposals.find((p) => p.id === id)
  const changed = r.cards.filter((x) => x.status === 'amountChanged').map((x) => `<div class="card"><b>${t('words.amount_changed', { from: ltr(Number(x.from).toLocaleString('en-US')), to: ltr(Number(x.to).toLocaleString('en-US')) })}</b>
    <div class="quote" dir="auto">“${esc(x.newQuote)}”</div>
    <div class="pick">${choice(t('words.update'), 'wPick', { id: `card:${x.id}`, key: 'update' }, pick(`card:${x.id}`) === 'update')}${choice(t('words.keep_old'), 'wPick', { id: `card:${x.id}`, key: 'keep' }, pick(`card:${x.id}`) === 'keep')}</div></div>`).join('')
  const gone = r.cards.filter((x) => x.status === 'quoteGone').map((x) => `<div class="card"><b>${esc(cardOf(x.id) ? describe_(cardOf(x.id), c) : x.quote)}</b><p class="fine">${t('words.quote_gone')}</p>
    <div class="quote" dir="auto">“${esc(x.quote)}”</div>
    <div class="pick">${['keep', 'change', 'remove'].map((k) => choice(t(`words.gone_${k}`), 'wPick', { id: `card:${x.id}`, key: k }, pick(`card:${x.id}`) === k)).join('')}</div></div>`).join('')
  const found = r.found.map((x, i) => `<div class="card"><b>${t('words.found', { amount: ltr(Number(x.amount).toLocaleString('en-US')) })}</b>
    <div class="quote" dir="auto">“${esc(x.quote)}”</div>
    ${x.suggest && pick(`found:${i}`) !== x.suggest ? `<div class="pick">${btn(t('words.suggest', { cat: labelText(CATS[x.suggest]?.label ?? x.suggest) }), 'wPick', { id: `found:${i}`, key: x.suggest }, { cls: 'pill suggest' })}</div>` : ''}
    ${pickerRow(t('words.found_pick'), pick(`found:${i}`) && pick(`found:${i}`) !== 'dismiss' ? labelText(CATS[pick(`found:${i}`)]?.label) || t('words.found_choose') : t('words.found_choose'), `category|found|${i}`)}
    ${pick(`found:${i}`) === 'dismiss' ? `<p class="fine">${t('words.dismissed')}</p>` : btn(t('words.dismiss'), 'wPick', { id: `found:${i}`, key: 'dismiss' }, { cls: 'ghost tiny' })}</div>`).join('')
  const unread = r.unread.length ? `<div class="label">${t('words.unread_title')}</div>${r.unread.map((x) => `<div class="quote" dir="auto">“${esc(x.quote)}”</div>`).join('')}<div class="row">${btn(t('words.unread_add'), 'go', { to: 'manual' }, { cls: 'ghost tiny' })}</div>` : ''
  const chosen = Object.keys(w.pick).length
  return `${head}
  <p class="lead">${t('words.same', { n: same })}</p>
  ${changed}${gone}${found}${unread}
  ${!changed && !gone && !found && !unread ? `<p class="fine">${t('words.nothing_new')}</p>` : ''}
  <p class="fine">${t('words.nothing_saved')}</p>
  <div class="row">${btn(chosen ? t('words.use', { n: chosen }) : t('words.use_text'), 'wUse', {}, { cls: 'primary' })}${btn(t('words.cancel'), 'wCancel', {}, { cls: 'ghost' })}</div>`
}

const BADGE = () => ({ create: [t('words.new'), 'brand'], update: [t('words.changes_what_you_entered'), 'warn'], duplicate: [t('words.already_known'), ''], set: [t('words.about_you'), ''], answered: [t('words.noted'), ''], clarify: [t('words.which_one'), 'warn'] })
const mainField = (data) => ['value', 'payment', 'contribution', 'target', 'balance'].find((k) => data?.[k]?.amt !== undefined)

function factCard(p, c) {
  const { s, persona } = c
  const d = s.draft[p.id]
  const off_ = d === 'reject'
  const red = p.checks.filter((x) => RED.has(x))
  const needsTap = red.length > 0 || p.checks.includes('needs_readback')
  const tapped = d === 'accept' || Boolean(d?.edit) || Boolean(d?.answer)
  const picked = d?.answer !== undefined ? p.options?.find((o) => o.key === d.answer) : undefined
  const edited = d?.edit
  const shown = edited ? describe_({ ...p, data: edited }, c) : picked ? (picked.data ? `${describe_(p, c)} · ${engPlain(picked.label)}` : t('words.keep_what_you_already_entered')) : describe_(p, c)
  const f = mainField(edited ?? p.data)
  const state = off_ ? t('words.removed_will_not_be_saved') : p.action === 'duplicate' ? t('words.already_known_nothing_to_save') : p.action === 'clarify' && !picked ? t('words.waiting_for_your_choice') : needsTap && !tapped ? t('words.needs_your_tap_before_it') : t('words.will_be_saved')
  const recorded = persona.decisions?.[p.id]
  const err = s.err?.key === `fact:${p.id}` ? t(s.err.text) : null
  return `<div class="card fact ${off_ ? 'off' : ''} ${red.length ? 'crit' : ''}"><div class="top"><b>${esc(shown)}</b>${chip(...BADGE()[p.action])}</div>
    ${p.quote ? `<div class="quote" dir="auto" lang="${esc(persona.narrative.lang)}">“${esc(p.quote)}”</div>` : ''}
    ${p.checks.some((k) => k !== 'currency_assumed') || p.certainty !== 'explicit' ? `<div class="row">${p.certainty === 'approximate' ? chip(t('words.you_said_about')) : ''}${p.certainty === 'implied' ? chip(t('words.implied_please_confirm'), 'warn') : ''}${p.checks.filter((k) => k !== 'currency_assumed').map((k) => (CHECK[k] ? chip(...CHECK[k]) : '')).join('')}</div>` : ''}
    ${p.checks.includes('needs_readback') && !off_ ? `<p class="fine">${t('words.you_said_this_amount_in', { a: esc(said((edited ?? p.data)[f])) })}</p>` : ''}
    ${red.length && !off_ ? `<p class="fine">${red.includes('amount_not_in_quote') ? `${t('words.i_wrote_a_but_i', { a: esc(said(p.data[f])) })}` : red.includes('quote_not_in_text') ? t('words.i_cannot_find_these_words') : t('words.the_currency_here_does_not')}</p>` : ''}
    ${p.options ? `<div class="pick">${p.options.map((o) => choice(eng(o.strings, o.label), 'factChoose', { id: p.id, key: o.key }, d?.answer === o.key)).join('')}</div>${recorded?.answer && s.mode !== 'app' ? `<p class="fine reviewer">${t('words.a_chose_b', { a: esc(persona.name), b: esc(p.options.find((o) => o.key === recorded.answer)?.label ?? '') })}</p>` : ''}` : ''}
    ${s.editing === p.id && f ? field({ id: `f-fact-${p.id}`, label: `${t('words.the_amount_in_a', { a: (edited ?? p.data)[f].cur })}`, type: 'factAmt', params: { id: p.id }, value: (edited ?? p.data)[f].amt, err }) : ''}
    <div class="meta">${esc(state)}</div>
    ${p.action === 'duplicate' ? '' : `<div class="row">${off_ ? btn(t('words.put_it_back'), 'factPut', { id: p.id }, { cls: 'tiny' }) : `${needsTap && !tapped && !p.options ? btn(red.length ? t('words.keep_it_anyway') : t('words.yes_that_is_right'), 'factKeep', { id: p.id }, { cls: 'tiny' }) : ''}${f && !p.options ? btn(s.editing === p.id ? t('words.done') : t('words.change_the_amount'), 'factEdit', { id: p.id }, { cls: 'tiny' }) : ''}${btn(t('words.remove'), 'factRemove', { id: p.id }, { cls: 'tiny' })}`}</div>`}</div>`
}

export function sUnderstood(c) {
  const { s, persona, proposals } = c
  if (!persona.candidates || !s.how || s.how === 'ask') {
    return `<h2 tabindex="-1">${t('words.here_is_what_i_understood')}</h2>
    <p class="lead">${!persona.candidates ? `${t('words.a_chose_short_questions_so_2', { a: esc(persona.name) })}` : t('words.nothing_yet_you_have_not')}</p>
    <div class="row">${btn(t('words.continue'), 'go', { to: 'picture' }, { cls: 'primary' })}${persona.candidates ? btn(t('words.tell_me_in_my_own'), 'go', { to: 'how' }, { cls: 'ghost' }) : ''}</div>`
  }
  const groups = {}
  for (const p of proposals) (groups[DOMAIN[p.domain] ?? t('words.other')] ??= []).push(p)
  const kept = proposals.filter((p) => s.draft[p.id] !== 'reject' && p.action !== 'duplicate').length
  const waiting = proposals.filter((p) => s.draft[p.id] !== 'reject' && (p.checks.some((x) => RED.has(x) || x === 'needs_readback') ? !(s.draft[p.id] === 'accept' || s.draft[p.id]?.edit) : false)).length
  return `<h2 tabindex="-1">${t('words.here_is_what_i_understood')}</h2>
  <p class="lead">${t('words.nothing_is_saved_yet_keep')}</p>
  ${proposals.some((p) => p.checks.includes('currency_assumed')) ? `<p class="fine">${t('words.amounts_with_no_currency_are', { a: esc(curName(proposals.find((p) => p.checks.includes('currency_assumed'))?.data?.value?.cur ?? c.start.planCur)) })}</p>` : ''}
  ${Object.entries(groups).map(([g, ps]) => `<div class="label">${esc(t('understood.group_count', { n: ps.length, group: g }))}</div>${ps.map((p) => factCard(p, c)).join('')}`).join('')}
  ${waiting ? `<p class="fine">${t('words.a_your_own_tap_saving', { a: waiting === 1 ? t('words.one_card_needs') : t('words.cards_need', { n: ltr(waiting) }), b: waiting === 1 ? t('words.that_card') : t('words.those_cards') })}</p>` : ''}
  <div class="row">${btn(kept === 0 ? t('words.save_nothing_kept') : `${t('words.save_a', { a: kept === 1 ? t('words.this_card') : t('words.these_cards', { n: ltr(kept) }) })}`, 'save', {}, { cls: 'primary' })}${btn(t('words.see_my_words_again'), 'go', { to: 'words' }, { cls: 'ghost' })}</div>`
}
