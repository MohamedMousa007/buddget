import { normalizeDigits } from './normalizeDigits'

export type CardKind = 'credit' | 'debit'

/** Card-kind phrases only: a bare "credit" is money arriving, not a card. */
const PHRASES: Record<CardKind, string> = {
  credit: String.raw`(?:credit\s*card|[اإأ]ئتمان(?:[يى][ةه]?)?)`,
  debit: String.raw`(?:debit\s*card|بطاق\S{0,4}\s+(?:ال)?خصم(?:\s+المباشر)?)`,
}
/**
 * What may stand between the phrase and the digits. Any other word ("payment from card") means the digits may be another
 * card's. The message is untrusted: no two alternatives may spell the same text, or a crafted one backtracks for minutes.
 */
const GAP = String.raw`(?:[\s*#x•.:()\-ـ]|ending|ends|with|in|number|no|رقم|(?:ال)?منتهي[ةه]?|[تي]نتهي|ب){0,40}`

/** The kind of card the message gives these digits ("credit card ****1234"), or null when it names neither or both. */
export function statedCardKind(body: string, tail: string | null | undefined): CardKind | null {
  const digits = (tail ?? '').replace(/\D/g, '')
  if (!digits) return null
  const text = normalizeDigits(body)
  const names = (k: CardKind) => new RegExp(`${PHRASES[k]}${GAP}[0-9]*${digits}(?![0-9])`, 'i').test(text)
  const credit = names('credit')
  return credit === names('debit') ? null : credit ? 'credit' : 'debit'
}
