import type { BankPatternSet } from './types'

/** Banque Misr instant transfers — sender ID "Banque Misr", hotline 19888. Verified against real captures (audit 2026-12-03). */
export const BANQUE_MISR_PATTERNS: BankPatternSet = {
  bank: 'Banque Misr',
  senderIds: ['BANQUE MISR'],
  patterns: [
    {
      // "تم تنفيذ تحويل لحظي من بطاقتكم رقم xxx1234 بمبلغ 100 جم إلى SOMEONE رقم مرجعي 123456789012 يوم 2026-10-03 …"
      id: 'banquemisr-ipn-out-ar',
      regex: /تم\s+تنفيذ\s+تحويل\s+لحظ[يى]\s+من\s+(?:بطاقتكم|حسابكم)\s+رقم\s+x*(\d{4})\s+بمبلغ\s+([\d,]+(?:\.\d+)?)\s*جم\s+[إا]ل[ىي]\s+(.+?)\s+رقم\s+مرجع[يى]\s+\S+\s+يوم\s+(\d{4}-\d{2}-\d{2})/i,
      kind: 'instant_transfer_out',
      groups: { last4: 1, amount: 2, counterparty: 3, datetime: 4 },
      currencyLiteral: 'EGP',
      paymentInstrument: 'account',
      verified: true,
    },
    {
      // "تم إضافة تحويل لحظي الي بطاقة رقم xxx1234 بمبلغ 100 جم من SOMEONE رقم مرجعي 123456789012 يوم 2026-10-03 …"
      id: 'banquemisr-ipn-in-ar',
      regex: /تم\s+[إا]ضافة\s+تحويل\s+لحظ[يى]\s+(?:[إا]ل[يى]\s+بطاقة|لحسابكم|لبطاقتكم)\s+رقم\s+x*(\d{4})\s+بمبلغ\s+([\d,]+(?:\.\d+)?)\s*جم\s+من\s+(.+?)\s+رقم\s+مرجع[يى]\s+\S+\s+يوم\s+(\d{4}-\d{2}-\d{2})/i,
      kind: 'instant_transfer_in',
      groups: { last4: 1, amount: 2, counterparty: 3, datetime: 4 },
      currencyLiteral: 'EGP',
      paymentInstrument: 'account',
      verified: true,
    },
  ],
}
