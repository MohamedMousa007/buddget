# C3: static copy review (EN + AR), branch `dev` @ 9cea5d63

Scope: `src/lib/i18n/**` (dictionaries, every `*Copy.ts`, `planner/`, `budgetPage/`), and user-visible literals in `src/app/**` and `src/components/**`. Read-only. Nothing was run except a local Node script that loads the copy modules to compare EN/AR leaves (see Method). Paths are relative to `src/` unless they start with `docs/`.

## Summary

| Category | P1 | P2 | P3 | Total |
|---|---|---|---|---|
| 1. Forbidden word "loans" (قرض / قروض / سلف / سلفة) | 6 | 0 | 1 | 7 |
| 2. EN/AR parity, English shown to Arabic users | 0 | 4 | 1 | 5 |
| 3. Tone, register, terms | 0 | 4 | 4 | 8 |
| 4. Number, currency, date format | 0 | 2 | 3 | 5 |
| 5. Bidi (incl. the 5 known items) | 0 | 6 | 0 | 6 |
| 6. Truncation risk | 0 | 0 | 1 (6 sites) | 1 |
| 7. Typos, placeholders, brand | 0 | 0 | 4 | 4 |
| **Total** | **6** | **16** | **14** | **36** |

The five known items from wave 1: **1 fixed** (Goals "أنجزت 25%"), **1 partly fixed** (merge question: the row titles are fixed, the sheet title is not), **3 not fixed** (Savings "%10 الجيوب", Debts "سُدد 0%", dates in English order "ديسمبر 7"). Commit c1907163 changed only `goalsLtCopy.ts:288,323` and `topUpMergeCopy.ts:107-108` for copy.

---

## P1

### P1-1 [1] Add-debt sheet says "bank loan"
- `lib/i18n/debtsSubsLtCopy.ts:256` EN `addBorrow.sub: 'From a person or a bank loan'`
- `lib/i18n/debtsSubsLtCopy.ts:500` AR `'من شخص أو قرض بنكي'`
- Render: `components/features/debts/redesign/AddDebtOptionSheet.tsx:45`.
- Fix: "From a person or a bank" / "من شخص أو من البنك".

### P1-2 [1] The budget studio creates real debts named "Loan", "Student loan", "Car loan"
- `lib/i18n/budgetPage/studioCopy.ts:184` EN `'answered-loan': 'Loan'`, `'answered-student': 'Student loan'`, `'answered-car': 'Car loan'`
- `lib/i18n/budgetPage/studioCopy.ts:299` AR `'القرض'`, `'قرض الدراسة'`, `'قرض السيارة'`
- Render: `components/features/budget/studio/StudioPage.tsx:228` passes these names to `commitFlowEntities`, so they are saved as the debt's name and show up on the Debts page.
- Fix: "Bank debt" / "Student debt" / "Car instalment" (AR: "دين بنكي" / "دين الدراسة" / "قسط السيارة").

### P1-3 [1] Studio composer placeholder
- `lib/i18n/budgetPage/studioCopy.ts:141` `'... owe 40,000 on a car loan ...'`
- `lib/i18n/budgetPage/studioCopy.ts:256` `'... أدين بـ 40,000 قرض سيارة ...'`
- Fix: "owe 40,000 on a car" / "عليّ 40,000 قسط سيارة".

### P1-4 [1] Budget flow questions and options
- English text comes from `lib/budget/flow/nodes.ts` (used as-is by `flowCopy` for EN):
  - `:39` why `'Counted as housing, not as a loan.'`
  - `:60` `'Is the car payment one of the loans you listed?'`
  - `:79` `'How much is left on your loan?'`
  - `:86` `'How much is left on your student loan?'`
- Option labels at `lib/i18n/budgetPage/flowCopy.ts:38`: `loan: ['Personal or car loan', 'قرض شخصي أو سيارة']`, `student: ['Student loan', 'قرض دراسي']`.
- Arabic at `lib/i18n/budgetPage/flowCopy.ts:76` `'يُحتسب كسكن لا كقرض.'`, `:93` `'... أحد القروض التي ذكرتها؟'`, `:110` `'كم تبقّى على قرضك؟'`, `:117` `'... قرض الدراسة؟'`.
- These are not caught by the existing "never says loans" guards: `planner/__tests__/plannerCopy.test.ts:18` and `BlankBuilder.render.test.ts:47` cover only the planner catalogue and BlankBuilder.
- Fix: rename to "personal or car debt" / "دين شخصي أو قسط سيارة", and extend the guard test to `budgetPage/*` and `nodes.ts`.

