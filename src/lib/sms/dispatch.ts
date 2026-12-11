/**
 * createSmsTransaction — the single classification dispatcher for SMS-parsed
 * transactions. Evaluates in a strict order so money-movements are never
 * mis-booked as spend or income:
 *  -1. ledger-sign guard (a credit is never booked as spend, whatever the tier said)
 *   0. own-wallet top-up (puts both legs in the transfer family)
 *   1. own-account reclassification (before the income branch)
 *   2. transfer / FX pairing (two-leg reconciliation)
 *   3. CC payoff → debt payment
 *   4. income → salary dedup
 *   5. ATM withdrawal → non-spend
 *   6. subscription-linked purchase
 *   7. default purchase
 *
 * Used by both /api/sms/parse (auto) and /api/sms/confirm (user-confirmed).
 */
import type { ServiceClient } from '@/lib/supabase/service'
import type { Database } from '@/lib/supabase/database.types'
import type {PostgrestError} from '@supabase/supabase-js'
import { bumpTemplateFailure } from '@/lib/sms/bumpTemplateFailure'
import {
  createSmsExpense,
  createSmsDebtPayment,
  createSmsInstallmentPayment,
  markExpenseRefunded,
  markExpensePartiallyRefunded,
  findRefundedTwin,
  mapKindToCategory,
  isIncomeKind,
  resolveExactPaymentMethod,
  resolveCreditAccount,
  providerOf,
  bankKeyOf,
  completeFxEvent,
  smsOccurredAt,
  type SmsRowData,
  type SmsExpenseKind,
} from './createSmsExpense'
import { adoptManualTransfer } from './manualTransferMatch'
import { fillTopUpSource } from './heldTopUp'
import {
  hasOppositeLegOnSameAccount,
  findOwnTransferCandidate,
  transferFeeTolerance,
  publishTransferLeg,
  pauseForSibling,
  rememberedOwnAnswer,
  recordOwnTransferEvidence,
  ownTopUpWallet,
  walletsNamedIn,
  storedValueTails,
  findWalletFeeLeg,
  retagSiblingAsTransfer,
  restoreRetractedSibling,
  tryPairLeg,
  claimSibling,
  unpairLegs,
  PAIR_WINDOW_SECONDS,
  REFERENCE_PAIR_WINDOW_SECONDS,
  legDirectionOfKind,
  reconcileSibling,
  readCcPayoffFundingLeg,
  retireCcPayoffFundingLeg,
  attributeFundingToPayoff,
  type CcPayoffFundingLeg,
  type PairSibling,
} from './pairing'
import { NO_OWN_ACCOUNT, oneLegTails, readOwnAccount } from './ownAccounts'
import { loadedTheCard, plainKindForModelOwnTransfer, plainKindForModelRepayment } from './kindProvenance'
import { detectLegDirection, guardDirection, type MoneyDirection } from './directionGuard'
import { cashDepositVerdict } from './cashDeposit'
import { fxLegAction, fxLegsAgree } from './fxEvent'
import { decideOwnTransfer } from './ownTransferDecision'
import { namesUnregisteredWallet } from './walletBrand'
import { isDeclineMessage, findDeclineTwin, findRefundOriginal, adoptEarlierUnmatchedRefund } from './refundMatch'
import { normalizeDigits } from './normalizeDigits'
import { matchSalary } from './matchSalary'
import { matchSubscription } from './matchSubscription'
import { bookCardCredit, pairCardCreditWithDebit } from './cardCredit'

export type SmsTxOutcome =
  | 'expense'
  | 'subscription'
  | 'atm'
  | 'income'
  | 'income_matched'
  | 'refund_matched'
  | 'refund_unmatched'
  | 'debt_payment'
  | 'transfer_single'
  | 'transfer_paired'
  | 'awaiting_confirmation'

export interface SmsTxResult {
  outcome: SmsTxOutcome
  /**
   * The kind AFTER reclassification, for the caller to persist.
   *
   * Load-bearing, not bookkeeping: `sms_try_pair` matches candidate legs on the
   * `kind` COLUMN, so a leg reclassified here is invisible to its own sibling
   * unless the new kind reaches the row. Persisting only `parsed.kind` silently
   * disables pairing for every leg step 0 or step 1 relabels.
   */
  kind: SmsExpenseKind
  expenseId: string | null
  incomeId: string | null
  debtPaymentId: string | null
  /** Final category applied (for logging/notification copy), when an expense was posted. */
  category: string | null
  /** Set for outcome 'awaiting_confirmation' — why confirmation is needed. */
  confirmReason: 'cc_ambiguous' | 'salary' | 'top_up_source' | null
  /** Salary income source the SMS matched/should confirm against. */
  matchedSourceId: string | null
  /** Subscription the expense was linked to, if any. */
  linkedSubscriptionId: string | null
  error: PostgrestError | null
}

/** Ignore rounding noise; only post a fee that is actually a fee. */
const MIN_FEE = 0.5

/**
 * Posts the funding bank's transfer fee as its own row.
 *
 * The funding leg debits payoff + fee (12,012 for a 12,000 payoff). The payoff is
 * non-spend — the purchases it settles were already counted — but the fee is money
 * genuinely consumed and must hit spend. Splitting them keeps one payoff transaction
 * while staying accurate; the fee is knowable only by differencing the two legs.
 *
 * Takes both sides explicitly rather than reading them off `row`, because `row` is the
 * payoff leg in one arrival order and the funding leg in the other.
 */
async function postTransferFee(
  service: ServiceClient,
  row: SmsRowData,
  pair: { fundingLast4: string | null; fundingAmount: number | null; payoffAmount: number | null },
): Promise<void> {
  if (pair.fundingAmount == null || pair.payoffAmount == null) return
  const fee = pair.fundingAmount - pair.payoffAmount
  // Guard the sign too: a negative difference means the legs are not what we think, and
  // inventing a refund would be worse than skipping the fee.
  if (!(fee >= MIN_FEE)) return

  await service.from('expenses').insert({
    user_id: row.userId,
    expense_date: row.day,
    description: 'Transfer fee',
    category: 'Other',
    amount: fee,
    // Validated upstream by resolveCurrency; the column is an enum.
    currency: row.currency as Database['public']['Enums']['currency_code'],
    payment_method_id: await resolveExactPaymentMethod(service, row.userId, pair.fundingLast4),
    occurred_at: smsOccurredAt(row),
    sms_log_id: row.logId ?? null,
  })
}

