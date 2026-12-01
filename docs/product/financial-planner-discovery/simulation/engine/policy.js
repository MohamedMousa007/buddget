// Every judgement number the engine uses lives here, with where it comes from. Nothing else in the engine holds a
// ratio or threshold. `basis` is one of: evidence (a cited source), practice (counselling practice), choice (a product
// decision the owner can change), inherited (taken from the current engine v2 and not yet justified).
// Each is a default the user can override through a preference, never a rule applied silently.

export const POLICY = {
  version: 'p0.2',
  /** Share of a flexible need (groceries, fuel) treated as essential; the rest can be trimmed. */
  flexNeedBase: 0.85,
  /** Share of a lifestyle line the "recommended" scenario keeps before it funds the starter reserve and costly debt. */
  wantKeep: 0.5,
  /** Variable income with no stated low month is planned at this share of the typical month. */
  variableIncomeBasis: 0.8,
  /** Starter reserve target, in weeks of essentials plus required payments. */
  starterWeeks: 3,
  /** Months over which the starter reserve is built. */
  starterFundMonths: 6,
  /** Months over which the full reserve is built after the starter. */
  reserveHorizonMonths: 24,
  /** A debt costing more than a safe saving product earns is paid down early; target pace in months. */
  costlyDebtMonths: 24,
  /** Used only when the snapshot has no safe-return rate. */
  costlyAprFallback: 20,
  /** A flexible family or friend debt with no agreed schedule is planned over this many months. */
  informalHorizonMonths: 12,
  /** Days simulated by the cash-flow model. */
  horizonDays: 92,
}

export const POLICY_BASIS = {
  flexNeedBase: { basis: 'inherited', note: 'engine v2 used a 70% essentials floor; raised to 85% so a food line is not cut by a third. Owner choice.' },
  wantKeep: { basis: 'choice', note: 'How much lifestyle the recommended scenario protects. Shown as a trade-off, changed per line by the user.' },
  variableIncomeBasis: { basis: 'inherited', note: 'engine v2 fallback. Replaced by the lowest of the last six months once history exists.' },
  starterWeeks: { basis: 'evidence', note: 'research/01 S09: about 2.6 to 2.8 weeks of income covers one shock (JPMorgan Chase Institute 2019, US data); S12: benefit starts at very small balances. Top of the 1 to 3 week range.' },
  reserveMonths: { basis: 'practice', note: 'research/01 S28: "3 to 6 months" is a convention with no primary origin found. Shown as a convention with its reasons; the user sets the target.' },
  starterFundMonths: { basis: 'choice', note: 'pace, shown with its effect on the date' },
  reserveHorizonMonths: { basis: 'choice', note: 'pace, shown with its effect on the date' },
  costlyDebtMonths: { basis: 'choice', note: 'pace, shown with interest saved' },
  costlyAprFallback: { basis: 'choice', note: 'only without a snapshot rate' },
  informalHorizonMonths: { basis: 'choice', note: 'asked from the user when the debt is recorded' },
}

/** Months of essentials the full reserve aims for, with the reasons, so the review can show why. */
export function reserveMonths(profile) {
  const reasons = [{ months: 3, why: 'starting point for one steady income' }]
  if (profile.incomes.some((i) => i.stability === 'variable')) reasons.push({ months: 2, why: 'income varies from month to month' })
  const kids = profile.household?.children?.length ?? 0
  const supports = (profile.spend ?? []).some((s) => s.cat === 'family.support')
  if (kids > 0 || supports) reasons.push({ months: 1, why: 'other people depend on this income' })
  const earners = profile.incomes.length > 1 || profile.household?.partner?.earns
  if ((profile.household?.adults ?? 1) > 1 && !earners) reasons.push({ months: 1, why: 'one income supports the household' })
  if (profile.prefs?.reserveMonths) return { months: profile.prefs.reserveMonths, reasons: [{ months: profile.prefs.reserveMonths, why: 'the target you chose' }] }
  return { months: Math.min(9, reasons.reduce((s, r) => s + r.months, 0)), reasons }
}
