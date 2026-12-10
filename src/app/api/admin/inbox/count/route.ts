import { guardAdmin, json } from '@/lib/server/admin/guard'
import { inboxContext, openCounts, visibleOpen } from '@/lib/server/admin/inbox'

/** GET: the nav badge (mine + unclaimed open to-dos the caller can see, and how many are overdue). */
export async function GET(req: Request) {
  const g = await guardAdmin(req)
  if (!g.ok) return g.res
  const ic = await inboxContext(g.ctx)
  return json(openCounts(await visibleOpen(g.ctx, ic), ic, Date.now()))
}