/**
 * A credit that confirmed the user's own manual Transfer (ui-1210 T-2): settled like a paired leg, posting nothing. The
 * manual row's id is deliberately not handed back: the log's `expense_id` is what SMS pairing edits or retires as a
 * sibling's row, and the user's row must never be touched by a later message. The link lives on the row
 * (`expenses.matched_sms_log_id`).
 */
function adoptedLeg(kind: SmsExpenseKind): SmsTxResult {
  return { ...base('transfer_paired', kind), category: 'Transfer' }
}

function base(outcome: SmsTxOutcome, kind: SmsExpenseKind): SmsTxResult {
  return {
    outcome,
    kind,
    expenseId: null,
    incomeId: null,
    debtPaymentId: null,
    category: null,
    confirmReason: null,
    matchedSourceId: null,
    linkedSubscriptionId: null,
    error: null,
  }
}

/**
 * The IPN reference both legs of an account-to-account transfer carry ("with reference
 * b3abc23b", "Ref# b3abc23b"). Anchored on the keyword so amounts and phone numbers
 * ("call 16607") never match; 6+ chars keeps it collision-safe (real refs are 8-hex).
 */
const IPN_REFERENCE =
  /(?:\bref(?:erence)?\b(?:\s+(?:number|no\.?))?|رقم\s*مرجع[يى]?)\s*#?\s*:?\s*(?=[a-z0-9]*\d)([a-z0-9]{6,})(?![a-z0-9])/i
/** An 8-digit token that reads as a calendar date (YYYYMMDD or DDMMYYYY) is a date, not a reference. */
const DATE_DIGITS =
  /^(?:(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])|(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])(?:19|20)\d{2})$/
export function extractIpnReference(body: string): string | null {
  const ref = normalizeDigits(body).match(IPN_REFERENCE)?.[1] ?? null
  return ref && DATE_DIGITS.test(ref) ? null : ref
}

/**
 * The destination of a pair whose legs name each other by name only. The posted row takes its destination from the
 * counterparty digits, which such legs lack, so the account that received the money was never credited. When the
 * kept row is the debit leg and has no destination yet, this (credit) leg's own account is the destination. Only an
 * empty destination is filled (I1 exception 3): a destination already there is never overwritten.
 */
async function fillSiblingDestination(service: ServiceClient, row: SmsRowData, sibling: PairSibling): Promise<void> {
  if (!sibling.siblingExpenseId) return
  const { data } = await service.from('expenses').select('to_payment_method_id').eq('id', sibling.siblingExpenseId).maybeSingle()
  if (!data || data.to_payment_method_id) return
  const account = await resolveCreditAccount(service, row)
  if (account) await service.from('expenses').update({ to_payment_method_id: account }).eq('id', sibling.siblingExpenseId).is('to_payment_method_id', null)
}

/** The retracted credit leg's own account tail: where the money landed when this (debit) leg's digits do not say. */
async function siblingAccountTail(service: ServiceClient, sibling: PairSibling): Promise<string | null> {
  const { data } = await service.from('sms_parse_log').select('account_last4').eq('id', sibling.siblingId).maybeSingle()
  return (data?.account_last4 as string | null | undefined) ?? null
}

/**
 * Reconciles a claimed sibling into a single non-spend Transfer, whichever leg arrived first.
 * Shared by the wallet-movement block (step 0) and the IPN reference/fallback steps (1b/1c).
 */
async function finalizeOwnTransferPair(
  service: ServiceClient,
  row: SmsRowData,
  sibling: PairSibling,
  logId: string,
  legDirection: MoneyDirection | null,
  destinationLeg = false,
): Promise<SmsTxResult> {
  const { needsPost } = await reconcileSibling(service, sibling, logId)
  if (!needsPost) {
    // The sibling already carries the row. If it was the provisional Remittance of an outbound
    // leg, that guess is now disproved — retag it, or a transfer to your own account stays
    // booked as spending.
    if (sibling.siblingKind === 'instant_transfer_out') {
      await retagSiblingAsTransfer(service, sibling)
    }
    if (legDirection === 'credit') await fillSiblingDestination(service, row, sibling)
    else if (sibling.siblingExpenseId) await fillTopUpSource(service, row, sibling.siblingExpenseId)
    return base('transfer_paired', 'own_transfer')
  }
  // Sibling was booked as income (now soft-deleted) — post one visible non-spend row. It is the debit leg, so the
  // retracted credit leg's account is the destination when its own digits name none.
  const creditLegLast4 = legDirection === 'credit' ? null : await siblingAccountTail(service, sibling)
  const posted = await createSmsExpense(service, { ...row, kind: 'own_transfer', creditLegLast4, destinationLeg })
  if (posted.error) await restoreRetractedSibling(service, sibling, logId)
  return {
    ...base('transfer_paired', 'own_transfer'),
    expenseId: posted.expenseId,
    category: 'Transfer',
    error: posted.error,
  }
}

/**
 * This leg funded a credit-card payoff that already posted. The payoff row is the better representation (it drives the
 * debt payment), so no Transfer row is posted: the funding account the payoff could not know is back-filled onto it, and
 * the fee the funding bank took on top is kept.
 */
async function pairFundingLegWithPayoff(service: ServiceClient, row: SmsRowData, payoff: PairSibling): Promise<SmsTxResult> {
  const fundingPmId = await resolveExactPaymentMethod(service, row.userId, row.last4, providerOf(row))
  const { payoffAmount } = await attributeFundingToPayoff(service, payoff, fundingPmId)
  await postTransferFee(service, row, {
    fundingLast4: row.last4 ?? null,
    // This leg IS the funding side, so the fee is what it debited beyond the payoff.
    fundingAmount: row.amount,
    payoffAmount,
  })
  return base('transfer_paired', 'own_transfer')
}

/** `cardDebtId`: the card the user picked when confirming a card repayment that named none of their cards. */
type DispatchOpts = { exchangeRates: Record<string, number>; userConfirmed?: boolean; cardDebtId?: string }

export async function createSmsTransaction(service: ServiceClient, parsedRow: SmsRowData, opts: DispatchOpts): Promise<SmsTxResult> {
  const result = await routeSmsTransaction(service, parsedRow, opts)
  // D47 (a), credit first: a bank debit that just booked may be the other side of a card credit still waiting.
  if (result.expenseId && !result.error && (DEBIT_KINDS as readonly (string | null)[]).includes(parsedRow.kind)) {
    // The debit is already booked: pairing is a reconciliation and never fails the booking.
    try {
      await pairCardCreditWithDebit(service, parsedRow, result.expenseId)
    } catch (e) {
      console.warn('[sms/dispatch] card credit pairing failed', e)
    }
  }
  return result
}

