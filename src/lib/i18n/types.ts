import type { SubscriptionsCopy } from './subscriptionsCopy'
import type { VoiceCopy } from './voiceCopy'
import type { ReceiptScanCopy } from './receiptCopy'
import type { SavingsFormsCopy } from './savingsFormsCopy'
import type { SystemPagesCopy } from './systemPagesCopy'
import type { InlineCopy } from './inlineCopy'
import type { CatalogCopy } from './catalogCopy'
import type { CardThemeKey } from '@/lib/payment/cardThemes'
/** buddget i18n dictionary shape — every key in ar.ts must match en.ts exactly. */

/** Tutorial tour copy. Top-level so copyKeys in the manifest stay short
 *  (`tour.debug.fab.title`). Tours tied to onboarding modals still use
 *  this namespace — the modal tutorials aren't onboarding-exclusive. */
export interface TourDictionary {
  debug: {
    fab: { title: string; body: string }
    checklist: { title: string; body: string }
    navHome: { title: string; body: string }
  }
  missing: { title: string; body: string }
  modal: {
    pm: {
      name: { title: string; body: string }
      type: { title: string; body: string }
      currency: { title: string; body: string }
      save: { title: string; body: string }
    }
    income: {
      name: { title: string; body: string }
      amount: { title: string; body: string }
      recurring: { title: string; body: string }
      save: { title: string; body: string }
    }
    debt: {
      type: { title: string; body: string }
      balance: { title: string; body: string }
      save: { title: string; body: string }
    }
    savings: {
      name: { title: string; body: string }
      balance: { title: string; body: string }
      save: { title: string; body: string }
    }
    subscription: {
      amount: { title: string; body: string }
      cycle: { title: string; body: string }
      save: { title: string; body: string }
    }
    goal: {
      name: { title: string; body: string }
      save: { title: string; body: string }
    }
  }
  postOnboard: {
    planRoot: { title: string; body: string }
    categoryRow: { title: string; body: string }
    rebuild: { title: string; body: string }
    dashboard: { title: string; body: string }
    fab: { title: string; body: string }
    savings: { title: string; body: string }
    expenses: { title: string; body: string }
    profile: { title: string; body: string }
    navHome: { title: string; body: string }
    navExpenses: { title: string; body: string }
    navDebts: { title: string; body: string }
    navMore: { title: string; body: string }
    firstDebt: {
      title: string
      body: (name: string) => string
      fallbackName: string
    }
    firstGoal: {
      title: string
      body: (name: string) => string
      fallbackName: string
    }
  }
}

export interface Dictionary {
  tour: TourDictionary
  tutorialSkipConfirm: {
    /** Title shown when the user taps the header "Skip" button; prompts
     *  them to choose between skipping the current step and skipping
     *  the whole tour. */
    prompt: string
    skipStep: string
    skipAll: string
  }
  syncFailures: {
    oneDidntSync: string
    manyDidntSync: (count: number) => string
    setAside: (count: number) => string
    undoRefused: string
    editReplaced: string
    autoRetryNote: string
    expand: string
    collapse: string
    dismiss: string
  }
  /** Document layout direction; kept `ltr` for Arabic so chrome matches English. */
  dir: 'ltr' | 'rtl'
  locale: string
  voice: VoiceCopy
  receiptScan: ReceiptScanCopy
  savingsForms: SavingsFormsCopy
  systemPages: SystemPagesCopy
  inlineCopy: InlineCopy
  catalogs: CatalogCopy

  common: {
    save: string
    logoAlt: (name: string) => string
    /** Settings force-sync button label */
    saveAndSync: string
    /** Toast shown after a successful force-sync */
    savedSynced: string
    /** Settings save-button confirmation state */
    saved: string
    /** Pull-to-refresh success message */
    refreshed: string
    cancel: string
    /** Accessible name for a money amount box that has no visible caption of its own. */
    amountLabel: string
    delete: string
    edit: string
    back: string
    showMore: string
    close: string
    /** Accessible name for a card's ⋮ action-menu trigger. */
    moreActions: string
    /** Accessible names: bottom tab bar landmark, header logo link. */
    mainNavigation: string
    notices: string
    homeLink: string
    voiceSheetLabel: string
    receiptSheetLabel: string
    selectDate: string
    /** Walkthrough / tutorial primary action */
    next: string
    confirm: string
    remove: string
    loading: string
    unknown: string
    unassigned: string
    dismiss: string
    undo: string
    dash: string
    signIn: string
    signUp: string
    signOut: string
    user: string
    or: string
    all: string
    none: string
    yes: string
    no: string
    ok: string
    done: string
    neverMind: string
    required: string
    optional: string
    goTo: string
    seeAll: string
    today: string
    yesterday: string
    previousMonth: string
    nextMonth: string
    daysLeft: (n: number) => string
    selected: (n: number) => string
    pickAtLeast: (n: number) => string
    upTo: (n: number) => string
    showingExpenses: (n: number) => string
    totalSpent: (amount: string) => string
    percentSymbol: string
    confirmDeleteGeneric: string
    getStarted: string
    tryAgain: string
    loadStalled: string
    /** Month/year picker — year dropdown label */
    yearLabel: string
    /** Accessible label for EN/AR language control */
    languageSwitcherAria: string
    offlineBanner: string
    toastExpenseLogged: string
    toastIncomeAdded: string
    toastCardCreditAdded: string
    toastDebtAdded: string
    toastDebtPaymentRecorded: string
    toastRepaymentReceived: string
    toastSavingsDeposited: string
    ariaSwapCurrencies: string
    pressBackAgainToExit: string
    storageFull: string
    typeNameHere: string
  }

  exclusion: {
    expenseTitle: string
    expenseHint: string
    forSomeone: string
    forSomeoneHint: string
    owedByLabel: string
    owedByPlaceholder: string
    badgeOwed: (name: string) => string
    badgeRepaid: string
    markRepaid: string
    repaidTitle: string
    repaidIntoLabel: string
    linkPayment: string
    noLink: string
    repaidDone: string
    reasonMethod: string
    reasonManual: string
  }
  accountsPage: {
    noAccountsTitle: string
    noAccountsBody: string
    title: string
    availableNow: string
    netWorth: string
    inAccounts: string
    setAside: string
    creditOwed: string
    accountsCount: (n: number) => string
    unplacedTitle: (n: number) => string
    unplacedSub: string
    detectedSub: string
    detectedPick: string
    linkNote: (last4: string) => string
    notMineNote: string
    hiddenToast: (label: string) => string
    detectedNone: string
    unplacedReview: string
    unplacedAttach: (n: number) => string
    unplacedAccount: string
    reattached: (n: number) => string
    keepAccount: string
    keptToast: (label: string) => string
    provisionalPick: string
    provisionalNotMineNote: string
    provisionalBody: (n: number) => string
    attachMessagesName: string
    attachMessagesSub: (n: number, amount: string) => string
    attachMessagesCta: string
    walletsCash: string
    addAccountOrCard: string
    addAccount: string
    addAccountAndCard: string
    freeLabel: (amount: string) => string
    setBalance: string
    cashEstimate: string
    cashEstimateHint: string
    cashAskTitle: string
    cashAskSub: string
    cashAskSkip: string
    addBalanceToInclude: string
    cardsCount: (n: number) => string
    addACard: string
    missingFindIt: (amount: string) => string
    hideBalances: string
    showBalances: string
    standaloneCards: string
    emptyTitle: string
    findMyAccounts: string
    addOneMyself: string
    cashOut: string
    setAsideAction: string
    from: string
    toCash: string
    enterAmount: string
    moreThanFree: (amount: string) => string
    becomes: (name: string, amount: string) => string
    freeBecomes: (amount: string) => string
    withdraw: (amount: string) => string
    setAsideIn: (amount: string, pocket: string) => string
    staysInAccount: string
    movesOut: string
    noPockets: string
    balance: string
    freeToSpend: string
    setAsideLabel: string
    matchesBank: string
    spentWith: (card: string) => string
    recent: string
    usesBalance: (account: string) => string
    cardLimit: string
    /** Credit sitting on a credit card (CARD-AUDIT-1); never cash. */
    cardCredit: (amount: string) => string
    /** A card credit next to a same-amount payment within 3 days. */
    possibleDuplicate: string
    matchesBuddget: string
    vsBuddget: (diff: string) => string
    buddgetHas: (amount: string) => string
    looksRight: string
    setBalanceTo: (amount: string) => string
    missingTitle: (amount: string) => string
    missingSub: string
    bankConfirmed: string
    entriesCount: (n: number) => string
    missingWord: string
    notInEntries: string
    whereDidItGo: string
    cashWithdrawal: string
    cashWithdrawalSub: string
    iSpentIt: string
    iSpentItSub: string
    pocketSub: string
    notSure: string
    notSureSub: string
    likely: string
    logCashWithdrawal: string
    addTheExpense: string
    moveIntoPocket: string
    remindMeLater: string
    extraFindIt: (amount: string) => string
    extraTitle: (amount: string) => string
    extraSub: string
    extraWord: string
    whereDidItComeFrom: string
    incomeNotLogged: string
    incomeNotLoggedSub: string
    addAsIncome: string
    transferIn: string
    transferInSub: string
    recordTransfer: string
    pocketNeverLeft: string
    pocketNeverLeftSub: (amount: string) => string
    undoPocketDeposit: string
    correctBalance: string
    correctBalanceSub: string
    addAccountTitle: string
    chooseBank: string
    accountName: string
    balanceToday: string
    last4: string
    checkMessages: string
    checkMessagesSub: string
    addAccountCta: string
    accountType: string
    typeBank: string
    typeWallet: string
    typeCash: string
    addCardTitle: string
    spendsFrom: (account: string) => string
    cardType: string
    typeDebit: string
    typeCredit: string
    typePrepaid: string
    hintDebit: string
    hintCredit: string
    hintPrepaid: string
    addCardCta: string
    cardName: string
    closeAccount: string
    closeAccountBody: (cards: number) => string
    staleBalance: string
    overdrawn: string
    approx: string
    privacyTitle: string
    privacyHint: string
    presetOff: string
    presetHero: string
    presetAll: string
    presetCustom: string
    surfaceHero: string
    surfaceLists: string
    surfaceNotifications: string
    hideAmountsInNotifications: string
    surfaceWidgets: string
    surfaceBuddgy: string
    banks: string
    totalHere: string
    owed: string
    nothingOwed: string
    available: string
    usedPct: (p: number) => string
    notFromAccounts: string
    creditNote: string
    setAsideAt: (amount: string) => string
    showAll: string
    showLess: string
    tapToChange: string
    newBalance: string
    startsToday: string
    correctionNote: string
    negativeKey: string
    negativeOn: string
    smsMatch: string
    smsShows: (amount: string) => string
    useAmount: (amount: string) => string
    inThisMonth: string
    outThisMonth: string
    emptyAccountActivity: string
    emptyCardActivity: string
    addExpense: string
    rateMissing: (currency: string) => string
    noRateToday: string
    addCardTo: (account: string) => string
    accountAdded: (account: string) => string
    cardAdded: string
    addAnotherCard: string
    onlyACard: string
    walletAsAccount: string
    planInDebts: string
    defaultForNew: string
    keepCard: string
    deleteCard: string
    keepOpen: string
    closedAccounts: (n: number) => string
    estimateCountedByYou: string
    creditCards: string
    cardsHeading: string
  }

  wealthPage: {
    deleteBlocked: (pocket: string, shortBy: string) => string
    ledgerMonthEnd: string
    ledgerMoved: string
    ledgerSaved: string
    ledgerWithdrew: string
    holdLabel: string
    balances: string
    marketPriced: string
    youValue: string
    bankAccounts: string
    vault: string
    cash: string
    other: string
    netWorth: string
    savesPct: (n: number) => string
    atLeast: string
    addMoney: string
    withdraw: string
    addHolding: string
    efSetUp: string
    efMonths: (covered: string, target: number) => string
    efAria: string
    /** `due` empty while the zakat year has no start date: the amount alone. */
    zakatBadge: (amount: string, due: string) => string
    zakatAria: string
    stripLive: string
    stripDaysOld: (n: number) => string
    stripOffline: string
    stripSagha: string
    stripAsOf: (t: string) => string
    worldOz: string
    worldG: string
    saghaDollar: string
    refreshPrices: string
    showWorld: string
    hideWorld: string
    hideStrip: string
    whereItIs: string
    addPocketOrAsset: string
    all: string
    catLabels: Record<string, string>
    groupPockets: string
    groupInvestments: string
    notPriced: string
    recentMoves: string
    seeAll: string
    menuAddMoney: string
    menuWithdraw: string
    menuEdit: string
    menuDelete: string
    deleteBodyBalance: (amount: string) => string
    deleteBodyStays: (amount: string, account: string) => string
    deleteDefaultTitle: string
    deleteDefaultBody: string
    deleteSystemBody: string
    deleteOnlyTitle: string
    deleteOnlyBody: string
    investEmptyTitle: string
    investEmptyBody: string
    investEmptyCta: string
    activityEmptyTitle: string
    activityEmptyBody: string
    feeds: (goal: string, pct: number) => string
    deleteTitle: (name: string) => string
    deleteBody: string
    deletedToast: (name: string) => string
    deleteUndo: string
    priceFeedDown: (grams: string) => string
  }

