import type { Loose } from '../types'
const cmp = (a: Loose, b: Loose) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
// QA1-10: an unknown rate is never ranked as if it were the highest known one. Debts with a known rate come first by
// rate; a debt with no rate yet comes after them until the person gives it (no rate is invented to rank it).
const rateOf = (d: Loose) => (d.aprUnknown ? -1 : d.effApr ?? 0)
// Council rule 17: within a legal-risk tier, known rates first (highest first), then debts that could take extra whose
// rate is unknown (cards, bank debts), then debts that never take extra (instalments, flat-rate, family and friends).
const neverExtra = (d: Loose) => Boolean(d.flat) || d.standing === 'relational' || ['installment', 'overdraft', 'family', 'friend'].includes(d.kind)
const classOf = (d: Loose) => (neverExtra(d) ? 2 : d.aprUnknown ? 1 : 0)
/** The proposed order (D44): legal risk first, then the class above, the highest rate, the smaller balance, then id. */
// A debt the person marked "Legal action" leads the order in every country, as the ranking screen says; legalRisk (the
// market's cheques and trust receipt model) only adds the wording.
const legalFirst = (d: Loose) => Number(Boolean(d.legalRisk) || d.standing === 'legal')
export const proposed = (a: Loose, b: Loose) => legalFirst(b) - legalFirst(a) || classOf(a) - classOf(b) || rateOf(b) - rateOf(a) || (a.balance ?? 0) - (b.balance ?? 0) || cmp(a, b)

/** The one debt extra money goes to first. Only debts that can take extra (not instalment or flat-rate plans). */
export function payoffTarget(debts: Loose, strategy: Loose = 'avalanche') {
  const open = debts.filter((d: Loose) => d.balance > 0 && d.extraOk)
  if (open.length === 0) return null
  return [...open].sort((a, b) => (strategy === 'snowball' ? a.balance - b.balance || cmp(a, b) : proposed(a, b)))[0]
}

/**
 * Month-by-month payoff comparison. Each debt pays `monthly`; `extra` goes to one target at a time, chosen by the
 * strategy; a cleared debt's payment rolls to the next target. Instalment and flat-rate plans follow their contract:
 * they never take extra and a flat-rate loan reports its contractual interest. A debt with an unknown rate is
 * projected without interest and says so. A debt whose payment does not cover its interest never clears. A card that
 * carries a balance has its monthly card spending added to it (D40), so it clears only when nothing more goes on it.
 */
export function payoffPlan(debts: Loose, extra: Loose, strategy: Loose = 'avalanche', maxMonths: Loose = 360) {
  const st = debts
    .filter((d: Loose) => d.balance > 0)
    .map((d: Loose) => ({
      id: d.id, legalRisk: d.legalRisk, bal: d.flat ? d.flat.total : d.balance, r: d.flat || d.kind === 'installment' ? 0 : d.r ?? 0, pay: d.monthly,
      fixed: Boolean(d.flat) || d.kind === 'installment', spend: d.cardSpend ?? 0, contract: d.flat?.interest ?? 0, aprUnknown: d.aprUnknown, effApr: d.effApr, balance: d.balance, interest: 0, months: null,
    }))
  const order = (a: Loose, b: Loose) => (strategy === 'snowball' ? a.bal - b.bal || cmp(a, b) : Number(Boolean(b.legalRisk)) - Number(Boolean(a.legalRisk)) || rateOf(b) - rateOf(a) || a.bal - b.bal || cmp(a, b))
  let month = 0
  while (st.some((s: Loose) => s.bal > 0) && month < maxMonths) {
    month++
    let pool = extra
    for (const s of st) {
      if (s.bal <= 0) {
        pool += s.pay
        continue
      }
      const i = Math.round(s.bal * s.r)
      s.interest += i
      s.bal += i
      s.bal -= Math.min(s.pay, s.bal)
      if (s.bal === 0 && !s.spend) s.months = month
    }
    for (const s of st.filter((x: Loose) => x.bal > 0 && !x.fixed).sort(order)) {
      if (pool <= 0) break
      const pay = Math.min(pool, s.bal)
      s.bal -= pay
      pool -= pay
      if (s.bal === 0 && !s.spend) s.months = month
    }
    // QA1-2 (D40): what goes on a card that carries a balance is added to it each month, so that card does not clear.
    for (const s of st) if (s.spend && s.months === null) s.bal += s.spend
  }
  const out = st.map((s: Loose) => ({ id: s.id, months: s.months, interest: s.contract || s.interest, never: s.months === null, interestIncluded: !s.aprUnknown, contractual: s.contract > 0 }))
  return {
    strategy,
    debts: out,
    debtFreeMonths: out.every((s: Loose) => s.months !== null) ? Math.max(0, ...out.map((s: Loose) => s.months)) : null,
    totalInterest: out.reduce((a: Loose, s: Loose) => a + s.interest, 0),
    interestComplete: out.every((s: Loose) => s.interestIncluded),
    firstWinMonths: out.some((s: Loose) => s.months !== null) ? Math.min(...out.filter((s: Loose) => s.months !== null).map((s: Loose) => s.months)) : null,
  }
}
