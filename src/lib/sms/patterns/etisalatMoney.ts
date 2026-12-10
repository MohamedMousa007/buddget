import type { BankPatternSet } from './types'

/** etisalat money wallet (e& Cash) — sender ID "et money". Verified against a real capture (audit 2026-12-03). */
export const ETISALAT_MONEY_PATTERNS: BankPatternSet = {
  bank: 'e& Cash',
  senderIds: ['ET MONEY'],
  patterns: [
    {
      // "تم إيداع مبلغ 10.00 ج.م بنجاح  على محفظة  etisalat money . رصيد محفظتك الحالى 50.00 ج.م …"
      id: 'etmoney-deposit-ar',
      regex: /تم\s+[إا]يداع\s+مبلغ\s+([\d,]+(?:\.\d+)?)\s*ج\.م\s+بنجاح\s+على\s+محفظة\s+etisalat\s+money/i,
      kind: 'instant_transfer_in',
      groups: { amount: 1 },
      currencyLiteral: 'EGP',
      paymentInstrument: 'wallet',
      verified: true,
    },
  ],
}
