import { useLocale } from '@/lib/i18n'
import type { Locale } from '@/lib/i18n/types'

export type GoalChipKey = 'trip' | 'car' | 'home' | 'wedding' | 'education' | 'other'

/** The v2 start screens and the goal and debt questions before the tour. */
export interface TourStartCopy {
  language: string
  back: string
  welcome: { title: (name: string) => string; body: string; go: string; explore: string }
  prefs: {
    lead: string
    name: string
    namePlaceholder: string
    where: string
    countryPlaceholder: string
    main: string
    fromCountry: string
    unsupported: string
    second: string
    add: string
    remove: (code: string) => string
    look: string
    light: string
    dark: string
    cont: string
  }
  vision: { eyebrow: string; title: string; body: string; lines: [string, string, string]; go: string }
  goal: { title: string; body: string; chips: Record<GoalChipKey, string>; tell: string; send: string; skip: string }
  goalDone: { title: (name: string, date: string | null) => string; text: (monthly: string | null) => string; next: string; another: string }
  goalMore: { saved: string; title: string; body: string; other: string; done: string }
  debt: { title: string; body: string; card: string; installment: string; progress: string; borrowed: string; lent: string; none: string }
  debtDone: { title: string; body: string; owesYou: (name: string) => string; left: (amount: string) => string; cont: string; another: string }
  debtMore: { title: string; body: string; done: string }
  debtNone: { title: string; body: string; cont: string }
}

