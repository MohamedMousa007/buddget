// Screens 6 and 7: the person's own words, and the cards Buddgy wrote back from them. Nothing is saved until Save.
import { esc, btn, choice, field, off, chip } from '../ui.js'
import { CHECK, RED, DOMAIN, describe, said } from '../copy.js'

const rtl = (lang) => (String(lang).startsWith('ar') ? 'rtl' : 'ltr')

export function sWords(c) {
  const { s, persona } = c
  const n = persona.narrative
  if (!n || s.how === 'ask' || !s.how) {
    return `<h2 tabindex="-1">Your words</h2>
    <p class="lead">${!n ? `${esc(persona.name)} chose short questions, so there are no recorded words for this person.` : s.how === 'ask' ? 'You chose to answer short questions instead. That works just as well.' : 'You have not chosen how to tell me yet.'}</p>
    <p class="fine">Telling me in your own words stays open: you can do it any time from What Buddgy knows.</p>
    <div class="row">${btn('Continue', 'go', { to: 'picture' }, { cls: 'primary' })}${n ? btn('Tell me in my own words', 'go', { to: 'how' }, { cls: 'ghost' }) : ''}</div>`
  }
  return `<h2 tabindex="-1">${n.mode === 'voice' ? 'Here is what I heard' : 'Here is what you wrote'}</h2>
  <p class="lead">${n.mode === 'voice' ? 'Check the words before I read them.' : 'I read this next and write back what I understood.'}</p>
  <div class="note" dir="${rtl(n.lang)}" lang="${esc(n.lang)}">${esc(n.text)}</div>
  ${n.gloss ? `<p class="fine reviewer"><b>For the reviewer, not shown to the person:</b> ${esc(n.gloss)}</p>` : ''}
  <div class="row">${chip(n.mode === 'voice' ? 'Voice note: the sound is not kept, the words are' : 'Typed')}${chip('Kept: open it again from What Buddgy knows')}</div>
  ${s.told ? '<p class="fine">You saved what I understood from these words. Reading them again shows the same cards.</p>' : ''}
  <div class="row">${btn('Read my words', 'go', { to: 'understood' }, { cls: 'primary' })}${off(n.mode === 'voice' ? 'Correct a word' : 'Edit the text', 'ghost')}</div>`
}

const BADGE = { create: ['New', 'brand'], update: ['Changes what you entered', 'warn'], duplicate: ['Already known', ''], set: ['About you', ''], answered: ['Noted', ''], clarify: ['Which one?', 'warn'] }
const mainField = (data) => ['value', 'payment', 'contribution', 'target', 'balance'].find((k) => data?.[k]?.amt !== undefined)