### P1-5 [1] Marketing site
- `lib/site/content/en.ts:96` `'Installments, loans and cards, ...'`
- `lib/site/content/ar.ts:100` `'الأقساط والقروض والبطاقات ...'`
- Fix: "Installments, debts and cards" / "الأقساط والديون والبطاقات".

### P1-6 [1] Debts tab and labels use سلف / سلفة (EN twin "Borrow")
- `lib/i18n/debtsSubsLtCopy.ts:495` `tabs.borrow: 'سلف'` (the main Debts tab, rendered at `components/features/debts/redesign/DebtFamilyTabs.tsx:18`)
- `debtsSubsLtCopy.ts:531-532` `'سلفة جديدة'`, `'تعديل السلفة'`; `:574` `'إضافة السلفة'`; `:624` `tag.borrow: 'سلفة'`
- `lib/i18n/debtsV9Copy.ts:284` `kind.borrow: 'سلف'`, `:289` `borrowSub: 'سلف'` (rendered at `DebtDetailSheet.tsx:344` and `ClearedDebtsView.tsx:82`)
- Per the brief, سلف/سلفة count as "loan". If the owner accepts colloquial سلفة as "borrowed money", downgrade this item.
- Fix: "مال مستلف" or "ديون" (the add sheet already says `'مال مستلف'` at `:500`).

## P2

### P2-1 [5] Known: Savings hero "%10 الجيوب" is NOT fixed
- `components/features/savings-v3/SavingsHero.tsx:98` `{s.label} {Math.round(s.pct)}%` inside `dir="auto"`; same at `:109`.
- With an Arabic label, `dir=auto` makes the paragraph RTL, so the bare `N%` renders as "%10".
- Fix: wrap the number in `⁦…⁩`, the same way as the goals fix.

### P2-2 [5] Known: Debts hero "سُدد 0%" is NOT fixed
- `lib/i18n/dictionaries/ar.ts:1391` `heroClearedPct: (pct) => \`سُدد ${pct}%\`` has no isolate.
- Render: `components/features/debts/redesign/DebtPortfolioHero.tsx:104` with `<b dir="auto">`, which shows "%0 سُدد".
- `lib/i18n/budgetPage/blocksCopy.ts:305` has the same string but no `.paidOff(` call site uses it (dead).
- Fix: `` `سُدد ⁦${pct}%⁩` ``.

### P2-3 [5] Known: merge question is only partly fixed
- Fixed: `lib/i18n/topUpMergeCopy.ts:107-108` (`rowTitle`, `rowTitleMany` use FSI/PDI).
- Not fixed: `topUpMergeCopy.ts:110` `` `هل هذا حسابك في ${bank} ••${last4}؟` ``, rendered as the sheet title at `components/features/accounts/MergePromptRows.tsx:96`.
- Fix: `⁨${bank} ••${last4}⁩`.

### P2-4 [5] Known: Arabic short dates in English order ("ديسمبر 7") are NOT fixed
- `lib/utils/shortDate.ts:6` uses the pattern `'MMM d'`; for Arabic, `formatLocalized` turns it into `'MMMM d'` and gives "ديسمبر 7". There are 69 call sites.
- The doc comment at `shortDate.ts:4` promises "22 سبتمبر". `hooks/useLocalizedFormatters.ts:31` already uses `'d MMMM'` for Arabic, so the app now shows both orders.
- Fix: `locale === 'ar' ? 'd MMMM' : 'MMM d'` in `shortDate`.

