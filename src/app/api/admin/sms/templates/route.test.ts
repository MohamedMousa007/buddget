import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  guard: null as unknown,
  updates: [] as Array<{ table: string; row: Record<string, unknown> }>,
  template: { data: null as unknown, error: null as unknown },
  flagged: [{ id: 'a' }, { id: 'b' }] as unknown,
  rpc: { data: null as unknown, error: null as unknown },
  list: [] as unknown[],
  filters: [] as Array<[string, unknown[]]>,
  report: { ok: true, checked: 0, regressions: [] as unknown[] },
  cases: [{}, {}, {}] as unknown[],
  /** Rows an update's `.select()` returns; null keeps the default (the patch itself). */
  updated: null as unknown,
}))

vi.mock('@/lib/server/admin/guard', async () => {
  const actual = await vi.importActual<typeof import('@/lib/server/admin/guard')>('@/lib/server/admin/guard')
  return { ...actual, guardAdmin: async () => state.guard }
})
const stepUp = vi.hoisted(() => vi.fn())
vi.mock('@/lib/server/admin/stepUp', () => ({ STEP_UP_ERROR: 'step', stepUp }))
const invalidate = vi.hoisted(() => vi.fn())
vi.mock('@/lib/sms/curatedDbCache', () => ({ invalidateCuratedDbCache: invalidate }))
vi.mock('@/lib/sms/replayLoader', () => ({ loadReplayCases: async () => state.cases }))
vi.mock('@/lib/sms/replayHarness', () => ({ replayCandidate: () => state.report }))

import { POST } from './route'

const from = (table: string) => {
  let row: Record<string, unknown> | null = null
  const c: Record<string, unknown> = {}
  for (const m of ['eq', 'is', 'neq', 'select', 'order', 'limit']) c[m] = (...a: unknown[]) => { state.filters.push([m, a]); return c }
  c.delete = () => c
  c.update = (r: Record<string, unknown>) => { row = r; state.updates.push({ table, row: r }); return c }
  c.single = async () => state.template
  c.then = (res: (v: unknown) => unknown) =>
    Promise.resolve(table === 'sms_parse_log' ? { data: state.flagged, error: null } : { data: row ? (state.updated ?? row) : state.list, error: null }).then(res)
  return c
}

const audit = vi.fn()
const guard = (permissions: string[]) => ({ ok: true, ctx: { permissions: new Set(permissions), user: { id: 'u1' }, audit, service: { from, rpc: async () => state.rpc } } })
const post = (b: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(b) })
const healthy = { sender: 'BANK', regex_pattern: 'x', mapping_rules: {}, status: 'active', ai_enabled: true, failure_count: 0, hard_fail: false }

beforeEach(() => {
  state.guard = guard(['sms.view', 'sms.manage'])
  state.updates = []
  state.filters = []
  state.template = { data: { ...healthy }, error: null }
  state.flagged = [{ id: 'a' }, { id: 'b' }]
  state.rpc = { data: [{ template_id: 't1' }], error: null }
  state.list = []
  state.report = { ok: true, checked: 0, regressions: [] }
  state.updated = null
  invalidate.mockReset()
  audit.mockReset()
  stepUp.mockReset().mockResolvedValue(true)
})

describe('list', () => {
  it('returns the masked sample, never the stored message', async () => {
    state.list = [{ id: 't1', sender: 'BANK', template_sample: 'Instant transfer to Hassan Sample EGP 120.50 ref 9876543210', match_count: 4 }]
    const body = (await (await POST(post({ op: 'list' }))).json()) as { templates: Array<{ id: string; template_sample: string; match_count: number }> }
    expect(body.templates[0]).toMatchObject({ id: 't1', match_count: 4 })
    expect(body.templates[0]!.template_sample).not.toContain('Hassan')
    expect(body.templates[0]!.template_sample).not.toContain('9876543210')
    expect(body.templates[0]!.template_sample).toContain('Instant transfer')
  })
})

describe('kill', () => {
  it('switches the template off, flags its rows and reports the count', async () => {
    const res = await POST(post({ op: 'kill', id: 't1' }))
    expect(await res.json()).toEqual({ ok: true, flagged: 2 })
    expect(state.updates[0]).toMatchObject({ table: 'sms_tracking_templates_ai', row: { ai_enabled: false, tier: 'template', promoted_at: null, auto_promoted: false } })
    expect(state.updates[1]!.row).toHaveProperty('template_revoked_at')
    expect(invalidate).toHaveBeenCalled()
    expect(audit).toHaveBeenCalledWith('sms.template_kill', expect.objectContaining({ summary: 'Switched off SMS template', metadata: { flagged: 2 } }))
  })
  it('is forbidden without sms.manage', async () => {
    state.guard = guard(['sms.view'])
    const res = await POST(post({ op: 'kill', id: 't1' }))
    expect(res.status).toBe(403)
    expect(state.updates).toHaveLength(0)
  })
})

