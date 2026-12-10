import { createHash } from 'crypto'
import { maskSkeletonText } from '@/lib/sms/skeleton'
import type { CardCreditLabel } from './creditLadder'

/** Bump when the masking below changes: a rule learnt under an older version no longer matches its key. */
export const CARD_CREDIT_TEMPLATE_VERSION = 1

/**
 * The message's template: the merchant removed, then the SMS corpus masking (digits, names, contacts), then every token that
 * held a digit (amounts, dates, references) collapsed to one mark, so no reference number is ever part of a key.
 */
export function templateHash(body: string, merchant: string | null): string {
  const without = merchant?.trim() ? body.split(merchant.trim()).join(' ') : body
  const masked = maskSkeletonText(without).toLowerCase().split(' ').map((t) => (t.includes('#') ? '#' : t)).join(' ')
  return createHash('sha256').update(masked).digest('hex').slice(0, 32)
}

export const amountBand = (amount: number): number => Math.floor(Math.log2(Math.max(amount, 0.01)))

/** Per user and card (the row's own columns); the string is the rest of the key. `counterpartyHash` is the salted per-user hash. */
export function creditRuleKey(p: { senderKey: string | null; body: string; merchant: string | null; counterpartyHash: string | null; amount: number }): string {
  return [p.senderKey ?? '', templateHash(p.body, p.merchant), p.counterpartyHash ?? '', amountBand(p.amount)].join('|')
}

export interface CreditRule {
  label: CardCreditLabel
  /** Identical answers in a row. */
  answers: number
  evidence: string[]
  createdAt: string
  demotedAt: string | null
  templateVersion: number
}

const answersNeeded = (label: CardCreditLabel): number => (label === 'income' || label === 'person_repayment' ? 3 : 2)

export const activeLabel = (rule: CreditRule | null): CardCreditLabel | null =>
  rule && rule.templateVersion === CARD_CREDIT_TEMPLATE_VERSION && rule.answers >= answersNeeded(rule.label) ? rule.label : null

export function answerRule(rule: CreditRule | null, label: CardCreditLabel, evidenceId: string, now: string): CreditRule {
  const same = rule?.label === label && rule.answers > 0 && rule.templateVersion === CARD_CREDIT_TEMPLATE_VERSION
  return {
    label,
    answers: same ? rule.answers + 1 : 1,
    evidence: same ? [...rule.evidence, evidenceId] : [evidenceId],
    createdAt: rule?.createdAt ?? now,
    demotedAt: rule?.demotedAt ?? null,
    templateVersion: CARD_CREDIT_TEMPLATE_VERSION,
  }
}

/** The user changed a row the rule classified: it stops applying and learns again from zero. */
export const demoteRule = (rule: CreditRule, now: string): CreditRule => ({ ...rule, answers: 0, evidence: [], demotedAt: now })
