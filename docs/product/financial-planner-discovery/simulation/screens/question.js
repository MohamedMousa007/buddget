// The builder's question flow (document 25): one question, one way to answer it. The top bar holds Back (undo the last
// step), the topic segments with the live "left after what you must pay" and Skip; the screen holds the question, the
// answer controls (tiles, one amount, a list), at most one primary and at most one quiet text action. A record's
// "do you have any" question opens the record's own sheet from a kind tile; everything else is answered here.
import { esc, btn, tap, area, chip } from '../ui.js'
import { t, STR, money, eng, engPlain, askText, plural, dayY, ltr, describe, labelText, estBasis, STATUS } from '../copy.js'
import { freshOf, topicOf, TOPICS, personaAnswer, leftOf, AT, compute } from '../model.js'
import { questionForm, savesOnTap } from './fields.js'
import { say, icon, iconFor, learningNote, pickerRow, buddgyHead, sheet, tinted } from './kit.js'
import { recordKindOf, catName } from './records.js'
import { tellOf } from '../state.js'
import { toMinor } from '../engine/money.js'
import { estimateFor } from '../engine/policy.js'

const fam = (q) => String(q?.id ?? '').split(':')[0]
const listField = (q) => q?.fields?.find((f) => f.kind === 'list')
/** Families whose question has a real "none" answer: it is a tile, answered through the existing None path. */
const NONE = new Set(['debts.any', 'debts.more', 'savings.any', 'subs.any', 'goals.any', 'owed.to.you', 'support.family', 'children.costs', 'events.coming', 'gameya.any', 'irregular.any', 'health.any', 'bills.other', 'transport.any', 'personal.any', 'lifestyle', 'support.covers', 'allowance.covers', 'goal.earmark', 'stock.any', 'household.allowance', 'car.car_insurance', 'car.car_service'])
const hasNoneOption = (q) => q.fields?.some((f) => f.kind === 'choice' && f.options.some((o) => /^none/i.test(o)))
export const noneTile = (q) => NONE.has(fam(q)) && !hasNoneOption(q)
/** A record's list question ("do you have any debts"): kind tiles open the record's sheet. */
export const opensSheet = (q) => Boolean(recordKindOf(q) && listField(q))
/** One amount and no choice or list: the screen offers Buddgy's estimate, where policy has one (estimateFor). */
export const isAmountScreen = (q) => !listField(q) && !q.fields.some((f) => f.kind === 'choice') && q.fields.filter((f) => f.kind === 'amount' && !f.optional).length === 1 && !/^(plausible|fix):/.test(q.id)
/** Families with a personal question text in the catalogues (`ask.<family>`); the rest use the engine's own words. */
const personal = (q) => `ask.${fam(q)}` in STR && !String(q.id).includes(':')

/** Where the flow is: Plan a big goal's first choice, a question, the topic-end screen, or nothing left to ask. */
export function flowOf(c) {
  const { s, plan } = c
  const fresh = freshOf(c, s)
  // "Enter the real amount" puts that question first; otherwise the queue's order.
  const q = fresh.find((x) => x.id === s.focus) ?? fresh[0] ?? null
  const last = s.trail[s.trail.length - 1] ?? null
  const needed = plan.questionSummary?.needed ?? plan.questions.filter((x) => x.critical).length
  const topic = q ? topicOf(q) : 'plan'
  // The first page after an intent card: tell Buddgy in your own words, or skip to the questions.
  if (s.intent && s.opened === false) return { view: 'opener', fresh, q, last, needed, topic }
  if (s.intent === 'goal' && !s.intentGoal && !s.goalSkip) return { view: 'goal', fresh, q, last, needed, topic }
  if (!q) return { view: 'end', fresh, q, last, needed, topic: 'plan' }
  // "That's enough for a solid plan": at a topic boundary once every needed question is answered.
  if (needed === 0 && last && last.topic !== topic && !s.ends.includes(topic)) return { view: 'enough', fresh, q, last, needed, topic: 'plan', next: topic }
  return { view: 'question', fresh, q, last, needed, topic }
}

