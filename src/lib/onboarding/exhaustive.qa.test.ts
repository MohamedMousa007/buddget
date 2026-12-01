/**
 * QA campaign 2026-11-30, workstream W1 (onboarding), exhaustive pure checks. No store, network or system clock:
 * every date is built explicitly and the zone is switched through process.env.TZ (Node re-reads it on assignment).
 *
 * - payday: every payday 1-31 x every day of 2027-2028 (leap Feb 2028) in Africa/Cairo and America/New_York, against
 *   a calendar oracle computed in UTC integers.
 * - eligibility: every combination of flag, first sync, record shape, account age and held data, against a table oracle.
 * - steps: visibleSteps, all 16 goal subsets (empty + 5 singles + 10 pairs), every 3-pick order, priorities.
 * - resume mapping and name rules live inside .tsx components (OnboardingJourney.tsx:34-35, StepAbout.tsx:18,31,36)
 *   with no exported helper; they are transcribed here as MIRROR_* and pinned, so a change there must update this file.
 * Failures are collected and printed as one `QA_ONB {json}` line each (max 50), then asserted empty.
 */
import { afterEach, describe, expect, it } from 'vitest'
import type { OnboardingGoal, OnboardingRecord } from '@/lib/store/types'
import { onboardingState, type EligibilityInput, type OnboardingState } from './eligibility'
import { dailyAllowance, nextPayday } from './payday'
import { MAX_GOALS, prioritiesFor, STEPS, toggleGoal, visibleSteps, type StepKey } from './steps'

const ZONES = ['Africa/Cairo', 'America/New_York'] as const
const ORIGINAL_TZ = process.env.TZ

/** Assigning undefined to process.env would store the string "undefined", so an unset zone is deleted instead. */
function setZone(tz: string | undefined) {
  if (tz === undefined) delete process.env.TZ
  else process.env.TZ = tz
}

function inZone<T>(tz: string, fn: () => T): T {
  const prev = process.env.TZ
  setZone(tz)
  try {
    return fn()
  } finally {
    setZone(prev)
  }
}

afterEach(() => setZone(ORIGINAL_TZ))

function report(tag: string, failures: unknown[]) {
  for (const f of failures.slice(0, 50)) console.log(`QA_ONB ${JSON.stringify({ tag, ...(f as object) })}`)
}

// ---- payday oracle: plain calendar integers, no Date in local time

const daysInMonth = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate()
const utcDay = (y: number, m0: number, d: number) => Date.UTC(y, m0, d) / 86_400_000

function oraclePayday(y: number, m0: number, d: number, payday: number) {
  const here = Math.min(payday, daysInMonth(y, m0))
  if (here >= d) return { y, m0, d: here }
  const ny = m0 === 11 ? y + 1 : y
  const nm = (m0 + 1) % 12
  return { y: ny, m0: nm, d: Math.min(payday, daysInMonth(ny, nm)) }
}

/** Every calendar day from 2027-01-01 to 2028-12-31 (731 days, 29 Feb 2028 included). */
const SPAN: Array<{ y: number; m0: number; d: number }> = (() => {
  const out: Array<{ y: number; m0: number; d: number }> = []
  for (let t = utcDay(2027, 0, 1); t <= utcDay(2028, 11, 31); t++) {
    const x = new Date(t * 86_400_000)
    out.push({ y: x.getUTCFullYear(), m0: x.getUTCMonth(), d: x.getUTCDate() })
  }
  return out
})()

/** Times of day the "today" instant is taken at; the allowance must not depend on them. */
const CLOCK = [[0, 0, 0, 0], [0, 0, 0, 1], [9, 30, 0, 0], [12, 0, 0, 0], [23, 59, 59, 999]] as const
const BALANCES = [-50, 0, 0.5, 1, 29, 1000, 18_400, 1e12] as const

