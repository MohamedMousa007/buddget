/**
 * Drains pending user signals into verdicts — the step that closes the correction loop.
 *
 * Runs opportunistically in the parse route's `after()` rather than on a cron: any SMS arriving
 * for any user is a fine moment to spend a little background work, and it needs no new
 * infrastructure. The RPC it starts from is cheap and usually returns nothing.
 *
 * Cost note (D1): this never writes an `sms_parse_log` row, and the per-user AI quota is derived
 * from that table — so the system's own quality checks can never exhaust a user's 100/day
 * parsing budget. That property is load-bearing; do not make this function log a parse.
 */
import type { ServiceClient } from '@/lib/supabase/service'
import {
  ADJUDICATOR_PROMPT,
  buildAdjudicationPrompt,
  parseAdjudication,
  validateCorrection,
  verdictCountsAgainstTemplate,
  type AdjudicationInput,
} from '@/lib/sms/adjudicator'
import { bumpTemplateFailure } from '@/lib/sms/bumpTemplateFailure'
import { maskPii } from '@/lib/sms/maskPii'
import { bodyShapeKey } from '@/lib/sms/routingKey'
import { reserveAiQuota, settleAiQuota } from '@/lib/server/ai/quota'
import { estimateUnits } from '@/lib/server/ai/units'

/** Templates adjudicated per invocation — this is background work riding on a user request. */
const MAX_TEMPLATES_PER_RUN = 2

interface SignalRow {
  id: string
  template_id: string | null
  sms_log_id: string | null
  user_id: string
  signal_kind: 'objective_edit' | 'delete' | 'reported'
  field: string | null
  old_value: string | null
  new_value: string | null
}

export interface AdjudicationDeps {
  /** Calls the model with a system prompt + user content, returning parsed JSON or null. */
  askModel: (system: string, user: string, opts: { maxOutputTokens: number }) => Promise<unknown | null>
}

/** A verdict is one small JSON object. */
const ADJUDICATION_MAX_OUTPUT_TOKENS = 400

/** The model call under the user's AI quota. Null when the quota says no or the model is unavailable, so the signal stays pending. */
async function askMetered(deps: AdjudicationDeps, userId: string, system: string, user: string): Promise<unknown | null> {
  const chars = system.length + user.length
  const quota = await reserveAiQuota({ userId, feature: 'sms', estUnits: estimateUnits(chars, ADJUDICATION_MAX_OUTPUT_TOKENS) })
  if (!quota.allowed) return null
  const started = Date.now()
  let raw: unknown | null = null
  try {
    raw = await deps.askModel(system, user, { maxOutputTokens: ADJUDICATION_MAX_OUTPUT_TOKENS })
    return raw
  } finally {
    await settleAiQuota(quota, {
      model: 'sms-adjudicator',
      tier: 'fast',
      latencyMs: Date.now() - started,
      usage: { promptTokens: Math.ceil(chars / 4), cachedTokens: 0, outputTokens: raw === null ? 0 : ADJUDICATION_MAX_OUTPUT_TOKENS },
      status: raw === null ? 'error' : 'ok',
    })
  }
}

/**
 * Adjudicates every template that has reached the signal threshold.
 * Returns a short summary for logging; never throws — quality bookkeeping must not break the
 * request it is riding on.
 */