  debtPicker: {
    title: string
    subtitle: string
    addNew: string
    emptyTitle: string
    emptyBody: string
    emptyCta: string
    dueOn: (date: string) => string
    familyBorrow: string
    familyCard: string
    familyInstallment: string
    left: string
    owed: string
  }

  debtMoves: {
    title: string
    empty: string
    sheetTitle: string
    moveType: string
    moveAll: string
    movePaid: string
    moveAdded: string
    debtType: string
    debt: string
    dateRange: string
    anyTime: string
    thisWeek: string
    thisMonth: string
    custom: string
    from: string
    to: string
    clear: string
    done: string
    added: string
    noMatch: string
    paidTag: string
  }

  nav: {
    dashboard: string
    budgetSetup: string
    expenses: string
    income: string
    savings: string
    investment: string
    /** Merged Savings + Investment destination. */
    wealth: string
    accounts: string
    debts: string
    reports: string
    subscriptions: string
    goals: string
    home: string
    flow: string
    paydays: string
    more: string
    quickAdd: string
    profileMenu: string
    settings: string
  }

  brand: {
    tagline: string
    footerVersion: string
    termsLink: string
    privacyLink: string
  }

  dashboard: {
    kpiIncome: string
    kpiIncomeIcon: string
    kpiIncomeTrend: string
    kpiSpent: string
    kpiSpentIcon: string
    kpiSpentTrend: string
    kpiRemaining: string
    kpiRemainingIcon: string
    kpiRemainingTrend: string
    kpiSavings: string
    kpiSavingsIcon: string
    kpiSavingsTrend: string
    kpiDebt: string
    kpiDebtIcon: string
    kpiDebtTrend: string
    kpiNetWorth: string
    kpiNetWorthIcon: string
    kpiNetWorthTrend: string
    kpiNetWorthGoldNote: string
    incomeBlockedHint: string
    budgetUsedLabel: string
    statusOverBudget: string
    statusCloseToBudget: string
    statusWithinBudget: string
    remainingSuffix: string
    overBudgetSuffix: string
    noBudgetRingLabel: string
    noBudgetHint: string
    spentLabel: string
    monthEnded: string
    categoryTitle: string
    categoryBreakdownTabsAria: string
    categoryTabExpenses: string
    categoryTabSavings: string
    categorySavingsHint: string
    categorySavingsHoldingsLabel: string
    categorySavingsManageLink: string
    /** Outer tab: expense/savings breakdown vs caps */
    categoryTabSpending: string
    /** Outer tab: edit monthly budget amounts / % of income */
    categoryTabBudgetSetup: string
    recentTitle: string
    recentEmpty: string
    recentEmptyDesc: string
    categoryEmptyTitle: string
    categoryEmptyDesc: string
    categoryEmptyCta: string
    recentSeeAll: string
    confirmDeleteExpense: string
    savingsTitle: string
    savingsLink: string
    savingsStashedAway: string
    savingsDotSeparator: string
    savingsAddedThisMonth: string
    savingsMonthlyTarget: string
    savingsSubAccounts: string
    savingsSubLegacy: string
    savingsSubExpensesTagged: string
    savingsNetLedgerMonth: string
    debtTitle: string
    debtBadgeCash: string
    debtPayments: (n: number) => string
    debtPaymentsTowardsThis: string
    loadingMessage: string
    paceLabel: string
    projectedLabel: string
    suggestedDailyLabel: string
    paceOnTrack: string
    paceWarning: string
    paceOver: string
    cutBackHint: string

    // 2026-04 dashboard redesign: blended dark hero + compact card stack.
    heroLeftToSpend: string
    heroUsedSuffix: string
    heroStatIncome: string
    heroStatSpent: string
    heroStatSaved: string
    heroStatIn: string
    heroStatOut: string
    heroNetWorthLabel: string
    heroStatSavings: string
    heroStatDebt: string
    netWorthThisMonth: string
    paceBadgeOnTrackTitle: string
    paceBadgeSlowDownTitle: string
    paceBadgeOverTitle: string
    paceBadgeSubtitle: (paceLabel: string, targetLabel: string, daysLeft: number) => string
    heroPaceDaysLeft: (daysLeft: number) => string
    paceBadgeCutBack: (names: string) => string
    categoryStatusAllWithin: string
    categoryStatusNearLimit: (name: string) => string
    categoryStatusOver: (names: string) => string
    heroSetupGreeting: string
    heroPace: (perDay: string, status: string, daysLeft: number) => string
    sectionCategoriesTitle: string
    sectionTxTitle: string
    sectionSeeAll: string
    summarySavingsLabel: string
    summaryDebtLabel: string
    summarySavedThisMonth: (amount: string) => string
    summaryProjectedSavingsLabel: string
    summarySavedLabel: string
    summaryProjectedSavingsSubtext: (amount: string) => string
    summarySavedActualSubtext: string
    summaryDebtActive: (count: number) => string
    summaryDebtActiveNone: string
  }

  expenses: {
    merchantAppliedToast: (n: number, category: string) => string
    pageTitle: string
    requireAuth: string
    emptyIcon: string
    emptyTitle: string
    emptyDesc: string
    emptyButton: string
    colDate: string
    colWhatFor: string
    colCategory: string
    colPaidWith: string
    colAmount: string
    colAction: string
    footerButton: string
    filterAllCategories: string
    filterAllMethods: string
    searchPlaceholder: string
    downloadData: string
    editPurchase: string
    removePurchase: string
    confirmDelete: string
    badgeDebt: string
    spentThisMonth: string
    spentToday: string
    spentYesterday: string
    spentThisWeek: string
    /** Custom-range hero label; the dates render separately in font-mono-numbers. */
    spentRange: string
    entries: string
    avgPerDay: string
    daysCount: string
    /** Singular form — "{n} days" reads "1 days" for the Today preset. */
    daysCountOne: string
    periodTitle: string
    periodThisWeek: string
    periodThisMonth: string
    periodCustom: string
    periodFrom: string
    periodTo: string
    emptyInRange: string
    clearFilters: string
    statusReturned: string
    statusBlocked: string
    addExpenseCta: string
    filtersTitle: string
    resetAll: string
    showResults: string
    labelCategory: string
    labelCategories: string
    labelPayment: string
    labelAmount: string
    amountRange: string
    minimum: string
    maximum: string
    selectMulti: string
    doneCta: string
    badgeSms: string
    badgeRefunded: string
    badgePartlyRefunded: string
    badgeDeclined: string
    /** Accessible label for the non-spend marker on money-movement rows. */
    badgeNotCounted: string
    swipeDelete: string
    expenseDeleted: string
    fileSaved: string
  }

  addExpense: {
    sheetTitle: string
    editTitle: string
    labelWhen: string
    labelDescription: string
    placeholderDescription: string
    labelAmount: string
    placeholderAmount: string
    labelCurrency: string
    labelCategory: string
    labelSubcategory: string
    labelPaymentMethod: string
    labelRepeats: string
    labelNotes: string
    placeholderNotes: string
    buttonSubmit: string
    buttonSave: string
    creditCardOutstandingHint: (cardName: string, amountLabel: string) => string
  }

  /** Add/Edit Expense sheet redesign + shared date picker. */
  receiptDetail: {
    viewReceipt: string
    title: string
    photoAlt: string
    defaultMerchant: string
    breakdown: string
  }
  expenseForm: {
    titleAdd: string
    titleEdit: string
    amount: string
    currency: string
    description: string
    descriptionPlaceholder: string
    category: string
    paymentMethod: string
    addNote: string
    notePlaceholder: string
    charged: string
    refunded: string
    declined: string
    nonSpendHint: string
    saveExpense: string
    saveChanges: string
    cueAmount: string
    cueDescription: string
    cueCategory: string
    splitInstallments: string
    installmentFirstDue: string
    installmentPayFrom: string
    installmentEach: string
    currencyTitle: string
    paymentTitle: string
    addPaymentMethod: string
    defaultBadge: string
    name: string
    namePlaceholder: string
    type: string
    last4: string
    setDefault: string
    confirmTitle: string
    confirmBody: string
    discardChanges: string
    today: string
    /** Canonical category id → short grid label. */
    categoryLabels: Record<string, string>
    /** Currency code → full name. */
    currencyNames: Record<string, string>
    /** Payment method type → label. */
    paymentTypeLabels: Record<string, string>
  }

  income: {
    pageTitle: string
    requireAuth: string
    addSource: string
    helperText: string
    emptyIcon: string
    emptyTitle: string
    emptyDesc: string
    emptyButton: string
    oneTime: string
    recurringMonthly: (day: number) => string
    recurringBiweekly: string
    recurringWeekly: string
    perMonth: (amount: string) => string
    perPaycheck: (amount: string) => string
    perWeek: (amount: string) => string
    monthlyEquiv: (amount: string) => string
    monthlyIncomeLabel: string
    recurringLabel: string
    oneTimeLabel: string
    recurringSourcesLabel: string
    incomeThisMonthLabel: string
    mainAccount: string
    perMoSuffix: string
    freqMonthlyDay: (day: number) => string
    freqBiweeklyShort: string
    freqWeeklyShort: string
    effectiveStart: string
    effectiveEnd: string
    receivedDate: string
    confirmDelete: string
    confirmDeleteEntry: string
    deleteWithDebtTitle: string
    deleteWithDebtBody: (debtName: string) => string
    deleteBoth: string
    keepDebt: string
    linkToRecurring: string
    notLinkedToRecurring: string
    looksLikeTemplate: (name: string) => string
    linkToPayday: string
    unlink: string
    unlinkAria: (date: string) => string
    arrivedDaysLate: (n: number) => string
    makeRecurring: string
    openInPaydays: string
    detailsLabel: string
    setAccount: string
    editIncomeAria: string
    factPayday: string
    factArrived: string
    factReceived: string
    factPaidInto: string
    factRecordedFrom: string
    factCountedIn: string
    daysAfterPayday: (n: number) => string
    notRecorded: string
    recordedSms: string
    recordedManual: string
    countedInOneTime: string
    notCountedPassThrough: string
    countAsIncome: string
    oneTimeIncome: string
    makeRecurringNote: string
    linkSheetTitle: string
    /** Slots: {amount} {currency} {date}. */
    linkSheetBody: string
    /** Slots: {amount} {currency} {from} {date}. */
    linkSheetBodyFrom: string
    linkOptionSub: (date: string, expected: string) => string
    offPct: (pct: number) => string
    bestMatch: string
    linkNone: string
    linkNoneSub: string
    linkCta: (date: string, label: string) => string
    notLinked: string
    fromSms: string
    paydayArrived: (due: string, arrived: string) => string
    statusLabel: string
    statusReceived: string
    statusLate: string
    statusPartial: string
    statusMissed: string
    statusPending: string
    expectedPerMonth: (amount: string) => string
    receivedOfExpected: (received: string, expected: string) => string
    remainingLeft: (amount: string) => string
    fullyReceived: string
    extraReceived: (amount: string) => string
    otherIncomeLabel: string
    sourceTypeSalary: string
    sourceTypeBonus: string
    sourceTypeSideHustle: string
    sourceTypeInvestment: string
    sourceTypeSavings: string
    sourceTypeDebt: string
    sourceTypeGift: string
    sourceTypeRefund: string
    sourceTypeRental: string
    sourceTypeOther: string
    sourceTypeLabel: string
    debtPersonLabel: string
    debtPersonPlaceholder: string
    linkedDebtNote: string
    linkedSavingsNote: string
    linkedInvestmentNote: string
    linkedToDebt: (name: string) => string
    linkedAccountName: (name: string) => string
    // redesigned income surface (page · cards · amount sheet · assign sheet)
    expectedThisMonthLabel: string
    receivedColLabel: string
    oneTimeSuffix: (amount: string) => string
    pctOfExpected: (pct: number) => string
    toCome: (amount: string) => string
    addIncomeCta: string
    recurringHeading: string
    sourcesCount: (n: number) => string
    expectedPerMoLabel: string
    tapPaydayTip: string
    /** Card CTA to log/adjust a payday's received amount. */
    receivedBtn: string
    /** Card CTA to skip an unpaid payday (mark it missed). */
    missedBtn: string
    /** Card CTA to revert a marked-missed future/due payday back to its open state. */
    awaitingBtn: string
    /** Amount-sheet chip that fills the input with the full expected amount. */
    fullBtn: string
    /** Status suffixes appended to a payday's date label. */
    bracketLate: string
    bracketMissed: string
    bracketPartial: string
    /** Drift suffix on a settled payday's timeline label, e.g. "(+3 days)". */
    bracketDaysLate: (days: number) => string
    /** Chip on an All-income row when the money landed after its payday. */
    daysLateChip: (days: number) => string
    receivedOnLabel: string
    amountReceivedTitle: string
    amountSheetSubtitle: (date: string, source: string, expected: string) => string
    amountReceivedLabel: string
    matchesExpected: string
    shortOfExpected: (short: string, expected: string) => string
    markReceivedBtn: string
    saveAsPartialBtn: string
    /** Primary CTA when editing an already-logged payment. */
    saveChangesBtn: string
    /** Hint when tapping a payday that is not yet in turn (sequential settling). */
    earlierPaydayFirst: string
    /** aria-label for the card's pencil (edit source) button. */
    editSourceAria: string
    assignTitle: string
    assignSubtitle: string
    fillsPayday: (date: string) => string
    /** Card caption prompting the user to tap a source before assigning. */
    assignTapHint: string
    assignConfirm: (source: string) => string
    allIncomeHeading: string
    thisMonthCount: (n: number) => string
    swipeAssign: string
    swipeDelete: string
  }

