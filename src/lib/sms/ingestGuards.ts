import crypto from 'crypto'
import { normalizeDigits } from '@/lib/sms/normalizeDigits'
import { isNonTransaction, type NonTransactionReason } from '@/lib/sms/patterns/preFilter'
import { Constants } from '@/lib/supabase/database.types'
import type { Database } from '@/lib/supabase/database.types'
import type { ServiceClient } from '@/lib/supabase/service'
import { ALL_PATTERN_SETS } from '@/lib/sms/patterns'
import { PAYMENT_BRANDS, normalizeBrandToken } from '@/lib/payment/paymentMethodDefaults'
import type { SmsTxResult } from '@/lib/sms/dispatch'

type CurrencyCode = Database['public']['Enums']['currency_code']

const HASH_BUCKET_MS = 2 * 60_000
const DEFAULT_TIMEZONE = 'Africa/Cairo'
const MAX_AMOUNT = 1_000_000_000
const MAX_FUTURE_DAYS = 2
const MAX_PAST_DAYS = 400
const STALE_PROCESSING_MS = 90_000
/** Longer messages are cut to this (the money and the date sit at the front) instead of being refused forever. */
export const MAX_SMS_BODY_CHARS = 2000

/**
 * Dedup hash over the RAW SMS body as received (whitespace and case folded only; never bidi/digit-normalised,
 * so a retry from any build hashes the same). Matching and learning use `normalizeSmsText`, not this.
 * Dedup hash over the normalized SMS body plus the receive time rounded to a ~2 minute bucket, so a
 * client retry of one SMS collapses while the same "debited EGP 99.00 for NETFLIX" a month later does not.
 * Without a client timestamp only the body is hashed: the server clock would differ on every retry.
 */
export function computeSmsHash(message: string, receivedAt?: string, eventId?: string): string {
  if (eventId) return hashForEvent(message, eventId)
  // QA-31: with no capture id the retry identity is the capture second, not a 2-minute bucket, so a second identical
  // text captured at another time gets its own claim and reaches the book-and-flag rule (I5) instead of being dropped.
  const second = captureSecond(receivedAt)
  return second
    ? crypto.createHash('sha256').update(`${foldBody(message)}|cap:${second}`).digest('hex')
    : hashForBucket(message, undefined, 0)
}

const foldBody = (message: string): string => message.trim().replace(/\s+/g, ' ').toLowerCase()

/** A capture id is the exact retry identity: twin purchases (different ids) both book, a retry (same id) collapses. */
function hashForEvent(message: string, eventId: string): string {
  return crypto.createHash('sha256').update(`${foldBody(message)}|evt:${eventId.toLowerCase()}`).digest('hex')
}

/**
 * The text alone, with the same folding as the capture-id hash and over the same raw message. Unlike `sms_hash` it does
 * not change with the capture id, so a copy re-sent under a new id still carries it (I5).
 */
export function computeBodyHash(message: string): string {
  return crypto.createHash('sha256').update(foldBody(message)).digest('hex')
}

/**
 * The text a message's hashes are taken over when it is processed as piece `index` of `total` (QA-32). One piece is
 * the message itself, so a single-movement message hashes exactly as before. Several pieces carry their ordinal, so
 * two identical statements in one message are two claims, and a retry of the message cuts and hashes the same way.
 */
export function segmentIdentity(rawMessage: string, index: number, total: number): string {
  return total > 1 ? `${rawMessage}|seg:${index}` : rawMessage
}

/**
 * The capture time the phone reported, cut to the whole second, or null when it sent none or an unreadable one. Never
 * the server clock: a retry would get a different value and the same-capture index would never match.
 */
export function captureSecond(receivedAt: string | undefined): string | null {
  const ms = receivedAt ? Date.parse(receivedAt) : NaN
  return Number.isFinite(ms) ? new Date(Math.floor(ms / 1000) * 1000).toISOString() : null
}

function hashForBucket(message: string, receivedAt: string | undefined, offset: number): string {
  const normalized = message.trim().replace(/\s+/g, ' ').toLowerCase()
  const ms = receivedAt ? Date.parse(receivedAt) : NaN
  const bucket = Number.isFinite(ms) ? `|${Math.floor(ms / HASH_BUCKET_MS) + offset}` : ''
  return crypto.createHash('sha256').update(normalized + bucket).digest('hex')
}

