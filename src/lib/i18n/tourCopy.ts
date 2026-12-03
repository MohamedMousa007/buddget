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
  practice: { badge: string; title: string; note: string; cash: string; today: string; tryAgain: string; done: string; said: string }
  pause: { title: string; body: (done: number, total: number) => string; keepGoing: string; pause: string }
  accountsGo: { title: string; text: string; cta: string }
  accountsArrive: { title: string; text: string; cta: string; example: string }
  accountsDo: { title: string; text: string; cta: string }
  /** One line above each sheet of the add-account flow. */
  accountsSheet: { account: string; provider: string; card: string }
  accountsSee: { title: (name: string, money: string | null) => string; money: (amount: string, currency: string) => string; text: string; more: string }
  backToGuide: string
  sms: { title: string; bodyAndroid: string; bodyIos: string; turnOn: string; setUp: string; story: LockStory }
}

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
      title: (name, money) => (money ? `أُضيف ${name}: ${money}.` : `أُضيف ${name}.`),
      money: (amount, currency) => `${amount} ${currency === 'EGP' ? 'جنيهًا' : currency}`,
      text: 'اضغط على بنك لترى بطاقاته. خانة + تضيف بطاقة في أي وقت.',
      more: 'أضف المزيد',
    },
    backToGuide: 'العودة إلى الدليل',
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
  },
}

export function useTourCopy(): TourCopy {
  return TOUR_COPY[useLocale().locale]
}