/** The top bar of the question flow: Back, the topic segments and Skip; under them the live figure and "% known". */
export function questionBar(c, header = '') {
  const { s, plan } = c
  const f = flowOf(c)
  const undo = s.trail.length && f.view !== 'goal' && f.view !== 'opener'
  const back = undo ? tap(icon('back'), 'qUndo', {}, { cls: 'icon-tap', label: t('q.back_label') }) : tap(icon('back'), 'back', {}, { cls: 'icon-tap', label: t('frame.back_label') })
  const skip = f.view === 'question' ? btn(t('frame.skip'), 'qLater', { id: f.q.id }, { cls: 'ghost tiny skip-b', label: t('q.skip_label') })
    : f.view === 'goal' ? btn(t('frame.skip'), 'goalSkip', {}, { cls: 'ghost tiny skip-b' }) : f.view === 'opener' ? btn(t('frame.skip'), 'openerSkip', {}, { cls: 'ghost tiny skip-b', label: t('opener.skip') }) : '<span class="skip-b" aria-hidden="true"></span>'
  const cur = TOPICS.indexOf(f.topic)
  // On the topic-end screen only the topics before the next one are done; the plan segment is the current one.
  const upTo = TOPICS.indexOf(f.view === 'enough' ? f.next : f.topic)
  const segs = TOPICS.map((tp, i) => { const done = i < upTo && i !== cur; return `<span class="seg${done ? ' done' : i === cur ? ' on' : ''}${done && s.cleared === tp ? ' just' : ''}" data-topic="${tp}"></span>` }).join('')
  const k = plan.quality.known
  const known = `<span class="known-n" data-known="${k.percent ?? ''}">${tap(`<span>${esc(k.percent === null ? t('known.none_short') : t('known.n', { n: k.percent }))}</span>${icon('listchecks', 16)}`, 'sheet', { id: 'known' }, { cls: 'known-chip', label: `${k.percent === null ? t('known.none_short') : t('known.n', { n: k.percent })}: ${t('known.open')}`, controls: s.sheet === 'known' ? 'open' : 'shut' })}</span>`
  return `<div class="appbar" data-q-bar="1">${header}<div class="qbar-row">${back}
    <div class="qbar-mid" role="img" aria-label="${esc(t('frame.chapter_of', { n: cur + 1, total: TOPICS.length, name: t(`topic.${f.topic}`) }))}"><small class="ch-name">${esc(t(`topic.${f.topic}`))}</small><div class="segs">${segs}</div></div>
    ${tap(icon('list-checks', 20), 'sheet', { id: 'answers' }, { cls: 'icon-tap', label: t('answers.open'), controls: s.sheet === 'answers' ? 'open' : 'shut' })}${skip}</div>
    <div class="qbar-sub">${plan.alloc.income ? leftFigure(plan, s.move) : '<span></span>'}${s.lang === 'ar' ? `<span class="draft-chip" data-draft="1">${esc(t('frame.draft'))}</span>` : ''}${known}</div></div>`
}

/** "Left after what you must pay", slim, with the last move as was and now (document 25, point 9). */
function leftFigure(plan, move) {
  const left = leftOf(plan)
  const tone = left < 0 ? 'bad' : left === 0 ? 'warn' : 'good'
  const word = left < 0 ? t('capsule.short') : left === 0 ? t('capsule.nothing_left') : t('capsule.left')
  return `<span class="left-fig ${tone}" data-left="${left}"><small>${esc(word)}</small>${move ? `<span class="moved" data-was="${move.was}" data-now="${move.now}"><s class="num">${esc(money(Math.abs(move.was), plan.cur))}</s> <b class="num">${esc(money(Math.abs(left), plan.cur))}</b></span>` : `<b class="num">${esc(money(Math.abs(left), plan.cur))}</b>`}</span>`
}

/** One line after an answer, from the person's own numbers only: a share of income, a figure a day, or an estimate. */
function insight(c, f) {
  const { s, plan } = c
  const k = plan.quality.known
  if (s.down) return `<p class="insight" data-known-down="1">${esc(t('known.down', { a: s.down.part ? t(`known.part.${s.down.part}`) : labelText(s.down.label ?? '') }))}</p>`
  const last = f.last
  const line = (kind, text) => `<p class="insight" data-insight="${kind}">${esc(text)}</p>`
  if (last && last.q !== f.q?.id) {
    if (last.how === 'estimate') {
      const e = plan.questions.find((x) => x.id === last.held?.[0])?.estimate
      if (e?.basis) return line('estimate', t('insight.estimate', { a: money(e.amount, e.cur), b: estBasis(e.basis) }))
    }
    if (last.how === 'skip') return line('skip', t('insight.skipped'))
    if (last.how === 'answer' && s.move && plan.alloc.income > 0) {
      const delta = s.move.was - s.move.now
      if (delta > 0) return line('share', t('insight.share', { a: money(delta, plan.cur), b: ltr(`${Math.round((100 * delta) / plan.alloc.income)}%`) }))
      if (s.move.now > 0) return line('perday', t('insight.perday', { a: money(Math.floor(s.move.now / daysIn(AT)), plan.cur) }))
    }
  }
  return k.percent === null ? `<p class="insight" data-known-none="1">${esc(t('known.nothing'))}</p>` : ''
}
const daysIn = (iso) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0)).getUTCDate()

