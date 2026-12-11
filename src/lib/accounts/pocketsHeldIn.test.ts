import { describe, expect, it } from 'vitest'
import type { SavingsAccount } from '@/lib/store/types'
import { pocketsHeldIn } from './pocketsHeldIn'

const s = (name: string, held: string | undefined, bal: number) => ({ name, heldInPaymentMethodId: held, currentBalance: bal }) as unknown as SavingsAccount

describe('pocketsHeldIn', () => {
  it('lists only funded pockets held in that account', () => {
    const all = [s('CIB', 'a1', 500), s('Trip', 'a2', 90), s('Empty', 'a1', 0), s('Loose', undefined, 10)]
    expect(pocketsHeldIn(all, 'a1', (x) => x.name)).toEqual(['CIB'])
  })
})
