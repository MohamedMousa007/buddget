import { describe, expect, it } from 'vitest'
import type { PaymentMethod } from '@/lib/store/types'
import { ACCOUNTS_LT_COPY } from '@/lib/i18n/accountsLtCopy'
import { showsNetWorth, showsNetWorthHint, LABEL_MAX, storableLabel, accountsByBrand, asksAccountTail, currencyClash, currencyOnBankPick, linkAfterTypeChange, planNewCard, prepaidOpening, writeAccountWithCard, type NewPaymentMethod } from '@/lib/accounts/cardFlow'

const pm = (id: string, over: Partial<PaymentMethod> = {}): PaymentMethod =>
  ({ id, name: id, type: 'bank_account', currency: 'EGP', isDefault: false, ...over }) as PaymentMethod

function fakeStore() {
  const rows: (NewPaymentMethod & { id: string })[] = []
  const openings: [string, number][] = []
  return {
    rows, openings,
    api: {
      addPaymentMethod: (m: NewPaymentMethod) => { const id = `r${rows.length}`; rows.push({ ...m, id }); return id },
      setOpeningBalance: (id: string, amount: number) => { openings.push([id, amount]) },
    },
  }
}
const account: NewPaymentMethod = { name: 'HSBC', type: 'bank_account', currency: 'EGP', isDefault: false }
const card: NewPaymentMethod = { name: 'HSBC ••9032', type: 'debit_card', currency: 'EGP', isDefault: false, last4: '9032' }

describe('one save: a new account and its debit card', () => {
  it('writes the account, then the card under it, in one call', () => {
    const s = fakeStore()
    const { accountId, cardId } = writeAccountWithCard(s.api, account, 1500, card)
    expect(s.rows.map((r) => r.type)).toEqual(['bank_account', 'debit_card'])
    expect(s.rows.find((r) => r.id === cardId)?.parentId).toBe(accountId)
    expect(s.openings).toEqual([[accountId, 1500]])
  })

  it('leaves the balance unset when none was typed, so the row shows Set balance', () => {
    const s = fakeStore()
    writeAccountWithCard(s.api, account, null, card)
    expect(s.openings).toEqual([])
    expect(s.rows).toHaveLength(2)
  })

  it('a debit card with no account is never saved alone: the plan asks for the account step', () => {
    expect(planNewCard('debit_card', undefined, '')).toEqual({ parentId: undefined, needsAccount: true, opening: null })
  })
})

describe('the account link', () => {
  it('a debit card picked under an account saves under it and needs no next step', () => {
    expect(planNewCard('debit_card', 'cib', '')).toMatchObject({ parentId: 'cib', needsAccount: false })
  })

  it('a type change drops the pick, except Debit and Credit opened from inside an account', () => {
    expect(linkAfterTypeChange('credit_card', undefined)).toBeUndefined()
    expect(linkAfterTypeChange('debit_card', undefined)).toBeUndefined()
    expect(linkAfterTypeChange('debit_card', 'cib')).toBe('cib')
    expect(linkAfterTypeChange('prepaid_card', 'cib')).toBeUndefined()
  })

  it('a prepaid card never gets an account parent, even with one picked, and its balance is an opening balance', () => {
    expect(planNewCard('prepaid_card', 'cib', '500')).toEqual({ parentId: undefined, needsAccount: false, opening: 500 })
    expect(planNewCard('prepaid_card', 'cib', '0').opening).toBe(0)
  })

  it('prepaid balance is required: empty or junk is not savable, 0 is', () => {
    expect(prepaidOpening('')).toBeNull()
    expect(prepaidOpening('abc')).toBeNull()
    expect(prepaidOpening('-5')).toBeNull()
    expect(prepaidOpening('0')).toBe(0)
  })
})

describe('default card names', () => {
  it('Arabic leads with the kind, the bank isolated: "بطاقة خصم CIB ••4417"', () => {
    expect(ACCOUNTS_LT_COPY.ar.cardFlow.cardName('CIB', 'خصم', ' ••4417')).toBe('بطاقة خصم \u2068CIB\u2069 ••4417')
    expect(ACCOUNTS_LT_COPY.en.cardFlow.cardName('CIB', 'Debit', ' ••4417')).toBe('CIB Debit ••4417')
  })
})

