import { describe, it, expect } from 'vitest'
import { matchCuratedPattern } from '../index'
import { isNonTransaction } from '../preFilter'
import { aiReadingGrounded, checkCreditSender } from '../../ingestGuards'
import { isCashDeposit } from '../../cashDeposit'
import { receivingTailKnown } from '../../ownAccounts'
import { resolvePaymentBrandKey } from '@/lib/payment/paymentMethodDefaults'

// Shapes that sat held, rejected, misread or on the AI tier (queue review 2026-12-03). All values are synthetic.
const BANKI = 'يمكنك متابعة معاملات بطاقتك من خلال  banki Mobile'
type Case = [name: string, sender: string, body: string, expected: Record<string, unknown>]
const CASES: Case[] = [
  ['CA card purchase', 'CA-Egypt', `خصم 61.00 جم من حساب ***1234 فى 03/10 TEST SHOP              Ca الرصيد المتاح جم 200.00 ${BANKI}`, { patternId: 'ca-card-purchase-ar', kind: 'purchase', amount: 61, last4: '1234', counterparty: 'TEST SHOP', txDay: '2026-10-03' }],
  ['CA ATM', 'CA-Egypt', `تم خصم 100.00 جم من حساب ***1234 يوم 03/10  - سحب ATM الرصيد المتاح جم 50.00  ${BANKI}`, { patternId: 'ca-atm-ar', kind: 'atm_withdrawal', amount: 100 }],
  ['CA own move, leaving leg', 'CA-Egypt', 'خصم 75.00 جم  من حساب  ***5678  فى  03/10 08:15 - banki Mobile', { patternId: 'ca-transfer-out-ar', kind: 'instant_transfer_out', amount: 75, last4: '5678' }],
  ['CA incoming transfer', 'CA-Egypt', 'تم اضافة 900.25 جم إلى حساب ***1234 يوم 03/10 08:15  - تحويل', { patternId: 'ca-transfer-in-ar', kind: 'instant_transfer_in', amount: 900.25 }],
  ['CA ATM deposit', 'CA-Egypt', 'أضيف 300.00 جم إلى حساب ***1234 يوم 03/10 08:15 - إيداع banki ATM', { patternId: 'ca-atm-deposit-ar', kind: 'income', amount: 300 }],
  ['CA IPN out', 'CA-Egypt', 'Your card/account 1234 was debited by EGP100.50 on 03/10 08:15 - IPN transfer to tester ref 0000ab12. For details check banki Mobile', { patternId: 'ca-ipn-out-en', kind: 'instant_transfer_out', amount: 100.5, counterparty: 'tester' }],
  ['Banque Misr out', 'Banque Misr', 'تم تنفيذ تحويل لحظي من بطاقتكم رقم xxx1234 بمبلغ 275 جم إلى Q TESTER رقم مرجعي 123456789012 يوم 2026-10-03 الساعه 08:15', { patternId: 'banquemisr-ipn-out-ar', kind: 'instant_transfer_out', amount: 275, last4: '1234' }],
  ['Banque Misr in', 'Banque Misr', 'تم إضافة تحويل لحظي الي بطاقة رقم xxx1234 بمبلغ 275 جم من Q TESTER رقم مرجعي 123456789012 يوم 2026-10-03 الساعه 08:15', { patternId: 'banquemisr-ipn-in-ar', kind: 'instant_transfer_in', amount: 275 }],
  ['ADIB credit', 'ADIB EGYPT', 'عميلنا العزيز, نوجه عناية سيادتكم أنه تم إضافة 1.25 EGP الى حسابك رقم 100000001234 فى 03/10/2026 08:15:00 AM علما بأن رصيدكم الحالى 500.00', { patternId: 'adib-credit-ar', kind: 'income', amount: 1.25, last4: '1234' }],
  ['etisalat money deposit', 'et money', 'تم إيداع مبلغ 12.00 ج.م بنجاح  على محفظة  etisalat money .\nرصيد محفظتك الحالى 50.00 ج.م', { patternId: 'etmoney-deposit-ar', kind: 'instant_transfer_in', amount: 12 }],
  ['HSBC TT credit', 'HSBC', 'From HSBC: 03OCT26 TT Payment to 103-104***-001 EGP 1,000.00+ Your available balance is EGP 1,200.00', { patternId: 'hsbc-tt-payment-in', kind: 'income', amount: 1000, last4: '001' }],
  ['IPN out EN', '', 'Transfer of EGP 100.50 has been instantly debited from your account XXX123 through IPN on 03-10-2026 08:15 with Ref. 0000ab12.', { patternId: 'generic-ipn-out-en', kind: 'instant_transfer_out', amount: 100.5, txDay: '2026-10-03' }],
  ['IPN in EN', '', 'Transfer of EGP 100.50 has been instantly credited to your account XXX123 through IPN on 03-10-2026 08:15 with Ref. 0000ab12.', { patternId: 'generic-ipn-in-en', kind: 'instant_transfer_in', amount: 100.5 }],
  ['ATM EN', '', 'ATM Cash Withdrawal of EGP 1,000.00 has been debited from your account 123XXX45XXX67 on 03/10/2026. Account available balance is 2,000.00 EGP', { patternId: 'generic-atm-withdrawal-en', kind: 'atm_withdrawal', amount: 1000 }],
  ['STC internal transfer', 'STC Bank', 'Outward Internal transfer\nAmount:75SR\nTo:Q TESTER\nAcc:999\nAt:03/10/26 08:15', { patternId: 'stcbank-internal-out-en', kind: 'instant_transfer_out', amount: 75, currency: 'SAR', counterparty: 'Q TESTER' }],
  ['STC Western Union', 'STC Bank', 'Transfer via WU\nAmount:75.00 SAR\nFees:0.00 SAR\nMTCN:0000000000\nReceiver:Q Tester\nCountry:Egypt\nAt:03/10/26 08:15', { patternId: 'stcbank-wu-out-en', kind: 'instant_transfer_out', amount: 75 }],
  ['STC top up', 'STC Bank', 'Adding money to account\nAmount: 75 SAR\nVia: *tion\nAt: 2026-10-03 08:15', { patternId: 'stcbank-topup-en', kind: 'instant_transfer_in', amount: 75 }],
  ['Al Rajhi Visa repayment', 'AlRajhiBank', 'بطاقة فيزا:سداد بـSR 75 \nعبر1234;فيزا\nرصيد:100.00 SR \n3/10/26 08:15', { patternId: 'alrajhi-visa-payoff-ar', kind: 'cc_payoff', amount: 75, last4: '1234' }],
  ['Al Rajhi cashback', 'AlRajhiBank', 'تم إضافة 0.75 ريال إجمالي الاسترداد النقدي إلى بطاقتك الرقمية كاش باك المنتهية بـ 1234', { patternId: 'alrajhi-cashback-ar', kind: 'income', amount: 0.75 }],
  ['Al Rajhi POS with a one-digit day', 'AlRajhiBank', 'شراء PoS\nعبر:1234;مدى-أثير\nبـSAR 9\nلـTEST SHOP\n3/10/26 08:15', { patternId: 'snb-compact-pos-purchase-ar', kind: 'purchase', amount: 9, txDay: '2026-10-03' }],
]

