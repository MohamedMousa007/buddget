# E. UX research brief: first-run onboarding for a mascot-guided finance app

Scope: guided, learn-by-doing first run on the real screens, after a short preferences step. Evidence quality note: almost all quantitative claims below come from vendors, consultancies or secondhand quotes; there are no independent controlled studies on most of these questions. Numbers are directional. Where something is my own inference or general knowledge rather than a retrieved source, it is marked (inference).

## 1. Walkthrough vs tour vs checklist vs empty state

Evidence
- No independent head-to-head study exists. Walkthroughs (user must act per step) are defined as the interactive subset of tours. Vendors converge on "short guided path to one first action, then a persistent checklist for the rest" ([Userpilot](https://userpilot.com/blog/interactive-walkthrough-vs-product-tour), [Chameleon, 550M data points](https://www.chameleon.io/blog/mastering-product-tours)).
- Case reports: Kontentino saw about +10% activation after replacing a tour with a walkthrough plus checklist ([Userpilot case](https://userpilot.com/blog/kontentino-case-study/)); Productfruits reports feature tours did not lift conversion, while guiding to the single value-delivering action did ([Productfruits](https://productfruits.com/blog/?p=6991)). Confounded changes, vendor-sourced.
- Baseline context: free-trial/freemium activation is commonly cited at 20-40% (OpenView via Userpilot).
- Duolingo defers account creation until after the first lesson; a Duolingo exec reportedly cited about +20% DAU from moving sign-up later (secondhand, unverified) ([Taplytics](https://taplytics.com/blog/duolingo-ab-test-onboarding)).

Takeaway: do the thing, not a slideshow of the thing. Empty states carry the long tail; the guide handles only the first 3-5 actions.

Recommendations
1. Make the guided path 3-5 real actions, each ending in a persisted real record (not a demo sandbox), then hand off to a persistent checklist.
2. Cap tooltips-without-action at zero: every step either needs a user action or is cut.
3. Keep empty states as the fallback layer so a user who dismisses the guide still sees one next action per screen.
4. Defer sign-up or heavy setup where the architecture allows; at minimum put the first real action before any optional data entry.

## 2. Finance-app exemplars

Evidence is thin; I found no first-run teardown with metrics for most of these. What is supported:
- Monzo leads with plain-English copy and regulatory reassurance early (FSCS wording); Revolut frames push notifications as protection with two clear choices, and introduces product value before asking for more data ([Craft Innovations Monzo/Revolut](https://craftinnovations.global/banking-onboarding-best-practices-revolut-nubank-monzo/), [Markswebb](https://markswebb.com/insights/onboarding-ux/)). Consultancy analysis.
- Copilot Money claims it surfaces about $170 of forgotten recurring charges during onboarding (vendor claim) ([Copilot compare](https://www.copilot.money/compare/)); the pattern worth copying is a fast, concrete "found money" moment, not the number.
- Monarch is described as using sample data plus a guided tour ([Freenance, competitor-authored](https://freenance.io/financial-tools/best-onboarding-finance-app-2026-europe-handhold-experience-not-overwhelming-first-week-guide/)); YNAB leans on a long method class before value (same source), which is the pattern to avoid.
- Cleo is chat-first rather than dashboard-first; Rocket Money leads with subscription discovery ([Dupple](https://dupple.com/learn/best-ai-personal-finance-tools), [Rocket Money](https://www.rocketmoney.com/learn/personal-finance/rocket-money-vs-copilot)). I found nothing on Emma. Duolingo: character-led, lesson before account (above).
- Gap: Cleo/Emma/YNAB first-run specifics should be verified by installing and screen-recording them (inference: that is cheaper than more searching).

Recommendations
1. Steal the "first insight fast" pattern: the guide's first completed action should visibly change a number on screen (e.g. remaining budget).
2. Steal Monzo/Revolut reassurance placement: one plain-language trust line next to each sensitive ask, not a legal wall up front.
3. Avoid YNAB-style method teaching; Buddgy explains only what the next control does.

## 3. Spotlight and coach-mark design

Evidence
- Accessibility guidance calls spotlight tours and coach marks among the hardest patterns to make accessible; dimmed content can still take focus, and visual proximity means nothing to a screen reader user ([EZUD](https://ezud.com/accessible-onboarding-tutorials/), [react-tourlight a11y docs](https://react-tourlight.vercel.app/docs/accessibility)).
- Relevant WCAG: 2.1.2 No Keyboard Trap, and 2.2's 2.4.11 Focus Not Obscured: the bubble must not hide the focused element ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured.html)). Adobe Spectrum documents a coach mark with defined keyboard behavior ([Spectrum](https://spectrum.adobe.com/page/coach-mark)).
- Practitioners advise: name the target in text ("the + button, bottom right") rather than "click here", test with a keyboard and screen reader, test at 200% zoom, ensure skipping leaves the app usable.
- Mobile pitfalls (inference from platform behavior, not a retrieved source): the soft keyboard resizes the viewport and can bury the bubble; safe-area insets clip bubbles near the notch/home bar; scrolling can detach the cutout from its target; Capacitor WebView resize behavior differs between iOS and Android.

Recommendations
1. Spotlight is a non-blocking scope, not a trap: dim the rest, but the target is fully tappable, the bubble never overlaps the target (flip above/below by available space, inside safe areas), and a visible "Skip step" plus a persistent "Pause guide" are always reachable.
2. Recompute cutout on scroll, resize and keyboard open/close; scroll the target into view before showing; when a text field is the target, anchor the bubble above the field and above the keyboard.
3. Accessibility: move focus to the bubble on step start, announce via a polite live region, restore focus after, reduced-motion = crossfade only, no dependence on dim/position to convey meaning. Add keyboard/screen-reader runs of the full flow to the test list.
4. Persist step state so backgrounding, rotation or a route change never loses the spotlight.

## 4. Permission priming

Evidence
- Vendors claim 2-3x opt-in lift from pre-permission screens but cite no dataset ([Plotline](https://www.plotline.so/blog/how-to-improve-push-notification-opt-in-rates)); no controlled public A/B was found. Treat the size as unknown; the direction is consistent across sources.
- iOS has always had a one-shot system prompt; Android 13+ added a runtime notification permission, ending the old default-on (Android historically ~85-90% reach vs ~45-55% iOS) ([MoEngage](https://www.moengage.com/blog/android-13-push-notification-opt-ins/), [Batch](https://doc.batch.com/guides-and-best-practices/orchestration/how-to-improve-the-push-opt-in-rate)). A denied one-shot prompt is hard to recover, which is why priming exists.
- Practice: explain the concrete benefit and ask at the moment it matters ([OneSignal](https://documentation.onesignal.com/docs/en/prompt-for-push-permissions.md), [Markswebb](https://markswebb.com/insights/onboarding-ux/)).

Recommendations
1. Never fire a system prompt cold. Show a Buddgy-voiced primer with one benefit and a clear "Not now"; only "Yes" triggers the OS dialog, so "Not now" costs nothing.
2. Ask contextually, not at the start: notifications after the user creates a budget or recurring bill ("want a heads-up before this is due?"). SMS/notification-reading permissions (this app's SMS ingest) get their own explainer at the moment the user tries to add a transaction automatically.
3. Track primer-shown, primer-accepted, OS-granted separately; measure your own lift with a holdout.
4. Android: handle the 13+ runtime path and the post-denial "open settings" fallback; iOS: remember that a denial can only be reversed in Settings, so show a gentle settings deep link later, never a nag.

## 5. Progress and motivation

Evidence
- Endowed progress (Nunes and Drèze, 2006): a pre-stamped loyalty card had higher completion (about 34% vs 19% in secondary summaries) ([RePEc](https://ideas.repec.org/a/oup/jconrs/v32y2006i4p504-512.html)). No onboarding-specific field study found; checklist application is practitioner inference.
- Vendor consensus favors a persistent, resumable checklist after the first guided action (see section 1).
- Mascot motion restraint: no study retrieved; (inference) tie animation to user-initiated events, keep each under about 1 second, and respect reduced-motion.

Recommendations
1. Start the checklist with preferences already counted as done (honest endowed progress, since they were done).
2. Every checklist item has Skip and "Doesn't apply to me" states that count toward progress; resume is automatic from the last incomplete item, entry point always in a fixed place (a Buddgy chip).
3. Celebrate by showing the result (the number that changed), with a small one-shot Buddgy reaction; no confetti loops, no streak guilt, no animation on routine steps. Final completion gets one slightly larger moment.

## 6. Asking for sensitive financial data

Evidence
- Survey methodology favors ranges for sensitive numbers because exact amounts burden and worry respondents ([Census Bureau working paper](https://www.census.gov/library/working-papers/2025/adrm/rsm2025-05.html), [Lea Verou](https://lea.verou.me/blog/2023/numbers-vs-brackets/)); forced answers produce junk data, so offer "prefer not to say" ([Formbricks](https://formbricks.com/blog/income-survey-questions)). NN/g covers sensitive-question handling generally ([NN/g](https://www.nngroup.com/articles/sensitive-questions/)).
- A designer write-up suggests deferring detailed financial questions until trust exists ([Contra](https://contra.com/p/NrQRoooQ-onboarding-questionnaire-design-for-financial-strategy-app)). No controlled fintech A/B on ranges vs exact amounts was found.
- Exact values matter for a budget engine, so ranges are a starting estimate, not the stored truth (inference).

Recommendations
1. Preferences step: ranges or chips for income and spending style, every one with "I'd rather not say" and "I don't know yet" as valid, non-penalized answers that still let the flow continue.
2. Exact amounts are collected only inside the real screens, at the moment the user does a real action (adding income, a bill), where intent is obvious.
3. Each sensitive field gets one line: why we ask, where it stays (on the account, not shared), and that it can be changed. Buddgy says it in first person.

## 7. Trial or reward at the end

Evidence
- Apple 3.1.2: the billed price must be the most prominent element, trial text subordinate; trial length, post-trial price and renewal must be stated; reported rejections include free-trial toggles and onboarding screens that hide conversion to paid ([Apple forum rejection](https://developer.apple.com/forums/thread/841626), [RevenueCat on toggle paywalls](https://www.revenuecat.com/blog/growth/rip-toggle-paywall), [Apple subscriptions page](https://developer.apple.com/app-store/subscriptions/)). I did not retrieve the guideline's current full text; verify before submission.
- Google Play: state trial length, price, what is included, how and when it converts, how to cancel; no SKU names like "Free Trial"; if the subscription is not required, the offer must be easy to dismiss ([Play policy](https://support.google.com/googleplay/android-developer/answer/9900533), [Android blog](https://android-developers.googleblog.com/2020/04/building-user-trust-through-more.html)).

Recommendations
1. End-of-onboarding is a reward moment, not a paywall: show what the user built and what Free already gives; any Pro/trial offer is a single, dismissible card after the win, never a gate.
2. If a trial is offered, use the store-compliant wording pattern "N-day trial, then <price>/period, cancel anytime in <store>" with price at least as prominent as the trial; no toggles; "Restore purchases" and manage-subscription link visible.
3. Keep reward framing honest: no fake countdowns, no "free" label on anything that auto-renews.

## 8. Activation metrics

Evidence
- Fintech guidance defines activation as first value moment, not onboarding completion; account linking and permission grants are preparatory, not value ([Plotline](https://www.plotline.so/fintech-adoption-playbook), [UXCam](https://uxcam.com/blog/measure-fintech-app-onboarding-kpis/)). A budgeting example given: first category populated with real data ([Airbridge](https://www.airbridge.io/en/blog/what-is-an-app-activation-metric)).
- Vendor-cited benchmarks: about 14% of finance-app users complete all activation steps by day 30 (BusinessOfApps); about 15% do more than one transaction in week one (CleverTap BFSI) ([Amplitude benchmarks](https://www.amplitude.com/blog/financial-services-product-benchmarks), [CleverTap PDF](https://clevertap.com/wp-content/uploads/2025/11/BFSI-Benchmark-Report-Retention.pdf)). Definitions differ; no published "first budget" benchmark.

Recommendations
1. Define activation as: at least 3 real transactions or a recurring bill logged plus one budget/goal viewed with real data within 7 days; time-to-value = signup to first real transaction (target under 3 minutes, a hypothesis to validate against your own cohort).
2. Instrument per step: shown, acted, skipped, "not applicable", abandoned, plus guide-completion vs activation, so you can test whether completing the guide predicts D7/D30 retention rather than assuming it.
3. Do not count onboarding completion or permission grants as activation.

## Top actionable recommendations
1. Guided path of 3-5 real, persisted actions; zero actionless tooltips.
2. Spotlight as non-blocking scope; bubble never covers target; handle keyboard, safe areas, scroll; skip and pause always visible.
3. Pre-permission primers with a free "Not now"; ask contextually after the related action.
4. Ranges plus "I'd rather not say / don't know yet" in preferences; exact numbers only inside real flows.
5. Checklist with skip and not-applicable states, auto-resume, preferences pre-credited.
6. Restrained Buddgy motion: reactions on user events only, reduced-motion safe.
7. Trial/Pro offer is a post-win, dismissible, store-compliant card (price prominent, renewal terms, no toggle).
8. Activation = real transactions with real data in 7 days, not guide completion; instrument every step.
