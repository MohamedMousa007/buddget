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
