import type { BankPatternSet } from './types'

/**
 * Crédit Agricole Egypt — sender ID "CA-Egypt". Verified against real captures (audit 2026-12-02/03).
 *
 * The direction is in the account preposition: "خصم … من حساب" leaves the account, "تم تحويل/اضافة … إلى حساب" arrives.
 * A move between the customer's own two accounts sends one of each, so the "تم تحويل" leg is money in; read as money
 * out it books the same movement twice.
 */
export const CREDIT_AGRICOLE_PATTERNS: BankPatternSet = {
  bank: 'Crédit Agricole Egypt',
  senderIds: ['CA-EGYPT'],
  patterns: [
    {
      // "تم خصم 100.00 جم من حساب ***1234 يوم 03/10  - سحب ATM الرصيد المتاح جم 50.00 …"
      id: 'ca-atm-ar',
      regex: /تم\s+خصم\s+([\d,]+(?:\.\d+)?)\s*جم\s+من\s+حساب\s+\*+(\d{4})\s+يوم\s+(\d{1,2}\/\d{1,2})\s*-\s*سحب\s+ATM/,
      kind: 'atm_withdrawal',
      groups: { amount: 1, last4: 2, datetime: 3 },
      currencyLiteral: 'EGP',
      paymentInstrument: 'card',
      verified: true,
    },
    {
      // "خصم 100.00 جم  من حساب  ***1234  فى  03/10 08:15 - banki Mobile"
      id: 'ca-transfer-out-ar',
      regex: /خصم\s+([\d,]+(?:\.\d+)?)\s*جم\s+من\s+حساب\s+\*+(\d{4})\s+ف[ىي]\s+(\d{1,2}\/\d{1,2})\s+\d{1,2}:\d{2}\s*-\s*banki\s+Mobile/,
      kind: 'instant_transfer_out',
      groups: { amount: 1, last4: 2, datetime: 3 },
      currencyLiteral: 'EGP',
      paymentInstrument: 'account',
      verified: true,
    },
    {
      // "خصم 51.00 جم من حساب ***1234 فى 03/10 TEST SHOP       Ca الرصيد المتاح جم 200.00 …" (merchant, then a city code)
      id: 'ca-card-purchase-ar',
      regex: /خصم\s+([\d,]+(?:\.\d+)?)\s*جم\s+من\s+حساب\s+\*+(\d{4})\s+ف[ىي]\s+(\d{1,2}\/\d{1,2})\s+(?!\d{1,2}:)(.+?)(?:\s+[A-Za-z]{2})?\s+الرصيد\s+المتاح/,
      kind: 'purchase',
      groups: { amount: 1, last4: 2, datetime: 3, counterparty: 4 },
      currencyLiteral: 'EGP',
      paymentInstrument: 'card',
      verified: true,
    },
    {
      // "Your card/account 1234 was debited by EGP100.50 on 03/10 08:15 - IPN transfer to someone ref ab12cd34. …"
      id: 'ca-ipn-out-en',
      regex: /Your\s+card\/account\s+(\d{4})\s+was\s+debited\s+by\s+([A-Z]{3})\s*([\d,]+(?:\.\d+)?)\s+on\s+(\d{1,2}\/\d{1,2})\s+\d{1,2}:\d{2}\s*-\s*IPN\s+transfer\s+to\s+(.+?)\s+ref\s/i,
      kind: 'instant_transfer_out',
      groups: { last4: 1, currency: 2, amount: 3, datetime: 4, counterparty: 5 },
      paymentInstrument: 'account',
      verified: true,
    },
    {
      // "تم اضافة 100.00 جم إلى حساب ***1234 يوم 03/10 08:15  - تحويل" / "تم تحويل 100.00 جم  إلى حساب ***1234 … - banki Mobile"
      id: 'ca-transfer-in-ar',
      regex: /تم\s+(?:[إا]ضافة|تحويل)\s+([\d,]+(?:\.\d+)?)\s*جم\s+[إا]ل[ىي]\s+حساب\s+\*+(\d{4})\s+يوم\s+(\d{1,2}\/\d{1,2})\s+\d{1,2}:\d{2}\s*-\s*(?:تحويل|banki\s+Mobile)/,
      kind: 'instant_transfer_in',
      groups: { amount: 1, last4: 2, datetime: 3 },
      currencyLiteral: 'EGP',
      paymentInstrument: 'account',
      verified: true,
    },
    {
      // "أضيف 100.00 جم إلى حساب ***1234 يوم 03/10 08:15 - إيداع banki ATM" (cash deposit: dispatch books it from Cash)
      id: 'ca-atm-deposit-ar',
      regex: /[أا]ضيف\s+([\d,]+(?:\.\d+)?)\s*جم\s+[إا]ل[ىي]\s+حساب\s+\*+(\d{4})\s+يوم\s+(\d{1,2}\/\d{1,2})\s+\d{1,2}:\d{2}\s*-\s*[إا]يداع\s+banki\s+ATM/,
      kind: 'income',
      groups: { amount: 1, last4: 2, datetime: 3 },
      currencyLiteral: 'EGP',
      paymentInstrument: 'account',
      verified: true,
    },
  ],
}
