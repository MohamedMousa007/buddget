import { describe, expect, it } from 'vitest'
import { keysForSlot, usePendingSeating } from './pendingSeating'

describe('pending rows never shift what is on screen', () => {
  const keys = ['topup:a', 'merge:p', 'found']

  it('before the page seats its rows, every row is in the top slot', () => {
    expect(keysForSlot(keys, null, 'top')).toEqual(keys)
    expect(keysForSlot(keys, null, 'late')).toEqual([])
  })

  it('rows present at first paint stay on top; a row arriving later goes below the lists', () => {
    const seated = new Set(['merge:p'])
    expect(keysForSlot([...keys, 'topup:b'], seated, 'top')).toEqual(['merge:p'])
    expect(keysForSlot([...keys, 'topup:b'], seated, 'late')).toEqual(['topup:a', 'found', 'topup:b'])
  })

  it('each row is in exactly one slot', () => {
    const seated = new Set(['found', 'topup:a'])
    const top = keysForSlot(keys, seated, 'top')
    const late = keysForSlot(keys, seated, 'late')
    expect([...top, ...late].sort()).toEqual([...keys].sort())
    expect(top.filter((k) => late.includes(k))).toEqual([])
  })

  it('an empty page at first paint sends every later row below the lists', () => {
    expect(keysForSlot(keys, new Set(), 'top')).toEqual([])
    expect(keysForSlot(keys, new Set(), 'late')).toEqual(keys)
  })

  it('a visit seats what it shows and leaving clears it, so the next visit seats afresh', () => {
    const st = () => usePendingSeating.getState()
    st().seat(['found'])
    expect(keysForSlot(['found', 'topup:new'], st().seated, 'late')).toEqual(['topup:new'])
    st().clear()
    expect(keysForSlot(['found', 'topup:new'], st().seated, 'top')).toEqual(['found', 'topup:new'])
  })
})