describe('QA W1 payday: every payday 1-31 x every day of 2027-2028, Cairo and New York', () => {
  it('the span is two full years and includes 29 Feb 2028', () => {
    expect(SPAN).toHaveLength(731)
    expect(SPAN.some((x) => x.y === 2028 && x.m0 === 1 && x.d === 29)).toBe(true)
  })

  for (const tz of ZONES) {
    it(`${tz}: the zone is really applied (guards against a silent setup error)`, () => {
      inZone(tz, () => {
        const jan = new Date(2027, 0, 15).getTimezoneOffset()
        expect(jan).toBe(tz === 'Africa/Cairo' ? -120 : 300)
      })
    })

    it(`${tz}: nextPayday, days to payday and the allowance match the calendar oracle`, () => {
      const failures: unknown[] = []
      let checked = 0
      inZone(tz, () => {
        SPAN.forEach((day, k) => {
          for (let payday = 1; payday <= 31; payday++) {
            const [h, mi, s, ms] = CLOCK[(k + payday) % CLOCK.length]
            const today = new Date(day.y, day.m0, day.d, h, mi, s, ms)
            const balance = BALANCES[(k * 31 + payday) % BALANCES.length]
            const want = oraclePayday(day.y, day.m0, day.d, payday)
            const wantDays = utcDay(want.y, want.m0, want.d) - utcDay(day.y, day.m0, day.d)
            const wantPerDay = wantDays > 0 && balance > 0 ? Math.floor(balance / wantDays) : null
            const got = nextPayday(today, payday)
            const a = dailyAllowance(balance, today, payday)
            checked++
            const gotYmd = { y: got.getFullYear(), m0: got.getMonth(), d: got.getDate() }
            const allowYmd = { y: a.payday.getFullYear(), m0: a.payday.getMonth(), d: a.payday.getDate() }
            const bad =
              JSON.stringify(gotYmd) !== JSON.stringify(want) ||
              JSON.stringify(allowYmd) !== JSON.stringify(want) ||
              a.days !== wantDays ||
              a.perDay !== wantPerDay ||
              !Number.isInteger(a.days) ||
              a.days < 0 ||
              a.days > 31
            if (bad) failures.push({ tz, today: `${day.y}-${day.m0 + 1}-${day.d}T${h}:${mi}`, payday, balance, want, wantDays, wantPerDay, got: gotYmd, days: a.days, perDay: a.perDay })
          }
        })
      })
      report('payday', failures)
      expect(checked).toBe(731 * 31)
      expect(failures).toEqual([])
    }, 120_000)

    it(`${tz}: payday is today counts as today (days 0, no per-day figure), at any time of day`, () => {
      inZone(tz, () => {
        for (const [h, mi, s, ms] of CLOCK) {
          const a = dailyAllowance(18_400, new Date(2027, 10, 25, h, mi, s, ms), 25)
          expect(a.days).toBe(0)
          expect(a.perDay).toBeNull()
          expect(a.payday.getDate()).toBe(25)
        }
      })
    })

    it(`${tz}: month-end clamping for 29, 30 and 31`, () => {
      inZone(tz, () => {
        const ymd = (x: Date) => [x.getFullYear(), x.getMonth() + 1, x.getDate()]
        // non-leap Feb 2027
        expect(ymd(nextPayday(new Date(2027, 1, 10), 29))).toEqual([2027, 2, 28])
        expect(ymd(nextPayday(new Date(2027, 1, 10), 31))).toEqual([2027, 2, 28])
        expect(dailyAllowance(100, new Date(2027, 1, 28), 30).days).toBe(0)
        expect(dailyAllowance(100, new Date(2027, 1, 28), 31).days).toBe(0)
        // leap Feb 2028
        expect(ymd(nextPayday(new Date(2028, 1, 10), 29))).toEqual([2028, 2, 29])
        expect(ymd(nextPayday(new Date(2028, 1, 10), 31))).toEqual([2028, 2, 29])
        expect(ymd(nextPayday(new Date(2028, 1, 29), 30))).toEqual([2028, 2, 29])
        // paid on the 30th, today the 31st: next is the clamped end of the following month
        expect(ymd(nextPayday(new Date(2027, 0, 31), 30))).toEqual([2027, 2, 28])
        expect(ymd(nextPayday(new Date(2028, 0, 31), 30))).toEqual([2028, 2, 29])
        // 30-day months
        expect(ymd(nextPayday(new Date(2027, 3, 30), 31))).toEqual([2027, 4, 30])
        expect(ymd(nextPayday(new Date(2027, 4, 1), 31))).toEqual([2027, 5, 31])
        // year end
        expect(ymd(nextPayday(new Date(2027, 11, 31, 23, 59), 1))).toEqual([2028, 1, 1])
        expect(dailyAllowance(31, new Date(2027, 11, 31, 23, 59), 1)).toMatchObject({ days: 1, perDay: 31 })
      })
    })
  }

  it('Cairo DST start (midnight skipped, last Friday of April) and New York DST days keep whole-day counts', () => {
    const cases: Array<[string, number, number, number, number, number]> = [
      // zone, y, m0, d, payday, days
      ['Africa/Cairo', 2027, 3, 29, 1, 2],
      ['Africa/Cairo', 2027, 3, 30, 30, 0],
      ['Africa/Cairo', 2028, 3, 27, 28, 1],
      ['America/New_York', 2027, 2, 13, 15, 2],
      ['America/New_York', 2027, 10, 6, 8, 2],
      ['America/New_York', 2028, 2, 11, 12, 1],
    ]
    for (const [tz, y, m0, d, payday, days] of cases) {
      inZone(tz, () => expect(dailyAllowance(1000, new Date(y, m0, d), payday).days, `${tz} ${y}-${m0 + 1}-${d} payday ${payday}`).toBe(days))
    }
  })
})

