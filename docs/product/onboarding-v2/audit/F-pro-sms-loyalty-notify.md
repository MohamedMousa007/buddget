# F. Pro card, Loyalty/Invites, SMS setup, Notifications: exact reproduction audit

Source of truth: this worktree (HEAD 3af67ca4). Paths are repo-relative. Tailwind strings are verbatim; CSS-module class names (`s.xxx`) map to the verbatim CSS pasted in the appendices. Theme tokens (`--color-brand-*`, `--color-hero-from` #0E9384, `--member-gilt-*`) live in `src/app/globals.css` (lines ~250-340).

IMPORTANT DRIFT: `docs/store/app-store/05-pro-card-trial-1128x711.png` and `06-pro-card-member-1128x711.png` show an OLD teal-aurora card (sparkle icon + "PRO", bottom-left "Day 1 / 30" + bottom-right "Moves to Free Dec 16"; member: "Member since Nov 17, 2026" / "Renews Nov 17, 2027"). The shipped component is the pearl (light) / obsidian (dark) card below, with the b-monogram, wordmark and gold mark. Reproduce the CODE, not the store art.

---------------------------------------------------------------------------------------------------
## 1. Pro card with flip

### 1.1 Files
- Page: `src/app/(app)/settings/pro/page.tsx` (shell title = `c.state.title` "Plan and billing", lead = `<ProMark size="lg">`; below the state view a `SettingsSection` row "Usage" -> `/settings/pro/usage`).
- State view (trial + member): `src/components/features/billing/ProStateView.tsx` (`ProStateView`, `WelcomeToPro`). Free account shows `PlansView.tsx` instead (trial CTA "Start 30 days free").
- Card: `src/components/features/membership/ProMemberCard.tsx` (front/back), `FlipCardRig.tsx` (3D rig, `CardFace`, `CardSpotlight`), `cardParts.tsx` (`Wordmark`, `CardTicks`, `CardBillLine`, `CardFacts`), `flipPhysics.ts` (spring), `cards.module.css`, `ProMark.tsx`+`ProMark.module.css`, `TierBadge.tsx`, `ProMonthPanel.tsx`, `ProPlanRow.tsx` (settings-hub row).
- Copy: `src/lib/i18n/rewardsCopy.ts` -> `plan.card`, `plan.keep`, `plan.month`, `plan.manage`; `src/lib/i18n/membershipCopy.ts` -> `mark`, `row`, `state`, `welcome`.

### 1.2 JSX structure (Pro page, trial/member)
```
<PageStack>                                  // div.flex.flex-col.gap-[22px]
  <CardSpotlight hint={p.card.tap}>          // div.s.spot  > {children} + <p dir=auto class=s.tap>
    <ProMemberCard className={cardFinishClass(...)} flipLabel={p.card.flip} front={...} back={...}/>
  </CardSpotlight>
  [issue? PromptBanner warning]  [barNote p]
  {trial ? <MembershipPanel className="grid gap-3.5 p-4"> keep block + plans + invite ghost button </MembershipPanel>}
  {recap = <ProMonthPanel/>}                // "Pro this month" / "So far with Pro" (trial)
  <InviteCta/>
  {!trial && SettingsSection > SettingsRow(ArrowRightLeft "Change plan"); canCancel: SettingsSection > SettingsRow(CircleX destructive "Cancel subscription"); <Fine>Billed by {store}</Fine>}
</PageStack>
```
FlipCardRig DOM (verbatim):
```
<div class="rig [dimmed] {cardFinish}" data-flipped>        // 100% x 236px, perspective:1100px, grid place-items-center
  <div class="floor" aria-hidden/>                           // 270x26 blurred ellipse floor shadow
  <div class="lift">                                         // preserve-3d, JS sets transform translateY
    <div dir="ltr" class="mcard">                            // 322px wide (max 100%), aspect-ratio 1.586, preserve-3d, JS sets rotateY/rotateX/scale
      <div class="slot">FRONT</div>                          // backface-visibility hidden
      <div class="slot slotBack">BACK</div>                  // transform: rotateY(180deg)
    </div>
  </div>
  <button class="hit" aria-label={flipLabel} aria-pressed/>  // flat full-card tap target outside 3D tree
</div>
```
Face: `<div class="face obsidian hairline" data-finish="obsidian">{children}<span class="sheen"/><span class="glare"/></div>`.

FRONT (`ProMemberCardFront`):
```
<CardFace finish="obsidian">
  <div class="grain"/>
  <div class="monogram" aria-hidden>b</div>
  <div class="cin">
    <div class="chead"><span dir=ltr class="wm">bud<b>d</b>get</span><span dir=auto class="goldmark">{mark}</span></div>
    <div class="cname"><strong dir=auto>{name}{tier && <TierBadge size=20/>}</strong><span dir=auto>{planLine}</span></div>
    <div class="cfacts"> 3x <div><span dir=auto>{label}</span><b dir=ltr>{value}</b></div> </div>
  </div>
</CardFace>
```
BACK (`ProMemberCardBack`):
```
<CardFace finish="obsidian"><div class="grain"/>
  <div class="cin">
    <div class="chead"><span class="goldmark">{mark}</span><Wordmark/></div>
    <ul class="blist"> <li><span dir=auto>{item}</span></li> x4 </ul>      // li::before = teal check tick
    <div class="bill"><span dir=auto>{start}</span><span dir=auto>{end}</span></div>
  </div>
</CardFace>
```

### 1.3 Motion (flipPhysics.ts, all verbatim constants)
- Tap toggles `target` 0<->180. Per 60 Hz step (STEP_MS=1000/60): `flipV += (target-flip)*0.06; flipV *= 0.8; flip += flipV` (damped spring, slight overshoot). Pointer easing `px += (tx-px)*0.12`.
- Frame: `lift = translateY(${sin(t*1.05)*5 - turning*14}px)`; `card = rotateY(${flip + px*11*dir}deg) rotateX(${-py*8 + sin(t*0.8)*1.6}deg) scale(${1+turning*0.07})`; `turning = sin(clamp(flip,0,180)/180*PI)`; `floor = translateX(-50%) scale((1-turning*.35)*(1-float/70), 1-turning*.2)`, opacity `.9-turning*.4`.
- Sheen vars: `--sx: -60%+(flip/180)*120%+px*15`, `--sa: .18+turning*.7`; hover light `--mx --my --ga` (mouse only; touch never tilts).
- Past 90deg: front slot `visibility:hidden`, back `visible` (WebKit mirror bug BDG-003). Idle = gentle float + wobble. Reduced motion: still card, faces swap instantly.
- Pure-CSS substitute for the mockup: `.mcard{transition:transform .9s cubic-bezier(.3,1.4,.4,1)}` + toggle `rotateY(180deg)`, plus a 6s `translateY(+-5px)` float.

### 1.4 States and copy (EN | AR), from `rewardsCopy.plan.card` / `membershipCopy`
| Field | EN | AR |
|---|---|---|
| mark (member) | PRO | PRO |
| mark (trial) | PRO TRIAL | PRO TRIAL |
| planLine trial | 30-day trial · No card on file | تجربة 30 يوماً · بلا بطاقة مسجلة |
| planLine member | Pro Yearly · Billed by the App Store (`Pro {period} · Billed by {store}`; stores: "the App Store" / "Google Play") | برو السنوي · الدفع عبر App Store (`برو {period} · الدفع عبر {store}`) |
| planLine promo | buddget Pro · A gift from buddget | بادجت برو · هدية من بادجت |
| fact labels | Member since / **Trial ends** (trial), **Renews** (member), **Pro until** (ending) / Member | عضو منذ / تنتهي التجربة / يتجدد / برو حتى / العضو |
| fact values | `cardDate()` = en-GB upper-case "17 NOV 2026" (even in AR); member no. = 4-digit zero-pad "0427" | same |
| back mark | INCLUDED | INCLUDED |
| back list (pct=15) | About 10x the AI / The Buddgy Advisor / Unlimited plans and View balance / 15% more Sparks in every pack | حوالي 10 أضعاف الذكاء الاصطناعي / مساعد بادجي / خطط وعرض رصيد بلا حد / 15% سبارك إضافية في كل باقة |
| back bill TRIAL | `Then {price} / year, if you choose` · `No charge yet` | `ثم {price} في السنة، إن اخترت` · `لا خصم بعد` |
| back bill MEMBER | `{price} / year` or `/ month` · `Next {date}` (or `Ends {date}` if cancelled) | `{price} في السنة` / `في الشهر` · `التالي {date}` / `ينتهي {date}` |
| flip aria | Your buddget Pro membership card. Tap to flip | بطاقة عضويتك في بادجت برو. اضغط لقلبها |
| hint under card | Tap the card to view details | اضغط على البطاقة لعرض التفاصيل |

Trial user sees: front "PRO TRIAL", "30-day trial · No card on file", facts = Member since {signup date} | Trial ends {end date} | Member {0427}. Days left appear in the settings-hub row (`ProPlanRow`): title "Pro trial", sub `Ends in {n} days` / "Ends today" (AR `ينتهي خلال {n} يوماً` / `ينتهي اليوم`), pill "Keep Pro" (warn tone) when <= TRIAL_ENDING_DAYS (see `lib/billing/proRow.ts`), else chevron. Free state row: "buddget Pro" / "More Buddgy, unlimited budgets", pill "Try free". Day counter ("Day 3 of 30") exists in `plan.manage.dayOf` and `membershipCopy.plans.trial.day/movesToFree` (used by the plans/trial widgets, not the card face).

### 1.5 Sections below the card on the Pro screen (in order)
1. **Trial only: "Keep Pro" panel** (`MembershipPanel className="grid gap-3.5 p-4"`): `SectionTitle` "Keep Pro after {date}" / `Sub` "On {date} your account goes back to Free. Choose a plan and nothing changes." (AR `احتفظ ببرو بعد {date}` / `في {date} يعود حسابك إلى المجاني. اختر خطة ولن يتغير شيء.`); `PlansBlock` (Yearly | Monthly, label "Choose a plan", "Best value · save {pct}%", "{price} a month, billed yearly", "Cancel any time"); `<Button size="cta-block" className="font-bold">Keep Pro</Button>` (AR احتفظ ببرو); ghost link "Not ready to pay? Invite a friend and keep Pro another week" (`text-[0.8125rem] font-semibold text-[var(--color-brand-primary-ink)]`).
2. **ProMonthPanel** (`section.valp`): kicker "So far with Pro" (trial) / "Pro this month"; h3 "Pro went **7x** further than Free would have" (b = mono, primary-ink) / "Pro took you past Free's limit this month" / "You're inside Free's limits so far"; sub "You passed every Free limit, and nothing stopped you." / "You passed 2 Free limits, ..." / "Pro's room is there when you need it."; 2-col grid of 4 tiles (value mono 1.625rem, optional delta "+18%" in non-trial, label, 6px bar `.vbar` teal gradient fill with gold tick `u` at the Free cap %, caption row "You" | "Free stops at <b>30</b>"). Tile labels: Buddgy answers / Receipts scanned / AI credits used / View balance. AR: برو هذا الشهر / حتى الآن مع برو / `برو ذهب بك {b} أبعد مما كان سيصل إليه المجاني` / أنت / `المجاني يتوقف عند {b}` / إجابات بادجي / إيصالات ممسوحة / رصيد الذكاء الاصطناعي المستخدم / عرض الرصيد.
3. **InviteCta** (see 2.4).
4. **Member only**: SettingsSection > SettingsRow "Change plan" (icon ArrowRightLeft; AR غيّر الخطة); second SettingsSection > destructive row "Cancel subscription" (CircleX); `<Fine>` "Billed by the App Store" centered fine print.
5. Page footer row: SettingsSection > "Usage" (Gauge icon, tone 2) -> `/settings/pro/usage`.
6. Free-account alternative (`PlansView`): "You're on Free" pill, "See what Pro adds to your money" / "Same app. More AI, the Advisor, and no limits."; comparison table (Free | Pro): Buddgy and receipts Limited/About 10x more; Advisor 1 a month/Whenever you ask; Budget plans 2/Unlimited; View balance 10 a month/Unlimited; Sparks packs Standard/+15% Sparks; footnote "SMS tracking stays free on every account."; CTA "Start 30 days free", fine "No card. On day 30 you move back to Free; nothing is charged." AR: أنت على المجاني / شاهد ما يضيفه برو لأموالك / التطبيق نفسه. ذكاء اصطناعي أكثر، والمساعد، وبلا حدود. / ابدأ 30 يوماً مجاناً / بلا بطاقة. في اليوم 30 تعود إلى المجاني؛ لن يُخصم شيء.

### 1.6 ProMark tile (settings row / page header lead)
`<span dir=ltr data-pro-mark={sm|md|lg} class="mark obsidian {sm 26px r8 | md 36px r12 | lg 64px r16}"><span class="b emb">b</span><span class="pro goldmark">PRO</span></span>`; CSS in `ProMark.module.css` (appendix C).

### 1.7 TierBadge SVG (shown after the name when the user has a tier; size 20 on card)
```
<svg width=SIZE height=SIZE viewBox="0 0 24 24" style="filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.45))">
 <defs><linearGradient id=M x1=0 y1=0 x2=1 y2=1>{metal stops evenly spaced}</linearGradient><linearGradient id=E x1=0 y1=0 x2=0 y2=1><stop offset=0 stop-color=#fff stop-opacity=.8/><stop offset=1 stop-color=#000 stop-opacity=.35/></linearGradient></defs>
 <path d="M12 2.6l7.8 4.5v9.8L12 21.4 4.2 16.9V7.1z" fill="url(#M)" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>
 <path d="M12 2.6l7.8 4.5L12 11.6 4.2 7.1z" fill="#fff" opacity=".18"/>
 [elite/founder: <path d="M12 1.6l8.6 5v10.8L12 22.4 3.4 17.4V6.6z" fill=none stroke="url(#E)" stroke-width="1.1"/>]
 {glyph}
</svg>
```
Metals (`tiers.ts`): silver `#f4f7f8 #a9b3b7 #ffffff #7f898d #e3e9eb`; emerald `#0b3d2c #39d79a #0f6a49 #8ff3c9 #0a3a2a`; diamond `#e6f8ff #8fd3ff #ffffff #b9a9ff #7cc8f0`; elite `#4f0510 #d0142f #ffc2c7 #a80d24 #3a030b` (ring); founder `#6b4f16 #edc463 #fff1c4 #0f6a49 #39d79a` (ring). Glyphs: chevron `<path d="M8 13.5l4-3.5 4 3.5" fill="none" stroke="#1b2224" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`; gem `<path d="M8.5 10.5h7l-3.5 5.5z M8.5 10.5l1.6-2h3.8l1.6 2" fill="none" stroke="#062a1e" stroke-width="1.3" stroke-linejoin="round" opacity=".8"/>`; diamond `<path d="M12 7.5l4 4.5-4 4.5-4-4.5z M8 12h8 M12 7.5v9" fill="none" stroke="#28406a" stroke-width="1.2" stroke-linejoin="round" opacity=".7"/>`; crown `<path d="M7.5 15.5h9l.8-6-3 2.4L12 8l-2.3 3.9-3-2.4z" fill="#2b0207" opacity=".72"/>`; crownstar = crown (fill #2a1d04) + `<circle cx="12" cy="13.4" r="1.1" fill="#39d79a"/>`.

---------------------------------------------------------------------------------------------------
## 2. Loyalty / Rewards / Invites (what it is, for a 1-2 sentence guide line)

- **Program**: Pro (30-day no-card trial, then monthly/yearly via store) + **Rewards** (points + weekly streak -> 5 tiers Silver, Emerald, Diamond, Elite, Elite Founder) + **Founders club** (first <=100 accounts, numbered gold card, credits, window closes 60 days after launch) + **Invites** (friend gets 37 days of Pro, no card; inviter gets 1 week of Pro or 500 Sparks per activated friend). Sparks = extra AI credits used only after a free/Pro limit. Spec: `docs/launch/PRO_REWARDS_SPEC.md`.
- **Points**: +10 kept week (x1.5 from week 4, x2 from week 8; a kept week needs 3 reviewed transactions), +10 budget set (monthly), +40 month fully tracked. Tiers by lifetime points: Silver 0, Emerald 300, Diamond 800, Elite 1,500 (needs active Pro; trial counts). Spending points (repair a missed week 120, freeze 80, card finish 150, Buddgy look 120) never lowers tier.
- **Routes/components**: `/settings/rewards` -> `src/components/features/rewards/RewardsView.tsx` (+ `membership/LetterpressTierCard.tsx`, `HotStreakCard.tsx`, `TierLadder.tsx`, `PointsList.tsx`, `AvatarBadge.tsx`); `/settings/invite` -> `src/app/(app)/settings/invite/page.tsx`, `membership/GuestPassCard.tsx`, `InviteBlocks.tsx`, `components/features/invite/InviteCta.tsx`; `/settings/founders` -> `FounderSignatureCard.tsx`; hub group "Membership" -> `components/features/settings/hub/MembershipRows.tsx` (Pro row, Rewards row with TierBadge chip, InviteCta, Founders row for founders/beta). Public landing `/i/<code>` (`src/app/i`). State from `useBillingStore().me.rewards`.
- **Rewards screen layout (top to bottom, `PageStack`)**: (1) `CardSpotlight` + `LetterpressTierCard` on the same FlipCardRig: front = tier name foil, "{lifetime} pts", user name, progress bar, "{n} pts to Emerald", "Tier 2 of 5"; back = "{Tier} perks" + 3 perks + footer "Member 0427 · Since Nov 2026"; hint "Tap the card to see its perks". (2) `HotStreakCard`: "{n}-week streak", "Your best is N weeks", "+pts points this streak", 12-week strip (kept/frozen/missed), "Next bonus at 4 weeks · x1.5", "{n} freezes left". (3) `InviteCta`. (4) Section "Tiers": ladder (badge, name, description, threshold, "you're here"), fine "Elite is part of Pro. A founder who reaches Elite becomes Elite Founder." (5) "Your badge across buddget": 2 cards (Profile avatar with corner tier; Settings row). (6) "Earn points": Keep your week +10 (x1.5 from week 4, x2 from week 8) / Set your budget +10 (Once a month) / Track a full month +40. (7) "Spend points": "{n} points to spend" + rows Repair a missed week (120 pts) / A streak freeze / A card finish / A Buddgy look; fine "Spending points never lowers your tier. Tiers use the points you have earned in total."
- **Letterpress card per-tier stock/foil** are in `membership/tiers.ts` `TIER_PRESS` (Elite = crimson card).

### 2.1 Tier copy (EN | AR)
- Silver | الفضي: "Everyone starts here. Your card, badge and streak." | الجميع يبدأ من هنا. بطاقتك وشارتك وسلسلتك.
- Emerald | الزمردي: "A freeze every 4 kept weeks, and 10 Sparks when you arrive." | تجميد كل 4 أسابيع محفوظة، و10 سبارك عند الوصول.
- Diamond | الماسي: "With Pro, 20% more Sparks in every pack. 20 Sparks when you arrive." | مع برو، 20% سبارك إضافية في كل باقة. و20 سبارك عند الوصول.
- Elite | النخبة: "Pro members only. The crimson card and 30 Sparks." | لأعضاء برو فقط. البطاقة القرمزية و30 سبارك.
- Elite Founder | نخبة المؤسسين: "Founders who reach Elite. The highest tier there is." | المؤسسون الذين يبلغون النخبة. أعلى مستوى على الإطلاق.
- Perks arrays (card back): Silver ["Your badge after your name","Points and a streak for every real week","The points shop"]; Emerald ["A streak freeze every 4 weeks","10 Sparks when you arrive","Everything in Silver"]; Diamond ["20% more Sparks in packs, with Pro","20 Sparks when you arrive","Everything in Emerald"]; Elite ["The crimson card","Your Elite waits if Pro pauses","Everything in Diamond"]; Founder ["Your founder number on the card","A say in what we build","Everything in Elite"]. AR in `rewardsCopy.ts` lines 636-642.

### 2.2 Rewards copy (EN | AR) key strings
title Rewards | المكافآت; tap "Tap the card to see its perks" | اضغط على البطاقة لعرض مزاياها; rank "Tier {n} of 5" | المستوى {n} من 5; lock "Pro members only" | لأعضاء برو فقط; tiersTitle Tiers | المستويات; here "you're here" | أنت هنا; badgeTitle "Your badge across buddget" | شارتك في أنحاء بادجت; earnTitle "Earn points" | اكسب النقاط; spendTitle "Spend points" | أنفق النقاط; shop: Repair a missed week / A streak freeze / A card finish / A Buddgy look | إصلاح أسبوع فائت / تجميد للسلسلة / تشطيب للبطاقة / مظهر لبادجي; streak title "{b}-week streak" | سلسلة من {b} أسابيع; hubRow Rewards | المكافآت. Full blocks: `src/lib/i18n/rewardsCopy.ts` lines 441-511 (EN), 784-854 (AR).

### 2.3 Founders (EN | AR)
mark FOUNDER; clubMark FOUNDERS CLUB; thanks "With thanks for building buddget with us from the very first weeks." | شكراً لأنك بنيت بادجت معنا منذ أسابيعه الأولى.; "What founders get": Your number / Your name on the credits / A say in what we build / Elite Founder; fine "At most 100 founders. The window closes 60 days after launch." Card = black + gold hairline (`.founder`), gold mono number (`.fcNum`), script signature (`.fcSig`, font var `--font-signature`; Arabic names use app font).

### 2.4 Invites (EN | AR)
- Page `/settings/invite` title "Invite friends" | ادعُ أصدقاءك; pill "Free for both of you" | مجاناً لكما; hero "Give **37 Days of Pro.** Get **a week** each time." | أهدِ 37 يوماً من برو. واحصل على أسبوع في كل مرة.; sub "Your friend gets 37 days of Pro on a new account. You get a week of Pro when they stick with buddget."; guest pass card (flip rig, mark GUEST PASS, "37 Days of Pro", "No card needed · for new accounts", "Invite code", Friend gets 30 + 7 DAYS, You get 1 WEEK; back "WHAT THEY GET": Bank texts tracked automatically / About 10x the AI, and the Advisor / 37 days free, then Free or Pro: their choice); Share your invite / Copy link; Your friends list (progress "Active 2 of 3 days · 3 of 5 entries"); How it works: 1 Share your link or code, 2 Your friend makes a new account and gets 37 days of Pro, no card, 3 In their first 14 days they use buddget on 3 days and log 5 entries: you get a week of Pro; Invite milestones (3 friends +50 pts, 5 +100, 10 = The Connector card finish); fine "Up to 4 rewards a month and 12 a year...". Paid store subscribers get 500 Sparks instead of a week.
- `InviteCta` banner (on Pro, Rewards, hub): "Give 37 days of Pro, get a week" / "For every friend who sticks with buddget" / action "Invite ›". AR: أهدِ 37 يوماً من برو واحصل على أسبوع / عن كل صديق يستمر مع بادجت / ادعُ ‹. Full copy `rewardsCopy.ts` 531-604 EN, 874-947 AR.
- Sign-up: "Have an invite code?" | لديك رمز دعوة؟.

---------------------------------------------------------------------------------------------------
## 3. SMS automation first-time setup

### 3.1 Where it shows
- Settings hub `SmsCard` (`src/components/features/settings/hub/SmsCard.tsx`) in group "Auto-track": SettingsRow/SettingsSwitchRow id `sms`, title "SMS tracking" | تتبع الرسائل, hint "Log bank texts automatically" | سجّل رسائل البنك تلقائياً. **iPhone not yet set up**: a row (no switch) with trailing pill button "Set up" | إعداد -> `/settings/sms`. After setup: switch row + ghost link "View guide" (iOS <27) / "Add shortcut" (iOS 27+). Status hint: Off | Waiting for your first text | Working · no bank text yet | Tracking · last {date} (AR: متوقف / بانتظار أول رسالة / يعمل · لا رسالة بنك بعد / يتابع · آخر رسالة {date}). **Android/web**: just the switch; turning it on triggers the OS SMS permission dialog.
- `/settings/sms` (`src/app/(app)/settings/sms/page.tsx`) = iPhone only; renders `SettingsSmsTrackingSection` -> `SmsSetupGuide` with variant by iOS major (`lib/native/iosVersion.ts`): **27+ = 'shortcut'** (add shared shortcut), **16.4-26 or unknown = 'manual'** (5-step hand-built automation). Legacy classic keyword guide `components/onboarding/SmsTrackingGuide.tsx` only behind `NEXT_PUBLIC_SMS_GUIDE_CLASSIC=1`.
- Same intro also appears in onboarding step "StepAutomate" (`components/features/onboarding/StepAutomate.tsx`): Android -> `SmsSetupScreen` + `SmsBrandIntro platform="android"` (CTA "Turn on SMS tracking" -> OS permission; link "Set up later"; caption "Asks for SMS permission · only bank texts are used"); iOS -> `SmsSetupGuide`.

### 3.2 Frame (every SMS setup screen; `SmsSetupScreen`)
```
<div class="fixed inset-0 z-[var(--z-dialog)] flex items-center justify-center bg-[var(--color-brand-bg)]">
  <div class="relative flex h-full max-h-[844px] w-full max-w-[390px] flex-col overflow-hidden bg-[var(--color-brand-bg)] safe-area-top safe-area-bottom">{screen}</div>
</div>
```

### 3.3 Screen 0: branded intro (`SmsBrandIntro.tsx`) - same on iOS and Android
```
<section class="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-3.5">
  <div class="flex h-9 items-center gap-2.5">
    <img src="/icons/icon-192.png" class="size-8 rounded-[9px] shadow-[var(--shadow-sm)]"/>
    <span class="text-base font-bold tracking-[-0.01em] text-[var(--color-brand-text-primary)]">buddget</span>
    <IconButton ... variant="outlined" size="sm" shape="round" class="ms-auto"><X/></IconButton>   // 44px circle outlined close
  </div>
  <SmsLockHero platform/>                                                  // flex-1 illustration, see 3.4
  <h1 class="text-[29px] font-bold leading-[1.15] tracking-[-0.03em] text-[var(--color-brand-text-primary)]">Every bank SMS,<br/>logged for you</h1>
  <p class="mt-2.5 text-sm leading-relaxed text-[var(--color-brand-text-secondary)]">The moment your bank texts you, buddget reads the amount and merchant and records the transaction, automatically.</p>
  <Button size="cta-block" class="mt-4 font-bold">{cta}</Button>             // iOS27: [play icon] "See how it works"; iOS<27: "Start setup"; Android: "Turn on SMS tracking"
  [link] <Button variant="ghost" size="touch" class="mx-auto mt-1.5 text-sm font-semibold text-[var(--color-brand-primary-ink)]">{iOS<27: "I already know the steps" | Android: "Set up later"}</Button>
  <p class="{link ? 'text-center text-xs text-[var(--color-brand-text-muted)]' : 'mt-2.5 text-center text-xs ...'}">{caption}</p>
</section>
```
Captions: iOS27 "About 1 minute · one-time setup"; iOS<27 "About 2 minutes · one-time setup"; Android "Asks for SMS permission · only bank texts are used". AR: عنوان `كل رسالة من البنك،` / `تُسجَّل تلقائياً`; body `لحظة وصول رسالة البنك، يقرأ buddget المبلغ والتاجر ويسجّل العملية تلقائياً.`; CTAs شاهد طريقة الإعداد / ابدأ الإعداد / فعّل تتبع الرسائل; links أعرف الخطوات / لاحقاً; captions دقيقة تقريباً · إعداد لمرة واحدة / دقيقتان تقريباً · إعداد لمرة واحدة / يطلب إذن الرسائل · تُستخدم رسائل البنك فقط.

### 3.4 Branded lock-screen hero (`SmsLockHero.tsx` + `smsSetup.module.css`; CSS pasted in appendix D)
```
<div class="illo heroStage relative flex min-h-0 flex-1 justify-center overflow-hidden pt-3" aria-hidden>
 <div class="device"><div class="wall">
   <div class="island [punchHole on android]"/><div class="battery"/>
   <div class="lock"><div class="date">{EEEE d MMMM}</div><div class="time">9:41</div></div>
   <div class="list" dir=ltr|rtl>
     <div class="note sms"><span class="noteIcon msgIcon">[MessageCircle 17px filled]</span>
        <div class="noteBody"><div class="noteHead">MyBank<span>now</span></div>
          <p class="noteText">Purchase of <span dir=ltr class="u">EGP 45.00</span> at <span dir=ltr class="u">STARBUCKS</span> on card ••4821.</p></div>
        <span class="scan"/><span class="ding"/></div>
     <div class="note bud"><img class="noteIcon" src="/icons/icon-192.png"/>
        <div class="noteBody"><div class="noteHead">buddget<span>now</span></div>
          <p class="noteText budText"><b class="logged">Logged</b> <span dir=ltr class="amount">EGP 45</span> at Starbucks</p>
          <div class="detail">Coffee · Card ••4821</div></div></div>
   </div></div></div></div>
```
Story (8s loop, `@keyframes heroSms/heroDing/heroScan/heroUnderline/heroBud/heroDetail`): bank SMS drops in with ring-pulse, scan sweep underlines amount and merchant, SMS slides down/dims, buddget "Logged EGP 45 at Starbucks / Coffee · Card ••4821" notification lands on top. Reduced motion = final frame. AR: بنكي / الآن / `عملية شراء بمبلغ EGP 45.00 من STARBUCKS بالبطاقة ••4821.` / `تم التسجيل EGP 45 في Starbucks` / `قهوة · بطاقة ••4821`. Android: same but the island becomes a 14px punch hole.

### 3.5 iOS 27+ ("shortcut") flow
Intro -> "How it works" -> Add shortcut -> Done.
- Header (`GuideScreen`): `<section class="flex min-h-0 flex-1 flex-col px-6 pb-6 pt-3.5">` row `flex h-9 items-center gap-2.5`: back IconButton (ChevronLeft, rtl:rotate-180), title `text-[0.9375rem] font-bold`, close IconButton `ms-auto`.
- Body: `<h2 class="mt-3.5 text-[22px] font-bold leading-[1.2] tracking-[-0.02em]">Add it, then flip one switch</h2>` + `<p class="mt-1.5 text-sm leading-relaxed text-secondary">Watch once, then tap Add shortcut.</p>`; centered **GuideWalkthrough** player (see 3.7) cycling 5 stops (3.2 s each): *Tap Add Shortcut* -> *Tap Buddget SMS* -> *Tap the arrow* -> *Turn Automation on* -> *Done. Keep Confirm Before Run off*; amber "pings tip" (`mt-2.5 flex items-start gap-2.5 rounded-[14px] bg-[var(--color-brand-amber-soft)] px-3 py-2.5` + BellOff 18px amber + `text-[0.78125rem] leading-snug`): "**Then stop the pings:** Settings > Notifications > Shortcuts > off."; primary `Button size=cta-block font-bold mt-3` [Plus] "Add shortcut" (opens `SHARED_SHORTCUT_URL` iCloud link). Titles: "How it works" | طريقة الإعداد.
- Captures: `public/guides/sms/ios27/01-add-shortcut.webp ... 05-automation-on.webp` (828x1698).

### 3.6 iOS 16.4-26 ("manual") flow: 5 steps, progress bar, "Open Shortcuts" + "Next"
`StepScreen`: progress `<div class="mt-3 flex gap-1" role=progressbar>` of 5 `<span class="h-1 flex-1 rounded-full bg-primary|bg-sunken">`; `<p class="mt-2 text-[0.6875rem] font-semibold tabular-nums text-muted">Step 1 of 5</p>`; `<h2 class="mt-2.5 text-[22px] font-bold leading-[1.2] tracking-[-0.02em]">`; body `mt-1 text-sm leading-relaxed text-secondary`; walkthrough (max-height 430, 380 on last step); last step shows the pings tip; buttons `mt-3 flex gap-2.5`: outline `cta flex-1 font-semibold` "Open Shortcuts" + primary `cta flex-1 font-bold` "Next" (last: "Finish").
Steps (EN | AR) with their stops (guideStops.ts IOS26_STEPS):
1. Create a Message automation - "In Shortcuts: Automation, New Automation, Message." | أنشئ أتمتة للرسائل (stops: Tap Automation, Tap New Automation, Tap Message)
2. Run it on every text - "Message Contains: one space. Then Run Immediately." | شغّلها مع كل رسالة (Tap Message Contains, Type one space then Done, Pick Run Immediately, Then tap Next)
3. Add the buddget action - "Search "Catch" and pick Catch Bank SMS." | أضف إجراء buddget (Tap Search, Type "Catch", tap Catch Bank SMS)
4. Pass the message - "Set Bank Message to Shortcut Input." | مرّر نص الرسالة (Tap Bank Message, Tap Select Variable, Tap Shortcut Input)
5. Pass the sender - "Set Sender to Shortcut Input, then pick Sender. Tap Done." | مرّر اسم المرسِل (Tap Sender then Select Variable, Tap Shortcut Input, Tap it again pick Sender, Tap Done)
Captures `public/guides/sms/ios26/01..15-*.webp` (1290x2626 aspect). Finish -> records the setup claim -> Done screen.

### 3.7 Walkthrough player (`GuideWalkthrough.tsx`, CSS in appendix D)
`.player` dark bezel (padding 7px, radius 30px, `var(--shadow-lg)`), `.screen` radius 24px; each `.stop` = `<img class="shot">`, `.spot` (cut-out in target's shape; `box-shadow:0 0 0 999px ink 34%` dims the rest; scales from `--z` to 1), `.tap` (26px white ring pulse), `.tip` (dark pill, 11.5px bold, `<b>` in primary-bright); below: `.dots` (22x4 pills filling over 3.2 s). Stop coordinates are % of the capture (see `guideStops.ts`).

### 3.8 Done screen (`DoneScreen`)
76px green circle with Check (stroke 3); h1 `text-[26px] font-bold tracking-[-0.03em]` "You're all set" | كل شيء جاهز; body `max-w-[290px] text-sm` "We'll confirm it works as soon as your next text arrives. Any text counts." | سنؤكد أنه يعمل فور وصول رسالتك التالية. أي رسالة تكفي.; a non-interactive preview card (`Card padding=none`) containing `SettingsSwitchRow id=sms` checked with hint "Waiting for your first text" | بانتظار أول رسالة; button "Got it" | تم. Confirmation state in settings: row hint changes to "Tracking · last {date}" only after a real SMS from this phone arrives.

### 3.9 Android flow (no walkthrough)
Single screen = 3.3 with `platform="android"`; "Turn on SMS tracking" triggers the system SMS permission dialog (native, not in-app UI); granting enables tracking, "Set up later" dismisses. Denied/revoked states in settings: "Permission to read messages was not granted" / "Message permission was turned off. Bank messages are not being read." (AR: لم يتم منح إذن قراءة الرسائل / تم إيقاف إذن الرسائل. رسائل البنك لا تُقرأ.). Settings toggle hint copy (smsTracking.toggleHint): "When on, SMS from banks, wallets and other businesses, and messages that look like a transaction, are sent to buddget, read, and added to your expenses automatically."

### 3.10 Onboarding "Bank text capture" card (StepAutomate)
`Card className="mt-[18px] flex flex-col gap-3.5"`: 40px primary-filled rounded-xl icon chip (MessageSquare) + "Bank text capture" / "Every purchase logs itself"; example bubble `rounded-2xl rounded-es-sm bg-[var(--color-brand-elevated)] px-3 py-2.5 text-[0.78125rem]` "CIB: EGP 245.00 spent at Carrefour. Available balance EGP 13,955.00"; "becomes" with ArrowDown; result row `min-h-14 rounded-2xl border bg-card px-3 py-2`: cat-3 chip ShoppingCart, "Carrefour" / "Groceries", `-245.00` mono; buttons `Turn on` (touch, flex-[1.4]) + outline `Not now`. AR: التقاط رسائل البنك / كل عملية شراء تُسجَّل وحدها / تتحول إلى / كارفور / البقالة / فعّل / ليس الآن.

---------------------------------------------------------------------------------------------------
## 4. Notifications

### 4.1 PushPrePromptSheet (`src/components/features/notifications/PushPrePromptSheet.tsx`)
```
<ModalShell open onBackdropClick={later}>
 <div class="flex min-h-0 flex-1 flex-col">
  <V3SheetHeader onClose={later}><V3SheetHeader.Title>{title}</V3SheetHeader.Title><V3SheetHeader.Subtitle>{sub}</V3SheetHeader.Subtitle></V3SheetHeader>
  <SheetFooter safeArea><div class="flex flex-col gap-2">
     <Button size="cta-block" loading={busy} class="font-semibold">{yes}</Button>
     <Button variant="ghost" size="touch" class="w-full" disabled={busy}>{no}</Button></div></SheetFooter>
 </div></ModalShell>
```
A bottom sheet with title, one-line subtitle, no illustration. Step 1 (copy from `onboardingCopy.automate`): title "Payday and bill reminders" | تذكير الراتب والفواتير; sub "A nudge when it matters, never spam" | تنبيه عندما يهم، بلا إزعاج; primary "Allow reminders" | اسمح بالتذكيرات; ghost "Not now" | ليس الآن (remembered as `pushLaterAt`, asked again after a month). "Allow" then raises the OS permission dialog. Step 2 (only when another phone of the account already gets notifications; `settingsHubCopy.devices`): title "Notify on this phone too?" | تلقي التنبيهات على هذا الهاتف أيضاً؟; sub "{names} already gets your notifications. Turn them on here as well and you will be told on both." | `{names} يتلقى إشعاراتك بالفعل. إذا فعّلتها هنا أيضاً فستصلك على الاثنين.`; yes "Yes, notify here too" | نعم، نبّهني هنا أيضاً; no "No, keep this one quiet" | لا، أبقِه صامتاً.
Same permission ask also appears inline in onboarding StepAutomate: card with 40px `--color-cat-4` chip + Bell icon, "Payday and bill reminders" / "A nudge when it matters, never spam", outline button "Allow reminders" (flex-[1.4]) + ghost "Not now"; success shows green Check "Done".

### 4.2 Notifications settings screen (`/settings/notifications` -> `components/features/settings/hub/NotificationsCard.tsx`)
```
<SettingsSection title="Notifications">          // caption p.px-1.pb-1.5.pt-1.text-[0.6875rem].font-semibold.uppercase.tracking-wider.text-muted ; Card padding=none divide overflow-hidden
  <SettingsSwitchRow id="pushStatus" label="Notifications" tone=5 hint={status} checked={on}/>   // bell icon chip
  [blocked: <p class="px-4 py-3 text-xs text-muted">Allow notifications in your device settings to switch this on.</p>]
  <div class="divide-y divide-[var(--color-brand-border)] {!on && 'opacity-50'}">
    <SettingsToggleRow id="subDueReminders"/> <SettingsToggleRow id="subPriceAlerts"/> <SettingsToggleRow id="goalProgressAlerts"/> <SettingsToggleRow id="goalAlerts"/>
  </div></SettingsSection>
```
Row classes (`SettingsSwitchRow`): `<label class="group/row flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 transition-colors duration-200 hover:bg-[var(--color-brand-elevated)]">` + `SettingsChip` (`flex size-9 shrink-0 items-center justify-center rounded-xl`, icon `size-[19px]`, tint `color-mix(in oklab, var(--color-cat-5) 15%, var(--color-brand-card))`) + `<span class="min-w-0 flex-1"><span class="block text-[0.9375rem] font-semibold leading-tight text-primary">{label}</span><span class="mt-0.5 block text-xs leading-snug text-muted">{hint}</span></span>` + `Switch size="touch"`. Icons: bell (master), repeat (subscriptions x2), target (goals x2).
Rows (EN label / hint | AR label / hint):
- Notifications / status "On for this device" or "Off" or "Blocked in your device settings" or "Not available on this browser" | الإشعارات / مفعّلة على هذا الجهاز · متوقفة · محظورة من إعدادات الجهاز · غير متاحة في هذا المتصفح
- Subscription reminders / "The day before a renewal" | تذكير الاشتراكات / قبل التجديد بيوم
- Price-rise alerts / "When a price changes or a trial ends" | تنبيهات ارتفاع السعر / عند تغيّر السعر أو انتهاء الفترة التجريبية
- Goal milestones / "At 25, 50, 75 and 100%" | محطات الأهداف / عند 25 و50 و75 و100٪
- Behind-plan alerts / "Only when you slip, never nagging" | تنبيهات التأخر عن الخطة / فقط عند التأخر، دون إزعاج
Section title "Notifications" | الإشعارات. Topic rows dim to 50% and disable while the master is off. Hub entry: row "Notifications" in the settings hub (`settingsHubCopy.page.notifications`).

---------------------------------------------------------------------------------------------------
## Appendix A. Settings hub Pro row (`ProPlanRow variant="settings"`)
`<SettingsRow leading={<ProMark md/>} title subtitle href="/settings/pro" trailing={pill|chevron}/>`; pill = `<Badge tone="gilt|warn|negative|brand" size="sm" class="shrink-0">` with Try free (free) / Keep Pro (trial ending) / Fix (issue) / Restart (ended). Row subtitles: free "More Buddgy, unlimited budgets"; trial "Ends in {n} days"; member "Renews {dd MMM}"; ended "Ended {date}"; issue "Payment didn't go through". AR: بادجت برو / تجربة برو / بادجي أكثر وميزانيات بلا حد / ينتهي خلال {n} / يتجدد {date} / جرّب مجاناً / استمر مع برو / إصلاح / ابدأ من جديد.

## Appendix B. cards.module.css (verbatim, card rig + faces + obsidian/pearl + grain + monogram)
```css

/* --- Spotlight: the stage the card stands on ------------------------------------------ */
.spot { --gutter: 16px; position: relative; margin: -10px calc(var(--gutter) * -1) -6px; padding: 10px var(--gutter) 4px; display: flex; flex-direction: column; align-items: center; }
.spot::before { content: ""; position: absolute; top: 0; left: 50%; width: 300px; max-width: 100%; height: 240px; translate: -50% 0; pointer-events: none; filter: blur(10px);
  background: conic-gradient(from 180deg at 50% 0%, transparent 152deg, color-mix(in srgb, var(--color-hero-from) 7%, transparent) 167deg, color-mix(in srgb, var(--color-hero-from) 13%, transparent) 180deg, color-mix(in srgb, var(--color-hero-from) 7%, transparent) 193deg, transparent 208deg); }
:global(.dark) .spot::before { background: conic-gradient(from 180deg at 50% 0%, transparent 152deg, rgba(255, 255, 255, .08) 167deg, color-mix(in oklab, var(--color-brand-text-primary) 8%, transparent) 180deg, rgba(255, 255, 255, .08) 193deg, transparent 208deg); }
.spot::after { content: ""; position: absolute; inset: -40px 0 -30px; pointer-events: none; z-index: 0;
  background: radial-gradient(ellipse calc(50% + var(--gutter)) 50% at 50% 50%, color-mix(in oklab, var(--color-hero-from) 24%, transparent), color-mix(in oklab, var(--color-hero-from) 9%, transparent) 55%, transparent); }
:global(.dark) .spot::after { background: radial-gradient(ellipse calc(50% + var(--gutter)) 50% at 50% 50%, color-mix(in oklab, var(--color-hero-from) 20%, transparent), color-mix(in oklab, var(--color-hero-from) 7%, transparent) 55%, transparent); }
.spot > * { position: relative; z-index: 1; }
.tap { margin: -2px 0 0; font-size: .71875rem; color: var(--color-brand-text-muted); text-align: center; }

/* --- Rig ------------------------------------------------------------------------------- */
.rig { position: relative; width: 100%; height: 236px; perspective: 1100px; display: grid; place-items: center; }
.floor { position: absolute; bottom: 6px; left: 50%; width: 270px; height: 26px; border-radius: 50%; background: radial-gradient(closest-side, rgba(13, 40, 36, .25), transparent); transform: translateX(-50%); filter: blur(2px); opacity: .9; }
:global(.dark) .floor { background: radial-gradient(closest-side, rgba(0, 0, 0, .55), transparent); }
.lift { position: relative; max-width: 100%; transform-style: preserve-3d; will-change: transform; }
.mcard { position: relative; display: block; width: 322px; max-width: 100%; aspect-ratio: 1.586; transform-style: preserve-3d; cursor: pointer; border-radius: 18px; -webkit-tap-highlight-color: transparent; }
.slot { position: absolute; inset: 0; border-radius: 18px; backface-visibility: hidden; -webkit-backface-visibility: hidden; transform: translateZ(0); }
.slotBack { transform: rotateY(180deg) translateZ(0); }
.hit { position: absolute; z-index: 6; left: 50%; top: 50%; translate: -50% -50%; width: 322px; max-width: 100%; aspect-ratio: 1.586; touch-action: manipulation; -webkit-tap-highlight-color: transparent; border: 0; padding: 0; margin: 0; background: none; border-radius: 18px; cursor: pointer; }
.hit:focus-visible { outline: 2px solid var(--color-brand-focus); outline-offset: 8px; }
/* The filter sits on the painted face, never on the element that hides its back (BDG-003). */
.dimmed .face { filter: saturate(.25) brightness(.6); }
.overlay { position: absolute; z-index: 5; left: 50%; top: 50%; translate: -50% -50%; pointer-events: none; }
.lockpill { display: inline-flex; gap: 6px; align-items: center; padding: 7px 12px; border-radius: 999px; font-size: .75rem; font-weight: 600; white-space: nowrap; color: #fff; background: rgba(8, 12, 12, .72); box-shadow: 0 0 0 1px rgba(255, 255, 255, .18); }
.lockpill svg { width: 13px; height: 13px; }

/* --- Face: shared ------------------------------------------------------------------------ */
.face { position: absolute; inset: 0; border-radius: 18px; overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; text-align: start; display: flex; --gold-hi: var(--member-gilt-hi); --gold-mid: var(--member-gilt-mid); --gold-lo: var(--member-gilt-lo); }
.hairline::after { content: ""; position: absolute; top: 0; left: 14%; right: 14%; height: 1px; background: linear-gradient(90deg, transparent, var(--gold-hi), var(--gold-lo), var(--gold-hi), transparent); opacity: .85; }
.sheen { position: absolute; inset: -30%; pointer-events: none; opacity: var(--sa, .16); background: linear-gradient(115deg, transparent 40%, rgba(255, 255, 255, .8) 50%, transparent 60%); transform: translateX(var(--sx, -60%)); }
:global(.dark) .sheen { mix-blend-mode: soft-light; background: linear-gradient(115deg, transparent 40%, rgba(255, 255, 255, .6) 50%, transparent 60%); }
/* Hover light: a streak and a soft spot that follow a fine pointer. */
.glare { position: absolute; inset: 0; z-index: 3; pointer-events: none; border-radius: inherit; opacity: var(--ga, 0); transition: opacity .25s; mix-blend-mode: soft-light;
  background: linear-gradient(105deg, transparent calc(var(--mx, 50%) - 22%), rgba(255, 255, 255, .55) var(--mx, 50%), transparent calc(var(--mx, 50%) + 22%)), radial-gradient(70% 90% at var(--mx, 50%) var(--my, 30%), rgba(255, 255, 255, .4), transparent 65%); }
:global(.dark) .glare, .letterpress .glare { mix-blend-mode: overlay; }
@media (prefers-reduced-motion: reduce) { .glare { display: none; } }

.cin { position: relative; z-index: 1; flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 18px 20px 16px; }
.chead { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.wm { font-size: 15px; font-weight: 800; letter-spacing: -0.04em; }
.wm b { font-weight: 800; color: var(--wm); }
.goldmark { font-size: 10px; font-weight: 700; letter-spacing: .36em; padding-inline-start: .36em; text-transform: uppercase; background: linear-gradient(112deg, #b68e30, #8a6a1e 50%, #b68e30); -webkit-background-clip: text; background-clip: text; color: transparent; }
:global(.dark) .goldmark { background: linear-gradient(112deg, var(--gold-lo), var(--gold-hi) 40%, var(--gold-mid) 70%, var(--gold-hi)); -webkit-background-clip: text; background-clip: text; }
.cname { display: grid; gap: 4px; min-width: 0; }
.cname strong { font-size: 23px; font-weight: 400; letter-spacing: -0.02em; line-height: 1.05; }
.cname strong svg { margin-inline-start: 6px; translate: 0 -2px; }
.cname > span { font-size: 11px; font-weight: 500; color: var(--c2); letter-spacing: .02em; }
.cnameGift strong { font-size: 21px; }
/* The guest pass signature: gilt script on the right, tilted up; an Arabic line on the left in its own face, tilted the other way. */
.gsig { margin: -2px 2px 0 0; padding-block: 2px; font-family: var(--font-signature), var(--font-signature-ar), 'Snell Roundhand', cursive; font-size: 1.625rem; font-weight: 400; line-height: 1; color: var(--gold-mid); text-align: right; transform: rotate(-4deg); transform-origin: right center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gsig[data-side='left'] { margin: -2px 0 0 2px; font-family: var(--font-signature-ar), var(--font-signature), serif; font-size: 1.375rem; font-weight: 700; line-height: 1.2; text-align: left; transform: rotate(3deg); transform-origin: left center; }
.cfacts { display: grid; grid-template-columns: 1.15fr 1.15fr .7fr; gap: 8px; }
.cfacts span { display: block; font-size: 6.5px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: var(--c3); margin-bottom: 4px; }
.cfacts b { font-family: var(--font-mono), ui-monospace, monospace; font-variant-numeric: tabular-nums; font-size: 11.5px; font-weight: 500; letter-spacing: .03em; white-space: nowrap; }
.cfacts div:last-child { text-align: end; }
.cfacts b.code { font-size: 13px; font-weight: 600; letter-spacing: .14em; }
.blist { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
.blist li { display: grid; grid-template-columns: 12px 1fr; gap: 9px; align-items: center; font-size: 11.5px; font-weight: 500; }
.blist li::before { content: ""; width: 9px; height: 5px; border-left: 1.5px solid var(--tick); border-bottom: 1.5px solid var(--tick); rotate: -45deg; translate: 1px -2px; }
.bill { display: flex; justify-content: space-between; gap: 8px; font-family: var(--font-mono), ui-monospace, monospace; font-variant-numeric: tabular-nums; font-size: 10px; font-weight: 500; color: var(--c2); }

/* --- Obsidian (dark) and pearl (light): the Pro card and the guest pass -------------------- */
.obsidian { color: #0d1a18; --c2: rgba(13, 26, 24, .6); --c3: rgba(13, 26, 24, .42); --mono-c: rgba(13, 26, 24, .10); --tick: var(--color-brand-primary); --wm: var(--color-brand-primary);
  background: linear-gradient(105deg, transparent 30%, rgba(255, 255, 255, .9) 42%, transparent 54%), radial-gradient(100% 140% at 100% 0%, color-mix(in oklab, var(--color-hero-from) 14%, transparent), transparent 55%), linear-gradient(160deg, #ffffff 0%, #edf2f1 46%, #d6e0dd 100%);
  box-shadow: inset 0 1px 0 #fff, inset 0 -1px 0 rgba(13, 26, 24, .12), inset 0 0 0 1px rgba(13, 26, 24, .13),
    0 1px 1px rgba(13, 40, 36, .12), 0 8px 14px -4px rgba(13, 40, 36, .16), 0 26px 44px -14px rgba(13, 40, 36, .34), 0 56px 84px -30px rgba(13, 40, 36, .48); }
:global(.dark) .obsidian { color: #f3f7f6; --c2: rgba(243, 247, 246, .62); --c3: rgba(243, 247, 246, .4); --mono-c: rgba(255, 255, 255, .10); --tick: #6fe0d0; --wm: #6fe0d0;
  background: linear-gradient(105deg, transparent 30%, rgba(255, 255, 255, .05) 42%, transparent 54%), radial-gradient(100% 140% at 100% 0%, color-mix(in oklab, var(--color-hero-from) 30%, transparent), transparent 55%), linear-gradient(160deg, #1b2725 0%, #0e1514 46%, #070b0a 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .16), inset 0 -1px 0 rgba(0, 0, 0, .6), inset 0 0 0 1px rgba(255, 255, 255, .06),
    0 1px 1px rgba(0, 0, 0, .5), 0 6px 12px -2px rgba(0, 0, 0, .45), 0 22px 40px -12px rgba(0, 0, 0, .7), 0 50px 80px -30px rgba(0, 0, 0, .8), 0 0 90px -28px color-mix(in oklab, var(--color-hero-from) 70%, transparent); }
.grain { position: absolute; inset: 0; pointer-events: none; opacity: .5; mix-blend-mode: overlay; background: repeating-linear-gradient(100deg, rgba(255, 255, 255, .05) 0 1px, transparent 1px 3px); }
.monogram { position: absolute; right: 6px; top: -38px; font-size: 200px; font-weight: 700; line-height: 1; letter-spacing: -0.06em; color: var(--mono-c); opacity: .45; pointer-events: none; user-select: none; }

/* --- Letterpress: thick soft-touch stock in the tier colour, blind-embossed b, foil type ----- */
.letterpress { color: var(--lt); background: radial-gradient(120% 120% at 20% 0%, var(--l0), var(--l1)); --tick: var(--f1);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .3), inset 0 -2px 0 rgba(0, 0, 0, .18), inset 0 0 0 1px rgba(0, 0, 0, .08),
    0 1px 1px rgba(13, 40, 36, .12), 0 6px 12px -2px rgba(13, 40, 36, .14), 0 22px 36px -14px rgba(13, 40, 36, .3), 0 44px 70px -30px rgba(13, 40, 36, .4); }
:global(.dark) .letterpress { box-shadow: inset 0 1px 0 rgba(255, 255, 255, .2), inset 0 -2px 0 rgba(0, 0, 0, .22), inset 0 0 0 1px rgba(0, 0, 0, .1),
    0 1px 1px rgba(0, 0, 0, .45), 0 6px 12px -2px rgba(0, 0, 0, .35), 0 22px 40px -12px rgba(0, 0, 0, .6), 0 50px 80px -30px rgba(0, 0, 0, .7), 0 0 90px -30px var(--l0); }
.paper { position: absolute; inset: 0; width: 100%; height: 100%; mix-blend-mode: multiply; opacity: .3; pointer-events: none; }
.emb { position: absolute; right: -6px; top: -74px; font-size: 300px; font-weight: 700; line-height: 1; letter-spacing: -0.06em; color: transparent; pointer-events: none; user-select: none; text-shadow: -1px -1px 1px rgba(0, 0, 0, .11), 1px 1px 1px rgba(255, 255, 255, .08); }
.foil { background: linear-gradient(112deg, var(--f0), var(--f1) 35%, var(--f2) 55%, var(--f1) 75%, var(--f0)); background-size: 220% 100%; background-position: calc(50% + var(--sx, 0%)) 0; -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 1px 0 rgba(0, 0, 0, .28)); }
.lptier { font-size: 10px; font-weight: 700; letter-spacing: .34em; padding-inline-start: .34em; text-transform: uppercase; }
```

## Appendix C. ProMark.module.css (verbatim) and ProMonthPanel css (membership.module.css lines 50-69)
```css
/*
 * The Pro mark: a small tile cut from the Pro card's own face (pearl in light, obsidian in dark), a blind-embossed b and gold PRO.
 * The face, the embossed b and the gold foil are the card's classes (cards.module.css); this file only sizes them for a tile.
 * Everything scales from --pm, the tile's edge in px, so one rule set serves every size.
 */
.mark { composes: obsidian from './cards.module.css'; --gold-hi: var(--member-gilt-hi); --gold-mid: var(--member-gilt-mid); --gold-lo: var(--member-gilt-lo);
  position: relative; display: grid; place-items: center; flex: none; overflow: hidden; width: var(--pm); height: var(--pm); border-radius: var(--pr); user-select: none;
  box-shadow: inset 0 1px 0 #fff, inset 0 -1px 0 rgba(13, 26, 24, .12), inset 0 0 0 1px rgba(13, 26, 24, .13), 0 1px 1px rgba(13, 40, 36, .12), 0 6px 12px -6px rgba(13, 40, 36, .22); }
:global(.dark) .mark { box-shadow: inset 0 1px 0 rgba(255, 255, 255, .16), inset 0 -1px 0 rgba(0, 0, 0, .6), inset 0 0 0 1px rgba(255, 255, 255, .06), 0 1px 1px rgba(0, 0, 0, .5), 0 8px 16px -8px rgba(0, 0, 0, .7); }

.sm { --pm: 26px; --pr: 8px; }
.md { --pm: 36px; --pr: 12px; }
.lg { --pm: 64px; --pr: 16px; }

.b { composes: emb from './cards.module.css'; z-index: 0; font-size: calc(var(--pm) * 1.46); right: calc(var(--pm) * -.115); top: calc(var(--pm) * -.31);
  text-shadow: -1px -1px 1px rgba(13, 26, 24, .12), 1px 1px 1px rgba(255, 255, 255, .95); }
:global(.dark) .b { text-shadow: -1px -1px 1px rgba(0, 0, 0, .5), 1px 1px 1px rgba(255, 255, 255, .1); }

.pro { composes: goldmark from './cards.module.css'; position: relative; z-index: 1; font-size: calc(var(--pm) * .27); font-weight: 800; line-height: 1; letter-spacing: .08em; padding-inline-start: .08em; }
.lg .pro { letter-spacing: .14em; padding-inline-start: .14em; }
:global(html[data-locale='ar']) .pro { letter-spacing: .08em; padding-inline-start: .08em; }

.faded { filter: saturate(.2); opacity: .6; }
/* --- Value panel: "Pro went 7x further" ---------------------------------------------------------- */
.valp { border-radius: 22px; overflow: hidden; border: 1px solid var(--color-brand-border); background: var(--color-brand-card); }
.valpHead { padding: 16px 16px 14px; display: grid; gap: 4px;
  background: radial-gradient(90% 120% at 100% 0%, color-mix(in oklab, var(--color-hero-from) 30%, transparent), transparent 60%), linear-gradient(160deg, color-mix(in oklab, var(--color-hero-from) 16%, var(--color-brand-card)), var(--color-brand-card)); }
.valpKicker { font-size: .625rem; font-weight: 700; letter-spacing: .22em; text-transform: uppercase; color: var(--color-brand-text-secondary); }
.valpHead h3 { margin: 0; font-size: 1.3125rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; text-wrap: balance; color: var(--color-brand-text-primary); }
.valpHead h3 b { font-family: var(--font-mono), ui-monospace, monospace; color: var(--color-brand-primary-ink); }
.sub { margin: 0; font-size: .84375rem; line-height: 1.45; color: var(--color-brand-text-secondary); }
.valpGrid { display: grid; grid-template-columns: 1fr 1fr; }
.vt { min-width: 0; padding: 14px 16px; display: grid; gap: 8px; border-top: 1px solid var(--color-brand-border); }
.vt:nth-child(odd) { border-inline-end: 1px solid var(--color-brand-border); }
.vtTop { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; }
.vtTop b { font-family: var(--font-mono), ui-monospace, monospace; font-variant-numeric: tabular-nums; font-size: 1.625rem; font-weight: 600; letter-spacing: -0.03em; color: var(--color-brand-text-primary); }
.vtTop small { font-family: var(--font-mono), ui-monospace, monospace; font-size: .6875rem; font-weight: 600; color: var(--color-brand-primary-ink); }
.vtLabel { font-size: .75rem; color: var(--color-brand-text-secondary); }
.vbar { position: relative; height: 6px; border-radius: 99px; background: var(--color-brand-elevated); }
.vbar i { position: absolute; inset: 0; border-radius: 99px; background: linear-gradient(90deg, color-mix(in oklab, var(--color-brand-primary) 55%, transparent), var(--color-brand-primary)); }
.vbar u { position: absolute; top: -4px; width: 2px; height: 14px; border-radius: 1px; background: var(--member-gilt-hi); text-decoration: none; }
.vbarL { display: flex; justify-content: space-between; gap: 6px; font-size: .65625rem; color: var(--color-brand-text-muted); }
.vbarL b { color: var(--color-brand-gold); font-weight: 600; }
```

## Appendix D. smsSetup.module.css (verbatim: hero + walkthrough player)
```css
/*
 * iPhone SMS setup: the branded lock-screen hero and the guide walkthrough player.
 * Ported 1:1 from the approved mockups (nimbalyst-local/mockups/sms-intro-b and sms-guide-ios27-v2 / ios26-v2).
 * Base styles are each animation's final frame, so Reduce Motion shows the finished state.
 * Illustration colours are design tokens or color-mix() of them; the device bezel stays dark in both themes.
 */

.illo {
  --sms-bezel: var(--color-brand-ink-dark);
  --sms-glass: color-mix(in oklab, var(--color-brand-card) 90%, transparent);
  --sms-scan: color-mix(in oklab, var(--color-brand-primary-bright) 35%, transparent);
  --sms-wall-a: color-mix(in oklab, var(--color-brand-primary-bright) 26%, var(--color-brand-primary-soft));
  --sms-wall-b: color-mix(in oklab, var(--color-brand-primary-bright) 12%, var(--color-brand-primary-soft));
  --sms-ink: var(--color-brand-ink-dark);
  --sms-on-ink: var(--color-brand-ink-light);
}

/* ---------- hero: mini lock screen ---------- */
.heroStage { container-type: size; }

.device {
  position: relative;
  width: 262px;
  height: 100%;
  min-height: 300px;
  margin: 0 auto;
  border-radius: 44px 44px 0 0;
  padding: 9px 9px 0;
  background: var(--sms-bezel);
  box-shadow: 0 30px 50px -30px color-mix(in oklab, var(--color-brand-ink-dark) 55%, transparent);
}
.device::after {
  content: '';
  position: absolute;
  left: -12px;
  right: -12px;
  bottom: -1px;
  height: 110px;
  background: linear-gradient(to bottom, color-mix(in oklab, var(--color-brand-bg) 0%, transparent), var(--color-brand-bg) 85%);
  z-index: 4;
}
.wall {
  position: relative;
  height: 100%;
  border-radius: 36px 36px 0 0;
  overflow: hidden;
  color: var(--color-brand-text-primary);
  background:
    radial-gradient(70% 45% at 85% 10%, var(--sms-wall-a) 0%, transparent 70%),
    radial-gradient(80% 50% at 0% 60%, var(--sms-wall-b) 0%, transparent 70%),
    linear-gradient(180deg, color-mix(in oklab, var(--color-brand-primary-soft) 40%, var(--color-brand-card)), var(--color-brand-primary-soft));
}
.island {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  width: 78px;
  height: 23px;
  border-radius: 14px;
  background: var(--sms-bezel);
  z-index: 3;
}
.punchHole { width: 14px; height: 14px; border-radius: 50%; }
.battery {
  position: absolute;
  top: 12px;
  right: 20px;
  width: 18px;
  height: 8px;
  border-radius: 2px;
  border: 1px solid currentColor;
  z-index: 2;
}
.battery::after {
  content: '';
  position: absolute;
  inset: 1px 3px 1px 1px;
  background: currentColor;
  border-radius: 1px;
}
.lock { position: absolute; top: 44px; left: 0; right: 0; text-align: center; }
.date { font-size: 13px; font-weight: 600; opacity: 0.9; }
.time { font-size: 62px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; margin-top: 2px; font-variant-numeric: tabular-nums; }
.list { position: absolute; left: 10px; right: 10px; top: 140px; height: 220px; }

.note {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  display: flex;
  gap: 9px;
  align-items: flex-start;
  padding: 10px 11px;
  border-radius: 20px;
  background: var(--sms-glass);
  color: var(--color-brand-text-primary);
  box-shadow: 0 6px 18px -10px color-mix(in oklab, var(--color-brand-ink-dark) 35%, transparent);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  text-align: start;
}
.noteIcon { width: 32px; height: 32px; border-radius: 8px; flex: none; display: flex; align-items: center; justify-content: center; }
/* The Messages app's bright green, derived from the brand green; older WebKit falls back to the brand green itself. */
.msgIcon {
  color: var(--color-brand-ink-light);
  background: var(--color-brand-green);
  background: linear-gradient(oklch(from var(--color-brand-green) calc(l + 0.33) calc(c * 1.25) h), oklch(from var(--color-brand-green) calc(l + 0.22) calc(c * 1.25) h));
}
.noteBody { flex: 1; min-width: 0; }
.noteHead { display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 700; line-height: 1.2; }
.noteHead span { font-weight: 500; font-size: 11px; opacity: 0.62; }
.noteText { font-size: 12px; line-height: 1.32; margin-top: 2px; }
.budText { white-space: nowrap; }
.logged { color: var(--color-brand-green); font-weight: 700; }
.amount { color: var(--color-brand-primary-ink); font-weight: 700; }
.detail { font-size: 11px; font-weight: 600; opacity: 0.72; overflow: hidden; white-space: nowrap; max-height: 16px; margin-top: 4px; }
.sms { overflow: hidden; transform: translateY(84px) scale(0.96); opacity: 0.9; }
.bud { z-index: 2; }
.u {
  background-image: linear-gradient(currentColor, currentColor);
  background-size: 100% 1.5px;
  background-repeat: no-repeat;
  background-position: 0 100%;
  font-variant-numeric: tabular-nums;
}
.scan {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 70px;
  left: -80px;
  background: linear-gradient(90deg, transparent, var(--sms-scan), transparent);
  pointer-events: none;
}
.ding { position: absolute; inset: 0; border-radius: 20px; pointer-events: none; }

/* Short screens: smaller clock, notifications move up so both stay in view. */
@container (max-height: 360px) {
  .lock { top: 36px; }
  .time { font-size: 46px; }
  .list { top: 108px; }
}

@keyframes heroSms {
  0%, 6% { opacity: 0; transform: translateY(22px) scale(0.92); }
  12% { opacity: 1; transform: translateY(-3px) scale(1.01); }
  15%, 38% { opacity: 1; transform: none; }
  46%, 90% { opacity: 0.9; transform: translateY(84px) scale(0.96); }
  97%, 100% { opacity: 0; transform: translateY(84px) scale(0.96); }
}
@keyframes heroDing {
  0%, 11% { box-shadow: 0 0 0 0 color-mix(in oklab, var(--color-brand-primary-bright) 0%, transparent); }
  13% { box-shadow: 0 0 0 0 color-mix(in oklab, var(--color-brand-primary-bright) 60%, transparent); }
  22%, 100% { box-shadow: 0 0 0 14px color-mix(in oklab, var(--color-brand-primary-bright) 0%, transparent); }
}
@keyframes heroScan { 0%, 18% { left: -80px; } 32%, 100% { left: 260px; } }
@keyframes heroUnderline {
  0%, 22% { background-size: 0 1.5px; }
  30%, 90% { background-size: 100% 1.5px; }
  97%, 100% { background-size: 0 1.5px; }
}
@keyframes heroBud {
  0%, 40% { opacity: 0; transform: translateY(-18px) scale(0.94); }
  47% { opacity: 1; transform: translateY(2px) scale(1.01); }
  50%, 90% { opacity: 1; transform: none; }
  97%, 100% { opacity: 0; }
}
@keyframes heroDetail {
  0%, 54% { max-height: 0; opacity: 0; margin-top: 0; }
  62%, 90% { max-height: 16px; opacity: 0.72; margin-top: 4px; }
  97%, 100% { max-height: 16px; opacity: 0; }
}

@media (prefers-reduced-motion: no-preference) {
  .sms { animation: heroSms 8s infinite cubic-bezier(0.3, 0.7, 0.2, 1); }
  .ding { animation: heroDing 8s infinite; }
  .scan { animation: heroScan 8s infinite ease-in-out; }
  .u { animation: heroUnderline 8s infinite; }
  .bud { animation: heroBud 8s infinite cubic-bezier(0.3, 0.7, 0.2, 1); }
  .detail { animation: heroDetail 8s infinite; }
}

/* ---------- walkthrough player ---------- */
.player {
  position: relative;
  height: 100%;
  max-height: var(--player-max, 390px);
  border-radius: 30px;
  padding: 7px;
  background: var(--sms-bezel);
  box-shadow: var(--shadow-lg);
}
.screen { position: relative; width: 100%; height: 100%; border-radius: 24px; overflow: hidden; background: var(--sms-bezel); }
.stop { position: absolute; inset: 0; opacity: 0; }
.stopPrev { opacity: 1; z-index: 1; }
.stopActive { opacity: 1; z-index: 2; }
.shot { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: fill; }

/* Spotlight: a cut-out in the target's own shape; the huge shadow is the dimmed rest of the screen. */
.spot {
  position: absolute;
  left: var(--x);
  top: var(--y);
  width: var(--w);
  height: var(--h);
  border-radius: var(--r);
  transform: translate(-50%, -50%);
  box-shadow: 0 0 0 999px color-mix(in oklab, var(--color-brand-ink-dark) 34%, transparent);
  pointer-events: none;
}
.tap {
  position: absolute;
  left: var(--x);
  top: var(--y);
  width: 26px;
  height: 26px;
  margin: -13px 0 0 -13px;
  border-radius: 50%;
  background: color-mix(in oklab, var(--color-brand-ink-light) 85%, transparent);
  border: 2px solid color-mix(in oklab, var(--color-brand-ink-dark) 25%, transparent);
  box-shadow: 0 4px 10px color-mix(in oklab, var(--color-brand-ink-dark) 30%, transparent);
  opacity: 0;
  pointer-events: none;
}
.tip {
  position: absolute;
  left: 50%;
  top: var(--ty);
  transform: translateX(-50%);
  width: max-content;
  max-width: 88%;
  text-align: center;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--sms-on-ink);
  background: var(--sms-ink);
  padding: 6px 10px;
  border-radius: 10px;
  box-shadow: var(--shadow-md);
}
.tip b { color: var(--color-brand-primary-bright); }
.stopPrev .spot, .stopPrev .tip, .stopPrev .tap { display: none; }

.dots { display: flex; gap: 5px; justify-content: center; margin-top: 10px; }
.dot { width: 22px; height: 4px; border-radius: 4px; background: var(--color-brand-sunken); position: relative; overflow: hidden; }
.dot::after { content: ''; position: absolute; inset: 0; background: var(--color-brand-primary); transform: scaleX(0); transform-origin: left; }

@keyframes stopIn { 0% { opacity: 0; } 7.5%, 100% { opacity: 1; } }
@keyframes spotIn {
  0%, 20% { opacity: 0; transform: translate(-50%, -50%) scale(var(--z)); }
  30% { opacity: 1; transform: translate(-50%, -50%) scale(var(--z)); animation-timing-function: cubic-bezier(0.2, 0.7, 0.2, 1); }
  57.5%, 100% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}
@keyframes tipIn { 0%, 55% { opacity: 0; margin-top: 6px; } 65%, 100% { opacity: 1; margin-top: 0; } }
@keyframes tapIn {
  0%, 65% { opacity: 0; transform: scale(1.6); }
  72.5% { opacity: 1; transform: scale(1); }
  80% { opacity: 1; transform: scale(0.75); }
  90%, 100% { opacity: 0; transform: scale(0.75); }
}
@keyframes dotFill { from { transform: scaleX(0); } to { transform: scaleX(1); } }

@media (prefers-reduced-motion: no-preference) {
  .stopActive { animation: stopIn var(--slot) linear both; }
  .stopActive .spot { animation: spotIn var(--slot) both; }
  .stopActive .tip { animation: tipIn var(--slot) both; }
  .stopActive .tap { animation: tapIn var(--slot) both; }
  .dotActive::after { animation: dotFill var(--slot) linear both; }
}
@media (prefers-reduced-motion: reduce) {
  .dotActive::after { transform: scaleX(1); }
}
```

## Appendix E. Theme tokens used by the card (globals.css)
```css
  --color-hero-from: #0E9384;
  --color-hero-to: #0A534A;
  --member-gilt-hi: #C99A35;
  --member-gilt-mid: #9C7623;
  --member-gilt-lo: #E3C06A;
  --member-on-gilt: #2A1D04;
  --member-gilt-hi: #EDC463;
  --member-gilt-mid: #B68E30;
  --member-gilt-lo: #F5D98A;
```
