import { beforeAll, describe, expect, it, vi } from 'vitest'
import { settingsFromRow } from './mappers/settingsMapper'
import { applyDelta, hasChangesSince, pullDelta, type MappedDelta } from './delta'
import { emptySnapshot, type Snapshot } from './snapshot'
import { readSyncCursor, writeSyncCursor, clearSyncCursors } from './cursor'

const exp = (id: string, updatedAt: string, amount = 10) => ({ id, updatedAt, createdAt: updatedAt, amount }) as never

function noDelta(over: Partial<MappedDelta> = {}): MappedDelta {
  const none = { upserts: [], deletedIds: [] }
  return {
    cursor: '2026-10-20T10:00:00Z', profile: null, settings: null,
    paymentMethods: none, incomeSources: none, incomeEvents: none, expenses: none, receipts: none, recurringExpenses: none,
    subscriptions: none, debts: none, debtPayments: none, recurringDebtPayments: none, savingsAccounts: none, investmentHoldings: none,
    savingsTransactions: none, recurringSavingsDeposits: none, goals: none, buddgyMemories: none, accountAdjustments: none, plannerAnswers: none,
    budgetPlans: [], deletedBudgetPlanIds: [], budgetPlanActivations: [], deletedBudgetPlanActivationIds: [], staleBefore: null,
    ...over,
  }
}

const withExpenses = (rows: unknown[]): Snapshot => ({ ...emptySnapshot(), expenses: rows as Snapshot['expenses'] })

describe('applyDelta', () => {
  it('changes nothing when nothing changed on the server', () => {
    const local = withExpenses([exp('a', '2026-10-01T00:00:00Z')])
    const out = applyDelta(local, noDelta())
    expect(out.expenses).toHaveLength(1)
    expect(out.profile).toBe(local.profile)
    expect(out.settings).toBe(local.settings)
  })

  it('adds new rows and takes the server copy when it is newer', () => {
    const local = withExpenses([exp('a', '2026-10-01T00:00:00Z', 10)])
    const out = applyDelta(local, noDelta({ expenses: { upserts: [exp('a', '2026-10-05T00:00:00Z', 99), exp('b', '2026-10-05T00:00:00Z')], deletedIds: [] } }))
    expect(out.expenses.map((e) => e.id).sort()).toEqual(['a', 'b'])
    expect(out.expenses.find((e) => e.id === 'a')).toMatchObject({ amount: 99 })
  })

  it('keeps a local edit that is newer than the server copy', () => {
    const local = withExpenses([exp('a', '2026-10-09T00:00:00Z', 55)])
    const out = applyDelta(local, noDelta({ expenses: { upserts: [exp('a', '2026-10-05T00:00:00Z', 10)], deletedIds: [] } }))
    expect(out.expenses[0]).toMatchObject({ amount: 55 })
  })

  it('removes rows another device deleted, and leaves the rest', () => {
    const local = withExpenses([exp('a', '2026-10-01T00:00:00Z'), exp('b', '2026-10-01T00:00:00Z')])
    const out = applyDelta(local, noDelta({ expenses: { upserts: [], deletedIds: ['a'] } }))
    expect(out.expenses.map((e) => e.id)).toEqual(['b'])
  })

  it('drops activations of budget plans that were deleted on the server', () => {
    const act = (id: string, planId: string) => ({ id, planId, effectiveFrom: '2026-10-01', createdAt: '2026-10-01T00:00:00Z' }) as never
    const local = { ...emptySnapshot(), budgetPlanActivations: [act('a1', 'p1'), act('a2', 'p2')] as Snapshot['budgetPlanActivations'] }
    const out = applyDelta(local, noDelta({ deletedBudgetPlanIds: ['p1'] }))
    expect(out.budgetPlanActivations.map((a) => a.id)).toEqual(['a2'])
  })

  it('drops an activation another device tombstoned (SYN9) and keeps the others', () => {
    const act = (id: string, planId: string) => ({ id, planId, effectiveFrom: '2026-10-01', createdAt: '2026-10-01T00:00:00Z' }) as never
    const local = { ...emptySnapshot(), budgetPlanActivations: [act('a1', 'p1'), act('a2', 'p1')] as Snapshot['budgetPlanActivations'] }
    const out = applyDelta(local, noDelta({ deletedBudgetPlanActivationIds: ['a1'] }))
    expect(out.budgetPlanActivations.map((a) => a.id)).toEqual(['a2'])
  })

  it('pullDelta reads the deleted activation ids from sync_pull', async () => {
    const payload = { cursor: 'c', has_profile: true, profile: null, settings: null, lists: {}, budget_plans: [], budget_plans_deleted: [], budget_categories: [], budget_subcategories: [], budget_plan_activations: [], budget_plan_activations_deleted: ['a1'] }
    const out = await pullDelta({ rpc: vi.fn().mockResolvedValue({ data: payload, error: null }) } as never, 'c0')
    expect(out?.deletedBudgetPlanActivationIds).toEqual(['a1'])
  })

  it('removes deleted budget plans and merges the live ones', () => {
    const plan = (id: string) => ({ id, updatedAt: '2026-10-01T00:00:00Z', categories: [] }) as never
    const local = { ...emptySnapshot(), budgetPlans: [plan('p1'), plan('p2')] as Snapshot['budgetPlans'] }
    const out = applyDelta(local, noDelta({ budgetPlans: [plan('p3')], deletedBudgetPlanIds: ['p1'] }))
    expect(out.budgetPlans.map((p) => p.id).sort()).toEqual(['p2', 'p3'])
  })

  it('takes the profile and currencies from the server only when the profile changed', () => {
    const local = emptySnapshot()
    const profile = { profile: { id: 'u1', name: 'Sara', createdAt: 'x' }, extras: { financialGoalsNotes: 'save', activeBudgetPlanId: 'p9', baseCurrency: 'EGP', secondaryCurrency: 'USD' } } as never
    const out = applyDelta(local, noDelta({ profile }))
    expect(out.profile.id).toBe('u1')
    expect(out.settings).toMatchObject({ baseCurrency: 'EGP', secondaryCurrency: 'USD' })
    expect(out.activeBudgetPlanId).toBe('p9')
    expect(out.financialGoalsNotes).toBe('save')
  })
})

