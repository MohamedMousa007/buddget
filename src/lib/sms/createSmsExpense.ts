/**
 * Shared helper: promote a sms_parse_log row to an expense or income_source.
 * Used by both /api/sms/parse (auto-add) and /api/sms/confirm (user confirm).
 */
import { billingEnabled } from '@/lib/entitlements/billingSwitch'
import type { ServiceClient } from '@/lib/supabase/service'
import type { Database } from '@/lib/supabase/database.types'
import type {PostgrestError} from '@supabase/supabase-js'
import { localTodayISO } from '@/lib/utils/localDate'
import type { ExpenseCategory } from '@/lib/store/types'
import {
  PAYMENT_BRANDS,
  decomposePaymentMethodName,
  resolvePaymentBrandKey,
} from '@/lib/payment/paymentMethodDefaults'
import { matchByTail, tailsMatch } from '@/lib/accounts/identity/accountRef'
import { ensureProvisionalAccount, provisionalSpec } from './accountPlacement'
import { toSupportedCurrency } from './ingestGuards'
import { statedCardKind, type CardKind } from './statedCardKind'
import { normalizeMerchant } from './merchantNormalizer'
import { isServiceBill } from './merchantDictionary'
import { resolveMerchantCategoryInfo, rememberMerchantCategory } from './merchantCategoryCache'
import type { StampedFlag } from './smsFlags'
import type { KnownSmsKind } from './smsKinds'
import { transferCategoryFor } from './cardTransferCategory'

export type SmsExpenseKind = KnownSmsKind | null

/**
 * Narrows a validated currency string to the DB enum at the persistence boundary.
 *
 * `SmsRowData.currency` is a plain string because it arrives from the parser tiers. Anything outside
 * the enum would fail the insert (and loop `/confirm` on 500), so it falls back to EGP, the same
 * default `resolveCurrency` ends in.
 */
function dbCurrency(c: string): Database['public']['Enums']['currency_code'] {
  return toSupportedCurrency(c) ?? 'EGP'
}

/**
 * Egyptian InstaPay (IPN) markers — English "IPN", Arabic "تحويل لحظي" (instant transfer), or
 * the brand name. By the time a row is categorised its kind is settled: own-account IPN has
 * already been reclassified to `own_transfer`, so an `instant_transfer_out` carrying these
 * markers is a genuine send over InstaPay.
 */
const EGYPTIAN_IPN = /\bIPN\b|تحويل\s+لحظ[يى]|instapay/i

export function isEgyptianInstapay(rawBody: string | null | undefined): boolean {
  return !!rawBody && EGYPTIAN_IPN.test(rawBody)
}

export function mapKindToCategory(
  kind: SmsExpenseKind,
  categoryHint: string | null,
  rawBody?: string | null,
): ExpenseCategory {
  // Money-movement kinds map to fixed non-spend categories (see categoryMeta).
  if (kind === 'atm_withdrawal') return 'ATM Cash Withdrawal'
  if (kind === 'cc_payoff') return 'CC Payoff'
  if (kind === 'installment_payment') return 'Installment'
  if (kind === 'own_transfer') return 'Transfer'
  if (kind === 'currency_exchange') return 'Currency Exchange'
  // A telecom or utility bill the bank words as "service value plus stamp tax": no merchant, so the parser calls it a fee.
  if (kind === 'fee' && isServiceBill(rawBody)) return 'Utilities'
  if (kind === 'instant_transfer_out') {
    // An external send — still spend. In Egypt it almost always rides InstaPay (IPN); label it
    // as such so it's instantly recognisable. Non-IPN / international sends stay 'Remittance'.
    return isEgyptianInstapay(rawBody) ? 'Instapay' : 'Remittance'
  }
  const raw = (categoryHint ?? '').toLowerCase()
  if (raw.includes('rent') || raw.includes('housing')) return 'Rent'
  if (raw.includes('utilit') || raw.includes('electric') || raw.includes('water bill') || raw.includes('internet') || raw.includes('telecom') || raw.includes('mobile bill')) return 'Utilities'
  if (raw.includes('fuel') || raw.includes('petrol') || raw.includes('gas station') || raw.includes('benzine')) return 'Fuel'
  if (raw.includes('transport') || raw.includes('travel') || raw.includes('uber') || raw.includes('careem') || raw.includes('taxi')) return 'Transport'
  if (raw.includes('grocery') || raw.includes('groceries') || raw.includes('supermarket') || raw.includes('hypermarket')) return 'Groceries'
  if (raw.includes('food') || raw.includes('restaurant') || raw.includes('dining') || raw.includes('cafe') || raw.includes('coffee')) return 'Food'
  if (raw.includes('pharmac') || raw.includes('clinic') || raw.includes('hospital') || raw.includes('health') || raw.includes('medical') || raw.includes('doctor')) return 'Health'
  if (raw.includes('school') || raw.includes('universit') || raw.includes('tuition') || raw.includes('course') || raw.includes('education') || raw.includes('udemy')) return 'Education'
  if (raw.includes('subscription') || raw.includes('netflix') || raw.includes('spotify') || raw.includes('streaming')) return 'Subscription'
  if (raw.includes('shopping') || raw.includes('clothing') || raw.includes('fashion') || raw.includes('noon') || raw.includes('amazon') || raw.includes('zara')) return 'Shopping'
  if (raw.includes('entertainment') || raw.includes('enjoyment') || raw.includes('leisure') || raw.includes('cinema')) return 'Enjoyment'
  if (raw.includes('saving') || raw.includes('investment')) return 'Savings'
  if (raw.includes('debt') || raw.includes('loan') || raw.includes('instalment')) return 'Debt'
  if (raw.includes('transfer') || raw.includes('remittance') || raw.includes('send')) return 'Remittance'
  return 'Other'
}

export function isIncomeKind(kind: SmsExpenseKind): boolean {
  return ['income', 'refund', 'instant_transfer_in'].includes(kind ?? '')
}

/** The instant an SMS row is stored with: the believable capture time, else the SMS received time, else now (the row's creation). */
export function smsOccurredAt(row: Pick<SmsRowData, 'occurredAtIso' | 'receivedAtIso'>, now: Date = new Date()): string {
  return row.occurredAtIso ?? row.receivedAtIso ?? now.toISOString()
}

