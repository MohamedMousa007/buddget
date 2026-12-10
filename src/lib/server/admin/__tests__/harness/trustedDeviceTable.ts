/** An in-memory admin_trusted_devices that honours the filters trustedDevice.ts uses, so expiry and ownership are real logic. */
export type Row = { id: string; user_id: string; token_hash: string; label: string | null; created_at: string; expires_at: string; last_used_at: string | null }

export function trustedDeviceTable() {
  const rows: Row[] = []
  let seq = 0
  const from = (name: string) => {
    if (name !== 'admin_trusted_devices') throw new Error(`unexpected table ${name}`)
    const filters: ((r: Row) => boolean)[] = []
    let op: 'select' | 'delete' | 'update' = 'select'
    let patch: Partial<Row> = {}
    const run = () => {
      const hit = rows.filter((r) => filters.every((f) => f(r)))
      if (op === 'delete') for (const r of hit) rows.splice(rows.indexOf(r), 1)
      if (op === 'update') for (const r of hit) Object.assign(r, patch)
      return hit.map((r) => ({ ...r }))
    }
    const q = {
      insert: async (r: Omit<Row, 'id' | 'created_at' | 'last_used_at'>) => {
        rows.push({ id: `d${++seq}`, created_at: new Date().toISOString(), last_used_at: null, ...r })
        return { error: null }
      },
      select: () => q,
      delete: () => { op = 'delete'; return q },
      update: (p: Partial<Row>) => { op = 'update'; patch = p; return q },
      eq: (c: keyof Row, v: unknown) => { filters.push((r) => r[c] === v); return q },
      gt: (c: keyof Row, v: string) => { filters.push((r) => String(r[c]) > v); return q },
      lt: (c: keyof Row, v: string) => { filters.push((r) => String(r[c]) < v); return q },
      order: () => q,
      limit: () => q,
      maybeSingle: async () => ({ data: run()[0] ?? null }),
      then: (res: (v: unknown) => void) => res({ data: run(), error: null }),
    }
    return q
  }
  return { rows, service: { from } as never }
}