### P2-5 [5] Arabic strings interpolate `N%` with no isolate: about 100 strings, systemic
- Static count: about 100 Arabic copy lines with `${x}%` / `{n}%` and no isolate. Across all Arabic copy, about 1,300 interpolations have no FSI/LRI/RLM. Only `goalsLtCopy` (2), `accountsLtCopy` (3) and `topUpMergeCopy` isolate anything.
- Main-screen examples:
  - `budgetPage/overviewCopy.ts:174-175` `` `▲ ${p}% عن الشهر الماضي` ``
  - `budgetPage/blocksCopy.ts:249` `` `${p}% من الخطة` ``, `:257` `` `... ${p.percent ?? 0}% مستخدم` ``
  - `budgetPage/chromeCopy.ts:179-180` `` `السكن يأخذ ${p.percent}% من دخلك` ``
  - `debtsSubsLtCopy.ts:506`, `debtsV9Copy.ts:268` `` `${p}% من حد ${l}` ``
  - `flowLtCopy.ts:238`, `goalsLtCopy.ts:306,351`, `savingsV9Copy.ts:131`
  - `insightsLtCopy.ts:294,316,317,349,350,364`
  - `dictionaries/ar.ts:1725-1726,1762,1765,1794-1837` (insights)
  - `dictionaries/ar.ts:2828,2846,2864,3060,3097,3117` (goals and savings)
  - `planner/plannerCopy.ar.ts:116` `"{n}% معروف"`
- Fix: add one `pct()` helper that returns `⁦${n}%⁩` and use it in every Arabic template.

### P2-6 [5] Account and bank names in Arabic Debts prompts have no isolate
- `lib/i18n/dictionaries/ar.ts:1537-1547` (`fPrincipalLeft`, `fPrincipalArrived`, `fPrincipalOutHint`, … `` `الفلوس دي خرجت من ${a} دلوقتي؟` ``), rendered in `components/features/debts/redesign/AddBorrowForm.tsx`.
- The Latin account name ("CIB Current") followed by "؟" or "دلوقتي" reorders in the LTR shell.
- The same pattern is in the subscription status lines `debtsSubsLtCopy.ts:635-636` (merchant `${n}`).
- Fix: FSI/PDI around `${a}` and `${n}`.

### P2-7 [3] Register clash on the Debts screens (Egyptian colloquial among Modern Standard Arabic)
- Rule: `docs/COPY_GLOSSARY.md:3` says "Arabic is simple Modern Standard Arabic".
- `lib/i18n/debtsSubsLtCopy.ts:612` `'بتسدد كامل كل شهر'`, `:613` `'أيوه' / 'لأ' / 'مش متأكد'`, `:622` `'اتسدد حتى الآن'` (colloquial verb with MSA "حتى الآن" in one string), `:626` `'إزاي سددته'`, `:628` `'الديون اللي تسددها تظهر هنا.'`. The rest of the file is MSA (e.g. `:500`, `:531`).
- `dictionaries/ar.ts:1537-1547` (AddBorrowForm) is fully colloquial (`'هيقل بالمبلغ ده، ومش هيتحسب'`).
- `debtsV9Copy.ts:277` `` `${cur} اتسدد` ``.
- Fix: rewrite in MSA ("تسدّده كاملًا كل شهر", "نعم / لا / لست متأكدًا", "كيف سدّدته").

### P2-8 [3] Register clash in the payment-method sheet
- `lib/i18n/dictionaries/ar.ts:2728` `'مصروفاتها اللي فاتت واللي جاية هتتحسب على {account}.'`, `:2729` `'... مش هتتحسب ... تاني.'`, `:2731` `'الدين بتاعها ... هيتشال كمان'`
- Rendered at `components/features/payments/PaymentMethodSetupSheet.tsx:306` and `components/features/accounts/useCardDeleteBody.ts:17`. The rest of that sheet is MSA.
- Fix: MSA ("ستُحتسب مصروفاتها السابقة والقادمة على …").

### P2-9 [3] Register clash on accounts and chat
- `lib/i18n/accountsLtCopy.ts:445` `'اضغط المبلغ لما تعدّ الكاش اللي معك'`, `:470`, `:501`, `:509` `'الكاش اللي معك'` (AddAccountSheet.tsx:203, AccountDetailSheet.tsx:199). The file is otherwise MSA.
- `lib/i18n/buddgyChatCopy.ts:178` `dismiss: 'مش دلوقتي'` (ProposalCard.tsx:93), `:192` `'تمام. ده اللي هضيفه:'`.
- `buddgyCardCopy.ts:155` `'حاجة واحدة لسه محتاجها'`.
- Fix: "النقد الذي معك", "ليس الآن", "حسنًا، سأضيف:".