export interface SmsRowData {
  userId: string
  amount: number
  currency: string
  /** The currency was a fallback guess, not printed in the message: the pairing guards must treat it as unknown (I7). */
  currencyProvisional?: boolean
  day: string            // YYYY-MM-DD
  kind: SmsExpenseKind
  cleanTitle: string | null
  merchantNormalized: string | null
  merchant: string | null
  bankName: string | null
  categoryHint: string | null
  source: string
  rawBody: string
  /**
   * SMS sender ID ("barq app", "AlRajhiBank"). Identifies the PROVIDER when no registered
   * last4 does — the only way to attribute a wallet whose cards the user never registered.
   * Always empty on iOS (Shortcuts never exposes the sender); the parse route names the provider from the body instead.
   */
  sender?: string | null
  // --- Optional enrichment (set by the parse route) -----------------------
  /** Source account/card last4 from the SMS — used to resolve the payment method. */
  last4?: string | null
  /** Destination/counterparty account last4 (transfers/FX) for own-account matching. */
  counterpartyLast4?: string | null
  /** Transfer/FX pairing key — the SMS receive time (ISO). */
  receivedAtIso?: string | null
  /** The instant stored as `occurred_at` when it must differ from `receivedAtIso` (the phone's capture time was not believable). */
  occurredAtIso?: string | null
  /** sms_parse_log row id, stamped onto the expense for traceability/idempotency. */
  logId?: string | null
  /**
   * The DB template whose regex produced this row, when one did. Carried so a downstream
   * correction (e.g. the direction guard overriding the parsed kind) can be attributed back to
   * the template that got it wrong.
   */
  matchedTemplateId?: string | null
  /** Set when this expense is linked to a tracked subscription. */
  linkedSubscriptionId?: string | null
  /** Recurring income template this credit fulfills (salary match) → links the event. */
  templateId?: string | null
  /**
   * `YYYY-MM-DD` scheduled payday this credit fulfills. Load-bearing: `buildOccurrences`
   * pairs on this column and falls back to POSITIONAL pairing without it, so an unstamped
   * late paycheck fills the wrong month's payday. Only meaningful alongside `templateId`.
   */
  occurrenceDate?: string | null
  /** A hand-marked income event this message becomes (QA-49): updated with the bank's facts instead of a new insert. */
  adoptEventId?: string | null
  /** Force a specific category (overrides kind/hint mapping). */
  categoryOverride?: ExpenseCategory | null
  /** The device that captured the message, when the app reported one. */
  deviceId?: string | null
  /** Per-user salted hash of the transfer counterparty's name (ownTransferDecision.ts). Never the name. */
  counterpartyHash?: string | null
  /**
   * The bank the provider cascade named (providerCascade.ts), or null when no trusted stage could. Undefined on
   * callers that did not run the cascade. An AI guess is never here.
   */
  providerKey?: string | null
  /**
   * True when the transfer's counterparty matched one of the user's own names (ownName.ts). A supporting signal
   * only: dispatch also requires this message's own account to be a confirmed one before it acts on it.
   */
  counterpartyIsSelf?: boolean | null
  /**
   * Set on an `own_transfer` or `currency_exchange` posted from the RECEIVING side: the message's own account is
   * where the money landed, so it is the row's destination and the counterparty account (when known) is the source.
   */
  destinationLeg?: boolean
  /** The debit side is the user's Cash account (a deposit at a cash machine). */
  fromCash?: boolean
  /** When set, stamp the new expense as already reversed (standalone-declined case). */
  refundMark?: { refundKind: 'refunded' | 'declined'; day: string } | null
  /** Per-user salted hash of the message's payment reference (ownTransferDecision.ts). Never the reference. */
  referenceHash?: string | null
  /** A repayment-wording payment that loaded the user's own prepaid card: the card is the destination, nothing is the source. */
  cardLoad?: boolean
  /** A decline moves no money, so it never creates a provisional account for its card (I2). */
  noProvisionalAccount?: boolean
  /**
   * A refund no earlier purchase claimed: stored as an expense already marked refunded (net zero in every total),
   * never as income, so the credit counts nowhere until the user says which purchase it was for (I1).
   */
  unmatchedRefund?: boolean
  /** Server flags stamped on the row this call inserts. */
  smsFlags?: StampedFlag[]
  /**
   * Where `kind` came from: 'code' (a code-tier pattern or rule, or the user confirmed it) or 'model' (asserted only by
   * the AI or a learned template). Missing means 'code', so a caller that does not say changes nothing.
   */
  kindSource?: 'code' | 'model'
  /**
   * The account a card repayment's money left, carried onto the plain CC Payoff expense booked after the user confirms.
   * An explicit value overrides the rule that a CC Payoff expense carries no account.
   */
  fundingPaymentMethodId?: string | null
  /**
   * The other leg's own account tail, for an own transfer posted from the sending side when the counterparty digits
   * name no destination: the retracted credit leg's account is where the money landed.
   */
  creditLegLast4?: string | null
}

export interface CreateSmsExpenseResult {
  expenseId: string | null
  incomeId: string | null
  debtPaymentId: string | null
  savingsTransactionId: string | null
  /** Non-null when the insert failed — callers must treat the row as not added. */
  error: PostgrestError | null
}

function emptyResult(): CreateSmsExpenseResult {
  return { expenseId: null, incomeId: null, debtPaymentId: null, savingsTransactionId: null, error: null }
}

const UNIQUE_VIOLATION = '23505'

/** A retry of the same SMS hits the unique sms_log_id index: the row already exists, so that is success, not failure. */
async function existingExpenseForLog(service: ServiceClient, userId: string, logId: string) {
  const { data } = await service
    .from('expenses')
    .select('id, linked_debt_payment_id')
    .eq('user_id', userId)
    .eq('sms_log_id', logId)
    .neq('description', 'Transfer fee')
    .is('deleted_at', null)
    .limit(1)
    .maybeSingle()
  return data ?? null
}

type DebtPaymentArgs = {
  debtId: string
  debtCurrency: string | null
  isGold: boolean
  fundingPaymentMethodId: string | null
  description: string
  category: ExpenseCategory
}

