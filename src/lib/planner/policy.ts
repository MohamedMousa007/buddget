// Every judgement number the engine uses lives here, with where it comes from. `basis` is one of: evidence (a cited
// source), practice (counselling practice), choice (a product decision the owner can change), inherited (taken from
// engine v2 and not yet justified). Each is a default the user can override through a preference, never a rule
// applied silently. Mechanics that are not judgements (52 weeks a year, minor units) stay in the code.
import type { Loose } from './types'
import { unitOf } from './money'

export const POLICY = {
  version: 'p0.5',

  // The ladder (document 21, K3). These steps must be paid; anything unfunded there is the shortfall. Needs, then the
  // steady pace of essential known costs, then one list of everything else owed (debts of every standing, circle
  // contributions, committed support, zakat), ranked by the user when the money does not cover it. Lifestyle follows in
  // full, less any trim the user accepted, then the catch-up on known costs, the starter reserve, costly debt, full
  // reserve, goals and long term (allocate.js).
  ladder: ['needs', 'known', 'owed'],
  /** Debt standings that carry legal risk: flagged and suggested first when the user ranks, never applied by the engine. */
  legalStandings: ['legal'],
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

  /** Variable income with neither an observed nor a stated slow month is planned at this share of a typical month. */
  variableIncomeBasis: 0.8,
  /** D39: a lean-month shortfall is offered as a hold-back only if usual months can build it within this many months. */
  leanHoldBackMonths: 6,
  /** A suggested trim takes at most this share of a lifestyle line. A suggestion only; nothing is trimmed unless accepted. */
  suggestedTrimShare: 0.25,
  /** K5: a cost with no schedule in the words is taken as monthly, except a category that is commonly yearly or termly... */
  yearlyCategories: ['education.school', 'education.courses', 'transport.car_insurance', 'transport.car_licence', 'health.insurance', 'leisure.travel', 'housing.property_fees'],
  /** ...or an amount above this share of the typical monthly income: only then is the schedule asked before it is planned. */
  scheduleAskShare: 0.25,
  /** A one-off cost is judged against at least this many months of income; its date is judged in the dated ledger. */
  oneOffSpreadMonths: 12,
  /** The most an income held out for its schedule could bring in a month, per stated amount: weekly pay (K2 upside). */
  heldIncomeMonthlyFactor: 52 / 12,
  /** Two records of the same kind may be the same thing when their amounts are this close (share of the larger)... */
  sameAmountBand: 0.1,
  /** ...or their labels are at least this alike (intake/resolve.js labelLikeness): the user is asked before a second record. */
  sameLabelLikeness: 0.8,

  /** Starter reserve, in weeks of needs plus required payments, while no costly debt exists. */
  starterWeeks: 3,
  /** Starter reserve while any costly debt exists: a small buffer, then the debt. */
  starterWeeksWithCostlyDebt: 1,
  /** Months over which the starter reserve is built. */
  starterFundMonths: 6,
  /** Months over which the full reserve is built after the starter. */
  reserveHorizonMonths: 24,
  /** Months of needs the full reserve aims for: a base plus stated reasons, capped. */
  reserveMonths: { base: 3, variableIncome: 3, dependants: 1, singleEarner: 1, cap: 9 },
  /** Expert review (c): an unanswered goal in the plan currency rises with prices by default when its start and deadline are at least this many whole months apart. */
  indexDefaultMonths: 7,

  /** A costly debt is paid down on an amortising schedule over this many months. */
  costlyDebtMonths: 24,
  /** Threshold used only when no saving rate is known at all. */
  costlyAprFallback: 20,
  /** A quoted flat rate and the stated payment disagree when the payment the rate implies differs by more than this share. */
  flatMismatchShare: 0.05,
  /** A family or friend debt with no agreed schedule and no stated expectation is planned over this many months. */
  informalHorizonMonths: 12,
  /** D48: months of needs and payments kept free before spare money is proposed to an intent's targets. */
  spareCushionMonths: { usual: 1, variableIncome: 2 },
  /** D48: the most targets one spare-money proposal names. */
  spareMaxRows: 3,
  /** D48: each proposed amount is rounded down to this many major units of the plan currency. */
  spareRoundTo: 50,
  /** Default priority of a goal, a non-essential dated cost and a flexible family debt when the user gave none (1 = first). */
  defaultPriority: { goal: 2, knownCost: 3, flexDebt: 1 },

  /** Days the dated ledger reports. */
  horizonDays: 92,
  /** Days the ledger runs past the reported window, so the last reported pay holds cash for bills just after it. */
  ledgerLookaheadDays: 62,
  /** Months the "money runs out on" walk looks ahead, paying every required item in full and moving nothing to savings. */
  runOutMonths: 12,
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
  /** How old each snapshot value may be before the plan calls it stale, or a fetched reading may be before it is ignored. */
  maxAgeDays: { fx: 1, gold: 1, termRate: 92, liquidRate: 92, inflation: 62 },
  /** Feed guards for fetched exchange rates and gold (market/guard.js). Shares of the value. */
  feed: { agreeBand: { fx: 0.015, gold: 0.015 }, jumpBand: { fx: 0.05, gold: 0.05 }, frozenRepeats: 6 },
  /** A new snapshot is worth telling the user about when one of their own figures moves by this share of planned income. */
  materialChange: 0.01,

  /** What-if runs. */
  sensitivity: { income: [0.9, 0.8], goldUp: 1.1, fxDown: 0.9 },

  /** Question ordering. Used only to rank questions; never shown and never a plan amount. */
  questionPrior: { housing: 0.25, food: 0.3, utilities: 0.06, transport: 0.08, children: 0.1, debts: 0.1, subscriptions: 0.02, savings: 0.1, support: 0.05, irregular: 0.05, gameya: 0.05, lifestyle: 0.08, personal: 0.05, health: 0.03 },
  questionStake: { netPay: 0.15, aprOfBalance: 0.02, allowanceCovers: 0.1, payoutMonths: 6, estimate: 0.3, carOtherItems: 0.4, standingOfPayment: 3 },

  /**
   * Buddgy's estimate, when the person taps "I'm not sure" on an amount (estimateFor). Per country pack: the survey's
   * shares of household spending, turned into shares of income by the survey's own spending-to-income ratio, and scaled
   * to the person's household (`equivalence`). `fixed` (a household of the reference size, in the pack's currency) is
   * used only when there is no income to take a share of. `part` is the part of "% known" (D42) an accepted estimate
   * stands in for. A family not listed here gets no estimate.
   */
  estimates: {
    EG: {
      survey: { spend: 36700, income: 44200 },
      families: {
        'food.groceries': { cat: 'food.groceries', part: 'food', share: 0.344, scaled: true, fixed: { amt: 4200, cur: 'EGP' } },
        'household.allowance': { cat: 'family.allowance', part: 'food', share: 0.344, scaled: true, fixed: { amt: 4200, cur: 'EGP' } },
        'health.any': { cat: 'health.medication', part: 'health', share: 0.1, scaled: true },
        'car.fuel': { cat: 'transport.fuel', part: 'transport', share: 0.063, scaled: false },
      },
    },
  },
  /** How a household's needs grow with its size (first adult, each other adult, each child), and the household the survey shares stand for. */
  equivalence: { first: 1, adult: 0.5, child: 0.3, reference: { adults: 2, children: 2 } },
}

