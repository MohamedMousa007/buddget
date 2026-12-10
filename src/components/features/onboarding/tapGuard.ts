/** A second tap on a closing sheet's button lands on the footer button the sheet was covering (ONB-06). */
export const CLOSE_GRACE_MS = 400

export function createCloseGuard(now: () => number = () => performance.now()) {
  let closedAt = -Infinity
  return {
    arm: () => { closedAt = now() },
    /** Runs `fn` unless the sheet closed less than CLOSE_GRACE_MS ago. */
    guard: <A extends unknown[]>(fn: (...args: A) => void) => (...args: A) => {
      if (now() - closedAt < CLOSE_GRACE_MS) return
      fn(...args)
    },
  }
}