// ---- eligibility state machine

const SINCE = Date.parse('2026-11-29T00:00:00Z')
const DATA_KEYS = ['openAccounts', 'incomeSources', 'incomeEvents', 'expenses', 'plans', 'others'] as const

const RECORDS: Record<string, OnboardingRecord | undefined> = {
  missing: undefined,
  partialStepOnly: { v: 1, step: 0 } as unknown as OnboardingRecord,
  started: { v: 1, step: 3, startedAt: '2026-11-29T10:00:00Z' },
  done: { v: 1, step: 5, startedAt: '2026-11-29T10:00:00Z', doneAt: '2026-11-29T11:00:00Z' },
  skipped: { v: 1, step: 2, startedAt: '2026-11-29T10:00:00Z', skippedAt: '2026-11-29T10:30:00Z' },
  doneAndSkipped: { v: 1, step: 5, startedAt: '2026-11-29T10:00:00Z', doneAt: '2026-11-29T11:00:00Z', skippedAt: '2026-11-29T10:30:00Z' },
  emptyDoneAt: { v: 1, step: 1, startedAt: '2026-11-29T10:00:00Z', doneAt: '' },
}
const CREATED: Record<string, string | undefined> = {
  undefined: undefined,
  empty: '',
  garbage: 'not a date',
  before: '2026-11-28T23:59:59.999Z',
  exactly: '2026-11-29T00:00:00Z',
  after: '2026-12-01T10:00:00Z',
  offsetBeforeInUtc: '2026-11-29T01:00:00+02:00',
}

/** The rules as written in discovery/onboarding.md §2 (steps 1-5), computed from the inputs alone. */
function oracleState(flagOn: boolean | null, loaded: boolean, rec: OnboardingRecord | undefined, created: string | undefined, data: number): OnboardingState {
  const closed = rec !== undefined && (Boolean(rec.doneAt) || Boolean(rec.skippedAt))
  if (closed) return 'hidden'
  if (flagOn !== true || !loaded) return 'hidden'
  if (rec !== undefined) return 'resume'
  const t = created === undefined ? NaN : Date.parse(created)
  if (!(t >= SINCE)) return 'hidden'
  return data > 0 ? 'hidden' : 'new'
}

describe('QA W1 eligibility: every combination', () => {
  it('flag x first sync x record x account age x held data matches the oracle', () => {
    const failures: unknown[] = []
    let n = 0
    for (const flagOn of [null, false, true] as const) {
      for (const loaded of [false, true]) {
        for (const [rk, rec] of Object.entries(RECORDS)) {
          for (const [ck, created] of Object.entries(CREATED)) {
            for (const held of [null, ...DATA_KEYS]) {
              const input: EligibilityInput = { flagOn, profileLoaded: loaded, record: rec, accountCreatedAt: created, openAccounts: 0, incomeSources: 0, incomeEvents: 0, expenses: 0, plans: 0, others: 0 }
              if (held) input[held] = 1
              const want = oracleState(flagOn, loaded, rec, created, held ? 1 : 0)
              const got = onboardingState(input)
              n++
              if (got !== want) failures.push({ flagOn, loaded, record: rk, created: ck, held, want, got })
            }
          }
        }
      }
    }
    report('eligibility', failures)
    expect(n).toBe(3 * 2 * Object.keys(RECORDS).length * Object.keys(CREATED).length * 7)
    expect(failures).toEqual([])
  })

  it('pinned edges', () => {
    const base: EligibilityInput = { flagOn: true, profileLoaded: true, record: undefined, accountCreatedAt: CREATED.after, openAccounts: 0, incomeSources: 0, incomeEvents: 0, expenses: 0, plans: 0, others: 0 }
    expect(onboardingState({ ...base, accountCreatedAt: CREATED.exactly })).toBe('new')
    // 01:00 at +02:00 is 23:00Z on the 28th: before the rollout.
    expect(onboardingState({ ...base, accountCreatedAt: CREATED.offsetBeforeInUtc })).toBe('hidden')
    // An empty-string doneAt reads as not done, so the record resumes.
    expect(onboardingState({ ...base, record: RECORDS.emptyDoneAt })).toBe('resume')
    // A started record resumes even for an account that holds data and predates the rollout.
    expect(onboardingState({ ...base, record: RECORDS.started, accountCreatedAt: CREATED.before, expenses: 5 })).toBe('resume')
    // Done or skipped wins even before the flag or first sync resolves.
    expect(onboardingState({ ...base, flagOn: null, profileLoaded: false, record: RECORDS.done })).toBe('hidden')
    // Negative counts (never written, but not guarded) can cancel a positive one.
    expect(onboardingState({ ...base, expenses: 1, others: -1 })).toBe('new')
  })
})

