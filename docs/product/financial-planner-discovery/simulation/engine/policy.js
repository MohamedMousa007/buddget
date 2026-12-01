// Every judgement number the engine uses lives here, with where it comes from. `basis` is one of: evidence (a cited
// source), practice (counselling practice), choice (a product decision the owner can change), inherited (taken from
// engine v2 and not yet justified). Each is a default the user can override through a preference, never a rule
// applied silently. Mechanics that are not judgements (52 weeks a year, minor units) stay in the code.

export const POLICY = {
  version: 'p0.3',

  // The ladder. Steps 1 to 5 must be paid; anything unfunded there is the shortfall. Then the protected lifestyle,
  // then the scenario's order (allocate.js ORDER).
  ladder: ['needs', 'priority', 'known', 'social', 'standard', 'living'],
  /** Order of debt standing inside the priority step: legal exposure before loss of home, transport or a service. */
  priorityStandings: ['legal', 'priority'],
  /** Default order of social commitments; the user can rank them (prefs.socialOrder). */
  socialOrder: ['gameya', 'support', 'zakat'],
  /** When even the needs cannot all be paid: lower rank is paid first; equal ranks share pro rata. Unlisted needs: 9. */
  survivalRank: {
    'housing.rent': 1, 'housing.mortgage': 1,
    'utilities.electricity': 2, 'utilities.water': 2, 'utilities.gas': 2,
    'food.groceries': 2, 'family.allowance': 2, 'health.medication': 2,
    'housing.maintenance': 3, 'housing.property_fees': 3, 'family.childcare': 3, 'health.medical': 3, 'education.school': 3,
    'food.work_meals': 4, 'transport.fuel': 4, 'transport.public': 4, 'family.children': 4, 'household.supplies': 4,
    'utilities.internet': 5, 'utilities.mobile': 5, 'health.insurance': 5, 'education.tutoring': 5,
    'transport.parking_tolls': 6, 'transport.car_service': 6, 'transport.car_insurance': 6, 'transport.car_licence': 6,
  },

  /** Share of a lifestyle line the "recommended" scenario keeps before it funds the starter reserve and costly debt. */
  wantKeep: 0.5,
  /** Variable income with no stated low month is planned at this share of the typical month. */
  variableIncomeBasis: 0.8,

  /** Starter reserve, in weeks of needs plus required payments, while no costly debt exists. */
  starterWeeks: 3,
  /** Starter reserve while any costly debt exists: a small buffer, then the debt. */
  starterWeeksWithCostlyDebt: 1,
  /** Months over which the starter reserve is built. */
  starterFundMonths: 6,
  /** Months over which the full reserve is built after the starter. */
  reserveHorizonMonths: 24,
  /** Months of needs the full reserve aims for: a base plus stated reasons, capped. */
  reserveMonths: { base: 3, variableIncome: 2, dependants: 1, singleEarner: 1, cap: 9 },

  /** A costly debt is paid down on an amortising schedule over this many months. */
  costlyDebtMonths: 24,
  /** Threshold used only when the snapshot has neither a liquid nor a term saving rate. */
  costlyAprFallback: 20,
  /** A family or friend debt with no agreed schedule and no stated expectation is planned over this many months. */
  informalHorizonMonths: 12,
  /** Default priority of a goal, a non-essential dated cost and a flexible family debt when the user gave none (1 = first). */
  defaultPriority: { goal: 2, knownCost: 3, flexDebt: 1 },

  /** Days the dated ledger reports. */
  horizonDays: 92,
  /** Days the ledger runs past the reported window, so the last reported pay holds cash for bills just after it. */
  ledgerLookaheadDays: 62,
  /** Months ahead a yearly or quarterly bill's next due date is looked for. */
  knownCostLookaheadMonths: 13,
  /** Months the roll-forward projects goals, debts, reserve and freed money. */
  projectionMonths: 36,
  /** Months the debt payoff comparison runs before calling a debt "never clears". */
  payoffMaxMonths: 360,

  /** Planned outgoings below this share of income mean the picture is missing something: the level stays a sketch. */
  unexplainedShare: 0.5,
  /** Where "most of your money is in the picture" and "checked against your real spending" begin. */
  levelShares: { usable: 0.6, detailed: 0.85 },
  /** How old each snapshot value may be before the plan calls it stale. */
  maxAgeDays: { fx: 3, gold: 3, estimates: 365, termRate: 92, liquidRate: 92, inflation: 62 },

  /** What-if runs. */
  sensitivity: { income: [0.9, 0.8], goldUp: 1.1, fxDown: 0.9 },

  /** Question ordering. Used only to rank questions; never shown and never a plan amount. */
  questionPrior: { housing: 0.25, food: 0.3, utilities: 0.06, transport: 0.08, children: 0.1, debts: 0.1, subscriptions: 0.02, savings: 0.1, support: 0.05, irregular: 0.05, gameya: 0.05, lifestyle: 0.08 },
  questionStake: { netPay: 0.15, aprOfBalance: 0.02, allowanceCovers: 0.1, payoutMonths: 6, estimate: 0.3, carOtherItems: 0.4, standingOfPayment: 3 },
}

