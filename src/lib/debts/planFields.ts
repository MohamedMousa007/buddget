import type { Debt, DebtPaysInFull, DebtRateType, DebtStanding } from '@/lib/store/types'
import { clampCardDay } from '@/lib/debts/cardTerms'

/** The "For your plan" answers as typed in a record sheet: strings, so an empty field stays distinct from 0. */
export interface DebtPlanDraft {
  apr: string
  rateType: DebtRateType | null
  standing: DebtStanding | null
  agreed: boolean | null
  expectedBy: string
  payment: string
  dueDay: number | null
  paysInFull: DebtPaysInFull | null
  statementDay: number | null
}

export const EMPTY_PLAN_DRAFT: DebtPlanDraft = {
  apr: '', rateType: null, standing: null, agreed: null, expectedBy: '', payment: '', dueDay: null, paysInFull: null, statementDay: null,
}

export const APR_MAX = 200

/** '' and anything that is not a finite number is "not known" (null); a typed 0 stays 0. */
export function parseOptionalNumber(s: string): number | null {
  if (s.trim() === '') return null
  const n = Number(s.replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

/** Whether the typed rate would fail the column check (0 to 200). An empty rate is fine. */
export function aprOutOfRange(s: string): boolean {
  const n = parseOptionalNumber(s)
  return n !== null && (n < 0 || n > APR_MAX)
}

/** An in-range rate, or null for empty, unreadable or out-of-range input, so a bad value can never reject the row. */
const aprOf = (s: string): number | null => {
  const n = parseOptionalNumber(s)
  return n !== null && n >= 0 && n <= APR_MAX ? n : null
}

/** What the sheet shows for a stored debt: null columns come back as empty fields. */
export function planDraftOfDebt(d: Debt): DebtPlanDraft {
  const isCard = d.debtType === 'credit_card'
  return {
    apr: d.apr != null ? String(d.apr) : '',
    rateType: d.rateType ?? null,
    standing: d.standing ?? null,
    agreed: d.repaymentAgreed ?? null,
    expectedBy: d.expectedBy ?? '',
    payment: isCard ? (d.cardPayment != null ? String(d.cardPayment) : '') : d.installmentAmount != null ? String(d.installmentAmount) : '',
    dueDay: isCard ? null : d.paymentDueDay ?? null,
    paysInFull: d.paysInFull ?? null,
    statementDay: d.statementDay ?? null,
  }
}

/** The record sheet shows "For your plan" when the builder opened it, and always when editing a debt (the Debts tab too). */
export const showsPlanFields = (fromBuilder: boolean, editing: boolean): boolean => fromBuilder || editing

/** A borrow whose lender is a person (not a bank or company): the agreed schedule and the expected date are asked. */
export const personLender = (direction: 'i_owe' | 'they_owe' | undefined, lenderCompany: boolean): boolean => direction === 'i_owe' && !lenderCompany

export type PlanFieldsKind = 'borrow' | 'installment' | 'card'

/**
 * The columns the "For your plan" group writes, for one kind. Empty fields are null (never 0, never dropped), so
 * clearing a field clears it. Only the keys that kind shows are returned. A borrow's `payment` and `dueDay` reuse
 * `installmentAmount` and `paymentDueDay` and are always written when shown (undefined clears the old value, which other code reads), and not for a gold debt (`payment: false`: its amounts are grams).
 */
export function debtPlanPatch(
  kind: PlanFieldsKind,
  draft: DebtPlanDraft,
  ctx: { direction?: 'i_owe' | 'they_owe'; family?: boolean; payment?: boolean } = {},
): Partial<Debt> {
  if (kind === 'card') {
    const pay = parseOptionalNumber(draft.payment)
    return {
      apr: aprOf(draft.apr),
      paysInFull: draft.paysInFull,
      cardPayment: pay !== null && pay >= 0 ? pay : null,
      statementDay: clampCardDay(draft.statementDay),
    }
  }
  const apr = aprOf(draft.apr)
  const patch: Partial<Debt> = { apr, rateType: apr === null ? null : draft.rateType, standing: draft.standing }
  if (kind === 'installment') return patch
  patch.repaymentAgreed = ctx.family ? draft.agreed : null
  patch.expectedBy = draft.expectedBy.trim() === '' ? null : draft.expectedBy.trim()
  if (ctx.direction === 'i_owe' && ctx.payment !== false) {
    const pay = parseOptionalNumber(draft.payment)
    patch.installmentAmount = pay !== null && pay > 0 ? pay : undefined
    patch.paymentDueDay = draft.dueDay ?? undefined
  }
  return patch
}
