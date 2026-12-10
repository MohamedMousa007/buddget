import { describe, expect, it } from 'vitest'
import { formatDuration, SLA_HOURS, slaDue, slaPill } from './sla'

const H = 3_600_000
const T0 = '2026-12-10T08:00:00.000Z'
const at = (hours: number) => Date.parse(T0) + hours * H

describe('slaDue', () => {
  it('uses the priority table (same hours as support_sla_hours in 0395)', () => {
    expect(SLA_HOURS).toEqual({ urgent: { first: 4, resolution: 24 }, high: { first: 8, resolution: 72 }, normal: { first: 24, resolution: 120 }, low: { first: 48, resolution: 240 } })
    expect(slaDue(T0, 'urgent')).toEqual({ first: new Date(at(4)).toISOString(), resolution: new Date(at(24)).toISOString() })
    expect(slaDue(T0, 'low')).toEqual({ first: new Date(at(48)).toISOString(), resolution: new Date(at(240)).toISOString() })
  })
  it('an unknown priority is treated as normal', () => {
    expect(slaDue(T0, 'weird')).toEqual(slaDue(T0, 'normal'))
  })
  it('time spent waiting on the user pushes only the resolution due', () => {
    const d = slaDue(T0, 'normal', 2 * 3600)
    expect(d.first).toBe(new Date(at(24)).toISOString())
    expect(d.resolution).toBe(new Date(at(122)).toISOString())
  })
})

describe('slaPill', () => {
  const base = { status: 'open', priority: 'normal', first_response_at: null, sla_first_response_due: new Date(at(24)).toISOString(), sla_resolution_due: new Date(at(120)).toISOString() }

  it('tracks first response until someone answers', () => {
    expect(slaPill(base, at(1))).toMatchObject({ tone: 'ok', which: 'first', msLeft: 23 * H })
  })
  it('turns amber under 25% of the window left, red once past due', () => {
    expect(slaPill(base, at(18.5))).toMatchObject({ tone: 'warn' })
    expect(slaPill(base, at(17.9))).toMatchObject({ tone: 'ok' })
    expect(slaPill(base, at(24))).toMatchObject({ tone: 'breach', msLeft: 0 })
    expect(slaPill(base, at(25))).toMatchObject({ tone: 'breach', msLeft: -H })
  })
  it('switches to the resolution clock after the first response', () => {
    expect(slaPill({ ...base, status: 'in_progress', first_response_at: new Date(at(2)).toISOString() }, at(30))).toMatchObject({ tone: 'ok', which: 'resolution' })
  })
  it('is paused while waiting on the user and absent once resolved or closed', () => {
    expect(slaPill({ ...base, status: 'pending' }, at(500))).toEqual({ tone: 'paused' })
    expect(slaPill({ ...base, status: 'resolved' }, at(500))).toEqual({ tone: 'none' })
    expect(slaPill({ ...base, status: 'closed' }, at(500))).toEqual({ tone: 'none' })
  })
  it('a ticket without due times (old staff-created rows) shows nothing', () => {
    expect(slaPill({ ...base, sla_first_response_due: null }, at(1))).toEqual({ tone: 'none' })
  })
  it('the urgent window is shorter, so amber comes sooner', () => {
    const urgent = { ...base, priority: 'urgent', sla_first_response_due: new Date(at(4)).toISOString() }
    expect(slaPill(urgent, at(3.1))).toMatchObject({ tone: 'warn' })
  })
})

describe('formatDuration', () => {
  it.each([
    [0, '0m'],
    [45 * 60_000, '45m'],
    [3 * H + 20 * 60_000, '3h 20m'],
    [5 * H, '5h'],
    [-2 * H, '2h'],
    [52 * H, '2d 4h'],
    [72 * H, '3d'],
  ])('%d ms -> %s', (ms, out) => expect(formatDuration(ms)).toBe(out))
})
