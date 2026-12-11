// The planner's boundary types: the profile the engine reads, the market snapshot, the options and the plan it returns
// (simulation/PLAN_SHAPE.md). Money is integer minor units of `plan.cur`; dates are `YYYY-MM-DD` strings in UTC.

/**
 * A value inside the engine whose shape the frozen prototype leaves open (records as the person told them, keyed copy
 * parameters, plan parts built field by field). Typed at the boundary below; narrowed module by module after S2.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = any

/** An ISO date, `YYYY-MM-DD`. */
export type IsoDate = string
/** An amount in major units as the person gave it (a string keeps the decimals as written). */
export interface Money { amt: number | string; cur: string }
/** Gold by weight: milligrams and purity in parts per thousand (875 is 21 karat). */
export interface GoldWeight { mg: number; purity: number }
export type Amount = Money | GoldWeight

export type CadenceType = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly' | 'quarterly' | 'annual' | 'once'
export interface Cadence {
  type: CadenceType | string
  day?: number
  days?: number[]
  month?: number
  anchor?: IsoDate
  date?: IsoDate
  next?: IsoDate
  window?: [number, number]
}

/** Where a number came from: asked, typed, estimated, read from the app's records. */
export interface Provenance { source?: string; status?: string; at?: IsoDate; quote?: string; [k: string]: Loose }

/** One record the person holds (income, spending line, debt, goal, account, card): an id and what intake wrote. */
export interface ProfileRecord { id: string; label?: string; prov?: Provenance; [k: string]: Loose }

export interface Profile {
  id?: string
  country?: string | null
  planCur: string
  household?: { adults?: number; children?: number; [k: string]: Loose }
  housing?: { status?: string; [k: string]: Loose }
  car?: { owned?: boolean; [k: string]: Loose }
  incomes?: ProfileRecord[]
  accounts?: ProfileRecord[]
  spend?: ProfileRecord[]
  irregular?: ProfileRecord[]
  debts?: ProfileRecord[]
  goals?: ProfileRecord[]
  gameya?: ProfileRecord[]
  longterm?: ProfileRecord[]
  cards?: ProfileRecord[]
  pending?: ProfileRecord[]
  /** Question ids the person has answered (None counts as an answer). */
  answered?: string[]
  prefs?: { scenario?: Scenario; intent?: Intent | null; intentGoal?: string; debtOrder?: string[]; trims?: Record<string, Loose>; spare?: Record<string, true> | null; [k: string]: Loose }
  [k: string]: Loose
}

export interface FxRate { perUnit: number; buy?: number | null; sell?: number | null; asOf: IsoDate; src: string; [k: string]: Loose }

/** The market snapshot a plan is built on. Immutable once cut; a plan stores its id. */
export interface Snapshot {
  id: string
  asOf: IsoDate
  base: string
  country: string | null
  fx: Record<string, FxRate>
  gold: { perGram24k?: number; local21k?: { price: number; buy: number | null; sell: number | null; asOf: IsoDate; src: string; [k: string]: Loose } | null; asOf?: IsoDate; src?: string; [k: string]: Loose } | null
  liquidRate: Loose
  safeReturn: { apr: number; asOf: IsoDate; src: string } | null
  inflation: { low: number; base: number; high: number; latest: number; asOf: IsoDate; src: string } | null
  tariffs?: Record<string, Loose>
  [k: string]: Loose
}

export type Scenario = 'current' | 'chosen' | 'all_trims'
export type Intent = 'save' | 'goal' | 'debt'
export type PlanStatus = 'shortfall' | 'needs_info' | 'timing_gap' | 'ok'
export type QualityLevel = 'needs_clarification' | 'indicative' | 'usable' | 'detailed'

export interface BuildOptions {
  scenario?: Scenario
  /** The plan's today. Defaults to the snapshot's `asOf`; the engine never reads the device clock. */
  asOf?: IsoDate
  /** false skips the what-if runs. */
  sensitivity?: boolean
  /** false skips the dates of goal options and suggested trims. */
  options?: boolean
  /** Shared reference ranges (default `reference.ts`). */
  reference?: Loose[]
  policy?: Record<string, Loose>
}

export interface PlanLine {
  id: string
  kind: string
  tier: string
  group: string
  label: string
  want: number
  funded: number
  [k: string]: Loose
}

/** D48: one target of the spare-money proposal, in minor units. `id` is what `prefs.spare` stores; `line` is the plan line it tops up. */
export interface SpareRow { id: string; kind: 'debt' | 'reserve' | 'goal'; line: string; label: string; cap: number; amount: number; estimated: boolean; top: boolean; inUse: boolean; legalRisk: boolean; accepted: boolean; /** Council rule 4: the debt's rate is unknown, so the row only asks for it and carries no amount. */ needsRate?: boolean }
/** D48: money left after everything, offered to the intent's targets. `left` is what stays free after every row. */
export interface SpareProposal {
  free: number; cushion: number; months: number; spare: number; left: number; rows: SpareRow[]
  reason: 'no_target' | null
  /** Save more with a costly debt open: its effective rate (null when unknown) beside what savings earn (D27). */
  compare: { id: string; label: string; rate: number | null; saving: number | null } | null
}

export interface Plan {
  meta: { engine: string; policy: string; snapshot: string; asOf: IsoDate; scenario: Scenario; intent: Intent | null; intentGoal: string | null; inputHash: string }
  status: PlanStatus
  verdict: { covered: boolean | null; fits: boolean | null; shortBy: number | null; undistributed: number; rankNeeded: boolean; cashShortOn: IsoDate | null; runsOutOn: IsoDate | null; [k: string]: Loose }
  cur: string
  n: Loose
  alloc: { income: number; lines: PlanLine[]; parts: Loose[]; free: number; undistributed: number; shortfall: number; mode: string; [k: string]: Loose }
  cashflow: { opening: number; periods: Loose[]; firstGapDate: IsoDate | null; runsOutOn: IsoDate | null; [k: string]: Loose }
  projection: Loose
  debts: Loose
  goals: Loose[]
  reserve: Loose
  sinking: Loose[]
  questions: Loose[]
  quality: { level: QualityLevel | string; knownPercent: number | null; [k: string]: Loose }
  freeing: Loose[]
  suggestions: Loose[]
  questionSummary: { needed: number; sharpen: number }
  scenarios: Loose[]
  sensitivity: Loose
  warnings: Loose[]
  /** D48: null outside status ok with an intent. */
  spare?: SpareProposal | null
  [k: string]: Loose
}
