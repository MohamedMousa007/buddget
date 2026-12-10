/**
 * Phone bottom clearance of the shell's <main>. 9rem = tab bar clear (76) + Buddgy orb at its lowest (56) + 12 gap, so the
 * last card scrolls clear of both. /start has neither and pads its own safe area, on every platform.
 */
export const mainBottomPadding = (path: string): string =>
  `${path === '/start' || path === '/start/' ? 'pb-0' : 'pb-[calc(9rem+env(safe-area-inset-bottom,0px))]'} lg:pb-24`