// ---- steps and resume

/** Transcribed from OnboardingJourney.tsx:34-35 (not exported). */
function MIRROR_resumeKey(native: boolean, step: number | undefined): StepKey {
  const steps = visibleSteps(native)
  const stored = STEPS[Math.min(step ?? 0, STEPS.length - 1)]
  return steps.includes(stored) ? stored : (steps.find((s) => STEPS.indexOf(s) > STEPS.indexOf(stored)) ?? steps[steps.length - 1])
}

describe('QA W1 steps and resume', () => {
  it('visibleSteps: six in the apps, five on the web without automate, order kept', () => {
    expect(visibleSteps(true)).toEqual(['about', 'goals', 'accounts', 'income', 'automate', 'budget'])
    expect(visibleSteps(false)).toEqual(['about', 'goals', 'accounts', 'income', 'budget'])
    expect(visibleSteps(true)).not.toBe(STEPS)
  })

  it('resume maps every stored step on both platforms; a native-saved automate resumes at budget on the web', () => {
    const table: Record<string, [StepKey, StepKey]> = {}
    for (const step of [undefined, -1, 0, 1, 2, 3, 4, 5, 6, 99, NaN, 2.5]) {
      const native = MIRROR_resumeKey(true, step)
      const web = MIRROR_resumeKey(false, step)
      expect(visibleSteps(true)).toContain(native)
      expect(visibleSteps(false)).toContain(web)
      table[String(step)] = [native, web]
    }
    expect(table).toEqual({
      undefined: ['about', 'about'],
      // STEPS[-1], STEPS[NaN] and STEPS[2.5] are undefined, and indexOf(undefined) is -1: they restart at step 1.
      '-1': ['about', 'about'],
      0: ['about', 'about'],
      1: ['goals', 'goals'],
      2: ['accounts', 'accounts'],
      3: ['income', 'income'],
      4: ['automate', 'budget'],
      5: ['budget', 'budget'],
      6: ['budget', 'budget'],
      99: ['budget', 'budget'],
      NaN: ['about', 'about'],
      '2.5': ['about', 'about'],
    })
  })
})

// ---- goals: all 16 subsets and every three-pick order

const GOALS: OnboardingGoal[] = ['see', 'runout', 'save', 'debt', 'budget']
const ORACLE_PRIORITY: Record<OnboardingGoal, string[]> = { see: [], runout: ['safety'], save: ['goals'], debt: ['debt'], budget: [] }
const pickAll = (seq: readonly OnboardingGoal[]) => seq.reduce<OnboardingGoal[]>((acc, g) => toggleGoal(acc, g), [])