describe('applyDelta clears', () => {
  it('takes an emptied goals note and a cleared active plan from a changed server profile', () => {
    const local = { ...emptySnapshot(), financialGoalsNotes: 'save', activeBudgetPlanId: 'p9' }
    const profile = { profile: { id: 'u1', name: 'Sara', createdAt: 'x' }, extras: { financialGoalsNotes: '', activeBudgetPlanId: null, baseCurrency: 'EGP', secondaryCurrency: null } } as never
    const out = applyDelta(local, noDelta({ profile }))
    expect(out.financialGoalsNotes).toBe('')
    expect(out.activeBudgetPlanId).toBeNull()
  })
  it('keeps both when no profile came down', () => {
    const local = { ...emptySnapshot(), financialGoalsNotes: 'save', activeBudgetPlanId: 'p9' }
    const out = applyDelta(local, noDelta())
    expect(out.financialGoalsNotes).toBe('save')
    expect(out.activeBudgetPlanId).toBe('p9')
  })
})

describe('stale cursor (full pull)', () => {
  it('drops local rows the server no longer has that predate the stale cursor, keeps newer unsynced ones', () => {
    const local = withExpenses([exp('old', '2026-06-01T00:00:00Z'), exp('kept', '2026-06-01T00:00:00Z'), exp('offline', '2026-09-01T00:00:00Z')])
    const out = applyDelta(local, noDelta({ staleBefore: '2026-08-01T00:00:00Z', expenses: { upserts: [exp('kept', '2026-06-01T00:00:00Z')], deletedIds: [] } }))
    expect(out.expenses.map((e) => e.id).sort()).toEqual(['kept', 'offline'])
  })

  it('QA-107: a delivered row edited after the stale cursor but gone from the server is dropped; an unsent one is kept', () => {
    const sent = exp('sent', '2026-09-01T00:00:00Z')
    const local = withExpenses([sent, exp('unsent', '2026-09-01T00:00:00Z')])
    const out = applyDelta(local, noDelta({ staleBefore: '2026-08-01T00:00:00Z' }), withExpenses([sent]))
    expect(out.expenses.map((e) => e.id)).toEqual(['unsent'])
  })

  it('QA-107: the built-in Cash method, which is never sent, survives a stale-cursor full pull', () => {
    const cash = { id: 'pm_default_cash', name: 'Cash', type: 'cash', isDefault: true, updatedAt: '2026-09-01T00:00:00Z' }
    const local = { ...emptySnapshot(), paymentMethods: [cash] } as unknown as Snapshot
    const out = applyDelta(local, noDelta({ staleBefore: '2026-08-01T00:00:00Z' }), local)
    expect(out.paymentMethods.map((m) => m.id)).toEqual(['pm_default_cash'])
  })

  it('compares instants not strings, and never prunes budget plans or unparseable stamps', () => {
    const local = { ...withExpenses([exp('plus', '2026-06-01T00:00:00.000+00:00'), exp('bad', 'not-a-date')]), budgetPlans: [{ id: 'p1', updatedAt: '2026-01-01T00:00:00Z' }] } as unknown as Snapshot
    const out = applyDelta(local, noDelta({ staleBefore: '2026-08-01T00:00:00Z' }))
    expect(out.expenses.map((e) => e.id)).toEqual(['bad'])
    expect(out.budgetPlans).toHaveLength(1)
  })

  it('pullDelta repeats as a full pull when the server says needs_full', async () => {
    const full = { cursor: 'c2', has_profile: true, profile: null, settings: null, lists: {}, budget_plans: [], budget_plans_deleted: [], budget_categories: [], budget_subcategories: [], budget_plan_activations: [] }
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: { needs_full: true, cursor: 'c1' }, error: null })
      .mockResolvedValueOnce({ data: full, error: null })
    const out = await pullDelta({ rpc } as never, '2026-01-01T00:00:00Z')
    expect(rpc).toHaveBeenNthCalledWith(1, 'sync_pull_v2', { p_since: '2026-01-01T00:00:00Z' })
    expect(rpc).toHaveBeenNthCalledWith(2, 'sync_pull_v2', {})
    expect(out).toMatchObject({ cursor: 'c2', staleBefore: '2026-01-01T00:00:00Z' })
  })
})