/**
 * Hashes older builds stored for a body with Arabic digits (they hashed the digit-normalised text). A retry
 * is a duplicate if EITHER the raw-body hash or one of these is already held. Empty for ASCII-digit bodies.
 */
export function computeLegacySmsHashes(rawMessage: string, receivedAt?: string): string[] {
  const legacy = normalizeDigits(rawMessage)
  return legacy === rawMessage ? [] : [hashForBucket(legacy, receivedAt, 0)]
}

/**
 * The 2-minute-bucket hashes rows stored before QA-31 carry for this text (this bucket and its neighbours). The caller
 * accepts a match only for the same capture second, so they recognise a retry of an old row and nothing else.
 */
export function computeNeighbourSmsHashes(message: string, receivedAt?: string, eventId?: string): string[] {
  if (eventId) return []
  if (!receivedAt || !Number.isFinite(Date.parse(receivedAt))) return []
  return [-1, 0, 1].map((offset) => hashForBucket(message, receivedAt, offset))
}

/** Calendar day (yyyy-MM-dd) of an instant in the given timezone. */
export function smsLocalDay(iso: string, timeZone: string = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
}

export type SmsPlausibilityIssue = 'implausible_amount' | 'implausible_date'

/** No real SMS carries a non-positive or absurd amount. */
export function isPlausibleAmount(amount: number | null | undefined): amount is number {
  return typeof amount === 'number' && Number.isFinite(amount) && amount > 0 && amount <= MAX_AMOUNT
}

/** A transaction day that is not more than 2 days ahead and not more than 400 days back. */
export function isPlausibleDay(day: string, nowMs: number = Date.now()): boolean {
  const dayMs = Date.parse(`${day}T00:00:00Z`)
  const dayLength = 86_400_000
  return Number.isFinite(dayMs) && dayMs <= nowMs + MAX_FUTURE_DAYS * dayLength && dayMs >= nowMs - MAX_PAST_DAYS * dayLength
}

/** Rejects what no real SMS carries: non-positive or absurd amounts and dates far from today. */
export function smsPlausibilityIssue(amount: number, day: string, nowMs: number = Date.now()): SmsPlausibilityIssue | null {
  if (!isPlausibleAmount(amount)) return 'implausible_amount'
  return isPlausibleDay(day, nowMs) ? null : 'implausible_date'
}

/**
 * The day a message is booked on, and whether it is a fallback. A date can never reject a message (I6), so an
 * untrustworthy one falls back: the body's own day when plausible, else the capture day, else the server's arrival day.
 * `unsure` is set only when a date the message printed (or the capture time the phone sent) could not be believed; a
 * message that prints no date and was captured on a believable day is simply dated by its capture, with no flag.
 * `arrivalDay` must come from the server clock, never from the client's reported time.
 */
export function resolveSmsDay(i: { bodyDay: string | null; captureDay: string | null; arrivalDay: string; nowMs?: number }): { day: string; unsure: boolean; source: 'body' | 'capture' | 'arrival' } {
  const nowMs = i.nowMs ?? Date.now()
  // A message is never received before its transaction: a printed day after the capture day is the bank's clock or
  // posting date, not the purchase day (QA-47). ISO days compare as strings.
  if (i.bodyDay && isPlausibleDay(i.bodyDay, nowMs)) {
    if (i.captureDay && isPlausibleDay(i.captureDay, nowMs) && i.bodyDay > i.captureDay) return { day: i.captureDay, unsure: false, source: 'capture' }
    return { day: i.bodyDay, unsure: false, source: 'body' }
  }
  const printedDateFailed = i.bodyDay != null
  if (i.captureDay && isPlausibleDay(i.captureDay, nowMs)) return { day: i.captureDay, unsure: printedDateFailed, source: 'capture' }
  return { day: i.arrivalDay, unsure: printedDateFailed || i.captureDay != null, source: 'arrival' }
}

const DAY_MS = 86_400_000

/** True when a booked day sits more than 2 days from the day the capture time gives, so the capture time is not what dated the row. */
export function dayDiffersFromCapture(bookedDay: string, captureIso: string, timeZone: string): boolean {
  const a = Date.parse(`${bookedDay}T00:00:00Z`)
  const b = Date.parse(`${smsLocalDay(captureIso, timeZone)}T00:00:00Z`)
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) > 2 * DAY_MS
}

