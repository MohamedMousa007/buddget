/** Role colour dot: a category token (cat-1..6) from admin_roles.color. */
export function RoleDot({ color, size = 'sm' }: { color?: string | null; size?: 'sm' | 'lg' }) {
  if (!color) return null
  return <span aria-hidden className={`me-1.5 inline-block shrink-0 rounded-full ${size === 'lg' ? 'size-3.5' : 'size-2'}`} style={{ background: `var(--color-${color})` }} />
}
