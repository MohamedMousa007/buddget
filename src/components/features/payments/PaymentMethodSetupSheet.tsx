'use client'

import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Calendar, Lock, Trash2 } from 'lucide-react'
import { ModalShell } from '@/components/modals/ModalShell'
import { CurrencySheet } from '@/components/ui/CurrencySheet'
import { AccountAliasChips, InputRow, Last4Tiles } from '@/components/features/payments/accountFormParts'
import { accountTitle, cardKindLabel } from '@/components/features/accounts/accountDisplay'
import { BrandMark } from '@/components/features/accounts/BrandMark'
import { bankLogoForName } from '@/lib/payment/bankLogos'
import { DayOfMonthSheet } from '@/components/ui/DayOfMonthSheet'
import { DebtPlanFields } from '@/components/features/debts/redesign/DebtPlanFields'
import { EMPTY_PLAN_DRAFT, aprOutOfRange, debtPlanPatch, planDraftOfDebt, type DebtPlanDraft } from '@/lib/debts/planFields'
import { PickerRow } from '@/components/ui/PickerRow'
import { Pill } from '@/components/ui/PillButton'
import { useAccountsLtCopy } from '@/lib/i18n/accountsLtCopy'
import { AddAccountSheet } from '@/components/features/accounts/AddAccountSheet'
import { BankAccountsSheet, debitBankItems } from '@/components/features/payments/DebitAccountSteps'
import { accountsByBrand, currencyOnBankPick, linkAfterTypeChange, planNewCard, storableLabel, type NewPaymentMethod } from '@/lib/accounts/cardFlow'
import { tailClash } from '@/lib/accounts/identity/tailClash'
import { useActionToast } from '@/components/ui/ActionToast'
import { setOpeningBalance } from '@/lib/accounts/actions'
import { useLightTouchCopy } from '@/lib/i18n/lightTouchCopy'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { IconButton } from '@/components/ui/IconButton'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Switch } from '@/components/ui/switch'
import { TypeGlyph } from '@/components/features/payments/PaymentCardCarousel'
import { CardFace, FACE_W } from '@/components/features/payments/CardFace'
import { CardFaceChip } from '@/components/features/accounts/CardFaceChip'
import { CARD_COLOURS, CARD_COLOUR_KEYS, CLASSIC_DESIGNS, MODERN_DESIGNS, encodeFace, faceOf, familyOf, type CardFamily, type FaceDesign } from '@/lib/payment/cardFaces'
import { CARD_THEMES, cardLook, nearestCardTheme, type CardStyle, type CardThemeKey } from '@/lib/payment/cardThemes'
import { useEscapeClose } from '@/hooks/useEscapeClose'
import { ProviderPickerSheet } from '@/components/features/payments/ProviderPickerSheet'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useLocale, useT } from '@/lib/i18n'
import { cardDayError, parseCardDay } from '@/lib/debts/cardTerms'
import {
  PAYMENT_TYPE_META, CARD_SETUP_TYPES, PAYMENT_BRANDS, QUICK_ADD, QUICK_ADD_BLEND, asCardType,
  allowsLast4, composePaymentMethodName, decomposePaymentMethodName,
  resolvePaymentBrandKey, prefillPaymentType, typesForBrand,
} from '@/lib/payment/paymentMethodDefaults'
import type { PmPrefill } from '@/lib/store/useSettingsStore'
import { mix, readable } from '@/lib/utils/color'
import type { Currency, PaymentMethod, PaymentMethodType } from '@/lib/store/types'
import { OptionChip } from '@/components/ui/OptionChip'
import { isSavableTail } from '@/lib/accounts/identity/accountRef'
import { useReattribute } from '@/lib/accounts/useReattribute'
import { linkableAccounts, linksToAccount, matchLinkedAccount, relinkNeedsConfirm, savedParentId } from '@/lib/accounts/cardLink'
import { accountDisplayName } from '@/lib/accounts/accountTitle'
import { canHoldParts, hasAccountHistory } from '@/lib/accounts/kinds'
import { AccountPicker } from '@/components/features/accounts/AccountPicker'
import { asksPaysFrom } from '@/lib/accounts/cardHold'
import { useConfirm } from '@/components/ui/dialog/DialogProvider'
import { useDiscardPrompt } from '@/components/features/savings-v3/useDiscardPrompt'

/** Banks, wallets and cash have their own sheet; this one only adds cards, and edits an account's look, never its kind. */
const CARD_TYPES: PaymentMethodType[] = ['debit_card', 'credit_card', 'prepaid_card']
function countryFromCurrency(cur: Currency): 'EG' | 'SA' | 'AE' | null {
  if (cur === 'EGP') return 'EG'
  if (cur === 'SAR') return 'SA'
  if (cur === 'AED') return 'AE'
  return null
}
const popularIdsOf = (cur: Currency): string[] => { const c = countryFromCurrency(cur); return c ? QUICK_ADD[c] : QUICK_ADD_BLEND }