export const POLICY_BASIS: Loose = {
  ladder: { basis: 'practice', note: 'Needs first (UK debt-advice practice, research/01), then essential known costs, then one owed list whose order the user sets when money is short (document 21, A5 and K3: no engine-chosen order until reviewed by someone with Egyptian debt expertise).' },
  legalStandings: { basis: 'practice', note: 'Signed cheques or a trust receipt can mean criminal exposure in Egypt (document 17, C5; to verify with counsel). Flagged and suggested first, never applied without the user (K3).' },
  survivalRank: { basis: 'practice', note: 'Home and utilities, then food and medication, then children and school, then transport. Applies only when income cannot cover the needs.' },
  variableIncomeBasis: { basis: 'choice', note: 'Document 21, A4 as changed by D39: the plan is sized on the usual month; this share gives the lean month only when neither transactions nor the user give a slow month, labelled, and the plan then needs information.' },
  leanHoldBackMonths: { basis: 'choice', note: 'D39: half a year of usual months is as long as a hold-back can be asked of a household before the slow month it is for; longer reads as no room.' },
  suggestedTrimShare: { basis: 'choice', note: 'Document 21, A3: a quarter of one line is a cut a household can try for a month. Only offered, each with what it buys and by when.' },
  yearlyCategories: { basis: 'choice', note: 'Document 21, K5: school fees, tuition, insurance, licence, travel, property fees and zakat are usually paid by the year or the term (document 19: v6 "45,000 a year", v1 licence and zakat)' },
  scheduleAskShare: { basis: 'choice', note: 'Document 21, K5: a quarter of a month\'s income is more than any ordinary monthly bill except rent, and a yearly bill read as monthly at that size changes the verdict (v6: 45,000 against 26,000)' },
  oneOffSpreadMonths: { basis: 'choice', note: 'Document 21, B6: the month is judged on what it must pay, as a counsellor spreads a one-off over a year; the bill itself is judged on its date in the ledger.' },
  sameAmountBand: { basis: 'choice', note: 'Document 21, K4: amounts within 10% of each other.' },
  heldIncomeMonthlyFactor: { basis: 'choice', note: 'Document 21, K2: a shortfall is called only if no open answer could cover it; an income whose schedule is unknown is bounded at its amount every week, the most frequent pay the profile holds.' },
  sameLabelLikeness: { basis: 'choice', note: 'Document 21, K4: labels at least 80% alike (character-pair likeness; a label wholly contained in the other counts as alike).' },
  starterWeeks: { basis: 'choice', note: 'Product choice informed by research/01 S09 and S12 (US data: about 2.6 to 2.8 weeks of take-home income covers one shock). The engine measures weeks of needs plus payments, not income, so this is not the cited figure.' },
  starterWeeksWithCostlyDebt: { basis: 'choice', note: 'research/01 section C, stage 0: one week while a costly debt exists, so the buffer does not cost more in interest than it saves.' },
  starterFundMonths: { basis: 'choice', note: 'pace, shown with its effect on the date' },
  reserveHorizonMonths: { basis: 'choice', note: 'pace, shown with its effect on the date' },
  reserveMonths: { basis: 'practice', note: 'research/01 S28: "3 to 6 months" is a convention with no primary origin found. Shown with its reasons; the user sets the target. Varying income adds 3 (expert review (e), 2026-12-10: a sole trader is advised 6 to 12 months).' },
  indexDefaultMonths: { basis: 'choice', note: 'Expert review (c), 2026-12-10 (DECISIONS-expert-review.md): urban CPI 12.7% loses about 7% of a goal\'s price in 7 months. Counted from the goal\'s start (its record date), so the default does not switch off as the deadline nears. The person\'s answer always wins; until then the target is labelled assumed.' },
  costlyDebtMonths: { basis: 'choice', note: 'pace; an amortising payment at the debt\'s own rate, so the debt really clears in this many months' },
  costlyAprFallback: { basis: 'choice', note: 'only without the user\'s own rate and without any snapshot rate' },
  flatMismatchShare: { basis: 'choice', note: 'rounding in a quoted instalment; beyond it the balance or the rate is wrong and is asked' },
  informalHorizonMonths: { basis: 'choice', note: 'used until the user says when the money is expected back' },
  spareCushionMonths: { basis: 'choice', note: 'D48 (councils 9 and 9b): cash in hand for an Egyptian household, one month of needs and payments; two when income varies (D25, D39). It replaces a share percentage: nothing moves without Accept.' },
  spareMaxRows: { basis: 'choice', note: 'D48: at most three proposals, so the choice stays readable on one screen.' },
  spareRoundTo: { basis: 'choice', note: 'D48: a round amount a person can set up as a monthly transfer; rounded down once, so no target gets more than its cap.' },
  defaultPriority: { basis: 'choice', note: 'until the user orders their goals' },
  horizonDays: { basis: 'choice', note: 'about one quarter' },
  ledgerLookaheadDays: { basis: 'choice', note: 'two months: covers the next monthly and semimonthly cycle of every bill after the window' },
  runOutMonths: { basis: 'choice', note: 'a year: long enough to show when savings run out for someone with no income (document 19, v8)' },
  knownCostLookaheadMonths: { basis: 'choice', note: 'one year plus a month, so a yearly bill due next month is found' },
  projectionMonths: { basis: 'choice', note: 'three years: covers most goals and instalment plans; later dates are shown as "after three years"' },
  payoffMaxMonths: { basis: 'choice', note: 'thirty years' },
  unexplainedShare: { basis: 'choice', note: 'a plan whose outgoings explain less than half of income is missing something' },
  levelShares: { basis: 'choice', note: 'thresholds of confirmed (usable) and observed (detailed) outgoings' },
  maxAgeDays: { basis: 'choice', note: 'tied to how fast each value moves: rates of exchange and gold daily, saving rates at each central-bank meeting, inflation monthly' },
  feed: { basis: 'choice', note: 'Document 21, K4: two sources within 1.5%; a move of more than 5% from the last snapshot is held; identical to the last digit over six fetches is a frozen feed; exchange rates and gold older than 24 hours are not used (maxAgeDays)' },
  materialChange: { basis: 'choice', note: 'Document 21, A10: one percent of the month is the smallest change worth an interruption' },
  sensitivity: { basis: 'choice', note: 'round steps that a user can read' },
  questionPrior: { basis: 'choice', note: 'flat shares of income, for ordering only; to be replaced by survey shares by household type once approved' },
  questionStake: { basis: 'choice', note: 'how much of an amount an answer could move, for ordering only' },
  estimates: { basis: 'evidence', note: 'Egypt: HIECS 2013/14 (CAPMAS, via Ahram Online 2016-07-26; research/03 Part 2, S27): food and beverages 34.4%, health 10%, transport 6.3% of household spending; average spending 36,700 of income 44,200 a year. Twelve years old; to be replaced by HIECS 2021/22 shares once readable for commercial use (S28). The household allowance uses the food share (it pays for running the house); a car\'s fuel uses the whole transport share and is not scaled by household. Fixed figure, used only with no income: 4,200 a month for a family of four, the lowest of three family budgets in market-isolated B2 (S24, Masrawy 2026-10-22; not verified as a range), shown as a fixed figure, not the person\'s numbers. Rounded to two significant figures. Other countries hold no shares yet, so they get no estimate.' },
  equivalence: { basis: 'practice', note: 'OECD-modified equivalence scale: 1 for the first adult, 0.5 for each other adult, 0.3 for each child. The survey shares are taken as those of two adults and two children: a choice, as the survey\'s average household size was not read.' },
}

