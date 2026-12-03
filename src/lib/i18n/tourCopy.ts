import { useLocale } from '@/lib/i18n'
import type { Locale } from '@/lib/i18n/types'
import type { TourStopId } from '@/lib/store/types'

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
  },
}

export function useTourCopy(): TourCopy {
  return TOUR_COPY[useLocale().locale]
}