interface Props {
  open: boolean
  editing: PaymentMethod | null
  prefill?: PmPrefill | null
  baseCurrency: Currency
  onClose: () => void
  onSaved?: (id: string) => void
  /** Stack above another sheet (e.g. the picker). Bumps z-indices. */
  nested?: boolean
  /** Lock the type (e.g. the Debt tab opens this locked to `credit_card`). */
  lockType?: PaymentMethodType
  /** Override the sheet title (e.g. "Add credit card" from the Debt tab). */
  titleOverride?: string
  /** New methods hang under this account (a card added from an account's page). */
  parentAccountId?: string
  /** Edit mode only: shows a destructive footer button; the caller owns confirmation and removal. */
  onDelete?: () => void
  deleteLabel?: string
  /** Render the form's body inside another sheet (a pushed step), with no ModalShell or fixed preview of its own. Save then only calls `onSaved`. */
  embedded?: boolean
  /** Shown above the preview (a pushed step's "{account} added" summary). */
  summary?: ReactNode
  /** The header's back control; defaults to `onClose`. */
  onBack?: () => void
  /** Types this entry never offers, in the type chips and the provider list (the card-only form hides wallets). */
  excludeTypes?: PaymentMethodType[]
  /** Budget Builder (flag planner_v3): a credit card also shows "For your plan" (pays in full, monthly payment, statement day, rate), saved with the card's terms in one write. Default off. */
  planFields?: boolean
}


/**
 * Add / edit a payment method — live card preview (fixed at the top of the sheet's column, above the scroll, so it
 * stays in view with the keyboard up) + provider field + card face and colour + type/identifier/currency/default.
 * Reused by the wallet sheet and the payment-method picker (self-contained add).
 */
