// Default category library. `need` decides where a line sits on the ladder:
//   fixed      = a bill: a need, funded in full with the other needs
//   flexneed   = a need whose amount can flex (groceries, fuel): still funded in full; the engine never trims a need
//   commitment = a social commitment (family support, zakat): funded after priority debts and known costs, in the
//                order the user chooses
//   want       = lifestyle: part protected, the rest the first place a trim is proposed
// How needs are ordered when even they cannot all be paid is a judgement, so it lives in policy.js (survivalRank).

import type { Loose } from './types'
export const GROUPS = {
  housing: 'Housing',
  utilities: 'Utilities and communications',
  food: 'Food',
  transport: 'Transport',
  family: 'Family and children',
  health: 'Health',
  education: 'Education',
  household: 'Household and personal',
  leisure: 'Leisure',
  subscriptions: 'Subscriptions',
  giving: 'Giving',
}

const c = (label: Loose, need: Loose) => ({ label, need })

export const CATS: Loose = {
  'housing.rent': c('Rent', 'fixed'),
  'housing.mortgage': c('Home instalment', 'fixed'),
  'housing.maintenance': c('Building fees and upkeep', 'fixed'),
  'housing.property_fees': c('Property fees and tax', 'fixed'),
  'utilities.electricity': c('Electricity', 'fixed'),
  'utilities.water': c('Water', 'fixed'),
  'utilities.gas': c('Gas', 'fixed'),
  'utilities.internet': c('Home internet', 'fixed'),
  'utilities.mobile': c('Mobile', 'fixed'),
  'food.groceries': c('Groceries', 'flexneed'),
  'food.work_meals': c('Meals at work', 'flexneed'),
  'food.eating_out': c('Eating out', 'want'),
  'food.delivery': c('Food delivery', 'want'),
  'transport.fuel': c('Fuel', 'flexneed'),
  'transport.public': c('Public transport', 'flexneed'),
  'transport.ride_hailing': c('Ride-hailing', 'want'),
  'transport.parking_tolls': c('Parking and tolls', 'flexneed'),
  'transport.car_service': c('Car servicing and repairs', 'flexneed'),
  'transport.car_insurance': c('Car insurance', 'fixed'),
  'transport.car_licence': c('Car licence', 'fixed'),
  'family.allowance': c('Household allowance', 'fixed'),
  'family.support': c('Family support', 'commitment'),
  'family.childcare': c('Childcare', 'fixed'),
  'family.children': c('Children', 'flexneed'),
  'family.gifts': c('Gifts and occasions', 'want'),
  'health.medication': c('Regular medication', 'fixed'),
  'health.insurance': c('Health insurance', 'fixed'),
  'health.medical': c('Doctors and medical', 'flexneed'),
  'education.school': c('School fees', 'fixed'),
  'education.tutoring': c('Private tutoring', 'flexneed'),
  'education.courses': c('Courses', 'want'),
  'household.supplies': c('Household supplies', 'flexneed'),
  'household.help': c('Domestic help', 'want'),
  'household.clothing': c('Clothing', 'want'),
  'household.personal_care': c('Personal care', 'want'),
  'leisure.entertainment': c('Entertainment', 'want'),
  'leisure.travel': c('Travel', 'want'),
  'leisure.hobbies': c('Hobbies', 'want'),
  'subscriptions.item': c('Subscription', 'want'),
  'giving.zakat': c('Zakat', 'commitment'),
  'giving.charity': c('Charity', 'want'),
  'household.yearly': c('Other yearly cost', 'fixed'),
}

export const groupOf = (cat: Loose) => cat.split('.')[0]

// What each social commitment is, for the user's own order of them (prefs.socialOrder).
export const SOCIAL_KIND: Loose = { 'family.support': 'support', 'giving.zakat': 'zakat' }

// Wants are trimmed in this order. The user's own "cut first" list goes ahead of it.
export const DEFAULT_CUT_ORDER = [
  'leisure.hobbies', 'leisure.entertainment', 'food.delivery', 'food.eating_out', 'household.clothing', 'household.help',
  'subscriptions.item', 'transport.ride_hailing', 'leisure.travel', 'household.personal_care', 'family.gifts',
  'education.courses', 'giving.charity',
]

// What a household allowance can cover, and the line it would duplicate.
export const ALLOWANCE_COVERS: Loose = { groceries: 'food.groceries', supplies: 'household.supplies', children: 'family.children' }
