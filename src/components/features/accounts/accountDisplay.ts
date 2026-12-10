import type { PaymentMethod } from '@/lib/store/types'
import type { Dictionary } from '@/lib/i18n/types'
import { inkFor } from '@/lib/ui/contrast'
import { formatCompact } from '@/lib/utils/formatters'
import { accountDisplayName, accountTitle } from '@/lib/accounts/accountTitle'
import { PAYMENT_TYPE_META, decomposePaymentMethodName } from '@/lib/payment/paymentMethodDefaults'

/** "CIB" stays "CIB"; "Vodafone Cash" becomes "VC". */
export function monogram(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? ''
  if (first.length > 0 && first.length <= 4 && first === first.toUpperCase()) return first
  const letters = name.trim().split(/\s+/).map((w) => w[0]).join('').toUpperCase()
  return (letters || '?').slice(0, 2)
}

/** Text colour that reaches WCAG contrast on a brand fill, in both themes. */
export function inkOn(hex: string): string {
  return inkFor(hex, 'var(--color-brand-on-primary)')
}

const NETWORKS: Array<[RegExp, string]> = [
  [/visa/i, 'VISA'], [/master/i, 'MASTERCARD'], [/meeza|ميزة/i, 'MEEZA'], [/amex|american/i, 'AMEX'], [/mada/i, 'MADA'],
]

export function cardNetwork(m: PaymentMethod): string {
  for (const [re, label] of NETWORKS) if (re.test(m.name)) return label
  return decomposePaymentMethodName(m.name, m.last4).provider.slice(0, 10).toUpperCase()
}

/** The card network when the name states one, else null (never the bank's own name). */
export function cardNetworkIfKnown(m: PaymentMethod): string | null {
  for (const [re, label] of NETWORKS) if (re.test(m.name)) return label
  return null
}

type KindCopy = Pick<Dictionary['accountsPage'], 'typeDebit' | 'typeCredit' | 'typePrepaid' | 'typeWallet' | 'typeBank' | 'typeCash'>

/** The card type in one short localized word, as printed on a card face: Credit, Debit, Prepaid, Wallet. */
export function cardKindLabel(type: PaymentMethod['type'], t: KindCopy): string {
  switch (type) {
    case 'credit_card': return t.typeCredit
    case 'debit_card': return t.typeDebit
    case 'prepaid_card': return t.typePrepaid
    case 'wallet': return t.typeWallet
    case 'bank_account': return t.typeBank
    case 'cash': return t.typeCash
    default: return PAYMENT_TYPE_META[type].label
  }
}

/** The account name with the card kind after it, unless the name already says it ("QNB Credit" stays "QNB Credit"). */
export function nameWithKind(name: string, kind: string): string {
  return name.toLowerCase().includes(kind.toLowerCase()) ? name : `${name} ${kind}`
}

export function accountColor(m: PaymentMethod): string {
  return m.color ?? PAYMENT_TYPE_META[m.type].color
}

/** Integer and decimal parts, so the decimals can be dimmed. */
export function splitMoney(n: number, currency: string): { int: string; dec: string } {
  const digits = ['KWD', 'BHD', 'OMR', 'JOD'].includes(currency) ? 3 : 2
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const k = s.lastIndexOf('.')
  return { int: (n < 0 ? '−' : '') + s.slice(0, k), dec: s.slice(k) }
}

/** Hero cell figure: whole when whole, else with its decimals, so a cell never truncates what the big number shows. */
export function moneyFlex(n: number, currency: string): string {
  const { int, dec } = splitMoney(n, currency)
  return /^\.0+$/.test(dec) ? int : int + dec
}

/** {@link splitMoney} with smart decimals: no `.00` when there are no cents (Accounts' figures, Light touch). */
export function smartSplit(n: number, currency: string): { int: string; dec: string } {
  const s = splitMoney(n, currency)
  return /^\.0+$/.test(s.dec) ? { int: s.int, dec: '' } : s
}

/**
 * D1 hero rule: the full figure while it fits, no decimals from 7 digits, compact from 10M ("282.9M" / "282.9 مليون").
 * `compact` tells the caller the exact figure is worth a tap.
 */
export function heroFigure(n: number, currency: string, locale: 'en' | 'ar'): { text: string; compact: boolean } {
  const a = Math.abs(n)
  if (a >= 1e7) return { text: formatCompact(n, locale), compact: true }
  if (a >= 1e6) return { text: splitMoney(n, currency).int, compact: false }
  return { text: moneyFlex(n, currency), compact: false }
}

export { accountDisplayName, accountTitle }

/** What identifies the account beside its name: the user's label, else the last four digits, else nothing. */
export function accountIdentifier(m: Pick<PaymentMethod, 'label' | 'last4'>): string | null {
  const label = m.label?.trim()
  if (label) return label
  return m.last4 ? `\u2022\u2022${m.last4}` : null
}

/** True when another open account shares this one's provider ("HSBC" USD and "HSBC" EGP): the row then has to say which. */
export function sharesProvider(m: PaymentMethod, all: readonly PaymentMethod[]): boolean {
  const title = accountTitle(m).toLowerCase()
  return all.some((o) => o.id !== m.id && !o.parentId && accountTitle(o).toLowerCase() === title)
}

/**
 * The line under an account's name. Currency leads when the provider is shared ("USD · •• 1234"), and the last
 * four digits stay beside a custom label so the two lines can never describe the same text twice.
 */
export function accountSubtitle(m: Pick<PaymentMethod, 'label' | 'last4' | 'currency'>, shared: boolean): string | null {
  if (!shared) return accountIdentifier(m)
  const label = m.label?.trim()
  const digits = m.last4 ? `\u2022\u2022${m.last4}` : null
  return [String(m.currency), label, digits].filter(Boolean).join(' \u00b7 ')
}