export function PaymentMethodSetupSheet({
  open, editing, prefill, baseCurrency, onClose, onSaved, nested = false, lockType, titleOverride, parentAccountId, onDelete, deleteLabel,
  embedded = false, summary, onBack, excludeTypes, planFields = false,
}: Props) {
  const t = useT()
  const { locale } = useLocale()
  const addPaymentMethod = useFinanceStore((s) => s.addPaymentMethod)
  const updatePaymentMethod = useFinanceStore((s) => s.updatePaymentMethod)
  const updateDebt = useFinanceStore((s) => s.updateDebt)
  const paymentMethods = useFinanceStore((s) => s.paymentMethods)
  const confirm = useConfirm()
  const linkable = useMemo(() => {
    const list = linkableAccounts(paymentMethods)
    // An edited card keeps showing its current account even if that one has since closed.
    const current = editing?.parentId && !list.some((a) => a.id === editing.parentId) ? paymentMethods.find((m) => m.id === editing.parentId) : undefined
    return current ? [...list, current] : list
  }, [paymentMethods, editing])

  const byBrand = useMemo(() => accountsByBrand(paymentMethods), [paymentMethods])
  const [brandId, setBrandId] = useState<string | null>(null)
  const [providerName, setProviderName] = useState('')
  const [type, setType] = useState<PaymentMethodType>('debit_card')
  const [last4, setLast4] = useState('')
  const [label, setLabel] = useState('')
  const [aliases, setAliases] = useState<string[]>([])
  const [curCode, setCurCode] = useState<Currency>(baseCurrency)
  const [cardStyle, setCardStyle] = useState<CardStyle>('bank')
  const [cardTheme, setCardTheme] = useState<CardThemeKey | null>(null)
  const [themePicked, setThemePicked] = useState(false)
  const [face, setFace] = useState<FaceDesign | null>(null)
  const [isDefault, setIsDefault] = useState(false)
  const [providerSheetOpen, setProviderSheetOpen] = useState(false)
  const [linkedId, setLinkedId] = useState<string | undefined>(undefined)
  // A credit card that hangs under no account: the account that pays its bill (its hold-back lands there).
  const [paysFromId, setPaysFromId] = useState<string | undefined>(undefined)
  const [curTouched, setCurTouched] = useState(false)
  // The currency came from an account the user picked: a later bank pick keeps it.
  const [curFromAccount, setCurFromAccount] = useState(false)
  const toast = useActionToast()
  // Credit-card debt terms (only when type === 'credit_card').
  const [ccLimit, setCcLimit] = useState('')
  const [ccOutstanding, setCcOutstanding] = useState('')
  const [ccStatementDay, setCcStatementDay] = useState('')
  const [cardPlan, setCardPlan] = useState<DebtPlanDraft>(EMPTY_PLAN_DRAFT)
  // Prepaid (WS3 3d): its balance today (required, 0 allowed) and whether it is a virtual or internet card.
  const [prepaidBalance, setPrepaidBalance] = useState('')
  const [isVirtual, setIsVirtual] = useState(false)
  // Debit (WS3 3a-3c): the bank whose accounts are listed, and the card waiting for its new account (nothing saved yet).
  const [accountsOf, setAccountsOf] = useState<string | null>(null)
  const [pendingCard, setPendingCard] = useState<NewPaymentMethod | null>(null)
  const [curSheetOpen, setCurSheetOpen] = useState(false)
  const [daySheetOpen, setDaySheetOpen] = useState(false)
  const ltAll = useAccountsLtCopy()
  const lt = ltAll.addCard
  const flow = ltAll.cardFlow
  const v9 = ltAll.v9
  const ordinal = useLightTouchCopy().dayOfMonth.ordinal

  const prevOpen = useRef(false)
  // The new-card debit flow: pick the bank, then its account or a new one. Edits, a card added inside an account and the
  // Debts tab's locked credit card keep their own entries.
  const debitFlow = !editing && !parentAccountId && !lockType
  // Typed data on a new card asks before the sheet closes (X, backdrop, swipe, Escape, Android back).
  const typedNew = !editing && !embedded && [last4 === (prefill?.last4 ?? '') ? '' : last4, label, ccLimit, ccOutstanding, ccStatementDay, prepaidBalance].some((v) => v.trim() !== '')
  const discard = useDiscardPrompt(typedNew, onClose)
  // The pinned preview folds away while a text field has focus, so the keyboard leaves room for the form.
  const [typing, setTyping] = useState(false)
  // S-10 (Samsung round 3): at full size the pinned preview left the Limit three swipes down. Scrolled into the form it
  // shrinks but stays in view, so the face is still seen while it is picked (BUD-113).
  const [compact, setCompact] = useState(false)
  const onFormScroll = (el: HTMLDivElement) => {
    // Overflow measured at full preview size: shrink only when the form still scrolls after the preview gives its room back,
    // or the clamp to the top would grow it again under the finger.
    const room = el.scrollHeight - el.clientHeight + (compact ? PREVIEW_COMPACT_SAVES : 0)
    setCompact(el.scrollTop > 8 && room > PREVIEW_COMPACT_SAVES + 8)
  }
  useEscapeClose(open && !providerSheetOpen && !curSheetOpen && !daySheetOpen && !accountsOf && !pendingCard && !embedded, discard.close)

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- initialise form when the sheet opens */
    if (open && !prevOpen.current) {
      setProviderSheetOpen(false); setCurSheetOpen(false); setDaySheetOpen(false); setThemePicked(false); setCurTouched(false)
      setPrepaidBalance(''); setIsVirtual(!!editing?.isVirtual); setAccountsOf(null); setPendingCard(null); setCurFromAccount(false); setCompact(false)
      if (editing) {
        const { provider, tag: decTag } = decomposePaymentMethodName(editing.name, editing.last4)
        // A label an older version folded into the name ("CIB · Salary") is shown as the label it always was.
        const savedLabel = editing.label ?? decTag
        setBrandId(null); setProviderName(provider); setType(editing.type)
        setLast4(editing.last4 ?? ''); setLabel(savedLabel); setAliases(editing.last4Aliases ?? [])
        setCurCode(editing.currency); setIsDefault(editing.isDefault); setLinkedId(editing.parentId); setPaysFromId(editing.paysFromPaymentMethodId)
        const look = cardLook(editing)
        setCardStyle(look.style); setCardTheme(look.theme); setFace(faceOf(editing))
        // Load the linked credit-card debt's terms so they're editable here.
        const linked = useFinanceStore.getState().debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === editing.id)
        setCcLimit(linked?.creditLimit != null ? String(linked.creditLimit) : '')
        setCcOutstanding(linked?.startingBalance ? String(linked.startingBalance) : '')
        setCcStatementDay(linked?.paymentDueDay != null ? String(linked.paymentDueDay) : '')
        setCardPlan(linked ? planDraftOfDebt(linked) : EMPTY_PLAN_DRAFT)
      } else {
        setCcLimit(''); setCcOutstanding(''); setCcStatementDay(''); setCardPlan(EMPTY_PLAN_DRAFT); setPaysFromId(undefined)
        const parent = parentAccountId ? useFinanceStore.getState().paymentMethods.find((m) => m.id === parentAccountId) : undefined
        if (parent) {
          // A card added under an account starts as that account's debit card: same bank, currency and theme.
          const parentBrandId = resolvePaymentBrandKey(accountTitle(parent))
          setBrandId(parentBrandId); setProviderName(parentBrandId ? PAYMENT_BRANDS[parentBrandId].name : accountTitle(parent))
          setType('debit_card'); setLast4(''); setLabel('')
          setCurCode(parent.currency); setIsDefault(false); setLinkedId(parent.id)
          const look = cardLook(parent)
          setCardStyle(look.style); setCardTheme(look.theme); setFace(faceOf(parent))
        } else {
          // Resolve a detected bank/provider name to a catalogue brand so the SMS
          // prefill lands on the right type/colours. An explicit prefill type (the SMS said
          // "Debit Card") beats the brand's default (QNB's brand type is bank_account), and a
          // bank account is added as the debit card it issues, since accounts have their own sheet.
          const pfBrandId = prefill?.name ? resolvePaymentBrandKey(prefill.name) : null
          const pfBrand = pfBrandId ? PAYMENT_BRANDS[pfBrandId] : null
          // ...except for a wallet brand — see prefillPaymentType.
          const pfType = asCardType(prefillPaymentType(prefill?.type, pfBrand))
          setBrandId(pfBrandId); setProviderName(pfBrand?.name ?? prefill?.name ?? '')
          setType(pfType)
          // A type that takes no last4 (wallet, bnpl) never starts with digits: the tiles are not offered for it.
          setLast4(prefill?.last4 && allowsLast4(pfType) ? prefill.last4 : ''); setLabel('')
          const suggestedParent = prefill?.parentId ? useFinanceStore.getState().paymentMethods.find((m) => m.id === prefill.parentId) : undefined
          setCurTouched(!!prefill?.currency)
          setCurCode((prefill?.currency as Currency | undefined) ?? suggestedParent?.currency ?? baseCurrency); setCardStyle('bank'); setCardTheme(null); setFace(null); setIsDefault(false)
          setLinkedId(pfType === 'debit_card' ? suggestedParent?.id : undefined)
        }
      }
      if (lockType) setType(lockType)
    }
    prevOpen.current = open
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, editing, prefill, baseCurrency, lockType, parentAccountId])

  const pickBrand = (id: string) => {
    const b = PAYMENT_BRANDS[id]
    const cur: Currency = id === 'nol' ? 'AED'
      : b.country === 'SA' ? 'SAR' : b.country === 'AE' ? 'AED' : b.country === 'EG' ? 'EGP' : curCode
    // A locked context (Add credit card) wins over the brand's primary type: picking
    // a bank there means "the credit card this bank issues", not a bank account.
    // A new card keeps the type already chosen when the brand issues it (Prepaid stays Prepaid at any bank).
    const t = typeLock ?? (!editing && typesForBrand(b).includes(type) ? type : asCardType(b.type))
    setBrandId(id); setProviderName(b.name); setType(t)
    setCardTheme(null); setProviderSheetOpen(false)
    if (editing) { relink(b.name, cur); return }
    // Add card never guesses the account: a debit card at a bank with accounts lists them, always for an explicit pick.
    setLinkedId(linkAfterTypeChange(t, parentAccountId))
    setCurCode(currencyOnBankPick(curCode, cur, curTouched || curFromAccount) as Currency)
    if (debitFlow && t === 'debit_card' && (byBrand.get(id)?.length ?? 0) > 0) setAccountsOf(id)
  }
  // A provider the user picks re-checks the link (never on open, so an SMS or account prefill stands). The card takes the account's currency until the user sets one.
  const relink = (provider: string, cur: Currency) => {
    const next = matchLinkedAccount(provider, String(cur), linkable)
    setLinkedId(next)
    const acc = next ? linkable.find((a) => a.id === next) : undefined
    setCurCode(!curTouched && acc ? acc.currency : cur)
  }
  const pickLinked = (id: string) => {
    const acc = linkable.find((a) => a.id === id)
    setLinkedId(acc?.id)
    if (acc && !curTouched) setCurCode(acc.currency)
  }
  // Types the chosen provider can plausibly issue (a bank offers account + cards,
  // Tabby only BNPL). Custom providers keep the full list. The current type is always
  // included so an existing method can never render with no matching chip.
  const offeredTypes = useMemo(() => {
    const brand = brandId && brandId !== '__custom' ? PAYMENT_BRANDS[brandId] : null
    const allowed = typesForBrand(brand)
    // A new card is Debit | Credit | Prepaid only (pay-later lives in Debts, wallets are accounts); edits keep every kind.
    const pool = editing ? CARD_SETUP_TYPES : CARD_TYPES
    return pool.filter((t) => (allowed.includes(t) && !excludeTypes?.includes(t)) || t === type)
  }, [brandId, type, excludeTypes, editing])

  // A type change on a new card drops the account pick (inside an account, Debit and Credit stay under it, Prepaid never).
  const pickType = (v: PaymentMethodType) => {
    setType(v)
    if (editing) return
    const next = linkAfterTypeChange(v, parentAccountId)
    setLinkedId(next)
    const parent = next ? paymentMethods.find((m) => m.id === next) : undefined
    if (parent) setCurCode(parent.currency)
  }
  const setCustomProvider = (term: string) => {
    setBrandId('__custom'); setProviderName(term.trim()); setProviderSheetOpen(false)
    if (editing) relink(term.trim(), curCode)
    else setLinkedId(linkAfterTypeChange(type, parentAccountId))
  }

  const brand = brandId && brandId !== '__custom' ? PAYMENT_BRANDS[brandId] : null
  // No theme picked yet: the one nearest the provider's brand colour (or the type's colour).
  const effectiveTheme: CardThemeKey = cardTheme ?? nearestCardTheme(brand ? brand.colors[0] : PAYMENT_TYPE_META[type].color)
  // v9 faces: a new card starts on Wave in Black, as the mockup's Add card does.
  const effectiveFace: FaceDesign = face ?? { design: 'wave', colour: 'black' }
  const pickFace = (f: FaceDesign) => { setFace(f); setThemePicked(true) }
  const reattribute = useReattribute()
  const hasProvider = providerName.trim().length > 0
  // The Debt tab locks the type; an existing bank account or wallet keeps its kind here (cards are the only thing this sheet can switch between).
  const typeLock: PaymentMethodType | undefined = lockType ?? (editing && !CARD_TYPES.includes(editing.type) ? editing.type : undefined)
  const dayInvalid = type === 'credit_card' && cardDayError(ccStatementDay)
  const plan = planNewCard(type, linkedId, prepaidBalance)
  const canSave = hasProvider && !dayInvalid && !(planFields && type === 'credit_card' && aprOutOfRange(cardPlan.apr)) && (last4 === '' || isSavableTail(last4)) && (editing || type !== 'prepaid_card' || plan.opening !== null)
  // A new debit card with no account goes on to its account step; both are saved there together.
  const needsAccount = !editing && plan.needsAccount

  const handleSave = async () => {
    if (!canSave) return
    const parentId = savedParentId(type, linkedId)
    const paysFromPaymentMethodId = type === 'credit_card' && !parentId ? paysFromId : undefined
    if (editing && relinkNeedsConfirm(editing, parentId, hasAccountHistory(useFinanceStore.getState(), editing.id))) {
      const target = parentId ?? editing.parentId
      const name = accountTitle(paymentMethods.find((m) => m.id === target) ?? editing)
      const body = (parentId ? t.paymentMethods.relinkBody : t.paymentMethods.unlinkBody).replace('{account}', name)
      if (!(await confirm({ title: t.paymentMethods.relinkTitle, body, confirmLabel: t.paymentMethods.relinkConfirm }))) return
    }
    const provider = providerName.trim()
    // Typed or stored digits are always kept, whatever the type or Name: SMS matching reads them.
    const use4 = last4.length > 0 && isSavableTail(last4)
    // A new prepaid card keeps its approved name, "{Bank} Prepaid ••1234", when the Name field was left empty.
    const words = label.trim() || (type === 'prepaid_card' && !editing ? storableLabel(defaultName) ?? '' : '')
    const name = composePaymentMethodName(provider, { last4: use4 ? last4 : undefined })
    // `color` stays a real hex (avatars and tints read it): an edited method's own colour, else the brand's, until a face is
    // picked; then the face colour's first stop.
    const color = themePicked ? CARD_COLOURS[effectiveFace.colour][0] : editing?.color ?? (brand ? brand.colors[0] : CARD_THEMES[effectiveTheme].a)
    const look = encodeFace(effectiveFace)
    const virtual = type === 'prepaid_card' && isVirtual
    const payload = { name, type, currency: curCode, color, cardStyle: look.cardStyle, cardTheme: look.cardTheme, isDefault, paysFromPaymentMethodId, isVirtual: virtual || undefined, ...(use4 ? { last4 } : {}), ...(words ? { label: words } : {}) }
    // Same number on two methods makes every SMS with it ambiguous: say so, never block.
    const clash = use4 ? tailClash(paymentMethods, last4, editing?.id) : undefined
    if (clash) toast(flow.tailClash(accountDisplayName(clash), last4), { tone: 'warning' })
    if (needsAccount) { setPendingCard(payload); return }
    let pmId: string
    if (editing) {
      updatePaymentMethod(editing.id, { ...payload, last4: use4 ? last4 : undefined, last4Aliases: aliases.length > 0 ? aliases : undefined, label: words || undefined, ...(CARD_TYPES.includes(editing.type) ? { parentId } : {}) })
      pmId = editing.id
    } else {
      // A credit_card PM auto-creates its linked credit-card debt in the store. A prepaid card's balance is an opening
      // balance, never a transfer from the account it was added from.
      pmId = addPaymentMethod(parentId ? { ...payload, parentId } : payload)
      if (plan.opening !== null) setOpeningBalance(pmId, plan.opening)
    }
    finish(pmId)
  }

  const finish = (pmId: string) => {
    const use4 = last4.length > 0 && isSavableTail(last4)
    // Persist the credit-card terms onto the linked credit-card debt.
    if (type === 'credit_card') {
      const linked = useFinanceStore.getState().debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === pmId)
      if (linked) {
        const num = (s: string) => (s.trim() === '' ? undefined : parseFloat(s))
        updateDebt(linked.id, {
          creditLimit: num(ccLimit),
          startingBalance: num(ccOutstanding) ?? linked.startingBalance,
          paymentDueDay: parseCardDay(ccStatementDay) ?? undefined,
          ...(planFields ? debtPlanPatch('card', cardPlan) : {}),
        })
      }
    }
    if (use4) void reattribute(pmId, last4)
    onSaved?.(pmId)
    if (!embedded) onClose()
  }

  const popularIds = popularIdsOf(baseCurrency)

  // The provider and currency pickers open over the sheet.
  const z = nested
    ? { shell: 'z-[120]', provider: 'z-[130]', currency: 'z-[140]' }
    : { shell: 'z-[110]', provider: 'z-[120]', currency: 'z-[130]' }

  const kindLabel = cardKindLabel(type, t.accountsPage)
  const previewProps = {
    theme: effectiveTheme, style: cardStyle,
    bank: hasProvider ? providerName : t.paymentMethods.addTitle,
    kind: kindLabel,
    last4: last4 || undefined,
    currency: curCode,
    face: effectiveFace,
  }
  const family: CardFamily = familyOf(effectiveFace.design)
  const chipMethod = { id: 'preview', name: hasProvider ? providerName : t.paymentMethods.addTitle, type, currency: curCode, last4: last4 || undefined, isDefault: false } as PaymentMethod
  // Debit | Credit | Prepaid as one segmented control; an entry offering more kinds (the generic add, a custom provider)
  // keeps the scrolling chip row so wallet, pay-later and other stay reachable.
  const segmented = offeredTypes.length <= 4
  const linked = linkedId ? linkable.find((a) => a.id === linkedId) : undefined
  // Only an edit keeps the Linked account picker; a new card picks its account through the bank (or is inside one).
  const showUses = !!editing && linksToAccount(type) && type !== 'credit_card' && linkable.length > 0
  const parentAccount = parentAccountId ? paymentMethods.find((m) => m.id === parentAccountId) : undefined
  const debitItems = useMemo(
    () => (debitFlow && type === 'debit_card'
      ? debitBankItems(popularIdsOf(baseCurrency), excludeTypes, new Map([...byBrand].map(([k, v]) => [k, v.length])), { popular: t.paymentMethods.popularOptions, all: t.paymentMethods.allProviders, accounts: flow.accountsCount, kind: (k) => t.expenseForm.paymentTypeLabels[k], fullName: locale !== 'ar' })
      : undefined),
    [debitFlow, type, baseCurrency, excludeTypes, byBrand, t, flow, locale],
  )
  const payers = asksPaysFrom({ type, parentId: linkedId }) ? paymentMethods.filter((m) => canHoldParts(m)) : []
  // A debit card spending from an account takes that account's currency (locked); one standing alone picks its own.
  const currencyLocked = type === 'debit_card' && !!linked
  const defaultName = hasProvider ? flow.cardName(providerName.trim(), kindLabel, last4 ? ` \u2022\u2022${last4}` : '') : ''
  const sectionHead = 'px-1 pb-2 pt-3 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-[var(--color-brand-text-muted)]'
  const dueDay = parseCardDay(ccStatementDay)

  const body = (
        <div
          className="flex min-h-0 flex-1 flex-col outline-none"
          onFocusCapture={(e) => setTyping(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)}
          onBlurCapture={(e) => { if (!(e.relatedTarget instanceof HTMLInputElement || e.relatedTarget instanceof HTMLTextAreaElement)) setTyping(false) }}
        >
          {/* Light touch: X and swipe close; a pushed step (onBack) keeps its Back. */}
          <V3SheetHeader
            onClose={discard.close}
            leading={
              onBack && !lockType ? (
                <IconButton aria-label={t.common.back} onClick={onBack} variant="sheetAction">
                  <ArrowLeft className="rtl:rotate-180" />
                </IconButton>
              ) : undefined
            }
          >
            <V3SheetHeader.Title>{editing ? t.paymentMethods.editTitle : (titleOverride ?? (type === 'credit_card' ? lt.creditTitle : lt.title))}</V3SheetHeader.Title>
            {parentAccount && !editing && !summary ? <V3SheetHeader.Subtitle>{accountDisplayName(parentAccount)}</V3SheetHeader.Subtitle> : null}
          </V3SheetHeader>

          {/* The preview sits in the sheet's own column, outside the scroll, so it stays in view while the keyboard is up
              and while the look is picked further down (embedded too: BUD-113). */}
          <div className={`grid shrink-0 px-4 transition-[grid-template-rows] duration-200 ${typing ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'}`}>
            <div className="min-h-0 overflow-hidden"><CardPreview {...previewProps} compact={compact} /></div>
          </div>
          <div className="native-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4" onScroll={(e) => onFormScroll(e.currentTarget)}>
            <div className="flex flex-col gap-3">
              {summary}

              {typeLock ? (
                <div
                  className="flex h-[38px] w-fit items-center gap-[7px] rounded-full px-3.5 text-[0.8125rem] font-semibold"
                  style={{
                    background: mix(PAYMENT_TYPE_META[typeLock].color, 15),
                    border: `1px solid ${mix(PAYMENT_TYPE_META[typeLock].color, 50)}`,
                    color: readable(PAYMENT_TYPE_META[typeLock].color),
                  }}
                >
                  <TypeGlyph type={typeLock} className="h-[15px] w-[15px]" />
                  {PAYMENT_TYPE_META[typeLock].label}
                  <Lock className="h-3.5 w-3.5 opacity-70" />
                </div>
              ) : !segmented ? (
                <div className="native-scroll -my-1 flex gap-1.5 overflow-x-auto py-1">
                  {offeredTypes.map((tp) => {
                    const meta = PAYMENT_TYPE_META[tp]
                    const activeChip = type === tp
                    return (
                      <OptionChip key={tp} selected={activeChip} onClick={() => pickType(tp)} className="h-[38px]"
                        style={{
                          background: activeChip ? mix(meta.color, 15) : undefined,
                          borderColor: activeChip ? mix(meta.color, 50) : undefined,
                          color: activeChip ? readable(meta.color) : undefined,
                        }}>
                        <TypeGlyph type={tp} className="h-[15px] w-[15px]" />
                        {cardKindLabel(tp, t.accountsPage)}
                      </OptionChip>
                    )
                  })}
                </div>
              ) : offeredTypes.length > 1 ? (
                <SegmentedControl
                  ariaLabel={t.paymentMethods.type}
                  value={type}
                  onChange={pickType}
                  options={offeredTypes.map((v) => ({ value: v, label: cardKindLabel(v, t.accountsPage) }))}
                />
              ) : null}
              {type === 'prepaid_card' && !editing ? <p className="-mt-1 px-1 text-xs leading-[1.45] text-[var(--color-brand-text-muted)]">{flow.prepaidHint}</p> : null}

              <Card padding="none" divide className="overflow-hidden rounded-2xl">
                {parentAccount && !editing ? (
                  <PickerRow
                    label={linkedId ? flow.account : flow.bank}
                    chevron={false}
                    value={
                      <>
                        <BrandMark name={providerName} color={brand ? brand.colors[0] : PAYMENT_TYPE_META[type].color} size={24} logo={bankLogoForName(providerName)} />
                        <span className="min-w-0 text-end">
                          <span dir="auto" className="block truncate">{linkedId ? accountDisplayName(parentAccount) : providerName}</span>
                          {linkedId ? null : <span dir="auto" className="block truncate text-xs font-normal text-[var(--color-brand-text-muted)]">{flow.ownCardNote(accountDisplayName(parentAccount))}</span>}
                        </span>
                        <Lock aria-hidden className="size-3.5 shrink-0 opacity-60" />
                      </>
                    }
                  />
                ) : (
                <PickerRow
                  label={lt.bankOrWallet}
                  onClick={() => setProviderSheetOpen(true)}
                  value={hasProvider ? (
                    <>
                      <BrandMark name={providerName} color={brand ? brand.colors[0] : PAYMENT_TYPE_META[type].color} size={24} logo={bankLogoForName(providerName)} />
                      <span className="min-w-0 text-end">
                        <span dir="auto" className="block truncate">{providerName}</span>
                        {debitFlow && type === 'debit_card' ? (
                          <span dir="auto" className="block truncate text-xs font-normal text-[var(--color-brand-text-muted)]">{linked ? accountDisplayName(linked) : flow.newAccount}</span>
                        ) : null}
                      </span>
                    </>
                  ) : <span className="text-[var(--color-brand-text-muted)]">{ltAll.addAccount.choose}</span>}
                />
                )}
                {allowsLast4(type) || last4 ? <Last4Tiles value={last4} onChange={setLast4} optional label={flow.cardLast4} /> : null}
                <InputRow label={t.accountsPage.cardName} value={label} onChange={setLabel} placeholder={defaultName || ltAll.addAccount.optional} />
                {showUses ? (
                  <AccountPicker
                    look="row"
                    accounts={linkable.map((m) => ({ method: m, cards: [], balance: null }))}
                    value={linkedId ?? ''} onChange={(id) => (id ? pickLinked(id) : setLinkedId(undefined))}
                    label={v9.linkedAccount} noneLabel={v9.linkedNone} showBalance={false} zIndexClassName={z.provider}
                  />
                ) : null}
                {payers.length > 0 ? (
                  <AccountPicker
                    look="row"
                    accounts={payers.map((m) => ({ method: m, cards: [], balance: null }))}
                    value={paysFromId ?? ''} onChange={(id) => setPaysFromId(id || undefined)}
                    label={lt.paysFrom} noneLabel={editing ? lt.usesNone : flow.decideLater} showBalance={false} zIndexClassName={z.provider}
                  />
                ) : null}
                {currencyLocked && linked ? (
                  <PickerRow label={lt.currency} chevron={false}
                    value={<><span dir="auto" className="truncate text-xs font-normal text-[var(--color-brand-text-muted)]">{flow.fromAccount(accountDisplayName(linked))}</span><span dir="ltr" className="font-mono-numbers">{curCode}</span><Lock aria-hidden className="size-3.5 shrink-0 opacity-60" /></>} />
                ) : (
                  <PickerRow label={lt.currency} onClick={() => setCurSheetOpen(true)} value={<span dir="ltr" className="font-mono-numbers">{curCode}</span>} />
                )}
                {type === 'prepaid_card' && !editing ? (
                  <InputRow label={flow.prepaidBalance} value={prepaidBalance} onChange={setPrepaidBalance} amountCurrency={curCode} placeholder="0.00" />
                ) : null}
              </Card>
              {type === 'prepaid_card' && !editing ? <p className="-mt-1 px-1 text-xs leading-[1.45] text-[var(--color-brand-text-muted)]">{flow.prepaidBalanceHint}</p> : null}
              {type === 'prepaid_card' ? (
                <Card padding="none" className="flex min-h-[52px] items-center gap-3 rounded-2xl px-4">
                  <span className="min-w-0 flex-1 text-[0.9375rem] font-medium text-[var(--color-brand-text-primary)]">{flow.virtualCard}</span>
                  <Switch size="touch" aria-label={flow.virtualCard} checked={isVirtual} onCheckedChange={setIsVirtual} />
                </Card>
              ) : null}
              {showUses ? <p className="-mt-1 px-1 text-xs leading-[1.45] text-[var(--color-brand-text-muted)]">{v9.linkedHint}</p> : null}
              {editing ? <AccountAliasChips aliases={aliases} onRemove={(d) => setAliases((a) => a.filter((x) => x !== d))} /> : null}

              {type === 'credit_card' ? (
                <section>
                  <h3 className={sectionHead}>{lt.credit}</h3>
                  <Card padding="none" divide className="overflow-hidden rounded-2xl">
                    <InputRow label={lt.limit} value={ccLimit} onChange={setCcLimit} amountCurrency={curCode} placeholder="30,000" />
                    <InputRow label={lt.owedNow} value={ccOutstanding} onChange={setCcOutstanding} amountCurrency={curCode} placeholder="8,420" />
                    <PickerRow label={lt.dueDay} onClick={() => setDaySheetOpen(true)} chevron={false}
                      value={<Pill icon={<Calendar />}>{dueDay ? ordinal(dueDay) : ltAll.addAccount.choose}</Pill>} />
                  </Card>
                </section>
              ) : null}
              {type === 'credit_card' && planFields ? (
                <DebtPlanFields kind="card" value={cardPlan} onChange={(p) => setCardPlan((cur) => ({ ...cur, ...p }))} currency={curCode} zIndexClassName={z.currency} />
              ) : null}

              <section>
                <h3 className={sectionHead}>{v9.cardFace}</h3>
                <Card padding="none" className="rounded-2xl p-3">
                  <SegmentedControl
                    ariaLabel={v9.cardFace}
                    value={family}
                    onChange={(v: CardFamily) => { if (v !== family) pickFace({ design: v === 'modern' ? 'wave' : 'lion', colour: effectiveFace.colour }) }}
                    options={[{ value: 'modern', label: v9.modern }, { value: 'classic', label: v9.classic }]}
                  />
                  <div className="hide-scrollbar -mx-3 mt-3 flex gap-2.5 overflow-x-auto px-3 pb-1 pt-1">
                    {(family === 'modern' ? MODERN_DESIGNS : CLASSIC_DESIGNS).map((d) => (
                      <button key={d} type="button" aria-pressed={effectiveFace.design === d} onClick={() => pickFace({ design: d, colour: effectiveFace.colour })}
                        data-raw-button-ok="a card face choice drawn as the face itself" className="flex shrink-0 flex-col items-center gap-1.5 rounded-[7px]">
                        <CardFaceChip method={chipMethod} face={{ design: d, colour: effectiveFace.colour }} selected={effectiveFace.design === d} />
                        <span className={`text-xs font-semibold ${effectiveFace.design === d ? 'text-[var(--color-brand-primary-ink)]' : 'text-[var(--color-brand-text-secondary)]'}`}>{v9.designs[d]}</span>
                      </button>
                    ))}
                  </div>
                  <div role="radiogroup" aria-label={v9.cardColour} className="mt-2 flex justify-between px-2">
                    {CARD_COLOUR_KEYS.map((c) => {
                      const on = effectiveFace.colour === c
                      return (
                        <button key={c} type="button" role="radio" aria-checked={on} aria-label={v9.colours[c]} onClick={() => pickFace({ design: effectiveFace.design, colour: c })}
                          data-raw-button-ok="a colour swatch in a radio group" className="grid size-11 place-items-center rounded-full">
                          <span aria-hidden className="block size-[34px] rounded-full"
                            style={{ background: `linear-gradient(135deg, ${CARD_COLOURS[c][0]}, ${CARD_COLOURS[c][1]})`, boxShadow: on ? '0 0 0 2px var(--color-brand-card), 0 0 0 4px var(--color-brand-primary)' : 'none' }} />
                        </button>
                      )
                    })}
                  </div>
                </Card>
              </section>

              <Card padding="none" className="flex min-h-[52px] items-center gap-3 rounded-2xl px-4">
                <span className="min-w-0 flex-1 text-[0.9375rem] font-medium text-[var(--color-brand-text-primary)]">{t.accountsPage.defaultForNew}</span>
                <Switch size="touch" aria-label={t.accountsPage.defaultForNew} checked={isDefault} onCheckedChange={setIsDefault} />
              </Card>
            </div>
          </div>

          <div className="sheet-cta flex shrink-0 items-center gap-3 border-t border-[var(--color-brand-border)] px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
            {editing && onDelete ? (
              <Button variant="destructive" size="touch" onClick={onDelete}>
                <Trash2 className="h-4 w-4" />
                {deleteLabel ?? t.common.delete}
              </Button>
            ) : null}
            <Button size="cta-block" onClick={handleSave} disabled={!canSave} className="flex-1 text-base font-semibold">
              {editing ? lt.save : needsAccount ? flow.nextAccount : type === 'credit_card' ? lt.creditCta : type === 'prepaid_card' ? flow.prepaidCta : lt.cta}
            </Button>
          </div>
          <CurrencySheet open={open && curSheetOpen} value={curCode} base={baseCurrency} zIndexClassName={z.currency}
            onSelect={(c) => { setCurCode(c as Currency); setCurTouched(true); setCurFromAccount(false); setCurSheetOpen(false) }} onClose={() => setCurSheetOpen(false)} />
          <DayOfMonthSheet open={open && daySheetOpen} value={dueDay} title={lt.dueDay} zIndexClassName={z.currency}
            onChange={(d) => { setCcStatementDay(String(d)); setDaySheetOpen(false) }} onClose={() => setDaySheetOpen(false)} />
        </div>
  )

  const accountsBrand = accountsOf ? PAYMENT_BRANDS[accountsOf] : null
  const picker = (
    <>
      <ProviderPickerSheet
        open={open && providerSheetOpen}
        items={debitItems}
        selectedId={brandId}
        popularIds={popularIds}
        zIndexClassName={z.provider}
        onPick={pickBrand}
        onCustom={setCustomProvider}
        onClose={() => setProviderSheetOpen(false)}
        issuesType={lockType}
        excludeTypes={excludeTypes}
        customLabel={(q) => (q ? flow.addNamed(q) : ltAll.addAccount.notListed)}
        emptyLabel={debitItems ? flow.noBankCalled : undefined}
        title={lt.bankOrWallet}
      />
      {open && accountsBrand ? (
        <BankAccountsSheet bank={accountsBrand.name} accounts={byBrand.get(accountsOf as string) ?? []} cardCurrency={String(curCode)} currencyChosen={curTouched || curFromAccount}
          selectedId={linkedId ?? null} zIndexClassName={z.currency}
          onPick={(a) => { setLinkedId(a.id); setCurCode(a.currency); setCurFromAccount(true); setAccountsOf(null) }}
          onNew={() => { setLinkedId(undefined); setAccountsOf(null) }}
          onClose={() => { setBrandId(null); setProviderName(''); setLinkedId(undefined); setAccountsOf(null) }}
          onBack={() => { setBrandId(null); setProviderName(''); setLinkedId(undefined); setAccountsOf(null); setProviderSheetOpen(true) }} />
      ) : null}
      {open && pendingCard ? (
        <AddAccountSheet open initialKind={brand?.type === 'wallet' ? 'wallet' : 'bank_account'} prefill={{ provider: providerName.trim(), last4: '', currency: String(curCode) }} onClose={onClose}
          forCard={{ card: pendingCard, zIndexClassName: z.currency, onBack: () => setPendingCard(null), onSaved: (id) => { setPendingCard(null); finish(id) } }} />
      ) : null}
    </>
  )

  if (embedded) return <>{body}{picker}</>
  return (
    <>
      <ModalShell open={open} onBackdropClick={onClose} scrollChild zIndexClassName={z.shell} panelClassName="h-[calc(100dvh-56px)] md:h-[min(88dvh,760px)]">
        {body}
        {discard.prompt}
      </ModalShell>
      {picker}
    </>
  )
}

