# B. Screens and Buddgy audit (read-only, 2026-12-02)

Paths are repo-relative. No stable selector (`data-testid`, `id`, `data-tour`) exists on ANY add control; only settings rows carry `data-setting-id`. Tour anchors must be added (`data-tour`) or matched by `aria-label` (locale-dependent).

## Part 1. Shell and navigation

**Shell.** `AppShell.tsx` renders: `Sidebar` (lg+), `DesktopHeaderBar` (desktop header and mobile header), `<main id=MAIN_ID>` containing `PullToRefresh > AppViewRouter`, `BottomNav`, `ModalProvider` (all sheets + `AIChat` + `QuickAddFAB` + `AIChatBubble` orb), `OnboardingGate`, `AndroidBackHandler`, `EdgeSwipeBack`. Main padding: top `calc(var(--app-header-h)+safe-top)` (none on `/budget-history`, `/start`), bottom `calc(9rem + safe-bottom)` (clears tab bar 76 + orb 56 + gap).

**In-memory view router.** `AppViewRouter.tsx` `VIEW_MAP` maps path to statically imported page component (no fetch). Path state is `navStore` (`useNavPath()`); `navigate(href)` (`src/lib/navigation/navigate.ts`) does `history.pushState` + `setNavPath` for paths in `SHELL_PATHS` (`shellRoutes.ts`), else a full document load. Aliases: `/`,`/expenses`,`/income` -> FlowPage; `/savings`,`/investment` -> WealthPage; `/budget` renders budget-setup. `/start` = first-run journey takeover (bottom nav returns null).

| Route | Page |
|---|---|
| /flow | `src/app/(app)/flow/page.tsx` |
| /accounts | `.../accounts/page.tsx` |
| /paydays | `.../paydays/page.tsx` -> `features/income/PaydaysPage.tsx` |
| /wealth | `.../wealth/page.tsx` |
| /debts | `.../debts/page.tsx` |
| /goals | `.../goals/page.tsx` |
| /subscriptions | `.../subscriptions/page.tsx` |
| /reports (Insights) | `.../reports/page.tsx` |
| /budget-setup | `.../budget-setup/page.tsx` -> `features/budget/BudgetPlanPage.tsx` |
| /settings, /settings/ai, /settings/memory | `.../settings/**/page.tsx` |

**Bottom nav** (`BottomNav.tsx`, `lib/navigation/bottomNavConfig.ts`): `<nav aria-label="Main navigation" class="lg:hidden fixed bottom-0 start-0 end-0 z-50 bg-card border-t border-border safe-area-bottom">`, inner `mx-auto grid h-16 max-w-md grid-cols-5 items-center`. Tab = `flex h-16 min-w-14 flex-col items-center justify-center gap-1`; label `text-[0.65625rem]`; icon `size-6` strokeWidth 1.75. Active: `font-bold text-primary-ink`, icon `text-primary`; inactive: `font-medium text-text-muted`. Link has `aria-current="page"` when active.

| # | href | Label key | EN | AR | Icon |
|---|---|---|---|---|---|
| 1 | /flow | nav.flow | Flow | المعاملات | custom `FlowTabIcon` (banknote + in/out arrows, `components/icons/FlowTabIcon.tsx`) |
| 2 | /accounts | nav.accounts | Accounts | الحسابات | Lucide `Wallet` |
| 3 | FAB | nav.quickAdd (aria-label) | Quick add | إضافة سريعة | `Plus` size 26, stroke 2.25 |
| 4 | /wealth | nav.savings | Savings | المدخرات | `Coins` |
| 5 | /debts | nav.debts | Debts | الديون | `Landmark` |

Note the Wealth tab's label is "Savings". Active aliases (`BOTTOM_NAV_TAB_PATHS`): Flow lights on `/`,`/flow`,`/expenses`,`/income`; Wealth on `/wealth`,`/savings`,`/investment`. `/paydays`, `/goals`, `/subscriptions`, `/reports` light no tab.

**FAB:** `<button aria-label="Quick add" class="h-[54px] w-[54px] -mt-[26px] rounded-[18px] bg-primary text-on-primary shadow-[0_0_0_4px_var(--color-brand-card),var(--shadow-md)] active:scale-[0.92]">` (BottomNav.tsx:74-85). Tap = `setActiveModal('quickAdd')`; 600ms hold = voice expense. On lg a separate `QuickAddFAB.tsx` button sits bottom-right.

**Mobile header** (`DesktopHeaderBar.tsx`): `fixed top-0 z-40 min-h-[calc(var(--app-header-h)+safe-top)] bg-bg border-b border-border`, row `h-14 px-5 gap-2.5`: `BuddgetWordmark` height 24 (link to `/`), 1px divider, section title `text-sm font-semibold text-text-secondary` (from `sectionTitleNavKey`), then `ms-auto` `AuthNavButtons layout="mobile"` = Budget button + avatar/profile. `ownsHeader` paths (`/budget-history`, `/start`) hide it.

**Budget header button** (`BudgetHeaderButton.tsx`): 44px box (`size-11`) with `IconButton size-9 shape=round variant=tinted` (active on budget paths: `brand`), Lucide `SlidersHorizontal` size 18 stroke 1.75, `aria-label` = nav.budgetSetup (EN "Budget", AR "الميزانية"), `onClick navigate('/budget-setup')`. A 10px primary dot (`absolute end-1 top-1 size-2.5 rounded-full border-2 border-bg bg-primary`) shows when no live plan exists.