const SUPPORTED = new Set<string>(Constants.public.Enums.currency_code)

/** The DB currency enum member for a code, or null when it is not one. */
export function toSupportedCurrency(code: string | null | undefined): CurrencyCode | null {
  const upper = code?.trim().toUpperCase()
  return upper && SUPPORTED.has(upper) ? (upper as CurrencyCode) : null
}

/** A claim row that can never finish: a failed attempt, or a `processing` row whose function is long dead. */
export function isStaleClaim(status: string | null, parsedAt: string | null, nowMs: number = Date.now()): boolean {
  if (status === 'failed') return true
  return status === 'processing' && !!parsedAt && nowMs - Date.parse(parsedAt) > STALE_PROCESSING_MS
}

/** The pre-filter verdict, skipped when a curated pattern already recognised a real transaction (a purchase at "VODAFONE BUNDLE"). */
export function nonTransactionReason(message: string, curatedMatched: boolean): NonTransactionReason | null {
  return curatedMatched ? null : isNonTransaction(message)
}

/** True when a ledger row already references this log row, so retiring the claim would post it a second time. */
export async function hasPostedTransaction(service: ServiceClient, userId: string, logId: string): Promise<boolean> {
  const [expense, income] = await Promise.all([
    service.from('expenses').select('id').eq('user_id', userId).eq('sms_log_id', logId).limit(1),
    service.from('income_events').select('id').eq('user_id', userId).eq('sms_log_id', logId).limit(1),
  ])
  return (expense.data?.length ?? 0) > 0 || (income.data?.length ?? 0) > 0
}

/** A claim whose first delivery has not finished: the sender must keep its queued copy until that run ends. */
export function isClaimInFlight(status: string | null): boolean {
  return status === 'processing'
}

/** Not a 2xx: the device drain deletes the item on any success, and the first run may still die. */
export function claimInProgressResponse(): Response {
  return Response.json({ ok: false, reason: 'in_progress', retry: true }, { status: 409 })
}

/** Replaces every run of 4+ digits (a one-time code, a card tail) with '#', keeping the wording for the corpus. */
export function maskOtpDigits(message: string): string {
  return message.replace(/\d{4,}/g, '#')
}

const CREDIT_KINDS = new Set<string>(['income', 'instant_transfer_in', 'refund'])

export type SenderCheck = 'ok' | 'mismatch' | 'absent'

/**
 * Credits are auto-booked from a spoofable alphanumeric sender. When a sender IS present, a credit from a sender that is
 * not a known sender id is held for the user (the existing awaiting_confirmation path). "Known" is the matched bank's own
 * ids; a bank with none of its own (the generic Bank / Credit Card / Transfer / Currency Exchange sets, or a bank only
 * a template or the AI knows) falls back to every known bank sender id, so a real bank's sender is never held but an
 * arbitrary spoofed one is. A sender that IS, in full, the name of a bank or wallet in the brand catalogue ("AlRajhiBank",
 * "Banque Misr", "ADIB EGYPT") is a real institution too: without it every credit from a bank no code pattern covers was
 * held, and so was a bank whose wording another bank's pattern happens to match. Whole-sender equality only, never
 * containment, so "AlRajhiBank-Gift" is still held. An empty sender (iOS never sends one) is reported as 'absent' so the
 * caller only counts it: it never changes how the SMS is booked.
 */
export function checkCreditSender(bank: string | null | undefined, kind: string | null | undefined, sender: string | null | undefined): SenderCheck {
  if (!kind || !CREDIT_KINDS.has(kind)) return 'ok'
  const given = sender?.trim().toUpperCase()
  if (!given) return 'absent'
  const idsOf = (sets: typeof ALL_PATTERN_SETS) => sets.flatMap((set) => set.senderIds.map((id) => id.toUpperCase()))
  const own = idsOf(ALL_PATTERN_SETS.filter((set) => set.bank === bank))
  const known = own.length > 0 ? own : idsOf(ALL_PATTERN_SETS)
  // A real sender id often carries a suffix or prefix ("CIB-EG", "HSBC EG"): match on whole tokens, never substrings.
  const tokens = given.split(/[\s\-_.:]+/).filter(Boolean)
  const squashed = given.replace(/[^A-Z0-9\u0600-\u06FF]/g, '')
  if (known.some((id) => id === given || id.replace(/[^A-Z0-9\u0600-\u06FF]/g, '') === squashed || tokens.includes(id))) return 'ok'
  return CREDIT_SENDER_BRANDS.has(normalizeBrandToken(given)) ? 'ok' : 'mismatch'
}