/**
 * The SMS amount is money in the SMS currency; a debt payment stores it in DEBT units. Only a same-currency,
 * non-gold debt can be settled without a rate, so anything else is left to the user (never mislabel units).
 */
function debtUnits(row: SmsRowData, a: DebtPaymentArgs) {
  if (a.isGold || (a.debtCurrency && a.debtCurrency !== row.currency)) return null
  return { amountInDebtUnit: row.amount, originalAmount: row.amount, originalCurrency: dbCurrency(row.currency) }
}

type RpcCaller = (fn: string, args: Record<string, unknown>) => Promise<{
  data: { outcome?: string; debt_payment_id?: string; expense_id?: string } | null
  error: PostgrestError | null
}>

function isMissingRpc(e: PostgrestError): boolean {
  return e.code === 'PGRST202' || /could not find the function/i.test(e.message ?? '')
}

/**
 * Debt payment + its expense as one idempotent unit (migration 0210 RPC, keyed on sms_log_id). Falls back to the
 * legacy two-insert path while the RPC is not deployed yet (PGRST202); the legacy path still reuses an expense a
 * previous attempt already booked for this SMS, so a retry cannot reduce the debt twice.
 */
async function postSmsDebtPayment(
  service: ServiceClient,
  row: SmsRowData,
  a: DebtPaymentArgs,
): Promise<CreateSmsExpenseResult & { needsConfirm?: boolean }> {
  const units = debtUnits(row, a)
  if (!units) return { ...emptyResult(), needsConfirm: true }
  const debtCurrency = dbCurrency(a.debtCurrency ?? row.currency)
  const payment = {
    debt_id: a.debtId,
    payment_method_id: a.fundingPaymentMethodId,
    amount: row.amount,
    currency: debtCurrency,
    payment_date: row.day,
    occurred_at: smsOccurredAt(row),
    amount_in_debt_unit: units.amountInDebtUnit,
    original_amount: units.originalAmount,
    original_currency: units.originalCurrency,
  }

  if (row.logId) {
    const { data, error } = await (service as unknown as { rpc: RpcCaller }).rpc('add_sms_debt_payment_with_expense', {
      p_user_id: row.userId,
      p_sms_log_id: row.logId,
      p_payment: payment,
      p_expense: {
        description: a.description,
        category: a.category,
        amount: row.amount,
        currency: dbCurrency(row.currency),
        expense_date: row.day,
        occurred_at: smsOccurredAt(row),
        payment_method_id: a.fundingPaymentMethodId,
      },
    })
    if (!error) {
      if (data?.outcome === 'overpay') return { ...emptyResult(), needsConfirm: true }
      return { ...emptyResult(), expenseId: data?.expense_id ?? null, debtPaymentId: data?.debt_payment_id ?? null }
    }
    if (!isMissingRpc(error)) return { ...emptyResult(), error }

    const prior = await existingExpenseForLog(service, row.userId, row.logId)
    if (prior) return { ...emptyResult(), expenseId: prior.id, debtPaymentId: prior.linked_debt_payment_id ?? null }
  }

  const { data: payRow, error: payErr } = await service
    .from('debt_payments')
    .insert({
      user_id: row.userId,
      debt_id: a.debtId,
      amount: row.amount,
      currency: debtCurrency,
      payment_date: row.day,
      payment_method_id: a.fundingPaymentMethodId,
      amount_in_debt_unit: units.amountInDebtUnit,
      original_amount: units.originalAmount,
      original_currency: units.originalCurrency,
      notes: null,
    })
    .select('id')
    .single()
  if (payErr || !payRow) return { ...emptyResult(), error: payErr }

  const { data: expRow, error: expErr } = await service
    .from('expenses')
    .insert({
      user_id: row.userId,
      expense_date: row.day,
      description: a.description,
      category: a.category,
      amount: row.amount,
      currency: dbCurrency(row.currency),
      payment_method_id: a.fundingPaymentMethodId,
      is_debt_payment: true,
      linked_debt_id: a.debtId,
      linked_debt_payment_id: payRow.id,
      notes: null,
      sms_log_id: row.logId ?? null,
    })
    .select('id')
    .single()
  return { ...emptyResult(), expenseId: expRow?.id ?? null, debtPaymentId: payRow.id, error: expErr }
}

/**
 * The single chokepoint for what a transaction is called. Every parse tier (curated,
 * learned template, AI) and the user-confirm path reach the DB through here, which is why
 * normalisation belongs at this line rather than in any one tier's title builder.
 */
function smsTitle(row: SmsRowData): string | null {
  const raw = row.cleanTitle ?? row.merchantNormalized ?? row.merchant
  return normalizeMerchant(raw, row.kind) ?? row.bankName
}

/**
 * Resolves the payment method from WHO SENT the SMS — "barq app" → the user's Barq wallet.
 *
 * A wallet is a single balance, but its messages name whichever card was used, and a wallet
 * hands out several: Barq prints its physical mada card on a POS purchase and a virtual card
 * on an online one. Registering every card would be endless bookkeeping and the numbers
 * change. The sender identifies the wallet ITSELF, so "Barq" is registered once and every
 * Barq message — top-up, POS, virtual card — attributes to it, last4 or not.
 *
 * Gated to brands that only hold money:
 *  - banks are excluded by the wallet check: a bank sender names the institution, not which
 *    of its many cards was used.
 *  - pass-through rails hold no balance to attribute to.
 *  - a brand you can also BUY from would mis-attribute: "Vodafone" sends telecom bills as
 *    well as Vodafone Cash notices, and a bill is paid from a card, not from the wallet.
 */
async function resolvePaymentMethodByProvider(
  service: ServiceClient,
  userId: string,
  ...tokens: (string | null | undefined)[]
): Promise<string | null> {
  let wallets: { id: string; name: string | null; last4: string | null }[] | null = null
  for (const token of tokens) {
    const brandId = resolvePaymentBrandKey(token)
    if (!brandId) continue
    const brand = PAYMENT_BRANDS[brandId]
    if (brand.type !== 'wallet' || brand.passThrough || brand.alsoMerchant) continue
    if (!wallets) {
      const { data } = await service
        .from('payment_methods')
        .select('id, name, last4')
        .eq('user_id', userId)
        .eq('type', 'wallet')
        .is('deleted_at', null)
      wallets = data ?? []
    }
    const hit = wallets.find((m) => {
      const provider = decomposePaymentMethodName(
        ((m.name as string | null) ?? '').trim(),
        (m.last4 as string | null) ?? undefined,
      ).provider
      return resolvePaymentBrandKey(provider) === brandId
    })
    if (hit?.id) return hit.id as string
  }
  return null
}

