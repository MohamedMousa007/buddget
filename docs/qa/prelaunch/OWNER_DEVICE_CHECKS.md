# Owner device checks (real iPhone and real Android)

Simulators cannot prove these. Current store builds per docs: iOS 160 (App Store review, manual release), Android vc15 (closed test). The repo is at iOS build 161, Android versionCode 15. Use a test account, not your main one. For each item send back a screenshot or yes/no.

1. Subscribe (Settings, Pro, then pick a plan). Code: `src/lib/billing/purchases.ts` starts RevenueCat as your user id; buying goes through `purchaseFlow.ts`.
   - Steps: open Settings > Pro. Wait for the plans to show. Buy a plan with a sandbox (iPhone) or licence-tester (Android) account. Then kill the app and reopen. Then tap Restore.
   - Expect: plans show prices from the store (not "unavailable"); after buying, Pro shows as active within a few seconds; still Pro after relaunch; Restore says restored.
   - Send: screenshot of the Pro screen after buying and after relaunch. Yes/no: did a store sheet appear.
2. Cancel a purchase. Same screen; start a buy, then cancel in the store sheet.
   - Expect: you stay on Free, no error stuck on screen. Send: yes/no.
3. Google sign-in (both phones) and Apple sign-in (iPhone only; the Apple button is hidden on Android by design). Sign-out, then sign in from the first screen. Code: `src/hooks/useOAuthSignIn.ts`.
   - Expect: a native account sheet inside the app (no browser page), lands on Flow. Cancelling returns to the sign-in screen within about 10 seconds with no spinner stuck.
   - Send: yes/no for Google on each phone, Apple on iPhone.
4. Biometric lock (Settings > Privacy, "Use Face ID / fingerprint" toggle; screen `LockScreen.tsx`).
   - Steps: turn it on. Fully close the app, reopen.
   - Expect: a lock screen with a Face ID or fingerprint prompt; success opens the app; cancel leaves a retry button; no sign-in loop.
   - Send: yes/no; a screenshot if it asks for the email again.
5. Push notifications (Settings > Notifications, and the first-time prompt `PushPrePromptSheet`). Turn push on, allow the system prompt, then trigger one (send yourself a test SMS-parsed expense, or use the admin test push if you have it). Put the app in the background first.
   - Expect: the system permission prompt appears once; the push arrives on the lock screen; tapping it opens the right screen.
   - Send: screenshot of the push; yes/no for tap-to-open.
6. Local reminder (Insights reminder, `src/lib/native/insightsReminder.ts`). Allow notifications, set an Insights reminder a couple of minutes ahead, close the app.
   - Expect: the reminder arrives at that time. If notifications were denied, nothing arrives and no error. Send: yes/no.
7. Upgrade from the current store build. Install iOS 160 via TestFlight or Android vc15 from the closed test, sign in, add a few records, then install the new build over it (no uninstall).
   - Expect: you stay signed in, your data is intact, no onboarding replay, no white screen. If the minimum version is above your build, an "update required" screen shows with a working button (`UpdateGate.tsx`).
   - Send: yes/no per phone, plus the old and new build numbers.
8. Flow header logo after a cold start (Flow tab, top header). Swipe the app away, reopen, repeat 5 times, in light and dark mode.
   - Expect: the logo shows right away, the header sits below the status bar or notch, nothing overlaps the first card. Known past bug: on iPhone the header went under the status bar after the sign-in code step; check once right after a fresh sign-in too.
   - Send: one screenshot of the worst-looking start.
9. Android header after 20 cold starts. Close the app from recents and open it 20 times (count them).
   - Expect: the header is at the same place every time, below the status bar, and the gesture bar area at the bottom is not covered. Note the number of any start where it jumps or overlaps.
   - Send: the count of bad starts out of 20 and a screenshot of one bad one.
