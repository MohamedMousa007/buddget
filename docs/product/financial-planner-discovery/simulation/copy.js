// The words on the phone, in one place. Plain English for a reader with no financial training (document 11,
// sections 4 and 9): what you must pay, money left over, safety net. The Arabic interface is not written here: it
// needs a native writer, so only a person's own Arabic words appear, right to left.
import { fmt } from './engine/money.js'
import { CATS } from './engine/catalog.js'

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const day = (iso) => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`
export const dayY = (iso) => `${day(iso)} ${iso.slice(0, 4)}`
export const weekday = (iso) => DAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]
export const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
export const money = (minor, cur) => fmt(minor, cur)
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const pct = (x) => `${Math.round(x * 1000) / 10}%`

const KARAT = { 1000: '24 karat', 999: '24 karat', 916: '22 karat', 875: '21 karat', 750: '18 karat' }
/** A value as the person said it: an amount in its currency, or grams of gold. */
export const said = (v) => (!v ? '' : v.mg !== undefined ? `${v.mg / 1000} g of ${KARAT[v.purity] ?? 'gold'} gold` : `${v.cur} ${Number(v.amt).toLocaleString('en-US')}`)

export const schedule = (c) =>
  c?.type === 'weekly' ? `Every ${weekday(c.anchor)}`
  : c?.type === 'biweekly' ? `Every two weeks, next on ${weekday(c.anchor)} ${day(c.anchor)}`
  : c?.type === 'semimonthly' ? `On the ${c.days.map(ord).join(' and ')} of each month`
  : c?.type === 'monthly' ? (c.day ? `On the ${ord(c.day)} of each month` : 'Each month')
  : c?.type === 'annual' ? `Once a year, in ${MONTHS_LONG[c.month - 1]}`
  : 'No fixed day'

/** The steps of the plan, in the order money reaches them, in everyday words. */
export const STEP = {
  needs: 'What you need to live',
  known: 'Bills with a date coming up',
  owed: 'What you owe, and to family',
  living: 'Your lifestyle, as you live now',
  catchup: 'Catching up on a bill that is due soon',
  starter: 'A first safety net',
  costly: 'Paying down expensive debt',
  reserve: 'A fuller safety net',
  goals: 'Goals, and money owed to family',
  longterm: 'Long-term saving you already do',
}
export const STEP_WHY = {
  needs: 'Rent, food, bills and the other things a household cannot go without. They are paid first, in full.',
  known: 'Costs with a date, like school fees or a yearly licence. A little is set aside each month so the money is there on the day.',
  owed: 'Payments you have agreed to: loans, cards, instalments, a savings circle, support you give. When money is short, you choose the order.',
  living: 'What you spend on the things you enjoy. It is kept as you live now. Nothing here is cut unless you accept a trim.',
  catchup: 'A bill that is due soon needs more this month than its usual share.',
  starter: 'A small cushion, so one surprise bill does not turn into a new debt.',
  costly: 'A debt that costs more than your savings could earn. Paying it down sooner saves money.',
  reserve: 'A bigger cushion, sized from your own situation. You can change how fast it is built.',
  goals: 'The things you are saving toward, and money owed to family with no fixed schedule.',
  longterm: 'Money you already put away for the long term. The plan only shows whether there is room for it.',
}

export const SOURCE = { voice: 'You said', typed: 'You wrote', question: 'You told me', calculator: 'Estimate', benchmark: 'Estimate' }

export const LEVEL = {
  needs_clarification: ['Not enough yet', 'I need to know what comes in before I can plan.'],
  indicative: ['A first sketch', 'Enough for a rough picture. Something is still open, assumed, or does not add up yet.'],
  usable: ['Most of your money is in the picture', 'The big things are confirmed by you. It gets sharper once it is checked against real spending.'],
  detailed: ['Checked against your real spending', 'What you told me matches what your transactions show.'],
}
export const STATUS = { confirmed: ['You told us', 'good'], estimated: ['Our estimate', 'warn'], question: ['One question left', 'warn'], needed: ['We still need this', 'bad'], nothing: ['Nothing here', ''] }

/** What each check on a card means, said plainly. Red ones need the person's own tap before anything is written. */
export const CHECK = {
  currency_assumed: ['Currency not said: taken as your planning currency', ''],
  needs_readback: ['Said in words: check the digits', 'warn'],
  date_assumed: ['Date not said exactly: I picked the 1st', ''],
  check_which_number: ['There was another number in your words', 'warn'],
  schedule_not_said: ['You did not say how often', 'warn'],
  schedule_mismatch: ['How often does not match your words', 'warn'],
  schedule_heard: ['How often: I will ask', ''],
  quote_not_in_text: ['This is not in what you said', 'bad'],
  amount_not_in_quote: ['This amount is not in your words', 'bad'],
  currency_mismatch: ['The currency does not match your words', 'bad'],
}
export const RED = new Set(['quote_not_in_text', 'amount_not_in_quote', 'currency_mismatch'])

export const DOMAIN = { set: 'About you', answered: 'About you', incomes: 'Money in', spend: 'Bills and spending', debts: 'What you owe', gameya: 'Savings circle', irregular: 'Costs with a date', goals: 'Goals', accounts: 'Savings and accounts', longterm: 'Long term' }
export const GROUP_LABEL = { housing: 'Housing', utilities: 'Bills', food: 'Food', transport: 'Transport', family: 'Family and children', health: 'Health', education: 'Education', household: 'Household and personal', leisure: 'Leisure', subscriptions: 'Subscriptions', giving: 'Giving', commitments: 'Commitments to people', debts: 'What you owe', reserve: 'Safety net', goals: 'Goals', longterm: 'Long term', known: 'Bills with a date' }

const STANDING = { legal: 'cheques or a trust receipt signed', priority: 'could lose the car or home', standard: 'nothing signed, nothing at risk', relational: 'owed to family or a friend' }
const HOME = { rent: 'rented', own: 'your own', own_paying: 'your own, still paying', own_paid: 'your own, paid off', family: 'with family', work: 'provided by work' }

/** A plan line's name in everyday words: the engine's reserve and extra-payment lines are renamed. */
export const lineLabel = (l) => (l.id === 'reserve.starter' ? 'A first safety net' : l.id === 'reserve.full' ? 'A fuller safety net' : String(l.label ?? 'A line').replace(/^Extra to /, 'Extra payment on '))

/** The name of a step an engine message points at ("Starter reserve"), in the page's words. */
export const partName = (w) => String(w ?? '').replace(/^Starter reserve$/i, 'A first safety net').replace(/^Full reserve$/i, 'A fuller safety net')

/** "reached on X instead of Y", or nothing when the date does not move. */
export const reachText = (t, f) => {
  const r = t.reaches
  if (r?.after) return r.after === r.before ? `${partName(r.what)}: the date does not move yet.` : `${partName(r.what)} is reached on ${dayY(r.after)}${r.before ? ` instead of ${dayY(r.before)}` : ''}.`
  if (r?.due) return `${partName(r.what)}, due ${dayY(r.due)}, is short by ${f(r.shortAfter ?? 0)} instead of ${f(r.shortBefore ?? 0)}.`
  return ''
}

/** One fact as a short line, for a card or an answer preview. */
export function describe(c) {
  const d = c.data
  if (c.domain === 'answered') return `${String(d).split('.')[0] === 'savings' ? 'Savings' : String(d).split('.')[0]}: none`
  if (c.domain === 'set') {
    if (c.path === 'household.children') return `Children: ${d.length}`
    if (c.path === 'household.partner') return `Partner: ${d.earns ? 'has an income' : 'not earning at the moment'}`
    if (c.path === 'housing') return `Home: ${HOME[d.status] ?? 'said'}`
    if (c.path === 'car') return `Car: yes${d.financed ? ', on instalments' : ''}`
    if (c.path === 'prefs.priorities') return 'Wants: a safety net'
    if (c.path === 'prefs.savingsRate') return `Savings earn about ${d}% a year`
    if (c.path === 'prefs.debtOrder') return `Pay in this order: ${d.length} items`
    if (c.path === 'household.allowanceCovers') return `The allowance covers: ${d.join(', ')}`
    return 'About you'
  }
  if (c.remove) return 'Remove it: already counted'
  if (c.choice) return 'A choice on the card'
  if (!d) return 'Noted'
  if (c.domain === 'incomes') return `${d.label}: ${said(d.value)}${d.low ? `, slow month ${said(d.low)}` : ''}`
  if (c.domain === 'spend') return `${d.label ?? CATS[d.cat]?.label ?? 'A cost'}${d.value ? `: ${said(d.value)}` : ''}${d.cadence?.day ? `, due on the ${ord(d.cadence.day)}` : d.cadence?.type === 'annual' ? ' a year' : ''}`
  if (c.domain === 'debts') {
    const parts = [d.value ? said(d.value) : '', d.payment ? `${said(d.payment)} a month` : '', d.remaining ? `${d.remaining} payments left` : '', d.apr ? `${d.apr}% a year` : '', d.horizonMonths ? `no fixed schedule, about ${d.horizonMonths} months` : '', d.cadence?.day ? `due on the ${ord(d.cadence.day)}` : '', d.consequence ? STANDING[d.consequence] ?? '' : '']
    return `${d.label ?? d.creditor}${parts.some(Boolean) ? `: ${parts.filter(Boolean).join(', ')}` : ''}`
  }
  if (c.domain === 'gameya') return `${d.label}${d.contribution || d.payout ? ': ' : ''}${[d.contribution ? `${said(d.contribution)} a month` : '', d.payout ? `collect ${said(d.payout)} on ${dayY(d.payoutDate)}` : '', d.cadence?.day ? `paid on the ${ord(d.cadence.day)}` : ''].filter(Boolean).join(', ')}`
  if (c.domain === 'irregular') return `${d.label}${d.value || d.due ? ': ' : ''}${[d.value ? said(d.value) : '', d.due ? `due ${dayY(d.due)}` : ''].filter(Boolean).join(', ')}${d.saved ? `, ${said(d.saved)} already set aside` : ''}${d.heldIn ? ', kept in savings' : ''}`
  if (c.domain === 'goals') return `${d.label}${d.target ? `: ${said(d.target)}` : ''}${d.deadline ? ` by ${dayY(d.deadline)}` : ''}${d.saved ? `, ${said(d.saved)} saved` : ''}${d.heldIn ? ', kept in savings' : ''}${d.priority ? `, number ${d.priority} in order` : ''}${d.indexed === true ? ', price rises with prices' : d.indexed === false ? ', price fixed' : ''}`
  if (c.domain === 'accounts') return `${d.label}${d.balance ? `: ${said(d.balance)}` : ''}`
  if (c.domain === 'longterm') return `${d.label}: ${said(d.value)} a month`
  return 'A detail about your money'
}

/** The plan's headline from its status, in the order of document 21, K2. Returns { tone, title, text, next }. */
export function headline(plan) {
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const crit = plan.questions.find((q) => q.critical)
  if (a.income === 0) return { tone: 'warn', title: 'I need to know what comes in before I can plan.', text: 'Add an income and your plan appears here.', next: 'income' }
  if (plan.status === 'shortfall') {
    const rest = a.rankNeeded ? `${f(a.undistributed)} is kept for what you owe until you choose who is paid first.` : a.firstMissed ? `The first payment that cannot be paid in full is ${a.firstMissed}.` : ''
    const run = plan.cashflow.runsOutOn ? ` If nothing changes, your cash runs out on ${dayY(plan.cashflow.runsOutOn)}.` : ''
    return { tone: 'bad', title: `What you must pay this month is ${f(a.shortfall)} more than what comes in.`, text: `What you need to live on is paid first, in full. ${rest}${run} Below is what can be paid, and what would help.`, next: a.rankNeeded ? 'rank' : 'trims' }
  }
  if (plan.status === 'needs_info') return { tone: 'warn', title: 'One thing is still needed before I can say if this plan works.', text: `${crit ? crit.ask : ''}${plan.verdict.heldOut.length ? ` Until then, ${plural(plan.verdict.heldOut.length, 'item is', 'items are')} left out.` : ''}`, next: 'questions' }
  if (plan.status === 'timing_gap') return { tone: 'bad', title: `The month adds up, but cash runs short on ${dayY(plan.cashflow.firstGapDate)}.`, text: `You would be ${f(plan.cashflow.timingGap)} short before your next pay. Holding a little back from an earlier pay, or moving a due date, would close it.`, next: 'dates' }
  return { tone: 'good', title: 'Everything you must pay is covered.', text: a.free > 0 ? `${f(a.free)} is money left over, with no job yet.` : 'Every pound has a job this month.', next: null }
}
