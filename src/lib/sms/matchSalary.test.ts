import { describe, it, expect } from 'vitest'
import { matchSalary } from './matchSalary'
import { createSmsExpense, type SmsRowData } from './createSmsExpense'
import { DEFAULT_MARKET_RATES } from '@/lib/store/defaultFinanceData'

/**
 * The salary matcher reads two tables: `income_sources` (the templates) and
 * `income_events` (which paydays are already settled). This fakes just those two
 * chains — `.select().eq().eq().is()` and `.select().eq().eq().is().in()`.
 */
type SalaryRow = Record<string, unknown>

function fakeService(sources: SalaryRow[], filledOccurrences: Array<string | SalaryRow> = [], prefs: SalaryRow | null = null) {
  const chain = (result: unknown) => {
    const self: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'is', 'in']) {
      self[m] = () => (m === 'is' || m === 'in' ? Object.assign(Promise.resolve(result), self) : self)
    }
    // `.is(...)` ends the sources query; `.in(...)` ends the events query. Both must also
    // stay chainable, hence the Promise/self merge above.
    self.is = () => Object.assign(Promise.resolve(result), self)
    self.in = () => Promise.resolve(result)
    return self
  }
  return {
    from(table: string) {
      if (table === 'user_settings') return { select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: prefs }) }) }) }
      return table === 'income_sources'
        ? chain({ data: sources })
        : chain({ data: filledOccurrences.map((d) => (typeof d === 'string' ? { occurrence_date: d } : d)) })
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

/** Bi-weekly on the 5th and 20th, EGP — the shape a Deel-style salary is declared with. */
const BIWEEKLY = {
  id: 'src-bi',
  amount: 70000,
  currency: 'EGP',
  recurring_frequency: 'biweekly',
  day_of_month: 5,
  payday_days: [5, 20],
  payday_drift_days: null,
  effective_start: '2026-01-01',
  effective_end: null,
}

/** Monthly on the 30th — the fixture that makes a month-crossing snap unambiguous. */
const MONTHLY_30 = { ...BIWEEKLY, id: 'src-mo30', recurring_frequency: 'monthly', payday_days: null, day_of_month: 30 }
/** Monthly on the 25th; 2026-07-25 is a Saturday, so the payday shifts back to Fri the 24th. */
const MONTHLY_25 = { ...BIWEEKLY, id: 'src-mo25', recurring_frequency: 'monthly', payday_days: null, day_of_month: 25 }
const WEEKLY = { ...BIWEEKLY, id: 'src-wk', recurring_frequency: 'weekly', payday_days: [4, 11, 18, 25], day_of_month: 4 }

const call = (sources: SalaryRow[], day: string, over: Partial<{ amount: number; currency: string }> = {}, filled: Array<string | SalaryRow> = [], prefs: SalaryRow | null = null) =>
  matchSalary(fakeService(sources, filled, prefs), {
    userId: 'u1',
    amount: over.amount ?? 70000,
    currency: over.currency ?? 'EGP',
    day,
    exchangeRates: DEFAULT_MARKET_RATES,
  })