  editIncome: {
    title: string
    labelSource: string
    labelAmount: string
    labelCurrency: string
    labelRecurring: string
    labelFrequency: string
    labelDayOfMonth: string
    labelNotes: string
    freqHint: string
    budgetNote: (currency: string) => string
    buttonSave: string
    labelSourceType: string
    salaryRecurringHint: string
    debtDescriptionLabel: string
    debtDescriptionPlaceholder: string
  }

  addIncome: {
    sheetTitle: string
    labelSource: string
    placeholderSource: string
    labelAmount: string
    placeholderAmount: string
    labelCurrency: string
    labelRecurring: string
    labelFrequency: string
    labelDayOfMonth: string
    labelNotes: string
    placeholderNotes: string
    buttonSubmit: string
    labelSourceType: string
    salaryRecurringHint: string
    debtDescriptionLabel: string
    debtDescriptionPlaceholder: string
    labelPaymentMethod: string
    debtUsesIncomeAmount: string
    // redesigned add/edit modal
    addSubtitleRecurring: string
    addSubtitleOneTime: string
    tabRecurring: string
    tabOneTime: string
    incomeTypeLabel: string
    howOftenLabel: string
    paydayLabel: string
    /** Beside the Payday title for biweekly/weekly: guides picking the 2 or 4 days. */
    paydayHelper: (count: number) => string
    /** Toggle in the payday grid's spare cells: manual multi-day selection. */
    paydayEditBtn: string
    driftLabel: string
    driftHelper: string
    driftExact: string
    driftWeek: string
    driftLoose: string
    /** Amount label when the source is biweekly/weekly (per paycheck, not per month). */
    amountPerPaycheckLabel: string
    /** Live preview under the amount: typical monthly equivalent. */
    perMonthEquiv: (amount: string, paychecks: number) => string
    freqMonthly: string
    freqBiweekly: string
    freqWeekly: string
    namePlaceholder: string
    todayLabel: string
    assignCardTitle: string
    assignCardBody: string
    assignBtn: string
    assignChange: string
    assignRemove: string
    assignedToSource: (name: string) => string
  }

  savings: {
    pageTitle: string
    requireAuth: string
    totalLine: (currency: string) => string
    addTitle: string
    labelName: string
    placeholderName: string
    labelKind: string
    optionLiquid: string
    optionInvestment: string
    labelType: string
    labelCurrentAmount: string
    labelCurrentBalance: string
    labelCurrency: string
    buttonAdd: string
    createAccountButton: string
    sectionLiquid: string
    emptyLiquid: string
    sectionInvestment: string
    emptyInvestment: string
    subtypeBank: string
    subtypeCash: string
    subtypeGold: string
    subtypeStocks: string
    subtypeCrypto: string
    subtypeRealEstate: string
    subtypeOther: string
    bucketLiquid: string
    bucketInvestment: string
    confirmDelete: string
    addAccount: string
    addToSavings: string
    withdraw: string
    updateBalance: string
    emptyAccounts: string
    emptyAccountsCta: string
    historyTitle: string
    filterAllSavings: string
    deposit: string
    withdrawal: string
    sheetAddTitle: string
    sheetAddNewTitle: string
    tabDeposit: string
    tabAddAccount: string
    sheetEditTitle: string
    currencyLockedHint: string
    typeLockedHint: string
    sheetWithdrawTitle: string
    sheetUpdateTitle: string
    labelWhichSavings: string
    labelAmount: string
    labelNotes: string
    labelReason: string
    labelNewBalance: string
    currentBalanceLabel: string
    available: string
    submitAdd: string
    submitWithdraw: string
    submitUpdate: string
    differenceDeposit: string
    differenceWithdrawal: string
    exceedsBalance: string
    confirmDeleteSavings: string
    labelPickIcon: string
    goldCurrencyHint: string
    labelProductCategory: string
    categorySavings: string
    categoryInvestment: string
    recurringQuestion: string
    recurringOneTime: string
    recurringRepeat: string
    labelFrequency: string
    freqMonthly: string
    labelDayOfMonth: string
    liveCryptoSoon: string
    liveStocksSoon: string
    goldAedUnavailable: string
    tagRecurring: string
    netWorthShort: string
    totalSavedShort: string
    breakdownTitle: string
    breakdownRowSavings: string
    breakdownRowInvestments: string
    breakdownRowMonth: string
    breakdownRowDebt: string
    breakdownRowTotal: string
    types: {
      bank: string
      cash: string
      gold: string
      stablecoin: string
      crypto: string
      stocks: string
      real_estate: string
      other: string
      vault: string
    }
    placeholders: {
      bank: string
      cash: string
      gold: string
      stablecoin: string
      crypto: string
      stocks: string
      real_estate: string
      other: string
      vault: string
    }
  }

  addHolding: {
    title: string
    subtitlePocket: string
    subtitleInvestment: string
    tabsAria: string
    tabPocket: string
    tabInvestment: string
    fromAccount: string
    startFromKind: string
    continue: string
    goldName: string
    goldSub: string
    cryptoName: string
    cryptoSub: string
    stockName: string
    stockSub: string
    propertyName: string
    propertySub: string
    goldStripTitle: string
    goldStripSub: string
    step2: string
    propertyNote: string
    propertyWorth: string
    whenBought: string
    whatYouPaid: string
    optional: string
    paidHint: string
  }

  debts: {
    pageTitle: string
    requireAuthNew: string
    requireAuthPayment: string
    requireAuthRecurring: string
    buttonPayDebt: string
    buttonAddDebt: string
    totalStillOwed: string
    activeDebtsCount: (n: number) => string
    buttonRecurring: string
    buttonTrack: string
    emptyIcon: string
    emptyTitle: string
    emptyDesc: string
    emptyButton: string
    sectionRecurring: string
    recurringHelp: string
    unknownBalance: string
    unknownDebt: string
    emptyActiveTitle: string
    emptyActiveDesc: string
    freqMonthly: string
    freqBiweekly: string
    freqWeekly: string
    paymentNext: string
    activeLabel: string
    confirmDeleteSchedule: string
    paymentHistory: (name: string) => string
    paymentHistorySectionTitle: string
    filterByDebt: string
    allDebtsFilter: string
    colBalance: string
    colDebt: string
    debtHistorySectionTitle: string
    historyColDebt: string
    historyColType: string
    historyColTotal: string
    historyColPaid: string
    historyColStatus: string
    historyColSettled: string
    statusCleared: string
    statusInProgress: string
    debtTypePersonal: string
    debtTypeInstallment: string
    debtTypeGeneral: string
    debtTypeLegacy: string
    deletePaymentAria: string
    clearedMessage: string
    celebrationTitle: string
    celebrationTapHint: string
    buttonLogPayment: string
    owedTo: string
    labelStartedAt: string
    labelStillToGo: string
    paymentsSoFar: (n: number) => string
    percentCleared: (pct: string) => string
    colDate: string
    colPaid: string
    colStillToGo: string
    colNotes: string
    confirmDeletePayment: string
    emptyPayments: string
    editSheetTitle: string
    goalSectionTitle: string
    goalEditButton: string
    confirmRemoveGoal: string
    installmentProgress: (paid: number, total: number) => string
    installmentNextDue: (date: string) => string
    goalPayoffLine: string
    goalTargetPassed: string
    debtTypeCreditCard: string
    outstandingBalance: string
    availableLimit: string
    creditLimit: string
    utilization: string
    dueDate: string
    daysUntilDue: string
    minimumPayment: string
    thisMonthCharges: string
    payNow: string
    payNextInstallment: string
    viewCharges: string
    creditCardSetupHint: string
    heroLabel: string
    heroBorrowedTotal: (x: string) => string
    heroDebtFree: string
    heroNext: string
    heroMonth: string
    heroMonthHint: string
    heroDebtFreeBy: string
    heroDebtFreeSince: string
    heroOnSchedule: string
    heroWithoutPlan: (n: number) => string
    heroFirstWinLands: string
    heroKeepItUp: string
    heroClearedPct: (pct: number) => string
    heroPaidOfTotal: (paid: string, total: string) => string
    heroSetPlan: string
    heroNothingDue: string
    heroNothingPaid: string
    heroCompletedPill: string
    heroNoDebtsCleared: string
    heroFirstWin: string
    tabBorrow: string
    tabCards: string
    tabInstallments: string
    sectionBorrowed: string
    sectionCards: string
    sectionInstallments: string
    newDebt: string
    newCard: string
    newInstallment: string
    emptyNoneTitle: string
    emptyNoneBody: string
    emptyAddDebt: string
    emptyClearedTitle: string
    emptyClearedBody: string
    statDebtsCleared: string
    statTotalPaidOff: string
    emptyFamilyBorrow: string
    emptyFamilyCard: string
    emptyFamilyInstallment: string
    addCardCta: string
    addInstallmentCta: string
    actionEdit: string
    deleteConfirmTitle: string
    deleteConfirmBody: string
    editDebtAria: string
    deleteDebtLabel: string
    deleteDebtBody: string
    editCardAria: string
    deleteCardLabel: string
    editPlanAria: string
    deletePlanLabel: string
    deletePlanBody: string
    iOwe: string
    owedToMe: string
    leftSuffix: string
    owedToYouSuffix: string
    paidOfTotal: (paid: string, total: string) => string
    onTrack: string
    behind: string
    payPerson: (name: string) => string
    logReceiptFrom: (name: string) => string
    cardSuffixDebt: string
    outstandingShort: string
    usedPct: (p: number) => string
    overByAmt: (x: string) => string
    freeAmt: (x: string) => string
    dueOn: (d: string) => string
    dueShort: string
    daysLeftShort: (n: number) => string
    allDueLabel: string
    inclAmt: (x: string) => string
    afterLabel: string
    chargesBtn: string
    cardTag: (last4: string) => string
    outstandingPaidOf: (paid: number, count: number) => string
    installmentsLeft: (n: number, per: string) => string
    nextCycle: string
    overdue: string
    payNextAmt: (amt: string, cur: string) => string
    assignTitle: string
    assignSub: (amt: string, method: string, date: string) => string
    assignBtn: string
    notNow: string
    paymentFallback: string
    installmentFallback: string
    vaultTitle: string
    vaultSummary: (n: number, sum: string, base: string) => string
    vaultEmpty: string
    vaultFooter: string
    tagBorrow: string
    tagCard: string
    tagInstallment: string
    clearedTag: (family: string) => string
    originalLabel: string
    clearedMonth: (m: string) => string
    hide: string
    historyLabel: string
    closeLabel: string
    closeHistory: string
    vaultOriginalLine: (x: string, cur: string, month: string) => string
    chooseProvider: string
    whichCardTitle: string
    customProviderTitle: string
    backLabel: string
    searchProvider: string
    customLabel: string
    providerNamePh: string
    useName: (name: string) => string
    pickCardHint: string
    addCardHint: string
    addCreditCardBtn: string
    editCreditCardTitle: string
    chargesTitle: string
    chargesSub: string
    chargesChip: (name: string) => string
    noCharges: string
    famBorrowSub: string
    famCardTitle: string
    famCardSub: string
    famInstallmentSub: string
    feedTitle: string
    feedAll: string
    feedBorrow: string
    feedCard: string
    feedPlan: string
    feedPaid: string
    feedDeleted: string
    fOwedToYou: string
    fYouOwe: string
    fPayLine: (label: string, amt: string, cur: string) => string
    fAmount: string
    fDate: string
    fNextDue: string
    fPaymentMethod: string
    fReceivedInto: string
    fPayTitle: string
    fReceiveTitle: string
    fPayCta: (amt: string, cur: string) => string
    fReceiveCta: (amt: string, cur: string) => string
    fSchedulePay: string
    fScheduleReceive: string
    fRecurring: string
    fRecurringHint: string
    fNotes: string
    fOptionalNote: string
    fDirection: string
    fPerson: string
    fPersonPh: string
    fWhatFor: string
    fWhatForPh: string
    fGoldBacked: string
    fGoldHint: string
    fKarat: string
    fGrams: string
    fGramsPh: string
    fGoldValue: (v: string, price: string) => string
    fReceivedVia: string
    fGivenVia: string
    fPrincipalLeft: (account: string) => string
    fPrincipalArrived: (account: string) => string
    fPrincipalYes: string
    fPrincipalNo: string
    fPrincipalOutHint: (account: string) => string
    fPrincipalInHint: (account: string) => string
    fPrincipalNoHint: (account: string) => string
    fPrincipalMatchOut: (date: string) => string
    fPrincipalMatchIn: (date: string) => string
    fPrincipalMatchOutHint: (account: string) => string
    fPrincipalMatchInHint: (account: string) => string
    fPayoffGoal: string
    fPayoffGoalHint: string
    fMonthly: string
    fWeekly: string
    fQuarterly: string
    fPerWeek: string
    fPerMonth: string
    fPerQuarter: string
    fAnnually: string
    fPerYear: string
    fDuration: string
    fUnitMonths: string
    fUnitYears: string
    fPaymentsCount: (n: number) => string
    fOwedGoalNote: string
    goalSummary: (per: string, freq: 'weekly' | 'monthly' | 'quarterly' | 'annually', until: string) => string
    fYoudPay: (amt: string, cur: string, period: string) => string
    fStrainHeavy: (pct: number) => string
    fStrainOk: string
    fProvider: string
    fItem: string
    fItemPh: string
    fTotalAmount: string
    fStartDate: string
    fCount: string
    fFrequency: string
    fApprox: (amt: string, cur: string, period: string) => string
    fNoInterest: string
    fModeAria: string
    fModeTotal: string
    fModeInstallment: string
    fPerPayment: string
    fPlanLength: string
    fMonths: string
    fYears: string
    fTotalApprox: (amt: string, cur: string) => string
  }

