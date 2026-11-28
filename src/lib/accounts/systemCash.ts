/** The user's system Cash id: fixed per user, so every device (and the server) creates the same row (docs/SYSTEM_CASH_PLAN.md). */
export function systemCashId(userId: string): string {
  const hex = userId.replace(/-/g, '').toLowerCase().split('').map((c) => (15 - parseInt(c, 16)).toString(16)).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}
