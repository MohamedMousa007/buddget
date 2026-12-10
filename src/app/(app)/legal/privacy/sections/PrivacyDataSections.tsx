import { LegalSection } from '@/components/legal/LegalSection'

/** Sections 1–5: Who We Are, What Data, How Collected, Third Parties, How We Use Data. */
export function PrivacyDataSections() {
  return (
    <>
      <LegalSection title="1. Who We Are">
        <p>
          buddget (&ldquo;we,&rdquo; &ldquo;us,&rdquo; &ldquo;our&rdquo;) is an independently operated personal finance application.
          The Service is currently operated by an individual and has not yet established a formal legal
          entity. For all privacy inquiries, contact{' '}
          <a href="mailto:support@buddget.app" className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline">
            support@buddget.app
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="2. What Data We Collect">
        <p>We collect the following categories of data:</p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Account data:</strong> Email
          address, display name, profile photo (optional), country, city, phone number (optional).
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Authentication data:</strong>{' '}
          Hashed passwords (for email/password accounts), session tokens, and OAuth tokens from Google
          or Apple where you choose to sign in that way.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Financial data:</strong> Expenses,
          income sources, debts, savings balances, budget plans, payment methods, subscriptions, and
          financial goals you create within the app. This means the figures and labels you enter or
          approve, such as transaction amounts, merchant names, dates, categories and balances. We do
          not connect to your bank, and we never ask for your bank login or password.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Voice data:</strong> Audio
          recordings you initiate when using voice expense entry. Audio is transmitted to our servers,
          transcribed using Groq&apos;s Whisper API, and immediately discarded. Only the transcribed text
          and resulting expense entry are retained.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Camera and image data:</strong>{' '}
          Receipt photos you capture using the camera feature. Images are transmitted to our servers for
          AI-powered analysis using Google Gemini Vision. Images are not permanently stored after
          expense data has been extracted.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Biometric data:</strong> When you
          enable biometric sign-in, biometric verification (Face ID, fingerprint) is performed entirely
          by your device operating system. Biometric data never leaves your device and is never
          transmitted to or stored on our servers.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">
            SMS transaction data (opt-in only):
          </strong>{' '}
          SMS tracking is optional and off by default. It stays off until you choose to turn it on
          yourself in the app&apos;s settings and allow the SMS permission on your device, and you can
          turn it off or revoke the permission at any time. When you enable SMS auto-tracking, the
          text content of the SMS messages you authorize is
          transmitted to our servers for parsing: messages from business senders (such as banks,
          wallets and other companies) that contain a number, and other messages that look like a
          transaction. Messages that turn out not to be transactions are rejected and deleted within 7
          days; for transactions, the expense data extracted (amount, merchant, date, category) is
          stored with your account. We keep the raw message for
          at most 30 days (7 days for messages that are rejected or contain a one-time code; up to
          60 days for a message still waiting for you to confirm it), then delete it. After that only a masked version, with numbers, names and account details
          removed, is kept to improve how messages are parsed. Learned message patterns
          that are seen rarely are deleted after 180 days; patterns that recur across many messages
          and contain no personal details are kept so parsing keeps working. No raw message is ever
          kept longer than 60 days. SMS data is encrypted in transit and at rest, is used only to
          provide this feature and improve its accuracy, is never sold, and is never used for
          advertising.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">AI query data:</strong>{' '}
          Natural-language messages and financial context submitted to Buddgy, our AI assistant. These
          are sent to the Google Gemini API for processing. We do not keep a transcript of Buddgy
          conversations on our servers. We do keep usage counts and the short notes Buddgy saves to
          remember your preferences and facts you tell it.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">
            Push notification tokens:
          </strong>{' '}
          Device tokens used to deliver push notifications to your device via Firebase Cloud Messaging
          (Android and web) and Apple Push Notification service (iOS). Tokens are stored linked to your
          account and deleted when you disable notifications or delete your account.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Usage data:</strong> App usage
          patterns, device type, operating system, browser information, and IP addresses collected
          automatically through Supabase infrastructure for security and service reliability purposes.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Purchase and plan data:</strong> Your plan (Free, trial or Pro), the
          store you bought through, product and renewal dates, your Sparks balance and purchase history,
          loyalty points, tier and streak, and the invites you send or accept. Payments are taken by
          Apple or Google; we never see or store your card or payment details. We receive purchase
          records (order, product, price, dates, refund status) from RevenueCat.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Device and invite data:</strong> An identifier the app generates for
          your device (it is not the advertising ID), device model, platform, app version, whether
          notifications are allowed and the state of SMS tracking. We use these to keep your devices in
          sync, deliver notifications and detect abuse of the free trial and of invites. For that we
          also keep a one-way keyed hash of your email address (so a trial or an invite can be claimed
          only once per mailbox) and, for invites, a coarse network key (the first part of the network
          address, keyed so it cannot be read back). We do not collect your advertising identifier and
          we do not track you across other companies&apos; apps or websites.
        </p>
      </LegalSection>

      <LegalSection title="3. How We Collect Data">
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Directly from you:</strong> When
          you register, enter financial data, complete onboarding, use voice or camera features, or
          contact support.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">OAuth providers:</strong> When you
          choose Sign in with Google or Sign in with Apple, those providers share your email address and
          profile name with us upon your explicit authorization.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">SMS Bridge (opt-in):</strong> When
          you configure and activate the iOS Shortcut or Android background service to forward the SMS
          messages described above to our ingest endpoint. You must explicitly enable this feature and authorize an
          access token.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Automatically:</strong> Supabase
          infrastructure logs request metadata (IP address, timestamps, user agent) for security
          purposes.
        </p>
        <p>
          <strong className="text-[var(--color-brand-text-primary)]">Local device storage:</strong>{' '}
          Financial data is cached in your browser or device local storage to enable offline access.
          This data does not leave your device except through normal authenticated API calls to our
          servers.
        </p>
      </LegalSection>

      <LegalSection title="4. Third-Party Services That Receive Your Data">
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">
              Supabase (supabase.com):
            </strong>{' '}
            Authentication, database, and file storage. Processes your account and financial data on
            our behalf. Data is stored on Supabase servers in Frankfurt, Germany (EU Central region).{' '}
            <a
              href="https://supabase.com/privacy"
              className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">
              Google Gemini API (Google LLC):
            </strong>{' '}
            Processes Buddgy queries, receipt image analysis and the AI fallback for parsing bank messages we cannot read with learned patterns. Your budget context and images are
            transmitted to Google servers when you use AI features. We use the paid tier to prevent
            your data from being used for Google model training.{' '}
            <a
              href="https://policies.google.com/privacy"
              className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">Groq (groq.com):</strong>{' '}
            Processes voice audio for transcription using Whisper. Audio is sent to Groq servers for
            real-time transcription and is not retained by Groq beyond processing.{' '}
            <a
              href="https://groq.com/privacy"
              className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">
              Sentry (Functional Software, Inc.):
            </strong>{' '}
            Receives crash and error reports from the app, including your account identifier and device information, so we can find and fix bugs.{' '}
            <a
              href="https://sentry.io/privacy/"
              className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">
              Resend (resend.com):
            </strong>{' '}
            Sends account emails on our behalf (sign-in codes, password resets, support replies). Receives your email address and the message content.{' '}
            <a
              href="https://resend.com/legal/privacy-policy"
              className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">
              Linear (linear.app):
            </strong>{' '}
            Your feedback and support requests are forwarded to our issue tracker so we can act on them. The subject and details you write are included, together with your account ID (not your email address). Deleting your account cannot reach Linear, so a copy of what you sent stays there until you ask us to remove it.{' '}
            <a
              href="https://linear.app/privacy"
              className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">
              Firebase Cloud Messaging (Google LLC):
            </strong>{' '}
            Delivers push notifications to Android devices and web browsers. Only a notification
            payload (title and a short body) and your device token are transmitted.
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">
              Apple Push Notification service (Apple Inc.):
            </strong>{' '}
            Delivers push notifications to iOS devices. Same content limitations as above.
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">
              Sign in with Google / Sign in with Apple:
            </strong>{' '}
            Authentication only. We receive your email and name. We do not receive your password.
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">RevenueCat (RevenueCat, Inc.):</strong>{' '}
            Manages subscriptions and Sparks purchases. Receives an identifier for your account and the purchase records from the App Store or Google Play (product, price, dates, refund status). It does not receive your card details.{' '}
            <a
              href="https://www.revenuecat.com/privacy"
              className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">Apple App Store and Google Play:</strong>{' '}
            Take payment for Pro and Sparks, and decide refunds. They handle your payment details under their own terms; we only receive the purchase records described above.
          </li>
          <li>
            <strong className="text-[var(--color-brand-text-primary)]">Vercel (Vercel Inc.):</strong>{' '}
            Hosts our web app and servers, in Frankfurt, Germany. Requests pass through it, so it processes the same data as the app sends us, on our behalf.{' '}
            <a
              href="https://vercel.com/legal/privacy-policy"
              className="text-[var(--color-brand-primary-ink)] underline underline-offset-2 hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </a>
          </li>
        </ul>
        <p>
          We do not sell, rent, or trade your personal data to any third party for marketing or
          advertising purposes.
        </p>
      </LegalSection>

      <LegalSection title="5. How We Use Your Data">
        <p>We use your data solely to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Provide, maintain, and improve the Service</li>
          <li>Authenticate your identity and maintain your session</li>
          <li>Process and store financial entries you create</li>
          <li>
            Generate AI-powered budget recommendations and insights via Buddgy on your request
          </li>
          <li>
            Detect and log bank transactions from SMS messages when you enable auto-tracking
          </li>
          <li>Send push notifications you have opted in to receive</li>
          <li>Detect and prevent fraud, abuse, and security incidents</li>
          <li>Respond to your support requests</li>
          <li>Comply with applicable legal obligations</li>
        </ul>
        <p>
          We do not use your data for advertising, behavioral profiling for third parties, or any
          purpose unrelated to operating the Service.
        </p>
      </LegalSection>
    </>
  )
}