  addDebt: {
    tabNew: string
    tabPayment: string
    titleNew: string
    titlePayment: string
    titlePayDebt: string
    labelName: string
    placeholderName: string
    labelPerson: string
    placeholderPerson: string
    labelDescription: string
    placeholderDescription: string
    labelGold: string
    labelTotalGrams: string
    labelTotalAmount: string
    placeholderAmount: string
    labelCurrency: string
    labelGoldPurity: string
    labelNotes: string
    buttonSubmit: string
    buttonSubmitCreditCard: string
    debtTypeLabel: string
    debtTypePersonal: string
    debtTypeInstallment: string
    debtTypeGeneral: string
    debtTypeCreditCard: string
    placeholderCardName: string
    creditLimitLabel: string
    currentOutstandingLabel: string
    currentOutstandingHint: string
    paymentDueDayLabel: string
    gracePeriodLabel: string
    gracePeriodDays: string
    minPaymentLabel: string
    installmentProviderLabel: string
    providerCreditCard: string
    providerTabby: string
    providerTamara: string
    providerOther: string
    whichCreditCard: string
    whichCreditCardPlaceholder: string
    last4Label: string
    last4Placeholder: string
    labelRelationship: string
    labelDirection: string
    directionIOwe: string
    directionTheyOwe: string
    labelItemName: string
    labelInstallments: string
    labelInstallmentFreq: string
    labelStartDate: string
    labelInterestFree: string
    labelCreditor: string
    freqWeekly: string
    freqMonthly: string
    freqQuarterly: string
    freqAnnually: string
    goalTrigger: string
    goalChipRemoveAria: string
    goalSheetTitle: string
    goalClearBy: string
    goalPaying: string
    goalYouNeed: string
    goalFreqWeekly: string
    goalFreqMonthly: string
    goalFreqQuarterly: string
    goalFreqAnnually: string
    goalSuffixWeekly: string
    goalSuffixMonthly: string
    goalSuffixQuarterly: string
    goalSuffixAnnually: string
    goalPaymentsCount: (n: number) => string
    goalRemindCheckbox: string
    goalSetButton: string
    goalIncomeWarning: (pct: string) => string
    receivedViaLabel: string
    receivedViaCash: string
    receivedViaBank: string
    receivedViaCard: string
    receivedViaCrypto: string
    receivedViaGold: string
    receivedViaOther: string
  }

  addDebtPayment: {
    allCleared: string
    labelBalance: string
    labelDebt: string
    backDebtList: string
    paymentModeOneTime: string
    paymentModeRecurring: string
    labelRecurringFrequency: string
    labelDate: string
    labelAmountPaid: string
    placeholderAmount: string
    labelPaymentCurrency: string
    optionGoldGrams: string
    labelPaidVia: string
    labelNotes: string
    buttonSubmit: string
  }

  recurringDebt: {
    sheetTitle: string
    sheetDescription: string
    emptyNoBalances: string
    labelBalance: string
    labelAmount: string
    placeholderAmount: string
    labelFrequency: string
    labelNextDue: string
    pastDueHint: string
    labelPaidVia: string
    labelActive: string
    labelNotes: string
    buttonSubmit: string
  }

  insights: {
    heroLabel: string
    heroUnit: (currency: string) => string
    heroNote: (days: number) => string
    heroTight: (days: number) => string
    heroNone: string
    heroNoIncome: string
    heroBasis: (days: number) => string
    previewTitle: string
    previewExample: string
    previewItems: string[]
    lockSheet: { title: string; body: string; cta: string; later: string }
    newBadge: string
    reminderTitle: string
    reminderBody: string
    share: { button: string; title: string; spent: (pct: number | null, up: boolean) => string; kept: (share: number, positive: boolean) => string; top: (name: string) => string; purchases: (n: number) => string; foot: string }
    heroLearning: (days: number) => string
    cellSpent: string
    cellPace: string
    cellLasts: string
    cellLastsAfter: string
    lastsEmpty: string
    learningTitle: string
    learningBody: (days: number) => string
    feedTitle: string
    areasTitle: string
    detailsTitle: string
    askBuddgy: string
    unlock: string
    moreWaiting: (n: number) => string
    moreBody: string
    seePro: string
    proChip: string
    rangeLocked: string
    whatIf: {
      title: string
      ahead: string
      extra: (amount: string) => string
      debtFree: string
      same: string
      sooner: (months: number) => string
      months: (n: number) => string
      none: string
    }
    recap: {
      title: string
      none: string
      spent: { label: string; line: (pct: number | null, up: boolean) => string }
      top: { label: string; line: (name: string) => string }
      biggest: { label: string; line: (description: string) => string }
      kept: { label: (positive: boolean) => string; line: (share: number) => string }
      count: { label: string; line: (perDay: string) => string }
      locked: string
    }
    explain: { title: string; sub: string; seed: string }
    areas: Record<'spending' | 'income' | 'budget' | 'bills' | 'debts' | 'wealth' | 'goals' | 'how', { title: string; sub: string }>
    kinds: Record<import('@/lib/insights/types').InsightKind, {
      tag: string
      headline: (p: Record<string, number | string>) => string
      why: (p: Record<string, number | string>) => string
      seed: (p: Record<string, number | string>) => string
    }>
  }
  reports: {
    pageTitle: string
    summaryHeading: (start: string, end: string) => string
    kpiTotalIn: string
    kpiTotalInHint: string
    kpiSentHome: string
    kpiTotalOut: string
    kpiNetSaved: string
    kpiTotalInExpected: string
    kpiReceivedSoFar: (amount: string) => string
    kpiNetCashFlow: string
    summaryCopied: string
    summaryCopyFailed: string
    kpiBiggestPurchase: string
    kpiGoToPayment: string
    timesUsed: (n: number) => string
    downloadData: string
    copySummary: string
    howYouPay: string
    useSingular: string
    usePlural: string
    expenseFilterHeading: string
    rangeThisMonth: string
    rangeLastMonth: string
    rangeLast3Months: string
    rangeLast6Months: string
    rangeThisYear: string
    expenseFilterAll: string
    expenseFilterDebtOnly: string
    expenseFilterExcludeDebt: string
    spendingPaceTitle: string
    avgDailySpend: string
    projectedTotal: string
    categoriesToWatch: string
    paceOnTrack: string
    paceWarning: string
    paceOver: string
    suggestedDailyLabel: string
    savingsSectionTitle: string
    savingsDeposits: string
    savingsWithdrawals: string
    savingsNet: string
    moneyFlowHint: string
    netWorthTitle: string
    netWorthHint: string
    netWorthHintAccounts: string
    netWorthGoldIncomplete: string
    chart: {
      monthTitle: string
      monthHint: string
      monthEmpty: string
      moneyIn: string
      received: string
      moneyOut: string
      saved: string
      pieTitle: string
      pieEmpty: string
      other: string
      monthColumn: string
      categoryColumn: string
      amountColumn: string
      monthSummary: (months: number) => string
      pieSummary: (slices: number, top: string) => string
    }
    csv: {
      date: string
      description: string
      category: string
      amount: string
      currency: string
      baseAmount: string
      counted: string
      yes: string
      no: string
      savingsLedger: string
      account: string
      type: string
      notes: string
    }
  }

  landing: {
    heroTitle: string
    heroSubtitle: string
    feature1: string
    feature2: string
    feature3: string
    ctaSignIn: string
    ctaSignUp: string
  }

  settings: {
    /** SMS account-detection banner (was hardcoded English). */
    accountDetected: string
    createPaymentMethod: string
    linkToExisting: string
    linkCta: string
    unsavedTitle: string
    unsavedBody: string
    pageTitle: string
    pageSubtitle: string
    footer: string
    securityTitle: string
    twoFaToggle: string
    twoFaToggleHint: string
    twoFaFooter: string

    biometricUseFace: string
    biometricUseFingerprint: string
    biometricHint: string
    biometricConflict: string
    biometricOwnedByOther: string
    biometricEnabledFor: (email: string) => string
    biometricConfirmReason: string
    appLockTitle: string
    appLockHint: string

    accountTitle: string
    accountSignedIn: (email: string) => string
    accountSignOut: string

    currencyTitle: string
    mainCurrencyLabel: string
    mainCurrencyHint: string
    secondaryToggle: string
    secondaryHint: string
    secondaryCurrencyLabel: string
    secondaryNone: string
    onlyMyCurrencies: string
    onlyMyCurrenciesDesc: string
    liveRates: string
    ratesRefreshed: string
    ratesNotRefreshed: string
    goldLabel: string
    currencyConverterTitle: string
    currencyConverterNoRate: string
    goldPriceUnavailable: string
    goldPriceDelayed: string
    ratesAttribution: string
    showMeAround: string
    showMeAroundDesc: string

    pageLinksIncomeTitle: string
    pageLinksIncomeDesc: string
    pageLinksIncomeLink: string
    pageLinksSavingsTitle: string
    pageLinksSavingsDesc: string
    pageLinksSavingsLink: string

    paymentMethodsTitle: string
    paymentMethodsAdd: string
    paymentMethodsRemoveConfirm: string

    aiTitle: string
    aiToggle: string
    aiToggleHint: string
    aiConnection: string
    aiConnectionSub: string
    aiReady: string
    aiNotSetUp: string
    aiModel: string
    aiFooter1: string
    aiFooter2: string

    dataTitle: string
    dataIntro: string
    dataDeviceOnlyNote: string
    dataExportExpenses: string
    dataExportExpensesHint: string
    dataDownload: string
    dataRestore: string
    dataResetWarning: string
    dataConfirmReset: string
    dataCancelReset: string

    lookFeelTitle: string
    themeLabel: string
    themeDark: string
    themeLight: string
    themeSystem: string
    themeNameMidnight: string
    themeNameBright: string
    themeNamePaper: string
    themeNameMinimal: string
    themePickerHint: string
    showCents: string
    desktopApp: string
    appInstalled: string
    installDesktop: string
    /** Shown when Chrome has not fired install yet (engagement / HTTPS). */
    installAndroidHint: string
    /** Desktop browsers without install support. */
    installUnavailableBrowser: string

    languageLabel: string
    languageEn: string
    languageAr: string

    adminTitle: string
    adminSubtitle: string
    adminLink: string

    importSuccess: string
    importError: string
    importConfirmTitle: string
    importConfirmBody: string
    importConfirmLabel: string

    hub: {
      sectionAccount: string
      sectionPreferences: string
      sectionDataTracking: string
      sectionMore: string
      sectionLegal: string
      profile: string
      profileSubtitle: string
      account: string
      accountSubtitle: string
      display: string
      displaySubtitle: string
      currency: string
      currencySubtitle: string
      sms: string
      smsSubtitle: string
      data: string
      dataSubtitle: string
      goals: string
      goalsSubtitle: string
      subscriptions: string
      subscriptionsSubtitle: string
      terms: string
      privacy: string
      feedback: string
      feedbackSubtitle: string
    }
    feedback: {
      typeBug: string
      typeFeature: string
      labelTitle: string
      placeholderTitle: string
      labelDescription: string
      placeholderDescription: string
      submit: string
      submitting: string
      submitFailed: string
      successTitle: string
      successBody: string
    }
  }