**Back handling.** `lib/navigation/backGuard.ts`: `registerBackGuard(fn): unregister`, LIFO; a guard returning true consumes the press. `goBack.ts`: order = guards, then `activeModal` close, then (android) history/`/` root press-again-to-exit toast, (ios) blocked while overlay locked, tab roots stay, history, else `/flow`. `AndroidBackHandler` (Capacitor `App` `backButton`) and `EdgeSwipeBack` (iOS) both call `goBack`. `ModalShell` registers a guard on open (`requestDismiss`).

**ModalShell** (`components/modals/ModalShell.tsx`): overlay `z-[100]` (override via `zIndexClassName`, e.g. `z-[110]` nested), `data-modal-backdrop`, `data-modal-layer`, panel `role=dialog aria-modal`. `behind` prop: sheet underneath a nested one animates to `pushedBack` (scale back, `transformOrigin: 50% 0%`), gets `inert` + `aria-hidden`. Only the topmost layer dismisses on back/backdrop. Global modals are `useSettingsStore.activeModal` (string id) + `setActiveModal`.

## Part 2. Destinations

Tokens abbreviated (`bg` = `var(--color-brand-bg)` etc). Completion = Zustand subscription (`useFinanceStore` unless noted); each add sheet closes itself after its store call.

### Quick add sheet (centre FAB)
`QuickAddFAB.tsx:48-70`, anchor-corner ModalShell. Title "Add" / "إضافة". Tiles (SelectableCard, no ids): Expense (Cash or card / مصروف) -> `addExpense` modal; Money in (Gift, refund, sale / دخل وارد) -> `addIncome`; Receipt / مسح إيصال -> ReceiptScanSheet; Pay debt / سداد دين -> pay-debt sheet; Savings / ادّخار -> `setWealthAddRequested(true)` + navigate `/wealth` (opens AddSavingsSheetV3); Card (No account needed / بطاقة) -> PaymentMethodSetupSheet. Each runs `requireAuth` first; sheet swap flickers `activeModal` through null.

### Flow (home, /flow)
- New user: `FlowSetupState` (`features/onboarding/FlowSetupState.tsx`, copy `lib/i18n/onboardingCopy.ts` flow en:223 ar:350), chosen by `selectFlowEmptyState` (`lib/flow/emptyState.ts`) when expenses and incomeEvents are empty.
- Resume branch (default): EN "Pick up where you left off" / AR "أكمل من حيث توقفت"; badge "Step n of N"; CTA "Continue setup" / "أكمل الإعداد" (calls journey `resume()` if journey record open); list "More to set up" / "المزيد للإعداد".
- Steps: accounts "Your accounts" (Bank, wallet and cash, so balances are real) / "حساباتك" -> `/accounts`; sms "Bank text capture" (native only) -> `/settings/sms`; payday "Income and payday" / "الدخل والراتب" -> `/paydays`; budget "Your budget" (About 2 minutes with Buddgy) / "ميزانيتك" -> `/budget-setup`; expense "Track your first expense" (Tap + any time) / "تتبّع أول مصروف" -> `quickAdd`.
- Ready branch (accounts + payday done): "Your first expense is the next step" / "أول مصروف هو الخطوة التالية"; "Log one now and watch this number move."; CTA "Add an expense" / "أضف مصروفًا" (`setActiveModal('addExpense')`).
- Hero with no budget (`useFlowBand` `noBudget`): "Set budget" / "حدّد ميزانية" -> `/budget-setup`.
- Source of truth for "done": `src/hooks/useSetupProgress.ts` (steps accounts, sms, payday, budget, expense). hasAccount = `paymentMethods.some(isSetUpAccount)`; hasPayday = `incomeSources.some(i=>i.isRecurring)`; hasBudget = live `budgetPlans` entry with a category amount > 0; hasTransaction = `expenses.length + incomeEvents.length > 0`. Also `features/setup/SetupChecklist.tsx`. A tour should reuse these ids.
- AddExpenseSheet (`modals/AddExpenseSheet.tsx` -> `features/expenses/ExpenseSheetForm.tsx`, `hooks/useAddExpenseSheet.ts`): date pill, amount hero `#ef-amount`, description `#ef-description`, Category (required), Paid with, note. CTA "Save expense" / "حفظ المصروف". Save = `addExpense`; completion `expenses.length`.
- AddIncomeForm (one-time): date, amount `#ai-amt`, name `#ai-name`, Type, Received in, Payday, note. CTA "Save income" / "حفظ الدخل". Save = `addIncomeEvent`; `incomeEvents.length`.
- Prompt-stack (`lib/store/usePromptStore.ts`, `useRegisterPrompts`): sources income, ownTransfer, smsFlags, principalDuplicate, merchantCategory, zakat-basis, usage-notices, plan-change, pwaUpdate; no onboarding/tour source (would need a `PROMPT_PRIORITY` entry).

