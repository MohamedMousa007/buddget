import { afterEach, describe, expect, it, vi } from 'vitest'
import { setPasswordUpdatedHint, takePasswordUpdatedHint } from './passwordUpdatedHint'

const store = new Map<string, string>()
vi.stubGlobal('sessionStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
})
const load = (origin: number) => vi.stubGlobal('performance', { timeOrigin: origin })

afterEach(() => store.clear())

describe('password updated hint', () => {
  it('is left alone by the page that set it, and read once by the next', () => {
    load(1)
    setPasswordUpdatedHint()
    expect(takePasswordUpdatedHint()).toBe(false)
    load(2)
    expect(takePasswordUpdatedHint()).toBe(true)
    expect(takePasswordUpdatedHint()).toBe(false)
  })
})
