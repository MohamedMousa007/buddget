import type { PaymentMethodType } from '@/lib/store/types'
import { DEFAULT_CASH_ID } from '@/lib/store/migrations/v17_uuid_remap'

/** Per-type metadata (handoff §3 / v4). Icons resolve to Lucide via {@link paymentTypeIcon}. */
export const PAYMENT_TYPE_META: Record<
  PaymentMethodType,
  { label: string; color: string; allowsLast4: boolean }
> = {
  cash: { label: 'Cash', color: '#C9C9D4', allowsLast4: false },
  bank_account: { label: 'Bank account', color: '#22C55E', allowsLast4: true },
  debit_card: { label: 'Debit card', color: '#A855F7', allowsLast4: true },
  credit_card: { label: 'Credit card', color: '#3B82F6', allowsLast4: true },
  prepaid_card: { label: 'Prepaid card', color: '#2DD4BF', allowsLast4: true },
  // Wallets that issue a card (Telda, Barq, STC Pay) are still ONE wallet — the card is
  // part of it, not a separate prepaid_card. The optional last4 is what lets that card's
  // SMS attribute back to the wallet. Wallets without a card (Vodafone Cash) just leave it
  // empty, which is why the setup sheet does not default to it.
  wallet: { label: 'Wallet', color: '#FB923C', allowsLast4: true },
  bnpl: { label: 'BNPL', color: '#EC4899', allowsLast4: false },
  other: { label: 'Other', color: '#9CA3AF', allowsLast4: false },
}

/** The 7 user-choosable setup types — Cash is implicit and never offered (handoff §3). */
export const SETUP_TYPES: PaymentMethodType[] = [
  'bank_account',
  'debit_card',
  'credit_card',
  'prepaid_card',
  'wallet',
  'bnpl',
  'other',
]

/**
 * What the add-card flow offers: every setup type except the bank account, which has its own Add account sheet.
 * SETUP_TYPES stays whole because it also describes what a provider can issue.
 */
export const CARD_SETUP_TYPES: PaymentMethodType[] = SETUP_TYPES.filter((t) => t !== 'bank_account')

/** A provider's primary product is often an account; added as a payment method it is the debit card it issues. */
export const asCardType = (t: PaymentMethodType): PaymentMethodType => (t === 'bank_account' ? 'debit_card' : t)

export function allowsLast4(type: PaymentMethodType): boolean {
  return PAYMENT_TYPE_META[type].allowsLast4
}

/**
 * Which method types a provider can plausibly issue. A brand carries ONE primary
 * `type` (its most common product), but real providers span several: a bank issues
 * accounts, debit AND credit cards; a wallet may ship a card. Derived from the
 * primary type so the ~120-entry catalogue stays untouched.
 *
 * Used to (a) offer the right type choices once a brand is picked, and (b) filter
 * the brand grid when the context locks a type (Add credit card → only issuers).
 */
const TYPES_BY_PRIMARY: Record<PaymentMethodType, PaymentMethodType[]> = {
  // A bank issues an account plus all three card types. NOT a wallet: every bank
  // wallet here is already its own brand (urpay, Liv, Payit, Weyay).
  bank_account: ['bank_account', 'debit_card', 'credit_card', 'prepaid_card'],
  // National debit schemes (mada, Meeza, KNET, BENEFIT, NAPS, OmanNet, Jaywan) badge
  // debit + prepaid only — none carries a credit product, so they must never appear
  // as credit-card issuers.
  debit_card: ['debit_card', 'prepaid_card'],
  // Global schemes (Visa, Mastercard, Amex, UnionPay) appear on every card product.
  credit_card: ['credit_card', 'debit_card', 'prepaid_card'],
  // Closed-loop transit / fuel / meal cards (nol, Hafilat, ADNOC, Edenred). Not wallets.
  prepaid_card: ['prepaid_card'],
  // E-money wallets issue PREPAID cards, never debit — there is no IBAN behind them.
  wallet: ['wallet', 'prepaid_card'],
  bnpl: ['bnpl'],
  cash: ['cash'],
  other: SETUP_TYPES,
}

/**
 * Brands whose real product range the primary-type rule cannot express. Mostly BNPL
 * providers that now issue their own card, plus one wallet that became a bank.
 */
const TYPE_OVERRIDES: Record<string, PaymentMethodType[]> = {
  // Tabby Card (Visa) + the Tweeq EMI acquisition + a CBUAE stored-value licence.
  tabby: ['bnpl', 'prepaid_card', 'wallet'],
  tamara: ['bnpl', 'prepaid_card'], // Tamara × Mastercard virtual prepaid card
  valu: ['bnpl', 'prepaid_card'], // Valu × Visa prepaid card (Egypt)
  postpay: ['bnpl', 'prepaid_card'], // Postpay × Mastercard × CBD virtual card
  spotii: ['bnpl', 'prepaid_card'], // ADIB × Spotii virtual BNPL prepaid card
  // STC Pay is now STC Bank (SAMA-licensed): the wallet upgrades to a real IBAN.
  stcpay: ['wallet', 'bank_account', 'debit_card', 'prepaid_card'],
  // Typed prepaid, but Meeza is a scheme with both prepaid and debit products.
  meeza: ['prepaid_card', 'debit_card'],
}