export const POLICY_BASIS = {
  ladder: { basis: 'practice', note: 'Needs, then debts whose non-payment has legal or loss-of-home consequences, then dated essentials, then social commitments, then other creditors pro rata: UK debt-advice order (research/01), adapted for cheques and trust receipts in Egypt (to verify with counsel).' },
  priorityStandings: { basis: 'practice', note: 'Signed cheques or a trust receipt can mean criminal exposure in Egypt (document 17, C5; to verify with counsel).' },
  socialOrder: { basis: 'choice', note: 'Default only. In shortfall the user ranks the savings circle, family support and zakat.' },
  survivalRank: { basis: 'practice', note: 'Home and utilities, then food and medication, then children and school, then transport. Applies only when income cannot cover the needs.' },
  wantKeep: { basis: 'choice', note: 'How much lifestyle the recommended scenario protects. Shown as a trade-off, changed per line by the user.' },
  variableIncomeBasis: { basis: 'inherited', note: 'engine v2 fallback. Replaced by the lowest of the last six months once history exists.' },
  starterWeeks: { basis: 'choice', note: 'Product choice informed by research/01 S09 and S12 (US data: about 2.6 to 2.8 weeks of take-home income covers one shock). The engine measures weeks of needs plus payments, not income, so this is not the cited figure.' },
  starterWeeksWithCostlyDebt: { basis: 'choice', note: 'research/01 section C, stage 0: one week while a costly debt exists, so the buffer does not cost more in interest than it saves.' },
  starterFundMonths: { basis: 'choice', note: 'pace, shown with its effect on the date' },
  reserveHorizonMonths: { basis: 'choice', note: 'pace, shown with its effect on the date' },
  reserveMonths: { basis: 'practice', note: 'research/01 S28: "3 to 6 months" is a convention with no primary origin found. Shown with its reasons; the user sets the target.' },
  costlyDebtMonths: { basis: 'choice', note: 'pace; an amortising payment at the debt\'s own rate, so the debt really clears in this many months' },
  costlyAprFallback: { basis: 'choice', note: 'only without any snapshot rate' },
  informalHorizonMonths: { basis: 'choice', note: 'used until the user says when the money is expected back' },
  defaultPriority: { basis: 'choice', note: 'until the user orders their goals' },
  horizonDays: { basis: 'choice', note: 'about one quarter' },
  ledgerLookaheadDays: { basis: 'choice', note: 'two months: covers the next monthly and semimonthly cycle of every bill after the window' },
  knownCostLookaheadMonths: { basis: 'choice', note: 'one year plus a month, so a yearly bill due next month is found' },
  projectionMonths: { basis: 'choice', note: 'three years: covers most goals and instalment plans; later dates are shown as "after three years"' },
  payoffMaxMonths: { basis: 'choice', note: 'thirty years' },
  unexplainedShare: { basis: 'choice', note: 'a plan whose outgoings explain less than half of income is missing something' },
  levelShares: { basis: 'choice', note: 'thresholds of confirmed (usable) and observed (detailed) outgoings' },
  maxAgeDays: { basis: 'choice', note: 'tied to how fast each value moves: rates of exchange and gold daily, saving rates at each central-bank meeting, inflation monthly, cost tables yearly' },
  sensitivity: { basis: 'choice', note: 'round steps that a user can read' },
  questionPrior: { basis: 'choice', note: 'flat shares of income, for ordering only; to be replaced by survey shares by household type once approved' },
  questionStake: { basis: 'choice', note: 'how much of an amount an answer could move, for ordering only' },
}

/** Months of needs the full reserve aims for, with the reasons, so the review can show why. */
export function reserveMonths(profile, policy) {
  const rm = policy.reserveMonths
  if (profile.prefs?.reserveMonths) return { months: profile.prefs.reserveMonths, reasons: [{ months: profile.prefs.reserveMonths, why: 'the target you chose' }] }
  const reasons = [{ months: rm.base, why: 'starting point for one steady income' }]
  if ((profile.incomes ?? []).some((i) => i.stability === 'variable')) reasons.push({ months: rm.variableIncome, why: 'income varies from month to month' })
  const kids = profile.household?.children?.length ?? 0
  const supports = (profile.spend ?? []).some((s) => s.cat === 'family.support')
  if (kids > 0 || supports) reasons.push({ months: rm.dependants, why: 'other people depend on this income' })
  const earners = (profile.incomes ?? []).length > 1 || profile.household?.partner?.earns
  if ((profile.household?.adults ?? 1) > 1 && !earners) reasons.push({ months: rm.singleEarner, why: 'one income supports the household' })
  return { months: Math.min(rm.cap, reasons.reduce((s, r) => s + r.months, 0)), reasons }
}
