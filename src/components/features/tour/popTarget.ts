/** Data appears: the tour target a save just filled pops once (nothing with reduced motion). */
export function popTarget(id: string) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`[data-tour-target="${id}"]`)
    if (!el) return
    el.classList.add('tour-pop')
    el.addEventListener('animationend', () => el.classList.remove('tour-pop'), { once: true })
  })
}
