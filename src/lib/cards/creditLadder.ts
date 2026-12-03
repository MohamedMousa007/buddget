/**
 * D47: what money credited to a credit card is. A ladder in code, first match wins; no model classifies. Whatever the rung,
 * the credit lowers what the card owes; any part above what is owed is carried against later purchases (`cardOwed` clamps the
 * total, not each row), so an overpayment is never income and needs no row of its own.
 */
export const CARD_CREDIT_LABELS = ['card_payment', 'refund', 'cashback', 'card_credit', 'income', 'person_repayment'] as const
export type CardCreditLabel = (typeof CARD_CREDIT_LABELS)[number]
export type CardCreditRung = 'paired' | 'refund' | 'learnt' | 'keyword' | 'none'

export interface CardCreditFacts {
  /** (a) A debit of the same amount from the user's own registered account within 3 days. */
  pairedDebit: boolean
  /** (b) An open purchase on this card: same sender and merchant, at least this amount, within 90 days. */
  refundMatch: boolean
  /** (c) The label of an active learnt rule for this message's key. */
  rule: CardCreditLabel | null
  body: string
  knownSender: boolean
}

export interface CardCreditDecision {
  rung: CardCreditRung
  label: CardCreditLabel
  /** Queue the one question for the next app open (never a push). */
  ask: boolean
}

const CASHBACK = /cash\s*-?\s*back|\breward(?:s)?\b|استرداد\s+نقد[يى]|كاش\s*باك|مكافأة/i
export const isCashbackWording = (body: string): boolean => CASHBACK.test(body)

export function classifyCardCredit(f: CardCreditFacts): CardCreditDecision {
  if (f.pairedDebit) return { rung: 'paired', label: 'card_payment', ask: false }
  if (f.refundMatch) return { rung: 'refund', label: 'refund', ask: false }
  if (f.rule) return { rung: 'learnt', label: f.rule, ask: false }
  if (f.knownSender && isCashbackWording(f.body)) return { rung: 'keyword', label: 'cashback', ask: true }
  return { rung: 'none', label: 'card_credit', ask: true }
}

/** A model may only pre-select a label in the question; anything outside the fixed list is dropped. */
export const parseSuggestedLabel = (v: unknown): CardCreditLabel | null =>
  typeof v === 'string' && (CARD_CREDIT_LABELS as readonly string[]).includes(v) ? (v as CardCreditLabel) : null