/** The person's name for a personal question, when the start is a person (Start empty is "my own numbers"). */
const nameOf = (s) => (s.pid !== 'omar' && `people.${s.pid}.name` in STR ? t(`people.${s.pid}.name`) : null)
function titleOf(c, q, first) {
  if (!personal(q)) return askText(q)
  const name = first ? nameOf(c.s) : null
  return t(`ask.${fam(q)}`, { name: name ? t('q.name', { a: name }) : '' })
}

/** Tiles of a record's kinds (or its suggested names), each opening the record's sheet with that kind preset. */
function recordTiles(c, q) {
  const f = listField(q)
  const kindRow = f.rows.find((r) => r.kind === 'choice' && !r.optional && ['who', 'kind'].includes(r.key))
  const tiles = kindRow ? kindRow.options.map((o, n) => ({ label: engPlain(o), ic: iconFor(o), to: 'opt', n }))
    : (f.suggest ?? []).map((x, n) => ({ label: engPlain(x), ic: iconFor(x), to: 'sug', n }))
  if (!kindRow) tiles.push({ label: t({ 'goals.any': 'rec.tile.goal', 'owed.to.you': 'rec.tile.lent', 'income.any': 'rec.tile.income' }[fam(q)] ?? 'rec.tile.blank'), ic: fam(q) === 'goals.any' ? 'target' : 'plus', to: 'new' })
  const lent = ['debts.any', 'debts.more'].includes(fam(q)) && c.plan.questions.some((x) => x.id === 'owed.to.you')
  return `<div class="tiles">${tiles.map((x) => tap(`<span class="tile-ic">${icon(x.ic, 18)}</span><span class="tile-l">${esc(x.label)}</span>${icon('next', 16, 2, 'pr-chev')}`, 'qRecTile', { id: q.id, to: x.to, n: x.n }, { cls: 'tile', controls: c.s.sheet === `rec:${q.id}` ? 'open' : 'shut' })).join('')}${lent ? tap(`<span class="tile-ic">${icon('users', 18)}</span><span class="tile-l">${esc(t('rec.tile.lent'))}</span>${icon('next', 16, 2, 'pr-chev')}`, 'qRecTile', { id: 'owed.to.you', to: 'new' }, { cls: 'tile', controls: c.s.sheet === 'rec:owed.to.you' ? 'open' : 'shut' }) : ''}${noneTile(q) ? noneHtml(q) : ''}</div>`
}
const noneHtml = (q) => tap(`<span class="tile-ic">${icon('none', 18)}</span><span class="tile-l">${esc(t(`none.${fam(q)}`))}</span><span class="tick"></span>`, 'qNone', { id: q.id }, { cls: 'tile none-tile' })

function answerOf(c, q) {
  const { s } = c
  if (q.id === 'debts.rank') return ''
  if (opensSheet(q)) return recordTiles(c, q)
  const fe = s.formErr[q.id]
  const rows = listField(q) ? (s.form[q.id]?.[listField(q).key] ?? []).length : 0
  return `<div class="answer">${questionForm(q, s.form[q.id], fe?.errors ?? [], s)}${fe?.reason ? `<small class="err">${esc(t(fe.reason))}</small>` : ''}
    ${noneTile(q) && !rows ? `<div class="tiles">${noneHtml(q)}</div>` : ''}</div>`
}

/** The one primary of a question screen, or none: a single choice and a record's tiles move on by themselves. */
function primaryOf(c, q) {
  if (q.id === 'debts.rank') return btn(t('build.choose_the_order_on_its'), 'go', { to: 'rank' }, { cls: 'primary' })
  if (opensSheet(q) || savesOnTap(q)) return ''
  if (listField(q) && !(c.s.form[q.id]?.[listField(q).key] ?? []).length) return ''
  return btn(t('build.continue'), 'fSave', { id: q.id }, { cls: 'primary' })
}
/** The one quiet text action, where one belongs: Buddgy's estimate on an amount, shown before it is accepted, or the
 * engine's own way out. */
