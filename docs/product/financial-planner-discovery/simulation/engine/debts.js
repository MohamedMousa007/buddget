const cmp = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * Month-by-month payoff projection. Each debt pays its `monthly`; `extra` goes to one target at a time, chosen by the
 * strategy; a cleared debt's payment rolls to the next target. Instalment plans follow their schedule and never
 * take extra. A debt whose payment does not cover its interest never clears: it is reported, not hidden.
 */
export function payoffPlan(debts, extra, strategy = 'avalanche', maxMonths = 360) {
  const st = debts
    .filter((d) => d.balance > 0)
    .map((d) => ({ id: d.id, start: d.balance, bal: d.balance, r: d.kind === 'installment' || d.apr == null ? 0 : d.apr / 1200, pay: d.monthly, fixed: d.kind === 'installment', interest: 0, months: null }))
  const order = (a, b) => (strategy === 'snowball' ? a.bal - b.bal || cmp(a, b) : b.r - a.r || a.bal - b.bal || cmp(a, b))
  let month = 0
  while (st.some((s) => s.bal > 0) && month < maxMonths) {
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
      if (s.bal === 0) s.months = month
    }
    for (const s of st.filter((x) => x.bal > 0 && !x.fixed).sort(order)) {
      if (pool <= 0) break
      const pay = Math.min(pool, s.bal)
      s.bal -= pay
      pool -= pay
      if (s.bal === 0) s.months = month
    }
  }
  return {
    strategy,
    debts: st.map((s) => ({ id: s.id, months: s.months, interest: s.interest, never: s.months === null })),
    debtFreeMonths: st.every((s) => s.months !== null) ? Math.max(0, ...st.map((s) => s.months)) : null,
    totalInterest: st.reduce((a, s) => a + s.interest, 0),
    firstWinMonths: st.some((s) => s.months !== null) ? Math.min(...st.filter((s) => s.months !== null).map((s) => s.months)) : null,
  }
}

/** The one debt extra money goes to first. */
export function payoffTarget(debts, strategy = 'avalanche') {
  const open = debts.filter((d) => d.balance > 0 && d.kind !== 'installment')
  if (open.length === 0) return null
  return [...open].sort((a, b) => (strategy === 'snowball' ? a.balance - b.balance || cmp(a, b) : (b.apr ?? 0) - (a.apr ?? 0) || a.balance - b.balance || cmp(a, b)))[0]
}