describe('QA W1 goals', () => {
  const subsets: OnboardingGoal[][] = [[], ...GOALS.map((g) => [g]), ...GOALS.flatMap((a, i) => GOALS.slice(i + 1).map((b) => [a, b]))]

  it('there are 16 selectable sets: empty, 5 singles, 10 pairs', () => {
    expect(MAX_GOALS).toBe(2)
    expect(subsets).toHaveLength(16)
  })

  it('every set is reachable in both orders, and its priorities are the union of each goal (no duplicates)', () => {
    for (const set of subsets) {
      for (const order of set.length === 2 ? [set, [set[1], set[0]]] : [set]) {
        const got = pickAll(order)
        expect(got, order.join('+')).toEqual(order)
        const want = [...new Set(order.flatMap((g) => ORACLE_PRIORITY[g]))]
        expect(prioritiesFor(got), order.join('+')).toEqual(want)
      }
    }
    expect(prioritiesFor(['see', 'budget'])).toEqual([])
    expect(prioritiesFor(['runout', 'save'])).toEqual(['safety', 'goals'])
  })

  it('a third pick evicts the oldest, for all 60 ordered three-picks; a re-tap drops only that goal', () => {
    for (const a of GOALS) for (const b of GOALS) for (const c of GOALS) {
      if (a === b || b === c || a === c) continue
      expect(pickAll([a, b, c]), `${a},${b},${c}`).toEqual([b, c])
      expect(pickAll([a, b, c, a]), `${a},${b},${c},${a}`).toEqual([c, a])
      expect(pickAll([a, b, b]), `${a},${b},${b}`).toEqual([a])
      expect(pickAll([a, b, a, c]), `${a},${b},${a},${c}`).toEqual([b, c])
    }
  })

  it('toggling never mutates its input and never holds more than two or a duplicate', () => {
    const start: readonly OnboardingGoal[] = Object.freeze(['see', 'debt'])
    for (const g of GOALS) {
      const out = toggleGoal(start, g)
      expect(start).toEqual(['see', 'debt'])
      expect(out.length).toBeLessThanOrEqual(2)
      expect(new Set(out).size).toBe(out.length)
    }
  })
})

// ---- name rules

/** Transcribed from StepAbout.tsx:18,31,36 (not exported): prefill blanking and the Continue gate. */
const MIRROR_DEFAULT_NAMES = new Set(['', 'user', 'local'])
const MIRROR_prefill = (stored: string | undefined) => (MIRROR_DEFAULT_NAMES.has((stored ?? '').trim().toLowerCase()) ? '' : (stored ?? ''))
const MIRROR_canGo = (typed: string) => typed.trim().length > 0
/** The input's maxLength=40 (StepAbout.tsx:62) is the HTML attribute, which counts UTF-16 code units. */
const MIRROR_maxLength = (typed: string) => typed.slice(0, 40)
const graphemes = (s: string) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].length

describe('QA W1 name rules', () => {
  it('prefill blanks only the placeholder names, in any case and padding', () => {
    for (const s of [undefined, '', '   ', 'user', 'USER', 'User', ' user ', 'local', 'LOCAL', '\tLocal\n']) expect(MIRROR_prefill(s), JSON.stringify(s)).toBe('')
    for (const s of ['Mona', 'users', 'localhost', 'u ser', 'منى', '😀']) expect(MIRROR_prefill(s), s).toBe(s)
  })

  it('Continue needs a non-blank trimmed name; "user" and "local" typed by hand are accepted', () => {
    for (const s of ['', ' ', '\t\n', ' ', '　']) expect(MIRROR_canGo(s), JSON.stringify(s)).toBe(false)
    for (const s of ['user', 'LOCAL', 'a', ' x ', 'منى', '😀']) expect(MIRROR_canGo(s), s).toBe(true)
    // Zero-width space is not whitespace for String.trim, so a name of only U+200B passes the gate.
    expect(MIRROR_canGo('​')).toBe(true)
  })

  it('length: 40 kept, 41 cut to 40; Arabic counts one unit per letter', () => {
    expect(MIRROR_maxLength('a'.repeat(40))).toHaveLength(40)
    expect(MIRROR_maxLength('a'.repeat(41))).toHaveLength(40)
    const arabic = 'محمد'.repeat(10)
    expect(arabic).toHaveLength(40)
    expect(MIRROR_maxLength(arabic + 'ب')).toBe(arabic)
  })

  it('emoji: the 40 limit counts code units, not graphemes (hypothesis in onboarding.md §5, needs-runtime in a browser)', () => {
    const smile = '😀'.repeat(21)
    expect(graphemes(smile)).toBe(21)
    expect(graphemes(MIRROR_maxLength(smile))).toBe(20)
    const family = '👨‍👩‍👧'.repeat(6) // 8 code units each, 48 in all
    expect(family).toHaveLength(48)
    const cut = MIRROR_maxLength(family)
    expect(graphemes(cut)).toBe(5)
    // The fifth family is complete (40 = 5 x 8), so no broken glyph at this length; one more unit and it would split.
    expect(cut.endsWith('👧')).toBe(true)
    const odd = 'a' + '👨‍👩‍👧'.repeat(5) // 41 units: the last family loses its final surrogate
    const oddCut = MIRROR_maxLength(odd)
    expect(oddCut).toHaveLength(40)
    expect(oddCut.endsWith('👧')).toBe(false)
  })
})
