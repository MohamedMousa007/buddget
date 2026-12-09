// Explanations from the trace ("Ask Buddgy", document 10). Built only from the plan: every figure in a paragraph is a
// value read from a named path in the plan, listed in `numbers`, so nothing can be invented. Deterministic; English
// with a key per paragraph (engine/keys.js).
import type { Loose } from '../types'
import { fmt } from '../money'
import { keyed } from '../keys'

const TIER_WHY: Loose = {
  needs: 'It is a need: paid in full before anything else.',
  known: 'It is the steady share of a bill that comes on a date.',
  owed: 'It is owed: a debt payment or a commitment to people, paid after needs.',
  living: 'It is lifestyle: kept in full unless you accept a trim.',
  catchup: 'It is what a dated bill needs on top of its steady share, to be ready on the day.',
  starter: 'It builds the first part of your safety net.',
  costly: 'It pays a costly debt down faster than its minimum.',
  reserve: 'It builds the fuller safety net.',
  goals: 'It goes to a goal or a flexible family debt.',
  longterm: 'It goes to what you put aside for the long term.',
}
const STATUS: Loose = {
  ok: 'Everything that must be paid this month is covered, and cash does not run short before a pay day.',
  timing_gap: 'The month adds up, but cash runs short before a pay day.',
  ok_savings: 'Everything that must be paid this month is covered; a short week before a pay day is covered from your own savings.',
  timing_gap_lean: 'A usual month adds up, but a slow month does not pay everything you need.',
  needs_info: 'Some answers are still needed before the plan can say whether the month is covered.',
  shortfall: 'What must be paid this month is more than the income the plan counts on.',
}

/** A builder that records each figure it prints. */
function writer(plan: Loose) {
  const numbers: Loose = []
  const get = (path: Loose) => path.split('.').reduce((x: Loose, k: Loose) => (x == null ? undefined : x[k]), plan)
  const put = (path: Loose, text: Loose) => { numbers.push({ from: path, value: get(path), text }); return text }
  return {
    numbers,
    get,
    money: (path: Loose) => put(path, fmt(get(path), plan.cur)),
    date: (path: Loose) => put(path, String(get(path))),
    count: (path: Loose) => put(path, String(get(path))),
    text: (path: Loose) => put(path, String(get(path))),
  }
}
const done = (w: Loose, title: Loose, paragraphs: Loose) => ({ title, paragraphs, paragraphKeys: paragraphs.map((p: Loose) => keyed('explain.paragraph', p)), numbers: w.numbers })

/** The questions this plan can answer, each { id, ask }. */
export function topicsFor(plan: Loose) {
  const out = [{ id: 'status', ask: 'What does my plan\'s status mean?' }, { id: 'missing', ask: 'What is still missing?' }, { id: 'reserve', ask: 'Why is my safety net target what it is?' }]
  if (plan.debts.perDebt.length) out.push({ id: 'debts.when', ask: 'When will each debt be cleared?' })
  plan.debts.perDebt.forEach((d: Loose) => out.push({ id: `debt:${d.id}`, ask: `Why does ${d.label} get what it gets?` }))
  if (plan.sensitivity.length) out.push({ id: 'income.drop', ask: 'What happens if my income drops?' })
  plan.alloc.lines.forEach((l: Loose) => { if (l.want > 0) out.push({ id: `line:${l.id}`, ask: `Why is ${l.label} this amount?` }) })
  ;(plan.cards ?? []).forEach((c: Loose) => out.push({ id: `card:${c.id}`, ask: 'How does my card work in this plan?' }))
  ;(plan.cards ?? []).forEach((c: Loose) => c.lineIds.forEach((id: Loose) => out.push({ id: `paidby:${id}`, ask: 'Why is this cost not taken from my cash on its day?' })))
  for (const cur of fxCurrencies(plan)) out.push({ id: `fx:${cur}`, ask: `Where does the ${cur} rate come from?` })
  return out
}

function fxCurrencies(plan: Loose) {
  const seen: Loose = []
  for (const list of ['incomes', 'lines', 'debts', 'accounts']) (plan.n[list] ?? []).forEach((x: Loose) => { const c = x.conv?.via?.kind === 'fx' ? x.conv.orig.cur : null; if (c && !seen.includes(c)) seen.push(c) })
  return seen
}
function fxPath(plan: Loose, cur: Loose) {
  for (const list of ['incomes', 'lines', 'debts', 'accounts']) {
    const i = (plan.n[list] ?? []).findIndex((x: Loose) => x.conv?.via?.kind === 'fx' && x.conv.orig.cur === cur)
    if (i >= 0) return `n.${list}.${i}.conv.via`
  }
  return null
}