### P2-10 [3] Internal tool name `get_insights` appears in text the user sees
- `lib/i18n/insightsLtCopy.ts:192` EN and `:326` AR (`makePlan.seed`)
- `dictionaries/en.ts:1759` and `ar.ts:1772` (`insights.explain.seed`)
- The seed is put into the chat input box (`hooks/useBuddgyChat.ts:458`), so the user reads "استخدم get_insights".
- Fix: drop the tool name from the seed and route the tool through the system prompt.

### P2-11 [2] English-only AI error messages reach Arabic users
- `lib/ai/generateWithFallback.ts:27` `'Taking a quick breather — try again in a moment 😊'`, `:99` `'AI is currently unavailable. You can still set up your budget manually using the category editor above.'`, `:110` `` `Oops, something didn't go as planned (${status})` ``
- `lib/ai/formatAiProxyError.ts:25-28` (Gemini, API key, Admin throttle jargon)
- Thrown as `Error.message` to the chat (`lib/ai/gemini.ts:524`, `lib/goals/goalChat.ts:74`). This also breaks the glossary tone rule: no "Oops", no jargon, no emoji in errors.
- Fix: localized keys in `buddgyChatCopy`.

### P2-12 [2] Server English `error` strings take precedence over localized fallbacks
- `components/receipt/ReceiptScanSheet.tsx:149` `err?.error || rc.errors.scanFailed(...)`. The server sends `'AI returned unreadable response'` (`app/api/receipt/scan/route.ts:327`).
- `hooks/useProfilePage.ts:136` `body?.error || t.profile.deleteAccountError`
- `lib/voice/transcribeAudio.ts:83` `err?.error || errors.transcriptionFailed(...)`
- Fix: map server `code` values to copy keys; never show `error` raw.

### P2-13 [2] Pro card marks stay in English in Arabic
- `lib/i18n/rewardsCopy.ts:681` `markTrial: 'PRO TRIAL'`, `:692` `includedMark: 'INCLUDED'` (AR section), rendered at `components/features/billing/ProStateView.tsx:186,198`.
- `components/features/tour/ProReveal.tsx:71` already swaps the trial mark for Arabic (`r.profile.trial`), so the two screens disagree. `ProReveal.tsx:82` still shows `includedMark`.
- `rewardsCopy.ts:857-858` `'FOUNDER'`, `'FOUNDERS CLUB'` are the same case.
- Fix: Arabic marks ("تجربة برو", "مشمول", "المؤسس").

### P2-14 [2] Budget line sheet shows the engine's English rationale
- `lib/budget/engine.ts:286-288,448,505-508,533` (e.g. `` `Your 3-month average of ${money(avg)}, at ${trimPct}%` ``)
- `lib/budget/validate.ts:55` `'Unassigned money flows to your safety net'`
- Stored on the line and rendered as-is at `components/features/budget/sheets/LineSheet.tsx:176` (no locale). `engine.ts:325` also formats money code-first.
- Fix: store a key plus params and render through `budgetPage` copy.

### P2-15 [4] Two money orders in the UI
- Rule: `lib/utils/formatters.ts:96-101` (`withCurrency`) says number then code, "5,500 EGP", in every language.
- `formatCurrency` (same file `:115-136`) emits code first, "EGP 500". It is still used for user-visible money at:
  - `components/features/flow/useFlowLedger.tsx:181`
  - `components/features/budget/builder/BuilderBlockStep.tsx:42`
  - `components/features/budget/studio/StudioPage.tsx:101`
  - `components/features/subscriptions/CancelSubscriptionSheet.tsx:63`
  - `components/features/subscriptions/SubscriptionRow.tsx:35`
- Fix: use `formatAmount` (or `withCurrency`) at these sites.

### P2-16 [4] Arabic-Indic digits where the app rule is Latin digits
- Rule: `lib/i18n/dateFormat.ts:9` `intlTag` uses `ar-EG-u-nu-latn`.
- These sites call bare `'ar-EG'` and get "٧ ديسمبر":
  - `lib/ai/quotaDeniedCopy.ts:32` (sparks reset date)
  - `lib/ai/quotaDeniedCopy.ts:36` (limit reset time)
  - `components/features/ai-chat/cards/pickers/DatePick.tsx:28`
