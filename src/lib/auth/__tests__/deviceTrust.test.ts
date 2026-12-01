import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyDeviceTrust, checkThisDevice, startChallenge, trustThisDevice } from '@/lib/auth/deviceTrust'
import { useSecondFactorGate } from '@/lib/auth/secondFactorGate'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

beforeEach(() => useSecondFactorGate.setState({ open: false, suppressUntil: 0 }))

describe('checkThisDevice', () => {
  it('a new device on a 2-step account needs the code, and its secret is not stored', async () => {
    const remember = vi.fn(async () => {})
    expect(await checkThisDevice(async () => json({ required: true }), remember)).toBe('required')
    expect(remember).not.toHaveBeenCalled()
  })

  it('a trusted device keeps the secret the server issued', async () => {
    const remember = vi.fn(async () => {})
    expect(await checkThisDevice(async () => json({ required: false, deviceSecret: 's' }), remember)).toBe('trusted')
    expect(remember).toHaveBeenCalledWith({ required: false, deviceSecret: 's' })
  })

  it('a refused or broken check is unknown, never trusted', async () => {
    expect(await checkThisDevice(async () => json({ error: 'x' }, 403))).toBe('unknown')
    expect(await checkThisDevice(async () => new Response('not json'))).toBe('unknown')
  })
})

describe('applyDeviceTrust', () => {
  it('required opens the gate even after an earlier "Not now"', () => {
    useSecondFactorGate.getState().dismiss()
    applyDeviceTrust('required')
    expect(useSecondFactorGate.getState().open).toBe(true)
  })

  it('trusted closes a gate a racing sync opened', () => {
    useSecondFactorGate.getState().raise()
    applyDeviceTrust('trusted')
    expect(useSecondFactorGate.getState()).toMatchObject({ open: false, suppressUntil: 0 })
  })

  it('unknown leaves the gate to the server refusal', () => {
    applyDeviceTrust('unknown')
    expect(useSecondFactorGate.getState().open).toBe(false)
  })
})

describe('startChallenge (the only place a 2-step code is emailed)', () => {
  it('a device that is already trusted gets no email', async () => {
    const send = vi.fn(async () => ({ error: null }))
    expect(await startChallenge({ check: async () => 'trusted', send })).toBe('trusted')
    expect(send).not.toHaveBeenCalled()
  })

  it.each(['required', 'unknown'] as const)('%s sends exactly one code', async (trust) => {
    const send = vi.fn(async () => ({ error: null }))
    expect(await startChallenge({ check: async () => trust, send })).toBe('sent')
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('reports a failed send so the gate can show it', async () => {
    expect(await startChallenge({ check: async () => 'required', send: async () => ({ error: { status: 429 } }) })).toBe('send_failed')
  })
})

describe('trustThisDevice', () => {
  it('stores the secret on success and swallows failures', async () => {
    const remember = vi.fn(async () => {})
    await trustThisDevice(async () => json({ deviceSecret: 'n' }), remember)
    expect(remember).toHaveBeenCalledWith({ deviceSecret: 'n' })
    await expect(trustThisDevice(async () => { throw new Error('offline') }, remember)).resolves.toBeUndefined()
  })
})