/** { title, paragraphs[], paragraphKeys[], numbers[] } for a topic id from topicsFor, or null. */
export function explain(plan: Loose, profile: Loose, topicId: Loose) {
  const w = writer(plan)
  const id = String(topicId)
  if (id === 'status') {
    const lean = plan.verdict.lean?.shortOnNeeds > 0 && plan.status === 'timing_gap'
    const p = [STATUS[lean && !plan.cashflow.firstGapDate ? 'timing_gap_lean' : plan.status === 'ok' && plan.cashflow.note ? 'ok_savings' : plan.status]]
    if (plan.status === 'ok' && plan.cashflow.note) p.push(w.text('cashflow.note.text'))
    if (plan.status === 'shortfall') p.push(`The gap is ${w.money('alloc.shortfall')} against an income of ${w.money('alloc.income')}.`)
    if (plan.status === 'timing_gap' && plan.cashflow.firstGapDate) p.push(`Cash runs short on ${w.date('cashflow.firstGapDate')}.`)
    if (lean) p.push(w.text('verdict.lean.text'))
    if (plan.questionSummary.needed) p.push(`Answers still needed: ${w.count('questionSummary.needed')}.`)
    return done(w, 'What your plan\'s status means', p)
  }
  if (id === 'missing') {
    const crit = plan.questions.map((q: Loose, i: Loose) => [q, i]).filter(([q]: Loose) => q.critical)
    const p = crit.length ? [`Needed before the plan holds: ${w.count('questionSummary.needed')}. Answers that would only sharpen it: ${w.count('questionSummary.sharpen')}.`, ...crit.map(([, i]: Loose) => w.text(`questions.${i}.ask`))] : [`Nothing is needed now. Answers that would sharpen the plan: ${w.count('questionSummary.sharpen')}.`]
    return done(w, 'What is still missing', p)
  }
  if (id === 'reserve') {
    const p = [`You hold ${w.money('reserve.now')} as a safety net.`,
      `The first target is ${w.money('reserve.starterTarget')}: ${w.count('reserve.starterWeeks')} weeks of needs and payments.`,
      `The fuller target is ${w.money('reserve.fullTarget')}: ${w.count('reserve.months')} months, for these reasons.`,
      ...plan.reserve.reasons.map((r: Loose, i: Loose) => `${w.count(`reserve.reasons.${i}.months`)} for ${w.text(`reserve.reasons.${i}.why`)}.`)]
    return done(w, 'Why your safety net target is what it is', p)
  }
  if (id === 'debts.when') {
    const p = plan.debts.perDebt.map((d: Loose, i: Loose) => d.setAside ? `${w.text(`debts.perDebt.${i}.label`)}: ${w.text(`debts.perDebt.${i}.setAside.dateText`)}` : (d.date ? `${w.text(`debts.perDebt.${i}.label`)} clears on ${w.date(`debts.perDebt.${i}.date`)}.` : `${w.text(`debts.perDebt.${i}.label`)} does not clear within the years this plan looks ahead.`))
    return done(w, 'When each debt is cleared', p)
  }
  if (id.startsWith('debt:')) {
    const i = plan.debts.perDebt.findIndex((d: Loose) => d.id === id.slice(5))
    if (i < 0) return null
    const d = plan.debts.perDebt[i]
    const name = w.text(`debts.perDebt.${i}.label`)
    const p = [d.balance === null ? `How much is owed on ${name} is not known yet.` : `${name}: ${w.money(`debts.perDebt.${i}.balance`)} is owed.`,
      `This month it gets ${w.money(`debts.perDebt.${i}.monthly`)}.`]
    if (d.legalRisk) p.push('It is marked as carrying legal risk, so it was suggested first when money is short.')
    if (d.costly) p.push('It costs more than your savings would earn, so it is paid down faster once the starter safety net is in place.')
    if (d.standing === 'relational') p.push('It is owed to family or a friend, so it follows what was agreed.')
    if (d.setAside) p.push(w.text(`debts.perDebt.${i}.setAside.text`), w.text(`debts.perDebt.${i}.setAside.dateText`))
    else p.push(d.date ? `On this plan it clears on ${w.date(`debts.perDebt.${i}.date`)}.` : 'On this plan it does not clear within the years looked ahead.')
    return done(w, `Why ${d.label} gets what it gets`, p)
  }
  if (id === 'income.drop') {
    const p = plan.sensitivity.map((s: Loose, i: Loose) => (s.mode === 'shortfall' ? `${w.text(`sensitivity.${i}.label`)}: the month would be short by ${w.money(`sensitivity.${i}.shortfall`)}.` : `${w.text(`sensitivity.${i}.label`)}: everything that must be paid would still be paid.`))
    return done(w, 'What happens if your income drops', p)
  }
  if (id.startsWith('card:')) {
    const i = (plan.cards ?? []).findIndex((c: Loose) => c.id === id.slice(5))
    if (i < 0) return null
    const c = plan.cards[i]
    const p = [w.text(`cards.${i}.modeText.text`)]
    if (c.available !== null) p.push(`Its limit is ${w.money(`cards.${i}.limit`)}; ${w.money(`cards.${i}.balance`)} is used, so ${w.money(`cards.${i}.available`)} is available.`)
    if (c.spendMonthly > 0) p.push(`${w.money(`cards.${i}.spendMonthly`)} of your monthly costs go on it: they count as spending in their month, and cash leaves when the card is paid.`)
    if (c.growthText) p.push(w.text(`cards.${i}.growthText.text`))
    if (c.limitText) p.push(w.text(`cards.${i}.limitText.text`))
    return done(w, 'How does my card work in this plan?', p)
  }
  if (id.startsWith('paidby:')) {
    const li = plan.alloc.lines.findIndex((l: Loose) => l.id === id.slice(7))
    const c = (plan.cards ?? []).find((x: Loose) => x.lineIds.includes(id.slice(7)))
    if (li < 0 || !c) return null
    const ci = plan.cards.indexOf(c)
    const p = [`${w.text(`alloc.lines.${li}.label`)} goes on ${w.text(`cards.${ci}.label`)}: it is spending in its month, but the cash leaves when the card is paid.`,
      c.mode === 'full' ? `You pay the card in full, so it leaves your cash with the card payment of the month after, on day ${c.dueDay ?? 28}.` : 'The card carries a balance, so it is added to what you owe on the card, and only the card payment leaves your cash.']
    return done(w, 'Why is this cost not taken from my cash on its day?', p)
  }
  if (id.startsWith('line:')) {
    const i = plan.alloc.lines.findIndex((l: Loose) => l.id === id.slice(5))
    if (i < 0) return null
    const l = plan.alloc.lines[i]
    const p = [`${w.text(`alloc.lines.${i}.label`)} asks ${w.money(`alloc.lines.${i}.want`)} and gets ${w.money(`alloc.lines.${i}.funded`)} this month.`, TIER_WHY[l.tier] ?? '']
    if (l.why) p.push(w.text(`alloc.lines.${i}.why.text`))
    if (l.trim > 0) p.push(`You chose to trim it by ${w.money(`alloc.lines.${i}.trim`)}.`)
    return done(w, `Why ${l.label} is this amount`, p.filter(Boolean))
  }
  if (id.startsWith('fx:')) {
    const path = fxPath(plan, id.slice(3))
    if (!path) return null
    return done(w, `Where the ${id.slice(3)} rate comes from`, [`It is converted at ${w.text(`${path}.rate`)}, dated ${w.date(`${path}.asOf`)}, from ${w.text(`${path}.src`)}.`])
  }
  return null
}

/** A topic id for a question typed in English, by fixed keywords; null when nothing matches. */
export function matchTopic(plan: Loose, text: Loose) {
  const t = String(text ?? '').toLowerCase()
  const has = (re: Loose) => re.test(t)
  if (has(/safety net|reserve|emergency|cushion/)) return 'reserve'
  if (has(/income (drop|fall|goes down)|lose my job|earn less|pay cut/) && plan.sensitivity.length) return 'income.drop'
  if (has(/when .*(clear|paid off|finish)|debt.free/) && plan.debts.perDebt.length) return 'debts.when'
  if (has(/missing|still need|what do you need/)) return 'missing'
  if (has(/status|what does .* mean|\bshort\b|covered/)) return 'status'
  if (has(/exchange|converted|currency|\brate\b/)) { const c = fxCurrencies(plan)[0]; if (c) return `fx:${c}` }
  for (const d of plan.debts.perDebt) for (const n of [d.label, d.creditor]) if (n && t.includes(String(n).toLowerCase())) return `debt:${d.id}`
  for (const l of plan.alloc.lines) if (l.want > 0 && l.label && t.includes(String(l.label).toLowerCase())) return `line:${l.id}`
  return null
}
