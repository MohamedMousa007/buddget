// The engine's option values (engine/fields.js) as the app's real sheets show them: which segment, icon and tint each
// one takes in screens/records.js. Values only: no word here is shown to a person (the labels are in the catalogues).
/** Income "How often" -> PaydayFormBody's SegmentedControl (Monthly, Bi-weekly, Weekly, Irregular). */
export const OFTEN = { monthly: 'Every month', twice: 'Twice a month', weekly: 'Every week', varies: 'It varies' }
export const OFTEN_UI = [[OFTEN.monthly, 'app.inc.monthly'], [OFTEN.twice, 'app.inc.biweekly'], [OFTEN.weekly, 'app.inc.weekly'], [OFTEN.varies, 'app.inc.irregular']]
/** A debt's "who" -> the sheet AddDebtOptionSheet routes it to, with its icon and tone. */
export const WHO = { bank: 'A bank', card: 'A card', shop: 'A shop or instalment plan', family: 'Family or a friend', other: 'Someone else' }
export const KIND_UI = { [WHO.bank]: ['landmark', 'var(--color-brand-amber)'], [WHO.card]: ['credit-card', 'var(--color-brand-green)'], [WHO.shop]: ['smartphone', 'var(--color-brand-primary)'], [WHO.family]: ['user', 'var(--color-brand-amber)'], [WHO.other]: ['users', 'var(--color-brand-amber)'] }
/** A savings kind -> AddHoldingSheet's kind card (icon, the app's own colour). */
export const SAV_UI = { 'Savings account': ['landmark', '#7EAEF9'], Certificate: ['landmark', '#2CE0C6'], 'Cash at home': ['banknote', '#B79CFF'], 'Gold (grams of 21 karat)': ['gem', 'var(--color-brand-gold)'] }
/** The app's own fields on its sheets that the plan does not read: the values each chip or segment saves (appPick). */
export const APP_OPTS = {
  incType: ['salary', 'bonus', 'side_hustle', 'rental', 'gift', 'refund', 'other'],
  itemType: ['phone', 'laptop', 'appliance', 'furniture', 'car', 'other'],
  planMode: ['total', 'per'],
  every: ['week', 'month', 'quarter', 'year'],
  cycle: ['weekly', 'monthly', 'quarterly', 'every_6_months', 'yearly'],
  goalCat: ['vacation', 'house', 'car', 'education', 'wedding', 'custom'],
  fundIt: ['share', 'manual'],
  remind: ['on', 'off'],
  defaultNew: ['on', 'off'],
  accType: ['bank', 'wallet'],
  savTab: ['pocket', 'investment'],
}
/** Where each record's fields live on the app record, for a sheet opened by a question about one detail. */
export const REC_PROP = {
  income: { name: 'name', amount: 'amount', day: 'dayOfMonth' },
  debt: { name: 'name', owed: 'balance', payment: 'installmentAmount', day: 'paymentDueDay', limit: 'creditLimit' },
  lent: { name: 'name', amount: 'balance' },
  goal: { name: 'name', amount: 'targetAmount', by: 'targetDate' },
  savings: { name: 'name', amount: 'currentBalance' },
  account: { name: 'name', amount: 'balance' },
}
/** A question's field that fills a different slot of the sheet (debt.payment's amount is the payment). */
export const SLOT_ALIAS = { 'debt.payment': { payment: 'amount', amount: '-', owed: '-' }, 'card.balance': { owed: 'balance' }, 'goal.earmark': { amount: '-' }, 'goal.price': { amount: '-' } }
export const FREQ = { monthly: 'Every month', weekly: 'Every week', biweekly: 'Twice a month', irregular: 'It varies' }
