import { describe, it, expect, beforeEach, vi } from 'vitest'

function stubDom(initialOverflow = '') {
  const body = { style: { overflow: initialOverflow, paddingRight: '' } }
  vi.stubGlobal('document', { body, documentElement: { clientWidth: 400 } })
  vi.stubGlobal('window', { innerWidth: 400 })
  return body
}

async function fresh() {
  vi.resetModules()
  return import('./scrollLock')
}

describe('scrollLock', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('nested locks release in any order and restore the page', async () => {
    const body = stubDom()
    const { lockScroll } = await fresh()
    const a = lockScroll()
    const b = lockScroll()
    expect(body.style.overflow).toBe('hidden')
    a()
    expect(body.style.overflow).toBe('hidden')
    b()
    expect(body.style.overflow).toBe('')
  })

  it('a release called twice never steals another lock', async () => {
    const body = stubDom()
    const { lockScroll, isScrollLocked } = await fresh()
    const a = lockScroll()
    const b = lockScroll()
    a()
    a()
    expect(isScrollLocked()).toBe(true)
    expect(body.style.overflow).toBe('hidden')
    b()
    expect(isScrollLocked()).toBe(false)
  })

  it('a stale hidden left on the body is not restored as the page value', async () => {
    const body = stubDom('hidden')
    const { lockScroll } = await fresh()
    const release = lockScroll()
    release()
    expect(body.style.overflow).toBe('')
  })
})