- Fix: `intlTag(lang)`.

## P3

### P3-1 [1] Dead dictionary keys still contain loan / قرض
- `dictionaries/en.ts:79` (`tour.debug.debt.type.body` `'Personal loan, ...'`), `:1094`, `:1113` (`debtDescriptionPlaceholder: 'Notes about this loan'`), `:1582` `"e.g. Mom’s loan"`, `:1586` `'Wedding loan'`
- `dictionaries/ar.ts:85`, `:1101`, `:1120`, `:1599`
- No render site was found for `tour.debug`, `debtDescriptionPlaceholder` or `addDebt.placeholder*`.
- Fix: delete or reword, so a future reuse does not ship the word.

### P3-2 [3] Glossary and code disagree on "pocket"
- `docs/COPY_GLOSSARY.md:22` says pocket = محفظة.
- The app uses جيب / الجيب / الجيوب (about 118 hits, e.g. `savingsV9Copy.ts:123`, `goalsLtCopy.ts:326`) and keeps محفظة for e-wallets (`dictionaries/ar.ts:432`, `savingsFormsCopy.ts:186`).
- The code is consistent. Fix: update the glossary to جيب.

### P3-3 [3] "Remove" translated as حذف (the glossary keeps حذف for Delete)
- `dictionaries/ar.ts:3635` `duplicateRemove: 'حذف'` (EN `'Remove'` at `en.ts:3619`)
- `planner/plannerCopy.ar.ts:332` `"build.remove": "احذف"`
- Fix: "إزالة", or change the EN to "Delete" where the item really goes.

### P3-4 [3] Inconsistent register and terms across screens
- The Insights area is entirely colloquial: `insightsLtCopy.ts:274-410` and `dictionaries/ar.ts:1707-1840` (`'الفلوس راحت فين'`, `'دي جزء من Pro'`, `'شوف Pro'`, `'مش دلوقتي'`). Every other area is MSA.
- "Not now" has three Arabic forms:
  - `'ليس الآن'` (×8, e.g. `chromeCopy.ts:166`, `ar.ts:1461`)
  - `'مش دلوقتي'` (`ar.ts:1718`, `buddgyChatCopy.ts:178`)
  - `'لاحقًا'` (`closeCopy.ts:72`)
- "Borrow" is اقتراض / سلف / سلفة. "Cash" is كاش / نقد / نقدي (`buddgyCardCopy.ts` `payWith.cash` = "كاش" vs `ar.ts:433` `typeCash` = "نقد").
- English tone: emoji and "!" outside celebrations, e.g. `en.ts:1052-1053` `'(Late!)'`, `'(Missed!)'` (blame-y; likely legacy) and `en.ts:1299` `'No active debts — you are crushing it!'`. "Please" appears in 2 strings (`plannerCopy.en` `state.please_type_the_amount_in`, `en.ts` `profile.deleteAccountError`).
- Fix: pick one register (the glossary says MSA) and one term per concept; add them to `COPY_GLOSSARY.md`.

### P3-5 [4] `%` and `٪` mixed, sometimes on the same screen
- Budget studio: `budgetPage/studioCopy.ts:242` `` `${pct}% معروف` `` vs `:250` `` `يكفي، ابنِ الآن (${percent}٪)` ``.
- Debts: `ar.ts:1348` `` `${pct}٪ مسدد` `` vs `ar.ts:1391` `` `سُدد ${pct}%` ``.
- Usage: `ar.ts:467` `` `مستخدم ${p}٪ من الحد` `` vs `ar.ts:1442` / `debtsSubsLtCopy.ts:506` `` `${p}% مستخدم` ``.
- Also `flowCopy.ts:34,35,39`, `ar.ts:2222,2446-2447`, `buddgyChatCopy.ts:212,216`, `settingsHubCopy.ts:478,539`.
- Fix: one symbol app-wide, via the `pct()` helper in P2-5.