### Accounts (/accounts)
- Empty state (`accounts/page.tsx:300`, `EmptyState variant=card size=page iconTone=brand`, Landmark icon). Title `accountsPage.emptyTitle`: "See what you can really spend" / "اعرف كم يمكنك إنفاقه فعلًا". Body: "Start with the account your salary lands in. buddget keeps it up to date from your bank messages." / "ابدأ بالحساب الذي ينزل فيه راتبك. يحدّثه buddget من رسائل البنك." Link: "Turn on bank messages to fill this in" / "فعّل رسائل البنك لتملأ هذا تلقائيًا" (-> /settings/sms). Hint: "Add your accounts to see your net worth. Your debts are already counted." / "أضف حساباتك لترى صافي ثروتك. ديونك محسوبة بالفعل."
- Three `PendingRow tone=teal` choices (lines 306-308): "Bank account" (Current or savings, with its cards / حساب بنكي، جاري أو توفير، مع بطاقاته; Landmark) -> `setSheet({kind:'add'})`; "Card" (Debit, credit or prepaid / بطاقة، خصم أو ائتمان أو مسبقة الدفع; CreditCard) -> `{kind:'addCard'}`; "Wallet" (InstaPay, Vodafone Cash, Fawry / محفظة، إنستاباي، فودافون كاش، فوري; Wallet) -> `{kind:'add', initialKind:'wallet'}`. Below: dimmed Cash row "Cash on hand / Not tracked" with button "Track" -> `askCashOnHand`. No selectors.
- Populated header add: `SectionHeader` ghost Buttons "Add account" / "إضافة حساب" (+ "Add card" / "أضف بطاقة") (page.tsx:101-102).
- Sheets: `AddAccountSheet` (`features/accounts/AddAccountSheet.tsx`, rendered page.tsx:508 with `pushCardStep`). Step `account`: title "Add an account" / "إضافة حساب"; provider PickerRow opens nested `ProviderPickerSheet` (`features/payments/ProviderPickerSheet.tsx`, popular providers per country, "not listed" custom), currency row, balance InputRow ("Balance today", optional), account name, last 4, "Cards" heading with "Add a card" row (pushes card step) and link "only a card". CTA "Add account" / "إضافة الحساب" (`save()` -> `addPaymentMethod(draft())`). Step `card`: embedded `PaymentMethodSetupSheet` (`parentAccountId`), step `done`: "Add another card" / Done. Cash kind: title from `lt.addAccount.cashTitle`.
- Completion: `paymentMethods` length increases (`addPaymentMethod`); setup-progress uses `paymentMethods.some(isSetUpAccount)`.

### Income / Paydays (/paydays)
- Empty (`features/income/PaydaysPage.tsx:200-228`, copy `lib/i18n/paydaysLtCopy.ts`): "Tell buddget when you get paid" / "أخبر بادجت متى تقبض"; body "buddget expects each payday, flags a late salary and matches bank messages to it." / "يتوقع بادجت كل يوم قبض، وينبهك لتأخر الراتب، ويطابق رسائل البنك معه."; link "Something else" / "مصدر آخر".
- Three starter SelectableCards: Salary (Briefcase; Monthly or twice a month / الراتب شهرياً أو مرتين في الشهر), Rental income (Building2; From a tenant, usually monthly / دخل الإيجار), Dividends (TrendingUp; Quarterly or yearly payouts / الأرباح). Each `openNewPayday({sourceType,name})`.
- Sheet: `IncomeSheetForm mode="payday"` (`modals/IncomeSheetForm.tsx`, `activeModal='addPayday'`) + `PaydayFormBody.tsx`: type chips, amount hero, name, "How often" segmented (monthly/biweekly/weekly/irregular), day picker, Received in (account). CTA "Add income source" / "إضافة مصدر دخل". Save `addIncomeSource({isRecurring:true})`; completion `incomeSources.some(i=>i.isRecurring)`.

### Wealth / Savings (/wealth)
- Page calls `useEnsureMonthlySavingsVault()` which seeds a zero-balance system vault into `savingsAccounts`; filter it (`isMonthlySavingsPart` from `lib/savings/canDeletePocket.ts`) or any length check is wrong.
- Empty (`wealth/page.tsx:~358`, `lib/i18n/savingsV9Copy.ts`): "Put money aside" / "ضع مالًا جانبًا"; "Keep it in your bank and buddget holds it back from Free to spend." / "أبقه في بنكك، ويحجزه بادجت عن المتاح للإنفاق." No button; three SelectableCards: Pocket (Layers; Money for later, no target / جيب) -> `AddHoldingSheet`; Goal (Target; A target amount, by a date if you like / هدف) -> `/goals`; Gold or investment (TrendingUp; Gold, certificates, funds, stocks / ذهب أو استثمار) -> `AddHoldingSheet initialTab='investment'`.
- `AddHoldingSheet` (`features/savings-v3/`): title "Add pocket" / "أضف جيبًا"; tabs "Savings pocket" / "Investment"; pocket tab = bank account picker + 2x2 kinds (bank, cash, certificate, wallet) + Continue -> `PocketFormSheet` (provider chips, last 4, name, balance, currency, colour), CTA "Add pocket" / "أضف الجيب" (`addSavingsAccount`). Investment: Gold/Crypto/Stocks/Property -> `AssetFormSheet`/`GoldFormSheet` (`addInvestmentHolding`).
- Completion: non-vault `savingsAccounts` with category savings increases, or `investmentHoldings.length`.

### Debts (/debts)
- Empty (`debts/page.tsx:~175-185`, `debtsSubsLtCopy.ts:259`/`482`): ShieldCheck `EmptyState variant=card`; "No debts to track" / "لا ديون لمتابعتها"; "Staying at zero is the goal. Add one if you borrow, pay in installments or carry a card balance." / "الهدف أن تبقى على صفر. أضف دينًا لو استلفت أو قسّطت أو عليك رصيد بطاقة."; CTA `Button size=cta w-full` "Add a debt" / "إضافة دين" (`setAddOpen(true)`).
- `AddDebtOptionSheet` (`features/debts/redesign/`): "Add a debt" / "What are you tracking?": Borrowed money (User) / Installment plan (Smartphone) / Credit card (CreditCard). Borrow/Installment -> `AddDebtSheet` (`modals/AddDebtSheet.tsx`, forms amount, person, for, date, received-in), CTA "Add borrow"/"Add plan" (`إضافة السلفة`/`إضافة الخطة`). Card -> `setActiveModal('addCreditCard')`.
- Save `addDebt`; completion `debts.length` (card path: `paymentMethods.length`).