const DEBIT_KINDS = ['instant_transfer_out', 'own_transfer', 'cc_payoff'] as const

async function routeSmsTransaction(service: ServiceClient, parsedRow: SmsRowData, opts: DispatchOpts): Promise<SmsTxResult> {
  // -1. The bank's own ledger sign beats the tier's reading of the wording. A tier that got
  //     the direction wrong also wrote a title describing that wrong direction ("Transfer to
  //     103-104***-110" for an inbound wire), so the title goes with it. A named counterparty
  //     is still true either way and keeps precedence; only when there is none does the bank
  //     name get a direction-correct wrapper, so the row doesn't land in the ledger as "HSBC".
  const directionKind = guardDirection(parsedRow.kind, normalizeDigits(parsedRow.rawBody))
  // A deposit at a cash machine is a credit whatever the tier called it (N18). It is a wording fact, not a ledger-sign
  // fact, so it is applied after the direction guard and is not evidence against a template's direction.
  const cashDeposit = cashDepositVerdict(directionKind, parsedRow.rawBody)
  const guardedKind = cashDeposit.kind

  // N1 — a free, deterministic health oracle. The guard runs on every tier, so when it has to
  // override a TEMPLATE-parsed row the template's `kind` is provably wrong: the bank's own
  // ledger sign contradicts it. Until now the guard silently fixed such rows, which meant a
  // defective template kept its reputation while the guard quietly cleaned up after it. One hit
  // is enough to quarantine, where a shadow comparison decides its fate without user friction.
  if (directionKind !== parsedRow.kind && parsedRow.matchedTemplateId) {
    try {
      await bumpTemplateFailure(service, {
        templateId: parsedRow.matchedTemplateId,
        hard: true,
        reason: `direction_guard_override: ${parsedRow.kind} -> ${directionKind}`,
        userId: parsedRow.userId,
      })
    } catch (e) {
      // Health accounting must never break the transaction it is observing.
      console.warn('[sms/dispatch] direction-guard oracle failed', e)
    }
  }

  let row: SmsRowData =
    guardedKind === parsedRow.kind
      ? parsedRow
      : {
          ...parsedRow,
          kind: guardedKind,
          cleanTitle:
            guardedKind === 'instant_transfer_in' && !parsedRow.merchant && parsedRow.bankName
              ? `Transfer from ${parsedRow.bankName}`
              : null,
        }
  if (cashDeposit.flag && !row.smsFlags?.includes('cash_deposit')) row = { ...row, smsFlags: [...(row.smsFlags ?? []), 'cash_deposit'] }

  // Provenance (P1-7). A kind only the AI or a learned template asserted does not take money out of spending on its
  // own. A repayment whose wording makes the card the instrument ("via card") is a purchase made with the card.
  const modelKind = row.kindSource === 'model'
  const plainRepayment = row.kind === 'cc_payoff' && modelKind ? plainKindForModelRepayment(row.rawBody) : null
  // "Via card" with a printed balance of at least the payment: the payment loaded the card (a transfer into it, flagged).
  const cardLoad = !!plainRepayment && loadedTheCard(row.rawBody, row.amount, row.currency)
  if (plainRepayment && !cardLoad) row = { ...row, kind: plainRepayment, smsFlags: [...(row.smsFlags ?? []), 'model_kind_unproven'] }
  // A credit that names a wallet the user has not registered stays income (the safe default) and carries a flag.
  if ((row.kind === 'income' || row.kind === 'instant_transfer_in') && (await namesUnregisteredWallet(service, row.userId, row.rawBody))) {
    row = { ...row, smsFlags: [...(row.smsFlags ?? []), 'wallet_unregistered'] }
  }
  // An own transfer the model asserted on arrival; one dispatch derives itself (own wallet, own digits) is not this.
  const modelOwnTransfer = modelKind && row.kind === 'own_transfer'

  let kind: SmsExpenseKind = row.kind

  // The direction of this leg is the kind it ARRIVED with, taken before any step relabels the kind, and the facts the
  // pairing guards compare are published with every claim (migration 0271).
  const legDirection = legDirectionOfKind(kind)
  const legFacts = {
    currency: row.currencyProvisional ? null : row.currency,
    counterpartyLast4: row.counterpartyLast4 ?? null,
    counterpartyHash: row.counterpartyHash ?? null,
    counterpartyIsSelf: row.counterpartyIsSelf ?? null,
    referenceHash: row.referenceHash ?? null,
  }

  // -0.5 Money credited to a credit card is never income or a transfer guess: it goes through the D47 ladder.
  if (kind === 'income' || kind === 'instant_transfer_in') {
    const credit = await bookCardCredit(service, row, opts.exchangeRates)
    // A credit that reversed a purchase is persisted as a refund, whatever wording it arrived with.
    if (credit) return { ...base(credit.outcome, credit.outcome === 'refund_matched' ? 'refund' : kind), ...credit }
  }

  // 0. Movements involving the user's own STORED-VALUE methods (wallets, prepaid cards).
  //    Topping one up, and cashing one out, are neither spend nor income — but each emits
  //    two SMS that look like both:
  //      top-up:     bank "Online Purchase ... From: barq" + wallet "Money Added ..."
  //      withdrawal: wallet "Withdrawal ... to your bank" + bank "... credited from Barq"
  //    A wallet may have no card, so step 1's counterparty-last4 join often cannot see
  //    either leg — the method's NAME is the only handle. See docs/MONEY_MOVEMENT.md.
  const topUpWallet = kind === 'purchase' || kind === 'online_purchase' ? await ownTopUpWallet(service, row.userId, row.merchant, row.rawBody) : null
  const namedWallets = kind === 'income' || kind === 'instant_transfer_in' || kind === 'instant_transfer_out' ? await walletsNamedIn(service, row.userId, row.rawBody) : []
  if (topUpWallet) {
    // Nobody buys goods from their own wallet, so this leg is unambiguous. It becomes a
    // transfer whether or not the wallet's own SMS ever arrives, and — because the caller
    // persists `kind` — becomes findable as a sibling by that SMS when it does.
    kind = 'own_transfer'
  } else if (namedWallets.length > 0) {
    // The stored-value method's OWN SMS. Not unambiguous in either direction: money added
    // to your wallet is real income when no card of yours funded it, and money leaving it
    // is a real remittance when it went to a person rather than to your own bank. So this
    // leg only becomes a transfer if the sibling is actually there to prove it.
    //
    // It has to ask here rather than fall through to step 2, which is reachable only from
    // own_transfer — and step 1 cannot promote it, because these SMS carry the OTHER
    // side's card number, which the template tier never maps to counterpartyLast4 at all.
    const outbound = kind === 'instant_transfer_out'
    // Keep a kind that is in matchKinds either way, so the sibling can find THIS leg in
    // the opposite arrival order.
    if (!outbound) kind = 'instant_transfer_in'
    if (row.logId && row.receivedAtIso) {
      const sibling = await claimSibling(service, {
        userId: row.userId,
        logId: row.logId,
        receivedAtIso: row.receivedAtIso,
        amount: row.amount,
        accountLast4: row.last4 ?? null,
        ...legFacts,
        direction: legDirection,
        // 'own_transfer' for the exact-amount rule; a wallet movement has no fee to absorb. The row itself keeps the
        // kind the leg really has, which a sibling processed at the same moment reads.
        kind: 'own_transfer',
        publishKind: kind,
        // No cc_payoff: a payoff is settled by step 3, which needs its own funding leg. The
        // RPC claims whatever it matches, so merely ignoring a payoff here would still burn
        // its one pairing slot and leave it unable to ever find that leg — the double-count
        // a34d517 fixed. Excluding it means it is never claimed in the first place.
        matchKinds: ['own_transfer', 'instant_transfer_in', 'instant_transfer_out'],
      })
      if (sibling) return finalizeOwnTransferPair(service, row, sibling, row.logId, legDirection)
      // A top-up with a fee: the bank debit is larger than this credit, so the exact claim found nothing. Read the
      // nearest own-wallet purchase of the same wallet and claim only that one, with the fee tolerance.
      if (!outbound) {
        for (const wallet of namedWallets) {
          const leg = await findWalletFeeLeg(service, { userId: row.userId, logId: row.logId, receivedAtIso: row.receivedAtIso, amount: row.amount, wallet, side: 'credit' })
          const feeSibling = leg && (await claimSibling(service, {
            userId: row.userId, logId: row.logId, receivedAtIso: row.receivedAtIso, amount: row.amount, accountLast4: row.last4 ?? null, ...legFacts,
            direction: legDirection, kind: 'own_transfer', publishKind: kind, matchKinds: [leg.kind], siblingId: leg.id, feeProven: true,
          }))
          if (leg && feeSibling) {
            const paired = await finalizeOwnTransferPair(service, row, feeSibling, row.logId, legDirection)
            if (!paired.error) await postTransferFee(service, row, { fundingLast4: leg.accountLast4, fundingAmount: leg.amount, payoffAmount: row.amount })
            return paired
          }
        }
      }
    }
    // No sibling yet. Money added to a wallet or prepaid card is never income by default (owner round 2026-11-28): it
    // waits for "Where did this come from?". The row keeps kind instant_transfer_in, so a late bank leg still claims it
    // (reconcileSibling then posts the transfer); confirming it re-runs with userConfirmed and books it as income.
    // Only the wallet's OWN credit (no tail, or a wallet/prepaid tail): a bank credit that merely names the wallet
    // ("credited from Barq" on the bank account) stays as it was.
    const walletsOwnCredit = !outbound && (!row.last4 || (await storedValueTails(service, row.userId)).includes(row.last4))
    if (walletsOwnCredit && !opts.userConfirmed) return { ...base('awaiting_confirmation', kind), confirmReason: 'top_up_source' }
    // An outbound leg with no sibling is a real remittance. Falls through.
  }

  // 1. Own-account reclassification — an inbound/outbound transfer whose counterparty digits are the user's own
  //    confirmed account is a Transfer, not income/spend, but only once the user has said so for this pair of tails.
  //    The digits alone, the first time, settle nothing: the row is booked as its plain kind and the user is asked
  //    once (below, after 1b). The counterparty being the user by NAME never settles anything either: it is one
  //    supporting signal of the decision in 1b, where it can only raise a question.
  /** The reclassified leg is the receiving side, so its own account is the transfer's destination. */
  let destinationLeg = false
  const isTransferLeg = kind === 'instant_transfer_in' || kind === 'instant_transfer_out'
  const counterpartyTail = row.counterpartyLast4 ?? null
  const own = isTransferLeg ? await readOwnAccount(service, row.userId, counterpartyTail, bankKeyOf(providerOf(row))) : NO_OWN_ACCOUNT
  // The user's stored answer for (this message's own tail, the counterparty tail); a missing own tail is stored as '-'.
  const oneLegAnswer = own.account && counterpartyTail ? await rememberedOwnAnswer(service, row.userId, ...oneLegTails(row.last4, counterpartyTail)) : null
  if (isTransferLeg && own.registered && oneLegAnswer === true) {
    destinationLeg = kind === 'instant_transfer_in'
    kind = 'own_transfer'
  }
  // An earlier card repayment is itself the second signal for a transfer out: the card bank's message may have arrived
  // first. Claim a repayment only (the 0271 guards refuse one whose card digits differ from this leg's counterparty
  // digits, or when this leg names another person); otherwise everything below continues unchanged.
  if (kind === 'instant_transfer_out' && row.logId && row.receivedAtIso) {
    const payoff = await claimSibling(service, {
      userId: row.userId,
      logId: row.logId,
      receivedAtIso: row.receivedAtIso,
      amount: row.amount,
      accountLast4: row.last4 ?? null,
      ...legFacts,
      direction: legDirection,
      matchKinds: ['cc_payoff'],
      kind: 'own_transfer',
      publishKind: kind,
    })
    if (payoff) return pairFundingLegWithPayoff(service, row, payoff)
  }

  // 1b/1c. Account-to-account IPN transfer between the user's OWN accounts. IPN SMS identify the
  //   counterparty only by name (outbound) or not at all (inbound), so step 1's last4 join never
  //   sees them and the transfer was booked as Remittance (spend) + income. Both paths below only claim
  //   a sibling that actually exists — a real remittance to someone else has no inbound leg on
  //   this phone, so it stays spend.
  if (
    (kind === 'instant_transfer_in' || kind === 'instant_transfer_out') &&
    row.logId &&
    row.receivedAtIso
  ) {
    // Opposite direction only, plus own_transfer (a sibling the last4 path already promoted).
    // Never cc_payoff (step 3 owns its funding leg) or plain income (a salary is not a transfer).
    const matchKinds =
      kind === 'instant_transfer_out'
        ? ['instant_transfer_in', 'own_transfer']
        : ['instant_transfer_out', 'own_transfer']

    // 1b. Several signals decide, never one (ownTransferDecision.ts). The candidate is only READ here; it is claimed
    //     below and only when the evidence is strong. Everything found is logged with both rows either way.
    const reference = extractIpnReference(row.rawBody)
    // Two legs arriving together each look before the other has persisted anything: publish this leg first, and
    // look a second time after a short pause when the first look finds nothing.
    await publishTransferLeg(service, { logId: row.logId, kind, amount: row.amount, accountLast4: row.last4 ?? null, ...legFacts, legDirection })
    const lookFor = { userId: row.userId, logId: row.logId, receivedAtIso: row.receivedAtIso, amount: row.amount, kind, reference, referenceHash: row.referenceHash ?? null }
    const candidate = (await findOwnTransferCandidate(service, lookFor)) ?? (await pauseForSibling().then(() => findOwnTransferCandidate(service, lookFor)))
    const mine = row.last4 ?? null
    const theirs = candidate?.accountLast4 ?? null
    const decision = decideOwnTransfer({
      differentAccounts: !!mine && !!theirs && mine !== theirs,
      // The same account on both legs is money passing through the user: never an own transfer.
      sameAccount: (!!mine && !!theirs && mine === theirs) ||
        (await hasOppositeLegOnSameAccount(service, { userId: row.userId, logId: row.logId, receivedAtIso: row.receivedAtIso, amount: row.amount, accountLast4: mine, kind })),
      sameDevice: !!candidate && !!row.deviceId && !!candidate.deviceId && row.deviceId === candidate.deviceId,
      bothOnUsersDevices: !!candidate && !!row.deviceId && !!candidate.deviceId && row.deviceId !== candidate.deviceId,
      amountsEqual: !!candidate && Math.abs(candidate.amount - row.amount) < 0.005,
      withinFee: !!candidate && Math.abs(candidate.amount - row.amount) <= transferFeeTolerance(Math.max(candidate.amount, row.amount)),
      sameReference: candidate?.sameReference ?? false,
      sameCounterpartyHash: !!candidate && !!row.counterpartyHash && row.counterpartyHash === candidate.counterpartyHash,
      counterpartyIsOwnAccount: own.account,
      counterpartyIsProfileName: row.counterpartyIsSelf === true,
      // With a sibling the answer is the one for the two legs' accounts; without one, the one for the one-leg pair.
      answered: candidate ? await rememberedOwnAnswer(service, row.userId, mine, theirs) : oneLegAnswer,
    })
    // A question needs two legs: with no partner there is nothing for the user to confirm, so a lone leg never records one.
    await recordOwnTransferEvidence(service, row.logId, candidate?.id ?? null, !candidate && decision.verdict === 'ask' ? { ...decision, verdict: 'none' } : decision)

    let sibling: PairSibling | null = null
    if (decision.verdict === 'settle' && candidate) {
      sibling = await claimSibling(service, {
        userId: row.userId,
        logId: row.logId,
        receivedAtIso: row.receivedAtIso,
        amount: row.amount,
        accountLast4: mine,
        matchKinds,
        ...legFacts,
        direction: legDirection,
        // Only the leg that was read and decided on may be claimed.
        siblingId: candidate.id,
        publishKind: kind,
        // By reference when both legs carry it (the amounts may differ by the fee), in the reference's wider window;
        // otherwise the exact amount.
        ...(candidate.sameReference && reference ? { kind, reference, windowSeconds: REFERENCE_PAIR_WINDOW_SECONDS } : { kind: 'own_transfer' as const }),
      })
    }

    if (sibling) return finalizeOwnTransferPair(service, row, sibling, row.logId, legDirection)
    // No sibling: genuine income (inbound) or a real remittance (outbound). Falls through.

    // One leg, digits that are the user's own confirmed account, nobody has answered for this pair of tails: the row is
    // booked as its plain kind (the safe default if the user never answers) and the user is asked once.
    if (own.registered && oneLegAnswer === null && !candidate) {
      const { error } = await service
        .from('sms_parse_log')
        .update({ own_transfer_verdict: 'ask_account', own_transfer_candidate: null, own_transfer_signals: ['account'] })
        .eq('id', row.logId)
      if (error) console.warn('[sms/dispatch] one-leg own-account question not recorded', error)
    }
  }
  // 2a. Currency exchange: one event, one row. The debited account is its source and the credited account its
  //     destination, whichever message arrives first; the credit leg never books the account the money left.
  if (kind === 'currency_exchange') {
    const direction = detectLegDirection(normalizeDigits(row.rawBody))
    let sibling = row.logId && row.receivedAtIso
      ? await claimSibling(service, {
          userId: row.userId,
          logId: row.logId,
          receivedAtIso: row.receivedAtIso,
          amount: row.amount,
          accountLast4: row.last4 ?? null,
          ...legFacts,
          // The exchange needs its currency even when it was a guess, as before.
          currency: row.currency,
          kind,
          direction,
        })
      : null
    // The claim knows direction and currency only; the amounts must also agree at the day's rate (QA-37). The nearest
    // leg in time can belong to another exchange: release it and claim the leg that does agree, if one is waiting.
    if (sibling && row.logId && row.receivedAtIso) {
      const rates = await fxRates(service, opts.exchangeRates)
      if (!(await fxSiblingAgrees(service, row, sibling.siblingId, rates))) {
        await unpairLegs(service, row.logId, sibling.siblingId)
        const agreeing = await findAgreeingFxLeg(service, row, direction, rates)
        sibling = agreeing
          ? await claimSibling(service, {
              userId: row.userId, logId: row.logId, receivedAtIso: row.receivedAtIso, amount: row.amount,
              accountLast4: row.last4 ?? null, ...legFacts, currency: row.currency, kind, direction, siblingId: agreeing,
            })
          : null
      }
    }
    const action = fxLegAction(direction, !!sibling?.siblingExpenseId)
    if (sibling?.siblingExpenseId && action.type === 'complete') {
      await completeFxEvent(service, row, sibling.siblingExpenseId, action.set)
      // Both legs' log rows carry the category, not only the one that posted the row.
      return { ...base('transfer_paired', kind), category: 'Currency Exchange' }
    }
    // A sibling that was booked as income is retracted; this leg then posts the one row.
    const retracted = sibling && row.logId ? (await reconcileSibling(service, sibling, row.logId)).needsPost : false
    const posted = await createSmsExpense(service, { ...row, kind, destinationLeg: direction === 'credit' })
    if (posted.error && retracted && sibling && row.logId) await restoreRetractedSibling(service, sibling, row.logId)
    return {
      ...base(sibling ? 'transfer_paired' : 'transfer_single', kind),
      expenseId: posted.expenseId,
      category: 'Currency Exchange',
      error: posted.error,
    }
  }

  // 2. Own transfer — pair the two legs, represent the pair once (non-spend).
  if (kind === 'own_transfer') {
    let sibling: PairSibling | null = null
    let feeLeg: Awaited<ReturnType<typeof findWalletFeeLeg>> = null
    if (row.logId && row.receivedAtIso) {
      const claim = { userId: row.userId, logId: row.logId, receivedAtIso: row.receivedAtIso, amount: row.amount, accountLast4: row.last4 ?? null, ...legFacts, direction: legDirection, kind }
      sibling = await claimSibling(service, claim)
      // The bank leg of a top-up with a fee (it became an own transfer by being a purchase at the user's own wallet):
      // the wallet's credit is smaller, so the exact claim found nothing. Claim only that credit, with the fee tolerance.
      if (!sibling && topUpWallet) {
        feeLeg = await findWalletFeeLeg(service, { userId: row.userId, logId: row.logId, receivedAtIso: row.receivedAtIso, amount: row.amount, wallet: topUpWallet, side: 'debit' })
        if (feeLeg) sibling = await claimSibling(service, { ...claim, matchKinds: [feeLeg.kind], siblingId: feeLeg.id, feeProven: true })
      }
    }
    if (sibling) {
      // This leg funded a credit-card payoff that already posted. The payoff row is the
      // better representation (it drives the debt payment), so post no Transfer row —
      // otherwise the user sees the same money twice, which is the whole bug. Back-fill
      // the funding account the payoff could not know, and keep the fee it took on top.
      if (sibling.siblingKind === 'cc_payoff') return pairFundingLegWithPayoff(service, row, sibling)

      if (!row.logId) return base('transfer_paired', kind)
      const paired = await finalizeOwnTransferPair(service, row, sibling, row.logId, legDirection, destinationLeg)
      if (feeLeg && !paired.error) await postTransferFee(service, row, { fundingLast4: row.last4 ?? null, fundingAmount: row.amount, payoffAmount: feeLeg.amount })
      return paired
    }
    if (!modelOwnTransfer) {
      if (destinationLeg && (await adoptManualTransfer(service, row))) return adoptedLeg(kind)
      const res = await createSmsExpense(service, { ...row, kind, destinationLeg })
      return {
        ...base('transfer_single', kind),
        expenseId: res.expenseId,
        category: 'Transfer',
        error: res.error,
      }
    }
    // Only the model called this an own transfer, and nothing proves it (no sibling, no own wallet, no own digits):
    // it is booked as its plain kind by the direction the message shows, flagged, and the rest of the dispatch runs.
    kind = plainKindForModelOwnTransfer(row.rawBody)
    row = { ...row, kind, smsFlags: [...(row.smsFlags ?? []), 'model_kind_unproven'] }
  }

  // 3. CC payoff → debt payment, funded from the paired bank leg.
  if (kind === 'cc_payoff' && cardLoad) {
    // No debt is reduced: the row is a non-spend Top up into the card, with no source account. The log keeps kind
    // cc_payoff so a funding transfer out can still pair with it under the repayment guards.
    const res = await createSmsExpense(service, { ...row, kind, categoryOverride: 'Top up', cardLoad: true, smsFlags: [...(row.smsFlags ?? []), 'card_load'] })
    return { ...base('expense', kind), expenseId: res.expenseId, category: 'Top up', error: res.error }
  }
  if (kind === 'cc_payoff') {
    // Claim the funding leg. Paying a card by Instapay emits two SMS — the funding bank
    // ("12,012 sent to ••2016", which step 1 reclassifies to own_transfer because the
    // counterparty is the user's own card) and the card bank ("12,000 received"). They
    // are the same money, so without this the user sees the payoff twice; the amounts
    // differ only by the transfer fee, which the pairing guards allow only when the digits or the reference agree.
    //
    // Decide first, retire second: the claim only READS the funding leg. Its row is retired once the repayment is
    // known to post. When the repayment needs the user's answer the claim is released and the funding row is left
    // exactly as it was, so the funding account is not lost.
    let claimed: PairSibling | null = null
    let funding: CcPayoffFundingLeg | null = null
    if (row.logId && row.receivedAtIso) {
      claimed = await tryPairLeg(service, {
        userId: row.userId,
        logId: row.logId,
        receivedAtIso: row.receivedAtIso,
        amount: row.amount,
        accountLast4: row.last4 ?? null,
        ...legFacts,
        direction: legDirection,
        kind,
      })
      if (claimed) funding = await readCcPayoffFundingLeg(service, claimed)
    }
    const releaseClaim = async () => {
      if (claimed && row.logId) await unpairLegs(service, row.logId, claimed.siblingId)
    }

    const res = await createSmsDebtPayment(service, row, { fundingLast4: funding?.fundingLast4, userConfirmed: opts.userConfirmed, cardDebtId: opts.cardDebtId })
    if (res.needsConfirm) {
      // Ambiguous (several cards, foreign currency, gold): never guess a debt. The row waits for the user (pending
      // confirmation); /confirm re-runs this with userConfirmed (and the card the user picked, if any), which books the
      // repayment against the only card or the picked one; only what is still ambiguous takes the plain fallback below.
      if (!opts.userConfirmed) {
        await releaseClaim()
        return { ...base('awaiting_confirmation', kind), confirmReason: 'cc_ambiguous' }
      }
      // Confirmed but still no single card (several and none picked, or a currency the debt cannot take): post a non-spend
      // CC Payoff expense with NO card linkage (last4 null) so spend totals stay correct. No debt is reduced. The money did leave the funding account, so that account
      // is carried onto the expense and the funding row is retired now.
      const fundingPaymentMethodId = await resolveExactPaymentMethod(service, row.userId, funding?.fundingLast4)
      const fb = await createSmsExpense(service, { ...row, kind, last4: null, fundingPaymentMethodId })
      if (claimed && row.logId && !fb.error) await retireCcPayoffFundingLeg(service, claimed, row.logId)
      else await releaseClaim()
      return { ...base('expense', kind), expenseId: fb.expenseId, category: 'CC Payoff', error: fb.error }
    }
    if (res.error) {
      await releaseClaim()
    } else if (claimed && row.logId) {
      await retireCcPayoffFundingLeg(service, claimed, row.logId)
    }

    // The fee the funding bank took on top. It is real spend and must count — only the
    // payoff itself is non-spend. Derivable only from the pair. Here `row` is the payoff.
    // A repayment that failed to book posts no fee: the retry posts the fee with the repayment, once.
    if (!res.error) {
      await postTransferFee(service, row, {
        fundingLast4: funding?.fundingLast4 ?? null,
        fundingAmount: funding?.fundingAmount ?? null,
        payoffAmount: row.amount,
      })
    }

    return {
      ...base('debt_payment', kind),
      expenseId: res.expenseId,
      debtPaymentId: res.debtPaymentId,
      category: 'CC Payoff',
      error: res.error,
    }
  }

  // 3b. Installment payment → debt payment against a matching installment plan.
  if (kind === 'installment_payment') {
    const res = await createSmsInstallmentPayment(service, row)
    if (res.needsConfirm) {
      // Couldn't confidently pick a plan: wait for the user (pending confirmation). Once confirmed, book a plain
      // non-spend Installment expense (no debt reduced); the user assigns it to a plan via
      // the in-view banner / review UI. Never guess which plan a payment belongs to.
      if (!opts.userConfirmed) return { ...base('awaiting_confirmation', kind), confirmReason: 'cc_ambiguous' }
      const fb = await createSmsExpense(service, { ...row, kind, last4: null })
      return { ...base('expense', kind), expenseId: fb.expenseId, category: 'Installment', error: fb.error }
    }
    return {
      ...base('debt_payment', kind),
      expenseId: res.expenseId,
      debtPaymentId: res.debtPaymentId,
      category: 'Installment',
      error: res.error,
    }
  }

  // 3.5 Decline / refund. A decline moved no money: it never reads or changes a row it did not create (I2), and books
  //     one net-zero row of its own. A refund (reversal wording included) stamps one earlier message's row, matched
  //     from messages (I1), and with no match is booked outside income and outside spending, flagged, and asks.
  if (kind === 'refund' || kind === 'declined') {
    if (isDeclineMessage(kind, row.rawBody)) {
      // A repeat of the same decline within 3 days acknowledges against the earlier decline's own row, only.
      const twin = await findDeclineTwin(service, row)
      if (twin) {
        return { ...base('refund_matched', kind), expenseId: twin.id, category: twin.category }
      }
      // Booked as kind `declined` even when the tier said refund: a refund-kind row would take the income path.
      const res = await createSmsExpense(service, {
        ...row,
        kind: 'declined',
        refundMark: { refundKind: 'declined', day: row.day },
        noProvisionalAccount: true,
      })
      return {
        ...base('expense', 'declined'),
        expenseId: res.expenseId,
        category: mapKindToCategory('declined', row.categoryHint, row.rawBody),
        error: res.error,
      }
    }
    // Duplicate guard: the same refund re-sent as differently-worded SMS. A strict twin (same known reference, or
    // received within 10 minutes) is acknowledged against its stamped row. A loose twin (same amount and card already
    // stamped, nothing proving the same event) matches nothing: the refund is booked unmatched and asks.
    const twin = await findRefundedTwin(service, row)
    if (twin?.strict) {
      return { ...base('refund_matched', kind), expenseId: twin.id, category: twin.category }
    }
    const original = twin ? null : await findRefundOriginal(service, row, opts.exchangeRates)
    if (original) {
      const { error, stamped } = original.refundedAmount == null
        ? await markExpenseRefunded(service, original.id, 'refunded', row.day, row.logId)
        : await markExpensePartiallyRefunded(service, original.id, original.refundedAmount, row.logId)
      // A concurrent stamp won: nothing was reversed here, so the refund asks like any unmatched one.
      if (error || stamped) return { ...base('refund_matched', kind), expenseId: original.id, category: original.category, error }
    }
    // No purchase matched: on a credit card the money still lowers what is owed, as a card credit that asks.
    const credit = twin ? null : await bookCardCredit(service, row, opts.exchangeRates)
    if (credit) return { ...base(credit.outcome, kind), ...credit }
    const res = await createSmsExpense(service, { ...row, kind, unmatchedRefund: true, smsFlags: ['refund_unmatched'] })
    return {
      ...base('refund_unmatched', kind),
      expenseId: res.expenseId,
      category: mapKindToCategory(kind, row.categoryHint, row.rawBody),
      error: res.error,
    }
  }

  // 4. Income → salary matching. A confident match posts the ACTUAL received
  //    amount as an event LINKED to the recurring template (templateId), so the
  //    income tab can show projected vs actual (on-time/late/±Δ). A close-but-off
  //    match (e.g. a raise) asks the user first; on confirm we post it linked too.
  //    Only a genuinely new credit is captured as unlinked one-time income.
  if (isIncomeKind(kind)) {
    // Cash the user put in at a machine is their own money moving: booked as a transfer from Cash, never matched to a salary.
    if (row.smsFlags?.includes('cash_deposit')) {
      const res = await createSmsExpense(service, { ...row, kind: 'own_transfer', destinationLeg: true, fromCash: true, cleanTitle: 'Cash deposit' })
      return { ...base('transfer_single', kind), expenseId: res.expenseId, category: 'Transfer', error: res.error }
    }
    const decision = await matchSalary(service, {
      userId: row.userId,
      amount: row.amount,
      currency: row.currency,
      day: row.day,
      exchangeRates: opts.exchangeRates,
      body: row.rawBody,
      counterparty: row.merchant ?? null,
    })
    // A payday marked received by hand becomes this message (after the salary prompt when the amounts differ).
    if (decision.outcome === 'adopt' || (decision.outcome === 'confirm' && decision.eventId && opts.userConfirmed)) {
      const res = await createSmsExpense(service, { ...row, kind, templateId: decision.sourceId, occurrenceDate: decision.occurrenceDate, adoptEventId: decision.eventId })
      return { ...base('income', kind), incomeId: res.incomeId, matchedSourceId: decision.sourceId, error: res.error }
    }
    if (decision.outcome === 'matched' || (decision.outcome === 'confirm' && opts.userConfirmed)) {
      // Stamping the payday is what makes the event pair deterministically. Without it
      // `buildOccurrences` falls back to POSITIONAL pairing, and a paycheck banked days
      // late fills the wrong month's payday while its own shows as missed.
      const res = await createSmsExpense(service, {
        ...row,
        kind,
        templateId: decision.sourceId,
        occurrenceDate: decision.occurrenceDate,
      })
      return { ...base('income', kind), incomeId: res.incomeId, matchedSourceId: decision.sourceId, error: res.error }
    }
    if (decision.outcome === 'confirm') {
      return { ...base('income_matched', kind), matchedSourceId: decision.sourceId, confirmReason: 'salary' }
    }
    // Not a salary: the credit may be the bank's side of a Transfer the user already entered (ui-1210 T-2).
    if (await adoptManualTransfer(service, row)) return adoptedLeg(kind)
    const res = await createSmsExpense(service, { ...row, kind })
    return { ...base('income', kind), incomeId: res.incomeId, error: res.error }
  }

  // 5. ATM withdrawal → non-spend (category mapped in createSmsExpense).
  if (kind === 'atm_withdrawal') {
    const res = await createSmsExpense(service, { ...row, kind })
    return { ...base('atm', kind), expenseId: res.expenseId, category: 'ATM Cash Withdrawal', error: res.error }
  }

  // 6. Purchase / online purchase → subscription linking, then expense.
  let linkedSubscriptionId: string | null = null
  if (kind === 'purchase' || kind === 'online_purchase') {
    const sub = await matchSubscription(service, {
      userId: row.userId,
      merchant: row.merchant,
      merchantNormalized: row.merchantNormalized,
      amount: row.amount,
      currency: row.currency,
      day: row.day,
      exchangeRates: opts.exchangeRates,
    })
    if (sub) {
      linkedSubscriptionId = sub.subscriptionId
      // The charge matched a DIFFERENT catalog plan. Never auto-applied (a proration or
      // promo can look like a switch) — park it on the row so the app can prompt, and only
      // when nothing is already pending so a re-charge doesn't overwrite an earlier detection.
      if (sub.planChange) {
        await service
          .from('subscriptions')
          .update({
            pending_plan_id: sub.planChange.planId,
            pending_amount: sub.planChange.chargedAmount,
            pending_plan_from: row.day,
          })
          .eq('id', sub.subscriptionId)
          .is('pending_plan_id', null)
      }
    }
  }

  const res = await createSmsExpense(service, {
    ...row,
    kind,
    linkedSubscriptionId,
    categoryOverride: linkedSubscriptionId ? 'Subscription' : null,
  })
  if (res.expenseId && !res.error && !row.refundMark && (kind === 'purchase' || kind === 'online_purchase' || kind === 'instant_transfer_out')) {
    await adoptEarlierUnmatchedRefund(service, row, res.expenseId)
  }
  return {
    ...base(linkedSubscriptionId ? 'subscription' : 'expense', kind),
    expenseId: res.expenseId,
    category: linkedSubscriptionId ? 'Subscription' : null,
    linkedSubscriptionId,
    error: res.error,
  }
}

