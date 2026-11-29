import { describe, expect, it } from 'vitest'
import { debitBankItems, isDebitBank } from './DebitAccountSteps'
import { filterPickerItems } from './ProviderPickerSheet'

describe('Add card, Debit: the bank picker lists banks only (QA #6)', () => {
  const items = debitBankItems(['nbe', 'cib', 'meeza'], ['wallet'], new Map(), { popular: 'Popular', all: 'All', accounts: (n) => `${n}` })

  it('card schemes stay out of Popular, All and the search', () => {
    expect(isDebitBank('cib')).toBe(true)
    for (const id of ['meeza', 'meezadebit', 'mada', 'knet']) expect(isDebitBank(id)).toBe(false)
    expect(items.some((i) => /meeza/i.test(i.name))).toBe(false)
    expect(filterPickerItems(items, 'Meeza')).toEqual([])
    expect(items.filter((i) => i.group === 'Popular').map((i) => i.id)).toEqual(['nbe', 'cib'])
  })
})