export function typesForBrand(
  brand: { id?: string; type: PaymentMethodType } | null | undefined,
): PaymentMethodType[] {
  if (!brand) return SETUP_TYPES
  if (brand.id && TYPE_OVERRIDES[brand.id]) return TYPE_OVERRIDES[brand.id]
  return TYPES_BY_PRIMARY[brand.type] ?? SETUP_TYPES
}

/** Can this brand issue `type`? Drives the locked-context brand grid filter. */
export function brandIssuesType(
  brand: { id?: string; type: PaymentMethodType; passThrough?: boolean },
  type: PaymentMethodType,
): boolean {
  // Tokenisation rails (Apple/Google/Samsung Pay) issue nothing — they present an
  // underlying card. You never "add an Apple Pay credit card", you add the card.
  if (brand.passThrough && type !== 'wallet') return false
  return typesForBrand(brand).includes(type)
}

/** Theme color for a payment method type (card/chip tint fallback). */
export function defaultColorForPaymentMethodType(type: PaymentMethodType): string {
  return PAYMENT_TYPE_META[type]?.color ?? PAYMENT_TYPE_META.other.color
}

/** Emoji kept for the AI/legacy add path (list display fallback). */
export function defaultIconEmojiForPaymentMethodType(type: PaymentMethodType): string {
  switch (type) {
    case 'cash':
      return '💵'
    case 'bank_account':
      return '🏦'
    case 'debit_card':
    case 'credit_card':
      return '💳'
    case 'prepaid_card':
      return '🎫'
    case 'wallet':
      return '👛'
    case 'bnpl':
      return '🪙'
    default:
      return '💰'
  }
}

/** Compat shim: map the pre-v4 enum strings onto the new 8-type model (handoff §5). */
const LEGACY_TYPE_MAP: Record<string, PaymentMethodType> = {
  bank_transfer: 'bank_account',
  card_debit: 'debit_card',
  card_credit: 'credit_card',
  nol: 'prepaid_card',
}

export function normalizePaymentMethodType(raw: string | null | undefined): PaymentMethodType {
  if (!raw) return 'other'
  if (raw in LEGACY_TYPE_MAP) return LEGACY_TYPE_MAP[raw]
  if (raw in PAYMENT_TYPE_META) return raw as PaymentMethodType
  return 'other'
}

// ── Brand catalogue (single source of truth) ─────────────────────────────────
// Picking a brand auto-resolves type, colours and initials (handoff §5). This is
// also the source of truth for provider/SMS-sender → brand resolution (the regex
// layer, via `aliases` + `resolvePaymentBrandKey`). Full Egypt + GCC coverage:
// `country` weights the picker/quick-add (EG/SA/AE first) but every brand stays
// searchable regardless of the user's country.
export type BrandCountry = 'EG' | 'SA' | 'AE' | 'KW' | 'QA' | 'BH' | 'OM' | 'JO'

/**
 * Moves money but never holds it. `type: 'wallet'` covers two different things —
 * a stored-value wallet you top up and spend down (Barq, STC Pay, Vodafone Cash),
 * and a rail that only forwards an underlying card/account (Apple Pay tokenises a
 * card; InstaPay is the CBE's bank-to-bank rail). Both are "wallets" to a user, so
 * they stay one picker type, but only the first can be topped up — an Apple Pay
 * balance does not exist. Money-movement logic must branch on this, not on `type`.
 */
export type PassThroughBrand = true

/**
 * A brand you can genuinely BUY from, as well as pay with: fuel at ADNOC, bills at Fawry,
 * a ride on nol. For these, "the merchant is my own method" cannot mean top-up on its own —
 * it is equally likely to be an ordinary purchase, and calling it a transfer would drop a
 * real expense out of spend entirely. They need explicit top-up wording as a second signal.
 *
 * Brands whose registered NAME already differs from their merchant name (a "Careem Pay"
 * wallet vs a "Careem" ride, "Vodafone Cash" vs a "Vodafone" bill) are protected by exact
 * matching alone; the flag is belt-and-braces for when a user renames the method.
 */
export type AlsoMerchantBrand = true

export interface PaymentBrand {
  id: string
  name: string
  short: string
  type: PaymentMethodType
  colors: [string, string]
  country?: BrandCountry
  full?: string
  /** Extra name variants (EN/AR/bank-SMS-sender) for search + provider matching. */
  aliases?: string[]
  /** See {@link PassThroughBrand}. Absent = the brand really holds a balance. */
  passThrough?: PassThroughBrand
  /** See {@link AlsoMerchantBrand}. Absent = you cannot buy goods from this brand. */
  alsoMerchant?: AlsoMerchantBrand
  /** No longer offered as a new payment method; kept so existing rows and SMS matching still resolve it. */
  retired?: true
}

