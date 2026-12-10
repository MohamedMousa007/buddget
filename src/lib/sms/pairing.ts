/**
 * Own-account transfer + currency-exchange pairing.
 *
 * Two-leg reality: a transfer/FX produces two independent /api/sms/parse calls
 * (debit + credit), seconds apart, in either order. The first leg posts a single
 * non-spend row; when the second leg lands it claims the sibling atomically (via
 * the `sms_try_pair` RPC, FOR UPDATE SKIP LOCKED) and reconciles so the pair is
 * represented ONCE and never double-counts — soft-deleting a leg that was
 * mistakenly posted as income.
 */
import type { ServiceClient } from '@/lib/supabase/service'
import type { SmsExpenseKind } from './createSmsExpense'
import type { MoneyDirection } from './directionGuard'
import { PASS_THROUGH_WINDOW_MS } from './passThrough'
import { TOP_UP_SOURCE_HOLD } from './heldReview'
import { transferCategoryFor, withCashAdvanceFlag } from './cardTransferCategory'
import {
  PAYMENT_BRANDS,
  decomposePaymentMethodName,
  isPassThroughBrand,
  normalizeBrandToken,
  resolvePaymentBrandKey,
} from '@/lib/payment/paymentMethodDefaults'

export const PAIR_WINDOW_SECONDS = 300
/** How far apart two legs sharing a payment reference may arrive (QA-38): a bank's second message can lag minutes. */
export const REFERENCE_PAIR_WINDOW_SECONDS = 24 * 3600

/**
 * True when the opposite leg of the same amount sits on the SAME account within the pass-through window: money that
 * came in and went straight out (or the reverse). That is not a transfer between the user's accounts, so the caller
 * must not pair the two as one; they stay income and spending until the user says otherwise (audit decision 6a.2).
 * ponytail: reads persisted rows, so two legs landing within the same second can miss each other and fall back to
 * the old pairing; the legs of a relay are seconds apart in practice.
 */
export async function hasOppositeLegOnSameAccount(
  service: ServiceClient,
  p: { userId: string; logId: string; receivedAtIso: string; amount: number; accountLast4: string | null; kind: SmsExpenseKind },
): Promise<boolean> {
  if (!p.accountLast4) return false
  const at = new Date(p.receivedAtIso).getTime()
  if (!Number.isFinite(at)) return false
  try {
    const { data } = await service
      .from('sms_parse_log')
      .select('id')
      .eq('user_id', p.userId)
      .eq('account_last4', p.accountLast4)
      .eq('amount', p.amount)
      .eq('is_duplicate', false)
      .in('kind', p.kind === 'instant_transfer_out' ? ['instant_transfer_in', 'income'] : ['instant_transfer_out'])
      .neq('id', p.logId)
      .gte('received_at', new Date(at - PASS_THROUGH_WINDOW_MS).toISOString())
      .lte('received_at', new Date(at + PASS_THROUGH_WINDOW_MS).toISOString())
      .limit(1)
    return (data?.length ?? 0) > 0
  } catch (e) {
    // A failed read must not lose the message: fall back to the pairing that existed before this check.
    console.warn('[sms/pairing] same-account check failed', e)
    return false
  }
}

/** Legs arriving together both look for a sibling before either has persisted its `kind`. */
const PAIR_RETRY_DELAY_MS = 400

/**
 * A claimed sibling still `processing` has not posted yet: the claimer waits for it to settle before reconciling,
 * or it would see no row, post nothing, and the sibling would then post its own (income) row beside it.
 * 150 ms x 70 is about 10 s, far above the few queries between a leg's claim and its log promotion.
 */
const SETTLE_POLL_MS = 150
const SETTLE_MAX_POLLS = 70

export interface OwnTransferCandidate {
  id: string
  amount: number
  accountLast4: string | null
  deviceId: string | null
  counterpartyHash: string | null
  sameReference: boolean
}

/**
 * The opposite leg this one may be the other half of: unclaimed, inside the pairing window, carrying the same
 * reference or, failing that, the nearest leg of a comparable amount. Read-only: nothing is claimed here, so a pair
 * that is only going to be asked about keeps its pairing slot.
 */
export async function findOwnTransferCandidate(
  service: ServiceClient,
  p: { userId: string; logId: string; receivedAtIso: string; amount: number; kind: SmsExpenseKind; reference: string | null; referenceHash?: string | null },
): Promise<OwnTransferCandidate | null> {
  const at = new Date(p.receivedAtIso).getTime()
  if (!Number.isFinite(at)) return null
  const read = (windowSeconds: number, byReferenceHash: string | null, limit: number) => {
    let q = service
      .from('sms_parse_log')
      .select('id, amount, account_last4, device_id, counterparty_hash, raw_body, received_at, own_transfer_verdict')
      .eq('user_id', p.userId)
    if (byReferenceHash) q = q.eq('reference_hash', byReferenceHash)
    return q
      .eq('parsed_ok', true)
      .eq('is_duplicate', false)
      .is('paired_log_id', null)
      .in('kind', p.kind === 'instant_transfer_out' ? ['instant_transfer_in', 'own_transfer'] : ['instant_transfer_out', 'own_transfer'])
      .neq('id', p.logId)
      .gte('received_at', new Date(at - windowSeconds * 1000).toISOString())
      .lte('received_at', new Date(at + windowSeconds * 1000).toISOString())
      .limit(limit)
  }
  try {
    let { data } = await read(PAIR_WINDOW_SECONDS, null, 20)
    // Nothing inside the window: a leg sharing this payment reference may still be waiting, up to a day apart (QA-38).
    const byHash = !data?.length && !!p.reference && !!p.referenceHash
    if (byHash) ({ data } = await read(REFERENCE_PAIR_WINDOW_SECONDS, p.referenceHash!, 5))
    const rows = ((data ?? []) as Array<{ id: string; amount: number | null; account_last4: string | null; device_id: string | null; counterparty_hash: string | null; raw_body: string | null; received_at: string | null; own_transfer_verdict: string | null }>)
      // A pair the user already said no to is never offered again.
      .filter((r) => r.amount != null && r.own_transfer_verdict !== 'undone' && r.own_transfer_verdict !== 'declined')
      .map((r) => ({ r, sameReference: byHash || (!!p.reference && (r.raw_body ?? '').toLowerCase().includes(p.reference.toLowerCase())), gap: Math.abs(new Date(r.received_at ?? p.receivedAtIso).getTime() - at) }))
      .filter((c) => c.sameReference || Math.abs((c.r.amount as number) - p.amount) <= transferFeeTolerance(Math.max(c.r.amount as number, p.amount)))
      .sort((x, y) => Number(y.sameReference) - Number(x.sameReference) || x.gap - y.gap)
    const best = rows[0]
    return best ? { id: best.r.id, amount: best.r.amount as number, accountLast4: best.r.account_last4, deviceId: best.r.device_id, counterpartyHash: best.r.counterparty_hash, sameReference: best.sameReference } : null
  } catch (e) {
    console.warn('[sms/pairing] own-transfer candidate lookup failed', e)
    return null
  }
}

