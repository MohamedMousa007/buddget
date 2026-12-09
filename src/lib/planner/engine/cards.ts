// Credit cards (decision D40). A purchase on a card is spending in its month and lowers the available limit; cash
// leaves, and what is owed falls, only when the card is paid. Pays in full: each payment is the statement before it,
// no interest. Carries a balance: the stated payment is paid, interest is charged, and what goes on the card is added.
import type { Loose } from '../types'
import { addMonths } from '../schedule'
import { fmt } from '../money'
import { keyed } from '../keys'

/** Twelve months of one card from today: { spend, interest, payment, balance } each, in minor units. */
export function cardMonths(card: Loose, months: Loose = 12) {
  const rows = []
  let bal = card.balance
  for (let k = 0; k < months; k++) {
    if (card.mode === 'full') {
      const payment = bal
      bal = card.spend
      rows.push({ spend: card.spend, interest: 0, payment, balance: bal })
      continue
    }
    const interest = card.apr ? Math.round((bal * card.apr) / 1200) : 0
    const payment = Math.min(card.payment ?? 0, bal + interest)
    bal = bal + interest - payment + card.spend
    rows.push({ spend: card.spend, interest, payment, balance: bal })
  }
  return rows
}

/** plan.cards[]: how each card works in this plan, with its months, the year's totals and the sentences to show. */
export function cardOutlook(n: Loose) {
  return (n.cards ?? []).map((c: Loose) => {
    const months: Loose = cardMonths(c)
    const sum = (k: Loose) => months.reduce((t: Loose, r: Loose) => t + r[k], 0)
    const year = { cashOut: sum('payment'), spending: sum('spend'), interest: sum('interest'), balanceChange: months.at(-1).balance - c.balance }
    const growth = Math.round(year.balanceChange / 12)
    const growing = c.mode === 'carry' && growth > 0
    const hit = c.limit !== null ? months.findIndex((r: Loose) => r.balance >= c.limit) : -1
    const limitReachedOn = hit >= 0 ? addMonths(n.asOf, hit + 1) : null
    const say = (prefix: Loose, text: Loose) => ({ text, strings: keyed(prefix, text) })
    const modeText = c.mode === 'full'
      ? say('card.mode.full', 'You pay this card in full: each payment is what went on it the month before, with no interest.')
      : c.assumed
        ? say('card.mode.assumed', 'It is not known whether you pay this card in full, so the plan treats it as carrying a balance.')
        : say('card.mode.carry', `You pay ${fmt(c.payment ?? 0, n.planCur)} a month on this card; interest is charged on what is left.`)
    const growthText = growing ? say('card.growth', `You put ${fmt(c.spend, n.planCur)} on the card each month and pay ${fmt(c.payment ?? 0, n.planCur)}: the balance grows by about ${fmt(growth, n.planCur)} a month.`) : null
    const limitText = limitReachedOn ? say('card.limit', `At this pace the card reaches its limit of ${fmt(c.limit, n.planCur)} around ${limitReachedOn}.`) : null
    return {
      id: c.id, label: c.label, mode: c.mode, assumed: c.assumed, paysInFull: c.paysInFull, limit: c.limit, balance: c.balance,
      available: c.limit !== null ? c.limit - c.balance : null, spendMonthly: c.spend, lineIds: c.lineIds, payment: c.mode === 'full' ? months[0].payment : c.payment,
      interestMonthly: months[0].interest, feesMonthly: c.fees ?? 0, dueDay: c.dueDay, statementDay: c.statementDay, accountId: c.accountId,
      growing, growthPerMonth: growing ? growth : 0, limitReachedOn, months, year, modeText, growthText, limitText,
    }
  })
}