type CatEntry = {
  name: string
  type: PaymentMethodType
  colors?: [string, string]
  country?: BrandCountry
  full?: string
  aliases?: string[]
  passThrough?: PassThroughBrand
  alsoMerchant?: AlsoMerchantBrand
  retired?: true
}

const CAT_RAW: Record<string, CatEntry> = {
  // ── Egypt ──────────────────────────────────────────────────────────────────
  // The CBE's instant bank-to-bank rail (IPN), addressed by IPA — not a balance.
  instapay: { name: 'InstaPay', type: 'wallet', colors: ['#12A594', '#0C6E63'], country: 'EG', aliases: ['instant payment', 'ipn'], passThrough: true, retired: true },
  vodafone: { name: 'Vodafone Cash', type: 'wallet', colors: ['#E60000', '#8A1520'], country: 'EG', aliases: ['vodafone', 'vf cash', 'فودافون كاش'], alsoMerchant: true },
  orangecash: { name: 'Orange Cash', type: 'wallet', colors: ['#FF7900', '#B35500'], country: 'EG', aliases: ['orange money', 'اورنج كاش'], alsoMerchant: true },
  wepay: { name: 'WE Pay', type: 'wallet', colors: ['#5B2C91', '#371A57'], country: 'EG', aliases: ['we pay', 'telecom egypt'], alsoMerchant: true },
  etisalatcash: { name: 'e& Cash', type: 'wallet', colors: ['#F2051A', '#8A0A10'], country: 'EG', aliases: ['etisalat cash', 'e& money egypt', 'etisalat money'], alsoMerchant: true },
  nbe: { name: 'NBE', full: 'National Bank of Egypt', type: 'bank_account', colors: ['#2E8B57', '#1C5A38'], country: 'EG', aliases: ['al ahly', 'ahly', 'البنك الاهلي'] },
  cib: { name: 'CIB', full: 'Commercial International Bank', type: 'bank_account', colors: ['#2E5AAC', '#B23A6B'], country: 'EG', aliases: ['commercial international bank'] },
  banquemisr: { name: 'Banque Misr', type: 'bank_account', colors: ['#0E7A3B', '#0A4F26'], country: 'EG', aliases: ['بنك مصر', 'bm'] },
  qnbeg: { name: 'QNB Alahli', type: 'bank_account', colors: ['#7A1E2B', '#4A121A'], country: 'EG', aliases: ['qnb egypt', 'qnb alahly'] },
  aaib: { name: 'AAIB', full: 'Arab African International Bank', type: 'bank_account', colors: ['#C8A900', '#786500'], country: 'EG', aliases: ['arab african'] },
  banqueducaire: { name: 'Banque du Caire', type: 'bank_account', colors: ['#EE352A', '#3C3839'], country: 'EG', aliases: ['بنك القاهرة', 'bdc'] },
  aalex: { name: 'Bank of Alexandria', type: 'bank_account', colors: ['#046939', '#023F22'], country: 'EG', aliases: ['alexbank', 'بنك الاسكندرية'] },
  faisaleg: { name: 'Faisal Islamic Bank', type: 'bank_account', colors: ['#003C15', '#C47D15'], country: 'EG', aliases: ['faisal bank'] },
  adibeg: { name: 'ADIB Egypt', type: 'bank_account', colors: ['#02B3EC', '#006A8E'], country: 'EG', aliases: ['abu dhabi islamic bank egypt'] },
  albarakaeg: { name: 'Al Baraka', type: 'bank_account', colors: ['#BF0C26', '#44474D'], country: 'EG', aliases: ['al baraka bank egypt'] },
  creditagricoleeg: { name: 'Crédit Agricole Egypt', type: 'bank_account', colors: ['#00875A', '#005A3C'], country: 'EG', aliases: ['credit agricole', 'credit agricole egypt', 'ca egypt', 'كريدي أجريكول'] },
  hsbceg: { name: 'HSBC Egypt', type: 'bank_account', colors: ['#DB0011', '#83000A'], country: 'EG', aliases: ['hsbc'] },
  meeza: { name: 'Meeza', type: 'prepaid_card', colors: ['#C6A24E', '#7A6428'], country: 'EG', aliases: ['ميزة', 'meeza card'] },
  meezadebit: { name: 'Meeza (debit)', type: 'debit_card', colors: ['#C6A24E', '#7A6428'], country: 'EG', aliases: ['meeza debit'] },
  valu: { name: 'valU', type: 'bnpl', colors: ['#F04E23', '#8A2A12'], country: 'EG', aliases: ['value'] },
  souhoola: { name: 'Souhoola', type: 'bnpl', colors: ['#7001E4', '#430189'], country: 'EG', aliases: ['sohoola', 'سهولة'] },
  sympl: { name: 'Sympl', type: 'bnpl', colors: ['#FF395A', '#992236'], country: 'EG', aliases: ['simple'] },
  aman: { name: 'Aman', type: 'bnpl', colors: ['#00BBC4', '#007076'], country: 'EG', aliases: ['aman installments'] },
  contact: { name: 'Contact', type: 'bnpl', colors: ['#2D317F', '#F18222'], country: 'EG', aliases: ['contact installments', 'sarwa'] },
  halan: { name: 'MNT-Halan', type: 'wallet', colors: ['#1ED58C', '#128054'], country: 'EG', aliases: ['halan', 'mnt halan'], alsoMerchant: true },
  khazna: { name: 'Khazna', type: 'wallet', colors: ['#1B3C88', '#063549'], country: 'EG', aliases: ['خزنة'] },
  lucky: { name: 'Lucky', type: 'wallet', country: 'EG', aliases: ['lucky one'], alsoMerchant: true },
  opay: { name: 'OPay', type: 'wallet', colors: ['#1DCF9F', '#210F60'], country: 'EG' },
  fawry: { name: 'Fawry', type: 'wallet', colors: ['#E8A200', '#1B4B8A'], country: 'EG', aliases: ['فوري', 'myfawry'], alsoMerchant: true },
  telda: { name: 'Telda', type: 'wallet', colors: ['#8B7BF0', '#4A3FA0'], country: 'EG', aliases: ['telda card'] },
  // ── Saudi Arabia ─────────────────────────────────────────────────────────────
  mada: { name: 'mada', type: 'debit_card', colors: ['#5E8B00', '#3A5600'], country: 'SA', aliases: ['مدى', 'mada card'] },
  stcpay: { name: 'STC Pay', type: 'wallet', colors: ['#4F008C', '#2A0050'], country: 'SA', aliases: ['stc bank', 'stcpay'] },
  urpay: { name: 'urpay', type: 'wallet', colors: ['#7A2E8E', '#4A1A56'], country: 'SA' },
  barq: { name: 'Barq', type: 'wallet', country: 'SA', aliases: ['barq fintech'] },
  d360: { name: 'D360 Bank', type: 'bank_account', colors: ['#EB644C', '#263244'], country: 'SA', aliases: ['d360'] },
  alrajhi: { name: 'Al Rajhi', full: 'Al Rajhi Bank', type: 'bank_account', colors: ['#1E7E34', '#0F4A1E'], country: 'SA', aliases: ['rajhi', 'الراجحي'] },
  snb: { name: 'SNB', full: 'Saudi National Bank', type: 'bank_account', colors: ['#004433', '#007054'], country: 'SA', aliases: ['alahli saudi', 'ncb', 'البنك الاهلي السعودي'] },
  riyadbank: { name: 'Riyad Bank', type: 'bank_account', colors: ['#230871', '#00AF9A'], country: 'SA', aliases: ['بنك الرياض'] },
  sabb: { name: 'SABB', full: 'Saudi British Bank', type: 'bank_account', colors: ['#ED1D24', '#8E1116'], country: 'SA' },
  alinma: { name: 'Alinma Bank', type: 'bank_account', colors: ['#002134', '#00141F'], country: 'SA', aliases: ['inma', 'الإنماء'] },
  albilad: { name: 'Bank Albilad', type: 'bank_account', colors: ['#F5B335', '#CE0E2D'], country: 'SA', aliases: ['albilad', 'البلاد'] },
  anb: { name: 'Arab National Bank', type: 'bank_account', colors: ['#0073CF', '#00457C'], country: 'SA', aliases: ['anb'] },
  aljazira: { name: 'Bank Aljazira', type: 'bank_account', country: 'SA', aliases: ['aljazira', 'الجزيرة'] },
  tabby: { name: 'Tabby', type: 'bnpl', colors: ['#1FA98A', '#12705B'], country: 'SA', aliases: ['tabby card'] },
  tamara: { name: 'Tamara', type: 'bnpl', colors: ['#C08A00', '#7A5600'], country: 'SA', aliases: ['تمارا'] },
  // ── United Arab Emirates ─────────────────────────────────────────────────────
  enbd: { name: 'Emirates NBD', type: 'bank_account', colors: ['#C8102E', '#7A0A1C'], country: 'AE', aliases: ['enbd'] },
  adcb: { name: 'ADCB', full: 'Abu Dhabi Commercial Bank', type: 'bank_account', colors: ['#C4405A', '#7A2838'], country: 'AE' },
  fab: { name: 'FAB', full: 'First Abu Dhabi Bank', type: 'bank_account', colors: ['#0B2C5F', '#3E6BA8'], country: 'AE' },
  dib: { name: 'DIB', full: 'Dubai Islamic Bank', type: 'bank_account', colors: ['#156936', '#811423'], country: 'AE', aliases: ['dubai islamic'] },
  mashreq: { name: 'Mashreq', type: 'bank_account', colors: ['#FE6A63', '#98403B'], country: 'AE', aliases: ['mashreq neo', 'mashreq bank'] },
  adib: { name: 'ADIB', full: 'Abu Dhabi Islamic Bank', type: 'bank_account', colors: ['#02B3EC', '#006A8E'], country: 'AE' },
  rakbank: { name: 'RAKBANK', type: 'bank_account', colors: ['#FF2E00', '#9D1200'], country: 'AE', aliases: ['rak bank'] },
  rakbankislamic: { name: 'RAKBANK Islamic', type: 'bank_account', colors: ['#00CD52', '#013315'], country: 'AE', aliases: ['rak islamic', 'rakbank amal', 'rakbank islamic bank'] },
  cbd: { name: 'CBD', full: 'Commercial Bank of Dubai', type: 'bank_account', colors: ['#C1D342', '#2F6E85'], country: 'AE' },
  liv: { name: 'Liv', type: 'bank_account', colors: ['#FDCE56', '#987C34'], country: 'AE', aliases: ['liv bank', 'liv by enbd'] },
  wio: { name: 'Wio', type: 'bank_account', colors: ['#5600FF', '#340099'], country: 'AE', aliases: ['wio bank'] },
  sib: { name: 'SIB', full: 'Sharjah Islamic Bank', type: 'bank_account', colors: ['#0A0A8A', '#02015E'], country: 'AE', aliases: ['sharjah islamic'] },
  emiratesislamic: { name: 'Emirates Islamic', type: 'bank_account', colors: ['#3B1A50', '#24102F'], country: 'AE', aliases: ['emirates islamic bank'] },
  ajman: { name: 'Ajman Bank', type: 'bank_account', colors: ['#F28C28', '#B35F12'], country: 'AE', aliases: ['ajb'] },
  nbf: { name: 'NBF', full: 'National Bank of Fujairah', type: 'bank_account', colors: ['#6D6E71', '#29A9E0'], country: 'AE' },
  emiratesinvestment: { name: 'Emirates Investment Bank', type: 'bank_account', colors: ['#A6175A', '#6B0F3A'], country: 'AE', aliases: ['eibank'] },
  alhilal: { name: 'Al Hilal Bank', type: 'bank_account', colors: ['#E8692C', '#9A4318'], country: 'AE' },
  careempay: { name: 'Careem Pay', type: 'wallet', colors: ['#2E9E58', '#1F6F3C'], country: 'AE', aliases: ['careem'], alsoMerchant: true },
  eand: { name: 'e& money', type: 'wallet', colors: ['#E30613', '#8A0A10'], country: 'AE', aliases: ['etisalat', 'e and money'], alsoMerchant: true },
  payit: { name: 'Payit', type: 'wallet', colors: ['#0750D4', '#02D3FF'], country: 'AE', aliases: ['payit fab'], alsoMerchant: true },
  botim: { name: 'Botim Pay', type: 'wallet', colors: ['#011FE5', '#011389'], country: 'AE', aliases: ['botim', 'payby'] },
  ziina: { name: 'Ziina', type: 'wallet', colors: ['#000000', '#404040'], country: 'AE', alsoMerchant: true },
  nol: { name: 'Nol', type: 'prepaid_card', colors: ['#0E86C0', '#005C82'], country: 'AE', aliases: ['nol card'], alsoMerchant: true },
  hafilat: { name: 'Hafilat', type: 'prepaid_card', country: 'AE', aliases: ['hafilat card'], alsoMerchant: true },
  sayer: { name: 'Sayer', type: 'prepaid_card', country: 'AE', aliases: ['sayer card'], alsoMerchant: true },
  jaywan: { name: 'Jaywan', type: 'debit_card', country: 'AE', aliases: ['jaywan card'] },
  adnoc: { name: 'ADNOC', type: 'prepaid_card', colors: ['#1A4F92', '#102F58'], country: 'AE', aliases: ['adnoc rewards', 'adnoc fuel'], alsoMerchant: true },
  enoc: { name: 'ENOC', type: 'prepaid_card', colors: ['#36BA9B', '#EE1E4E'], country: 'AE', aliases: ['eppco', 'yes rewards'], alsoMerchant: true },
  emarat: { name: 'Emarat', type: 'prepaid_card', colors: ['#003A85', '#47A01A'], country: 'AE', aliases: ['safeer', 'atheer'], alsoMerchant: true },
  postpay: { name: 'Postpay', type: 'bnpl', colors: ['#3EBBD2', '#25707E'], country: 'AE' },
  cashew: { name: 'Cashew', type: 'bnpl', colors: ['#AB87FF', '#121212'], country: 'AE', aliases: ['cashew payments'] },
  spotii: { name: 'Spotii', type: 'bnpl', colors: ['#FF4D4A', '#1C1720'], country: 'AE' },
  // ── Kuwait ───────────────────────────────────────────────────────────────────
  knet: { name: 'KNET', type: 'debit_card', country: 'KW', aliases: ['k-net', 'كي نت'] },
  nbk: { name: 'NBK', full: 'National Bank of Kuwait', type: 'bank_account', colors: ['#21376B', '#DB0C28'], country: 'KW' },
  kfh: { name: 'KFH', full: 'Kuwait Finance House', type: 'bank_account', colors: ['#43B02A', '#286A19'], country: 'KW', aliases: ['baitk'] },
  boubyan: { name: 'Boubyan Bank', type: 'bank_account', colors: ['#D22630', '#7E171D'], country: 'KW', aliases: ['boubyan', 'nomo'] },
  gulfbank: { name: 'Gulf Bank', type: 'bank_account', colors: ['#003A78', '#DA1F27'], country: 'KW' },
  burgan: { name: 'Burgan Bank', type: 'bank_account', colors: ['#1093CF', '#F78E20'], country: 'KW' },
  weyay: { name: 'Weyay', type: 'bank_account', colors: ['#11042A', '#1DFFB9'], country: 'KW', aliases: ['weyay bank'] },
  // ── Qatar ────────────────────────────────────────────────────────────────────
  naps: { name: 'NAPS', type: 'debit_card', country: 'QA', aliases: ['qatar debit'] },
  qnb: { name: 'QNB', full: 'Qatar National Bank', type: 'bank_account', colors: ['#003D74', '#006CBC'], country: 'QA' },
  qib: { name: 'QIB', full: 'Qatar Islamic Bank', type: 'bank_account', colors: ['#1D3867', '#CB8B5C'], country: 'QA' },
  cbq: { name: 'CBQ', full: 'Commercial Bank of Qatar', type: 'bank_account', colors: ['#8A2043', '#501327'], country: 'QA' },
  dohabank: { name: 'Doha Bank', type: 'bank_account', colors: ['#04498B', '#F1AB3E'], country: 'QA' },
  ooredoomoney: { name: 'Ooredoo Money', type: 'wallet', colors: ['#ED1C24', '#8E1116'], country: 'QA', aliases: ['ooredoo'], alsoMerchant: true },
  // ── Bahrain ──────────────────────────────────────────────────────────────────
  benefit: { name: 'BENEFIT', type: 'debit_card', country: 'BH', aliases: ['benefitpay', 'benefit pay'] },
  bbk: { name: 'BBK', full: 'Bank of Bahrain and Kuwait', type: 'bank_account', colors: ['#001878', '#FF9721'], country: 'BH' },
  nbb: { name: 'NBB', full: 'National Bank of Bahrain', type: 'bank_account', colors: ['#CF001C', '#7C0011'], country: 'BH' },
  ilabank: { name: 'ila Bank', type: 'bank_account', colors: ['#79EE00', '#498F00'], country: 'BH', aliases: ['ila'] },
  bisb: { name: 'Bahrain Islamic Bank', type: 'bank_account', colors: ['#55267E', '#E3AA00'], country: 'BH', aliases: ['bisb'] },
  // ── Oman ─────────────────────────────────────────────────────────────────────
  omannet: { name: 'OmanNet', type: 'debit_card', country: 'OM' },
  bankmuscat: { name: 'Bank Muscat', type: 'bank_account', colors: ['#EE3F42', '#211E1E'], country: 'OM' },
  nbo: { name: 'NBO', full: 'National Bank of Oman', type: 'bank_account', colors: ['#00529A', '#00315D'], country: 'OM' },
  bankdhofar: { name: 'Bank Dhofar', type: 'bank_account', colors: ['#6CFF00', '#429900'], country: 'OM' },
  thawani: { name: 'Thawani', type: 'wallet', colors: ['#6FB74C', '#436E2E'], country: 'OM', aliases: ['thawani pay'], alsoMerchant: true },
  // ── Global schemes, wallets & rails ──────────────────────────────────────────
  // Tokenisation rails: "paid with Apple Pay" is really the underlying card paying.
  applepay: { name: 'Apple Pay', type: 'wallet', colors: ['#2E2E36', '#5A5A66'], aliases: ['apple wallet'], passThrough: true },
  googlepay: { name: 'Google Pay', type: 'wallet', colors: ['#1A73E8', '#34A853'], aliases: ['gpay', 'google wallet'], passThrough: true },
  samsungpay: { name: 'Samsung Pay', type: 'wallet', colors: ['#1428A0', '#0A1560'], aliases: ['samsung wallet'], passThrough: true },
  visa: { name: 'Visa card', type: 'credit_card', colors: ['#1A1F71', '#4B4FA0'], aliases: ['visa'] },
  mastercard: { name: 'Mastercard', type: 'credit_card', colors: ['#CF1F2E', '#EB621D'], aliases: ['master card', 'mc'] },
  amex: { name: 'Amex', full: 'American Express', type: 'credit_card', colors: ['#2E77BC', '#1A4A7A'], aliases: ['american express'] },
  unionpay: { name: 'UnionPay', type: 'credit_card', colors: ['#E21836', '#00447C'], aliases: ['china unionpay'] },
  paypal: { name: 'PayPal', type: 'wallet', colors: ['#003087', '#009CDE'] },
  payoneer: { name: 'Payoneer', type: 'wallet', colors: ['#FF4800', '#B33300'] },
  wise: { name: 'Wise', type: 'wallet', colors: ['#37517E', '#163300'], aliases: ['transferwise'] },
  skrill: { name: 'Skrill', type: 'wallet', colors: ['#910590', '#570356'], alsoMerchant: true },
  // Global payroll provider: holds the user's balance and issues a Visa card against it.
  // Deel pays salaries and Ziina/Skrill/Payit take merchant payments: their names appear as the counterparty in bank SMS.
  deel: { name: 'Deel', type: 'wallet', colors: ['#1B1B1B', '#4A4A4A'], aliases: ['deel card'], alsoMerchant: true },
  binancepay: { name: 'Binance Pay', type: 'wallet', colors: ['#F0B90B', '#8A6A06'], aliases: ['binance'] },
  edenred: { name: 'Edenred', type: 'prepaid_card', colors: ['#F72717', '#94170E'], aliases: ['edenred card'] },
  pluxee: { name: 'Pluxee', type: 'prepaid_card', colors: ['#221C46', '#14112A'], aliases: ['sodexo'] },
  zaincash: { name: 'ZainCash', type: 'wallet', country: 'JO', aliases: ['zain cash'], alsoMerchant: true },
}