/**
 * What a leg knows about itself that the pairing guards compare (migration 0271). Only known values are written, so
 * publishing never blanks a column and an unknown stays unknown (I7).
 */
export interface LegFacts {
  currency?: string | null
  legDirection?: MoneyDirection | null
  counterpartyLast4?: string | null
  counterpartyHash?: string | null
  counterpartyIsSelf?: boolean | null
  referenceHash?: string | null
}

function legFactColumns(f: LegFacts): Record<string, unknown> {
  return {
    ...(f.currency ? { currency: f.currency } : {}),
    ...(f.legDirection ? { leg_direction: f.legDirection } : {}),
    ...(f.counterpartyLast4 ? { counterparty_last4: f.counterpartyLast4 } : {}),
    ...(f.counterpartyHash ? { counterparty_hash: f.counterpartyHash } : {}),
    ...(f.counterpartyIsSelf != null ? { counterparty_is_self: f.counterpartyIsSelf } : {}),
    ...(f.referenceHash ? { reference_hash: f.referenceHash } : {}),
  }
}

/**
 * The direction of money a leg carries, decided by the kind it ARRIVED with. Dispatch relabels kinds (a purchase that
 * funds a wallet becomes an own transfer), so the direction has to be taken before that happens.
 */
export function legDirectionOfKind(kind: SmsExpenseKind): MoneyDirection | null {
  if (kind === 'instant_transfer_in' || kind === 'income' || kind === 'cc_payoff') return 'credit'
  if (kind === 'instant_transfer_out' || kind === 'purchase' || kind === 'online_purchase') return 'debit'
  return null
}

/** Makes this leg visible to a sibling that is being processed at the same moment (the route persists these only at the end). */
export async function publishTransferLeg(
  service: ServiceClient,
  p: { logId: string; kind: SmsExpenseKind; amount: number; accountLast4: string | null } & LegFacts,
): Promise<void> {
  const { error } = await service
    .from('sms_parse_log')
    .update({ kind: p.kind, parsed_ok: true, amount: p.amount, ...(p.accountLast4 ? { account_last4: p.accountLast4 } : {}), ...legFactColumns(p) })
    .eq('id', p.logId)
  if (error) console.warn('[sms/pairing] publishing transfer leg failed', error)
}

/** The wait before a second look for a sibling that arrived together with this leg. */
export const pauseForSibling = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, PAIR_RETRY_DELAY_MS))

const tailPair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a])

/** The user's remembered answer for transfers between these two account tails, or null when never asked. */
export async function rememberedOwnAnswer(service: ServiceClient, userId: string, a: string | null, b: string | null): Promise<boolean | null> {
  if (!a || !b || a === b) return null
  const [x, y] = tailPair(a, b)
  try {
    const { data } = await service.from('sms_own_transfer_answers').select('is_own').eq('user_id', userId).eq('account_a', x).eq('account_b', y).maybeSingle()
    return data ? data.is_own === true : null
  } catch {
    return null
  }
}

/** Remembers the user's answer for this pair of account tails. */
export async function rememberOwnAnswer(service: ServiceClient, userId: string, a: string | null, b: string | null, isOwn: boolean): Promise<void> {
  if (!a || !b || a === b) return
  const [x, y] = tailPair(a, b)
  await service.from('sms_own_transfer_answers').upsert({ user_id: userId, account_a: x, account_b: y, is_own: isOwn, answered_at: new Date().toISOString() })
}

/** Logs what was found for a transfer leg (and its candidate), whether or not anything was applied. Never throws. */
export async function recordOwnTransferEvidence(
  service: ServiceClient,
  logId: string,
  candidateId: string | null,
  decision: { verdict: string; signals: readonly string[] },
): Promise<void> {
  try {
    await service.from('sms_parse_log').update({ own_transfer_verdict: decision.verdict, own_transfer_signals: [...decision.signals], own_transfer_candidate: candidateId }).eq('id', logId)
    if (candidateId && decision.verdict !== 'none') {
      await service.from('sms_parse_log').update({ own_transfer_verdict: decision.verdict, own_transfer_signals: [...decision.signals], own_transfer_candidate: logId }).eq('id', candidateId)
    }
  } catch (e) {
    console.warn('[sms/pairing] own-transfer evidence not recorded', e)
  }
}

/**
 * Explicit "money is being loaded" wording, EN + AR. Only consulted for brands you can
 * also buy from (see {@link AlsoMerchantBrand}) — a tank of fuel and a card reload both
 * come from ADNOC, and only this tells them apart. Deliberately excludes a bare "load",
 * which shows up in unrelated wording too often to be a signal.
 */