function quietOf(c, q) {
  if (q.id.startsWith('plausible:')) return btn(t('build.yes_it_is_right'), 'qKeep', { id: q.id }, { cls: 'quiet' })
  if (q.id.startsWith('fix:')) return btn(t('build.leave_it_out_of_the'), 'qRemove', { id: q.id }, { cls: 'quiet' })
  const est = isAmountScreen(q) && estimateFor(q, c.profile, c.plan)
  return est ? btn(t('q.estimate', { a: money(est.minor, est.value.cur) }), 'qUnsure', { id: q.id }, { cls: 'quiet' }) : ''
}

function questionView(c, f) {
  const { s, plan, persona, results } = c
  const q = f.q
  const topic = f.topic
  const first = !f.last || f.last.topic !== topic
  const inTopic = f.fresh.filter((x) => topicOf(x) === topic).length
  const intro = s.welcome ? say('awake', t('build.welcome_back'), t('build.everything_you_told_me_is'))
    : first ? say('curious', inTopic > 1 ? t(`topic.intro_many.${topic}`, { n: inTopic }) : t(`topic.intro_one.${topic}`), s.intent && !s.log.length && !s.trail.length ? t(`questions.intent_${s.intent}`) : '') : ''
  const whyOpen = s.learn.includes(`why:${q.id}`)
  const costly = /^(debt\.apr|debt\.rate|debt\.flat|savings\.rate)/.test(q.id)
  const circle = q.id.startsWith('gameya.payout')
  const note = costly ? learningNote(s, 'costly', t('learn.costly_line'), null) : circle ? learningNote(s, 'circle', t('learn.circle_line'), null) : ''
  const why = whyOpen ? `<div class="why-text"><p>${esc(t('studio.why', { a: eng(q.strings?.why, q.why) }))}</p>${costly ? `<p>${esc(t('learn.costly_why'))}</p>` : circle ? `<p>${esc(t('learn.circle_why'))}</p>` : ''}</div>` : ''
  const lastResult = results[results.length - 1]
  const refused = lastResult && lastResult.result !== 'applied' && lastResult.q === q.id
  const mine = personaAnswer(persona, s, q.id)
  const sub = isAmountScreen(q) && plan.alloc.income > 0 ? `<p class="lead">${esc(t('q.sub_income', { a: money(plan.alloc.income, plan.cur) }))}</p>` : ''
  const looksOff = q.id.startsWith('plausible:') && q.reference ? `<p class="fine">${t('build.households_like_yours_usually_spend', { a: esc(q.reference.low.cur), b: q.reference.low.amt.toLocaleString('en-US'), c: q.reference.high.amt.toLocaleString('en-US'), d: esc(q.reference.src.split(':')[0]), e: dayY(q.reference.asOf) })}</p>` : ''
  const quiet = quietOf(c, q)
  const primary = primaryOf(c, q)
  // StudioHeading: Buddgy's mark and "Buddgy asks" over the question; when Buddgy speaks in its bubble, the bubble is
  // the one speaker and the mark is left out.
  const mark = intro ? '' : `<div class="q-mark">${buddgyHead('curious', 44)}<p class="q-mark-l">${esc(t('app.studio.asks'))}</p>`
  return `<div class="q-body" data-q="${esc(q.id)}" data-shape="${opensSheet(q) ? 'record' : savesOnTap(q) ? 'choice' : isAmountScreen(q) ? 'amount' : listField(q) ? 'list' : 'form'}">${intro}
  <div class="q-head">${mark || '<div class="q-mark"><span class="q-mark-l"></span>'}<div class="q-icons">${tap(icon('info', 20), 'learn', { id: `why:${q.id}` }, { cls: 'icon-tap', label: t('q.why_label'), controls: whyOpen ? 'open' : 'shut' })}</div></div><h2 class="q-title" tabindex="-1">${esc(titleOf(c, q, first))}</h2></div>
  ${insight(c, f)}${why}${sub}${note}${looksOff}
  ${refused ? `<div class="banner warn"><b>${t('build.that_answer_could_not_be')}</b><span>${t('build.try_another_answer_or_not')}</span></div>` : ''}
  ${answerOf(c, q)}
  ${quiet ? `<div class="quiet-row">${quiet}</div>` : ''}
  ${mine && s.mode !== 'app' ? `<div class="card sim"><div class="label">${t('build.simulation_a_s_own_answer', { a: esc(persona.name) })}</div><div class="meta">${mine.facts.filter((x) => x.domain !== 'answered').length ? mine.facts.filter((x) => x.domain !== 'answered').map((x) => esc(describe(x, { cheques: plan.n.market.legalRisk }))).join('<br>') : t('build.none')}</div>${btn(t('build.answer_as_a', { a: persona.name }), 'qPersona', { id: q.id }, { cls: 'helper' })}</div>` : ''}
  ${primary ? `<div class="row">${primary}</div>` : ''}</div>`
}