/** First 2–3 letters of a provider name, uppercased (card/picker chip). */
export function providerInitials(name: string): string {
  const s = (name || '').replace(/[^a-z\u0600-\u06FF]/gi, '')
  return (s.slice(0, 3) || '—').toUpperCase()
}

export const PAYMENT_BRANDS: Record<string, PaymentBrand> = Object.fromEntries(
  Object.entries(CAT_RAW).map(([id, b]) => {
    const colors: [string, string] =
      b.colors ?? [PAYMENT_TYPE_META[b.type].color, PAYMENT_TYPE_META[b.type].color]
    return [id, { id, short: providerInitials(b.name), ...b, colors }]
  }),
)

/**
 * Resolves a free-text provider / bank-SMS-sender string to a catalogue brand id,
 * or null. This is the source of truth for provider matching (e.g. prefilling the
 * add-method form from a detected bank name). Exact id/name/alias first, then a
 * length-guarded substring pass. Mirrors `resolveBrandKeyFromMerchant` for subs.
 */
export function normalizeBrandToken(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '')
}

const MIN_CONTAINMENT_TOKEN = 3
const SHORT_TOKEN_MAX = 5

/** A short token must land on a word boundary; a long one may match anywhere. */
function textMentions(raw: string, norm: string, token: string, source: string): boolean {
  // A name opening on a one or two letter word ("ca egypt") would otherwise be found inside any word ending in it
  // ("Africa Egypt"), so it has to start a word.
  const words = source.toLowerCase().split(/[\s-]+/)
  if (words.length > 1 && words[0]!.length <= 2) return new RegExp(`\\b${words.map(normalizeBrandToken).join('[\\W_]*')}`, 'i').test(raw)
  if (token.length > SHORT_TOKEN_MAX || /[\u0600-\u06FF]/.test(token)) return norm.includes(token)
  return new RegExp(`\\b${token}\\b`, 'i').test(raw)
}

