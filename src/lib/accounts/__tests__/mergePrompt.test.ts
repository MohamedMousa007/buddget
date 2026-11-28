import { beforeEach, describe, expect, it } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { confirmProvisional, mergeIntoCandidate } from '@/lib/accounts/provisional'
import { asksMerge, mergeCandidateFor, mergeCandidatesFor } from '@/lib/accounts/identity/tailClash'
import { provisionalAsDetected } from '@/lib/accounts/provisional'

/** Owner round 3f: "Is CIB ••5521 your CIB Current?" (PendingRow + sheet; Yes merges with Undo, No stops asking). */
const s = () => useFinanceStore.getState()
const method = (id: string) => s().paymentMethods.find((m) => m.id === id)
const onProvisional = () => s().paymentMethods.find((m) => m.provisional && m.last4 === '5521')

let prov: string
let current: string
beforeEach(() => {
  s().reset()
  current = s().addPaymentMethod({ name: 'CIB Current', type: 'bank_account', currency: 'EGP', isDefault: false, openingBalance: 24_300, openingAt: '2026-11-01T00:00:00.000Z' })
  s().addPaymentMethod({ name: 'NBE Payroll', type: 'bank_account', currency: 'EGP', isDefault: false })
  prov = s().addPaymentMethod({ name: 'CIB ••5521', type: 'bank_account', currency: 'EGP', isDefault: false, last4: '5521', provisional: true })
  s().addExpense({ description: 'Coffee', amount: 50, currency: 'EGP', category: 'Food', date: '2026-11-20', paymentMethodId: prov, smsLogId: 'l1' } as never)
  s().addExpense({ description: 'Rent', amount: 2_000, currency: 'EGP', category: 'Housing', date: '2026-11-21', paymentMethodId: prov, smsLogId: 'l2' } as never)
  s().addExpense({ description: 'From NBE', amount: 100, currency: 'EGP', category: 'Transfer', date: '2026-11-22', paymentMethodId: 'other', toPaymentMethodId: prov, smsLogId: 'l3' } as never)
})

/**
 * What the server enforces on the writes a sync sends (QA WS3-QA-1): a row it has is never re-created under another
 * id (the provisional identity index, migration 0261: user + lower(name) + currency while not deleted), and every
 * expense points at a row that exists (expenses_payment_method_id_fkey).
 */
function serverAccepts(idsBefore: ReadonlySet<string>) {
  const methods = s().paymentMethods
  const ids = new Set(methods.map((m) => m.id))
  const identities = methods.filter((m) => m.provisional).map((m) => `${m.name.toLowerCase()}|${m.currency}`)
  expect(new Set(identities).size).toBe(identities.length)
  expect([...ids].filter((id) => !idsBefore.has(id))).toEqual([])
  for (const e of s().expenses) {
    if (e.paymentMethodId && e.paymentMethodId !== 'other') expect(ids.has(e.paymentMethodId)).toBe(true)
    if (e.toPaymentMethodId) expect(ids.has(e.toPaymentMethodId)).toBe(true)
  }
}
const idsNow = () => new Set(s().paymentMethods.map((m) => m.id))

const rowsOnAccount = (id: string) => s().expenses.filter((e) => e.paymentMethodId === id || e.toPaymentMethodId === id).map((e) => e.description).sort()

