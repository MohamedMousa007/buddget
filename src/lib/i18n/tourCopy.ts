import { useLocale } from '@/lib/i18n'
import type { Locale } from '@/lib/i18n/types'
import type { TourStopId } from '@/lib/store/types'

/** The lock-screen story in the bank messages pop-up: a bank text, then buddget's "Logged". */
export interface LockStory {
  bank: string
  smsPre: string
  smsAmount: string
  smsMid: string
  merchant: string
  smsPost: string
  loggedAmount: string
  loggedPost: string
  detail: string
}

/** The v2 guided tour: bar, Buddgy's bubbles and the pause question. */
export interface TourCopy {
  stops: Record<TourStopId, string>
  skip: string
  exit: string
  progress: string
  next: string
  later: string
  flowIntro: { title: string; text: string }
  flowLog: { title: string; text: string; showMe: string }
  flowMenu: { title: string; text: string }
  flowVoice: { title: string; text: string; tryIt: string }
  /** Desktop has no + to hold: the voice practice is for the phone. */
  flowDesktop: { title: string; text: string }
  practice: { badge: string; title: string; note: string; cash: string; today: string; tryAgain: string; done: string; said: string }
  pause: { title: string; body: (done: number, total: number) => string; keepGoing: string; pause: string }
  accountsGo: { title: string; text: string; cta: string }
  accountsArrive: { title: string; text: string; cta: string; example: string }
  accountsDo: { title: string; text: string; cta: string }
  /** One line above each sheet of the add-account flow. */
  accountsSheet: { account: string; provider: string; card: string }
  accountsSee: { title: (name: string, money: string | null) => string; money: (amount: string, currency: string) => string; text: string; more: string }
  backToGuide: string
  /** The profile menu's Finish setup row while a tour exists. */
  finishDone: (done: number, total: number) => string
  incomeGo: { title: string; text: string }
  incomeArrive: { title: string; text: string; cta: string }
  incomeDo: { title: string; text: string; none: string }
  incomeSheet: { payday: string; varies: string }
  /** `shift` is the days the payday moved off its date (−1 = the day before). */
  incomeSee: { payday: (date: string) => string; shifted: (day: number, month: string, weekday: string, shift: number) => string; added: (name: string) => string; next: string }
  incomeNone: { title: string; text: string; cta: string; change: string }
  varies: {
    title: string
    options: Record<'varies' | 'not_earning' | 'supported', { title: string; sub: string }>
    average: string
    placeholder: string
    rather: string
    cta: string
  }
  subsGo: { title: string; text: string; cta: string }
  subsArrive: { title: string; text: string; cta: string }
  subsDo: { title: string; text: string; none: string }
  subsSheet: { catalog: string; configure: string }
  subsSee: { title: (count: number, amount: string, currency: string) => string; text: (name: string) => string; next: string; another: string }
  savingsGo: { title: string; text: string; cta: string }
  savingsDo: { title: string; text: string; cta: string; none: string }
  /** One line above the add chooser and above a pocket form that stays inside an account. */
  savingsSheet: { choose: string; held: string }
  savingsSee: { held: (amount: string, account: string) => string; heldText: (account: string) => string; added: string; next: string }
  /** `text` for everyone; `told` is added when debts from the start questions are already in. */
  debtsGo: { title: string; text: string; told: string; cta: string; none: string }
  debtsSee: { title: string; text: string; next: string; another: string }
  goalsGo: { one: (name: string) => string; many: string; text: string; empty: string; cta: string; skip: string }
  goalsSee: { title: string; pace: (name: string, amount: string, month: string) => string; next: string }
  sms: { title: string; bodyAndroid: string; bodyIos: string; turnOn: string; setUp: string; story: LockStory }
  budgetGo: { title: string; text: string; textDesktop: string; cta: string }
  budgetArrive: { title: string; text: string }
  /** The compact reminders pop-up: the four topics the app really sends. */
  notify: { title: string; body: string; topics: readonly { label: string; detail: string }[]; allow: string; notNow: string }
  done: {
    title: (name: string) => string
    body: string
    start: string
    /** What a done stop holds when there is nothing to name. */
    held: { flow: string; sms: string; budget: string; none: string; done: string }
  }
  pro: { title: string; until: (date: string) => string; saved: string; tap: string; fine: string; start: string; plans: string; resumeLater: string; whatsPro: string; then: string }
  /** Finish setup over the tour's stops: the Flow card, the setup sheet and the profile menu row. */
  setup: {
    title: string
    resume: string
    inMenu: string
    more: (count: number, names: string[]) => string
    doneList: (names: string[]) => string
    sub: Record<TourStopId, string>
  }
}