export function resolvePaymentBrandKey(text: string | null | undefined): string | null {
  if (!text) return null
  const norm = normalizeBrandToken(text)
  if (!norm) return null
  const brands = Object.values(PAYMENT_BRANDS)
  // Exact match on id / name / full / any alias.
  for (const b of brands) {
    for (const t of [b.id, b.name, b.full, ...(b.aliases ?? [])]) {
      if (t && normalizeBrandToken(t) === norm) return b.id
    }
  }

  const candidates = brands
    .flatMap((b) =>
      [b.name, b.full, ...(b.aliases ?? [])]
        .filter((t): t is string => Boolean(t))
        .map((t) => ({ raw: t, token: normalizeBrandToken(t), id: b.id })),
    )
    .filter((c) => c.token.length >= MIN_CONTAINMENT_TOKEN)
    .sort((a, b) => b.token.length - a.token.length)

  // Forward: the text mentions a brand token ("Emirates NBD purchase" → enbd).
  // Longest-first so the most specific brand wins.
  for (const c of candidates) if (textMentions(text, norm, c.token, c.raw)) return c.id

  // Reverse: the text is a word of a brand name. Load-bearing for short SMS
  // sender IDs ("NBD" → Emirates NBD, "MISR" → Banque Misr). Guarded twice: the
  // sender must be a whole word of the name (so "NBD" skips "Liv by ENBD"), and
  // it must point at one brand — a generic word ("Cash", "Bank") is a word of
  // many names and resolves to none of them.
  const word = new RegExp(`\\b${norm}\\b`, 'i')
  const ids = new Set(candidates.filter((c) => word.test(c.raw)).map((c) => c.id))
  return ids.size === 1 ? [...ids][0] : null
}

