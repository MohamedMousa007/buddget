export interface ViewportState {
  editableFocused: boolean
  innerHeight: number
  visualHeight: number
  scrollHeight: number
}

const KEYBOARD_SLACK_PX = 40

/**
 * True when the soft keyboard is gone and nothing editable holds focus, yet the
 * page itself does not scroll: any remaining window/visual-viewport offset is
 * the stale WKWebView shift left behind by the keyboard and must be reset.
 */
export function needsViewportReset(s: ViewportState): boolean {
  if (s.editableFocused) return false
  if (s.innerHeight - s.visualHeight > KEYBOARD_SLACK_PX) return false
  return s.scrollHeight <= s.innerHeight + 1
}

function isEditable(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable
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
      }
      if (needsViewportReset(state)) window.scrollTo(0, 0)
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