describe('sync cursor', () => {
  beforeAll(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
        key: (i: number) => [...store.keys()][i] ?? null,
        get length() { return store.size },
      },
    })
  })

  it('is kept per account and store version, and cleared as a set', () => {
    clearSyncCursors()
    expect(readSyncCursor('u1', 21)).toBeNull()
    writeSyncCursor('u1', 21, 'c1')
    writeSyncCursor('u2', 21, 'c2')
    expect(readSyncCursor('u1', 21)).toBe('c1')
    expect(readSyncCursor('u1', 22)).toBeNull()
    clearSyncCursors()
    expect(readSyncCursor('u1', 21)).toBeNull()
    expect(readSyncCursor('u2', 21)).toBeNull()
  })
})

describe('hasChangesSince', () => {
  const client = (result: unknown) => ({ rpc: vi.fn().mockResolvedValue(result) }) as never
  it('is false only when the server explicitly says nothing changed', async () => {
    expect(await hasChangesSince(client({ data: false, error: null }), 'c0')).toBe(false)
  })
  it('is true when the server says something changed, answers null, or errors', async () => {
    expect(await hasChangesSince(client({ data: true, error: null }), 'c0')).toBe(true)
    expect(await hasChangesSince(client({ data: null, error: null }), 'c0')).toBe(true)
    expect(await hasChangesSince(client({ data: false, error: { message: 'down' } }), 'c0')).toBe(true)
  })
  it('is true when the call throws, so the full pull stays the authority', async () => {
    expect(await hasChangesSince({ rpc: vi.fn().mockRejectedValue(new Error('offline')) } as never, 'c0')).toBe(true)
  })
})

describe('QA-19: an undelivered profile or settings edit survives a pull', () => {
  const server = { profile: { id: 'u1', name: 'Sara', createdAt: 'x', onboardingStep: 0 }, extras: { financialGoalsNotes: '', activeBudgetPlanId: null, baseCurrency: 'EGP', secondaryCurrency: null } } as never
  const delivered = { ...emptySnapshot(), profile: { id: 'u1', name: 'Sara', createdAt: 'x', onboardingStep: 0 } } as unknown as Snapshot

  it('keeps a local profile edit the server has not received when an older server profile comes down', () => {
    const local = { ...delivered, profile: { ...delivered.profile, name: 'Sara M', onboardingStep: 2 } } as unknown as Snapshot
    const out = applyDelta(local, noDelta({ profile: server }), delivered)
    expect(out.profile).toBe(local.profile)
  })

  it('still takes the server profile when this device has nothing unsent', () => {
    const out = applyDelta(delivered, noDelta({ profile: { ...(server as object), profile: { id: 'u1', name: 'Other device', createdAt: 'x' } } as never }), delivered)
    expect(out.profile.name).toBe('Other device')
  })

  it('keeps an unsent settings toggle, and takes the server settings otherwise', () => {
    const flipped = delivered.settings.theme === 'dark' ? 'light' : 'dark'
    const serverSettings = { ...delivered.settings, hideAmounts: 'from-server' } as never
    const local = { ...delivered, settings: { ...delivered.settings, theme: flipped } } as unknown as Snapshot
    expect(applyDelta(local, noDelta({ settings: serverSettings }), delivered).settings).toBe(local.settings)
    expect(applyDelta(delivered, noDelta({ settings: serverSettings }), delivered).settings).toMatchObject({ hideAmounts: 'from-server' })
  })
})