### Goals (/goals)
- Empty `GoalsEmpty.tsx` (copy `dictionaries goals.empty` en.ts:3122, ar.ts:3129): Buddgy face illustration; "What are you looking forward to?" / "ما الذي تتطلع إليه؟"; "Tell me in your own words and I will work out the rest." / "أخبرني بكلماتك وسأحسب الباقي."; free text (placeholder "A week in Dahab next summer" / "أسبوع في دهب الصيف القادم"; send IconButton aria-label "Send" / "إرسال" is the only aria-labelled control); six tiles Emergency fund, Vacation, Car, Home, Education, Something else (صندوق الطوارئ، إجازة، سيارة، منزل، تعليم، شيء آخر); CTA `Button touch outline` "Start from scratch" / "ابدأ من الصفر".
- `NewGoalFlow` (`features/goals/new/`): name, target, finish-line date, fund-it mode, already-saved; CTA "Create goal" / "أنشئ الهدف". Free text opens `GoalChat` (online only). Flow state is local to the page (no store flag to open it).
- Save `addGoal` (+ `createGoalPocket`); completion `goals.length`.

### Subscriptions (/subscriptions)
- Empty `SubscriptionsEmpty.tsx` (`debtsSubsLtCopy.ts:387`/`610`): "Add your subscriptions" / "أضف اشتراكاتك"; "Tap a service for its usual price, or let Buddgy find them in your SMS." / "اختر خدمة بسعرها المعتاد، أو دع Buddgy يجدها في رسائلك."; primary "Scan my SMS" / "افحص رسائلي"; link "Add one myself" / "أضف واحدًا بنفسي"; brand IconButtons Netflix, Spotify, Shahid VIP (aria-label = brand name).
- `AddSubscriptionSheet`: global open flag `useSettingsStore.subscriptionAddOpen` (so a tour CAN open it). Step 1 catalog (search, chips, brand tiles, Custom), step 2 configure (amount/plan, name, first charge, cycle, paid with, reminder), CTA "Add {name}" / "إضافة {name}".
- Save `addSubscription`; completion `subscriptions.length`.

### Insights (/reports)
- New user is in `learning` state: `InsightsLearning.tsx` (`insightsLtCopy.ts:256`/`390`): band "Insights" / "تحليلات"; "I’m learning your patterns" / "بتعرّف على أنماطك"; progress "{d} of 5 days · {p} of 8 purchases"; "What I will show you" with 3 dashed Example rows. No add control. Needs 5 days and 8 purchases to leave learning.

### Budget (/budget-setup)
- No plan: `CreateChooser.tsx` (`lib/i18n/budgetPage/builderCopy.ts` create en:102 ar:174): "Budget builder" / "منشئ الميزانية"; "Build your budget" / "ابنِ ميزانيتك"; sub "Choose a starting point. Buddgy asks a few questions, then turns your answers into a monthly plan." / "اختر نقطة بداية. يسألك بادي بضعة أسئلة ثم يحوّل إجاباتك إلى خطة شهرية."; chip "About 3 minutes" / "حوالي 3 دقائق"; intents Save more (ادخار أكثر), Plan a big goal (التخطيط لهدف كبير), Get out of debt (الخروج من الدين); divider "or build it yourself" / "أو ابنِها بنفسك"; Blank / Template / Copy a plan (فارغة / قالب / نسخ خطة).
- Intent -> `StudioPage` (Buddgy question flow, `studioCopy.ts`) -> review -> `finishBuild`. Completion: live plan with category amount > 0 (`activePlan`, `isLivePlan`); drafts count in `budgetPlans`, so use the live test, not raw length.

### Buddgy chat (ai-chat)
- Opened by `AIChatBubble` orb or `setActiveModal('aiChat')` / `openAiChatWithSeed(text, send)`. Empty state `AIChatEmptyState.tsx`: `EmptyState variant=hero`, illustration `BuddgyIcon mood="wink" size=64 strokeWidth=1.5 filled alive`; title greeting EN "Good morning/afternoon/evening, {name}!" / AR "صباح الخير/مساء الخير/مساء النور يا {name}!"; sub "Tap a question to start, or just tell me what you spent." / "اضغط على سؤال للبدء، أو أخبرني بما صرفت."; up to 4 SelectableCard chips from `buddgyIdeas`. Header: title "Buddgy" / "بادجي", subtitle "Your money assistant — ask anything" / "مساعدك المالي — اسأل أي شيء". Orb aria-label `modals.fabAskAi`: "Ask Buddgy" / "اسأل بادجي".

### Settings (/settings)
- No empty state. Buddgy rows: hub row "Buddgy & AI" / "بادجي والذكاء الاصطناعي" (link `a[href="/settings/ai"]`, section "Tracking & Buddgy"). `/settings/ai` (`AiCard.tsx`): "Buddgy tips" / "نصائح بادجي" `data-setting-id="tips"` (`useSettingsStore.buddgyNudges`, default true); "Learn from chats" / "التعلّم من المحادثات" `data-setting-id="learning"` (`buddgyLearning`); "Memory" / "الذاكرة" `data-setting-id="memories"` -> `/settings/memory`. Other `data-setting-id`: language, theme, baseCurrency, converter, notifications, signOut. `useSettingsStore.settingsFocusId` scrolls to and highlights a row.