export async function runAdjudication(
  service: ServiceClient,
  deps: AdjudicationDeps,
): Promise<{ adjudicated: number; counted: number }> {
  let adjudicated = 0
  let counted = 0

  try {
    const { data: due } = await service.rpc('sms_templates_awaiting_adjudication', {
      p_undo_grace_seconds: 120,
    })
    // Signals with no template group under NULL in the RPC; they are adjudicateAiOnly's, and `.eq(null)` matches nothing,
    // so a NULL row here only took one of the two slots every run (audit 2026-12-02).
    const templates = ((due ?? []) as Array<{ template_id: string | null }>)
      .filter((t): t is { template_id: string } => t.template_id != null)
      .slice(0, MAX_TEMPLATES_PER_RUN)
    if (templates.length === 0) return { adjudicated, counted }

    for (const { template_id } of templates) {
      const { data: signalRows } = await service
        .from('sms_template_signals')
        .select('id, template_id, sms_log_id, user_id, signal_kind, field, old_value, new_value')
        .eq('template_id', template_id)
        .is('verdict', null)
        .order('created_at', { ascending: true })
        .limit(10)

      const signals = (signalRows ?? []) as SignalRow[]
      if (signals.length === 0) continue

      // Adjudicate against ONE message — the signals are all complaints about the same template,
      // and the first with a body is enough to judge whether the extraction matches the SMS.
      const logId = signals.find((s) => s.sms_log_id)?.sms_log_id
      if (!logId) {
        await markVerdict(service, signals, 'unclear')
        continue
      }

      const judged = signals.filter((s) => s.sms_log_id === logId)
      const { data: log } = await service
        .from('sms_parse_log')
        .select('raw_body, amount, currency, kind, merchant, account_last4, received_at')
        .eq('id', logId)
        .maybeSingle()
      if (!log?.raw_body) {
        await markVerdict(service, judged, 'unclear')
        continue
      }

      const input: AdjudicationInput = {
        body: log.raw_body as string,
        extracted: {
          amount: (log.amount as number | null) ?? null,
          currency: (log.currency as string | null) ?? null,
          kind: (log.kind as string | null) ?? null,
          last4: (log.account_last4 as string | null) ?? null,
          date: ((log.received_at as string | null) ?? '').slice(0, 10) || null,
        },
        changes: judged.map((s) => ({
          signalKind: s.signal_kind,
          field: s.field,
          from: s.old_value,
          to: s.new_value,
        })),
      }

      const raw = await askMetered(deps, judged[0].user_id, ADJUDICATOR_PROMPT, buildAdjudicationPrompt(input, (log.merchant as string | null) ?? null))
      if (raw === null) continue // model unavailable or over quota — leave the signals pending for next time

      const result = parseAdjudication(raw)
      await markVerdict(service, judged, result.verdict)
      adjudicated += judged.length

      if (verdictCountsAgainstTemplate(result.verdict)) {
        counted++
        await bumpTemplateFailure(service, {
          templateId: template_id,
          // A user-reported defect is real but singular; let it accumulate as a rate rather than
          // retire a template on one person's say-so.
          hard: false,
          reason: `adjudicated_${result.verdict}: ${result.reason ?? ''}`.slice(0, 200),
          userId: judged[0].user_id,
        })

        // The correction is the system's memory: injected into future prompts for this message
        // shape so the same mistake is not repeated for the next user.
        const corrected = result.verdict === 'parse_error' ? validateCorrection(result.corrected, input.body) : undefined
        if (corrected) {
          const shape = bodyShapeKey(input.body)
          if (shape) {
            await service.from('sms_corrections').insert({
              body_shape_key: shape,
              redacted_body: maskPii(input.body),
              corrected_fields: corrected,
              source_template_id: template_id,
              source_signal_id: judged[0].id,
              confidence: result.confidence,
            })
          }
        }
      }
    }

    // AI-only signals: a user corrected a row the AI parsed before any template existed for its
    // shape. There is no template to blame, so the only product is a correction exemplar keyed
    // by body shape — which then guides future AI parses so the mistake is not repeated.
    adjudicated += await adjudicateAiOnly(service, deps)
  } catch (e) {
    console.warn('[sms/adjudication] run failed', e)
  }

  return { adjudicated, counted }
}

/**
 * Adjudicates signals with no template (AI-only rows).
 *
 * Each is judged individually — there is no template reputation to protect, so no threshold is
 * needed, and the adjudicator itself filters a mere preference edit from a real parse_error. On
 * a parse_error it stores an exemplar (no template attribution, no failure bump).
 */