/**
 * True when `text` names a brand that only forwards money (see {@link PassThroughBrand}).
 * Lenient on purpose — it is applied to the user's OWN method name to EXCLUDE it from
 * top-up handling, so a loose match errs toward treating money as spend, never toward
 * erasing it.
 */
export function isPassThroughBrand(text: string | null | undefined): boolean {
  const key = resolvePaymentBrandKey(text)
  return key ? PAYMENT_BRANDS[key].passThrough === true : false
}

/**
 * The type a detected account should prefill as, given what the SMS implied and which
 * brand it resolved to.
 *
 * The SMS normally wins: a bank issues many instrument types, so "Debit Card" in the body
 * is more specific than QNB's brand default of bank_account.
 *
 * A WALLET brand is the exception — it IS a wallet, whatever card it prints. Barq's SMS
 * says "Mada card" because that is the card its wallet issued, not because the account is
 * a debit card, and the SMS rules read that as debit. A wallet is one balance, so there the
 * brand is the more specific signal. Getting this backwards silently disables every wallet
 * behaviour, which all gate on type === 'wallet'.
 */
export function prefillPaymentType(
  smsType: PaymentMethodType | null | undefined,
  brand: Pick<PaymentBrand, 'type'> | null | undefined,
): PaymentMethodType {
  if (brand?.type === 'wallet') return brand.type
  return smsType ?? brand?.type ?? 'bank_account'
}

