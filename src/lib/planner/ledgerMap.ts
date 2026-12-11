// The planner's category library to the app's ledger categories and a line icon (document 26, section 3.3). A stored line
// counts the expenses of its `expenseCategories` against its amount, so every library key has an entry: the test fails
// when a key is added to the library without one.
import type { ExpenseCategory } from '@/lib/store/types'

export interface LedgerEntry { categories: ExpenseCategory[]; icon: string }
const e = (icon: string, ...categories: ExpenseCategory[]): LedgerEntry => ({ categories, icon })

export const LEDGER: Record<string, LedgerEntry> = {
  'housing.rent': e('house', 'Rent'),
  'housing.mortgage': e('house', 'Rent'),
  'housing.maintenance': e('house', 'Other'),
  'housing.property_fees': e('house', 'Other'),
  'utilities.electricity': e('zap', 'Utilities'),
  'utilities.water': e('droplets', 'Utilities'),
  'utilities.gas': e('zap', 'Utilities'),
  'utilities.internet': e('wifi', 'Utilities'),
  'utilities.mobile': e('smartphone', 'Utilities'),
  'food.groceries': e('shopping-basket', 'Groceries'),
  'food.work_meals': e('utensils-crossed', 'Food'),
  'food.eating_out': e('utensils-crossed', 'Food'),
  'food.delivery': e('utensils-crossed', 'Food'),
  'transport.fuel': e('fuel', 'Fuel'),
  'transport.public': e('bus', 'Transport'),
  'transport.ride_hailing': e('car', 'Transport'),
  'transport.parking_tolls': e('car', 'Transport'),
  'transport.car_service': e('car', 'Transport'),
  'transport.car_insurance': e('shield-check', 'Transport'),
  'transport.car_licence': e('car', 'Transport'),
  'family.allowance': e('users', 'Other'),
  'family.support': e('hand-heart', 'Remittance', 'Instapay'),
  'family.childcare': e('baby', 'Education'),
  'family.children': e('baby', 'Education', 'Shopping'),
  'family.gifts': e('gift', 'Shopping'),
  'health.medication': e('heart-pulse', 'Health'),
  'health.insurance': e('shield-check', 'Health'),
  'health.medical': e('heart-pulse', 'Health'),
  'education.school': e('graduation-cap', 'Education'),
  'education.tutoring': e('graduation-cap', 'Education'),
  'education.courses': e('graduation-cap', 'Education'),
  'household.supplies': e('shopping-basket', 'Shopping'),
  'household.help': e('users', 'Other'),
  'household.clothing': e('shopping-bag', 'Shopping'),
  'household.personal_care': e('shopping-bag', 'Shopping'),
  'household.yearly': e('calendar-clock', 'Other'),
  'leisure.entertainment': e('clapperboard', 'Enjoyment'),
  'leisure.travel': e('plane', 'Enjoyment'),
  'leisure.hobbies': e('clapperboard', 'Enjoyment'),
  'subscriptions.item': e('rotate-cw-clock', 'Subscription'),
  'giving.zakat': e('hand-heart', 'Other'),
  'giving.charity': e('hand-heart', 'Other'),
}

/** The ledger entry for a library key; a key the library does not know is a plain "Other" line. */
export const ledgerEntryOf =(cat: string | null | undefined): LedgerEntry => (cat ? LEDGER[cat] : undefined) ?? e('wallet', 'Other')