/** The caller's rates, with USD/EGP replaced by the live official rate the price cron stores when it has one. */
async function fxRates(service: ServiceClient, exchangeRates: Record<string, number>): Promise<Record<string, number>> {
  const { data } = await service.from('asset_prices').select('price').eq('symbol', 'OFFICIAL_USD').eq('currency', 'EGP').maybeSingle()
  const live = Number(data?.price)
  return Number.isFinite(live) && live > 0 ? { ...exchangeRates, USD_EGP: live } : exchangeRates
}

const fxFacts = (r: { amount: unknown; currency: unknown; account_last4: unknown }) => ({
  amount: Number(r.amount),
  currency: (r.currency as string | null) ?? null,
  last4: (r.account_last4 as string | null) ?? null,
})

/** Reads the claimed sibling leg and checks the two legs are one exchange. A missing row leaves the pair standing. */
async function fxSiblingAgrees(service: ServiceClient, row: SmsRowData, siblingId: string, rates: Record<string, number>): Promise<boolean> {
  const { data: other } = await service.from('sms_parse_log').select('amount, currency, account_last4').eq('id', siblingId).maybeSingle()
  if (!other) return true
  return fxLegsAgree({ amount: row.amount, currency: row.currency, last4: row.last4 ?? null }, fxFacts(other), rates)
}