/**
 * Who sent a message. `bankKey`, when present (even null), is the provider cascade's answer and is final: the bank a
 * trusted stage named, or none. Without it (callers that predate the cascade) the bank is read from the sender and
 * the parsed bank name as before.
 */
export interface SmsProvider { sender?: string | null; bankName?: string | null; bankKey?: string | null; cardKind?: CardKind | null }

export function bankKeyOf(p: SmsProvider | undefined): string | null {
  if (p && p.bankKey !== undefined) return p.bankKey
  return resolvePaymentBrandKey(p?.sender) ?? resolvePaymentBrandKey(p?.bankName)
}

export function providerOf(row: Pick<SmsRowData, 'sender' | 'bankName' | 'providerKey' | 'rawBody' | 'last4'>): SmsProvider {
  return { sender: row.sender, bankName: row.bankName, cardKind: statedCardKind(row.rawBody, row.last4), ...(row.providerKey !== undefined ? { bankKey: row.providerKey } : {}) }
}

const CARD_TYPES_BY_TAIL: ReadonlySet<string> = new Set(['credit_card', 'debit_card', 'prepaid_card'])

/** PostgREST code for "more than one row" on a single-row request. */
const MULTIPLE_ROWS = 'PGRST116'

/**
 * The one registered method this tail names. An exact saved match wins. Otherwise the tail may be a shorter or longer
 * form of a saved one ("***-001" names the account saved as 0001) and exactly one method must fit. Two or more fitting
 * is ambiguous: neither is picked, because attributing money to the wrong account is worse than asking. Only when
 * every fit is a card and the message states which kind these digits are does that kind settle it (QA-165).
 */
async function findUniqueByLast4(
  service: ServiceClient,
  userId: string,
  last4: string,
  provider?: SmsProvider,
): Promise<{ id: string | null; ambiguous: boolean }> {
  const { data, error } = await service
    .from('payment_methods')
    .select('id, name, type, last4, last4_aliases, provisional, closed_at')
    .eq('user_id', userId)
    .is('deleted_at', null)
  if (error) {
    console.warn('[sms/account] method lookup failed', error.message)
    return { id: null, ambiguous: false }
  }
  type MethodRow = { id: string; name: string | null; type?: string | null; last4: string | null; last4_aliases?: string[] | null; provisional?: boolean | null; closed_at?: string | null }
  const methods = ((data ?? []) as MethodRow[])
    // A provisional account the user merged away or removed can survive as a closed row (the delete guard closes an
    // account that still has history). It must not compete with the account that inherited its digits.
    .filter((m) => !(m.provisional && m.closed_at))
    .map((m) => ({
    id: m.id,
    type: m.type,
    last4: m.last4,
    last4Aliases: m.last4_aliases,
    bankKey: resolvePaymentBrandKey(decomposePaymentMethodName((m.name ?? '').trim(), m.last4 ?? undefined).provider) ?? resolvePaymentBrandKey(m.name),
  }))
  const smsBankKey = bankKeyOf(provider)
  const match = matchByTail(methods, last4, smsBankKey)
  if (!match.ambiguous || !provider?.cardKind) return match
  const others = matchByTail(methods.filter((m) => !CARD_TYPES_BY_TAIL.has(m.type ?? '')), last4, smsBankKey)
  if (others.id || others.ambiguous) return match
  const wanted = provider.cardKind === 'credit' ? 'credit_card' : 'debit_card'
  const narrowed = matchByTail(methods.filter((m) => m.type === wanted), last4, smsBankKey)
  return narrowed.id ? narrowed : match
}

/**
 * True when the free SMS-account cap left the account this message names untracked (S5c item 18): the message is held
 * for review with a reason line, never booked and never dropped. Only while billing is on; a card follows its account.
 */
export async function namesUntrackedAccount(
  service: ServiceClient,
  userId: string,
  last4: string | null | undefined,
  provider?: SmsProvider,
): Promise<boolean> {
  if (!last4 || !(await billingEnabled(service))) return false
  const { id } = await findUniqueByLast4(service, userId, last4, provider)
  if (!id) return false
  const read = (key: string) => service.from('payment_methods').select('track_sms, type, parent_id').eq('id', key).maybeSingle()
  let { data } = await read(id)
  if (data?.parent_id) data = (await read(data.parent_id)).data
  return !!data && data.type !== 'cash' && data.track_sms === false
}

/**
 * Resolves the user's payment method for an SMS, most specific signal first:
 *   1. the account/card last4 the SMS names — exact, when the user registered that card
 *   2. the provider that sent it — see {@link resolvePaymentMethodByProvider}
 *   3. with `create`: a provisional account, when the message gives bank + digits + currency (accountPlacement.ts)
 *   4. the default method
 *
 * `sender` before `bankName` mirrors pickProvider: many banks omit their own name from the
 * body, so the sender ID is often the only institution signal.
 */
export async function resolvePaymentMethodByLast4(
  service: ServiceClient,
  userId: string,
  last4: string | null | undefined,
  provider?: SmsProvider,
  create?: { currency: string; rawBody?: string | null },
): Promise<string | null> {
  if (last4) {
    const byLast4 = await findUniqueByLast4(service, userId, last4, provider)
    if (byLast4.ambiguous) return null
    if (byLast4.id) return byLast4.id
  }
  const byProvider = await resolvePaymentMethodByProvider(
    service,
    userId,
    provider?.sender,
    provider?.bankName,
  )
  if (byProvider) return byProvider
  if (create) {
    const provisional = await provisionalAccountFor(service, userId, last4, provider, create)
    if (provisional) return provisional
  }
  const { data: def } = await service
    .from('payment_methods')
    .select('id')
    .eq('user_id', userId)
    .eq('is_default', true)
    .is('deleted_at', null)
    .maybeSingle()
  return def?.id ?? null
}