### Anchor and completion summary
| Screen | Control | Selector today | Completion signal |
|---|---|---|---|
| Accounts | 3 PendingRows / header Add account | none | `paymentMethods` grows |
| Paydays | starter cards | none | `incomeSources.some(isRecurring)` |
| Wealth | 3 SelectableCards | none | non-vault `savingsAccounts` / `investmentHoldings` |
| Debts | "Add a debt" | none | `debts` (cards: `paymentMethods`) |
| Goals | Start from scratch | none | `goals` |
| Subs | Add one myself | none (brand tiles aria-label) | `subscriptions`; sheet opens via `subscriptionAddOpen` |
| Flow | FAB | `nav[aria-label="Main navigation"] button[aria-label="Quick add"]` | `expenses` / `incomeEvents` |
| Budget | header button | `aria-label` Budget/الميزانية | live plan |

## Part 3. Buddgy visuals

Fonts/tokens: Geist (EN), IBM Plex Sans Arabic. Light tokens: primary `#0D8578`, primary-ink `#0B7568`, primary-soft `#E3F6F3`, primary-bright `#12B0A0`, bg `#F4F7F6`, card `#FFFFFF`, elevated `#ECF1F0`, sunken `#E2E9E8`, border `#DDE6E4`, text-primary `#0D1A18`, green `#0F7635`, red `#BE343A`, amber `#8C5E0A`, gold `#896617`. Dark: primary/bright `#1FC3B2`, primary-ink `#7FE6DA`, primary-soft `#0F2723`, bg `#0A100F`, card `#111917`, elevated `#18211F`, red `#F2646A`, green `#37C368`, amber `#EDB24A`, gold `#EDC463`. (`src/app/globals.css:132-360`.)

### 3.1 `BuddgyIcon` (canonical) - `src/components/ai/BuddgyIcon.tsx`
Lucide-style API: `mood, size=24, strokeWidth=2, variant='duo'|'outline', animated=true, filled, alive, look{x,y}`. SVG `viewBox 0 0 24 24 fill=none stroke=currentColor stroke-linecap/linejoin=round overflow=visible`. At size <= 16 mood `idle` renders `small`. Structure: `<g.bg-fb.bg-alive?>` (ambient bob) > `<g class=mood.icon>` > shell `<g stroke=shell>` (5 paths; when `filled`, paths 0,2,3 (helmet, ears) fill `--color-brand-elevated`, path 1 (visor) fills `--color-brand-sunken`, antenna unfilled) + `<g key=mood stroke=faceTone class="bg-fb bg-face-in">` > look-translate `<g>` (transition 320ms cubic-bezier(.2,.9,.25,1)) > `<g class=mood.face>` > mood paths.

Shell paths (verbatim, same in BuddgyFace):
```
M3.5 12.5a8.5 8.5 0 0 1 17 0V16a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5z            helmet
M10 8.5h4a3.5 3.5 0 0 1 3.5 3.5v2.5a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5V12a3.5 3.5 0 0 1 3.5-3.5z   visor
M20.5 12h.5a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-.5                right ear
M3.5 12H3a1.5 1.5 0 0 0-1.5 1.5v2A1.5 1.5 0 0 0 3 17h.5                       left ear
M16.3 5.2 17.5 2.5                                                            antenna
```
Standalone static SVG for mockups (awake mood, filled, teal face):
```html
<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" overflow="visible">
 <g class="bg-fb bg-alive"><g stroke="currentColor">
  <path fill="var(--color-brand-elevated)" d="M3.5 12.5a8.5 8.5 0 0 1 17 0V16a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5z"/>
  <path fill="var(--color-brand-sunken)" d="M10 8.5h4a3.5 3.5 0 0 1 3.5 3.5v2.5a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5V12a3.5 3.5 0 0 1 3.5-3.5z"/>
  <path fill="var(--color-brand-elevated)" d="M20.5 12h.5a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-.5"/>
  <path fill="var(--color-brand-elevated)" d="M3.5 12H3a1.5 1.5 0 0 0-1.5 1.5v2A1.5 1.5 0 0 0 3 17h.5"/>
  <path d="M16.3 5.2 17.5 2.5"/></g>
  <g stroke="var(--color-brand-primary-bright)" class="bg-fb bg-face-in">
   <path class="bg-fb bg-blink" d="M9.75 12.5v1.75"/><path class="bg-fb bg-blink" d="M14.25 12.5v1.75"/></g></g></svg>
```
Moods (16): face stroke token + paths + class (`FACES` in file). Face tone: ink=currentColor (outline shell colour; `buddgyMoodColor` maps to brand), brand=`--color-brand-primary-bright`, danger=`--color-brand-red`, green, gold, amber, muted=`--color-brand-text-muted`.
| mood | tone | face paths (d) | motion |
|---|---|---|---|
| idle | ink | `M10.25 10.75v5` `M10.25 10.75h2a1.25 1.25 0 0 1 0 2.5h-2` `M10.25 13.25h2.5a1.25 1.25 0 0 1 0 2.5h-2.5` (a "B") | none |
| small | ink | `M9.5 13.25h.01` `M14.5 13.25h.01` | none |
| listening | brand | `M9 12.5v1.5` `M12 11v4.5` `M15 12v2.5` | bg-listen scaleY .4-1, 900ms, delays 0/120/240 |
| thinking | brand | `M9 13.5h.01` `M12 13.5h.01` `M15 13.5h.01` (stroke 2.3) | bg-think 1100ms, delays 0/180/360 |
| scanning | brand | `M8.5 13.25h7` | bg-scan 1400ms alternate +-2.25px |
| done | green | `M9.25 13.5 11 15.25l3.75-3.75` | bg-draw 400ms dash 10 |
| happy | gold | `M8.5 14a1.75 1.75 0 0 1 3 0` `M12.5 14a1.75 1.75 0 0 1 3 0` | face bg-hop 520ms |
| alert | amber | `M12 10.75v2.5` `M12 15.75h.01` | icon bg-shake 600ms |
| error | danger | `M9.5 12.25h.01` `M14.5 12.25h.01` `M10 15.75a2.5 2.5 0 0 1 4 0` | face bg-nope 360ms |
| offline | muted (shell too) | `M8.5 13.75h2.5` `M13 13.75h2.5` | none |
| awake | brand | `M9.75 12.5v1.75` `M14.25 12.5v1.75` | eyes bg-blink |
| wink | gold | left eye + `M13.25 13.75l1-1 1 1` `M10.75 16a1.75 1.75 0 0 0 2.5 0` | face bg-hop |
| sleepy | muted | `M8.75 14h2` `M13.25 14h2` `M18.75 4.25h1.75l-1.75 2h1.75` | face bg-breathe 3.6s; zzz bg-zzz 2.4s |
| curious | brand | `M9.75 13v1.25` `M14.25 12v2.25` `M13.25 10.5l2-.5` | icon bg-tilt 700ms; eyes blink |
| worried | amber | `M9.75 13v1` `M14.25 13v1` `M8.75 11.75 10.5 11` `M15.25 11.75 13.5 11` `M10.75 16.5a2 2 0 0 1 2.5 0` | face bg-wobble 1.8s |
| talking | brand | `M9.75 11.75v1.5` `M14.25 11.75v1.5` `M11.25 15.25h1.5a.75.75 0 0 1 0 1.5h-1.5a.75.75 0 0 1 0-1.5z` | eyes blink; mouth bg-talk 260ms alternate |