  profile: {
    pageTitle: string
    editProfile: string
    changeAvatar: string
    labelName: string
    placeholderName: string
    labelEmail: string
    labelEmailAccount: string
    labelPhone: string
    placeholderPhone: string
    labelCountry: string
    placeholderCountry: string
    placeholderCountrySelect: string
    labelCity: string
    placeholderCity: string
    labelGender: string
    genderUnset: string
    genderMale: string
    genderFemale: string
    genderPreferNot: string
    /** Friendly copy when a read-only field has no value (e.g. country / city). */
    readOnlyFieldEmptyHint: string
    emptyField: string
    displayNameFallback: string
    discard: string
    saveChanges: string

    budgetTitle: string
    budgetEditLink: string
    budgetModeFixed: string
    budgetModePercent: string
    budgetRecurringIncome: (currency: string) => string
    budgetMonthStarts: string
    budgetSave: string

    setupStepIncome: string
    setupStepBudget: string
    setupStepPayment: string
    setupStepExpense: string
    setupStepSavings: string
    setupMsg0: string
    setupMsg1: string
    setupMsg3: string
    setupMsg5: string
    doIt: string

    accountTitle: string
    accountEmail: string
    accountMemberSince: string
    changePassword: string

    avatarModalTitle: string
    avatarTabAvatars: string
    avatarTabPhoto: string
    avatarGroupAll: string
    avatarGroupCrew: string
    avatarGroupPeople: string
    avatarGroupHeadwear: string
    avatarGroupToon: string
    avatarGroupExplorer: string
    avatarGroupEars: string
    avatarGroupEmoji: string
    avatarBackground: string
    avatarUseAvatar: string
    avatarUseThis: string
    avatarTakePhoto: string
    avatarTakePhotoHint: string
    avatarChoosePhoto: string
    avatarChoosePhotoHint: string
    avatarResizeHint: string
    avatarFrameTitle: string
    avatarFrameHint: string
    avatarZoomIn: string
    avatarZoomOut: string
    avatarChooseAgain: string
    avatarProcessing: string
    avatarRemove: string
    avatarRemoveHint: string
    avatarCameraBlockedTitle: string
    avatarCameraBlockedBody: string
    avatarTooBigTitle: string
    avatarTooBigBody: string
    avatarBadTypeTitle: string
    avatarBadTypeBody: string
    avatarFailedTitle: string
    avatarFailedBody: string
    avatarChooseAnother: string
    avatarUseAvatarInstead: string

    onboardingTitle: string
    onboardingDoneBody: string
    onboardingProgressBody: string
    onboardingContinue: string
    onboardingSignInHint: string
    onboardingPctComplete: (pct: number) => string
    setupTitle: string
    setupComplete: string
    deleteAccountTitle: string
    deleteAccountBody: string
    deleteAccountButton: string
    deleteAccountConfirmTitle: string
    deleteAccountConfirmBody: string
    deleteAccountConfirmPrompt: string
    deleteAccountConfirmWord: string
    deleteAccountReauthPrompt: string
    deleteAccountReauthSignIn: string
    deleteAccountConfirmButton: string
    deleteAccountCancel: string
    deleteAccountInProgress: string
    deleteAccountError: string
    deleteAccountSuccessTitle: string
    deleteAccountSuccessBody: string
    deleteAccountSuccessButton: string

  }

  budgetPlanner: {
    categoriesTitle: string
    addPlan: string
    newPlanName: string
    addCategory: string
    deletePlan: string
    subcategories: string
    addSubcategory: string
    totalIncome: string
    totalPlanned: string
    projectedSavings: string
    projectedSavingsLine: (amount: string, savingsRatePercent: number) => string
    spentOfPlanned: (spent: string, planned: string) => string
    /** Short label on budget planner rows that are savings allocation, not spending. */
    savingsAllocationBadge: string
    aiEvalTitle: string
    aiEvalLoading: string
    aiEvalError: string
    aiEvalStatusGood: string
    aiEvalStatusNeedsAdjustment: string
    aiEvalStatusUnrealistic: string
    aiEvalTipGood: string
    aiEvalTipTight: string
    aiEvalTipUnrealistic: string
    aiEvalExpandAria: string
    aiEvalSuggestionLabel: string
    aiChatTitle: string
    aiChatPlaceholder: string
    aiSend: string
    applySuggestion: string
    applied: string
    noPlansHint: string
    defaultPlanName: string
    newCategoryName: string
    iconPlaceholder: string
    amount: string
    delete: string
    expandCategory: string
    chooseCategoryTitle: string
    customCategoryOption: string
    addCustomCategory: string
    editCategoryName: string
    categoryNamePlaceholder: string
    subcategoryNamePlaceholder: string
    amountPlaceholder: string
    emojiPickerLabel: string
    categoriesEmptyTitle: string
    categoriesEmptyDesc: string
    categoryNameExample: string
    noPlansEmptyTitle: string
    noPlansEmptyDesc: string
    noPlansCreateFirst: string
    buddgyTagline: string
    buddgyBuilderOpening: string
    buddgyChatSubtitle: string
    buddgyBuilderBadge: string
  }

  auth: {
    closeSignIn: string
    signInLabel: string
    signUpLabel: string
    loadingSignIn: string
    loadingSignUp: string
    submitSignIn: string
    submitSignUp: string
    footerNewHere: string
    footerAlreadyHave: string

    labelEmail: string
    placeholderEmail: string
    labelPassword: string
    placeholderPassword: string
    forgotPassword: string
    labelConfirm: string
    placeholderConfirm: string

    forgotTitle: string
    forgotSubtitle: string
    forgotLabelEmail: string
    forgotSendCode: string
    forgotBackToSignIn: string

    recoveryVerifyTitle: string
    recoveryCodeSent: (email: string) => string

    verifyTitle: string
    verifyCodeSent: (email: string) => string
    verifying: string
    verifyConfirm: string
    verifySendNew: string
    verifySendNewCooldown: (s: number) => string
    verifyDifferentEmail: string

    signInInstead: string
    sendNewCode: string

    errorNetwork: string
    errorRateLimit: string
    errorRateLimitWait: (seconds: number) => string
    errorBadPassword: string
    errorOtpExpired: string
    errorFallback: string
    errorEmailInvalid: string
    errorMissingPassword: string
    errorPasswordShort: string
    errorPasswordMismatch: string
    errorAccountExists: string
    errorPasswordWeakComposition: string
    errorSignUpGeneric: string
    errorEmailSendFailed: string
    errorEmailHookSlow: string
    errorSignInSlow: string
    errorOtpIncomplete: string
    passwordStrengthLabel: string
    passwordStrengthWeak: string
    passwordStrengthFair: string
    passwordStrengthGood: string
    passwordStrengthStrong: string
    passwordRuleLength: (n: number) => string
    passwordRuleLetter: string
    passwordRuleNumber: string
    twoFaVerifyTitle: string
    twoFaCodeSent: (email: string) => string
    emailAlreadyRegistered: string
    emailPendingVerification: string
    noAccountForEmail: string
    createAccountInstead: string
    resendCode: string
    continueWithGoogle: string
    continueWithApple: string
    orContinueWithEmail: string
    oauthUnavailable: string
    oauthFailed: string
    oauthCancelled: string
    oauthTapToCancel: string
    biometricSignInFace: string
    biometricSignInFingerprint: string
    oauthProviderDisabled: string
    sessionExpired: string
    signOutUnsentTitle: string
    signOutUnsentBody: string
    signOutAnyway: string
    signOutStay: string
    rememberMe: string
    emailCheckInFlight: string
    showPassword: string
    hidePassword: string
    // Morph form (email-first)
    morphTitle: string
    welcomeBack: string
    createAccountFor: (email: string) => string
    backToEmail: string
    continueAriaLabel: string
    pendingVerificationTitle: string
    pendingVerificationHelp: string
    pendingContinueCta: string
    pendingUseDifferentEmail: string
    srEnterPasswordFor: (email: string) => string
    srCreateAccountFor: (email: string) => string
    srFinishVerifying: string
  }

  resetPassword: {
    title: string
    subtitle: string
    labelNew: string
    placeholderNew: string
    labelConfirm: string
    placeholderConfirm: string
    errorMinLength: (min: number) => string
    errorMismatch: string
    errorUpdateFailed: string
    errorLinkExpired: string
    errorLinkExpiredTitle: string
    errorSamePassword: string
    errorWeakPassword: string
    requestNewLink: string
    buttonSubmit: string
    successSignInPrompt: string
    successSignedIn: string
  }

  notifications: {
    title: string
    markAllRead: string
    unreadLabel: string
    totalLabel: string
    emptyState: string
    emptyStateBody: string
    needsYouTab: string
    updatesTab: string
    tabsLabel: string
    mixedTitle: (count: number) => string
    heldLabel: (count: number) => string
    unplacedLabel: (count: number) => string
    moreKinds: (count: number) => string
    heldHint: string
    accountsLabel: (count: number) => string
    accountsHint: string
    needsYouCount: (count: number) => string
    budgetAlertTitle: (category: string) => string
    budgetAlertBodyOver: (pct: number, category: string) => string
    budgetAlertBodyUnder: (pct: number, category: string, remaining: number) => string
    debtReminderTitle: string
    debtReminderBody: (name: string) => string
    monthEndTitleLast: string
    monthEndTitleDays: (n: number) => string
    monthEndBodyLast: string
    monthEndBodyDays: (n: number) => string
    savingsNudgeTitle: string
    savingsNudgeBody: string
    savingsSkippedTitle: string
    savingsSkippedBody: (amount: string, pocket: string) => string
    recurringDueBody: (name: string, amount: number, currency: string) => string
    recurringTomorrowBody: (name: string, amount: number, currency: string) => string
    payBackTomorrowBody: (name: string) => string
    payBackDueBody: (name: string) => string
    payBackOverdueBody: (name: string, days: number) => string
    recurringConfirmPaid: string
    recurringSnooze: string
    /** Server-built copy for SMS-transaction OS push (localized per account). */
    push: {
      smsExpenseTitle: (amount: string, label: string | null) => string
      smsExpenseBody: (bank: string) => string
      smsIncomeTitle: (amount: string, label: string | null) => string
      smsIncomeBody: (bank: string) => string
      smsConfirmTitle: string
      smsConfirmBody: (amount: string, label: string | null) => string
      /** A credit from a sender that is not a known bank id: held, never booked from a tap. */
      smsSenderHeldTitle: (amount: string) => string
      smsSenderHeldBody: string
      /** Auto-added but the currency was assumed — tap to confirm/correct. */
      smsCurrencyConfirmTitle: (amount: string) => string
      smsCurrencyConfirmBody: (label: string | null) => string
      /** Non-spend movement (ATM / transfer / FX) — not counted as spending. */
      smsMovementTitle: (amount: string, label: string | null) => string
      smsMovementBody: (kindLabel: string) => string
      /** Credit-card payoff. */
      smsCcPayoffTitle: (amount: string) => string
      smsCcPayoffBody: (bank: string) => string
      /** Subscription-linked charge. */
      smsSubscriptionTitle: (amount: string, brand: string) => string
      smsSubscriptionBody: (month: string) => string
      /** Salary matched to declared income (no duplicate added). */
      smsSalaryTitle: (amount: string) => string
      smsSalaryBody: string
      smsSalaryDiffersBody: string
    }
  }

