import { useLocale } from '@/lib/i18n'
import type { Locale } from '@/lib/i18n/types'
import { arPlural } from '@/lib/i18n/arPlural'

const AR_TX = { one: 'معاملة', two: 'معاملتين', few: 'معاملات', many: 'معاملة', fem: true }
const AR_TOP_UP = { one: 'شحنة', two: 'شحنتين', few: 'شحنات', many: 'شحنة', fem: true }

/** Owner round 3e (top up a prepaid card or wallet) and 3f ("Is this your account?"). */
export interface TopUpMergeCopy {
  topUp: {
    rowTitle: (amount: string, card: string) => string
    rowSub: string
    pendingLabel: (count: number) => string
    title: (amount: string, currency: string) => string
    question: string
    account: string
    accountHint: string
    cash: string
    cashHint: (amount: string) => string
    cashAsk: string
    outside: string
    outsideHint: string
    income: string
    incomeHint: string
    noOtherAccounts: string
    save: string
    saved: string
    failed: string
  }
  merge: {
    rowTitle: (provisional: string, target: string) => string
    rowTitleMany: (provisional: string, bank: string) => string
    rowSub: (count: number) => string
    title: (bank: string, last4?: string) => string
    subtitle: string
    moves: (count: number, target: string) => string
    learns: string
    yes: (target: string) => string
    no: string
    which: string
    merged: (target: string) => string
    kept: string
    changed: string
  }
}

const COPY: Record<Locale, TopUpMergeCopy> = {
  en: {
    topUp: {
      rowTitle: (amount, card) => `${amount} loaded on ${card}`,
      rowSub: 'Where did it come from?',
      pendingLabel: (n) => (n === 1 ? '1 top up to explain' : `${n} top ups to explain`),
      title: (amount, currency) => `Top up ${amount} ${currency}`,
      question: 'Where did the money come from?',
      account: 'My account',
      accountHint: 'Net worth stays the same.',
      cash: 'Cash',
      cashHint: (amount) => `Cash on hand goes down by ${amount}.`,
      cashAsk: 'How much cash do you have now?',
      outside: 'Somewhere else',
      outsideHint: 'New money in buddget. Not income.',
      income: 'It was income',
      incomeHint: 'A salary or payment loaded on the card.',
      noOtherAccounts: 'No other accounts yet',
      save: 'Save top up',
      saved: 'Top up saved',
      failed: "Couldn't save. Try again.",
    },
    merge: {
      rowTitle: (p, t) => `Is ${p} your ${t}?`,
      rowTitleMany: (p, bank) => `Is ${p} one of your ${bank} accounts?`,
      rowSub: (n) => (n === 1 ? '1 transaction waiting' : `${n} transactions waiting`),
      title: (bank, last4) => (last4 ? `Is this your ${bank} account ••${last4}?` : `Is this your ${bank} account?`),
      subtitle: 'A bank message used this number.',
      moves: (n, t) => (n === 1 ? `1 transaction moves to ${t}` : `${n} transactions move to ${t}`),
      learns: 'Learns the number',
      yes: (t) => `Yes, it's ${t}`,
      no: "No, it's a different account",
      which: 'Which one?',
      merged: (t) => `Merged into ${t}`,
      kept: 'Kept as its own account',
      changed: 'This account changed, so nothing was merged.',
    },
  },
  ar: {
    topUp: {
      rowTitle: (amount, card) => `تم شحن ${amount} على ${card}`,
      rowSub: 'من أين جاءت؟',
      pendingLabel: (n) => `${arPlural(n, AR_TOP_UP)} بانتظار مصدرها`,
      title: (amount, currency) => `شحن ${amount} ${currency}`,
      question: 'من أين جاءت الأموال؟',
      account: 'حسابي',
      accountHint: 'صافي ثروتك لا يتغير.',
      cash: 'نقدًا',
      cashHint: (amount) => `ينقص النقد معك بمقدار ${amount}.`,
      cashAsk: 'كم معك نقدًا الآن؟',
      outside: 'من مكان آخر',
      outsideHint: 'أموال جديدة في buddget، وليست دخلًا.',
      income: 'كانت دخلًا',
      incomeHint: 'راتب أو دفعة شُحنت على البطاقة.',
      noOtherAccounts: 'لا توجد حسابات أخرى بعد',
      save: 'حفظ الشحن',
      saved: 'تم حفظ الشحن',
      failed: 'تعذّر الحفظ. حاول مرة أخرى.',
    },
    merge: {
      rowTitle: (p, t) => `هل \u2068${p}\u2069 هو حسابك \u2068${t}\u2069؟`,
      rowTitleMany: (p, bank) => `هل \u2068${p}\u2069 أحد حساباتك في \u2068${bank}\u2069؟`,
      rowSub: (n) => `${arPlural(n, AR_TX)} بانتظارك`,
      title: (bank, last4) => (last4 ? `هل هذا حسابك في \u2068${bank} ••${last4}\u2069؟` : `هل هذا حسابك في \u2068${bank}\u2069؟`),
      subtitle: 'استخدمت رسالة من البنك هذا الرقم.',
      moves: (n, t) => `تنتقل ${arPlural(n, AR_TX)} إلى ${t}`,
      learns: 'يتعلّم الرقم',
      yes: (t) => `نعم، إنه ${t}`,
      no: 'لا، إنه حساب آخر',
      which: 'أيّها؟',
      merged: (t) => `تم الدمج في ${t}`,
      kept: 'بقي حسابًا مستقلًا',
      changed: 'تغيّر هذا الحساب، فلم يُدمج شيء.',
    },
  },
}

export function useTopUpMergeCopy(): TopUpMergeCopy {
  const { locale } = useLocale()
  return COPY[locale]
}
