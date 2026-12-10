import { useEffect, useState } from 'react'
import { readViewport } from '@/components/features/ai-chat/panelGeometry'

/** Whether the on-screen keyboard is up: a text field has focus, or the visual viewport has shrunk (see `keyboardOpen`). */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const read = () => setOpen(readViewport()?.keyboard ?? false)
    read()
    const vv = window.visualViewport
    // Focus leaves before the next element is active, so read once the browser has settled on the new active element.
    let timer: number | undefined
    const out = () => { timer = window.setTimeout(read, 0) }
    window.addEventListener('resize', read)
    vv?.addEventListener('resize', read)
    document.addEventListener('focusin', read)
    document.addEventListener('focusout', out)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', read)
      vv?.removeEventListener('resize', read)
      document.removeEventListener('focusin', read)
      document.removeEventListener('focusout', out)
    }
  }, [])
  return open
}