describe('a pocket balance is not taken from the server while this device holds unsent ledger rows for it', () => {
  const pocket = (over: object) => ({ id: 'p', name: 'Trip', createdAt: '2026-10-10T10:00:00.000Z', currentBalance: 500, ...over })
  const tx = (id: string, type: string, amount: number) => ({ id, accountId: 'p', type, amount, currency: 'EGP', date: '2026-10-10' })
  const snap = (accounts: object[], txs: object[]): Snapshot => ({ ...emptySnapshot(), savingsAccounts: accounts, savingsTransactions: txs } as unknown as Snapshot)
  const serverPocket = (over: object) => noDelta({ savingsAccounts: { upserts: [pocket({ updatedAt: '2026-10-10T10:00:05+00:00', ...over })] as never, deletedIds: [] } })

  it('a new pocket keeps its opening amount when the server copy was read before the opening deposit landed', () => {
    // The server stores a new pocket at 0 and the deposit row raises it (0227): between the two writes its copy reads 0.
    const local = snap([pocket({})], [tx('t1', 'deposit', 500)])
    const out = applyDelta(local, serverPocket({ currentBalance: 0 }), emptySnapshot())
    expect(out.savingsAccounts[0]).toMatchObject({ currentBalance: 500, updatedAt: '2026-10-10T10:00:05+00:00' })
  })

  it('an unsent withdrawal is not undone by a server copy that has not seen it', () => {
    const opening = tx('t1', 'deposit', 500)
    const delivered = snap([pocket({ updatedAt: '2026-10-10T09:00:00+00:00' })], [opening])
    const local = snap([pocket({ currentBalance: 300, updatedAt: '2026-10-10T10:00:00.000Z' })], [opening, tx('t2', 'withdrawal', 200)])
    const out = applyDelta(local, serverPocket({ name: 'Trip 2' }), delivered)
    expect(out.savingsAccounts[0]).toMatchObject({ currentBalance: 300, name: 'Trip 2' })
  })

  it('takes the server balance when every ledger row was delivered, and when there is no baseline to tell', () => {
    const opening = tx('t1', 'deposit', 500)
    const local = snap([pocket({})], [opening])
    expect(applyDelta(local, serverPocket({ currentBalance: 650 }), snap([pocket({})], [opening])).savingsAccounts[0].currentBalance).toBe(650)
    expect(applyDelta(local, serverPocket({ currentBalance: 650 })).savingsAccounts[0].currentBalance).toBe(650)
  })

  it('a ledger edit that moves no money does not hold the balance', () => {
    const delivered = snap([pocket({})], [tx('t1', 'deposit', 500)])
    const local = snap([pocket({})], [{ ...tx('t1', 'deposit', 500), notes: 'renamed' }])
    expect(applyDelta(local, serverPocket({ currentBalance: 650 }), delivered).savingsAccounts[0].currentBalance).toBe(650)
  })
})

describe('sign-in language on a first pull', () => {
  const row = (over: Record<string, unknown> = {}) => ({
    user_id: 'u', theme: 'light', language: 'en', enable_ai: true, ai_provider: 'gemini', month_start_day: 1, budget_entry_mode: 'amount',
    show_secondary_currency: false, show_cents_in_dashboard: true, show_all_currencies_in_forms: true, no_income_declared: false,
    two_factor_email_enabled: false, dashboard_layout: 'standard', tutorials_completed: [], tutorial_current_step: null, sms_tracking_enabled: false,
    wealth_gold_strip: 'collapsed', sub_due_reminders: true, sub_price_alerts: true, goal_progress_alerts: true, goal_alerts: true,
    privacy: {}, prompt_state: {}, timezone: null, week_start_day: null, updated_at: '2026-12-09T10:00:00Z', ...over,
  })
  const serverDelta = (over?: Record<string, unknown>) => noDelta({ settings: settingsFromRow(row(over) as never, { baseCurrency: 'EGP', secondaryCurrency: null }) })
  const local = (language: 'ar' | 'en', id = 'local'): Snapshot => {
    const e = emptySnapshot()
    return { ...e, profile: { ...e.profile, id }, settings: { ...e.settings, language } }
  }

  it('a new account keeps the language picked at sign-in over the untouched server default', () => {
    expect(applyDelta(local('ar'), serverDelta()).settings.language).toBe('ar')
  })
  it('an existing user on a new device gets the language saved on the server', () => {
    expect(applyDelta(local('en'), serverDelta({ language: 'ar' })).settings.language).toBe('ar')
    expect(applyDelta(local('ar'), serverDelta({ language: 'en', theme: 'dark' })).settings.language).toBe('en')
  })
  it('a returning device (delivered baseline) takes the server value', () => {
    const delivered = local('en', 'u')
    expect(applyDelta(local('en', 'u'), serverDelta({ language: 'ar' }), delivered).settings.language).toBe('ar')
  })
})