### 3.2 Animation CSS - `src/app/buddgy-motion.css` (verbatim essentials)
```css
.bg-fb { transform-box: fill-box; transform-origin: center; }
.bg-listen { animation: bg-listen 900ms ease-in-out infinite; }
.bg-think  { animation: bg-think 1100ms ease-in-out infinite; }
.bg-dot    { stroke-width: 2.3px; }
.bg-scan   { animation: bg-scan 1400ms ease-in-out infinite alternate; }
.bg-draw   { stroke-dasharray: 10; animation: bg-draw 400ms cubic-bezier(.2,.9,.25,1) both; }
.bg-hop    { animation: bg-hop 520ms cubic-bezier(.34,1.56,.64,1) both; }
.bg-nope   { animation: bg-nope 360ms ease-out both; }
.bg-shake  { transform-box: view-box; transform-origin: 12px 20px; animation: bg-shake 600ms ease-out both; }
.bg-face-in { animation: bg-face-in 180ms ease-out both; }
.bg-alive  { animation: bg-alive 3.2s ease-in-out infinite; }
.bg-blink  { animation: bg-blink 4.8s ease-in-out infinite; }
.bg-talk   { animation: bg-talk 260ms ease-in-out infinite alternate; }
.bg-breathe { animation: bg-breathe 3.6s ease-in-out infinite; }
.bg-zzz    { animation: bg-zzz 2.4s ease-in-out infinite; }
.bg-wobble { animation: bg-wobble 1.8s ease-in-out infinite; }
.bg-tilt   { transform-box: view-box; transform-origin: 12px 20px; animation: bg-tilt 700ms cubic-bezier(.34,1.56,.64,1) both; }
@keyframes bg-listen { 0%,100% { transform: scaleY(.4) } 50% { transform: scaleY(1) } }
@keyframes bg-think  { 0%,60%,100% { transform: translateY(0); opacity: .6 } 30% { transform: translateY(-1.25px); opacity: 1 } }
@keyframes bg-scan   { from { transform: translateY(-2.25px) } to { transform: translateY(2.25px) } }
@keyframes bg-draw   { from { stroke-dashoffset: 10 } to { stroke-dashoffset: 0 } }
@keyframes bg-hop    { 0%,100% { transform: translateY(0) } 40% { transform: translateY(-1.5px) } }
@keyframes bg-nope   { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-1.5px) } 50% { transform: translateX(1.5px) } 75% { transform: translateX(-1px) } }
@keyframes bg-shake  { 0%,100% { transform: rotate(0) } 20% { transform: rotate(-8deg) } 45% { transform: rotate(7deg) } 70% { transform: rotate(-4deg) } }
@keyframes bg-face-in { from { opacity: 0; transform: scale(.7) } to { opacity: 1; transform: scale(1) } }
@keyframes bg-alive  { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-.6px) } }
@keyframes bg-blink  { 0%,90%,100% { transform: scaleY(1) } 94% { transform: scaleY(.1) } }
@keyframes bg-talk   { from { transform: scaleY(.35) } to { transform: scaleY(1.15) } }
@keyframes bg-breathe { 0%,100% { transform: translateY(0) } 50% { transform: translateY(.5px) } }
@keyframes bg-zzz    { 0% { opacity: 0; transform: translate(-1px, 1px) } 40%,70% { opacity: 1 } 100% { opacity: 0; transform: translate(.5px, -1px) } }
@keyframes bg-wobble { 0%,100% { transform: translateX(0) } 50% { transform: translateX(.4px) } }
@keyframes bg-tilt   { from { transform: rotate(0) } to { transform: rotate(-9deg) } }
/* whole-orb reactions on the HTML wrapper */
.bg-react-jump  { animation: bg-react-jump 560ms cubic-bezier(.34,1.56,.64,1); }
.bg-react-spin  { animation: bg-react-spin 700ms cubic-bezier(.34,1.3,.64,1); }
.bg-react-shake { animation: bg-react-shake 480ms ease-out; }
@keyframes bg-react-jump  { 0%,100% { transform: translateY(0) scale(1) } 30% { transform: translateY(-10px) scale(1.06, .94) } 60% { transform: translateY(0) scale(.96, 1.04) } }
@keyframes bg-react-spin  { from { transform: rotate(0) } to { transform: rotate(360deg) } }
@keyframes bg-react-shake { 0%,100% { transform: rotate(0) } 25% { transform: rotate(-10deg) } 50% { transform: rotate(9deg) } 75% { transform: rotate(-5deg) } }
@media (prefers-reduced-motion: reduce) { /* every .bg-* class: animation: none; stroke-dashoffset: 0 */ }
```
Units are SVG user units. Reduced motion: all `bg-*` animations are disabled (face still renders). Class `animated={false}` also strips them.