/** The provisional account for a message whose digits no registered account answers to, or null (stays unassigned). */
async function provisionalAccountFor(
  service: ServiceClient,
  userId: string,
  last4: string | null | undefined,
  provider: SmsProvider | undefined,
  create: { currency: string; rawBody?: string | null },
): Promise<string | null> {
  const spec = provisionalSpec({
    tail: last4,
    bankKey: bankKeyOf(provider),
    currency: create.currency,
  })
  return spec ? ensureProvisionalAccount(service, userId, spec, { rawBody: create.rawBody }) : null
}

/** Where a credit lands: the exact account/card the message names, else the sending provider, else a provisional account. Never the default method. */
export async function resolveCreditAccount(service: ServiceClient, row: SmsRowData): Promise<string | null> {
  const provider = providerOf(row)
  if (row.last4) {
    const byLast4 = await findUniqueByLast4(service, row.userId, row.last4, provider)
    if (byLast4.id) return byLast4.id
    // Several registered accounts fit: placing the credit is the user's call, and nothing new is created.
    if (byLast4.ambiguous) return resolvePaymentMethodByProvider(service, row.userId, row.sender, row.bankName)
  }
  return (await resolvePaymentMethodByProvider(service, row.userId, row.sender, row.bankName))
    ?? (await provisionalAccountFor(service, row.userId, row.last4, provider, { currency: row.currency, rawBody: row.rawBody }))
}

/** The user's Cash account (oldest cash method): the target of an ATM withdrawal. */
export async function cashAccountFor(service: ServiceClient, userId: string): Promise<string | null> {
  const { data } = await service.from('payment_methods').select('id')
    .eq('user_id', userId).eq('type', 'cash').is('deleted_at', null).is('closed_at', null)
    .order('created_at', { ascending: true }).limit(1).maybeSingle()
  return data?.id ?? null
}

export async function createSmsExpense(
  service: ServiceClient,
  row: SmsRowData,
): Promise<CreateSmsExpenseResult> {
  const title = smsTitle(row)

  const smsFlags = row.smsFlags?.length ? row.smsFlags : null

  if (isIncomeKind(row.kind) && !row.unmatchedRefund) {
    if (row.adoptEventId) {
      // Only an event still without an SMS link is taken over; the account is set only when the message names one.
      // A payday skipped by hand ("Won't get it") is adopted too: the money arrived, so it is received, on the SMS day.
      const accountId = await resolveCreditAccount(service, row)
      const { data: adopted, error: adoptErr } = await service
        .from('income_events')
        .update({
          amount: row.amount,
          status: 'confirmed',
          received_date: row.day || localTodayISO(),
          sms_log_id: row.logId ?? null,
          occurred_at: smsOccurredAt(row),
          ...(accountId ? { payment_method_id: accountId } : {}),
        })
        .eq('id', row.adoptEventId)
        .eq('user_id', row.userId)
        .is('sms_log_id', null)
        .is('deleted_at', null)
        .select('id')
        .maybeSingle()
      if (adopted?.id || adoptErr) return { ...emptyResult(), incomeId: adopted?.id ?? null, error: adoptErr }
      // Someone linked or deleted it meanwhile: book as a plain credit, as before.
      row = { ...row, adoptEventId: null, templateId: null, occurrenceDate: null }
    }
    // A salary match links the event to its recurring template (source_type 'salary');
    // otherwise it's a standalone credit in the events ledger.
    const linked = !!row.templateId
    const sourceType = linked ? 'salary' : row.kind === 'refund' ? 'refund' : 'other'
    const { data, error } = await service
      .from('income_events')
      .insert({
        user_id: row.userId,
        template_id: row.templateId ?? null,
        name: title ?? (linked ? 'Salary' : 'Bank credit'),
        amount: row.amount,
        currency: dbCurrency(row.currency),
        source_type: sourceType,
        received_date: row.day || localTodayISO(),
        // The payday fulfilled, when the matcher could name one. Never set without a
        // template — an unlinked credit belongs to no schedule.
        occurrence_date: linked ? row.occurrenceDate ?? null : null,
        status: 'confirmed',
        sms_log_id: row.logId ?? null,
        payment_method_id: await resolveCreditAccount(service, row),
        occurred_at: smsOccurredAt(row),
        notes: null,
        sms_flags: smsFlags,
      })
      .select('id')
      .single()
    if (error?.code === UNIQUE_VIOLATION && row.logId) {
      const { data: prior } = await service
        .from('income_events')
        .select('id')
        .eq('user_id', row.userId)
        .eq('sms_log_id', row.logId)
        .is('deleted_at', null)
        .limit(1)
        .maybeSingle()
      if (prior) return { ...emptyResult(), incomeId: prior.id }
    }
    return { ...emptyResult(), incomeId: data?.id ?? null, error }
  }

  // An own transfer or currency exchange seen from the receiving account: the money LEFT the counterparty account
  // (when the message names it) and landed on this one. Booking it the other way round would debit the account
  // that was credited.
  const inboundOwn = (row.kind === 'own_transfer' || row.kind === 'currency_exchange') && row.destinationLeg === true
  // CC payoff is funded from bank/cash — never attach the CARD, or computeCreditCardOutstanding would re-add it and
  // cancel the payoff. Only an explicit funding account (the paired funding leg's) is attached.
  const paymentMethodId =
    row.fromCash
      ? await cashAccountFor(service, row.userId)
    : row.kind === 'cc_payoff'
      ? row.fundingPaymentMethodId ?? null
      : inboundOwn
        ? await resolveExactPaymentMethod(service, row.userId, row.counterpartyLast4)
      : await resolvePaymentMethodByLast4(service, row.userId, row.last4, {
          sender: row.sender,
          bankName: row.bankName,
          cardKind: statedCardKind(row.rawBody, row.last4),
        }, row.noProvisionalAccount ? undefined : { currency: row.currency, rawBody: row.rawBody })
  let mappedCategory = row.categoryOverride ?? mapKindToCategory(row.kind, row.categoryHint, row.rawBody)
  // Purchases are the only merchant-bearing spend kind. What is already known about the merchant (the user's own
  // correction, the dictionary, their earlier purchases there, the shared memory) outranks this one message's
  // category guess, so one merchant keeps one category on every tier. Only when nothing knows the merchant is the
  // AI's category used, and fed back so the next curated/template hit is categorised for free. Keyed on `title`,
  // the same string the stored description (and the user-edit trigger) uses.
  // A category that is only the AI's guess is stored as a suggestion: applied, shown as one, and never evidence.
  let categorySource: 'ai_suggested' | null = null
  if (!row.categoryOverride && (row.kind === 'purchase' || row.kind === 'online_purchase')) {
    const known = await resolveMerchantCategoryInfo(service, title, row.userId)
    if (known) {
      mappedCategory = known.category
      if (known.suggested) categorySource = 'ai_suggested'
    } else if (mappedCategory !== 'Other' && row.categoryHint) {
      categorySource = 'ai_suggested'
      await rememberMerchantCategory(service, title, mappedCategory, 'ai')
    }
  }

  // Money that stays inside the user's own accounts credits the other side: cash out lands in Cash,
  // an own transfer lands in the account named as counterparty (the posted row is always the debit leg).
  const toPaymentMethodId =
    row.cardLoad ? await resolveExactPaymentMethod(service, row.userId, row.last4, providerOf(row))
    : row.kind === 'atm_withdrawal' ? await cashAccountFor(service, row.userId)
    : inboundOwn ? await resolveCreditAccount(service, row)
    : row.kind === 'own_transfer' || row.kind === 'currency_exchange'
      ? (await resolveExactPaymentMethod(service, row.userId, row.counterpartyLast4)) ?? (await resolveExactPaymentMethod(service, row.userId, row.creditLegLast4))
    : null

  const refundMark = row.refundMark ?? (row.unmatchedRefund ? { refundKind: 'refunded' as const, day: row.day } : null)

  // ui-1210 T-1: a Transfer never leaves a credit card. A move out of one is a D46 cash advance; one into a bank or an
  // unknown account is booked the same way and asks the user to check it.
  let rowFlags = smsFlags
  if (mappedCategory === 'Transfer') {
    const move = await transferCategoryFor(service, row.userId, paymentMethodId, toPaymentMethodId)
    mappedCategory = move.category
    if (move.review) rowFlags = [...(rowFlags ?? []), 'card_cash_advance']
  }

  const { data, error } = await service
    .from('expenses')
    .insert({
      user_id: row.userId,
      expense_date: row.day,
      occurred_at: smsOccurredAt(row),
      to_payment_method_id: toPaymentMethodId,
      description: title ?? 'Bank transaction',
      category: mappedCategory,
      category_source: categorySource,
      amount: row.amount,
      currency: dbCurrency(row.currency),
      payment_method_id: paymentMethodId,
      notes: null,
      linked_subscription_id: row.linkedSubscriptionId ?? null,
      sms_log_id: row.logId ?? null,
      refunded_at: refundMark ? refundMark.day : null,
      refund_kind: refundMark?.refundKind ?? null,
      refund_sms_log_id: refundMark ? row.logId ?? null : null,
      sms_flags: rowFlags,
    })
    .select('id')
    .single()
  if (error?.code === UNIQUE_VIOLATION && row.logId) {
    const prior = await existingExpenseForLog(service, row.userId, row.logId)
    if (prior) return { ...emptyResult(), expenseId: prior.id }
  }
  return { ...emptyResult(), expenseId: data?.id ?? null, error }
}