/** "Plan a big goal": which goal comes first, as tiles; a new goal opens the goal sheet. Skip leaves it to Buddgy. */
function goalView(c) {
  const { s, app, plan } = c
  const goals = app.goals ?? []
  return `<div class="q-body" data-goal-pick="1">${say('curious', t('questions.intent_goal'))}
  <h2 class="q-title" tabindex="-1">${t('goalpick.title')}</h2><p class="lead">${goals.length ? t('goalpick.lead') : t('goalpick.none')}</p>
  <div class="tiles one">${goals.map((g) => tap(`<span class="tile-ic">${icon('target', 18)}</span><span class="tile-l">${esc(g.name)}${g.targetAmount != null ? `<small> ${money(toMinor(g.targetAmount, g.currency ?? plan.cur), g.currency ?? plan.cur)}${g.targetDate ? ` · ${t('rec.by', { a: dayY(g.targetDate) })}` : ''}</small>` : ''}</span><span class="tick"></span>`, 'pickGoal', { id: g.id }, { cls: 'tile' })).join('')}
  ${tap(`<span class="tile-ic">${icon('plus', 18)}</span><span class="tile-l">${esc(t('goalpick.new'))}</span>${icon('next', 16, 2, 'pr-chev')}`, 'sheet', { id: 'goal:new' }, { cls: 'tile', controls: s.sheet === 'goal:new' ? 'open' : 'shut' })}</div></div>`
}

/** The topic-end screen: enough for a solid plan; Build it now, or keep going to sharpen it. */
function enoughView(c, f) {
  const { plan } = c
  return `<div class="q-body" data-enough="1">${say('happy', t('topic.done', { a: t(`topic.${f.last.topic}`) }))}
  <h2 class="q-title" tabindex="-1">${t('enough.title')}</h2>${insight(c, f)}<p class="lead">${esc(t('enough.lead', { n: f.fresh.length }))}</p>
  <div class="quiet-row">${btn(t('enough.keep'), 'keepGoing', { id: f.next }, { cls: 'quiet' })}</div>
  <div class="row">${btn(t('build.build_my_plan'), 'go', { to: plan.alloc.rankNeeded ? 'rank' : 'plan' }, { cls: 'primary' })}</div></div>`
}

/** Nothing fresh to ask: what stays open (skipped or estimated), Build my plan, and Ask me those again. */
function endView(c, f) {
  const { s, plan } = c
  const open = plan.questions.filter((x) => s.skip[x.id])
  return `<div class="q-body" data-end="1">${s.welcome ? say('awake', t('build.welcome_back'), t('build.everything_you_told_me_is')) : say('done', plan.questions.length ? t('build.nothing_more_to_ask_right') : t('build.nothing_left_to_ask'))}
  <h2 class="q-title" tabindex="-1">${plan.questions.length ? t('build.nothing_more_to_ask_right') : t('build.nothing_left_to_ask')}</h2>
  ${insight(c, f)}<p class="lead">${open.length ? t('build.a_open_because_you_said', { a: plural(open.length, t('build.question_stays'), t('build.questions_stay')) }) : t('build.every_part_of_your_picture')}</p>
  ${open.map((x) => `<div class="line"><span>${esc(askText(x))}</span><span class="chip ${x.critical ? 'warn' : ''}">${esc(String(s.skip[x.id]).startsWith('later') ? t('q.chip_skipped') : t('q.chip_estimated'))}</span></div>`).join('')}
  ${open.length ? `<div class="quiet-row">${btn(t('build.ask_me_those_again'), 'qAgain', {}, { cls: 'quiet' })}</div>` : ''}
  <div class="row">${btn(t('build.build_my_plan'), 'go', { to: plan.alloc.rankNeeded ? 'rank' : 'plan' }, { cls: 'primary' })}</div></div>`
}