describe('matchSalary — payday snapping', () => {
  it('stamps the exact payday when the paycheck lands on time', async () => {
    await expect(call([BIWEEKLY], '2026-07-20')).resolves.toEqual({
      outcome: 'matched',
      sourceId: 'src-bi',
      occurrenceDate: '2026-07-20',
    })
  })

  it('snaps a paycheck banked 3 days late back onto its own payday', async () => {
    // The Deel case: earned on the 20th, the wire clears on the 23rd. Without the stamp
    // buildOccurrences pairs positionally and this fills the WRONG payday.
    await expect(call([BIWEEKLY], '2026-07-23')).resolves.toEqual({
      outcome: 'matched',
      sourceId: 'src-bi',
      occurrenceDate: '2026-07-20',
    })
  })

  it('snaps backwards across a month boundary', async () => {
    // A 30 Jul payday banked on 2 Aug. August's own schedule does not contain 30 Jul, so a
    // "this month's paydays" search would never find it and the credit would land unlinked.
    await expect(call([MONTHLY_30], '2026-08-02')).resolves.toEqual({
      outcome: 'matched',
      sourceId: 'src-mo30',
      occurrenceDate: '2026-07-30',
    })
  })

  it('still links, but asks first, when no payday is within the window', async () => {
    // 8 days past the 20th and 8 short of Aug 5: outside ±7 either way. Never silently
    // dropped to an unlinked credit — the user gets the existing confirm push.
    await expect(call([BIWEEKLY], '2026-07-28')).resolves.toEqual({
      outcome: 'confirm',
      sourceId: 'src-bi',
      occurrenceDate: null,
    })
  })

  it('halves the window for weekly paydays so the nearest one is never a coin flip', async () => {
    // Weekly paydays sit 7 days apart, so a ±7 window would reach two of them at once and
    // "nearest" would be decided by a day. The cap is 3.
    // 15 Jul → the 18th is a Saturday, paid Fri the 17th, 2 days away (Sat+Sun weekend).
    const satSun = { week_start_day: 0, timezone: 'UTC' }
    await expect(call([WEEKLY], '2026-07-15', {}, [], satSun)).resolves.toMatchObject({ occurrenceDate: '2026-07-17' })
    // 28 Jul sits 4 days from the 24th and 7 from Aug 4 — a ±7 window would claim both.
    await expect(call([WEEKLY], '2026-07-28', {}, [], satSun)).resolves.toEqual({
      outcome: 'confirm',
      sourceId: 'src-wk',
      occurrenceDate: null,
    })
  })

  it('leaves the credit unlinked when the payday it would fill is already settled', async () => {
    // A second paycheck-sized credit the day after that payday was settled is a bonus or a
    // correction — not the same paycheck arriving twice, and never an overwrite.
    await expect(call([BIWEEKLY], '2026-07-21', {}, ['2026-07-20'])).resolves.toEqual({ outcome: 'create' })
  })
})

describe('matchSalary — amount and currency', () => {
  it('asks rather than auto-links when the amount is off by more than 2%', async () => {
    const r = await call([BIWEEKLY], '2026-07-20', { amount: 75000 })
    expect(r).toEqual({ outcome: 'confirm', sourceId: 'src-bi', occurrenceDate: '2026-07-20' })
  })

  it('ignores a credit outside the confirm tolerance entirely', async () => {
    await expect(call([BIWEEKLY], '2026-07-20', { amount: 5000 })).resolves.toEqual({ outcome: 'create' })
  })

  it('reaches a cross-currency salary, but only ever as confirm', async () => {
    // 70,000 EGP ≈ 1,318 USD at the shipped rate. An FX move and a raise look identical
    // once converted, so this can never auto-link.
    const r = await call([BIWEEKLY], '2026-07-20', { amount: 1318, currency: 'USD' })
    expect(r).toEqual({ outcome: 'confirm', sourceId: 'src-bi', occurrenceDate: '2026-07-20' })
  })

  it('matches nothing when the source has ended', async () => {
    const ended = { ...BIWEEKLY, effective_end: '2026-06-30' }
    await expect(call([ended], '2026-07-20')).resolves.toEqual({ outcome: 'create' })
  })

  it('returns create when the user declared no salary', async () => {
    await expect(call([], '2026-07-20')).resolves.toEqual({ outcome: 'create' })
  })

  it('breaks an amount tie on which payday sits nearer the credit', async () => {
    // Both salaries are 70,000 EGP and both schedules reach 21 Jul: the monthly one pays the
    // 24th (3 days out), the bi-weekly one paid the 20th (1 day out). Listing the monthly
    // first proves array order is not what decides it.
    const r = await call([MONTHLY_25, BIWEEKLY], '2026-07-21')
    expect(r).toMatchObject({ sourceId: 'src-bi', occurrenceDate: '2026-07-20' })
  })

  it('stamps the payday on the weekend the user lives by (MON-3)', async () => {
    // 2026-07-24 is a Friday: a working day for Sat+Sun users, weekend for a Fri+Sat (Egypt) user.
    const MONTHLY_24 = { ...MONTHLY_25, id: 'src-mo24', day_of_month: 24 }
    const satSun = { week_start_day: 0, timezone: 'UTC' }
    await expect(call([MONTHLY_24], '2026-07-24', {}, [], satSun)).resolves.toMatchObject({ occurrenceDate: '2026-07-24' })
    const egypt = { week_start_day: 6, timezone: 'Africa/Cairo' }
    await expect(call([MONTHLY_24], '2026-07-23', {}, [], egypt)).resolves.toMatchObject({ occurrenceDate: '2026-07-23' })
  })

  it('a user with no stored timezone or week start gets the Cairo weekend, the same as the app (REG-2 / TZL-1)', async () => {
    const MONTHLY_24 = { ...MONTHLY_25, id: 'src-mo24', day_of_month: 24 }
    const egypt = { week_start_day: 6, timezone: 'Africa/Cairo' }
    const noPrefs = [null, { week_start_day: null, timezone: null }, { week_start_day: null, timezone: 'not/a-zone' }]
    for (const prefs of noPrefs) {
      await expect(call([MONTHLY_24], '2026-07-23', {}, [], prefs)).resolves.toEqual(await call([MONTHLY_24], '2026-07-23', {}, [], egypt))
      await expect(call([MONTHLY_24], '2026-07-23', {}, [], prefs)).resolves.toMatchObject({ occurrenceDate: '2026-07-23' })
    }
  })

  it('falls back to a source with no nearby payday over none at all', async () => {
    // 30-of-the-month salary, credit on the 21st: no payday within ±7, but the amount is
    // exact — link it and ask, rather than losing the association entirely.
    await expect(call([MONTHLY_30], '2026-07-21')).resolves.toEqual({
      outcome: 'confirm',
      sourceId: 'src-mo30',
      occurrenceDate: null,
    })
  })
})