describe('shapes from the queue review', () => {
  it.each(CASES)('%s', (_name, sender, body, expected) => {
    expect(isNonTransaction(body)).toBeNull()
    const m = matchCuratedPattern(body, sender || null, '2026-10-03T09:00:00Z')
    expect(m).toMatchObject(expected)
    // A credit from this bank's own sender is booked, not held.
    if (sender) expect(checkCreditSender(m!.bank, m!.kind, sender)).toBe('ok')
  })

  it('names the new banks and wallet senders', () => {
    expect(resolvePaymentBrandKey('Crédit Agricole Egypt')).toBe('creditagricoleeg')
    expect(resolvePaymentBrandKey('CA-Egypt')).toBe('creditagricoleeg')
    expect(resolvePaymentBrandKey('etisalat money')).toBe('etisalatcash')
    // Ordinary account names must not be claimed by the new names.
    for (const own of ['Pocket money', 'Wallet money', 'Africa Egypt']) expect(resolvePaymentBrandKey(own)).toBeNull()
  })

  it('an ATM deposit worded in Arabic with an English machine name is a cash deposit', () => {
    expect(isCashDeposit('أضيف 300.00 جم إلى حساب ***1234 يوم 03/10 08:15 - إيداع banki ATM')).toBe(true)
  })

  it('a credit that only mentions a machine is no cash deposit', () => {
    expect(isCashDeposit('تم إيداع مبلغ 75.00 جم لحسابكم. استخدم أقرب ATM')).toBe(false)
  })

  it('"تم تحويل … إلى حساب" is money in that must be asked about unless the account is the user\'s', () => {
    const m = matchCuratedPattern('تم تحويل 75.00 جم  إلى حساب ***1234 يوم 03/10 08:15 - banki Mobile', 'CA-Egypt', '2026-10-03T09:00:00Z')
    expect(m).toMatchObject({ patternId: 'ca-transfer-to-ar', kind: 'instant_transfer_in', last4: '1234', askUnlessOwnTail: true })
  })

  it('books it only for a known account or an already confirmed one', async () => {
    const service = (accounts: unknown[], confirmed: unknown[]) => ({
      from: (table: string) => {
        const c: Record<string, unknown> = {}
        for (const k of ['select', 'eq', 'is', 'not', 'limit']) c[k] = () => c
        c.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: table === 'payment_methods' ? accounts : confirmed, error: null }).then(res)
        return c
      },
    }) as never
    const mine = [{ id: 'a', name: 'Bank', last4: '1234', last4_aliases: null, provisional: false, closed_at: null }]
    expect(await receivingTailKnown(service(mine, []), 'u', '1234', 'p')).toBe(true)
    expect(await receivingTailKnown(service(mine, []), 'u', '9999', 'p')).toBe(false)
    expect(await receivingTailKnown(service([], [{ id: 'x' }]), 'u', '9999', 'p')).toBe(true)
    expect(await receivingTailKnown(service(mine, []), 'u', null, 'p')).toBe(false)
  })

  it('AI money-in is grounded by unhamzated Arabic wording and by a statement "+"', () => {
    expect(aiReadingGrounded(900.25, 'instant_transfer_in', 'تم اضافة 900.25 جم إلى حساب ***1234')).toBe(true)
    expect(aiReadingGrounded(300, 'instant_transfer_in', 'أضيف 300.00 جم إلى حساب ***1234')).toBe(true)
    expect(aiReadingGrounded(1000, 'income', 'From HSBC: TT Payment to 103-104***-001 EGP 1,000.00+')).toBe(true)
    expect(aiReadingGrounded(75, 'income', 'خصم 75.00 جم من حساب ***1234')).toBe(false)
    expect(aiReadingGrounded(75, 'income', 'Buy 1+1 for EGP 75.00 today')).toBe(false)
  })
})