// ── Card preview (in the sheet's column, never floating) ───────────
const PREVIEW_W = 280
const PREVIEW_COMPACT_SCALE = 0.55
/** Height the preview gives back when compact: the 176px card scaled, and the bottom margin halved. */
const PREVIEW_COMPACT_SAVES = Math.round(176 * (1 - PREVIEW_COMPACT_SCALE)) + 8

function CardPreview({ compact = false, ...face }: {
  compact?: boolean
  theme: CardThemeKey
  style: CardStyle
  bank: string
  kind: string
  last4?: string
  currency: string
  face?: FaceDesign
}) {
  // Always a live card (reflects face/type/digits/currency immediately), with its colour's soft halo behind it.
  return (
    <div className="flow-root transition-[height] duration-200" style={{ height: compact ? 208 - PREVIEW_COMPACT_SAVES : 208 }}>
    <div className="relative mx-auto my-4 h-[176px] w-[280px] shrink-0 origin-top transition-transform duration-200" style={compact ? { transform: `scale(${PREVIEW_COMPACT_SCALE})` } : undefined}>
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        inset: -34, borderRadius: 46,
        background: `radial-gradient(circle, ${mix(face.face ? CARD_COLOURS[face.face.colour][0] : CARD_THEMES[face.theme].a, 70)}, transparent 68%)`,
        filter: 'blur(36px)', zIndex: 0,
      }}
    />
    <CardFace {...face} scale={PREVIEW_W / FACE_W} />
    </div>
    </div>
  )
}