/** ± fraction the SMS amount may differ from a plan's installment amount and still match. */
const INSTALLMENT_AMOUNT_TOLERANCE = 0.02

/**
 * Installment payment → records a debt payment against a matching installment plan
 * and a settlement expense (non-spend `Installment` for BNPL, `Debt` spend otherwise —
 * mirroring the manual/recurring settlement split so net worth moves exactly once).
 *
 * Resolution, most specific first:
 *   1. a plan whose provider brand the SMS names AND whose installment amount matches
 *   2. exactly one active installment plan → use it
 *   3. otherwise ambiguous → `needsConfirm: true`, posts nothing (surfaced to review UI /
 *      the in-view assign banner). Deliberately conservative: never auto-assign on a
 *      guess, so a stray provider SMS can't silently reduce the wrong plan.
 */
export async function createSmsInstallmentPayment(
  service: ServiceClient,
  row: SmsRowData,
): Promise<CreateSmsExpenseResult & { needsConfirm?: boolean }> {
  const { data: plans } = await service
    .from('debts')
    .select('id, currency, is_gold, installment_amount, installment_provider_name, linked_payment_method_id, linked_credit_card_debt_id')
    .eq('user_id', row.userId)
    .eq('debt_type', 'installment')
    .eq('status', 'active')
    .is('deleted_at', null)

  const list = plans ?? []
  if (list.length === 0) return { ...emptyResult(), needsConfirm: true }

  const amountMatches = (planAmount: number | null) =>
    planAmount != null && planAmount > 0 &&
    Math.abs(planAmount - row.amount) <= planAmount * INSTALLMENT_AMOUNT_TOLERANCE

  // Provider brand as named anywhere in the SMS (sender > bank > body).
  const haystack = `${row.sender ?? ''} ${row.bankName ?? ''} ${row.merchant ?? ''} ${row.rawBody ?? ''}`.toLowerCase()
  const byProvider = list.filter((p) => {
    const brand = ((p.installment_provider_name as string | null) ?? '').trim().toLowerCase()
    return brand.length >= 3 && haystack.includes(brand)
  })

  let plan: (typeof list)[number] | undefined
  const providerAndAmount = byProvider.filter((p) => amountMatches(p.installment_amount as number | null))
  if (providerAndAmount.length === 1) plan = providerAndAmount[0]
  else if (byProvider.length === 1) plan = byProvider[0]
  else if (list.length === 1 && (await singlePlanAgrees(service, row, list[0], byProvider.length === 1, amountMatches))) plan = list[0]

  if (!plan) return { ...emptyResult(), needsConfirm: true }

  // BNPL plan (funded from a `bnpl` method) or card plan (inside a credit card) → the purchase was booked at checkout,
  // so the settlement is non-spend `Installment`; bank/other plans keep `Debt` spend.
  let settles = !!plan.linked_credit_card_debt_id
  if (!settles && plan.linked_payment_method_id) {
    const { data: pm } = await service
      .from('payment_methods')
      .select('type')
      .eq('id', plan.linked_payment_method_id as string)
      .is('deleted_at', null)
      .maybeSingle()
    settles = pm?.type === 'bnpl'
  }

  // The SMS from an installment provider usually names the funding card directly.
  const fundingPaymentMethodId = await resolveExactPaymentMethod(service, row.userId, row.last4, providerOf(row))

  return postSmsDebtPayment(service, row, {
    debtId: plan.id as string,
    debtCurrency: (plan.currency as string | null) ?? null,
    isGold: plan.is_gold === true,
    fundingPaymentMethodId,
    description: smsTitle(row) ?? 'Installment payment',
    category: settles ? 'Installment' : 'Debt',
  })
}