function factCard(p, c) {
  const { s, persona } = c
  const d = s.draft[p.id]
  const off_ = d === 'reject'
  const red = p.checks.filter((x) => RED.has(x))
  const needsTap = red.length > 0 || p.checks.includes('needs_readback')
  const tapped = d === 'accept' || Boolean(d?.edit) || Boolean(d?.answer)
  const picked = p.options?.find((o) => o.key === d?.answer)
  const edited = d?.edit
  const shown = edited ? describe({ ...p, data: edited }) : picked ? (picked.data ? describe({ ...p, data: picked.data }) : 'Keep what you already entered') : describe(p)
  const f = mainField(edited ?? p.data)
  const state = off_ ? 'Removed: will not be saved' : p.action === 'duplicate' ? 'Already known: nothing to save' : p.action === 'clarify' && !picked ? 'Waiting for your choice' : needsTap && !tapped ? 'Needs your tap before it is saved' : 'Will be saved'
  const recorded = persona.decisions?.[p.id]
  const err = s.err?.key === `fact:${p.id}` ? s.err.text : null
  return `<div class="card fact ${off_ ? 'off' : ''} ${red.length ? 'crit' : ''}"><div class="top"><b>${esc(shown)}</b>${chip(...BADGE[p.action])}</div>
    ${p.quote ? `<div class="quote" dir="auto" lang="${esc(persona.narrative.lang)}">“${esc(p.quote)}”</div>` : ''}
    ${p.checks.some((k) => k !== 'currency_assumed') || p.certainty !== 'explicit' ? `<div class="row">${p.certainty === 'approximate' ? chip('You said “about”') : ''}${p.certainty === 'implied' ? chip('Implied: please confirm', 'warn') : ''}${p.checks.filter((k) => k !== 'currency_assumed').map((k) => (CHECK[k] ? chip(...CHECK[k]) : '')).join('')}</div>` : ''}
    ${p.checks.includes('needs_readback') && !off_ ? `<p class="fine">You said this amount in words. I wrote it as ${esc(said((edited ?? p.data)[f]))}. Is that right?</p>` : ''}
    ${red.length && !off_ ? `<p class="fine">${red.includes('amount_not_in_quote') ? `I wrote ${esc(said(p.data[f]))}, but I cannot find that number in your words. It may be a mistake in how I heard you. Change the amount, keep it, or remove it.` : red.includes('quote_not_in_text') ? 'I cannot find these words in what you said, so I will not save this unless you tell me to.' : 'The currency here does not match your words. Check it before keeping it.'}</p>` : ''}
    ${p.options ? `<div class="pick">${p.options.map((o) => choice(o.label, 'factChoose', { id: p.id, key: o.key }, d?.answer === o.key)).join('')}</div>${recorded?.answer ? `<p class="fine reviewer">${esc(persona.name)} chose: ${esc(p.options.find((o) => o.key === recorded.answer)?.label ?? '')}</p>` : ''}` : ''}
    ${s.editing === p.id && f ? field({ id: `f-fact-${p.id}`, label: `The amount, in ${(edited ?? p.data)[f].cur}`, type: 'factAmt', params: { id: p.id }, value: (edited ?? p.data)[f].amt, err }) : ''}
    <div class="meta" role="status">${esc(state)}</div>
    ${p.action === 'duplicate' ? '' : `<div class="row">${off_ ? btn('Put it back', 'factPut', { id: p.id }, { cls: 'tiny' }) : `${needsTap && !tapped && !p.options ? btn(red.length ? 'Keep it anyway' : 'Yes, that is right', 'factKeep', { id: p.id }, { cls: 'tiny' }) : ''}${f && !p.options ? btn(s.editing === p.id ? 'Done' : 'Change the amount', 'factEdit', { id: p.id }, { cls: 'tiny' }) : ''}${btn('Remove', 'factRemove', { id: p.id }, { cls: 'tiny' })}`}</div>`}</div>`
}

export function sUnderstood(c) {
  const { s, persona, proposals } = c
  if (!persona.candidates || !s.how || s.how === 'ask') {
    return `<h2 tabindex="-1">Here is what I understood</h2>
    <p class="lead">${!persona.candidates ? `${esc(persona.name)} chose short questions, so there is nothing to read back here.` : 'Nothing yet: you have not told me in your own words. That is fine; the questions cover the same ground.'}</p>
    <div class="row">${btn('Continue', 'go', { to: 'picture' }, { cls: 'primary' })}${persona.candidates ? btn('Tell me in my own words', 'go', { to: 'how' }, { cls: 'ghost' }) : ''}</div>`
  }
  const groups = {}
  for (const p of proposals) (groups[DOMAIN[p.domain] ?? 'Other'] ??= []).push(p)
  const kept = proposals.filter((p) => s.draft[p.id] !== 'reject' && p.action !== 'duplicate').length
  const waiting = proposals.filter((p) => s.draft[p.id] !== 'reject' && (p.checks.some((x) => RED.has(x) || x === 'needs_readback') ? !(s.draft[p.id] === 'accept' || s.draft[p.id]?.edit) : false)).length
  return `<h2 tabindex="-1">Here is what I understood</h2>
  <p class="lead">Nothing is saved yet. Keep, change or remove each card, then save. Your words are under each one.</p>
  ${proposals.some((p) => p.checks.includes('currency_assumed')) ? `<p class="fine">Amounts with no currency are taken as ${c.start.planCur === 'EGP' ? 'Egyptian pounds' : esc(c.start.planCur)}.</p>` : ''}
  ${Object.entries(groups).map(([g, ps]) => `<div class="label">${esc(g)}</div>${ps.map((p) => factCard(p, c)).join('')}`).join('')}
  ${waiting ? `<p class="fine">${waiting === 1 ? 'One card needs' : `${waiting} cards need`} your own tap. Saving without it leaves ${waiting === 1 ? 'that card' : 'those cards'} out, so nothing is written that you did not check.</p>` : ''}
  <div class="row">${btn(kept === 0 ? "Save: nothing kept" : `Save ${kept === 1 ? "this card" : `these ${kept} cards`}`, 'save', {}, { cls: 'primary' })}${btn('See my words again', 'go', { to: 'words' }, { cls: 'ghost' })}</div>`
}