### 3.3 Other Buddgy components
| Component | File | Notes |
|---|---|---|
| `AIChatBubble` (the orb) | `components/ai/AIChatBubble.tsx`, mounted in `ModalProvider` | `motion.button` `fixed z-50`, 56x56 (`ORB_SIZE`), inset 8 from edge, `BuddgyIcon size=48 strokeWidth=1.75 filled alive look`, drag vertically + snaps left/right, tap opens chat (grows from the orb). Entry spring `scale .6->1` (stiffness 420, damping 24), whileTap .9, fades to scale .2 while chat open. Glow `drop-shadow(0 3px 8px color-mix(in srgb, <moodColor> 45%, transparent))`, none for offline/sleepy. Hidden unless AI enabled. Desktop >= 1024 docks in sidebar slot, tap only. `aria-label` "Ask Buddgy". Tip bubble: `role=status`, `fixed z-50 max-w-[240px] rounded-2xl border bg-card py-1 ps-3 pe-1 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.45)]`, text-sm, dismiss IconButton X 14px (aria-label "Dismiss tip" / "إخفاء النصيحة"), spring stiffness 420 damping 28, placed `rest.inset + 56 + 4` from the orb's side, vertically centred on the orb. |
| `useBuddgyLife` | `hooks/useBuddgyLife.ts` | ambient: default mood `awake`; eyes glance toward taps (x*1.25,y*1) and scroll direction (600ms); random glance every 4s at p=.35 (900ms); sleepy after 45s idle (15s at night 23-06), wakes with `wink` 1200ms + jump; new route -> `curious` 1300ms and look toward content; expense count grows -> `happy` 1800ms + jump. |
| `useBuddgyMood` / store | `lib/ai/useBuddgyMood.ts`, `useSettingsStore.buddgyActive`, `setBuddgyMood(mood, on)` | Surface-owned mood priority: offline, error, listening, scanning, thinking, alert, done, happy, worried, curious, wink, talking, idle. Auto-clear ms: done 1600, happy 2000, error 2000, worried 2500, curious 1500, wink 1800, talking 1600. Helpers `useBuddgyMoodWhile`, `useBuddgyMoodOnce`, `useSetBuddgyMood`. A tour can drive the orb mood with these. Priority in the orb: surface mood > dragging(happy) > tip (talking 1600ms then tip mood) > life mood. |
| `BuddgyHead` | `features/onboarding/BuddgyHead.tsx` | Existing onboarding avatar: `span flex items-center justify-center bg-primary-soft text-text-primary`, `width=height=size` (default 60), `borderRadius=size*.33`, inner `BuddgyIcon mood=happy size=round(size*.63) alive`. Also exports `stepTitle` (`text-[26px] font-bold leading-[1.15] tracking-[-0.025em] text-balance`) and `stepLead` (`mt-2.5 text-[0.9375rem] leading-[1.45] text-text-secondary text-balance`). |
| `BuddgyFace` | `components/site/home/BuddgyFace.tsx` | Marketing replica, moods awake/happy/curious/worried/alert only, stroke 1.4 (face 1.6), colours via `--face-teal`/`--face-gold`, alert `#E5684D`; eyes follow the pointer (`translate(dx*0.9, dy*0.7)`, limit by /400) unless reduced motion; `role=img aria-label=Buddgy`. No CSS animations. |
| `.design-sync/previews/BuddgyIcon.tsx` | previews only | Imports `BuddgyIcon` from `buddget` (the synced design-system bundle `.design-sync/entry.tsx`), renders mood grids (`AllMoods`, `SmallSizes`, `Large`, `OutlineVariant`, `OrbRings`). Orb ring spec: 44px circle, 1.5px border `color-mix(in srgb, <tone> 55%, transparent)`, shadow `0 4px 14px -4px` same mix; offline uses plain border. No separate source. |
| `public/buddgy/icons/buddgy-*.svg` | static | alert, done, error, happy, idle, listening, offline, scanning, small, thinking (static exports of the moods). |
| `AIChatHeader` | `features/ai-chat/AIChatHeader.tsx` | `p-4 gap-3 border-b`; avatar `h-11 w-11` with `BuddgyIcon size=40 strokeWidth=1.75 filled alive`; title `text-lg font-extrabold` (`id=ai-chat-title`); subtitle `text-xs text-muted`; `ChatHeaderButton`s (32px tinted circle in 44px hit box, `-m-1.5`): chats (MessagesSquare), new chat (SquarePen), close (X), icons 16px stroke 2.2. Mood: streaming -> talking; loading -> thinking; reply beat -> talking 1100ms then beat mood 3800ms then awake; reactions jump (happy/done), spin (wink), shake (worried/error). |
| Other users of BuddgyIcon | goals `BuddgyStatus`, `GoalChat`, `GoalsEmpty`, budget Studio (`StudioHeading`), onboarding Step* and `RevealScreen`, voice sheet/overlay, `ReceiptScanSheet`, `MonthCloseCard`, insights `BuddgyRead` | |