export { TOP_UP_SOURCE_HOLD }

const TOP_UP_WORDING = /\btop[\s-]?up\b|\btopup\b|\breload\b|\brecharge\b|شحن|تعبئة/i

interface StoredValueMethod {
  provider: string
  alsoMerchant: boolean
  /** Catalogue brand of the method, when its name resolves to one. */
  brandId: string | null
}

/**
 * Every exact spelling a catalogue brand goes by (id, name, full name, aliases), folded. A wallet is often printed
 * under a name the user did not type: STC Pay became "STC Bank", and a bank prints whichever the acquirer registered.
 */
export function brandSpellings(brandId: string | null): string[] {
  const b = brandId ? PAYMENT_BRANDS[brandId] : undefined
  return b ? [brandId as string, b.name, b.full, ...(b.aliases ?? [])].filter((t): t is string => !!t).map(normalizeBrandToken) : []
}

/**
 * The user's own methods that actually HOLD a balance — wallets and prepaid cards.
 *
 * These are the only things that can be topped up, and the only ones whose top-up needs
 * name matching at all: a bank or card leg is identified by last4 via
 * {@link readOwnAccount}. A wallet may have no card, so the NAME is often the only
 * handle an SMS gives us. Three filters keep that handle honest:
 *  - pass-through brands are dropped: Apple Pay and InstaPay are `type: 'wallet'` and sit
 *    in the SA/AE/EG quick-add lists, but hold no balance, so "topping one up" is not a
 *    thing and treating a payment through one as a transfer would erase real spend.
 *  - the " · tag" and " ••1234" suffixes are stripped, so "Barq · Personal" and
 *    "Telda ••1234" still match as "Barq" / "Telda". Wallets carry a last4 now, because a
 *    wallet's card is part of the wallet — so the last4 form is normal, not an edge case.
 *  - names under 3 chars are too generic to match safely.
 */
async function ownStoredValueMethods(
  service: ServiceClient,
  userId: string,
): Promise<StoredValueMethod[]> {
  const { data } = await service
    .from('payment_methods')
    .select('name, last4, type')
    .eq('user_id', userId)
    .in('type', ['wallet', 'prepaid_card'])
    .is('deleted_at', null)
  return (data ?? [])
    // A bank-issued prepaid card ("CIB Prepaid ••1234") would name-match every SMS of its bank; its last4 identifies it.
    .filter((m) => !(m.type === 'prepaid_card' && PAYMENT_BRANDS[resolvePaymentBrandKey((m.name as string | null) ?? '') ?? '']?.type === 'bank_account'))
    .map((m) => {
      const raw = (m.name as string | null)?.trim() ?? ''
      const provider = decomposePaymentMethodName(raw, (m.last4 as string | null) ?? undefined).provider
      const brandId = resolvePaymentBrandKey(provider)
      return {
        provider,
        brandId,
        alsoMerchant: brandId ? PAYMENT_BRANDS[brandId].alsoMerchant === true : false,
        passThrough: isPassThroughBrand(provider),
      }
    })
    .filter((m) => m.provider.length >= 3 && !m.passThrough)
}

/**
 * True when `merchant` IS one of the user's own stored-value methods — i.e. this leg is
 * the funding side of a top-up rather than a purchase.
 *
 * Compares the WHOLE merchant string, never a substring: substring matching would turn a
 * shop called "Lucky Market" into a transfer. The whole string may be the method's name or
 * any exact spelling of its brand ("STC Bank" for an STC Pay wallet). A brand that is also
 * somewhere you buy from (`careem` is an alias of the Careem Pay wallet) is still protected
 * by the top-up wording rule below. Exact matching fails safe — an unrecognised top-up
 * just stays spend, which is only the status quo.
 *
 * For a brand you can also buy FROM, an exact merchant hit is still ambiguous (fuel at
 * ADNOC vs reloading the ADNOC card), so those additionally require {@link TOP_UP_WORDING}.
 * For everything else the hit is unambiguous: nobody buys goods from their own wallet.
 */
export async function ownTopUpWallet(
  service: ServiceClient,
  userId: string,
  merchant: string | null,
  body: string | null,
): Promise<string | null> {
  if (!merchant) return null
  const norm = normalizeBrandToken(merchant)
  if (!norm) return null
  const hit = (await ownStoredValueMethods(service, userId)).find(
    (m) => normalizeBrandToken(m.provider) === norm || brandSpellings(m.brandId).includes(norm),
  )
  if (!hit) return null
  return !hit.alsoMerchant || TOP_UP_WORDING.test(body ?? '') ? normalizeBrandToken(hit.provider) : null
}

export async function isOwnTopUpTarget(
  service: ServiceClient,
  userId: string,
  merchant: string | null,
  body: string | null,
): Promise<boolean> {
  return (await ownTopUpWallet(service, userId, merchant, body)) !== null
}

/**
 * The user's own stored-value methods (folded provider names) that `text` mentions — the wallet's own
 * SMS ("Money Added to your Barq wallet", "Withdrawal from your Barq wallet").
 *
 * Word-boundary rather than exact, because here the name sits inside a sentence ("Barq"
 * must not fire on "Barqawi"). Safe to be lenient where {@link isOwnTopUpTarget} is not:
 * the caller treats this leg as a transfer only once a sibling proves the pair, and
 * otherwise books it as income or a remittance exactly as before.
 */
export async function walletsNamedIn(service: ServiceClient, userId: string, text: string | null): Promise<string[]> {
  if (!text) return []
  const methods = await ownStoredValueMethods(service, userId)
  return methods
    .filter((m) => {
      const escaped = m.provider.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return new RegExp(`(^|\\W)${escaped}(\\W|$)`, 'i').test(text)
    })
    .map((m) => normalizeBrandToken(m.provider))
}

