import { describe, it, expect, beforeEach, vi } from 'vitest'

/** A body whose inline `overflow` is the shorthand of `overflowX` / `overflowY`, as in a browser. */
function stubDom(initialOverflow = '') {
  const attrs = new Set<string>()
  const style = {
    overflowX: initialOverflow,
    overflowY: initialOverflow,
    paddingRight: '',
    get overflow() {
      return this.overflowX === this.overflowY ? this.overflowX : ''
    },
    set overflow(v: string) {
      this.overflowX = v
      this.overflowY = v
    },
  }
  const body = {
    style,
    setAttribute: (n: string) => void attrs.add(n),
    removeAttribute: (n: string) => void attrs.delete(n),
    hasAttribute: (n: string) => attrs.has(n),
  }
  vi.stubGlobal('document', { body, documentElement: { clientWidth: 400 } })
  vi.stubGlobal('window', { innerWidth: 400 })
  return body
}

/** What the page sees: our lock (the attribute + its CSS rule) or any inline `hidden`. */
const pageLocked = (body: ReturnType<typeof stubDom>) =>
  body.hasAttribute('data-scroll-locked') || body.style.overflowY === 'hidden'

/**
 * Base UI's dialog scroll lock on a phone (overlay scrollbars): @base-ui/utils useScrollLock.js
 * `preventScrollOverlayScrollbars` saves the body's inline overflowY/X, sets them hidden, and writes the saved values
 * back on release (on a 0 ms timer, after our sheet has already closed).
 */
function baseUiLock(body: ReturnType<typeof stubDom>) {
  const saved = { overflowY: body.style.overflowY, overflowX: body.style.overflowX }
  body.style.overflowY = 'hidden'
  body.style.overflowX = 'hidden'
  return () => {
    body.style.overflowY = saved.overflowY
    body.style.overflowX = saved.overflowX
  }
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
    expect(pageLocked(body)).toBe(true)
    a()
    expect(pageLocked(body)).toBe(true)
    b()
    expect(pageLocked(body)).toBe(false)
  })

  it('a release called twice never steals another lock', async () => {
    const body = stubDom()
    const { lockScroll, isScrollLocked } = await fresh()
    const a = lockScroll()
    const b = lockScroll()
    a()
    a()
    expect(isScrollLocked()).toBe(true)
    expect(pageLocked(body)).toBe(true)
    b()
    expect(isScrollLocked()).toBe(false)
  })

  it('a stale hidden left on the body is not kept as the page value', async () => {
    const body = stubDom('hidden')
    const { lockScroll } = await fresh()
    const release = lockScroll()
    release()
    expect(pageLocked(body)).toBe(false)
  })

  it('a sheet that closes before its delete confirm finishes closing leaves the page scrollable (Android user, Flow delete)', async () => {
    const body = stubDom()
    const { lockScroll } = await fresh()
    const releaseSheet = lockScroll() // edit sheet open
    const releaseConfirm = baseUiLock(body) // Delete → confirm opens over it
    releaseSheet() // confirmed: the sheet closes first
    releaseConfirm() // then Base UI writes back what it saved
    expect(pageLocked(body)).toBe(false)
  })

  it('a confirm alone still restores the page itself', async () => {
    const body = stubDom()
    await fresh()
    const release = baseUiLock(body)
    expect(pageLocked(body)).toBe(true)
    release()
    expect(pageLocked(body)).toBe(false)
  })
})