describe('demote', () => {
  it('flags rows and busts the cache', async () => {
    const res = await POST(post({ op: 'demote', id: 't1' }))
    expect(await res.json()).toEqual({ ok: true, flagged: 2 })
    expect(invalidate).toHaveBeenCalled()
  })
})

describe('update', () => {
  it('flags rows when switching the bypass off', async () => {
    state.template = { data: { id: 't1' }, error: null }
    const body = await (await POST(post({ op: 'update', id: 't1', patch: { ai_enabled: false } }))).json()
    expect(body.flagged).toBe(2)
  })
})

describe('promote', () => {
  it('is refused when the template is on neither eligibility list', async () => {
    state.rpc = { data: [{ template_id: 'other' }], error: null }
    const res = await POST(post({ op: 'promote', id: 't1' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('Not promotable')
    expect(state.updates).toHaveLength(0)
  })
  it('is refused when the replay reports a regression', async () => {
    state.report = { ok: false, checked: 3, regressions: [{}] }
    const res = await POST(post({ op: 'promote', id: 't1' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('1 regression')
    expect(state.updates).toHaveLength(0)
  })
  it('is refused when the template has failures', async () => {
    state.template = { data: { ...healthy, failure_count: 2 }, error: null }
    const res = await POST(post({ op: 'promote', id: 't1' }))
    expect(res.status).toBe(400)
    expect(state.updates).toHaveLength(0)
  })
  it('promotes a clean template', async () => {
    const body = await (await POST(post({ op: 'promote', id: 't1' }))).json()
    expect(body).toEqual({ ok: true, replayChecked: 3 })
    expect(state.updates[0]!.row).toMatchObject({ tier: 'curated_db' })
    expect(invalidate).toHaveBeenCalled()
  })
})

describe('candidates', () => {
  it('returns the RPC rows', async () => {
    state.rpc = { data: [{ template_id: 't1', sender: 'BANK', match_count: 20, unique_user_count: 1, age_days: 30 }], error: null }
    const body = await (await POST(post({ op: 'candidates' }))).json()
    expect(body.candidates).toHaveLength(1)
  })
  it('fails cleanly on RPC error', async () => {
    state.rpc = { data: null, error: { message: 'x' } }
    expect((await POST(post({ op: 'candidates' }))).status).toBe(500)
  })
})

describe('bulk_toggle (N11b)', () => {
  it('needs a step-up and changes nothing without one', async () => {
    stepUp.mockResolvedValue(false)
    expect((await POST(post({ op: 'bulk_toggle', patch: { ai_enabled: false } }))).status).toBe(401)
    expect(state.updates).toHaveLength(0)
    expect(audit).not.toHaveBeenCalled()
  })
  it('records the affected count in the audit row', async () => {
    state.list = [{ id: 'a' }, { id: 'b' }]
    await POST(post({ op: 'bulk_toggle', patch: { ai_enabled: false } }))
    expect(audit).toHaveBeenCalledWith('sms.template_bulk_toggle', expect.objectContaining({ metadata: expect.objectContaining({ count: expect.any(Number) }) }))
  })
  it('enabling touches only active templates and busts the cache', async () => {
    await POST(post({ op: 'bulk_toggle', patch: { ai_enabled: true } }))
    expect(state.filters).toContainEqual(['eq', ['status', 'active']])
    expect(invalidate).toHaveBeenCalled()
  })
  it('disabling still reaches every row', async () => {
    await POST(post({ op: 'bulk_toggle', patch: { ai_enabled: false } }))
    expect(state.filters.some(([m, a]) => m === 'eq' && a[0] === 'status')).toBe(false)
    expect(invalidate).toHaveBeenCalled()
  })
})

describe('delete (N11b)', () => {
  it('busts the curated cache', async () => {
    await POST(post({ op: 'delete', id: 't1' }))
    expect(invalidate).toHaveBeenCalled()
  })
})

describe('retire and release (BUD-133)', () => {
  const quarantined = { status: 'quarantined', tier: 'template', prev_tier: 'curated_db', quarantined_at: '2026-08-05T14:58:05Z', failure_count: 5, hard_fail: true }
  beforeEach(() => {
    state.template = { data: { ...quarantined }, error: null }
    state.updated = [{ id: 't1' }]
  })

  it('retire leaves the row a shadow disagreement leaves, keeping it, and audits it', async () => {
    const res = await POST(post({ op: 'retire', id: 't1', code: '123456' }))
    expect(res.status).toBe(200)
    expect(state.updates).toHaveLength(1)
    const row = state.updates[0]!.row
    expect(row).toEqual({ status: 'retired', retired_at: expect.any(String), ai_enabled: false, updated_at: row.retired_at })
    expect(state.filters).toContainEqual(['eq', ['status', 'quarantined']])
    expect(invalidate).toHaveBeenCalled()
    expect(audit).toHaveBeenCalledWith('sms.template_retire', expect.objectContaining({ targetType: 'sms_template', targetId: 't1', metadata: expect.objectContaining({ failureCount: 5, hardFail: true, status: 'retired' }) }))
  })

  it('release leaves the row a shadow exoneration leaves: previous tier back, counters cleared', async () => {
    const res = await POST(post({ op: 'release', id: 't1', code: '123456' }))
    expect(res.status).toBe(200)
    const row = state.updates[0]!.row
    expect(row).toEqual({ status: 'active', tier: 'curated_db', prev_tier: null, shadow_agreements: 0, failure_count: 0, hard_fail: false, quarantined_at: null, updated_at: expect.any(String) })
    expect(audit).toHaveBeenCalledWith('sms.template_release', expect.objectContaining({ metadata: expect.objectContaining({ tier: 'curated_db', status: 'active' }) }))
  })

  it('release keeps the current tier when none was remembered', async () => {
    state.template = { data: { ...quarantined, prev_tier: null, quarantined_at: null, failure_count: 0, hard_fail: false }, error: null }
    await POST(post({ op: 'release', id: 't1', code: '123456' }))
    expect(state.updates[0]!.row).toMatchObject({ tier: 'template', status: 'active' })
  })

  it.each(['active', 'retired', 'exported'])('refuses a %s template and asks for no step-up', async (status) => {
    state.template = { data: { ...quarantined, status }, error: null }
    for (const op of ['retire', 'release']) {
      const res = await POST(post({ op, id: 't1' }))
      expect(res.status).toBe(400)
    }
    expect(stepUp).not.toHaveBeenCalled()
    expect(state.updates).toHaveLength(0)
    expect(audit).not.toHaveBeenCalled()
  })

  it('needs a step-up and changes nothing without one', async () => {
    stepUp.mockResolvedValue(false)
    expect((await POST(post({ op: 'retire', id: 't1' }))).status).toBe(401)
    expect((await POST(post({ op: 'release', id: 't1' }))).status).toBe(401)
    expect(state.updates).toHaveLength(0)
    expect(audit).not.toHaveBeenCalled()
  })

  it('is forbidden without sms.manage', async () => {
    state.guard = guard(['sms.view'])
    expect((await POST(post({ op: 'release', id: 't1' }))).status).toBe(403)
    expect(state.updates).toHaveLength(0)
  })

  it('reports a conflict when a shadow verdict got there first', async () => {
    state.updated = []
    const res = await POST(post({ op: 'retire', id: 't1', code: '123456' }))
    expect(res.status).toBe(409)
    expect(audit).not.toHaveBeenCalled()
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('returns 404 for an unknown template', async () => {
    state.template = { data: null, error: { code: 'PGRST116' } }
    expect((await POST(post({ op: 'retire', id: 'nope' }))).status).toBe(404)
  })
})

describe('retire and release: failure paths (BUD-133)', () => {
  const quarantined = { status: 'quarantined', tier: 'template', prev_tier: 'curated_db', quarantined_at: null, failure_count: 0, hard_fail: false }
  beforeEach(() => {
    state.template = { data: { ...quarantined }, error: null }
    state.updated = [{ id: 't1' }]
  })

  it('a failed database write answers 500 and neither busts the cache nor audits', async () => {
    const fromWithError = (table: string) => {
      const c = from(table) as Record<string, unknown>
      c.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: null, error: { message: 'boom' } }).then(res)
      return c
    }
    state.guard = { ok: true, ctx: { permissions: new Set(['sms.view', 'sms.manage']), user: { id: 'u1' }, audit, service: { from: fromWithError, rpc: async () => state.rpc } } }
    for (const [op, msg] of [['retire', 'Retire failed.'], ['release', 'Release failed.']]) {
      const res = await POST(post({ op, id: 't1', code: '123456' }))
      expect(res.status).toBe(500)
      expect((await res.json()).error).toBe(msg)
    }
    expect(invalidate).not.toHaveBeenCalled()
    expect(audit).not.toHaveBeenCalled()
  })

  it('without a template id, reads nothing, asks for no step-up and changes nothing', async () => {
    for (const op of ['retire', 'release']) expect((await POST(post({ op }))).status).toBe(400)
    expect(state.filters).toEqual([])
    expect(stepUp).not.toHaveBeenCalled()
    expect(state.updates).toHaveLength(0)
  })

  it('a quarantine with no date or failures recorded can still be released, and the audit row says so', async () => {
    await POST(post({ op: 'release', id: 't1', code: '123456' }))
    expect(audit).toHaveBeenCalledWith('sms.template_release', expect.objectContaining({ metadata: expect.objectContaining({ quarantinedAt: null, failureCount: 0, hardFail: false }) }))
  })

  it('returns the new row so the panel can show it without a reload', async () => {
    const body = await (await POST(post({ op: 'retire', id: 't1', code: '123456' }))).json()
    expect(body).toEqual({ ok: true, template: { status: 'retired', retired_at: expect.any(String), ai_enabled: false, updated_at: expect.any(String) } })
  })
})