describe('merge prompt', () => {
  it('finds exactly one candidate: the CIB account with no number', () => {
    expect(mergeCandidateFor(s().paymentMethods, prov)?.id).toBe(current)
  })

  it('Yes moves all history onto the real account and teaches it the digits', () => {
    const undo = mergeIntoCandidate(prov, current)
    expect(undo).toBeTypeOf('function')
    // Closed, as the server's delete guard leaves a row with history: the same row Undo reopens.
    expect(method(prov)?.closedAt).toBeTruthy()
    expect(rowsOnAccount(current)).toEqual(['Coffee', 'From NBE', 'Rent'])
    expect(method(current)?.last4).toBe('5521')
    // The merged account answers to the number now, so the prompt is gone.
    expect(s().paymentMethods.some((m) => m.provisional && !m.closedAt)).toBe(false)
  })

  it('Undo restores exactly: the provisional account with its digits and history, and the target without the number', () => {
    const before = rowsOnAccount(prov)
    const ids = idsNow()
    const undo = mergeIntoCandidate(prov, current)!
    serverAccepts(ids)
    undo()
    serverAccepts(ids)
    const back = onProvisional()
    // The same row, reopened: never a new id the server would refuse.
    expect(back?.id).toBe(prov)
    expect(back?.closedAt).toBeUndefined()
    expect(back?.name).toBe('CIB ••5521')
    expect(rowsOnAccount(back!.id)).toEqual(before)
    expect(rowsOnAccount(current)).toEqual([])
    expect(method(current)?.last4).toBeUndefined()
    expect(method(current)?.last4Aliases ?? []).toEqual([])
    // And it asks again, as before the merge.
    expect(mergeCandidateFor(s().paymentMethods, back!.id)?.id).toBe(current)
  })

  it('No keeps it apart and stops the asking; its Undo asks again', () => {
    const undo = confirmProvisional(prov)
    expect(method(prov)?.provisional).toBe(false)
    expect(mergeCandidateFor(s().paymentMethods, prov)).toBeUndefined()
    expect(rowsOnAccount(prov)).toHaveLength(3)
    undo()
    expect(mergeCandidateFor(s().paymentMethods, prov)?.id).toBe(current)
  })

  it('two candidates: no single guess (no row), but both are offered for "Which one?"', () => {
    const savings = s().addPaymentMethod({ name: 'CIB Savings', type: 'bank_account', currency: 'EGP', isDefault: false })
    expect(mergeCandidateFor(s().paymentMethods, prov)).toBeUndefined()
    expect(mergeCandidatesFor(s().paymentMethods, prov).map((m) => m.id).sort()).toEqual([current, savings].sort())
    expect(mergeIntoCandidate(prov, savings)).toBeTypeOf('function')
    expect(rowsOnAccount(savings)).toHaveLength(3)
  })

  it('stale at tap: a target that learned another number meanwhile is not merged into, and nothing moves', () => {
    s().updatePaymentMethod(current, { last4: '9999' })
    expect(mergeIntoCandidate(prov, current)).toBeNull()
    expect(rowsOnAccount(prov)).toHaveLength(3)
    expect(method(current)?.last4).toBe('9999')
  })

  it('stale at tap: an account already answered (kept) is not merged', () => {
    confirmProvisional(prov)
    expect(mergeIntoCandidate(prov, current)).toBeNull()
    expect(method(prov)).toBeDefined()
  })

  it('two candidates still ask (a row that opens "Which one?"), so the account never drops out of sight', () => {
    s().addPaymentMethod({ name: 'CIB Savings', type: 'bank_account', currency: 'EGP', isDefault: false })
    expect(asksMerge(s().paymentMethods, prov)).toBe(true)
  })

  it('a provisional account with no digits is asked about too, and merging it moves its history', () => {
    const bare = s().addPaymentMethod({ name: 'CIB', type: 'bank_account', currency: 'EGP', isDefault: false, provisional: true })
    s().addExpense({ description: 'Bare', amount: 5, currency: 'EGP', category: 'Food', date: '2026-11-23', paymentMethodId: bare, smsLogId: 'l4' } as never)
    expect(provisionalAsDetected(s().paymentMethods, s())).not.toContainEqual(expect.objectContaining({ key: `prov:${bare}` }))
    expect(asksMerge(s().paymentMethods, bare)).toBe(true)
    expect(mergeIntoCandidate(bare, current)).toBeTypeOf('function')
    expect(rowsOnAccount(current)).toEqual(['Bare'])
    expect(method(current)?.last4).toBeUndefined()
  })

  it('a provisional account with no CIB match is not asked about by the merge prompt (it stays on "accounts found")', () => {
    const nbe = s().addPaymentMethod({ name: 'QNB ••7777', type: 'bank_account', currency: 'EGP', isDefault: false, last4: '7777', provisional: true })
    expect(asksMerge(s().paymentMethods, nbe)).toBe(false)
  })
})