describe('matchSalary — evidence, not amount alone', () => {
  const withBody = (body: string, counterparty: string | null = null) =>
    matchSalary(fakeService([BIWEEKLY]), {
      userId: 'u1', amount: 70000, currency: 'EGP', day: '2026-07-20', exchangeRates: DEFAULT_MARKET_RATES, body, counterparty,
    })

  it('does not auto-link a friend sending the exact salary by IPN; asks instead', async () => {
    await expect(withBody('IPN: You received EGP 70,000.00 from AHMED MOHAMED ALI via InstaPay on 20/07')).resolves.toEqual({
      outcome: 'confirm', sourceId: 'src-bi', occurrenceDate: '2026-07-20',
    })
  })

  it('auto-links a real salary arriving as an instant transfer from the employer', async () => {
    await expect(withBody('IPN: You received EGP 70,000.00 from ACME TECHNOLOGIES LLC via InstaPay - Salary')).resolves.toMatchObject({ outcome: 'matched' })
  })

  it('auto-links Arabic salary wording', async () => {
    await expect(withBody('تم إضافة مبلغ 70,000.00 جم إلى حسابك - راتب شهر يوليو')).resolves.toMatchObject({ outcome: 'matched' })
  })
})

// QA-49: a payday the user marked received by hand (the real persisted shape: template + occurrence, sms_log_id null).
describe('matchSalary — a payday already marked received by hand', () => {
  const manual = { id: 'ev-hand', occurrence_date: '2026-07-20', sms_log_id: null, currency: 'EGP' }
  const SALARY_BODY = 'Your account was credited with EGP 70,000.00 salary from ACME TECHNOLOGIES LTD'
  const callWith = (amount: number, filled: SalaryRow[]) =>
    matchSalary(fakeService([BIWEEKLY], filled), { userId: 'u1', amount, currency: 'EGP', day: '2026-07-20', exchangeRates: DEFAULT_MARKET_RATES, body: SALARY_BODY, counterparty: 'ACME TECHNOLOGIES LTD' })

  it('the salary SMS of the same amount takes over the hand-marked event instead of a second income', async () => {
    await expect(callWith(70000, [manual])).resolves.toEqual({ outcome: 'adopt', sourceId: 'src-bi', occurrenceDate: '2026-07-20', eventId: 'ev-hand' })
  })

  it('an amount 2-15 % off asks first, naming the event it would replace', async () => {
    await expect(callWith(75000, [manual])).resolves.toEqual({ outcome: 'confirm', sourceId: 'src-bi', occurrenceDate: '2026-07-20', eventId: 'ev-hand' })
  })

  it('a payday held by an SMS-linked event still books the new credit apart', async () => {
    await expect(callWith(70000, [{ ...manual, sms_log_id: 'log-1' }])).resolves.toEqual({ outcome: 'create' })
  })
})