/** The card digits of the user's own wallets and prepaid cards: a credit carrying one is that method's own SMS. */
export async function storedValueTails(service: ServiceClient, userId: string): Promise<string[]> {
  const { data } = await service
    .from('payment_methods')
    .select('last4')
    .eq('user_id', userId)
    .in('type', ['wallet', 'prepaid_card'])
    .is('deleted_at', null)
  return (data ?? []).map((m) => m.last4 as string | null).filter((t): t is string => !!t)
}

export async function namesOwnStoredValue(
  service: ServiceClient,
  userId: string,
  text: string | null,
): Promise<boolean> {
  return (await walletsNamedIn(service, userId, text)).length > 0
}

/** The route stores no merchant on a leg whose applied kind is own_transfer, so the bank leg is read from the columns it does write. */
async function isBankLegOf(
  service: ServiceClient,
  userId: string,
  wallet: string,
  c: { merchant?: unknown; merchant_normalized?: unknown; clean_title?: unknown; raw_body?: unknown },
): Promise<boolean> {
  for (const name of [c.merchant, c.merchant_normalized, c.clean_title]) {
    if (typeof name === 'string' && (await ownTopUpWallet(service, userId, name, c.raw_body as string | null)) === wallet) return true
  }
  return false
}

interface WalletFeeLeg { id: string; kind: string; amount: number; accountLast4: string | null }

/**
 * The other leg of a wallet top-up that carried a fee (finding N9, invariants I3, I7), read and verified but not
 * claimed. A top-up is two messages: the bank debit, a purchase at the user's own wallet W (`ownTopUpWallet`), and
 * W's own credit, which names W. The credit is never larger than the debit, and the two differ by at most the fee
 * tolerance. `side` is this message's side: 'credit' (the wallet's message, looking for the bank debit) or 'debit'
 * (the bank leg, looking for the wallet's credit). The nearest unpaired leg in the pairing window that passes wins.
 */
export async function findWalletFeeLeg(
  service: ServiceClient,
  p: { userId: string; logId: string; receivedAtIso: string; amount: number; wallet: string; side: 'credit' | 'debit' },
): Promise<WalletFeeLeg | null> {
  const at = Date.parse(p.receivedAtIso)
  if (!Number.isFinite(at)) return null
  const tolerance = transferFeeTolerance(p.amount)
  const { data } = await service
    .from('sms_parse_log')
    .select('id, kind, amount, account_last4, merchant, merchant_normalized, clean_title, raw_body, received_at, status, is_duplicate, awaiting_confirmation, failure_code')
    .eq('user_id', p.userId)
    .in('kind', p.side === 'credit' ? ['own_transfer'] : ['instant_transfer_in', 'income'])
    .eq('parsed_ok', true)
    .is('paired_log_id', null)
    .gte('received_at', new Date(at - PAIR_WINDOW_SECONDS * 1000).toISOString())
    .lte('received_at', new Date(at + PAIR_WINDOW_SECONDS * 1000).toISOString())
    .gte('amount', p.side === 'credit' ? p.amount : p.amount - tolerance)
    .lte('amount', p.side === 'credit' ? p.amount + tolerance : p.amount)
  const candidates = (data ?? [])
    .filter((c) => c.id !== p.logId && c.amount != null && !c.is_duplicate && (!c.awaiting_confirmation || c.failure_code === TOP_UP_SOURCE_HOLD) && c.status !== 'failed' && c.status !== 'rejected')
    .filter((c) => (p.side === 'credit' ? (c.amount as number) > p.amount : (c.amount as number) < p.amount))
    .sort((x, y) => Math.abs(Date.parse(x.received_at as string) - at) - Math.abs(Date.parse(y.received_at as string) - at))
  for (const c of candidates) {
    const names = p.side === 'credit' ? await isBankLegOf(service, p.userId, p.wallet, c) : (await walletsNamedIn(service, p.userId, c.raw_body as string | null)).includes(p.wallet)
    if (names) return { id: c.id as string, kind: c.kind as string, amount: c.amount as number, accountLast4: (c.account_last4 as string | null) ?? null }
  }
  return null
}

/**
 * Retags a sibling's expense as a non-spend Transfer.
 *
 * Needed because the FIRST leg of a two-leg movement must commit before it can know: a
 * wallet debit is booked `Remittance` (spend) on the assumption it went to a real person,
 * which is the safe guess — most do. When the matching credit into the user's OWN account
 * lands, that guess is disproved, and the surviving row would otherwise count a withdrawal
 * to your own bank as spending.
 *
 * Scoped to the caller's `instant_transfer_out` case on purpose: an FX sibling must stay
 * `Currency Exchange`, and a `cc_payoff` sibling must stay a payoff.
 */
export async function retagSiblingAsTransfer(
  service: ServiceClient,
  sibling: PairSibling,
): Promise<void> {
  if (!sibling.siblingExpenseId) return
  // ui-1210 T-1: a leg that left a credit card is a cash advance, never a Transfer.
  const { data: leg } = await service.from('expenses').select('user_id, payment_method_id, to_payment_method_id, sms_flags').eq('id', sibling.siblingExpenseId).maybeSingle()
  const move = leg ? await transferCategoryFor(service, leg.user_id, leg.payment_method_id, leg.to_payment_method_id) : { category: 'Transfer' as const, review: false }
  const flags = withCashAdvanceFlag(leg?.sms_flags, move.review)
  await service
    .from('expenses')
    .update({ category: move.category, ...(flags ? { sms_flags: flags } : {}) })
    .eq('id', sibling.siblingExpenseId)
}

