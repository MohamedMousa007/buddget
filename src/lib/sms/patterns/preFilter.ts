/**
 * Deterministic non-transaction rejector — runs BEFORE any pattern or AI work.
 *
 * Kills the false-flag class where an SMS merely mentions money (telecom quota
 * ads, OTPs, balance inquiries) at ~0ms and zero AI cost. Conservative by
 * design: any message containing a strong transaction verb is NEVER rejected
 * here — it proceeds to the pattern/AI tiers.
 */

import { TXN_KEYWORD_RE } from '@/lib/sms/patterns/currency'
import { normalizeDigits } from '@/lib/sms/normalizeDigits'
import { isCollectedNotice } from '@/lib/sms/collectedNotice'

export type NonTransactionReason = 'otp' | 'marketing' | 'balance_only' | 'collected_notice'

/** Strong transaction verbs (EN + AR, Egypt + Gulf) — presence means "let the
 * parsers decide". Shared with the currency vocab so coverage stays in sync. */
const TXN_VERBS = TXN_KEYWORD_RE

const OTP_RE =
  /(\bOTP\b|one[\s-]?time\s+(?:pass(?:word|code)?|pin|code)|verification\s+code|activation\s+code|do\s+not\s+share|never\s+share|\buse\s+code\b|رمز\s*التحقق|رمز\s*التفعيل|كود\s*(?:التحقق|التفعيل|الأمان)|كلمة\s*(?:السر|المرور)|لا\s*تشارك)/i

/** An OTP keyword followed by a 4-8 digit code (not part of an amount): the message carries a secret, not a receipt. */
const OTP_CODE_RE =
  /(?:\bOTP\b|pass(?:word|code)|\bpin\b|\bcode\b|رمز|كود|كلمة\s*(?:السر|المرور))\D{0,50}\b\d{4,8}\b(?![.,]\d)/i

/** The code first: "482913 is your OTP for payment of EGP 500". Kept tight so a reference number ahead of a "never share your OTP" footer is not read as a code. */
const CODE_FIRST_RE = /\b\d{4,8}\b(?![.,]\d)\s+(?:is|هو)\s+(?:your|the)\b[^.\d]{0,30}?(?:OTP|one[\s-]?time|pass(?:word|code)|\bcode\b|\bpin\b)/i