export const QUICK_ADD: Record<'EG' | 'SA' | 'AE', string[]> = {
  EG: ['vodafone', 'nbe', 'cib', 'meeza', 'valu', 'fawry', 'telda'],
  SA: ['mada', 'stcpay', 'urpay', 'alrajhi', 'tabby', 'tamara', 'applepay'],
  AE: ['enbd', 'adcb', 'fab', 'careempay', 'eand', 'nol', 'applepay'],
}

/** Blended cross-country popular set (when the user has no country). */
export const QUICK_ADD_BLEND: string[] = [
  'mada', 'enbd', 'vodafone', 'stcpay', 'cib', 'careempay', 'tabby', 'nbe', 'valu',
]

/** Card-colour slider swatches (handoff §3.2). */
export const CARD_COLORS: string[] = [
  '#2E5AAC', '#3B82F6', '#0E86C0', '#0EA5E9', '#12A594', '#1FA98A', '#2E8B57', '#5E8B00',
  '#84BD00', '#C6A24E', '#E8A200', '#F59E0B', '#F04E23', '#E60000', '#CF1F2E', '#B23A6B',
  '#EC4899', '#D946A6', '#8B7BF0', '#7C3AED', '#5B3FA0', '#4F008C', '#3A4256', '#5A5A66', '#22232E',
]