### P3-6 [4] Number and date formatting that bypasses the formatters
- `app/(app)/settings/memory/page.tsx:76` `` `${n.toLocaleString('en-US')} ${currency}` ``
- `components/features/income/IncomeTemplatePicker.tsx:47` `{s.amount.toLocaleString('en-US')} {s.currency}`
- `components/features/savings-v3/AssetFormSheet.tsx:203` hard-codes `` `${fmtNum(v)} EGP` ``
- `components/features/rewards/pageParts.tsx:46` `toLocaleDateString('en-GB').toUpperCase()`, so an English month shows in Arabic
- Fix: `formatAmount` and `formatLocalized`.

### P3-7 [2] iOS Shortcuts instructions name English iOS labels
- `components/onboarding/sms/ShortcutsScenes.tsx:58-72,106` (`'New Automation'`, `'Message'`, `'Next'`)
- `dictionaries/ar.ts` `smsSetup.*` / `smsTracking.guide.*` (`'Message Contains'`, `'Run Immediately'`, `'Done'`)
- These are correct for an English iPhone and wrong for an Arabic one.
- Fix: note "(بالإنجليزية في iOS)" or give both labels.

### P3-8 [6] Truncation risk: Arabic at least 1.6× the English length, with a clipping render site
The character count overstates the risk, because Arabic glyphs are narrower. Only these render sites were confirmed.

| # | String (EN → AR, ratio) | Copy | Render site |
|---|---|---|---|
| 1 | "Buddgy & AI" → "بادجي والذكاء الاصطناعي" (2.09) | `settingsHubCopy.ts:176` / `:399` | `components/features/settings/hub/SettingsSearch.tsx:201` (`truncate`) |
| 2 | "About 10x the AI" → "حوالي 10 أضعاف الذكاء الاصطناعي" (1.94) | `rewardsCopy.ts:413` / `:756` | `app/(app)/settings/pro/usage/page.tsx:111` (`shrink-0 whitespace-nowrap` pill in a `justify-between` row: overflows rather than truncates) |
| 3 | "new account" → "حساب جديد، سننشئه لك" (1.82) | `accountsLtCopy.ts:351` / `:561` | `components/features/payments/PaymentMethodSetupSheet.tsx:493` (`truncate`) |
| 4 | "Pick a date" → "اختر تاريخًا واحصل على وتيرة" (2.55) | `dictionaries/en.ts:3132` / `ar.ts:3140` | `components/features/goals/GoalsEmpty.tsx:189` (`line-clamp-2`) |
| 5 | "A deposit" → "مقدّم في المتناول" (1.89) | `en.ts:3134` / `ar.ts:3142` | `GoalsEmpty.tsx:189` |
| 6 | "Pending" → "قيد الانتظار" (1.71) | `en.ts:3482` / `ar.ts:3498` | `components/features/flow/useFlowLedger.tsx:507` (`shrink-0` badge squeezes the truncated title) |

Fix: shorter Arabic ("بادجي والذكاء", "10 أضعاف", "حساب جديد", "حدد موعدًا", "معلّق").

