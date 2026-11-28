import type { PaymentMethod } from '@/lib/store/types'
import { resolvePaymentBrandKey } from '@/lib/payment/paymentMethodDefaults'
import { holdsBalance } from '../kinds'
import { answersTo, MIN_ACCOUNT_DIGITS, digitsOf } from './accountRef'

/**
 * The open method that already answers to `tail`, other than `selfId`: saving a card and an account with the same
 * number makes every SMS with it ambiguous, so the form warns before saving. Undefined when the number is free.
 */
export function tailClash(methods: readonly PaymentMethod[], tail: string, selfId?: string): PaymentMethod | undefined {
  if (digitsOf(tail).length < MIN_ACCOUNT_DIGITS) return undefined
  return methods.find((m) => m.id !== selfId && !m.closedAt && !m.provisional && answersTo(m, tail))
}

/**
 * The accounts an SMS-created provisional "{Bank} ••5521" may be: the open, confirmed accounts at the same bank that
 * have no number yet. Accepting one teaches it the digits and moves the history (planMerge).
 */
export function mergeCandidatesFor(methods: readonly PaymentMethod[], provisionalId: string): PaymentMethod[] {
  const p = methods.find((m) => m.id === provisionalId)
  const bank = p?.provisional && !p.closedAt ? resolvePaymentBrandKey(p.name) : null
  if (!bank) return []
  return methods.filter((m) => m.id !== provisionalId && holdsBalance(m.type) && !m.provisional && !m.closedAt
    && !m.last4 && !(m.last4Aliases?.length) && resolvePaymentBrandKey(m.name) === bank)
}

/** The one account it most likely is, or none: two candidates are never guessed. */
export function mergeCandidateFor(methods: readonly PaymentMethod[], provisionalId: string): PaymentMethod | undefined {
  const fits = mergeCandidatesFor(methods, provisionalId)
  return fits.length === 1 ? fits[0] : undefined
}

/** Whether the merge prompt asks about this provisional account: the one rule for its row and for leaving the "accounts found" list. */
export const asksMerge = (methods: readonly PaymentMethod[], provisionalId: string): boolean => mergeCandidatesFor(methods, provisionalId).length > 0
