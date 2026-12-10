export type TicketKind = 'support' | 'bug' | 'feature' | 'billing' | 'account' | 'praise' | 'other'
export type Severity = 'low' | 'normal' | 'high' | 'critical'
export type Chosen = 'bug' | 'idea' | 'question'

export interface Triage {
  kind: TicketKind
  area: string | null
  severity: Severity
  /** 'needs_human' lands in the triage queue; 'auto_triaged' is routed without a person. */
  state: 'auto_triaged' | 'needs_human'
  confidence: number
  /** Bugs go to Linear on their own once we are reasonably sure they are bugs, or whenever they look serious. */
  toLinear: boolean
}

const AUTO_THRESHOLD = 0.7

const KIND_WORDS: Array<[TicketKind, RegExp]> = [
  ['billing', /\b(charge[ds]?|refund|invoice|billing|payment failed|subscription (fee|price)|paid twice)\b|استرداد|فاتورة|خصم مرتين/i],
  ['account', /\b(log ?in|sign ?in|password|locked out|verify (my )?email|delete (my )?account|two[- ]factor|2fa)\b|تسجيل الدخول|كلمة المرور|حذف حسابي/i],
]

const AREA_WORDS: Array<[string, RegExp]> = [
  ['sms', /\b(sms|bank (text|message)|shortcut|text messages?)\b|رسالة|رسائل/i],
  ['sync', /\b(sync|syncing|data (is )?(missing|gone|lost)|lost (my )?data|another device)\b|مزامنة|اختفت/i],
  ['budget', /\b(budget|plan|category|cap)\b|ميزانية/i],
  ['accounts', /\b(account balance|balance|wallet|bank account|cash)\b|رصيد|محفظة/i],
  ['debts', /\b(debt|loan|installment|credit card)\b|دين|قرض|قسط/i],
  ['goals', /\b(goal|saving|pocket)\b|هدف|ادخار/i],
  ['ai', /\b(buddgy|assistant|chat|voice)\b|بادجي/i],
  ['notifications', /\b(notification|push|reminder)\b|إشعار/i],
  ['security', /\b(face id|biometric|fingerprint|lock)\b|بصمة/i],
  ['onboarding', /\b(set ?up|onboarding|getting started)\b|إعداد/i],
]

const CRITICAL = /\b(crash(es|ed|ing)?|can'?t open|cannot open|won'?t open|blank screen|lost (all )?my data|data (is )?gone|stuck)\b|يتعطل|انهار|اختفت بياناتي/i
const HIGH = /\b(wrong balance|duplicate[ds]?|missing money|not working|doesn'?t work|error|failed)\b|خطأ|لا يعمل/i

const FROM_CHOICE: Record<Chosen, TicketKind> = { bug: 'bug', idea: 'feature', question: 'support' }

/**
 * Rule-based triage: trust what the person chose, adjust it when the words clearly say otherwise, and say how sure we are.
 * Cheap, deterministic and explainable; a model can sit behind it later for the unsure cases.
 */
export function triage({ chosen, title, body }: { chosen: Chosen; title: string; body: string }): Triage {
  const text = `${title}\n${body}`
  const area = AREA_WORDS.find(([, re]) => re.test(text))?.[0] ?? null
  const hinted = KIND_WORDS.find(([, re]) => re.test(text))?.[0] ?? null

  // A question about billing or login is billing or account; a bug report stays a bug whatever words it uses.
  const kind: TicketKind = chosen === 'question' && hinted ? hinted : FROM_CHOICE[chosen]
  const overridden = kind !== FROM_CHOICE[chosen]

  let severity: Severity = 'normal'
  if (kind === 'feature') severity = 'low'
  else if (CRITICAL.test(text)) severity = 'critical'
  else if (HIGH.test(text)) severity = 'high'

  let confidence = 0.9
  if (overridden) confidence = 0.75
  if (!area && text.trim().length < 40) confidence = Math.min(confidence, 0.5)
  else if (!area && kind !== 'feature') confidence = Math.min(confidence, 0.65)

  const state = confidence >= AUTO_THRESHOLD ? 'auto_triaged' : 'needs_human'
  return { kind, area, severity, state, confidence, toLinear: kind === 'bug' && (state === 'auto_triaged' || severity === 'high' || severity === 'critical') }
}

// ---- Priority suggestion (DECISIONS.md item 6): a suggestion with reasons, never applied without a person ----------------

export type Priority = 'low' | 'normal' | 'high' | 'urgent'
const STEPS: readonly Priority[] = ['low', 'normal', 'high', 'urgent']
export const TRIAGE_TEXT_MAX = 4000

/** Folds Arabic spelling variants so one pattern matches them all: diacritics and tatweel out, alef/ya/ta marbuta unified. */
export function normalizeArabic(s: string): string {
  return s
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
}

// Arabic alternatives are written in the normalized form.
const SIGNALS: Array<{ re: RegExp; priority: Priority; reason: string }> = [
  { re: /\b(charged twice|double charged|paid twice|refund|paid but (not|no) pro)\b|خصم مرتين|اتخصم مرتين|استرداد|دفعت ولم|دفعت ومش/i, priority: 'urgent', reason: 'Money: charge or refund' },
  { re: /\b(lost (all )?(my )?data|data (is )?(gone|lost|missing)|transactions? (disappeared|vanished|are gone)|everything (is )?gone)\b|اختفت بياناتي|ضاعت بياناتي|البيانات اختفت|المعاملات اختفت/i, priority: 'urgent', reason: 'Data loss' },
  { re: /\b(crash(es|ed|ing)?|can'?t (open|sign in|log ?in)|cannot (open|sign in|log ?in)|won'?t open|blank screen|locked out)\b|يتعطل|مش بيفتح|لا يفتح|لا استطيع (تسجيل )?الدخول|مش قادر ادخل/i, priority: 'high', reason: "Can't use the app" },
  { re: /\b(wrong balance|balance (is )?wrong|duplicate[ds]? (transactions?|entries)|missing money|out of sync)\b|الرصيد غلط|رصيد خطا|مكرره/i, priority: 'high', reason: 'Wrong balance or sync' },
]

export interface PrioritySuggestion {
  priority: Priority
  reasons: string[]
}

/**
 * Impact signals from the words, then the kind, then one step up for a paying user (capped at high: only the words can
 * make a ticket urgent). Staff see it with Accept; it never sets the ticket's priority by itself.
 */
export function suggestPriority({ kind, text, isPro }: { kind: TicketKind; text: string; isPro: boolean }): PrioritySuggestion {
  const folded = normalizeArabic(text.slice(0, TRIAGE_TEXT_MAX))
  const reasons: string[] = []
  let priority: Priority = kind === 'feature' || kind === 'praise' ? 'low' : 'normal'
  if (priority === 'low') reasons.push('Idea or praise')
  for (const s of SIGNALS) {
    if (!s.re.test(folded)) continue
    reasons.push(s.reason)
    if (STEPS.indexOf(s.priority) > STEPS.indexOf(priority)) priority = s.priority
  }
  if (isPro && (priority === 'normal' || priority === 'high')) {
    if (priority === 'normal') reasons.push('Pro subscriber')
    priority = 'high'
  }
  return { priority, reasons: reasons.slice(0, 5) }
}