export interface PairSibling {
  siblingId: string
  siblingKind: string
  siblingExpenseId: string | null
  siblingIncomeId: string | null
  siblingStatus: string
  /** A wallet credit held for "Where did this come from?": it posted nothing on purpose, and this leg answers it. */
  heldTopUp?: boolean
}

/** The facts of one leg that the pairing guards read (the columns migration 0271 reads off sms_parse_log). */
export interface PairLegFacts {
  id?: string
  kind: string | null
  legDirection?: MoneyDirection | null
  status?: string | null
  isDuplicate?: boolean | null
  awaitingConfirmation?: boolean | null
  accountLast4?: string | null
  currency?: string | null
  amount?: number | null
  counterpartyLast4?: string | null
  counterpartyHash?: string | null
  counterpartyIsSelf?: boolean | null
  referenceHash?: string | null
}

/** Mirror of public.sms_last4_match: both tails present, at least 3 characters compared, the shorter is the end of the longer. */
function sqlLast4Match(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  const n = Math.min(a.length, b.length)
  return n >= 3 && a.slice(-n) === b.slice(-n)
}

/** Mirror of public.sms_leg_direction: certain from the kind where the kind says so, else what the leg published. */
function sqlLegDirection(kind: string | null, published: MoneyDirection | null | undefined): MoneyDirection | null {
  if (kind === 'instant_transfer_in' || kind === 'cc_payoff') return 'credit'
  if (kind === 'instant_transfer_out') return 'debit'
  return published ?? null
}

/**
 * Is `sibling` allowed to be paired with `self`? The rules of guards a to f of migration 0271, each read under I7: a
 * value unknown (null) on either side passes, and a guard refuses only on two known, conflicting values.
 *
 * The SQL in 0271 is the enforcing copy; this function exists for tests and for the replay. Both must change together.
 * It does not repeat the window, the kind list, the reference match or the registered-sibling clause, which are not guards.
 *
 * `selfKind` and `selfDirection` are the arguments the caller sent with the claim; they default to what the caller's own
 * row published. `amountTolerance` is the transfer-fee allowance, which a repayment pair earns only with matching digits
 * or a shared reference.
 */
export function pairGuardsAllow(
  self: PairLegFacts,
  sibling: PairLegFacts,
  opts: { selfKind?: string | null; selfDirection?: MoneyDirection | null; selfCurrency?: string | null; siblingId?: string | null; amountTolerance?: number } = {},
): boolean {
  if (sibling.isDuplicate === true) return false
  if (sibling.status === 'failed' || sibling.status === 'rejected') return false
  if (sibling.awaitingConfirmation === true) return false
  if (opts.siblingId && sibling.id !== opts.siblingId) return false
  if (opts.selfKind === 'currency_exchange') return true

  if (self.accountLast4 && sibling.accountLast4 && sqlLast4Match(sibling.accountLast4, self.accountLast4)) return false

  const selfCurrency = opts.selfCurrency ?? self.currency
  if (selfCurrency && sibling.currency && selfCurrency.toUpperCase() !== sibling.currency.toUpperCase()) return false

  const selfKind = opts.selfKind ?? self.kind
  const selfDirection = opts.selfDirection ?? sqlLegDirection(self.kind, self.legDirection)
  const siblingDirection = sqlLegDirection(sibling.kind, sibling.legDirection)
  if (selfDirection && siblingDirection && selfDirection === siblingDirection) return false

  const selfIsCard = selfKind === 'cc_payoff'
  const siblingIsCard = sibling.kind === 'cc_payoff'
  if (selfIsCard !== siblingIsCard) {
    const funding = selfIsCard ? sibling : self
    const card = selfIsCard ? self : sibling
    const knownTails = (funding.counterpartyLast4?.length ?? 0) >= 3 && (card.accountLast4?.length ?? 0) >= 3
    if (knownTails && !sqlLast4Match(funding.counterpartyLast4, card.accountLast4)) return false
    if (funding.counterpartyHash && funding.counterpartyIsSelf === false) return false
    const exact = self.amount != null && sibling.amount != null && Math.abs(self.amount - sibling.amount) < 0.005
    if (!exact && self.amount != null && sibling.amount != null) {
      const proven = (knownTails && sqlLast4Match(funding.counterpartyLast4, card.accountLast4)) || (!!self.referenceHash && self.referenceHash === sibling.referenceHash)
      if (!proven || Math.abs(self.amount - sibling.amount) > (opts.amountTolerance ?? 0)) return false
    }
  }
  return true
}

/**
 * Absolute slack for two reports of the SAME movement that a transfer fee separates.
 *
 * A CC payoff by Instapay debits the funding bank for the amount PLUS a fee (12,012 vs
 * 12,000), so exact equality never matches. Bounded so it stays a fee allowance and cannot
 * start pairing unrelated similar amounts.
 *
 * Deliberately NOT keyed on the caller's kind: the tolerance belongs to the PAIR, and the
 * caller cannot know what it will be paired with. The RPC applies it only when one of the
 * two legs is a `cc_payoff`, so own_transfer <-> own_transfer still matches exactly.
 */
export function transferFeeTolerance(amount: number): number {
  return Math.min(Math.max(amount * 0.02, 25), 250)
}

/**
 * Atomically claims an unpaired sibling leg.
 *
 * Symmetric by design — either leg of a CC payoff may arrive first. SMS delivery order is
 * not guaranteed: SmsForwardWorker retries with WorkManager backoff on a 502 or on network
 * loss, so the leg the bank sent first can land second.
 */