/**
 * The only instalment plan takes a message when the provider is named, the amount fits, or the digits name the plan's
 * card; a plan with none of those to compare takes it too (I7). Otherwise the message asks.
 */
async function singlePlanAgrees(
  service: ServiceClient,
  row: SmsRowData,
  plan: { installment_amount: unknown; installment_provider_name: unknown; linked_payment_method_id: unknown },
  providerNamed: boolean,
  amountMatches: (n: number | null) => boolean,
): Promise<boolean> {
  const amount = plan.installment_amount as number | null
  const brand = ((plan.installment_provider_name as string | null) ?? '').trim()
  const linked = plan.linked_payment_method_id as string | null
  if (!(amount != null && amount > 0) && brand.length < 3 && !linked) return true
  if (providerNamed || amountMatches(amount)) return true
  return !!linked && (await resolveExactPaymentMethod(service, row.userId, row.last4, providerOf(row))) === linked
}

/**
 * Resolves a card last4 to a SPECIFIC payment method (no default fallback) —
 * an over-broad default would let unrelated same-amount charges match.
 */
export async function resolveExactPaymentMethod(
  service: ServiceClient,
  userId: string,
  last4: string | null | undefined,
  provider?: SmsProvider,
): Promise<string | null> {
  if (!last4) return null
  return (await findUniqueByLast4(service, userId, last4, provider)).id
}

/**
 * The second leg of a currency exchange fills in its side of the row the first leg posted. The credit leg names the
 * destination account. The debit leg names the source account and what actually left it, so the one row always reads
 * "this much left the source".
 */
export async function completeFxEvent(
  service: ServiceClient,
  row: SmsRowData,
  expenseId: string,
  set: 'source' | 'destination',
): Promise<void> {
  // This message's own account: exact digits, else the sending wallet, else a provisional account. Never the default.
  const account = await resolveCreditAccount(service, row)
  const patch = set === 'destination'
    ? { to_payment_method_id: account }
    : { payment_method_id: account, amount: row.amount, currency: dbCurrency(row.currency) }
  const { error } = await service.from('expenses').update(patch).eq('id', expenseId)
  if (error) console.warn('[sms/fx] completing the exchange row failed', error.message)
}

/** ± window (days) for treating a second refund SMS as a duplicate of the same event. */
const REFUND_DEDUPE_DAYS = 3
/** A refund stamped by a message that arrived this close to this one is the same event re-sent. */
const REFUND_TWIN_MINUTES = 10

/**
 * Duplicate guard: a bank may send the same refund as two differently-worded SMS (distinct sms_hash, so the route
 * dedupe misses them). A row of the SAME amount + currency + card already reversed within ±3 days is a loose twin.
 * It is a strict twin (`strict`) when the message that stamped it carries the same known reference or arrived within
 * 10 minutes of this one; a loose twin that is not strict may be the same refund re-sent hours later or a second
 * genuine one, so the caller matches nothing and asks. Only a row stamped by a refund counts: a decline's own row
 * never stands for a refund (I2).
 */
export async function findRefundedTwin(
  service: ServiceClient,
  row: SmsRowData,
): Promise<{ id: string; category: string; strict: boolean } | null> {
  const lo = new Date(row.day)
  lo.setUTCDate(lo.getUTCDate() - REFUND_DEDUPE_DAYS)
  const hi = new Date(row.day)
  hi.setUTCDate(hi.getUTCDate() + REFUND_DEDUPE_DAYS + 1) // +1 so the far end includes its whole day
  const pmId = await resolveExactPaymentMethod(service, row.userId, row.last4, providerOf(row))

  let q = service
    .from('expenses')
    .select('id, category, sms_log_id, refund_sms_log_id')
    .eq('user_id', row.userId)
    .eq('currency', dbCurrency(row.currency))
    .eq('amount', row.amount)
    .eq('refund_kind', 'refunded')
    .not('refunded_at', 'is', null)
    .is('deleted_at', null)
    .gte('refunded_at', lo.toISOString().slice(0, 10))
    .lte('refunded_at', hi.toISOString().slice(0, 10))
    .order('refunded_at', { ascending: false })
    .limit(20)
  if (pmId) q = q.eq('payment_method_id', pmId)

  const { data } = await q
  // PostgREST cannot compare two columns, so a refund's own placeholder is dropped here: it stands for an unmatched
  // refund, not for a purchase that one refund already reversed, and a second genuine refund must not be answered by it.
  const stamped = (data ?? []).filter((r) => r.refund_sms_log_id && !(r.sms_log_id && r.refund_sms_log_id === r.sms_log_id))
  if (stamped.length === 0) return null
  const { data: logs } = await service
    .from('sms_parse_log')
    .select('id, received_at, reference_hash')
    .eq('user_id', row.userId)
    .in('id', stamped.map((r) => r.refund_sms_log_id as string))
  const at = row.receivedAtIso ? Date.parse(row.receivedAtIso) : NaN
  const sameEvent = (logId: string | null): boolean => {
    const l = (logs ?? []).find((x) => x.id === logId)
    if (!l) return false
    if (row.referenceHash && l.reference_hash === row.referenceHash) return true
    return Math.abs(Date.parse(l.received_at) - at) <= REFUND_TWIN_MINUTES * 60_000
  }
  const strictTwin = stamped.find((r) => sameEvent(r.refund_sms_log_id))
  const best = strictTwin ?? stamped[0]
  return { id: best.id, category: best.category as string, strict: !!strictTwin }
}