/** Rounds a positive amount to two significant figures (4,351 is 4,400; 354 is 350). */
const twoFigures = (x: Loose) => {
  if (!(x > 0)) return 0
  const step = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1)
  return Math.round(x / step) * step
}
const scaleOf = (adults: Loose, children: Loose, e: Loose) => e.first + e.adult * Math.max(0, adults - 1) + e.child * children

/**
 * Buddgy's estimate for an amount question, or null when nothing supports one (never a figure from nowhere). One
 * function, so the policy can change in one place. `plan` needs `n` (incomeBasis, planCur). Returns
 * { family, cat, value: { amt, cur }, minor, basis: { by: 'share' | 'fixed', family, country, pct, size, scaled, note } }:
 * `value` in the plan currency, major units, rounded; `basis` is what the page says and what the record keeps.
 */
export function estimateFor(question: Loose, profile: Loose, plan: Loose, policy: Loose = POLICY) {
  const family = String(question?.id ?? '').split(':')[0]
  const pack = policy.estimates[profile?.country]
  const row = pack?.families[family]
  const n = plan?.n
  if (!row || !n || String(question.id).includes(':')) return null
  const e = policy.equivalence
  const adults = profile.household?.adults ?? 1
  const children = profile.household?.children?.length ?? 0
  const size = adults + children
  const ratio = row.scaled ? scaleOf(adults, children, e) / scaleOf(e.reference.adults, e.reference.children, e) : 1
  const cur = n.planCur
  let amt
  let basis
  if (n.incomeBasis > 0) {
    const share = row.share * (pack.survey.spend / pack.survey.income) * ratio
    amt = twoFigures((n.incomeBasis / unitOf(cur)) * share)
    basis = { by: 'share', pct: Math.round(100 * share) }
  } else {
    if (!row.fixed || row.fixed.cur !== cur) return null
    amt = twoFigures(row.fixed.amt * ratio)
    basis = { by: 'fixed', pct: null }
  }
  if (!(amt > 0)) return null
  const note = basis.by === 'share' ? `about ${basis.pct}% of what comes in${row.scaled ? `, for a household of ${size}` : ''}` : `a fixed starting figure for where you live, for a household of ${size}, not your own numbers`
  return { family, cat: row.cat, value: { amt, cur }, minor: amt * unitOf(cur), basis: { ...basis, family, part: row.part, country: profile.country, size, scaled: row.scaled, note: `Buddgy's estimate: ${note}` } }
}