  /** Copy for notifications the server writes outside the cron evaluators (carry, devices, support). */
  serverNotifications: {
    carryTitle: string
    carryBody: (amount: string, currency: string) => string
    causeRemoved: string
    causeStale: (days: number) => string
    deviceNoneTitle: string
    deviceNoneBody: (cause: string) => string
    deviceMainTitle: (name: string) => string
    deviceMainBody: (cause: string) => string
    deviceJoinedTitle: string
    deviceJoinedBody: (name: string) => string
    supportResolvedTitle: (subject: string) => string
    supportResolvedBody: (number: number) => string
  }

  modals: {
    fabTitle: string
    fabVoiceExpense: string
    fabScanReceipt: string
    fabLongPressTip: string
    fabTileVoice: string
    fabTileScan: string
    fabTileExpense: string
    fabTileIncome: string
    fabTileDebt: string
    fabTileWealth: string
    fabLogPurchase: string
    fabAddIncome: string
    fabAddPayment: string
    fabTrackDebt: string
    fabAskAi: string
    fabRequireAuth: string
    fabRequireAuthAi: string
    sheetUnavailableOffline: string
    requireAuthBudgetSetup: string
    addPaymentTitle: string
    addPaymentLabelName: string
    addPaymentPlaceholderName: string
    addPaymentLabelType: string
    addPaymentLabelCurrency: string
    addPaymentLabelColor: string
    addPaymentLabelDefault: string
    addPaymentSubmit: string
  }

  ai: {
    headerTitle: string
    headerSubtitle: string
    composerPlaceholder: string
    sendMessage: string
    confirmAdd: string
    confirmEdit: string
    multiIntentHint: string
    confirmedLabel: string
    systemResting: string
    guardSignIn: string
    categoryLabel: string
    balancePaymentTo: string
    balanceExpenseNote: string
    percentOfIncome: string
  }

  buddgy: {
    greetingMorning: (name: string) => string
    greetingAfternoon: (name: string) => string
    greetingEvening: (name: string) => string
    greetingSub: string
    thinking: string
    chipOverCategory: (category: string) => string
    chipWillIMakeIt: string
    chipDailyAllowance: string
    chipWhereMoneyWent: string
    chipDebtOrder: string
    chipSavingsPlan: string
    chipEmergencyFund: string
    chipSplitSalary: string
    chipBuildBudget: string
    chipMonthSummary: string
    nudgeOverCategory: (category: string, pct: number) => string
    nudgePaceOver: string
    nudgeOnTrack: (amount: string) => string
    nudgeExpenses: string
    nudgeDebts: string
    nudgeSavings: string
    nudgeGoals: string
    nudgeIncome: string
    nudgeReports: string
    nudgeDismiss: string
    listening: string
    settingsTitle: string
    settingsSubtitle: string
    tipsTitle: string
    tipsHint: string
    remembered: (note: string) => string
    memoriesTitle: string
    memoriesHint: string
    memoriesEmpty: string
    learningTitle: string
    learningHint: string
    memorySource: { budget: string; chat: string; settings: string }
    forget: string
  }

  pwa: {
    updateTitle: string
    updateSubtitle: string
    updateNotNow: string
    updateRefresh: string
    installTitle: string
    installSubtitle: string
    installButton: string
    installApp: string
    iosDialogTitle: string
    iosDialogDesc: string
    iosStep1: string
    iosStep2: string
    iosStep3: string
    iosStep4: string
  }

  onboarding: {
    lifestyleTitle: string
    lifestyleSubtitle: string
    lifestyleLabelFood: string
    lifestyleFoodEveryday: string
    lifestyleFoodMostdays: string
    lifestyleFoodSometimes: string
    lifestyleFoodRarely: string
    lifestyleLabelTransport: string
    lifestyleTransportPublic: string
    lifestyleTransportCar: string
    lifestyleTransportTaxi: string
    lifestyleTransportWalk: string
    lifestyleLabelTier: string
    lifestyleTierMinimal: string
    lifestyleTierBalanced: string
    lifestyleTierComfortable: string
    lifestyleSave: string
    householdTitle: string
    householdSubtitle: string
    householdLabelSize: string
    householdSolo: string
    householdCouple: string
    householdFamily: string
    householdLabelRent: string
    householdRentPlaceholder: string
    householdUtilitiesIncluded: string
    householdSave: string
  }


  budgetPreview: {
    pageTitle: string
    pageSubtitle: string
    sectionIncome: string
    sectionFixed: string
    sectionBudget: string
    sectionProjectedSavings: string
    fixedEmpty: string
    editPlan: string
    doneEditing: string
    regenerate: string
    regenerateHide: string
    regeneratePrompt: string
    regeneratePlaceholder: string
    regenerateSubmit: string
    regenerateCancel: string
    regenerating: string
    looksGood: string
    applying: string
    sourceAi: string
    sourcePreset: string
    feedbackSaveFailed: string
    aiFailed: string
    statedSavingsTarget: (amount: string) => string
  }

  categories: Record<string, string>

  paymentMethodTypes: {
    cash: string
    bank_account: string
    debit_card: string
    credit_card: string
    prepaid_card: string
    wallet: string
    bnpl: string
    other: string
  }

  /** Payment methods v4 wallet + setup sheet. */
  paymentMethods: {
    title: string
    addMethod: string
    default: string
    edit: string
    delete: string
    setDefault: string
    addTitle: string
    editTitle: string
    newMethod: string
    cardStyle: string
    styleMetal: string
    styleBank: string
    cardTheme: string
    themeNames: Record<CardThemeKey, string>
    popularOptions: string
    searchAll: string
    type: string
    identifier: string
    optional: string
    fourDigits: string
    alsoRecognised: string
    removeNumber: (digits: string) => string
    label: string
    none: string
    last4Help: string
    tagPlaceholder: string
    labelKeepsDigits: string
    ccLimit: string
    ccOutstanding: string
    ccStatementDay: string
    ccGraceDays: string
    currency: string
    setDefaultSub: string
    saveMethod: string
    linkedAccount: string
    linkedNone: string
    relinkTitle: string
    relinkBody: string
    unlinkBody: string
    /** Deleting one card: its history stays; a used card closes instead of disappearing. */
    deleteCardBody: string
    /** Appended when the card owes money: its debt goes with it. {amount} is the owed figure. */
    deleteCardOwedNote: string
    /** `{amount}`: the credit on the card, written off with it. */
    deleteCardCreditNote: string
    relinkConfirm: string
    chooseProvider: string
    searchProviderPlaceholder: string
    allProviders: string
    addCustom: string
    addCustomNamed: string
    noMatchNamed: string
    noMatchHint: string
    noBankNamed: string
    addNamed: string
    savedCount: string
    manageSubtitle: string
    selectCard: string
    selectHint: string
    addNewMethod: string
    provider: string
    providerPlaceholder: string
  }

  goldPurity: {
    k24: string
    k22: string
    k21: string
    k18: string
  }

  profileDropdown: {
    yourProfile: string
    budgetSetup: string
    settings: string
    goals: string
    subscriptions: string
  }

  subscriptions: {
    pageTitle: string
    addSubscription: string
    cancelled: string
    paused: string
    planChangeUpgrade: string
    planChangeDowngrade: string
    planChangeApply: string
    selectPlan: string
    confirmDeleteSubscription: string
    ui: SubscriptionsCopy
  }

