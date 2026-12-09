export interface ViewportState {
  editableFocused: boolean
  innerHeight: number
  visualHeight: number
  scrollHeight: number
  scrollY: number
  offsetTop: number
}

const KEYBOARD_SLACK_PX = 40

/**
 * True when the soft keyboard is gone, nothing editable holds focus and the
 * viewport is displaced: a visual-viewport offset, or a scroll past the real
 * maximum. A page scrolled legitimately (offset 0, within range) is left alone.
 */
export function needsViewportReset(s: ViewportState): boolean {
  if (s.editableFocused) return false
  if (s.innerHeight - s.visualHeight > KEYBOARD_SLACK_PX) return false
  if (s.offsetTop > 0) return true
  return s.scrollY > Math.max(0, s.scrollHeight - s.innerHeight) + 1
}

function isEditable(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable
}

/** Blur any focused field and put every scroller back at the origin; forces one relayout if the visual viewport stays displaced. */
export function resetViewport(): void {
  const active = document.activeElement as HTMLElement | null
  if (isEditable(active)) active?.blur()
  window.scrollTo(0, 0)
  document.documentElement.scrollTop = 0
  document.body.scrollTop = 0
  if ((window.visualViewport?.offsetTop ?? 0) > 0) {
    document.body.style.transform = 'translateZ(0)'
    requestAnimationFrame(() => { document.body.style.transform = '' })
  }
}

/** iOS only: reset the WKWebView offset after the keyboard hides (blur, resize or unmount). Returns cleanup. */
export function installIosViewportReset(): () => void {
  const vv = window.visualViewport
  let timer: ReturnType<typeof setTimeout> | undefined
  const check = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      const root = document.scrollingElement ?? document.documentElement
      const state: ViewportState = {
        editableFocused: isEditable(document.activeElement),
        innerHeight: window.innerHeight,
        visualHeight: vv?.height ?? window.innerHeight,
        scrollHeight: root.scrollHeight,
        scrollY: window.scrollY,
        offsetTop: vv?.offsetTop ?? 0,
      }
      if (needsViewportReset(state)) resetViewport()
    }, 120)
  }
  document.addEventListener('focusout', check, true)
  vv?.addEventListener('resize', check)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('focusout', check, true)
    vv?.removeEventListener('resize', check)
  }
}

interface ResizeSource {
  addEventListener(type: 'resize', fn: () => void): void
  removeEventListener(type: 'resize', fn: () => void): void
}

/** Resolves on the next visual-viewport resize (keyboard closing) or after capMs, whichever comes first. */
export function waitForKeyboardClose(vv: ResizeSource | null | undefined, capMs = 300): Promise<void> {
  if (!vv) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      vv.removeEventListener('resize', done)
      resolve()
    }
    const timer = setTimeout(done, capMs)
    vv.addEventListener('resize', done)
  })
}