describe('createSmsExpense — adopting a hand-marked payday (QA-49)', () => {
  it('updates that event with the bank amount and the SMS link instead of inserting a second income', async () => {
    const updates: Array<{ patch: Record<string, unknown>; filters: Array<[string, unknown]> }> = []
    let inserts = 0
    const svc = {
      from: (table: string) => {
        const filters: Array<[string, unknown]> = []
        let patch: Record<string, unknown> | null = null
        const c: Record<string, unknown> = {}
        for (const m of ['select', 'neq', 'in', 'not', 'gte', 'lte', 'order', 'limit', 'ilike']) c[m] = () => c
        c.eq = (k: string, v: unknown) => { filters.push([k, v]); return c }
        c.is = (k: string, v: unknown) => { filters.push([`is:${k}`, v]); return c }
        c.update = (p: Record<string, unknown>) => { patch = p; return c }
        c.insert = () => { inserts++; return c }
        c.maybeSingle = async () => {
          if (table === 'income_events' && patch) { updates.push({ patch, filters }); return { data: { id: 'ev-hand' }, error: null } }
          return { data: null, error: null }
        }
        c.single = async () => ({ data: null, error: null })
        c.then = (r: (v: unknown) => unknown) => r({ data: [], error: null })
        return c
      },
    } as unknown as Parameters<typeof createSmsExpense>[0]
    const res = await createSmsExpense(svc, {
      userId: 'u1', amount: 70500, currency: 'EGP', day: '2026-07-20', kind: 'income', cleanTitle: null, merchantNormalized: null,
      merchant: null, bankName: null, categoryHint: null, source: 'sms', rawBody: 'credited EGP 70,500.00 salary', last4: null, counterpartyLast4: null,
      receivedAtIso: '2026-07-20T09:00:00Z', logId: 'log-1', templateId: 'src-bi', occurrenceDate: '2026-07-20', adoptEventId: 'ev-hand',
    } as SmsRowData)
    expect(res.incomeId).toBe('ev-hand')
    expect(inserts).toBe(0)
    expect(updates[0].patch).toMatchObject({ amount: 70500, sms_log_id: 'log-1' })
    expect(updates[0].filters).toEqual(expect.arrayContaining([['id', 'ev-hand'], ['user_id', 'u1'], ['is:sms_log_id', null]]))
  })

  // BUD-122: "Won't get it" writes a missed event on the payday (template, occurrence, received_date = due day, no SMS).
  // The salary SMS that then arrives adopts that row, so the adoption must make it real money on the day it landed.
  it('a payday skipped by hand becomes received income, dated the SMS day, when its salary SMS arrives', async () => {
    const updates: Array<Record<string, unknown>> = []
    const svc = {
      from: (table: string) => {
        const c: Record<string, unknown> = {}
        let patch: Record<string, unknown> | null = null
        for (const m of ['select', 'eq', 'is', 'neq', 'in', 'not', 'gte', 'lte', 'order', 'limit', 'ilike']) c[m] = () => c
        c.update = (p: Record<string, unknown>) => { patch = p; return c }
        c.insert = () => c
        c.maybeSingle = async () => {
          if (table === 'income_events' && patch) { updates.push(patch); return { data: { id: 'ev-skip' }, error: null } }
          return { data: null, error: null }
        }
        c.single = async () => ({ data: null, error: null })
        c.then = (r: (v: unknown) => unknown) => r({ data: [], error: null })
        return c
      },
    } as unknown as Parameters<typeof createSmsExpense>[0]
    await createSmsExpense(svc, {
      userId: 'u1', amount: 70000, currency: 'EGP', day: '2026-07-24', kind: 'income', cleanTitle: null, merchantNormalized: null,
      merchant: null, bankName: null, categoryHint: null, source: 'sms', rawBody: 'credited EGP 70,000.00 salary', last4: null, counterpartyLast4: null,
      receivedAtIso: '2026-07-24T09:00:00Z', logId: 'log-2', templateId: 'src-bi', occurrenceDate: '2026-07-20', adoptEventId: 'ev-skip',
    } as SmsRowData)
    expect(updates[0]).toMatchObject({ amount: 70000, sms_log_id: 'log-2', status: 'confirmed', received_date: '2026-07-24' })
  })
})

describe('matchSalary — irregular income', () => {
  it('never matches a deposit to an irregular source\'s placeholder day', async () => {
    await expect(call([{ ...MONTHLY_30, is_irregular: true }], '2026-07-30')).resolves.toEqual({ outcome: 'create' })
  })

  it('still matches the regular salary beside an irregular one', async () => {
    await expect(call([{ ...BIWEEKLY, id: 'src-gig', is_irregular: true }, BIWEEKLY], '2026-07-20')).resolves.toMatchObject({ outcome: 'matched', sourceId: 'src-bi' })
  })
})