export async function tryPairLeg(
  service: ServiceClient,
  params: {
    userId: string
    logId: string
    receivedAtIso: string
    amount: number
    kind: SmsExpenseKind
    /**
     * The kind written to this leg's log row before the claim, when it differs from the `kind` sent to the RPC. A leg
     * that claims as `own_transfer` only for the exact-amount rule must still read as what it is to a sibling being
     * processed at the same moment, or that sibling skips the retag of a Remittance row.
     */
    publishKind?: SmsExpenseKind
    /**
     * Narrows what this leg may pair with. The RPC CLAIMS the sibling it finds, so a caller
     * that would refuse a match must exclude it here rather than ignore the result —
     * ignoring it still consumes the sibling's one pairing slot and strands it forever.
     */
    matchKinds?: string[]
    /**
     * IPN reference shared by both legs of an account-to-account transfer. When set, the RPC
     * claims the sibling whose raw_body contains it and ignores the amount (the fee differs).
     */
    reference?: string
    /**
     * Fallback for a garbled/absent reference: require the sibling's own account to be a
     * registered payment method (the caller checks its own the same way), and apply the fee
     * tolerance to the amount.
     */
    requireRegisteredSibling?: boolean
    /** This leg's own account tail; published with the amount so a concurrent sibling can match on it. */
    accountLast4?: string | null
    /**
     * This leg's currency and ledger direction. Published and sent for every kind: the RPC refuses a pair whose two
     * known currencies differ or whose two known directions are equal, and a currency exchange pairs only with an
     * opposite direction in a different currency.
     */
    currency?: string | null
    direction?: MoneyDirection | null
    /** The facts the RPC's repayment guard compares; published before the claim, so a concurrent sibling reads them too. */
    counterpartyLast4?: string | null
    counterpartyHash?: string | null
    counterpartyIsSelf?: boolean | null
    referenceHash?: string | null
    /** Claim only this sibling: the one the caller read and decided on. */
    siblingId?: string
    /** The claim's time window; wider only for a sibling found by its shared reference (QA-38). */
    windowSeconds?: number
    /** The fee tolerance applies to the amounts: set only with `siblingId`, for a wallet top-up whose two legs the caller proved (migration 0277). */
    feeProven?: boolean
  },
): Promise<PairSibling | null> {
  const requireEqual =
    params.requireRegisteredSibling || params.kind === 'own_transfer' || params.kind === 'cc_payoff'
  // FX pairs with FX. Everything else pairs across the transfer/payoff family, in both
  // directions: a cc_payoff finds its funding leg, and a funding leg finds its payoff.
  // The funding leg reports as an outbound transfer, which dispatch reclassifies to
  // own_transfer when the counterparty last4 is the user's own registered card.
  const matchKinds =
    params.matchKinds ??
    (params.kind === 'currency_exchange'
      ? ['currency_exchange']
      : params.kind === 'cc_payoff'
        ? ['own_transfer', 'instant_transfer_out']
        : ['own_transfer', 'instant_transfer_in', 'instant_transfer_out', 'cc_payoff'])

  const claim = () => service.rpc('sms_try_pair', {
    p_user_id: params.userId,
    p_log_id: params.logId,
    p_received_at: params.receivedAtIso,
    p_window_seconds: params.windowSeconds ?? PAIR_WINDOW_SECONDS,
    p_amount: params.amount,
    p_require_equal_amount: requireEqual,
    p_match_kinds: matchKinds,
    // Always offered; the RPC ignores it unless a cc_payoff is on one side of the pair, or the
    // registered-sibling fallback is in play.
    p_amount_tolerance: transferFeeTolerance(params.amount),
    p_self_kind: params.kind ?? undefined,
    p_reference: params.reference ?? undefined,
    p_require_registered_sibling: params.requireRegisteredSibling ?? false,
    p_direction: params.direction ?? undefined,
    p_currency: params.currency ?? undefined,
    p_sibling_id: params.siblingId ?? undefined,
    p_fee_proven: params.feeProven && params.siblingId ? true : undefined,
  })
  // sms_try_pair only sees siblings that are parsed_ok with a kind, and compares their amount and account_last4,
  // all of which the parse route persists only at the end. Publish them now so two legs arriving together can find each other.
  const { error: publishErr } = await service
    .from('sms_parse_log')
    .update({
      kind: params.publishKind ?? params.kind,
      parsed_ok: true,
      amount: params.amount,
      ...(params.accountLast4 ? { account_last4: params.accountLast4 } : {}),
      ...legFactColumns({ ...params, legDirection: params.direction }),
    })
    .eq('id', params.logId)
  if (publishErr) console.warn('[sms/pairing] publishing leg kind failed', publishErr)
  let { data, error } = await claim()
  if (!error && !(Array.isArray(data) && data[0])) {
    await new Promise((resolve) => setTimeout(resolve, PAIR_RETRY_DELAY_MS))
    ;({ data, error } = await claim())
  }
  if (error) {
    console.warn('[sms/pairing] sms_try_pair failed', error)
    return null
  }
  const row = Array.isArray(data) ? data[0] : null
  if (!row) return null
  const sibling: PairSibling = {
    siblingId: row.sibling_id,
    siblingKind: row.sibling_kind,
    siblingExpenseId: row.sibling_expense_id ?? null,
    siblingIncomeId: row.sibling_income_id ?? null,
    siblingStatus: row.sibling_status ?? '',
  }
  return sibling.siblingStatus === 'processing' ? settleSibling(service, sibling) : sibling
}

/** Releases a claim: both log rows are unpaired, so each can be claimed again. */
export async function unpairLegs(service: ServiceClient, logId: string, siblingId: string): Promise<void> {
  for (const id of [logId, siblingId]) {
    const { error } = await service.from('sms_parse_log').update({ paired_log_id: null }).eq('id', id)
    if (error) console.warn('[sms/pairing] releasing a claim failed', error)
  }
}

/**
 * Claims a sibling and checks it holds a money row. A claimed sibling that posted nothing (neither an expense nor an
 * income row, once it has settled) would leave this leg reconciling against nothing, so the pair would post no row at
 * all and both messages would vanish. In that case both log rows are unpaired and the caller carries on as if no
 * sibling had been found: it books its own plain kind.
 */