/**
 * The unpaired opposite leg within the pairing window whose amount agrees at the rate, nearest in time first.
 * ponytail: reads at most 10 legs in the pairing window; a user converts a handful of times a day at most.
 */
async function findAgreeingFxLeg(
  service: ServiceClient,
  row: SmsRowData,
  direction: string | null,
  rates: Record<string, number>,
): Promise<string | null> {
  if (!direction || !row.logId || !row.receivedAtIso) return null
  const at = new Date(row.receivedAtIso).getTime()
  const { data } = await service
    .from('sms_parse_log')
    .select('id, amount, currency, account_last4, received_at')
    .eq('user_id', row.userId)
    .eq('kind', 'currency_exchange')
    .eq('leg_direction', direction === 'credit' ? 'debit' : 'credit')
    .is('paired_log_id', null)
    .neq('id', row.logId)
    .gte('received_at', new Date(at - PAIR_WINDOW_SECONDS * 1000).toISOString())
    .lte('received_at', new Date(at + PAIR_WINDOW_SECONDS * 1000).toISOString())
    .limit(10)
  const self = { amount: row.amount, currency: row.currency, last4: row.last4 ?? null }
  const hit = ((data ?? []) as Array<{ id: string; amount: unknown; currency: unknown; account_last4: unknown; received_at: string }>)
    .filter((r) => r.currency && self.currency && String(r.currency).toUpperCase() !== self.currency.toUpperCase())
    .filter((r) => fxLegsAgree(self, fxFacts(r), rates))
    .sort((a, b) => Math.abs(new Date(a.received_at).getTime() - at) - Math.abs(new Date(b.received_at).getTime() - at))[0]
  return hit?.id ?? null
}
