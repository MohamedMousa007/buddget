/**
 * BUD-133: the two ways a staff member can end a quarantine by hand.
 *
 * A quarantined template normally leaves shadow mode only through `record_sms_template_shadow` (migration 0098; live
 * body in scripts/qa/schema.live.sql): N agreements with the AI restore it, one disagreement retires it. A template
 * that no message matches any more never gets that traffic and stays quarantined forever, so the admin route offers
 * the same two end states. They are copied column for column from that function, so a hand decision and a shadow
 * verdict leave identical rows.
 */

const TIERS = new Set(['template', 'curated_db'])

export type QuarantineExit = 'retire' | 'release'

/** Same row as a shadow disagreement: never matched again; the row and its sample stay for learning. */
export function retiredState(nowIso: string) {
  return { status: 'retired', retired_at: nowIso, ai_enabled: false, updated_at: nowIso }
}

/**
 * Same row as a shadow exoneration: back to active at the tier it held when it was quarantined
 * (`coalesce(prev_tier, tier)`), with every counter the exoneration resets cleared.
 */
export function releasedState(row: { tier: string; prev_tier: string | null }, nowIso: string) {
  // A prev_tier outside the tier check constraint would fail the UPDATE; keep the current tier instead.
  const tier = row.prev_tier && TIERS.has(row.prev_tier) ? row.prev_tier : row.tier
  return {
    status: 'active',
    tier,
    prev_tier: null,
    shadow_agreements: 0,
    failure_count: 0,
    hard_fail: false,
    quarantined_at: null,
    updated_at: nowIso,
  }
}