/** Stamps an existing expense as reversed. The updated_at trigger propagates it to clients. */
export async function markExpenseRefunded(
  service: ServiceClient,
  expenseId: string,
  refundKind: 'refunded' | 'declined',
  day: string,
  logId: string | null | undefined,
): Promise<{ error: PostgrestError | null; stamped: boolean }> {
  const { data, error } = await service
    .from('expenses')
    .update({ refunded_at: day, refund_kind: refundKind, refund_sms_log_id: logId ?? null })
    .eq('id', expenseId)
    .is('refunded_at', null)
    .is('refunded_amount', null)
    .select('id')
  return { error, stamped: !error && (data?.length ?? 0) > 0 }
}

/**
 * Stamps part of an existing expense as refunded by one message. `refunded_at` and `refund_kind` stay null: an older
 * build keys on `refund_kind` and would zero the whole purchase.
 * ponytail: one partial refund per purchase; a second goes unmatched and asks. Upgrade path is a child table.
 */
export async function markExpensePartiallyRefunded(
  service: ServiceClient,
  expenseId: string,
  amount: number,
  logId: string | null | undefined,
): Promise<{ error: PostgrestError | null; stamped: boolean }> {
  const { data, error } = await service
    .from('expenses')
    .update({ refunded_amount: amount, refund_sms_log_id: logId ?? null })
    .eq('id', expenseId)
    .is('refunded_at', null)
    .is('refunded_amount', null)
    .select('id')
  return { error, stamped: !error && (data?.length ?? 0) > 0 }
}

/**
 * With one card debt, a repayment is applied to it unless the message and the debt's card show two known, conflicting
 * values (I7): digits that name another registered credit card (a bank account, wallet or cash method is the funding
 * account, not evidence of another card), digits that fit nothing against a linked card with other
 * digits, or, with no digits, two known and different banks. Unknown on either side agrees.
 */
async function singleDebtConflicts(
  service: ServiceClient,
  row: SmsRowData,
  linkedId: string | null,
  resolvedId: string | null,
): Promise<boolean> {
  if (!linkedId) return false
  if (resolvedId) {
    if (resolvedId === linkedId) return false
    const { data: other } = await service.from('payment_methods').select('type').eq('id', resolvedId).is('deleted_at', null).maybeSingle()
    return other?.type === 'credit_card'
  }
  const { data: m } = await service
    .from('payment_methods')
    .select('name, last4, last4_aliases')
    .eq('id', linkedId)
    .is('deleted_at', null)
    .maybeSingle()
  if (!m) return false
  if (row.last4) {
    const stored = [m.last4, ...(m.last4_aliases ?? [])].filter((d): d is string => !!d)
    return stored.length > 0 && !stored.some((d) => tailsMatch(row.last4 as string, d))
  }
  const linkedBank = resolvePaymentBrandKey(decomposePaymentMethodName((m.name ?? '').trim(), m.last4 ?? undefined).provider) ?? resolvePaymentBrandKey(m.name)
  const smsBank = bankKeyOf(providerOf(row))
  return !!linkedBank && !!smsBank && linkedBank !== smsBank
}

/**
 * CC payoff → records a debt payment against the user's credit-card debt and a
 * non-spend "CC Payoff" expense linked to it.
 *
 * The expense carries the FUNDING account (the bank the money left), not the card.
 * `fundingLast4` comes from the paired funding leg, because the card bank's SMS reports
 * the CARD's last4 — it cannot tell us where the money came from. Attaching it is safe
 * only because `computeCreditCardOutstanding` now skips non-spend rows; before that it
 * would have re-added the payoff to the balance and cancelled its own payment.
 *
 * Resolution: the card the user picked on confirm (`cardDebtId`, only one of this user's active card debts); else the card
 * whose linked method matches the last4; else the only active card debt, unless two known values conflict and the user has
 * not confirmed yet. Several cards and no pick, or nothing to pay, returns `needsConfirm: true` and posts nothing.
 */
export async function createSmsDebtPayment(
  service: ServiceClient,
  row: SmsRowData,
  opts: { fundingLast4?: string | null; userConfirmed?: boolean; cardDebtId?: string | null } = {},
): Promise<CreateSmsExpenseResult & { needsConfirm?: boolean }> {
  // Active credit-card debts for this user.
  const { data: ccDebts } = await service
    .from('debts')
    .select('id, currency, is_gold, starting_balance, linked_payment_method_id')
    .eq('user_id', row.userId)
    .eq('debt_type', 'credit_card')
    .eq('status', 'active')
    .is('deleted_at', null)

  const debts = ccDebts ?? []
  let debt = debts[0]
  if (opts.cardDebtId) {
    // Picked by the user: it must be one of the debts read above (this user's, a card, active, not deleted).
    const picked = debts.find((d) => d.id === opts.cardDebtId)
    if (!picked) return { ...emptyResult(), needsConfirm: true }
    debt = picked
  } else {
    const pmId = await resolveExactPaymentMethod(service, row.userId, row.last4, providerOf(row))
    const matched = pmId ? debts.find((d) => d.linked_payment_method_id === pmId) : undefined
    if (matched) debt = matched
    else if (debts.length > 1) return { ...emptyResult(), needsConfirm: true }
    else if (debt && !opts.userConfirmed && (await singleDebtConflicts(service, row, debt.linked_payment_method_id as string | null, pmId))) {
      return { ...emptyResult(), needsConfirm: true }
    }
  }

  if (!debt) return { ...emptyResult(), needsConfirm: true }

  // The account the money LEFT. `resolveExactPaymentMethod` (no default fallback) is
  // deliberate: `resolvePaymentMethodByLast4` falls back to the is_default method, which
  // would silently stamp an arbitrary card as the funding source. Unknown must stay null
  // (renders as Cash) rather than becoming a confident wrong answer.
  const fundingPaymentMethodId = await resolveExactPaymentMethod(service, row.userId, opts.fundingLast4)

  return postSmsDebtPayment(service, row, {
    debtId: debt.id as string,
    debtCurrency: (debt.currency as string | null) ?? null,
    isGold: debt.is_gold === true,
    fundingPaymentMethodId,
    description: smsTitle(row) ?? 'Credit Card Payment',
    category: 'CC Payoff',
  })
}
