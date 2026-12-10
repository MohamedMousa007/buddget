import type { BankPatternSet } from './types'

/** STC Bank (Saudi) — sender ID "STC Bank", one field per line. Verified against real captures (audit 2026-12-03). */
export const STC_BANK_PATTERNS: BankPatternSet = {
  bank: 'STC Bank',
  senderIds: ['STC BANK'],
  patterns: [
    {
      // "Outward Internal transfer\nAmount:75SR\nTo:Q TESTER\nAcc:999\nAt:03/10/26 08:15"
      id: 'stcbank-internal-out-en',
      regex: /Outward\s+Internal\s+transfer\s+Amount:\s*([\d,]+(?:\.\d+)?)\s*(?:SR|SAR)\s+To:\s*(.+?)\s+Acc:\s*(\d{3,})\s+At:\s*(\d{2}\/\d{2}\/\d{2})/i,
      kind: 'instant_transfer_out',
      groups: { amount: 1, counterparty: 2, counterpartyLast4: 3, datetime: 4 },
      currencyLiteral: 'SAR',
      paymentInstrument: 'account',
      verified: true,
    },
    {
      // "Transfer via WU\nAmount:75.00 SAR\nFees:0.00 SAR\nMTCN:0000000000\nReceiver:Q Tester\nCountry:Egypt\nAt:03/10/26 08:15"
      id: 'stcbank-wu-out-en',
      regex: /Transfer\s+via\s+WU\s+Amount:\s*([\d,]+(?:\.\d+)?)\s*SAR[\s\S]*?Receiver:\s*(.+?)\s+Country:[\s\S]*?At:\s*(\d{2}\/\d{2}\/\d{2})/i,
      kind: 'instant_transfer_out',
      groups: { amount: 1, counterparty: 2, datetime: 3 },
      currencyLiteral: 'SAR',
      paymentInstrument: 'account',
      verified: true,
    },
    {
      // "Adding money to account\nAmount: 75 SAR\nVia: *tion\nAt: 2026-10-03 08:15"
      id: 'stcbank-topup-en',
      regex: /Adding\s+money\s+to\s+account\s+Amount:\s*([\d,]+(?:\.\d+)?)\s*SAR\s+Via:[\s\S]*?At:\s*(\d{4}-\d{2}-\d{2})/i,
      kind: 'instant_transfer_in',
      groups: { amount: 1, datetime: 2 },
      currencyLiteral: 'SAR',
      paymentInstrument: 'account',
      verified: true,
    },
  ],
}