// ── Name composition (strict / auto — handoff §6) ────────────────────────────
export function composePaymentMethodName(
  provider: string,
  opts: { last4?: string; tag?: string } = {},
): string {
  const p = provider.trim()
  const tag = opts.tag?.trim()
  const head = opts.last4 ? `${p} ••${opts.last4}` : p
  return tag ? `${head} · ${tag}` : head
}

/** Reverse of {@link composePaymentMethodName} for prefilling the edit form. */
export function decomposePaymentMethodName(
  name: string,
  last4?: string,
): { provider: string; tag: string } {
  if (last4) {
    const m = name.match(new RegExp(` ••(?:••)?${last4}(?:(?: · |\\s+)(.+))?$`))
    return m ? { provider: name.slice(0, m.index), tag: m[1] ?? '' } : { provider: name, tag: '' }
  }
  const sep = name.indexOf(' · ')
  if (sep !== -1) return { provider: name.slice(0, sep), tag: name.slice(sep + 3) }
  return { provider: name, tag: '' }
}

/**
 * What to print for a method's name. The built-in Cash is stored as the English word and shown in the user's language;
 * a renamed Cash or any other method keeps what the user typed. Display only: the stored name is never rewritten.
 */
export function methodDisplayName(m: { id: string; name: string }, cashLabel: string): string {
  return m.id === DEFAULT_CASH_ID && m.name === 'Cash' ? cashLabel : m.name
}
