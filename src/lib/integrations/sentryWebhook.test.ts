import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { frameLine, freshHook, fromProduction, parseCrashEvent, validSignature } from './sentryWebhook'

describe('validSignature', () => {
  const raw = '{"a":1}'
  const sig = createHmac('sha256', 'secret').update(raw).digest('hex')
  it('accepts the right signature only', () => {
    expect(validSignature(raw, sig, 'secret')).toBe(true)
    expect(validSignature(raw, sig, 'other')).toBe(false)
    expect(validSignature('{"a":2}', sig, 'secret')).toBe(false)
    expect(validSignature(raw, null, 'secret')).toBe(false)
    expect(validSignature(raw, 'zz', 'secret')).toBe(false)
  })
})

describe('parseCrashEvent', () => {
  const event = {
    title: 'TypeError: x is undefined',
    culprit: 'App.tsx',
    level: 'fatal',
    release: 'buddget@1.1.0',
    issue_id: 4521,
    web_url: 'https://sentry.io/issues/4521/',
    tags: [['platform', 'ios'], ['build', '128'], ['device_id', 'dev-1']],
    user: { id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301' },
    datetime: '2026-10-26T10:00:00Z',
    exception: { values: [{ type: 'TypeError', value: 'x is undefined', stacktrace: { frames: [{ function: 'a', filename: 'a.js', lineno: 1 }, { function: 'b', filename: 'b.js', lineno: 2 }] } }] },
  }
  it('maps an issue alert event to a crash row', () => {
    const c = parseCrashEvent({ data: { event } })
    expect(c).toMatchObject({ fingerprint: '4521', release: 'buddget@1.1.0', level: 'fatal', platform: 'ios', build: '128', deviceId: 'dev-1', userId: event.user.id, url: 'https://sentry.io/issues/4521/' })
    expect(c?.eventId).toBeNull()
    expect(parseCrashEvent({ data: { event: { ...event, event_id: 'abc' } } })?.eventId).toBe('abc')
    expect(c?.stack).toBe('TypeError: x is undefined\n  at b (b.js:2)\n  at a (a.js:1)')
  })
  it('names native-only events by their Sentry platform', () => {
    const untagged = { ...event, tags: [] }
    expect(parseCrashEvent({ data: { event: { ...untagged, platform: 'cocoa' } } })?.platform).toBe('ios')
    expect(parseCrashEvent({ data: { event: { ...untagged, platform: 'java' } } })?.platform).toBe('android')
    expect(parseCrashEvent({ data: { event: { ...untagged, platform: 'javascript' } } })?.platform).toBe('javascript')
  })
  it('ignores non-uuid users, unknown levels and bodies without an event', () => {
    expect(parseCrashEvent({ data: { event: { ...event, user: { id: 'someone' }, level: 'weird' } } })).toMatchObject({ userId: null, level: 'error' })
    expect(parseCrashEvent({ data: {} })).toBeNull()
    expect(parseCrashEvent(null)).toBeNull()
  })
  it('reads the environment from the event, then its tags, and keeps only production', () => {
    const at = (e: object) => parseCrashEvent({ data: { event: { ...event, ...e } } })!
    expect(at({}).environment).toBeNull()
    expect(fromProduction(at({}))).toBe(true)
    expect(fromProduction(at({ environment: 'production' }))).toBe(true)
    expect(at({ environment: 'development' }).environment).toBe('development')
    expect(fromProduction(at({ environment: 'development' }))).toBe(false)
    expect(fromProduction(at({ tags: [...event.tags, ['environment', 'development']] }))).toBe(false)
    expect(fromProduction(at({ environment: 'production', tags: [['environment', 'development']] }))).toBe(true)
  })
  it('makes native frames readable from symbol, image and address, and marks in-app frames', () => {
    expect(frameLine({ function: 'a', filename: 'a.js', lineno: 1, in_app: true })).toBe('  at a (a.js:1) [app]')
    expect(frameLine({ symbol: '$s3App8SmsDrainC4runyyF', package: '/private/var/containers/Bundle/App.app/App.debug.dylib', instruction_addr: '0x102a3c4d0', in_app: true })).toBe(
      '  at $s3App8SmsDrainC4runyyF (App.debug.dylib 0x102a3c4d0) [app]',
    )
    expect(frameLine({ raw_function: 'objc_msgSend', package: '/usr/lib/libobjc.A.dylib', instruction_addr: '0x1a2b', in_app: false })).toBe('  at objc_msgSend (libobjc.A.dylib 0x1a2b)')
    expect(frameLine({ function: 'run', module: 'app.buddget.SmsReceiver', lineno: 42 })).toBe('  at run (app.buddget.SmsReceiver:42)')
    expect(frameLine({ instruction_addr: '0xdead' })).toBe('  at ? (0xdead)')
    expect(frameLine({})).toBe('  at ? (?:?)')
    const native = { ...event, exception: { values: [{ type: 'App Hanging', value: '', stacktrace: { frames: [{ package: '/x/UIKitCore', instruction_addr: '0x1' }, { symbol: 'main', package: '/x/App', instruction_addr: '0x2', in_app: true }] } }] } }
    expect(parseCrashEvent({ data: { event: native } })?.stack).toBe('App Hanging:\n  at main (App 0x2) [app]\n  at ? (UIKitCore 0x1)')
  })
})

describe('freshHook', () => {
  const now = Date.UTC(2026, 9, 1, 12, 0, 0)
  it('accepts a recent stamp (or a recent event when unstamped) and drops a replayed one', () => {
    expect(freshHook(String(now / 1000 - 30), now)).toBe(true)
    expect(freshHook(null, now)).toBe(false)
    expect(freshHook(null, now, new Date(now - 60_000).toISOString())).toBe(true)
    expect(freshHook(null, now, new Date(now - 7200_000).toISOString())).toBe(false)
    expect(freshHook(String(now / 1000 - 3600), now)).toBe(false)
    expect(freshHook('abc', now)).toBe(false)
  })
})