export async function claimSibling(service: ServiceClient, params: Parameters<typeof tryPairLeg>[1]): Promise<PairSibling | null> {
  const sibling = await tryPairLeg(service, params)
  if (!sibling) return null
  if (sibling.siblingExpenseId || sibling.siblingIncomeId) return sibling
  const { data: held } = await service.from('sms_parse_log').select('failure_code').eq('id', sibling.siblingId).maybeSingle()
  if (held?.failure_code === TOP_UP_SOURCE_HOLD) return { ...sibling, heldTopUp: true }
  await unpairLegs(service, params.logId, sibling.siblingId)
  return null
}

/**
 * Waits for a claimed sibling that was still `processing` to post and promote its log row, then returns it with the
 * ledger ids it ended up with. The claim already stopped it from claiming anything else (sms_try_pair refuses a
 * claimed leg), so it just posts its own row normally and this leg reconciles against that row: exactly one
 * non-spend row survives, whichever leg was first. If it never settles (its function died), the ledger itself is
 * the source of truth for what it posted.
 */
async function settleSibling(service: ServiceClient, sibling: PairSibling): Promise<PairSibling> {
  for (let poll = 0; poll < SETTLE_MAX_POLLS; poll++) {
    const { data } = await service
      .from('sms_parse_log')
      .select('status, expense_id, income_id')
      .eq('id', sibling.siblingId)
      .maybeSingle()
    if (!data) break
    if (data.status !== 'processing') {
      return {
        ...sibling,
        siblingStatus: data.status,
        siblingExpenseId: (data.expense_id as string | null) ?? null,
        siblingIncomeId: (data.income_id as string | null) ?? null,
      }
    }
    await new Promise((resolve) => setTimeout(resolve, SETTLE_POLL_MS))
  }
  const [expense, income] = await Promise.all([
    service.from('expenses').select('id').eq('sms_log_id', sibling.siblingId).is('deleted_at', null).limit(1),
    service.from('income_events').select('id').eq('sms_log_id', sibling.siblingId).is('deleted_at', null).limit(1),
  ])
  return {
    ...sibling,
    siblingExpenseId: (expense.data?.[0]?.id as string | undefined) ?? null,
    siblingIncomeId: (income.data?.[0]?.id as string | undefined) ?? null,
  }
}

export interface CcPayoffFundingLeg {
  /** Source account last4 of the leg that actually funded the payoff. */
  fundingLast4: string | null
  /** What left the funding account — payoff amount PLUS any transfer fee. */
  fundingAmount: number | null
}

/** Reads what the funding leg of a card repayment knows (its account and what left it), retiring nothing. */
export async function readCcPayoffFundingLeg(service: ServiceClient, sibling: PairSibling): Promise<CcPayoffFundingLeg> {
  const { data: log } = await service
    .from('sms_parse_log')
    .select('amount, account_last4')
    .eq('id', sibling.siblingId)
    .maybeSingle()
  return {
    fundingLast4: (log?.account_last4 as string | null) ?? null,
    fundingAmount: (log?.amount as number | null) ?? null,
  }
}

/**
 * Clears an open question on a log row whose money row the pipeline has just retracted: nobody can answer a question
 * about a row that is gone (P2-16). The partner named by the question is cleared with it when it still carries the
 * same open question.
 */
async function clearOpenQuestion(service: ServiceClient, logId: string): Promise<void> {
  const isOpen = (v: unknown) => v === 'ask' || v === 'ask_account'
  const { data: log } = await service.from('sms_parse_log').select('own_transfer_verdict, own_transfer_candidate').eq('id', logId).maybeSingle()
  if (!log || !isOpen(log.own_transfer_verdict)) return
  const candidateId = log.own_transfer_candidate as string | null
  await service.from('sms_parse_log').update({ own_transfer_verdict: 'none', own_transfer_candidate: null }).eq('id', logId)
  if (!candidateId) return
  const { data: partner } = await service.from('sms_parse_log').select('own_transfer_verdict').eq('id', candidateId).maybeSingle()
  if (partner && isOpen(partner.own_transfer_verdict)) {
    await service.from('sms_parse_log').update({ own_transfer_verdict: 'none', own_transfer_candidate: null }).eq('id', candidateId)
  }
}

/**
 * Retires the funding leg's row: the payoff row is the better representation (it drives the debt payment), and the
 * retraction carries its cause so only an undo of this pair may restore it (I4). Call it only once the repayment is
 * known to post: retiring first loses the funding account when the repayment turns out to need the user's answer.
 */
export async function retireCcPayoffFundingLeg(service: ServiceClient, sibling: PairSibling, retractedByLogId: string): Promise<void> {
  if (sibling.siblingExpenseId) {
    await service
      .from('expenses')
      .update({ deleted_at: new Date().toISOString(), retracted_by_sms_log_id: retractedByLogId })
      .eq('id', sibling.siblingExpenseId)
    await service
      .from('sms_parse_log')
      .update({ status: 'paired', expense_id: null })
      .eq('id', sibling.siblingId)
  }
  // A funding leg misread as income would inflate income; retire it too.
  if (sibling.siblingIncomeId) {
    await service
      .from('income_events')
      .update({ deleted_at: new Date().toISOString(), retracted_by_sms_log_id: retractedByLogId })
      .eq('id', sibling.siblingIncomeId)
    await service
      .from('sms_parse_log')
      .update({ status: 'paired', income_id: null })
      .eq('id', sibling.siblingId)
  }
  if (sibling.siblingExpenseId || sibling.siblingIncomeId) await clearOpenQuestion(service, sibling.siblingId)
}

