import type { BankPatternSet } from './types'

/** Al Rajhi (Saudi) — the shapes its compact family does not share with SNB. Verified against real captures (audit 2026-12-03). */
export const AL_RAJHI_PATTERNS: BankPatternSet = {
  bank: 'Al Rajhi',
  // No sender ids on purpose: a listed id also matches as a token ("AlRajhiBank-Gift"); the brand catalogue accepts the
  // real sender in full.
  senderIds: [],
  patterns: [
    {
      // "بطاقة فيزا:سداد بـSR 75 \nعبر1234;فيزا\nرصيد:100.00 SR \n3/10/26 08:15" — money paid INTO the card: on two
      // consecutive real messages the printed balance rose by each amount, so it is a card repayment, never spend.
      id: 'alrajhi-visa-payoff-ar',
      regex: /بطاقة\s+فيزا:\s*سداد\s+بـ\s*SR\s*([\d,]+(?:\.\d+)?)\s+عبر\s*(\d{4})\s*;\s*فيزا\s+رصيد:\s*[\d,.]+\s*SR\s+(\d{1,2}\/\d{1,2}\/\d{1,2})/,
      kind: 'cc_payoff',
      groups: { amount: 1, last4: 2, datetime: 3 },
      currencyLiteral: 'SAR',
      paymentInstrument: 'card',
      verified: true,
    },
    {
      // "تم إضافة 0.75 ريال إجمالي الاسترداد النقدي إلى بطاقتك الرقمية كاش باك المنتهية بـ 1234"
      id: 'alrajhi-cashback-ar',
      regex: /تم\s+إضافة\s+([\d,]+(?:\.\d+)?)\s+ريال\s+إجمالي\s+الاسترداد\s+النقدي\s+إلى\s+بطاقتك[\s\S]*?المنتهية\s+بـ\s*(\d{4})/,
      kind: 'income',
      groups: { amount: 1, last4: 2 },
      currencyLiteral: 'SAR',
      paymentInstrument: 'card',
      verified: true,
    },
  ],
}