export function sQuestions(c) {
  const f = flowOf(c)
  return f.view === 'opener' ? openerView(c, f) : f.view === 'goal' ? goalView(c) : f.view === 'end' ? endView(c, f) : f.view === 'enough' ? enoughView(c, f) : questionView(c, f)
}

/** The figure of a known part: what comes in, or what the plan holds for that part of life. */
function partFigure(c, d) {
  const { plan } = c
  if (d.id === 'income') return plan.alloc.income ? money(plan.alloc.income, plan.cur) : ''
  const sum = plan.alloc.lines.filter((l) => l.group === d.id).reduce((x, l) => x + l.want, 0)
  return sum ? money(sum, plan.cur) : ''
}
/** Where a known part is kept: its record's own sheet, else the plan line's sheet (LineSheet). */
function partSheet(c, d) {
  const { app, plan } = c
  const rec = { income: app.incomeSources, subscriptions: app.subscriptions, debts: app.debts, goals: app.goals, savings: app.savingsAccounts }[d.id]?.[0]
  if (rec) return `edit:${rec.id}`
  const line = plan.alloc.lines.find((l) => l.group === d.id && l.want > 0)
  return line ? `line:${line.id}` : null
}
const KNOWN = new Set(['confirmed', 'estimated', 'nothing'])
/** The engine's checklist of the person's money (plan.quality.checklist): "Already known", with a check and the figure,
 * opening the part's real sheet; "Still needed", with a short why, going to its question. LedgerRow rows. */
export function checklist(c) {
  const { plan, s } = c
  const list = plan.quality.checklist
  const known = list.filter((d) => KNOWN.has(d.status))
  const needed = list.filter((d) => !KNOWN.has(d.status))
  const knownRow = (d) => {
    const to = partSheet(c, d)
    const fig = partFigure(c, d)
    const inner = `${tinted('circle-check', '--color-brand-green')}<span class="lr-t"><span class="lr-name">${esc(engPlain(d.label))}</span><span class="lr-sub">${esc(STATUS[d.status][0])}</span></span><span class="lr-fig"><span class="lr-amt">${fig}</span></span>`
    return to ? tap(`${inner}${icon('next', 16, 2, 'pr-chev')}`, 'sheet', { id: to }, { cls: 'ledger-row' }) : `<div class="ledger-row">${inner}</div>`
  }
  const neededRow = (d) => {
    const q = d.open.find((id) => plan.questions.some((x) => x.id === id))
    const inner = `${tinted('clock', '--color-brand-amber')}<span class="lr-t"><span class="lr-name">${esc(engPlain(d.label))}</span><span class="lr-sub">${esc(t(d.status === 'needed' ? 'answers.why_needed' : 'answers.why_question', { n: d.open.length }))}</span></span>`
    return q ? tap(`${inner}${icon('next', 16, 2, 'pr-chev')}`, 'qFocus', { id: q }, { cls: 'ledger-row' }) : `<div class="ledger-row">${inner}</div>`
  }
  return `${known.length ? `<h3 class="sg-l">${t('answers.known')}</h3><div class="rows">${known.map(knownRow).join('')}</div>` : ''}
  ${needed.length ? `<h3 class="sg-l">${t('answers.needed')}</h3><div class="rows">${needed.map(neededRow).join('')}</div>` : ''}`
}

/** The first page after an intent card: Buddgy's line, a text box with the mic inside it (AIChatComposer's textarea
 * and mic IconButton), Continue (reads the words, then confirms what it found) and "Skip, ask me instead"; and the
 * checklist of what is known and still needed, folded under "% known". */