/** Months of needs the full reserve aims for, with the reasons, so the review can show why. */
export function reserveMonths(profile: Loose, policy: Loose) {
  const rm = policy.reserveMonths
  if (profile.prefs?.reserveMonths) return { months: profile.prefs.reserveMonths, reasons: [{ months: profile.prefs.reserveMonths, why: 'the target you chose' }] }
  const reasons = [{ months: rm.base, why: 'starting point for one steady income' }]
  if ((profile.incomes ?? []).some((i: Loose) => i.stability === 'variable')) reasons.push({ months: rm.variableIncome, why: 'income varies from month to month' })
  const kids = profile.household?.children?.length ?? 0
  // Council rule 15: support adds the month only when the person said they would rely on it if the income stopped.
  const relies = (profile.spend ?? []).some((s: Loose) => s.cat === 'family.support' && s.relies === true)
  if (kids > 0) reasons.push({ months: rm.dependants, why: 'other people depend on this income' })
  else if (relies) reasons.push({ months: rm.dependants, why: 'family relies on you' })
  const earners = (profile.incomes ?? []).length > 1 || profile.household?.partner?.earns
  if ((profile.household?.adults ?? 1) > 1 && !earners) reasons.push({ months: rm.singleEarner, why: 'one income supports the household' })
  return { months: Math.min(rm.cap, reasons.reduce((s, r) => s + r.months, 0)), reasons }
}
