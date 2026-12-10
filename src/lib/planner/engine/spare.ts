import type { Intent, Loose, SpareProposal, SpareRow } from '../types'

type Target = Omit<SpareRow, 'amount' | 'accepted'>
import { unitOf } from '../money'
import { proposed } from './debts'

const MUST_TIERS = new Set(['needs', 'known', 'owed'])
const byId = (a: Loose, b: Loose) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const byDeadline = (a: Loose, b: Loose) => (a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : a.priority - b.priority || byId(a, b))

/**
 * D48: what is left after the ladder and every paced step (`free`), offered to the intent's targets. The person accepts
 * row by row; nothing moves until then. A cushion of needs and payments stays free first. The whole spare is filled into
 * the targets in order, each up to its cap, at most `spareMaxRows` rows, and each row is rounded down once at the end.
 * Called by `allocate` only with an intent, no shortfall and no unranked owed list; `parts` are this month's, before
 * any accepted row is applied, so accepting one row never changes the amount of another.
 */
export function spareProposal(n: Loose, policy: Loose, parts: Loose[], free: number, intent: Intent, chosenGoal: string | null, accepted: Loose): SpareProposal | null {
  const funded = (pred: (p: Loose) => boolean) => parts.filter(pred).reduce((t, p) => t + p.funded, 0)
  const must = parts.filter((p) => MUST_TIERS.has(p.tier)).reduce((t, p) => t + p.want, 0)
  const months = n.incomes.some((i: Loose) => i.varying) ? policy.spareCushionMonths.variableIncome : policy.spareCushionMonths.usual
  const cushion = months * must
  const spare = free - cushion
  if (spare <= 0) return null

  // Debts that can take extra (not an instalment, overdraft, flat-rate or family debt), in the D44 proposed order. Cap:
  // balance + one month's interest at its rate (none when the rate is unknown: the row is an estimate) - this month's
  // minimum - the pace extra already planned. A card is taken as still in use (D40/D45): the plan cannot know it is not, and
  // "it reaches 0 only if new charges are paid in full" is true either way.
  const debts = (): Target[] => n.debts
    .filter((d: Loose) => d.balance > 0 && !d.balanceUnknown && !d.flat && d.standing !== 'relational' && !['installment', 'overdraft', 'family', 'friend'].includes(d.kind))
    .sort(proposed)
    .map((d: Loose) => ({
      id: d.id, kind: 'debt', line: `${d.id}#extra`, label: d.label,
      cap: d.balance + (d.aprUnknown ? 0 : Math.round(d.balance * d.r)) - funded((p) => p.ref === d.id && p.kind === 'debt_min') - funded((p) => p.id === `${d.id}#extra`),
      estimated: Boolean(d.aprUnknown), inUse: d.kind === 'credit_card', legalRisk: Boolean(d.legalRisk),
    }))
  const reserve = (): Target[] => [{
    id: 'reserve.full', kind: 'reserve', line: 'reserve.full', label: 'Full reserve',
    cap: n.reserve.fullTarget - n.reserve.now - funded((p) => p.id === 'reserve.starter' || p.id === 'reserve.full'), estimated: false, inUse: false, legalRisk: false,
  }]
  const goal = (g: Loose): Target => ({ id: g.id, kind: 'goal', line: g.id, label: g.label, cap: g.remaining - funded((p) => p.kind === 'goal' && p.id === g.id), estimated: false, inUse: false, legalRisk: false })
  const open = (g: Loose) => !g.past && g.remaining > 0
  const targets = intent === 'debt' ? debts()
    : intent === 'save' ? [...reserve(), ...n.goals.filter((g: Loose) => g.deadline && open(g)).sort(byDeadline).map(goal)]
      : [...n.goals.filter((g: Loose) => g.id === chosenGoal && open(g)).map(goal), ...reserve()]

  const step = policy.spareRoundTo * unitOf(n.planCur)
  const rows: SpareRow[] = []
  let left = spare
  for (const t of targets.filter((x) => x.cap > 0)) {
    if (rows.length >= policy.spareMaxRows || left <= 0) break
    const raw = Math.min(t.cap, left)
    left -= raw
    rows.push({ ...t, amount: Math.floor(raw / step) * step, accepted: false })
  }
  const kept = rows.filter((r) => r.amount > 0).map((r) => ({ ...r, accepted: accepted?.[r.id] === true }))
  if (!kept.length && targets.some((x) => x.cap > 0)) return null

  // Save more while a costly debt is open: its rate beside what savings earn (D27). The person decides.
  const costly = intent === 'save' ? [...n.debts].filter((d: Loose) => d.costly && d.balance > 0).sort(proposed)[0] : null
  return {
    free, cushion, months, spare, left: free - kept.reduce((t, r) => t + r.amount, 0), rows: kept,
    reason: targets.some((x) => x.cap > 0) ? null : 'no_target',
    compare: costly ? { id: costly.id, label: costly.label, rate: costly.aprUnknown ? null : costly.effApr ?? null, saving: n.threshold?.apr ?? null } : null,
  }
}