describe('the Accounts hero net worth', () => {
  it('is hidden with only cards or debts, shown once an account with a balance or a holding is tracked', () => {
    // A credit card alone is no account: the hero's model has no accounts.
    expect(showsNetWorth([], 0)).toBe(false)
    expect(showsNetWorth([{ balance: null }], 0)).toBe(false)
    expect(showsNetWorth([{ balance: { balance: 5000 } }], 0)).toBe(true)
    expect(showsNetWorth([], 1)).toBe(true)
  })
})

describe('the first-account guide net-worth line', () => {
  it('shows with no accounts and a debt owed; hidden with no debt, a cleared one, or money owed to you', () => {
    expect(showsNetWorthHint(true, [{ direction: 'i_owe', status: 'active' }])).toBe(true)
    expect(showsNetWorthHint(true, [{}])).toBe(true)
    expect(showsNetWorthHint(true, [])).toBe(false)
    expect(showsNetWorthHint(true, [{ direction: 'i_owe', status: 'cleared' }])).toBe(false)
    expect(showsNetWorthHint(true, [{ direction: 'they_owe', status: 'active' }])).toBe(false)
    expect(showsNetWorthHint(false, [{ direction: 'i_owe', status: 'active' }])).toBe(false)
  })
})

describe('a default Name fits the label column (0373: 1-40)', () => {
  it('keeps the approved prepaid name for a long bank, and never stores one the server would refuse', () => {
    expect(storableLabel('Banque Misr Prepaid ••1234')).toBe('Banque Misr Prepaid ••1234')
    expect(storableLabel('Emirates Investment Bank Prepaid ••1234')).toBe('Emirates Investment Bank Prepaid ••1234')
    expect(storableLabel('Emirates Investment Bank مسبقة الدفع ••1234')).toBeUndefined()
    expect(storableLabel('   ')).toBeUndefined()
    for (const w of ['Banque Misr Prepaid ••1234', 'x'.repeat(LABEL_MAX), 'x'.repeat(LABEL_MAX + 1)]) {
      const s = storableLabel(w)
      expect(s === undefined || (s.length >= 1 && s.length <= LABEL_MAX)).toBe(true)
    }
  })
})

describe('account last 4 on the new-account step', () => {
  it('is asked only where SMS carry the account number (HSBC) or for a bank typed by name', () => {
    expect(asksAccountTail('hsbceg')).toBe(true)
    expect(asksAccountTail(null)).toBe(true)
    expect(asksAccountTail('cib')).toBe(false)
  })
})

describe('currency across picks', () => {
  it('a USD account, then Credit, then another bank keeps USD', () => {
    // Pick CIB's USD account: the card takes USD from it (not a currency the user chose).
    let code = 'USD'
    const fromAccount = true
    // Switch to Credit: the link drops, the currency stays.
    expect(linkAfterTypeChange('credit_card', undefined)).toBeUndefined()
    // Change bank to an EGP bank: nothing resets behind the user's back.
    code = currencyOnBankPick(code, 'EGP', fromAccount)
    expect(code).toBe('USD')
  })

  it('with nothing kept, a bank pick takes the bank currency; a chosen currency always stays', () => {
    expect(currencyOnBankPick('EGP', 'SAR', false)).toBe('SAR')
    expect(currencyOnBankPick('USD', 'EGP', true)).toBe('USD')
  })
})

describe('currency lock and greying', () => {
  it('greys an other-currency account only once the card currency was chosen', () => {
    expect(currencyClash({ currency: 'USD' } as PaymentMethod, 'EGP', false)).toBe(false)
    expect(currencyClash({ currency: 'USD' } as PaymentMethod, 'EGP', true)).toBe(true)
    expect(currencyClash({ currency: 'EGP' } as PaymentMethod, 'EGP', true)).toBe(false)
  })
})

describe('accounts per bank', () => {
  it('counts confirmed, open accounts only, by brand', () => {
    const map = accountsByBrand([
      pm('a', { name: 'CIB ••5521', last4: '5521' }),
      pm('b', { name: 'CIB ••7740', last4: '7740', currency: 'USD' }),
      pm('c', { name: 'CIB', provisional: true }),
      pm('d', { name: 'CIB', closedAt: '2026-01-01' }),
      pm('e', { name: 'CIB', type: 'debit_card' }),
      pm('f', { name: 'My local bank' }),
    ])
    expect(map.get('cib')?.map((m) => m.id)).toEqual(['a', 'b'])
    expect([...map.keys()]).toEqual(['cib'])
  })
})