  goals: {
    pageTitle: string
    addGoal: string
    editGoal: string
    /** Accessible name for the goal card disclosure toggle. */
    expand: string
    collapse: string
    emptyState: string
    emptyStateHint: string
    active: string
    achieved: string
    achievedSection: string
    paused: string
    targetAmount: string
    currentProgress: string
    monthlyContribution: string
    targetDate: string
    linkedAccounts: string
    linkedDebts: string
    monthsRemaining: string
    achievedOn: string
    seeAll: string
    dashboardEmpty: string
    profileSummaryLine: (active: number, achieved: number) => string
    nextMilestone: string
    manage: string
    category: string
    goalName: string
    currency: string
    monthlyLimit: string
    spendingCategory: string
    allSpending: string
    nextStep: string
    createAccountHint: string
    createAccountPlaceholder: string
    manualProgress: string
    manualProgressHint: string
    notes: string
    monthsOfExpenses: string
    debtRemaining: string
    thisMonth: string
    confirmDelete: string
    deleteGoal: string
    celebration: (name: string) => string
    split: {
      title: string
      sub: string
      keep: (amount: string) => string
      last3: string
      perMonth: (amount: string) => string
      total: (pct: number) => string
      noteOver: string
      noteFit: string
      save: string
      moveUp: string
      moveDown: string
      dragHandle: string
      priority: (n: number) => string
      chipsAria: string
    }
    debtPrompt: {
      title: (name: string) => string
      body: string
      confirm: string
      dismiss: string
    }
    notify: {
      milestoneTitle: (name: string, pct: number) => string
      milestoneBody: (name: string, pct: number, amount: string) => string
      achievedTitle: (name: string) => string
      achievedBody: (name: string, amount: string) => string
      behindTitle: (name: string) => string
      behindBody: (name: string, n: number, quarterly: boolean, moveTo: string | null, raise: string | null) => string
      progressLabel: string
      progressHint: string
      alertsLabel: string
      alertsHint: string
    }
    celebrate: {
      cheerTitle: (pct: number) => string
      cheerBody: (name: string, amount: string) => string
      keepGoing: string
      streakChip: (n: number) => string
      nextChip: (pct: number) => string
      kicker: string
      youDidIt: string
      summary: (name: string, months: number) => string
      statMonths: string
      statDeposits: string
      statStreak: string
      setNext: string
      share: string
      shareText: (name: string) => string
      moveToWealth: string
      close: string
    }
    detail: {
      more: string
      kindSave: string
      kindDebt: string
      kindLimit: string
      chipOnTrack: string
      chipBehind: string
      chipStarting: string
      chipPaused: string
      chipAchieved: string
      chipOver: string
      chipManual: string
      chipDebt: string
      nextCheckpoint: (pct: number, months: number | null) => string
      allDone: string
      coachTitle: (n: number, quarterly: boolean) => string
      coachShort: (amount: string, since: string) => string
      moveTitle: (date: string) => string
      moveSub: (amount: string, quarterly: boolean) => string
      moveCta: string
      keepTitle: (date: string) => string
      keepSub: (amount: string, pct: number | null, quarterly: boolean) => string
      keepCta: string
      planFinish: string
      planEachMonth: string
      planEachQuarter: string
      planManual: string
      planPocket: string
      planDebts: string
      noDebtLinked: string
      eachValue: (amount: string, pct: number | null) => string
      pocketValue: (name: string, balance: string) => string
      noPocket: string
      menuEdit: string
      menuPause: string
      menuResume: string
      menuAchieve: string
      menuDelete: string
      editTitle: string
      editSave: string
      finishTitle: string
      fundingTitle: string
      pocketTitle: string
      deleteTitle: (name: string) => string
      deleteBody: string
      deleteKeep: string
      deleteKeepSub: string
      deleteMove: string
      deleteMoveSub: string
      deleteConfirm: string
      noOtherPocket: string
      deleteNoPocket: string
      deleteMoveFailed: string
    }
    flow: {
      close: string
      chat: {
        title: string
        placeholder: string
        send: string
        cont: string
        amountMissing: string
        dateMissing: string
        failed: string
        retry: string
        skip: string
        paceLine: (amount: string, quarterly: boolean) => string
        ofTarget: (amount: string) => string
        greeting: string
      }
      advice: {
        emergency: (amount: string) => string
        use: string
        covered: string
      }
      status: {
        cost: string[]
        chat: string[]
        slow: string
      }
      back: string
      stepAria: (n: number, total: number) => string
      nextFund: string
      next: string
      start: string
      saveError: string
      s1: {
        title: string
        sub: string
        buddgyLine: string
        placeholder: string
        send: string
        reading: string
        parseFailed: string
        groupSave: string
        groupPay: string
        groupControl: string
        payDebt: string
        payCard: string
        limitMonthly: string
        limitCategory: string
      }
      s2: {
        title: string
        sub: string
        name: string
        targetDate: string
        monthsAway: (n: number) => string
        earlier: string
        later: string
        target: string
        askBuddgy: string
        save: string
        monthly: string
        quarterly: string
        alreadySaved: string
        whereIsMoney: string
        availableAmount: (amount: string) => string
        somewhereElse: string
        somewhereElseSub: string
        staysTip: (account: string) => string
        elsewhereTip: string
        optional: string
        summary: (amount: string, quarterly: boolean, date: string) => string
        limit: string
        appliesTo: string
        debts: string
        debtsTotal: string
        debtTracked: string
        noDebts: string
        linkLead: string
        linkSub: string
      }
      counselor: {
        zoneStretch: string
        zoneComfortable: string
        stretchTitle: string
        stretchBody: (date: string) => string
        comfortTitle: string
        comfortBody: string
        unknownTitle: string
        unknownBody: string
        paceAsked: string
        usuallyKeep: string
        useDate: (date: string) => string
        keepDate: (date: string) => string
        useTarget: (amount: string) => string
        keepTarget: string
        smallerTarget: (amount: string) => string
      }
      cost: {
        title: string
        sub: (category: string) => string
        bubble: string
        loading: string
        retry: string
        retryCta: string
        groundingLimited: string
        use: (amount: string) => string
      }
      s3: {
        title: string
        sub: (name: string) => string
        pillA: string
        pillB: string
        pillC: string
        pocketLead: string
        pocketName: (name: string) => string
        pocketTail: string
        share: string
        shareSub: string
        fixed: string
        fixedMonthly: string
        fixedQuarterly: string
        fixedAmount: string
        manual: string
        manualSub: string
        baseA: (amount: string) => string
        baseB: (amount: string) => string
        baseC: string
        resultA: (amount: string) => string
        resultB: (amount: string) => string
        resultC: string
        totalA: (pct: number, free: number) => string
        totalOver: (pct: number) => string
        totalC: string
        tipA: (date: string) => string
        tipB: (at: string, from: string, to: string, base: string) => string
        tipC: string
        tipFixed: (date: string) => string
        tipManual: string
        summaryShare: (amount: string, name: string) => string
        summaryNone: (name: string) => string
        sliderText: (pct: number, amount: string) => string
        perMonth: string
        perQuarter: string
      }
    }
    home: {
      viewLabel: string
      viewAll: string
      viewActive: string
      viewPaused: string
      titleAll: string
      titleActive: string
      titlePaused: string
      titleAchieved: string
      newGoal: string
      trophyAria: (n: number) => string
      pausedHelper: string
      resets: (date: string) => string
      pausedWas: (date: string) => string
      ofTarget: (target: string) => string
      statusOver: (amount: string) => string
      statusOverdue: string
      statusLeft: (amount: string) => string
      statusDue: (days: number) => string
      statusBehind: (n: number, quarterly: boolean) => string
      statusOneDeposit: string
      statusStreak: (n: number, quarterly: boolean) => string
      statusNext: (pct: number, toGo: string) => string
      statusPaused: string
      actionAdjust: string
      actionReview: string
      actionReplan: string
      actionAddMoney: string
      actionPay: string
      actionResume: string
      bannerBehind: (name: string, n: number, quarterly: boolean) => string
      bannerReplan: (name: string) => string
      dismiss: string
      addMoneyTitle: (name: string) => string
      addMoneyAmount: string
      addMoneyCta: string
      addLeft: (amount: string) => string
      addOver: (amount: string) => string
      addExact: string
      checkpointsAria: (pct: number, reached: number) => string
      insightMilestones: (n: number) => string
      insightYear: string
      insightNext: (name: string, pct: number, when: string) => string
      insightIn: (days: number) => string
    }
    achievedView: {
      goalsAchieved: string
      line: (amount: string) => string
      statMonths: string
      statEarly: string
      statCheckpoints: string
      yourWins: string
      onTime: (months: number) => string
      early: (months: number, early: number) => string
      closingTitle: (n: number) => string
      setGoal: string
    }
    empty: {
      headline: string
      body: string
      placeholder: string
      send: string
      momentsLabel: string
      moments: {
        emergency: { title: string; sub: string }
        vacation: { title: string; sub: string }
        car: { title: string; sub: string }
        home: { title: string; sub: string }
        education: { title: string; sub: string }
        other: { title: string; sub: string }
      }
      includesTitle: string
      includeCheckpoints: string
      includePace: string
      includePocket: string
      startScratch: string
    }
    categoryEmergencyFund: string
    categoryHouse: string
    categoryCar: string
    categoryVacation: string
    categoryEducation: string
    categoryWedding: string
    categoryPhoneDevice: string
    categoryFamilySupport: string
    categorySadaqahCharity: string
    categoryGift: string
    categoryInvestment: string
    categoryDebtFreedom: string
    categoryQualityOfLife: string
    categoryBusiness: string
    categorySpendingControl: string
    categoryRetirement: string
    categoryCustom: string
  }

  pendingCaptures: {
    chip: (count: number) => string
    waitingOffline: (count: number) => string
    failed: string
    voiceEmpty: string
    gaveUp: string
    dismiss: string
    buddgyOffline: string
  }

  pendingSms: {
    waiting: string
    generic: string
    more: (count: number) => string
  }

  smsReview: {
    chip: (count: number) => string
    title: string
    subtitle: string
    addTransaction: string
    confirmCurrencyBtn: (currency: string) => string
    confirmCurrencyHelp: string
    dismiss: string
    actionFailed: string
    confirmAndLink: string
    matchedTo: (date: string) => string
    arrivedLate: (n: number) => string
    newInstrument: (kind: 'card' | 'account' | 'wallet', last4: string) => string
    unverifiedSender: (sender: string) => string
    sheetTitle: (count: number) => string
    sheetSubtitle: string
    selectAllReady: string
    groupReady: (count: number) => string
    groupCheck: (count: number) => string
    groupUnverified: (count: number) => string
    heldAccountCap: string
    heldAiQuota: string
    heldUnverifiedReading: string
    heldNewSenderCredit: string
    heldDirection: string
    seeMessage: string
    hideMessage: string
    confirmN: (count: number) => string
    confirmLinkN: (count: number) => string
    retryN: (count: number) => string
    dontAddN: (count: number) => string
    keepAsIsN: (count: number) => string
    dismissN: (count: number) => string
    couldntSave: string
    confirmThisCredit: string
    notAddedToast: (count: number) => string
    offlineNote: string
    unverifiedLocked: string
    undoTooLate: string
  }

  smsSetup: {
    introTitle1: string
    introTitle2: string
    introBody: string
    heroBank: string
    heroNow: string
    heroSmsPre: string
    heroSmsMid: string
    heroSmsPost: string
    heroLogged: string
    heroLoggedPost: string
    heroLoggedDetail: string
    seeHow: string
    startSetup: string
    knowSteps: string
    turnOnAndroid: string
    later: string
    capShortcut: string
    capManual: string
    capAndroid: string
    howTitle: string
    howHeading: string
    howBody: string
    addShortcut: string
    /** *segments* render bold. */
    pingsTip: string
    setupTitle: string
    stepOf: (n: number, total: number) => string
    openShortcuts: string
    next: string
    finish: string
    back: string
    close: string
    steps: { title: string; body: string }[]
    doneTitle: string
    doneBody: string
    doneStatus: string
    gotIt: string
    /** One per walkthrough stop (guideStops.ts); *segments* render bold. */
    tips: Record<string, string>
  }
  smsTracking: {
    sectionTitle: string
    sectionSubtitle: string
    toggleLabel: string
    toggleHint: string
    statusConnected: (bank: string, time: string) => string
    statusNeverConnected: string
    pendingQueued: (count: number) => string
    iosCardTitle: string
    iosStatusWaiting: string
    iosStatusConnected: (time: string) => string
    iosStatusQuiet: (days: number) => string
    iosStepKeywordsTitle: string
    iosStepKeywordsDesc: string
    iosKeywordsYourCurrencies: string
    iosKeywordsCatchAlls: string
    iosKeywordsCatchAllsHint: string
    iosKeywordsPrivacy: string
    iosCopyKeywords: string
    iosCopiedKeywords: string
    iosStepOpenShortcutsTitle: string
    iosStepOpenShortcutsDesc: string
    iosOpenShortcutsButton: string
    iosStepAutomationTitle: string
    iosStepAutomationDesc: string
    iosStepActionTitle: string
    iosStepActionDesc: string
    iosRepeatPerCurrencyHint: string
    iosSetupPageTitle: string
    iosSetupDone: string
    androidCardTitle: string
    androidCardSubtitle: string
    androidApkTitle: string
    androidApkDesc: string
    androidApkButton: string
    androidApkStep1: string
    androidApkStep2: string
    androidManualTitle: string
    androidManualDesc: string
    androidWebhookLabel: string
    androidTokenLabel: string
    androidCopied: string
    supportedBanksTitle: string
    tokenRotateButton: string
    tokenRotateConfirm: string
    tokenRotateSuccess: string
    guide: {
      sceneSenderAny: string
      sceneWholeMessage: string
      brand: string
      introBadge: string
      introTitle1: string
      introTitle2: string
      introBody: string
      heroBankName: string
      heroNow: string
      heroSmsPre: string
      heroSmsAmount: string
      heroSmsPost: string
      heroLoggedLabel: string
      heroAutoLogged: string
      heroMerchant: string
      heroCategory: string
      heroMethod: string
      trust: string
      cta: string
      ctaCaption: string
      setupTitle: string
      stepOf: (n: number, total: number) => string
      openShortcuts: string
      addKeyword: string
      finish: string
      notConfirmed: string
      notConfirmedHint: string
      confirmed: string
      skipGuide: string
      skipConfirmTitle: string
      skipConfirmBody: string
      skipConfirmCta: string
      skipConfirmCancel: string
      copied: (word: string) => string
      kwChipsLabel: string
      openMessages: string
      testMessage: (keyword: string) => string
      doneMore: (keyword: string) => string
      copyTest: string
      testWaiting: string
      testConnected: string
      ariaClose: string
      ariaBack: string
      ariaPrev: string
      ariaNext: string
      ariaStep: (n: number) => string
      steps: { title: string; desc: string }[]
    }
  }

  flow: {
    segmentAria: string
    segAll: string
    segIn: string
    segOut: string
    leftToSpend: string
    spent: string
    spentFilters: (n: number) => string
    onTrack: string
    close: string
    over: string
    overBy: (x: string) => string
    of: (x: string) => string
    ofBudget: (x: string) => string
    perDay: (x: string) => string
    untilDate: (d: string) => string
    forDays: (n: number) => string
    averageSoFar: string
    transactions: string
    scaleSpent: (x: string) => string
    scaleLeft: (x: string) => string
    scaleOverBy: (x: string) => string
    categoryBudget: (cat: string, x: string) => string
    moneyIn: string
    moneyOut: string
    netWorth: string
    oneTime: string
    statSpent: string
    statLeft: string
    statBudget: string
    statOverBy: string
    statTransactions: string
    statPeriod: string
    setBudget: string
    dayN: (n: number) => string
    setBudgetHint: string
    noSingleBudget: string
    noCategoryBudget: (cat: string) => string
    statShareOfOut: string
    statAvgPerTx: string
    backToMonth: string
    emptySegmentInTitle: (month: string) => string
    emptySegmentInBody: string
    emptySegmentOutTitle: (month: string) => string
    emptySegmentOutBody: string
    addIncome: string
    addExpense: string
    viewAll: string
    noMatchIncome: string
    stickyLeft: (x: string) => string
    stickyOver: (x: string) => string
    railCategories: string
    railIncomeTypes: string
    overBudgetBy: string
    overBudget: string
    budgetUsedUp: string
    stickySpent: string
    cardsNotPaid: (amount: string) => string
    stickyResults: (n: number) => string
    filters: string
    filtersCount: (n: number) => string
    openFilters: string
    resultsWord: (n: number) => string
    removeFilter: (label: string) => string
    showOnly: (label: string) => string
    /** Chip that reveals own-account moves (ATM, transfers) hidden from the ledger; carries their count. */
    budgetAria: (label: string) => string
    chipBudgetedAria: (label: string, pct: number) => string
    chipUnassignedAria: (label: string, spent: string) => string
    chipUnassignedIdleAria: (label: string) => string
    emptyMonthTitle: (month: string) => string
    emptyMonthBody: string
    turnOnSms: string
    noMatchTitle: string
    noMatchNo: string
    noMatchSpending: string
    noMatchTransactions: string
    noMatchPaidWith: (m: string) => string
    noMatchBetween: (from: string, to: string) => string
    noMatchIn: (period: string) => string
    pending: string
    capturedOffline: string
    blockedNotCounted: string
    possiblePassThrough: string
    suggestedCategory: string
    passThrough: string
    returnedOn: (d: string) => string
    repaymentReceived: (person: string) => string
    repaymentNotIncome: string
    cardCreditBadge: string
    askBuddgy: string
  }

