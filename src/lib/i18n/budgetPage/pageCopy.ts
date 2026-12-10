import { monthNames } from '@/lib/i18n/dateFormat'

/** How a builder plan started: one of the three intents, a template, or null for Blank. */
type PlanStart = 'save' | 'goal' | 'debt' | 'template' | null
/** "<start> · <Month YYYY>" for the month a builder plan was made in (`asOf` is an ISO date). */
const builtName = (starts: Record<'save' | 'goal' | 'debt' | 'template' | 'blank', string>, locale: 'en' | 'ar') => (start: PlanStart, asOf: string) =>
  `${starts[start ?? 'blank']} · ${monthNames(locale)[Number(asOf.slice(5, 7)) - 1]} ${asOf.slice(0, 4)}`

/** Page-level copy for the Budget page: alerts, toasts, menu and the unplanned-spend card. Amounts arrive pre-formatted. */
export interface BudgetPageCopy {
  menu: { plans: string; newBudget: string }
  bufferMoved: (amount: string) => string
  bufferNoFree: string
  grouped: string
  planNames: { fresh: string; copyOf: (name: string) => string; built: (start: PlanStart, asOf: string) => string }
  loading: string
}

export const budgetPageCopyEn: BudgetPageCopy = {
  menu: { plans: 'Your budgets', newBudget: 'New budget' },
  bufferMoved: (amount) => `${amount} moved to your buffer`,
  bufferNoFree: 'No free money to move this cycle',
  grouped: 'Your lines are grouped into blocks',
  planNames: { fresh: 'New budget', copyOf: (name) => `${name} copy`, built: builtName({ save: 'Save more', goal: 'Big goal', debt: 'Get out of debt', template: 'Template', blank: 'My own budget' }, 'en') },
  loading: 'Loading your budget',
}

export const budgetPageCopyAr: BudgetPageCopy = {
  menu: { plans: 'ميزانياتك', newBudget: 'ميزانية جديدة' },
  bufferMoved: (amount) => `تم نقل ${amount} إلى الاحتياطي`,
  bufferNoFree: 'لا يوجد مبلغ حر لنقله في هذه الدورة',
  grouped: 'تم تجميع بنودك في أقسام',
  planNames: { fresh: 'ميزانية جديدة', copyOf: (name) => `نسخة من ${name}`, built: builtName({ save: 'ادخار أكثر', goal: 'هدف كبير', debt: 'الخروج من الدين', template: 'قالب', blank: 'ميزانيتي الخاصة' }, 'ar') },
  loading: 'جارٍ تحميل ميزانيتك',
}