### P3-9 [7] Brand casing and spelling
- "Buddget" with a capital B: `budgetPage/studioCopy.ts:165` `'In Buddget'`, `:280` `'في Buddget'`. Everywhere else it is lowercase "buddget". (`ar.ts:3282` `'Buddget SMS'` is the Shortcut's own name.)
- Arabic writes the brand two ways:
  - "بادجت" (about 105 lines) vs Latin "buddget" (14 lines: `accountsLtCopy.ts:579`, `goalsEmptyCopy.ts:25`, `goalsLtCopy.ts:410`, `lightTouchCopy.ts:92`, `wealthLtCopy.ts:83`, `topUpMergeCopy.ts:98`, `tourCopy.ts:493,502`, `tourStartCopy.ts:123,147`, `ar.ts:2207,3240,3272`)
  - "بادجي" (88) vs "Buddgy" (`debtsSubsLtCopy.ts:635-674`, `insightsLtCopy.ts:308,331,381`, `goalsLtCopy.ts:480`)
  - "برو" (95) vs "Pro" (`ar.ts:1718,1743,1745,1746`, `insightsLtCopy.ts:303,305,381,388,403`)
- Fix: one spelling per name in the Arabic glossary.

### P3-10 [7] Arabic plural and wording slips
- `budgetPage/flowCopy.ts:90` `'وجدنا {n} فواتير ...'` and `:102` `'وجدنا {n} ديون ...'`. The variants at `:178-185` cover only 1 and 2, so for 11 or more the plural is wrong ("12 فواتير").
- `tourCopy.ts:493` `'ابدأ استخدام buddget'` vs `:502` `'ابدأ باستخدام buddget'`.
- Fix: `arPlural`.

### P3-11 [7] Whitespace and punctuation
- `dictionaries/ar.ts:705` `savingsSubAccounts: 'المدخرات '` (trailing space)
- `smsTracking.guide.cta` has a double space before "→" in both languages
- `ar.ts` mixes `...` (e.g. `expenses.searchPlaceholder`, `auth.loadingSignIn`) and `…` (`voiceCopy`)
- Fix: trim, and use `…`.

### P3-12 [2] (folded into P3-4) Pro "mark" casing in English
- `rewardsCopy.ts:338,349,514-515` shouting caps (`'PRO TRIAL'`, `'INCLUDED'`, `'FOUNDERS CLUB'`) are probably a card-design choice. They are listed only because the Arabic twin is identical; see P2-13.

---

## "loan" hits that are not user-visible (checked)
- DB enum and mapper: `lib/supabase/database.types.ts:7625,7893` (`"loan"`); `lib/supabase/remote/mappers/debtMapper.ts:24,31`.
- Type and kind keys: `lib/budget/planView.types.ts:70`, `lib/budget/facts.ts:114`, `lib/budget/engine.ts:43,46`; flow option key `loan` and node ids `loanBalance` / `loanMin` / `loanApr` (`lib/budget/flow/nodes.ts:74,79-81,165`, `derive.ts:46,54,73`, `situationAi.ts:118`).
- Fact names in `lib/budget/flow/toFacts.ts:176,182,187` (`'Loan'`, `'Student loan'`, `'Car loan'`). The studio displays the `studioCopy` names by id instead (P1-2). No other consumer was checked.
- Icon and category keys: `components/dashboard/CategoryIcon.tsx:67`, `components/features/budget/studio/optionIcons.ts:14`, `lib/expenses/categoryChip.ts:40`, `lib/sms/createSmsExpense.ts:82`.
- Input-matching regexes: `lib/sms/salaryEvidence.ts:32` (`سلف|قرض`), `lib/support/triage.ts:28` (`قرض`), `lib/ai/aiActionHandlers.ts:147`, `lib/budget/legacyUpgrade.ts:14`, `lib/planner/engine/options.ts:8` (alias `'A loan or instalment'`; the label shown is `'A debt or instalment'`).
- AI prompt: `lib/budget/situationAi.ts:74`.
- Comments: `NewGoalFlow.tsx:56`, `DebtGoalPrompt.tsx:22`, `SimpleMonthSheet.tsx:37`, `PayDebtForm.tsx:24`, `useDebtTabData.ts:182`, `planner/engine/*`, `debts/principalLeg.ts:69`, `time/monthGrid.ts:39`, `savings/zakatInputs.ts:67`, `debts/debtFamily.ts:14` (states the rule: "Loan is deliberately absent").
- Test fixtures and seeded user text: `lib/planner/__fixtures__/**` (`'Loan from Egyptian bank'`, Arabic "loan عليا"). This is user data.
- `dictionaries/ar.ts:1495` `'مبلغ اقترضته أو أقرضته'` and `debtsV9Copy.ts:294,314` `'أقرضت'` are verbs ("borrowed / lent"), which are allowed.
- `public/`: no hits.

## Checked and clean
- **Key parity:** across 77 EN/AR copy sets (12,801 leaves, including every `*Copy.ts`, `budgetPage/*`, `planner/*` and the dictionaries), no key is missing in either language, no Arabic string is empty, and no function leaf throws for the sample arguments.
- **Untranslated Arabic leaves:** the only Arabic leaves with no Arabic script are brand or code tokens (`'Pro'`, `'PRO'`, `'SMS'`, `'CIB'`, `'EGP 165.00'`, `'App Store'`, `'Google Play'`, `'support@buddget.app'`, settings-search keyword arrays) plus the marks in P2-13.
- **Budget flow options:** every `nodes.ts` option has an Arabic label in `flowCopy.ts`. The raw-key fallback at `flowCopy.ts:197` is not hit today.
- **Placeholders:** no `TODO`, `FIXME`, `lorem` or `TBD` in copy. Every `{slot}` in the dictionary that is rendered is filled at its call site (`fillSlots` / `.replace`). The `{b}` in `rewardsCopy` is a bold marker on purpose.
- **Typo pass:** no common English misspellings; no doubled words (EN/AR) apart from the deliberate "بندًا بندًا".
- **English hard-coded JSX:** no hard-coded English text, `aria-label` or `placeholder` in `src/components` and `src/app` (excluding `features/admin`, `site/` and the dev-only `MembershipGallery.tsx`). The legal pages ship Arabic versions (`legal/*/sections/ar/*`).
- **Dates:** `formatDate` / `formatMonth` and the other English-only formatters in `lib/utils/formatters.ts` are not called from UI. The call sites use `useLocalizedFormatters`.
- **"Oops":** no "Oops" or exclamation in i18n error copy. The only "Oops" is in `lib/ai/generateWithFallback.ts:110` (P2-11).
- **Goals hero (known item):** fixed at `goalsLtCopy.ts:288` and `:323` (`⁦${pct}%⁩`), rendered at `components/features/goals/GoalsHero.tsx:61`.

## Method
- Copy loading: Node 22 with `--experimental-strip-types` and a resolve/load hook (`@/` mapped to `src/`; `react` and `@/lib/i18n` index stubbed so the `use*Copy()` hooks return EN and AR; `date-fns` read from the main checkout's `node_modules`, read-only). Every module under `src/lib/i18n` (not tests) was imported. Leaves were paired by key path, and function leaves were called with the samples `('LATN','LATN2','LATN3')`, `(7,'LATN',…)`, `(7,8,9)` and an object of params. Scripts are in `/tmp/claude-0/s/657062393614/scratchpad/c3tools/`; no network call.
- Forbidden word: `grep -rniE "\bloans?\b"` and `grep -rnE "قروض|قرض|سلف|سلفة|القرض"` over `src/` and `public/`.
- Untranslated text: Arabic leaves with no `[؀-ۿ]`; Latin words inside Arabic leaves (`[A-Za-z][A-Za-z'.-]*`), tallied per word.
- Register: per-file counts of Egyptian markers (`عايز|مش|إيه|إزاي|كده|دلوقتي|بتاع|عشان|علشان|اللي|فين|ليه|ده|دي|زي|كمان|لسه|حاجة|هتـ…|بتـ…`, MSA words like `بتاريخ` / `هناك` excluded) against MSA markers (`هل|ليس|لم|لن|الآن|هذا|التي|الذي|لديك`), then reading each colloquial hit.
- Bidi: Arabic lines matching `\$\{…\}%|\{x\}%|\d+%` without `⁦|⁨|‏`; Arabic function outputs that contain a Latin sample token without isolates; render-site `dir` checked by reading the JSX.
- Number and date: `toLocaleString|toLocaleDateString` without `intlTag` / `nu-latn` / `'en'`; `formatCurrency(` call sites; `` `${cur} ${n}` `` and `'EGP '` literals; date-fns `format(` with month patterns outside `formatLocalized`.
- Truncation: Arabic-to-English character ratio of at least 1.6 on strings of 3 to 40 characters, matched to JSX lines (±3) with `truncate|whitespace-nowrap|line-clamp`, then read by hand. Key-name matching is noisy, so only confirmed sites are listed.
- Docs read: `docs/COPY_GLOSSARY.md`, `docs/ARABIC_REVIEW.md` (head), `git show c1907163`.

Facts for memory (from this review, not from memory): `docs/COPY_GLOSSARY.md` is the copy and tone rule (Arabic is simple MSA, app LTR, calm error pattern) and it is stale on "pocket". `lib/utils/formatters.ts` `withCurrency` sets the "number then code" rule. `lib/i18n/dateFormat.ts` `intlTag` sets the Latin-digit rule.