### 3.4 Screen-aware tips mechanism
`BuddgyNudgeWatcher` (rendered by the orb only when `useSettingsStore.buddgyNudges` is true; setting "Buddgy tips") reads `useBuddgyIdeaContext()` (screen from `screenFromPath`, pace status, over-budget categories, hasBudget/Debts/Goals/Spending, daily allowance) and `buddgyNudge(ctx, t.buddgy)` (`lib/ai/buddgyIdeas.ts`). Per screen: dashboard/flow on track = "Nice pace! You can spend about {amount} a day and stay on budget." (happy); expenses with spending "Want me to spot where most of your money went?" (curious); debts with debts "I can work out the smartest order to pay these off." (curious); savings "Want help building a safety cushion?" (wink); goals with goals "Should I check if your goals are on track?" (curious); income "Got paid? I can split it into your budget in seconds." (wink); reports with spending "Want a 3-line summary of your month?"; problems first: "Psst… {cat} is {pct}% over budget. Want a quick plan to fix it?" (worried), "At this pace the month might run out early. Want to see where to trim?" (worried). Arabic equivalents at `ar.ts:2563-2572`. A new user with no data gets mostly null tips (only savings and income screens speak). Rules `NUDGE_RULES`: dwell 7000ms on a screen, min gap 4 min, max 3/day, visible 9000ms, quiet 23:00-07:00, each id once per day. Accepting a tip opens chat with `openAiChatWithSeed(prompt, true)`. Tips are suppressed while any modal is open. There is no tour/first-run source.

### 3.5 Chat panel geometry (`features/ai-chat/panelGeometry.ts`, `AIChat.tsx`)
Not a sheet: a floating `role=dialog` panel on every size. Backdrop `fixed inset-0 z-50 bg-black/60 backdrop-blur-sm`; panel `fixed z-50 flex flex-col overflow-hidden bg-card rounded-2xl border shadow-[0_24px_60px_-15px_rgba(0,0,0,0.7)]`. Width `min(400, viewW - safeL - safeR - 24)`; height `min(round(vh*0.82), 600, availH)`; top centred on the orb centre, clamped below header (52+12 clear on phone) and above tab bar (76); side = the orb's side with 12px edge gap; desktop is 400x600 beside the sidebar. Keyboard open: takes the full visible height above the keyboard. Opens by scaling from the orb: `initial {opacity 0, scale .08, borderRadius 48}` -> `{1, 1, 16}`, spring stiffness 380 damping 32, opacity 140ms; transform-origin at the orb centre. Orb itself shrinks to scale .2 meanwhile. Orb clamp: top min `max(70, safeTop+52+12)`, max `vh - 56 - (76 + safeBottom)`.

## Part 4. Reference visuals

`docs/launch/store-shots/iphone-6.9/` (inferred from filenames; not opened): 01-today (Flow/home), 02-sms-tracking, 03-flow-sms (Flow list with SMS rows), 04-installments (Debts installments), 05-home-arabic, 06-buddgy-chat, 07-pro-trial, 08-accounts, 09-savings (Wealth), 10-goals, 11-income (Paydays), 12-accounts-arabic, 13-installments-arabic, 14-flow-sms-arabic, 15-goals-arabic, 16-savings-arabic, 17-income-arabic. Same set exists for ipad-13 and play-phone; v2 shots in `store-shots-v2/`.

Mockup HTML:
| File | Use |
|---|---|
| `docs/mockups/light-touch/light-touch-v7.html` (1 MB) | Most faithful current chrome: `<template id="tpl-nav">` (line ~325) is the real bottom-nav markup copied from the app (same classes as `BottomNav.tsx`); `.pz-phone`/`.pz-screen font-sans antialiased` frame; pages and sheets for Flow, Accounts, Wealth, Debts, Goals, Subs, Insights, Paydays. Sources in `docs/mockups/light-touch/source/*.js` (last definition wins; load order lt, lt-accounts, lt-more, lt-v4, lt-v5, lt-v6). |
| `docs/mockups/final-ui/final-ui-v9.html` (1.3 MB) | Newest UI (v9), same `tpl-nav` and `.pz-phone` frame (line ~219); sources `final-ui/source/lt-v8-*.js` (accounts, debts, goals, income, savings). Prefer this for current look. |
| `docs/mockups/accounts-handoff/index.html` | Accounts-only handoff, `SPEC.txt`, `logos/`. |
| `docs/mockups/light-touch/app-screens/` | Screenshots page-* and sheet-* (e.g. `sheet-addaccount.png`, `sheet-addcard.png`, `sheet-s_payday.png`, `sheet-s_subadd.png`, `ar/`). |
| `docs/mockups/buddgy-chat-restore.html`, `light-touch/screens/state-buddgy.png` | Buddgy chat/orb look. |
| `docs/mockups/onboarding-audit/index.html` | Earlier onboarding audit page. |
Per the light-touch BUILD_SPEC, mockup markup is not copied into the app; mockups are visual targets only. Phone frames are 393x852.