export const TOUR_START_COPY: Record<Locale, TourStartCopy> = {
  en: {
    language: 'Language',
    back: 'Back',
    welcome: {
      title: (name) => (name ? `Hi ${name},\nI'm Buddgy.` : "Hi, I'm Buddgy."),
      body: "Let's set buddget up around your real money. About 4 minutes; skip anything you don't have.",
      go: "Let's go",
      explore: "I'll explore on my own",
    },
    prefs: {
      lead: 'A few basics. You can change all of this later.',
      name: 'Your name',
      namePlaceholder: 'What should I call you?',
      where: 'Where you live',
      countryPlaceholder: 'Where do you live?',
      main: 'Main',
      fromCountry: "From your country. Pick the currency you're paid in.",
      unsupported: "Your country's currency isn't supported yet, so we picked USD. Pick the currency you're paid in.",
      second: 'Secondary currency',
      add: 'Add',
      remove: (code) => `Remove ${code}`,
      look: 'Look',
      light: 'Light',
      dark: 'Dark',
      cont: 'Continue',
    },
    vision: {
      eyebrow: 'Before we start',
      title: "I've got a few questions for you.",
      body: "buddget is here to help you reach your goals, stay financially steady, and keep growing. A couple of answers now and I'll plan around your life, not a template.",
      lines: ["Reach what you're dreaming of", 'Stay steady, month after month', 'Grow what you have'],
      go: "Let's go",
    },
    goal: {
      title: "Any big goal you're dreaming of?",
      body: 'Planning is how a dream becomes a date. Pick one, or tell me yours.',
      chips: { trip: 'Trip', car: 'Car', home: 'Home', wedding: 'Wedding', education: 'Education', other: 'Other' },
      tell: 'Or tell Buddgy in your own words…',
      send: 'Send',
      skip: 'Not right now',
    },
    goalDone: {
      title: (name, date) => (date ? `${name}, ${date}. Noted.` : `${name}. Noted.`),
      text: (monthly) => (monthly ? `About ${monthly} a month gets you there. Your budget will make room for it.` : 'Your budget will make room for it.'),
      next: 'Next',
      another: 'Add another goal',
    },
    goalMore: {
      saved: 'Saved',
      title: "Anything else you're saving for?",
      body: "Pick a type and I'll open the same sheet.",
      other: 'Something else',
      done: "That's all for now",
    },
    debt: {
      title: 'Do you have any debts?',
      body: 'I want to help you become debt-free, and planning is the fastest way there. Tap the kind you have.',
      card: 'Credit card',
      installment: 'Installments',
      progress: '4 of 12',
      borrowed: 'Borrowed money',
      lent: 'Money I lent',
      none: 'No debts',
    },
    debtDone: {
      title: "Got it. We'll plan your way out.",
      body: 'Debts get paid first in your plan, so they shrink every month.',
      owesYou: (name) => `${name} owes you`,
      left: (amount) => `${amount} left`,
      cont: 'Continue',
      another: 'Add another debt',
    },
    debtMore: { title: 'Any other debts?', body: "Tap a kind and I'll open its sheet.", done: "That's all" },
    debtNone: {
      title: "Debt-free. That's a great place to start.",
      body: "If you ever borrow or pay in installments, add it from the Debts tab and I'll plan around it.",
      cont: 'Continue',
    },
  },
  ar: {
    language: 'اللغة',
    back: 'رجوع',
    welcome: {
      title: (name) => (name ? `أهلًا ${name}،\nأنا بادجي.` : 'أهلًا، أنا بادجي.'),
      body: 'لنُعدّ buddget حول أموالك الحقيقية. نحو 4 دقائق، وتخطَّ ما لا ينطبق عليك.',
      go: 'لنبدأ',
      explore: 'سأستكشف بنفسي',
    },
    prefs: {
      lead: 'بعض الأساسيات. يمكنك تغيير كل ذلك لاحقًا.',
      name: 'اسمك',
      namePlaceholder: 'بماذا أناديك؟',
      where: 'أين تعيش',
      countryPlaceholder: 'أين تعيش؟',
      main: 'الأساسية',
      fromCountry: 'من بلدك. اختر العملة التي يُدفع لك بها.',
      unsupported: 'عملة بلدك غير مدعومة بعد، لذا اخترنا الدولار. اختر العملة التي يُدفع لك بها.',
      second: 'عملة ثانوية',
      add: 'إضافة',
      remove: (code) => `إزالة ${code}`,
      look: 'المظهر',
      light: 'فاتح',
      dark: 'داكن',
      cont: 'متابعة',
    },
    vision: {
      eyebrow: 'قبل أن نبدأ',
      title: 'لدي بعض الأسئلة لك.',
      body: 'buddget هنا ليساعدك على بلوغ أهدافك، والثبات المالي، ومواصلة النمو. إجابتان الآن وأخطط حول حياتك أنت، لا حول قالب جاهز.',
      lines: ['حقّق ما تحلم به', 'ابقَ ثابتًا شهرًا بعد شهر', 'نمِّ ما تملكه'],
      go: 'لنبدأ',
    },
    goal: {
      title: 'هل لديك هدف كبير تحلم به؟',
      body: 'التخطيط هو ما يحوّل الحلم إلى موعد. اختر واحدًا، أو أخبرني بحلمك.',
      chips: { trip: 'رحلة', car: 'سيارة', home: 'منزل', wedding: 'زفاف', education: 'تعليم', other: 'أخرى' },
      tell: 'أو أخبر بادجي بكلماتك…',
      send: 'إرسال',
      skip: 'ليس الآن',
    },
    goalDone: {
      title: (name, date) => (date ? `${name}، ${date}. تم التدوين.` : `${name}. تم التدوين.`),
      text: (monthly) => (monthly ? `نحو ${monthly} شهريًا توصلك إليها. ستفسح ميزانيتك مكانًا لها.` : 'ستفسح ميزانيتك مكانًا لها.'),
      next: 'التالي',
      another: 'أضف هدفًا آخر',
    },
    goalMore: {
      saved: 'محفوظ',
      title: 'هل تدّخر لشيء آخر؟',
      body: 'اختر نوعًا وسأفتح الورقة نفسها.',
      other: 'شيء آخر',
      done: 'هذا كل شيء الآن',
    },
    debt: {
      title: 'هل عليك أي ديون؟',
      body: 'أريد أن أساعدك لتصبح بلا ديون، والتخطيط أسرع طريق إلى ذلك. اضغط النوع الذي عليك.',
      card: 'بطاقة ائتمان',
      installment: 'أقساط',
      progress: '4 من 12',
      borrowed: 'مال مستلف',
      lent: 'مال سلّفته',
      none: 'لا ديون',
    },
    debtDone: {
      title: 'تمام. سنخطط للخروج منها.',
      body: 'الديون تُسدَّد أولًا في خطتك، فتتناقص كل شهر.',
      owesYou: (name) => `${name} مدين لك`,
      left: (amount) => `${amount} متبقية`,
      cont: 'متابعة',
      another: 'أضف دينًا آخر',
    },
    debtMore: { title: 'هل عليك ديون أخرى؟', body: 'اضغط نوعًا وسأفتح ورقته.', done: 'هذا كل شيء' },
    debtNone: {
      title: 'بلا ديون. بداية رائعة.',
      body: 'إن استلفت يومًا أو قسّطت، أضفه من تبويب الديون وسأخطط حوله.',
      cont: 'متابعة',
    },
  },
}

export function useTourStartCopy(): TourStartCopy {
  return TOUR_START_COPY[useLocale().locale]
}