  paydays: {
    newTitle: string
    menuNew: string
    add: string
    backToFlow: string
    backToPaydays: string
    reorderAria: string
    dragHandle: string
    /** Slots: {month} {received} {expected} {currency}. */
    receivedLine: string
    oneTimeNote: string
    reorderHelp: string
    paidIntoNotSet: string
    arrivedLateShort: (n: number) => string
    dueOn: (d: string) => string
    emptyTitle: string
    emptyBody: string
    emptyCta: string
    starterSalary: string
    starterSalarySub: string
    starterRental: string
    starterRentalSub: string
    starterDividends: string
    starterDividendsSub: string
    detailEyebrow: string
    editAria: string
    expectedEachMonth: (cur: string) => string
    expectedEachPayday: (cur: string) => string
    lastPaydays: (n: number) => string
    paydayTitle: (d: string) => string
    /** Slots: {amount} {currency}. */
    untouchedBody: string
    /** Slots: {amount} {currency}. */
    dueBody: string
    /** Slots: {amount} {currency} {date}. */
    receivedBody: string
    missedBody: string
    linkOther: string
    history: string
    histOnTime: (d: string) => string
    histLate: (d: string, n: number) => string
    histMarkedMissed: (d: string) => string
    histNotReceived: string
    histOpen: (amount: string) => string
    histPartial: (amount: string, expected: string, d: string) => string
    bracketLate: string
    bracketMissed: string
    deleted: string
    confirmDeleteEntry: string
    pickCreditTitle: string
    pickCreditBody: string
    pickCreditEmpty: string
    pickCreditCta: string
  }

  prompts: {
    snooze: string
    snoozedUntil: (time: string) => string
    counter: (i: number, n: number) => string
    review: string
    linkIt: string
    keepSeparate: string
    passThroughTitle: (n: number) => string
    passThroughBody: (n: number, total: string) => string
    passThroughYes: string
    passThroughNo: string
    merchantCategoryTitle: (name: string) => string
    merchantCategoryBody: (n: number, total: string) => string
    merchantCategoryChoose: string
    merchantCategoryLater: string
    passThroughApplied: (n: number) => string
    passThroughReviewTitle: (n: number) => string
    passThroughReviewBody: (total: string) => string
    passThroughReviewKeep: string
    passThroughReviewSub: string
    passThroughCountIt: string
    passThroughCounted: string
    ownTransferAskTitle: string
    ownTransferAskBody: (detail: string) => string
    ownTransferYes: string
    ownTransferNo: string
    ownTransferSettledTitle: string
    ownTransferSettledBody: (detail: string) => string
    ownTransferOk: string
    ownTransferAccountTitle: (tail: string) => string
    ownTransferAccountBody: (detail: string) => string
    principalDupLentTitle: (amount: string, person: string) => string
    principalDupBorrowedTitle: (amount: string, person: string) => string
    principalDupBody: (detail: string, account: string) => string
    principalDupYes: string
    principalDupNo: string
    principalDupDone: string
    cardCredit: {
      title: string
      body: (detail: string) => string
      choose: string
      sheetTitle: string
      pick: string
      current: string
      close: string
      section: string
      waiting: string
      auto: string
      saved: string
      failed: string
      earlierBody: (n: number) => string
      earlierApply: string
      earlierKeep: string
      labels: Record<'card_payment' | 'refund' | 'cashback' | 'card_credit' | 'income' | 'person_repayment', string>
    }
    smsFlags: {
      badgeDuplicate: string
      badgeDate: string
      badgeRefund: string
      badgeKind: string
      badgeCash: string
      badgeCardLoad: string
      badgeWallet: string
      badgeTopup: string
      /** ui-1210 T-1: an SMS move out of a credit card into a bank or unknown account, booked as a cash advance. */
      badgeCashAdvance: string
      cashAdvanceTitle: string
      cashAdvanceBody: (amount: string) => string
      cashAdvanceEdit: string
      cashAdvanceKeep: string
      duplicateTitle: string
      duplicateBody: (detail: string) => string
      duplicateSamePhoneBody: (detail: string) => string
      duplicateRemove: string
      duplicateKeep: string
      duplicateRemoved: string
      dateTitle: string
      dateBody: (detail: string) => string
      dateFix: string
      dateRight: string
      kindTitle: string
      kindBody: (detail: string) => string
      kindTransfer: string
      kindSpending: string
      kindReview: string
      kindIncome: string
      kindMarkedTransfer: string
      refundTitle: string
      refundBody: (detail: string) => string
      refundChoose: string
      refundLeave: string
      cashTitle: string
      cashBody: (detail: string) => string
      cashOwn: string
      cashIncome: string
      cashDone: string
      cardLoadTitle: string
      cardLoadBody: (amount: string) => string
      cardLoadSpending: string
      cardLoadKeep: string
      cardLoadMarkedSpending: string
      walletTitle: string
      walletBody: (amount: string) => string
      walletOwn: string
      walletIncome: string
      walletDone: string
      topupTitle: string
      topupBody: (amount: string, title: string) => string
      topupUndo: string
      topupKeep: string
      topupUndone: string
      failed: string
      pickTitle: string
      pickSub: string
      pickEmpty: string
      pickClose: string
      pickDone: string
      pickRow: string
    }
    addCard: string
    addAccount: string
    addWallet: string
    linkExisting: string
    notMine: string
    lateTitle: (name: string, n: number) => string
    lateBody: (amount: string, date: string) => string
    matchBody: (amount: string, date: string, payday: string) => string
    acctBody: (n: number) => string
    subBody: (amount: string, day: number, n: number) => string
  }

  wealthSheets: {
    zakatPrompt: {
      title: string
      subNone: string
      subSilverOnly: string
      subBoth: string
      hadith: string
      hadithSource: string
      jurists: string
      silver: string
      gold: string
      nisabLine: (silver: string, gold: string) => string
      footer: string
    }
    zakat: {
      basis: string
      basisAria: string
      silver: string
      gold: string
      silverEstimate: string
      yearStart: string
      yearNotSet: string
      yearSet: string
      pickDate: string
      today: string
      startOfYear: string
      override: string
      overrideHint: string
      done: string
      markPaid: string
      markPaidTitle: string
      markPaidBody: (amount: string, unit: string) => string
      markPaidToast: string
      undo: string
    }
    ef: {
      title: string
      setupTitle: string
      editTitle: string
      subtitle: string
      secured: string
      building: string
      notSaved: string
      aboveTarget: (months: string) => string
      monthsOf: (covered: string, target: number) => string
      essentials: string
      target: string
      covered: string
      stillToSave: string
      edit: string
      addMoney: string
      monthsToCover: string
      monthsHint: string
      fewer: string
      more: string
      simpleMonthEyebrow: string
      simpleMonth: string
      simpleMonthSub: string
      ownFigure: string
      figureWins: string
      estimate: string
      estimating: string
      estimated: (amount: string, currency: string) => string
      estimateFailed: string
      groundingLimited: string
      needed: (n: number) => string
      neededSub: (per: string, n: number) => string
      coverBold: string
      coverRest: string
      setUp: string
      done: string
      rent: string
      food: string
      transport: string
      bills: string
      debtMinimums: string
    }
    money: {
      addTitle: string
      addSub: string
      withdrawTitle: string
      withdrawSub: string
      into: string
      from: string
      amount: string
      currency: string
      fromAccount: string
      toAccount: string
      staysIn: (account: string) => string
      /** Release sheet (LOGIC_SPEC §1): the money stays in the account and is never set aside again on its own. */
      releaseTitle: string
      releaseBody: (account: string) => string
      otherAccount: string
      heldSpendHint: (account: string) => string
      whereFrom: string
      thisMonth: string
      outside: string
      tipThisMonth: string
      tipOutside: string
      moveFailed: string
      overAvailable: (amount: string, account: string) => string
      noRateFrom: (account: string) => string
      transferFromTo: (from: string, to: string) => string
      needsAccount: (account: string) => string
      noAccountLeg: (currency: string) => string
      noAccountLegHint: string
      addAsNewMoney: string
      setAsideIn: (account: string) => string
      addCta: (amount: string, pocket: string) => string
      choosePocket: string
      searchPockets: string
      addPocket: string
      withdrawCta: (verb: string, amount: string, pocket: string) => string
      purpose: string
      spend: string
      spendSub: string
      logExpense: string
      logExpenseHint: string
      expenseCategory: string
      debt: string
      debtSub: string
      invest: string
      investSub: string
      income: string
      incomeSub: string
      move: string
      moveSub: string
      verbSpend: string
      verbPay: string
      verbInvest: string
      verbIncome: string
      verbMove: string
      whichDebt: string
      assetGold: string
      assetCrypto: string
      assetStocks: string
      pickDebt: string
      noDebts: string
      left: (n: string) => string
      whichAsset: string
      addToAsset: (name: string) => string
      addOneFirst: string
      moveTo: string
      note: string
      notePlaceholder: string
      today: string
      clearNote: string
      balance: (n: string, cur: string) => string
    }
  }

  setup: {
    title: string
    progress: (done: number, total: number) => string
    smsTitle: string
    accountsTitle: string
    accountsBody: string
    smsBody: string
    paydayTitle: string
    paydayBody: string
    budgetTitle: string
    budgetBody: string
    expenseTitle: string
    expenseBody: string
    chipAria: (pct: number) => string
    chipLabel: string
  }
  status: {
    offlinePending: (n: number) => string
    hiddenReturns: string
    hide: string
  }

  quickAdd: {
    title: string
    hintIncome: string
    hintExpense: string
    hintScan: string
    hintDebt: string
    hintWealth: string
    hintVoice: string
    hintSubscription: string
  }

  filters: {
    dateRange: string
    amountHelp: string
    paymentMethod: string
    category: string
    incomeType: string
  }

  ui: {
    select: {
      placeholder: string
      search: string
      empty: string
    }
    confirm: {
      confirm: string
      cancel: string
      destructiveConfirm: string
    }
    alert: {
      ok: string
    }
  }
  moneyFlows: {
    deletePaymentTitle: string
    deletePaymentBody: string
    deletePaymentReturnsMoney: string
    deletePaymentKeepsMoneyOut: string
    deletePaidExpenseTitle: string
    deletePaidExpenseBody: string
    paymentDeleted: string
    incomeDeleted: string
    undoPocketSpent: string
    markedPaid: string
    paidFailed: string
    currency: string
    ccOpeningBalance: string
    ccOpeningHint: string
    ccDueDay: string
    dayRange: string
    debtLocked: string
    incomeLocked: string
    splitNeedsFunding: string
    splitFirstDueInvalid: string
  }
  /** Plus subscription: paywall and Settings. Rendered only while the server's billing switch is on. */
  billing: {
    sectionTitle: string
    planFree: string
    planPlus: string
    statusLine: Record<'active' | 'trialing' | 'past_due' | 'canceled' | 'expired' | 'paused', string>
    trialEnds: (date: string) => string
    sparksLeft: (left: number, total: number) => string
    sparksRefill: (date: string) => string
    upgrade: string
    upgradeHint: string
    manage: string
    manageHint: string
    restore: string
    restoreHint: string
    restored: string
    restoreNothing: string
    paywallTitle: string
    paywallSubtitle: string
    perks: string[]
    annual: string
    monthly: string
    perYear: string
    perMonth: string
    monthlyEquivalent: (price: string) => string
    subscribe: string
    loading: string
    unavailable: string
    purchaseFailed: string
    confirming: string
    checkAgain: string
    notYet: string
    close: string
  }
  /** Screen-reader names for icon-only controls. Visible text lives in its own sections. */
  a11y: {
    closeNumberPad: string
    decimalPoint: string
    padAmount: string
    padCardLast4: string
    colour: (name: string) => string
    colourGroup: string
    otpCode: string
    skipToContent: string
    goToSlide: (n: number) => string
    filters: string
    manage: string
    darkMode: string
    cancelTranscription: string
    holdToRecord: string
    releaseToTranscribe: string
    removeItem: string
    removeNamed: (name: string) => string
    category: string
    previous: string
  }
}

export type Locale = 'en' | 'ar'
