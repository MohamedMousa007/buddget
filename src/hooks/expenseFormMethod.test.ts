// Samsung round 3 (shot 142): a card set as "Default for new expenses" and Add expense still opened on Cash. The add sheet
// is mounted once with the app, so a default read into its state at mount stayed whatever it was then.
import { describe, expect, it } from 'vitest'
import type { PaymentMethod } from '@/lib/store/types'
import { expenseFormMethodId } from './useAddExpenseSheet'

const cash: PaymentMethod = { id: 'cash-1', name: 'Cash', type: 'cash', currency: 'EGP', isDefault: false }
const card = (isDefault: boolean): PaymentMethod => ({ id: 'card-1', name: 'NBE', type: 'credit_card', currency: 'EGP', isDefault })

describe('expenseFormMethodId', () => {
  it('follows the current default until the user picks a method', () => {
    expect(expenseFormMethodId(null, [cash, card(false)], [])).toBe('cash-1')
    expect(expenseFormMethodId(null, [{ ...cash }, card(true)], [])).toBe('card-1')
  })
  it('keeps the method the user picked', () => {
    expect(expenseFormMethodId('cash-1', [cash, card(true)], [])).toBe('cash-1')
  })
})