const enOrdinal = (d: number) => `${d}${d % 100 > 10 && d % 100 < 14 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[d % 10] ?? 'th'}`

export const TOUR_COPY: Record<Locale, TourCopy> = {
  en: {
    stops: {
      flow: 'Flow',
      accounts: 'Accounts',
      sms: 'Bank messages',
      income: 'Income',
      subs: 'Subscriptions',
      savings: 'Savings',
      debts: 'Debts',
      goals: 'Goals',
      budget: 'Budget',
    },
    skip: 'Skip',
    exit: 'Pause the tour',
    progress: 'Tour progress',
    next: 'Next',
    later: 'Later',
    flowIntro: { title: 'This is Flow, your home.', text: 'Every pound in and out lands here, newest first.' },
    flowLog: { title: 'Tap + to log anything.', text: 'An expense, money in, a receipt, a debt payment or savings.', showMe: 'Show me' },
    flowMenu: { title: 'Snap a receipt and I fill it in.', text: 'Add a card with no account, or hold + and just say it.' },
    flowVoice: { title: 'Hold + and just say it.', text: 'Try one, like “Coffee 45”. I\'ll ask for the mic first. Nothing is saved.', tryIt: 'Try it' },
    flowDesktop: { title: 'Try it on your phone.', text: 'Holding + and saying it works in the app on your phone. Nothing to set up here.' },
    practice: {
      badge: 'Practice · nothing is saved',
      title: 'Here\'s what I heard',
      note: 'In the app, this lands in Flow the moment you let go. Tap any part to fix it first.',
      cash: 'Cash',
      today: 'Today',
      tryAgain: 'Try again',
      done: 'Done',
      said: 'That\'s all it takes.',
    },
    pause: {
      title: 'Pause the tour?',
      body: (done, total) => `${done} of ${total} done. Pick it up any time from Finish setup.`,
      keepGoing: 'Keep going',
      pause: 'Pause',
    },
    accountsGo: { title: 'Next: where your money lives.', text: 'Tap Accounts.', cta: 'Take me there' },
    accountsArrive: {
      title: 'This is Accounts.',
      text: 'Here is how it looks with money in it. Banks keep their cards under them.',
      cta: 'Add my first account',
      example: 'Example',
    },
    accountsDo: { title: 'Start with your salary account.', text: 'Tap Bank account. Then add your balance.', cta: 'Add bank account' },
    accountsSheet: {
      account: 'Pick your bank and add today’s balance.',
      provider: 'Pick your bank from the list.',
      card: 'Debit spends your balance. Credit adds to what you owe.',
    },
    accountsSee: {
      title: (name, money) => (money ? `${name} is in: ${money}.` : `${name} is in.`),
      money: (amount, currency) => `${amount} ${currency}`,
      text: 'Tap a bank to see its cards. The + slot adds a card anytime.',
      more: 'Add more',
    },
    backToGuide: 'Back to the guide',
    finishDone: (done, total) => `${done} of ${total} done`,
    incomeGo: { title: 'Income lives in your menu.', text: 'Tap Income to add your salary.' },
    incomeArrive: {
      title: 'This is Paydays once it\'s working.',
      text: 'These are example numbers, not yours. I expect each payday and flag a late salary.',
      cta: 'Add my salary',
    },
    incomeDo: { title: 'Tap Salary.', text: 'I will stay with you in the form.', none: 'No regular income' },
    incomeSheet: { payday: 'Fill in your salary, then add it.', varies: 'Pick what fits you.' },
    incomeSee: {
      payday: (date) => `Payday is ${date}.`,
      shifted: (day, _month, weekday, shift) =>
        `The ${enOrdinal(day)} is a ${weekday}, so I'll expect it ${shift === -1 ? 'the day before' : shift === -2 ? 'two days before' : 'on the next working day'}.`,
      added: (name) => `${name} is in.`,
      next: 'Next: subscriptions',
    },
    incomeNone: {
      title: 'Got it. No fixed payday.',
      text: 'When money comes in, add it from Flow and I\'ll learn your rhythm.',
      cta: 'Continue',
      change: 'Change',
    },
    varies: {
      title: 'What\'s your income like?',
      options: {
        varies: { title: 'It changes month to month', sub: 'Freelance, commissions, business' },
        not_earning: { title: 'I\'m not earning right now', sub: 'Nothing to expect for now' },
        supported: { title: 'Someone supports me', sub: 'Allowance, family' },
      },
      average: 'Rough monthly average (optional)',
      placeholder: 'e.g. 8,000',
      rather: 'I\'d rather not say',
      cta: 'Continue',
    },
    subsGo: {
      title: 'Bills and subscriptions live here too.',
      text: 'Tap Subscriptions. Everything that leaves every month goes in one place.',
      cta: 'Take me there',
    },
    subsArrive: {
      title: 'This is Subscriptions once it has a few.',
      text: 'Example numbers, not yours. Everything that leaves every month, in one list.',
      cta: 'Add mine',
    },
    subsDo: { title: 'What leaves every month?', text: 'Tap Add a subscription and pick a service.', none: 'I don\'t have any' },
    subsSheet: { catalog: 'Pick a service, or Custom.', configure: 'Check the card it\'s charged to.' },
    subsSee: {
      title: (count, amount, currency) => `${count === 1 ? 'One subscription' : `${count} subscriptions`}, ${amount} ${currency} a month.`,
      text: (name) => `${name} is in. Tap it to see or change it.`,
      next: 'Next: savings',
      another: 'Add another',
    },
    savingsGo: { title: 'Money you set aside.', text: 'Tap Savings.', cta: 'Take me there' },
    savingsDo: {
      title: 'Savings is money set aside.',
      text: 'In the bank, gold, property, stocks, or crypto. Gold, stocks and crypto follow live prices. Have any?',
      cta: 'Add savings',
      none: 'I don\'t have any',
    },
    savingsSheet: { choose: 'Pick what you\'re adding.', held: 'It stays in the account, counted once.' },
    savingsSee: {
      held: (amount, account) => `${amount} set aside, still in ${account}.`,
      heldText: (account) => `It's counted once, inside ${account}'s balance, and held back from free to spend.`,
      added: 'Your savings are in.',
      next: 'Continue',
    },
    debtsGo: { title: 'Debts live here.', text: 'Anything you owe or lent.', told: 'The ones you told me are already in.', cta: 'Take me there', none: 'No debts' },
    debtsSee: {
      title: 'Everything you owe, and what you\'re owed.',
      text: 'Pay something and it shrinks here. Bank messages can match payments for you.',
      next: 'Continue',
      another: 'Add another',
    },
    goalsGo: {
      one: (name) => `Your ${name} goal lives here.`,
      many: 'Your goals live here.',
      text: 'Open Goals to see how far you are.',
      empty: 'Set a goal here.',
      cta: 'Open Goals',
      skip: 'Skip',
    },
    goalsSee: {
      title: 'Track it here. I\'ll tell you if you drift.',
      pace: (name, amount, month) => `${name}: ${amount} a month gets you there by ${month}.`,
      next: 'Continue',
    },
    sms: {
      title: 'Let\'s set up bank messages',
      bodyAndroid: 'So every purchase logs itself. Codes and other texts stay on your phone.',
      bodyIos: 'So every purchase logs itself. On iPhone it works through a Shortcut that takes about a minute.',
      turnOn: 'Turn on',
      setUp: 'Set it up',
      story: {
        bank: 'CIB',
        smsPre: 'Purchase of ',
        smsAmount: 'EGP 165.00',
        smsMid: ' at ',
        merchant: 'NETFLIX.COM',
        smsPost: ' on card ••7302.',
        loggedAmount: 'EGP 165',
        loggedPost: ' at Netflix',
        detail: 'Subscriptions · Card ••7302',
      },
    },
    budgetGo: { title: 'Your budget lives here.', text: 'Tap Budget, top right, any time.', textDesktop: 'Open Budget from the sidebar, any time.', cta: 'Open it' },
    budgetArrive: { title: 'This is your budget.', text: 'Pick a starting point. I only ask what I don\'t know yet.' },
    notify: {
      title: 'Reminders that matter',
      body: 'Only what you switch on.',
      topics: [
        { label: 'Bills & subscriptions', detail: '3 days before, and on the day' },
        { label: 'Debt payments', detail: 'the day before' },
        { label: 'Goals', detail: 'at 25, 50, 75, 100%' },
        { label: 'Behind plan', detail: 'only when you slip' },
      ],
      allow: 'Allow reminders',
      notNow: 'Not now',
    },
    done: {
      title: (name) => (name ? `You're set up, ${name}.` : 'You\'re set up.'),
      body: 'Everything you added is already working for you.',
      start: 'Start using buddget',
      held: { flow: 'Your home', sms: 'Connected', budget: 'Plan drafted', none: 'None for now', done: 'Done' },
    },
    pro: {
      title: 'Your Pro trial is on',
      until: (date) => `You have Pro until ${date}.`,
      saved: 'Your setup is saved.',
      tap: 'Tap the card to see what\'s included',
      fine: 'No card. Nothing charges. Then you\'re back on Free and your data stays.',
      start: 'Start using buddget',
      plans: 'See plans',
      resumeLater: 'Resume later',
      whatsPro: 'What\'s Pro?',
      then: 'Then yearly, if you choose',
    },
    setup: {
      title: 'Finish setting up',
      resume: 'Resume the tour',
      inMenu: 'Or find it in the menu',
      more: (count, names) => `+${count} more: ${names.join(', ')}`,
      doneList: (names) => `Done: ${names.join(', ')}`,
      sub: {
        flow: 'Your home: every pound in and out',
        accounts: 'Add where your money lives',
        sms: 'Read your bank messages',
        income: 'Add your salary and payday',
        subs: 'Add what renews every month',
        savings: 'Money you set aside',
        debts: 'What you owe, and what you lent',
        goals: 'Something to save for',
        budget: 'Plan your month',
      },
    },
  },
  ar: {
    stops: {
      flow: 'المعاملات',
      accounts: 'الحسابات',
      sms: 'رسائل البنك',
      income: 'الدخل',
      subs: 'الاشتراكات',
      savings: 'المدخرات',
      debts: 'الديون',
      goals: 'الأهداف',
      budget: 'الميزانية',
    },
    skip: 'تخطَّ',
    exit: 'إيقاف الجولة مؤقتًا',
    progress: 'تقدّم الجولة',
    next: 'التالي',
    later: 'لاحقًا',
    flowIntro: { title: 'هذه صفحة المعاملات، بيتك.', text: 'كل جنيه يدخل أو يخرج يظهر هنا، الأحدث أولًا.' },
    flowLog: { title: 'اضغط + لتسجّل أي شيء.', text: 'مصروف أو دخل أو إيصال أو سداد دين أو ادخار.', showMe: 'أرني' },
    flowMenu: { title: 'صوّر الإيصال وأنا أعبّئه.', text: 'أضف بطاقة بدون حساب، أو اضغط مطولًا على + وقل ما تريد.' },
    flowVoice: { title: 'اضغط مطولًا على + وقلها فقط.', text: 'جرّب واحدة، مثل «قهوة 45». سأطلب الميكروفون أولًا. لن يُحفظ شيء.', tryIt: 'جرّبها' },
    flowDesktop: { title: 'جرّبها على هاتفك.', text: 'الضغط مطولًا على + وقول ما تريد يعمل في التطبيق على هاتفك. لا شيء تُعدّه هنا.' },
    practice: {
      badge: 'تجربة · لا يُحفظ شيء',
      title: 'هذا ما سمعته',
      note: 'في التطبيق تظهر في المعاملات بمجرد أن ترفع إصبعك. اضغط أي جزء لتصحيحه أولًا.',
      cash: 'نقد',
      today: 'اليوم',
      tryAgain: 'مرة أخرى',
      done: 'تم',
      said: 'هذا كل ما في الأمر.',
    },
    pause: {
      title: 'نوقف الجولة مؤقتًا؟',
      body: (done, total) => `${done} من ${total} منجزة. أكملها متى شئت من «أكمل الإعداد».`,
      keepGoing: 'أكمل',
      pause: 'إيقاف',
    },
    accountsGo: { title: 'التالي: أين تعيش أموالك.', text: 'اضغط على الحسابات.', cta: 'خذني إليها' },
    accountsArrive: {
      title: 'هذه صفحة الحسابات.',
      text: 'هكذا تبدو وفيها أموال. كل بنك يحتفظ ببطاقاته تحته.',
      cta: 'أضف أول حساب',
      example: 'مثال',
    },
    accountsDo: { title: 'ابدأ بحساب راتبك.', text: 'اضغط حساب بنكي. ثم أضف رصيدك.', cta: 'أضف حسابًا بنكيًا' },
    accountsSheet: {
      account: 'اختر بنكك وأضف رصيد اليوم.',
      provider: 'اختر بنكك من القائمة.',
      card: 'الخصم يُنفق من رصيدك. والائتمان يزيد ما عليك.',
    },
    accountsSee: {
      // Isolated, so a Latin bank name before the colon cannot pull the amount across it (device round 4, finding 19).
      title: (name, money) => (money ? `أُضيف \u2068${name}\u2069: \u2068${money}\u2069.` : `أُضيف \u2068${name}\u2069.`),
      money: (amount, currency) => `${amount} ${currency === 'EGP' ? 'جنيهًا' : currency}`,
      text: 'اضغط على بنك لترى بطاقاته. خانة + تضيف بطاقة في أي وقت.',
      more: 'أضف المزيد',
    },
    backToGuide: 'العودة إلى الدليل',
    finishDone: (done, total) => `${done} من ${total} منجزة`,
    incomeGo: { title: 'الدخل موجود في قائمتك.', text: 'اضغط على الدخل لتضيف راتبك.' },
    incomeArrive: {
      title: 'هذه أيام القبض عندما تعمل.',
      text: 'هذه أرقام مثال وليست أرقامك. أتوقع كل يوم قبض وأنبهك إن تأخر الراتب.',
      cta: 'أضف راتبي',
    },
    incomeDo: { title: 'اضغط على الراتب.', text: 'سأبقى معك داخل النموذج.', none: 'لا دخل منتظم' },
    incomeSheet: { payday: 'املأ راتبك ثم أضفه.', varies: 'اختر ما يناسبك.' },
    incomeSee: {
      payday: (date) => `يوم القبض هو ${date}.`,
      shifted: (day, month, weekday, shift) =>
        `يوافق ${day} ${month} يوم ${weekday.replace(/^ال/, '')}، لذا سأتوقعه ${shift === -1 ? 'قبله بيوم' : shift === -2 ? 'قبله بيومين' : 'في أول يوم عمل بعده'}.`,
      added: (name) => `أُضيف ${name}.`,
      next: 'التالي: الاشتراكات',
    },
    incomeNone: {
      title: 'حسنًا. بلا يوم قبض ثابت.',
      text: 'عندما يصلك مال، أضفه من صفحة المعاملات وسأتعلم إيقاعك.',
      cta: 'متابعة',
      change: 'تغيير',
    },
    varies: {
      title: 'كيف هو دخلك؟',
      options: {
        varies: { title: 'يتغير من شهر لآخر', sub: 'عمل حر، عمولات، تجارة' },
        not_earning: { title: 'لا أحقق دخلًا حاليًا', sub: 'لا شيء متوقع حاليًا' },
        supported: { title: 'يعولني شخص ما', sub: 'مصروف، أسرة' },
      },
      average: 'متوسط شهري تقريبي (اختياري)',
      placeholder: 'مثلًا 8,000',
      rather: 'أفضّل ألا أقول',
      cta: 'متابعة',
    },
    subsGo: {
      title: 'الفواتير والاشتراكات هنا أيضًا.',
      text: 'اضغط على الاشتراكات. كل ما يُخصم كل شهر يجتمع في مكان واحد.',
      cta: 'خذني إليها',
    },
    subsArrive: {
      title: 'هذه الاشتراكات عندما يكون فيها بعضها.',
      text: 'أرقام مثال وليست أرقامك. كل ما يُخصم كل شهر في قائمة واحدة.',
      cta: 'أضف اشتراكاتي',
    },
    subsDo: { title: 'ما الذي يُخصم كل شهر؟', text: 'اضغط على أضف اشتراكًا واختر خدمة.', none: 'ليس لدي اشتراكات' },
    subsSheet: { catalog: 'اختر خدمة، أو مخصص.', configure: 'تأكد من البطاقة التي يُخصم منها.' },
    subsSee: {
      title: (count, amount, currency) =>
        `${count === 1 ? 'اشتراك واحد' : count === 2 ? 'اشتراكان' : `${count} اشتراكات`}، ${amount} ${currency === 'EGP' ? 'جنيهًا' : currency} في الشهر.`,
      text: (name) => `${name} أُضيف. اضغط عليه لعرضه أو تعديله.`,
      next: 'التالي: المدخرات',
      another: 'أضف آخر',
    },
    savingsGo: { title: 'المال الذي تضعه جانبًا.', text: 'اضغط المدخرات.', cta: 'خذني إليها' },
    savingsDo: {
      title: 'المدخرات مال تضعه جانبًا.',
      text: 'في البنك، أو ذهب، أو عقار، أو أسهم، أو عملات رقمية. الذهب والأسهم والعملات الرقمية بأسعار لحظية. هل لديك شيء منها؟',
      cta: 'أضف مدخرات',
      none: 'ليس لدي',
    },
    savingsSheet: { choose: 'اختر ما تضيفه.', held: 'يبقى في الحساب ويُحسب مرة واحدة.' },
    savingsSee: {
      held: (amount, account) => `${amount} جانبًا، وما زالت في ${account}.`,
      heldText: (account) => `تُحسب مرة واحدة داخل رصيد ${account}، ومحجوزة عن المتاح للإنفاق.`,
      added: 'مدخراتك أُضيفت.',
      next: 'متابعة',
    },
    debtsGo: { title: 'الديون هنا.', text: 'أي شيء عليك أو سلّفته.', told: 'التي أخبرتني بها موجودة بالفعل.', cta: 'خذني إليها', none: 'لا ديون' },
    debtsSee: {
      title: 'كل ما عليك، وكل ما يُستحق لك.',
      text: 'حين تدفع شيئًا ينقص هنا. ويمكن لرسائل البنك مطابقة الدفعات عنك.',
      next: 'متابعة',
      another: 'أضف دينًا آخر',
    },
    goalsGo: {
      one: (name) => `هدف ${name} موجود هنا.`,
      many: 'أهدافك موجودة هنا.',
      text: 'افتح الأهداف لترى أين وصلت.',
      empty: 'ضع هدفًا من هنا.',
      cta: 'افتح الأهداف',
      skip: 'تخطَّ',
    },
    goalsSee: {
      title: 'تابعه من هنا. وسأخبرك إن ابتعدت عن المسار.',
      pace: (name, amount, month) => `${name}: ${amount} شهريًا توصلك إليها بحلول ${month}.`,
      next: 'متابعة',
    },
    sms: {
      title: 'لنُعدّ رسائل البنك',
      bodyAndroid: 'حتى تُسجَّل كل عملية شراء تلقائيًا. الرموز والرسائل الأخرى تبقى على هاتفك.',
      bodyIos: 'حتى تُسجَّل كل عملية شراء تلقائيًا. على الآيفون يعمل عبر اختصار يستغرق نحو دقيقة.',
      turnOn: 'فعّل',
      setUp: 'ابدأ الإعداد',
      story: {
        bank: 'CIB',
        smsPre: 'عملية شراء بمبلغ ',
        smsAmount: 'EGP 165.00',
        smsMid: ' من ',
        merchant: 'NETFLIX.COM',
        smsPost: ' بالبطاقة ••7302.',
        loggedAmount: 'EGP 165',
        loggedPost: ' في Netflix',
        detail: 'اشتراكات · بطاقة ••7302',
      },
    },
    budgetGo: { title: 'ميزانيتك هنا.', text: 'اضغط «الميزانية» في أعلى اليمين في أي وقت.', textDesktop: 'افتح «الميزانية» من الشريط الجانبي في أي وقت.', cta: 'افتحها' },
    budgetArrive: { title: 'هذه ميزانيتك.', text: 'اختر نقطة بداية. لن أسأل إلا عمّا لا أعرفه بعد.' },
    notify: {
      title: 'تذكيرات تهمّك',
      body: 'فقط ما تفعّله.',
      topics: [
        { label: 'الفواتير والاشتراكات', detail: 'قبل 3 أيام، وفي اليوم نفسه' },
        { label: 'دفعات الديون', detail: 'قبل يوم' },
        { label: 'الأهداف', detail: 'عند 25 و50 و75 و100%' },
        { label: 'خلف الخطة', detail: 'فقط عند التأخر' },
      ],
      allow: 'اسمح بالتذكيرات',
      notNow: 'ليس الآن',
    },
    done: {
      title: (name) => (name ? `أنت جاهز يا ${name}.` : 'أنت جاهز.'),
      body: 'كل ما أضفته يعمل لأجلك الآن.',
      start: 'ابدأ استخدام buddget',
      held: { flow: 'بيتك', sms: 'متصلة', budget: 'تمت صياغة الخطة', none: 'لا شيء حاليًا', done: 'تم' },
    },
    pro: {
      title: 'تجربة برو مفعّلة',
      until: (date) => `لديك برو حتى ${date}.`,
      saved: 'تم حفظ إعدادك.',
      tap: 'اضغط على البطاقة لترى ما يتضمنه برو',
      fine: 'بلا بطاقة. لن يُخصم شيء. بعدها تعود إلى المجاني وتبقى بياناتك.',
      start: 'ابدأ باستخدام buddget',
      plans: 'شاهد الخطط',
      resumeLater: 'أكمل لاحقًا',
      whatsPro: 'ما هو برو؟',
      then: 'ثم سنويًا، إن اخترت',
    },
    setup: {
      title: 'أكمل الإعداد',
      resume: 'أكمل الجولة',
      inMenu: 'أو ابحث عنها في القائمة',
      more: (count, names) => `+${count} أخرى: ${names.join('، ')}`,
      doneList: (names) => `منجزة: ${names.join('، ')}`,
      sub: {
        flow: 'بيتك: كل جنيه داخل وخارج',
        accounts: 'أضف أين تعيش أموالك',
        sms: 'اقرأ رسائل بنكك',
        income: 'أضف راتبك وموعد صرفه',
        subs: 'أضف ما يتجدد كل شهر',
        savings: 'مال جانبته',
        debts: 'ما عليك وما سلّفته',
        goals: 'شيء تدّخر له',
        budget: 'خطط لشهرك',
      },
    },
  },
}

export function useTourCopy(): TourCopy {
  return TOUR_COPY[useLocale().locale]
}