/**
 * Reads, then retires, the FUNDING leg of a credit-card payoff against the card leg.
 *
 * Paying a card by Instapay produces two SMS: the funding bank ("12,012 sent to ••2016")
 * and the card bank ("payment of 12,000 received"). The funding leg is reclassified to
 * `own_transfer` by dispatch — because the counterparty last4 matches the user's own
 * registered card — and posts a Transfer row. That row and the payoff are the SAME money,
 * which is why the user saw the payoff twice.
 *
 * The payoff row is the better representation (it drives the debt payment), so the funding
 * leg's row is retired here. Its value before it goes: it is the ONLY place the funding
 * account appears — the card bank's SMS carries the CARD's last4, not the source.
 */
export async function reconcileCcPayoffFundingLeg(
  service: ServiceClient,
  sibling: PairSibling,
  retractedByLogId: string,
): Promise<CcPayoffFundingLeg> {
  const funding = await readCcPayoffFundingLeg(service, sibling)
  await retireCcPayoffFundingLeg(service, sibling, retractedByLogId)
  return funding
}

export interface PayoffAttribution {
  /** The payoff's own amount, so the caller can difference out the fee. */
  payoffAmount: number | null
}

/**
 * Mirror of {@link reconcileCcPayoffFundingLeg}, for when the FUNDING leg arrives second.
 *
 * The payoff leg already posted its CC Payoff expense + debt payment, but had no sibling
 * at the time — so it could not know the funding account and fell back to null ("Cash").
 * This leg is the only place that account appears, so it is back-filled onto both rows
 * here. The result is identical whichever leg lands first.
 */
export async function attributeFundingToPayoff(
  service: ServiceClient,
  sibling: PairSibling,
  fundingPaymentMethodId: string | null,
): Promise<PayoffAttribution> {
  const { data: log } = await service
    .from('sms_parse_log')
    .select('amount, debt_payment_id')
    .eq('id', sibling.siblingId)
    .maybeSingle()

  if (fundingPaymentMethodId) {
    if (sibling.siblingExpenseId) {
      await service
        .from('expenses')
        .update({ payment_method_id: fundingPaymentMethodId })
        .eq('id', sibling.siblingExpenseId)
    }
    const debtPaymentId = log?.debt_payment_id as string | null | undefined
    if (debtPaymentId) {
      await service
        .from('debt_payments')
        .update({ payment_method_id: fundingPaymentMethodId })
        .eq('id', debtPaymentId)
    }
  }

  return { payoffAmount: (log?.amount as number | null) ?? null }
}

/**
 * Undoes what {@link reconcileSibling} did when the row this leg meant to post then failed to post: the sibling's income
 * row that carries THIS message's retraction marker is live again (marker cleared with `deleted_at`, I4), its log row
 * points at it again, and both legs are released so a retry can claim afresh. Without this the income stays retracted
 * and the retry, unable to claim a pair that is still paired, books plain spending.
 */
export async function restoreRetractedSibling(service: ServiceClient, sibling: PairSibling, retractedByLogId: string): Promise<void> {
  if (sibling.siblingIncomeId) {
    const { data, error } = await service
      .from('income_events')
      .update({ deleted_at: null, retracted_by_sms_log_id: null })
      .eq('id', sibling.siblingIncomeId)
      .eq('retracted_by_sms_log_id', retractedByLogId)
      .select('id')
    if (error) console.warn('[sms/pairing] restoring the retracted income failed', error)
    if (!error && (data?.length ?? 0) > 0) {
      await service.from('sms_parse_log').update({ status: 'confirmed', income_id: sibling.siblingIncomeId }).eq('id', sibling.siblingId)
    }
  }
  if (sibling.heldTopUp) {
    // The transfer did not post: the credit goes back to waiting for its source, never silently lost.
    await service.from('sms_parse_log').update({ status: 'logged', awaiting_confirmation: true, failure_code: TOP_UP_SOURCE_HOLD }).eq('id', sibling.siblingId)
  }
  await unpairLegs(service, retractedByLogId, sibling.siblingId)
}

/**
 * Reconciles a found sibling so the pair is represented by exactly ONE non-spend
 * row. Returns `needsPost`:
 *  - false when the sibling already holds a usable non-spend expense (keep it,
 *    suppress the current leg).
 *  - true when the sibling was posted as INCOME (now soft-deleted) and the
 *    current leg should post a single non-spend Transfer/FX expense for visibility.
 * `retractedByLogId` (the message doing the retraction) is stored with `deleted_at`, so only an undo of that pair may restore the row.
 */
export async function reconcileSibling(
  service: ServiceClient,
  sibling: PairSibling,
  retractedByLogId: string,
): Promise<{ needsPost: boolean }> {
  if (sibling.siblingIncomeId) {
    // income_events, NOT income_sources: sms_parse_log.income_id points at the EVENT
    // (the money actually received); income_sources holds the recurring templates.
    // Soft-deleting the template table matched zero rows and reported no error, so the
    // phantom income leg survived every pairing this function was written to retract.
    await service
      .from('income_events')
      .update({ deleted_at: new Date().toISOString(), retracted_by_sms_log_id: retractedByLogId })
      .eq('id', sibling.siblingIncomeId)
    await service
      .from('sms_parse_log')
      .update({ status: 'paired', income_id: null })
      .eq('id', sibling.siblingId)
    await clearOpenQuestion(service, sibling.siblingId)
    return { needsPost: true }
  }
  if (sibling.heldTopUp) {
    // A wallet credit held for "Where did this come from?" carries no row: this leg answers it and posts the transfer.
    await service
      .from('sms_parse_log')
      .update({ status: 'paired', awaiting_confirmation: false, failure_code: null })
      .eq('id', sibling.siblingId)
    await clearOpenQuestion(service, sibling.siblingId)
    return { needsPost: true }
  }
  // Sibling already carries the (non-spend) expense representation; keep it.
  return { needsPost: false }
}
