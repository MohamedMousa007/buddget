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
  flowIntro: { title: string; text: string }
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
    flowIntro: { title: 'This is Flow, your home.', text: 'Every pound in and out lands here, newest first.' },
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
    flowIntro: { title: 'هذه صفحة المعاملات، بيتك.', text: 'كل جنيه يدخل أو يخرج يظهر هنا، الأحدث أولًا.' },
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
