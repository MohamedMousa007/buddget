// Default category library. `need` decides how the engine treats a line when money is short:
//   fixed    = a bill or commitment: funded in full with the essentials, never trimmed by the engine
//   flexneed = needed, but the amount can flex a little: most of it is essential, the top slice is trimmable
//   want     = lifestyle: kept where possible, the first place a trim is proposed
// `rank` orders the essentials when even they cannot all be covered (lower is funded first).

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

const c = (label, need, rank = 9) => ({ label, need, rank })

export const CATS = {
  'housing.rent': c('Rent', 'fixed', 1),
  'housing.mortgage': c('Home instalment', 'fixed', 1),
  'housing.maintenance': c('Building fees and upkeep', 'fixed', 3),
  'housing.property_fees': c('Property fees and tax', 'fixed', 3),
  'utilities.electricity': c('Electricity', 'fixed', 2),
  'utilities.water': c('Water', 'fixed', 2),
  'utilities.gas': c('Gas', 'fixed', 2),
  'utilities.internet': c('Home internet', 'fixed', 5),
  'utilities.mobile': c('Mobile', 'fixed', 5),
  'food.groceries': c('Groceries', 'flexneed', 2),
  'food.work_meals': c('Meals at work', 'flexneed', 4),
  'food.eating_out': c('Eating out', 'want'),
  'food.delivery': c('Food delivery', 'want'),
  'transport.fuel': c('Fuel', 'flexneed', 4),
  'transport.public': c('Public transport', 'flexneed', 4),
  'transport.ride_hailing': c('Ride-hailing', 'want'),
  'transport.parking_tolls': c('Parking and tolls', 'flexneed', 6),
  'transport.car_service': c('Car servicing and repairs', 'flexneed', 6),
  'transport.car_insurance': c('Car insurance', 'fixed', 6),
  'transport.car_licence': c('Car licence', 'fixed', 6),
  'family.allowance': c('Household allowance', 'fixed', 2),
  'family.support': c('Family support', 'fixed', 4),
  'family.childcare': c('Childcare', 'fixed', 3),
  'family.children': c('Children', 'flexneed', 4),
  'family.gifts': c('Gifts and occasions', 'want'),
  'health.medication': c('Regular medication', 'fixed', 2),
  'health.insurance': c('Health insurance', 'fixed', 5),
  'health.medical': c('Doctors and medical', 'flexneed', 3),
  'education.school': c('School fees', 'fixed', 3),
  'education.tutoring': c('Private tutoring', 'flexneed', 5),
  'education.courses': c('Courses', 'want'),
  'household.supplies': c('Household supplies', 'flexneed', 4),
  'household.help': c('Domestic help', 'want'),
  'household.clothing': c('Clothing', 'want'),
  'household.personal_care': c('Personal care', 'want'),
  'leisure.entertainment': c('Entertainment', 'want'),
  'leisure.travel': c('Travel', 'want'),
  'leisure.hobbies': c('Hobbies', 'want'),
  'subscriptions.item': c('Subscription', 'want'),
  'giving.zakat': c('Zakat', 'fixed', 7),
  'giving.charity': c('Charity', 'want'),
}

export const groupOf = (cat) => cat.split('.')[0]

// Wants are trimmed before needs; within each, the order below. The user's own "cut first" list goes ahead of it.
export const DEFAULT_CUT_ORDER = [
  'leisure.hobbies', 'leisure.entertainment', 'food.delivery', 'food.eating_out', 'household.clothing', 'household.help',
  'subscriptions.item', 'transport.ride_hailing', 'leisure.travel', 'household.personal_care', 'family.gifts',
  'education.courses', 'giving.charity',
]
