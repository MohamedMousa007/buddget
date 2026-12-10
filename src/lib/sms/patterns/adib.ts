import type { BankPatternSet } from './types'

/** ADIB Egypt — sender ID "ADIB EGYPT". Verified against a real capture (audit 2026-12-03). */
export const ADIB_EGYPT_PATTERNS: BankPatternSet = {
  bank: 'ADIB Egypt',
  senderIds: ['ADIB EGYPT'],
  patterns: [
    {
      // "عميلنا العزيز, … تم إضافة 1.25 EGP الى حسابك رقم 100000001234 فى 03/10/2026 08:15:00 AM علما بأن رصيدكم …"
      id: 'adib-credit-ar',
      regex: /تم\s+[إا]ضافة\s+([\d,]+(?:\.\d+)?)\s+([A-Z]{3})\s+[إا]ل[ىي]\s+حسابك\s+رقم\s+(\d{4,})\s+ف[ىي]\s+(\d{2}\/\d{2}\/\d{4})/,
      kind: 'income',
      groups: { amount: 1, currency: 2, last4: 3, datetime: 4 },
      paymentInstrument: 'account',
      verified: true,
    },
  ],
}