/** A card-authorisation reference printed on a purchase receipt: a code, but not a secret. */
const AUTH_REF_RE = /\b(?:auth(?:orization|orisation)?|approval)\s*(?:code|no\.?|number|#)?\s*:?\s*\d{4,8}\b/gi

function carriesOtpCode(text: string): boolean {
  const withoutAmounts = text
    .replace(AUTH_REF_RE, ' ')
    .replace(/(?:EGP|SAR|AED|KWD|QAR|OMR|BHD|USD|EUR|GBP|LE|(?<![a-z])SR)\s*[\d,]+(?:\.\d+)?/gi, ' ')
    .replace(/[\d,]+(?:\.\d+)?\s*(?:EGP|SAR|AED|KWD|QAR|OMR|BHD|USD|EUR|GBP|LE)\b/gi, ' ')
  return OTP_CODE_RE.test(withoutAmounts) || CODE_FIRST_RE.test(withoutAmounts)
}

const MARKETING_RE =
  /(\boffer\b|\bbundle\b|\bquota\b|\bpromo(?:tion)?\b|\bvoucher\b|\bdiscount\b|%\s*off|recharge\s+now|renew\s+(?:your\s+)?(?:bundle|plan|subscription)|subscribe\s+(?:now|to)|congratulations|you\s+(?:won|have\s+won)|valid\s+until|limited\s+time|(?:^|[^\u0600-\u06FF])عرض|(?:^|[^\u0600-\u06FF])باقة|اشترك|جدد\s*باقتك|خصم\s*\d+\s*%|مبروك|للمزيد\s*اتصل)/i

/** Cashback / prize ads that carry transfer vocabulary, so the transaction-verb override would let them through to the AI tier. */
const PROMO_AD_RE = /(?:كاش\s*باك\s*(?:مضمون|لحد)|تكسب\s*كاش\s*باك|chance\s+to\s+win|get\s+cashback\s+up\s+to)/i

/**
 * A completed-transfer statement ("5000 L.E were successfully transferred to ...", "تم تحويل ... بنجاح"). Wallet providers
 * end real receipts with a prize or cashback line ("get a chance to win a gold coin"), which must not turn the receipt
 * into an ad.
 */
const COMPLETED_TRANSFER_RE =
  /(?:(?:was|were|been)\s+(?:successfully\s+)?(?:transferred|sent|paid)|successfully\s+(?:transferred|sent|paid)|تم\s*(?:تحويل|إرسال)[^.]{0,80}?بنجاح)/i

const BALANCE_ONLY_RE =
  /(available\s+balance|current\s+balance|account\s+balance|balance\s+(?:is|inquiry)|رصيدك\s*(?:الحالي|المتاح)|الرصيد\s*(?:الحالي|المتاح)|استعلام\s*(?:عن\s*)?(?:ال)?رصيد)/i

/**
 * Balance-notification clauses — "Your available balance is EGP 36,183.18",
 * "Avl Bal is AED 15,234.50", "الرصيد المتاح : EGP 2700.03".
 *
 * Exported because two callers need them and must agree:
 *  - `hasNonBalanceAmount` below, so a real transaction that merely *ends* with a balance line
 *    is not mis-rejected as a balance-only SMS.
 *  - the learn-time wrong-token gate, which rejects a generated regex whose amount capture
 *    lands INSIDE one of these clauses. Grabbing the trailing balance instead of the amount is
 *    the single most common systematic misparse, and nearly every message in the corpus ends
 *    with one of these.
 *
 * Note: these carry the `g` flag, so callers that use `.exec`/`.test` in a loop must reset
 * `lastIndex` or use `matchAll`, which does it for them.
 */
export const BALANCE_CLAUSE_PATTERNS: readonly RegExp[] = [
  // EN: "Your available/current/account/card balance/limit [on account ***9044] is EGP 36,183.18"
  /(?:your\s+)?(?:available|current|account|card)\s+(?:international\s+)?(?:balance|limit)(?:\s+(?:on|in|of|for)\s+(?:your\s+)?(?:account|card|a\/c)\s+[\dX*\-]*)?(?:\s+(?:to\s+use\s+)?is\s*|:?\s*)[A-Z]{0,3}\s*[\d,]+(?:\.\d+)?/gi,
  // EN compact: "Avl Bal is AED 15,234.50" / "Avl Cr. Limit is AED 30,978.13"
  /\bavl?\.?\s*(?:cr\.?\s*)?(?:bal(?:ance)?|limit)\s+(?:is\s+)?[A-Z]{0,3}\s*[\d,]+(?:\.\d+)?/gi,
  // AR: "الرصيد المتاح / الحالي : EGP 2700.03" and "رصيدك المتاح : ..."
  /(?:الرصيد|رصيدك?)\s*(?:الحالي|المتاح)\s*:?\s*[A-Z]{0,3}\s*[\d,]+(?:\.\d+)?/gi,
]

/** Character spans of every balance clause in `text`. */
export function balanceClauseSpans(text: string): Array<[number, number]> {
  const spans: Array<[number, number]> = []
  for (const re of BALANCE_CLAUSE_PATTERNS) {
    for (const m of text.matchAll(re)) {
      if (m.index !== undefined) spans.push([m.index, m.index + m[0].length])
    }
  }
  return spans
}

/**
 * Strips balance-notification clauses from text, then checks whether any currency+amount
 * remains — a sign the SMS describes an actual transaction, not just a balance query.
 *
 * Prevents mis-rejection of bank notifications that append a balance line to a real
 * transaction (a common HSBC / Emirates NBD / CIB pattern).
 */
function hasNonBalanceAmount(text: string): boolean {
  const stripped = BALANCE_CLAUSE_PATTERNS.reduce((acc, re) => acc.replace(re, ''), text)

  // Any currency+amount remaining after stripping balance clauses → transaction amount present
  return (
    /(?:EGP|SAR|AED|KWD|QAR|OMR|BHD|USD|EUR|GBP|LE|(?<![a-z])SR)\s*[\d,]+(?:\.\d+)?/i.test(stripped) ||
    /[\d,]+(?:\.\d+)?\s*(?:EGP|SAR|AED|KWD|QAR|OMR|BHD|USD|EUR|GBP|LE|SR)\b/i.test(stripped) ||
    // "جم" is how several Egyptian banks abbreviate the pound ("خصم 120.50 جم").
    /[\d,]+(?:\.\d+)?\s*(?:جني[هة]|ج\.\s?م|جم(?![\u0600-\u06FF]))/i.test(stripped)
  )
}

/**
 * Returns the rejection reason, or null when the SMS should proceed to the
 * pattern/AI tiers.
 */
export function isNonTransaction(rawText: string): NonTransactionReason | null {
  const text = normalizeDigits(rawText)
  // An OTP message carries a code, or has no transaction amount. A purchase alert that merely
  // ends with an anti-fraud footer ("Never share your PIN or OTP") has a verb and an amount, no code.
  if (OTP_RE.test(text) && (carriesOtpCode(text) || !(TXN_VERBS.test(text) && hasNonBalanceAmount(text)))) return 'otp'
  if (PROMO_AD_RE.test(text) && !(COMPLETED_TRANSFER_RE.test(text) && hasNonBalanceAmount(text))) return 'marketing'
  // "Your transfer was collected by the receiver" tells the sender about money that left earlier. It carries transfer
  // vocabulary, so it has to be judged before the transaction-verb override below lets it through.
  if (isCollectedNotice(text)) return 'collected_notice'
  // A transaction verb overrides marketing/balance vocabulary —
  // "debited EGP 50 for bundle renewal" is a real fee.
  if (TXN_VERBS.test(text)) return null
  if (MARKETING_RE.test(text)) return 'marketing'
  // Balance-only SMS: only reject if there is no transaction amount outside
  // the balance-notification clause. Banks routinely append "available balance is X"
  // to real transaction alerts — the trailing balance must not cause a false rejection.
  if (BALANCE_ONLY_RE.test(text) && !hasNonBalanceAmount(text)) return 'balance_only'
  return null
}