async function adjudicateAiOnly(service: ServiceClient, deps: AdjudicationDeps): Promise<number> {
  // No threshold: an AI-only signal blames no template, so there is nothing to protect from a
  // single call, and the adjudicator itself rejects a preference edit. Only the undo grace applies.
  const graceCutoff = new Date(Date.now() - 120_000).toISOString()
  const { data: signalRows } = await service
    .from('sms_template_signals')
    .select('id, template_id, sms_log_id, user_id, signal_kind, field, old_value, new_value')
    .is('template_id', null)
    .is('verdict', null)
    .lt('created_at', graceCutoff)
    .order('created_at', { ascending: true })
    .limit(MAX_TEMPLATES_PER_RUN)

  const signals = (signalRows ?? []) as SignalRow[]
  let done = 0

  for (const sig of signals) {
    if (!sig.sms_log_id) {
      await markVerdict(service, [sig], 'unclear')
      continue
    }
    const { data: log } = await service
      .from('sms_parse_log')
      .select('raw_body, amount, currency, kind, merchant, account_last4, received_at')
      .eq('id', sig.sms_log_id)
      .maybeSingle()
    if (!log?.raw_body) {
      await markVerdict(service, [sig], 'unclear')
      continue
    }

    const input: AdjudicationInput = {
      body: log.raw_body as string,
      extracted: {
        amount: (log.amount as number | null) ?? null,
        currency: (log.currency as string | null) ?? null,
        kind: (log.kind as string | null) ?? null,
        last4: (log.account_last4 as string | null) ?? null,
        date: ((log.received_at as string | null) ?? '').slice(0, 10) || null,
      },
      changes: [{ signalKind: sig.signal_kind, field: sig.field, from: sig.old_value, to: sig.new_value }],
    }

    const raw = await askMetered(deps, sig.user_id, ADJUDICATOR_PROMPT, buildAdjudicationPrompt(input, (log.merchant as string | null) ?? null))
    if (raw === null) continue // model unavailable or over quota — leave pending

    const result = parseAdjudication(raw)
    await markVerdict(service, [sig], result.verdict)
    done++

    const corrected = result.verdict === 'parse_error' ? validateCorrection(result.corrected, input.body) : undefined
    if (corrected) {
      const shape = bodyShapeKey(input.body)
      if (shape) {
        await service.from('sms_corrections').insert({
          body_shape_key: shape,
          redacted_body: maskPii(input.body),
          corrected_fields: corrected,
          source_template_id: null,
          source_signal_id: sig.id,
          confidence: result.confidence,
        })
      }
    }
  }
  return done
}

/**
 * R2 — retire templates whose amount never varies.
 *
 * A capture group that yields the SAME amount across many DIFFERENT message bodies is pointing
 * at a constant (a fee, a hotline number, a credit limit), not at the transaction amount. This
 * is near-certain, so it is a HARD signal: one hit quarantines, and shadow mode then confirms it
 * against live AI parses before anything is retired.
 *
 * Runs in the same background pass as adjudication rather than per-parse, because it is a
 * question about a template's history, not about the message in hand.
 */
export async function runZeroVarianceCheck(service: ServiceClient): Promise<number> {
  try {
    const { data } = await service.rpc('detect_zero_variance_templates', { p_min_matches: 4 })
    const hits = (data ?? []) as Array<{ template_id: string; distinct_bodies: number; amount: number }>
    for (const h of hits) {
      await service.rpc('bump_sms_template_failure', {
        p_template_id: h.template_id,
        p_hard: true,
        p_reason: `zero_variance_amount: ${h.amount} across ${h.distinct_bodies} distinct bodies`,
      })
    }
    return hits.length
  } catch (e) {
    console.warn('[sms/health] zero-variance check failed', e)
    return 0
  }
}

async function markVerdict(
  service: ServiceClient,
  signals: SignalRow[],
  verdict: string,
): Promise<void> {
  await service
    .from('sms_template_signals')
    .update({ verdict, adjudicated_at: new Date().toISOString() })
    .in(
      'id',
      signals.map((s) => s.id),
    )
}