function openerView(c, f) {
  const { s, plan } = c
  const r = tellOf(s)
  const k = plan.quality.known
  const pct = k.percent === null ? t('known.none_short') : t('known.n', { n: k.percent })
  const open = s.fold.includes('checklist')
  const found = r.found.map((x) => `<div class="kv tell-row"><span dir="auto">“${esc(x.quote)}”<small> ${money(toMinor(x.amount, plan.cur), plan.cur)}</small></span><span>${pickerRow(t('tell.what'), x.cat && x.cat !== 'dismiss' ? catName(x.cat) : t('tell.choose'), `category|tell|${x.i}`)}${x.held ? `<small class="fine">${t('tell.held')}</small>` : ''}${x.cat !== 'dismiss' ? btn(t('tell.ignore'), 'tellPick', { id: `found:${x.i}`, key: 'dismiss' }, { cls: 'ghost tiny' }) : ''}</span></div>`).join('')
  const mic = tap(icon(s.tell.listening ? 'square' : 'mic', s.tell.listening ? 16 : 20), 'tellMic', {}, { cls: `icon-tap mic${s.tell.listening ? ' on' : ''}`, label: s.tell.listening ? t('opener.mic_stop') : t('opener.mic'), pressed: Boolean(s.tell.listening) })
  return `<div class="q-body" data-opener="1">${say('talking', t('opener.say'), s.intent && !s.log.length ? t(`questions.intent_${s.intent}`) : '')}
  <h2 class="q-title" tabindex="-1">${t('opener.title')}</h2>
  <div class="composer">${area({ id: 'f-tell', label: t('opener.label'), type: 'tellText', value: s.tell.text, dir: 'auto', placeholder: t('opener.placeholder') })}<div class="composer-bar">${s.tell.listening ? `<p class="fine">${t('opener.listening')}</p>` : '<span></span>'}${mic}</div></div>
  ${s.tell.lines.length ? `<p class="fine">${t('tell.added', { n: s.tell.lines.length })}</p>` : ''}
  ${s.tell.read ? `<div class="card">${found || `<p class="fine">${t('tell.no_numbers')}</p>`}${r.unread.length ? `<p class="fine">${t('tell.unread', { n: r.unread.length })}</p>` : ''}</div>` : ''}
  <div class="quiet-row">${btn(t('opener.skip'), 'openerSkip', {}, { cls: 'quiet' })}</div>
  ${tap(`<span><b>${esc(pct)}</b><small>${esc(t('opener.checklist'))}</small></span><span class="chev" aria-hidden="true">${icon(open ? 'chevron-down' : 'next', 16)}</span>`, 'fold', { id: 'checklist' }, { cls: 'tap fold-b', controls: open ? 'open' : 'shut' })}
  ${open ? `<div class="fold-body">${checklist(c)}</div>` : ''}
  <div class="row">${btn(s.tell.read && r.found.some((x) => x.cat && x.cat !== 'dismiss' && !x.held) ? t('opener.use') : t('build.continue'), 'openerGo', {}, { cls: 'primary' })}</div></div>`
}

/** "Check my answers" (a real sheet: ModalShell + V3SheetHeader): every answer so far, each with Change, then the
 * checklist. Change takes the answer back and asks it again; the flow goes on from there. */
export function answersSheet(c) {
  const { s } = c
  const base = compute({ ...s, log: [], trail: [], skip: {} }).plan.questions
  const ask = (id) => { const q = base.find((x) => x.id === id); const fam = String(id).split(':')[0]; return q ? askText(q) : `ask.${fam}` in STR && !String(id).includes(':') ? t(`ask.${fam}`, { name: '' }) : t('answers.other') }
  const ids = [...new Set([...s.log.map((e) => e.q), ...Object.keys(s.skip)])].filter((id) => !String(id).startsWith('card:') || base.some((x) => x.id === id))
  const rows = ids.map((id) => `<div class="kv"><span>${esc(ask(id))}${s.skip[id] ? ` ${chip(String(s.skip[id]).startsWith('later') ? t('q.chip_skipped') : t('q.chip_estimated'), 'warn')}` : ''}</span><span>${btn(t('answers.change'), 'qChange', { id }, { cls: 'ghost tiny', label: `${t('answers.change')}: ${ask(id)}` })}</span></div>`).join('')
  return sheet({ title: t('answers.title'), sub: t('answers.sub'), cls: 'answers-sheet', body: `${rows ? `<h3 class="sg-l">${t('answers.yours')}</h3><div class="card">${rows}</div>` : `<p class="fine">${t('answers.none')}</p>`}
  ${checklist(c)}
  <div class="row">${btn(t('known.open'), 'sheet', { id: 'known' }, { cls: 'ghost tiny' })}</div>`, footer: btn(t('known.close'), 'sheetClose', {}, { cls: 'primary' }) })
}