/**
 * The institutions that send money-in messages, normalised: a bank by any of its names, a wallet or prepaid card by its
 * own name only. A wallet's id and aliases are its parent's name ("vodafone", "etisalat"), which is also the telecom's
 * sender for bonus and bundle messages, never a credit.
 */
const CREDIT_SENDER_BRANDS: ReadonlySet<string> = new Set(
  Object.values(PAYMENT_BRANDS)
    .flatMap((b) => b.type === 'bank_account' ? [b.name, b.full, ...(b.aliases ?? [])]
      : b.type === 'wallet' || b.type === 'prepaid_card' ? [b.name, b.full] : [])
    .filter((t): t is string => Boolean(t))
    .map(normalizeBrandToken)
    .filter((t) => t.length >= 3),
)

/** The dispatcher outcome for a credit held for confirmation: nothing posted, the row stays claimable by /confirm. */
export function heldForConfirmation(kind: SmsTxResult['kind']): SmsTxResult {
  return {
    outcome: 'awaiting_confirmation', kind, expenseId: null, incomeId: null, debtPaymentId: null, category: null,
    confirmReason: null, matchedSourceId: null, linkedSubscriptionId: null, error: null,
  }
}

/** Text only a model's answer (or an injection imitating one) carries; no bank prints JSON. */
const MODEL_OUTPUT_SYNTAX = /[{}]|"is_transaction"|"amount"\s*:/i
/** Wording a money-in message prints; the AI's credit reading must be backed by one. */
const MONEY_IN_WORDING =
  /\b(?:credit(?:ed)?|received|deposit(?:ed)?|refund(?:ed)?|revers(?:ed|al)|added|incoming|inward|salary|cash\s*back)\b|[إا]ضافة|[أا]ضيف|[إا]يداع|استلام|استرداد|وارد|إلى\s+حسابك|لحسابك|لحسابكم/i

/**
 * Whether an AI reading is backed by the message itself (QA-14): the body carries no model-output syntax, the amount is
 * a number the body prints, and a money-in reading has money-in wording and no debit ledger sign. Pure; a false
 * result holds the message for the user, it never rejects it.
 */
export function aiReadingGrounded(amount: number, kind: string | null | undefined, message: string): boolean {
  const body = normalizeDigits(message)
  if (MODEL_OUTPUT_SYNTAX.test(body)) return false
  // Some banks drop the leading zero ("USD .75"), so a dot-led number is read too, as an extra reading: "LE.250" still
  // reads 250, and the cents of "4,321.09" are never a number on their own.
  const printed = [...body.matchAll(/\d[\d,]*(?:\.\d+)?/g), ...body.matchAll(/(?<![\d,.])\.\d+/g)].map((m) => Number(m[0].replace(/,/g, '')))
  if (!printed.some((n) => Math.abs(n - amount) < 0.005)) return false
  if (kind && CREDIT_KINDS.has(kind)) {
    if (/\d[\d,]*(?:\.\d+)?-(?!\d)/.test(body) && !/\d\+/.test(body)) return false
    // A "+" closing this very amount is a statement's own credit sign ("EGP 1,000.00+"); "1+1" is not one.
    return MONEY_IN_WORDING.test(body) || [...body.matchAll(/(\d[\d,]*\.\d{2})\+(?!\d)/g)].some((m) => Math.abs(Number(m[1].replace(/,/g, '')) - amount) < 0.005)
  }
  return true
}

export const isCreditKind = (kind: string | null | undefined): boolean => !!kind && CREDIT_KINDS.has(kind)

/**
 * True when this user already had a booked message from this sender: the statistics drain records the sender's
 * currency for every booked message under the same key (sms_sender_currency). No key means the sender is unknown.
 */
export async function senderKnownForUser(service: ServiceClient, userId: string, senderKey: string | null): Promise<boolean> {
  if (!senderKey) return false
  const { data, error } = await service.from('sms_sender_currency').select('sender').eq('user_id', userId).eq('sender', senderKey).limit(1)
  // A failed read counts as unknown: the cost is one confirm tap, never a booked forgery.
  if (error) return false
  return (data?.length ?? 0) > 0
}
