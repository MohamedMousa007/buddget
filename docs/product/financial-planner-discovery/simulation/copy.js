// The words on the phone, in one place. Plain English for a reader with no financial training (document 11,
// sections 4 and 9): what you must pay, money left over, safety net. The Arabic interface is not written here: it
// needs a native writer, so only a person's own Arabic words appear, right to left.
import { fmt } from './engine/money.js'
import { render } from './engine/keys.js'
import { CATS } from './engine/catalog.js'

/**
 * The interface's words, one catalogue keyed for translation: t(key, params). Params are already safe for HTML (the
 * caller escapes the person's own words); catalogue text never holds markup. English here; the Arabic draft is in
 * copy.ar.js, chosen by setLang. A key with no Arabic falls back to English and is recorded in MISSING, so the
 * smoke test lists it instead of hiding it.
 */
export const STR = {}
const add = (o) => Object.assign(STR, o)
let LANG = 'en'
let AR = {}
let ENGINE_AR = {}
let HELD = new Set()
let HELD_TEXT = /$^/
let HELD_NOTE = ''
let PLAIN_AR = (x) => null
/** Keys rendered in Arabic with no Arabic string (and not held): read by the smoke test. */
export const MISSING = new Set()
export const RENDERED = new Set()
export function useArabic(table) { AR = table.STR_AR; ENGINE_AR = table.ENGINE_AR; HELD = table.HELD; HELD_TEXT = table.HELD_TEXT; HELD_NOTE = table.HELD_NOTE; PLAIN_AR = table.plainAr }
export const setLang = (l) => { LANG = l === 'ar' ? 'ar' : 'en'; DIR = LANG === 'ar' ? 'rtl' : 'ltr' }
export const isArabic = () => LANG === 'ar'
const fill = (s, params) => s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m))
/** A held text (legal, consent, disclaimer): English, kept left to right, with the note that it awaits review. */
const held = (en) => `${EN}${en}${END} (${HELD_NOTE})`
/** Markers for a run in the other language; view.js turns them into <span lang dir> in text and isolates in attributes. */
export const EN = '\uE000', AR_RUN = '\uE002', END = '\uE001'
export function t(key, params = {}) {
  const s = STR[key]
  if (s === undefined) throw new Error(`copy: no string "${key}"`)
  if (LANG === 'ar') {
    RENDERED.add(key)
    if (HELD.has(key)) return held(fill(s, params))
    if (AR[key] !== undefined) return fill(AR[key], params)
    MISSING.add(key)
  }
  return fill(s, params)
}
/** Engine sentences by their key (engine/keys.js), in the page's language. */
export const ENGINE = {}
export const eng = (k, fallback = '') => {
  if (!k) return LANG === 'ar' ? engPlain(fallback) : fallback
  const en = render(k.template, k.params)
  if (LANG !== 'ar') return en
  RENDERED.add(k.key)
  if (HELD.has(k.key) || HELD_TEXT.test(k.template)) return held(en)
  if (ENGINE_AR[k.template] !== undefined) return render(ENGINE_AR[k.template], k.params)
  const x = PLAIN_AR(en)
  if (x === HELD) return held(en)
  if (x !== null && x !== undefined) return x
  MISSING.add(`${k.key} ${k.template}`)
  return en
}
/** A plain engine string with no key (an option, a checklist part, a title): the Arabic draft by its English text. */
export function engPlain(text) {
  if (LANG !== 'ar' || text == null) return text
  const x = PLAIN_AR(String(text))
  if (x === HELD) return held(String(text))
  if (x === null || x === undefined) { MISSING.add(`plain: ${text}`); return text }
  return x
}
/** The page's writing direction; amounts are isolated left to right inside right-to-left text. */
let DIR = 'ltr'
export const setDir = (d) => { DIR = d === 'rtl' ? 'rtl' : 'ltr' }
export const ltr = (x) => (DIR === 'rtl' ? `⁦${x}⁩` : String(x))

add({
  'ask.open': 'Ask Buddgy',
  'ask.title': 'Ask Buddgy about your plan',
  'ask.honest': "Buddgy answers from your plan's own numbers. It cannot invent a figure.",
  'ask.type': 'Type a question',
  'ask.miss': 'I can answer these about your plan:',
  'ask.other': 'Ask something else',
  'common.close': 'Close',
})
add({
  'words.edit': 'Edit my words',
  'words.edited': 'These are your words as you last changed them.',
  'words.edit_title': 'Edit your words',
  'words.edit_label': 'Your words',
  'words.edit_hint': 'Change anything, then check. Nothing is saved until you choose.',
  'words.check': 'Check my changes',
  'words.cancel': 'Cancel my changes',
  'words.same': '{n} cards are unchanged.',
  'words.amount_changed': 'You changed {from} to {to}. Update this card?',
  'words.update': 'Update',
  'words.keep_old': 'Keep the old amount',
  'words.quote_gone': 'These words are no longer in your text.',
  'words.gone_keep': 'Keep the card',
  'words.gone_change': 'Change it',
  'words.gone_remove': 'Remove it',
  'words.found': '{amount}: what is this?',
  'words.suggest': 'Maybe {cat}',
  'words.found_pick': 'Pick what it is',
  'words.found_choose': 'Choose from the list',
  'words.dismiss': 'Not a cost: ignore it',
  'words.dismissed': 'Ignored.',
  'words.unread_title': 'I could not read this part: add it with a question or by hand',
  'words.unread_add': 'Add a line by hand',
  'words.nothing_new': 'Nothing new to read in your changes.',
  'words.nothing_saved': 'Nothing is saved until you tap Use. Offers you leave untouched change nothing.',
  'words.use': 'Use my changes ({n} chosen)',
  'words.use_text': 'Keep the new text only',
})
add({
  'you.title': "Hello. Let's start with you.",
  'you.lead': 'Three quick things. You can change any of them later.',
  'you.name': 'What should I call you?',
  'you.where': 'Where you live',
  'you.another_country': 'Another country',
  'you.pick_country': 'Choose your country',
  'you.pack.held': 'Your plan uses local prices held for {country}: inflation, saving rates and gold, dated {date}.',
  'you.pack.partial': 'Inflation is held for {country}; saving rates and gold are not, so those parts use your own numbers.',
  'you.pack.proposed': 'Local prices for {country} are proposed and waiting for approval, so your plan uses your own numbers and exchange rates only.',
  'you.pack.none': 'No local prices are held for {country}: your plan uses your own numbers and exchange rates only.',
  'you.cur': 'The currency your plan is in',
  'you.cur_suggested': 'Usual where you live',
  'you.another_cur': 'Another currency',
  'you.pick_cur': 'Choose the plan currency',
  'you.cur_note': 'Money in other currencies is still welcome: each amount keeps its own currency and is converted at a dated rate you can see.',
  'common.continue': 'Continue',
  'cur.button': 'In {cur}: change',
  'cur.pick': 'Currency of this amount',
  'cur.left_out': 'Left out: no exchange rate held',
  'field.rate_unit': '% a year',
  'cur.no_rate': '{name}: no exchange rate held',
})
// The words of each screen, keyed by the file that shows them.
add({
  "onboard.talk_to_me": "Talk to me",
  "onboard.say_it_in_your_own": "Say it in your own words, in Arabic or English.",
  "onboard.type_it_out": "Type it out",
  "onboard.a_few_sentences_is_plenty": "A few sentences is plenty.",
  "onboard.just_ask_me": "Just ask me",
  "onboard.short_questions_one_at_a": "Short questions, one at a time. No typing needed.",
  "onboard.agree_and_continue": "Agree and continue",
  "onboard.not_now_ask_me_instead": "Not now, ask me instead",
  "onboard.before_i_read_your_words": "Before I read your words",
  "onboard.to_understand_what_you_say": "To understand what you say or type, Buddgy sends your words, your country and your currency to its AI service. They are used to fill in your money picture and nothing else. You can take this back at any time in Settings.",
  "onboard.continue": "Continue",
  "onboard.how_would_you_like_to": "How would you like to tell me about your money?",
  "onboard.thanks_a_whichever_is_easiest": "Thanks, {a}. Whichever is easiest. Nothing is saved until you have seen it written back.",
  "onboard.about_a_a_month": ", about {a} a month",
  "onboard.weekly": "Weekly",
  "onboard.every_weeks": "Every 2 weeks",
  "onboard.twice_a_month": "Twice a month",
  "onboard.monthly": "Monthly",
  "onboard.it_varies": "It varies",
  "onboard.which_day_are_you_paid": "Which day are you paid?",
  "onboard.your_next_pay_day": "Your next pay day",
  "onboard.second_pay_day": "Second pay day",
  "onboard.first_pay_day": "First pay day",
  "onboard.the_a": "The {a}",
  "onboard.day_of_the_month_you": "Day of the month you are paid",
  "onboard.the_plan_uses_your_average": "The plan uses your average month. These months bring less: {a}. The pay-date view shows when that runs short.",
  "onboard.it_changes_by_season_what": "It changes by season: what each month brings",
  "onboard.what_a_slow_month_brings": "What a slow month brings",
  "onboard.the_plan_is_built_on": "The plan is built on a month you can count on.",
  "onboard.another_income": "Another income",
  "onboard.no_amount_yet": "no amount yet",
  "onboard.into_a": "· into {a}",
  "onboard.before_deductions": "before deductions",
  "onboard.what_reaches_you": "what reaches you",
  "onboard.what_is_it_called": "What is it called?",
  "onboard.amount_each_month": "Amount each month",
  "onboard.a_typical_month": "A typical month",
  "onboard.amount_each_pay": "Amount each pay",
  "onboard.in_a_as_you_are": "In {a}, as you are paid.",
  "onboard.remove_this_income": "Remove this income",
  "onboard.how_often": "How often",
  "onboard.add_another_income_a_so": "Add another income ({a} so far)",
  "onboard.money_in": "Money in",
  "onboard.every_income_each_with_its": "Every income, each with its own schedule. A pay that is not monthly shows both what each pay brings and what that makes in a month.",
  "onboard.day_to_day_money": "day-to-day money",
  "onboard.kept_as_a_store_of": "kept as a store of value",
  "onboard.bank_account": "Bank account",
  "onboard.cash": "Cash",
  "onboard.mobile_wallet": "Mobile wallet",
  "onboard.savings_account": "Savings account",
  "onboard.certificate": "Certificate",
  "onboard.gold": "Gold",
  "onboard.credit_card": "credit card",
  "onboard.debit_card": "debit card",
  "onboard.on_this_account": " on this account",
  "onboard.card_name": "Card name",
  "onboard.debit": "Debit",
  "onboard.credit": "Credit",
  "onboard.which_account_is_it_on": "Which account is it on?",
  "onboard.it_stands_alone": "It stands alone",
  "onboard.remove_this_card": "Remove this card",
  "onboard.account": "Account",
  "onboard.locked_until_a": "Locked until {a}",
  "onboard.when_it_pays_a": ", when it pays {a}",
  "onboard.you_cannot_take_this_out": "You cannot take this out before {a}{b}. It counts toward your safety net from that date, not before.",
  "onboard.account_name": "Account name",
  "onboard.how_much_is_in_it": "How much is in it now ({a})",
  "onboard.remove_this_account": "Remove this account",
  "onboard.card": "Card",
  "onboard.stands_alone": "stands alone",
  "onboard.credit_card_2": "Credit card",
  "onboard.debit_card_2": "Debit card",
  "onboard.a_not_tied_to_an": "{a}, not tied to an account here",
  "onboard.add_another_account": "Add another account",
  "onboard.add_a_card": "Add a card",
  "onboard.where_your_money_lives_a": "Where your money lives: {a} and {b}",
  "onboard.add_every_place_you_keep": "Add every place you keep money and every card you use. A card sits under its account, or on its own.",
  "onboard.only_a_name_a_type": "Only a name, a type and a balance. Never a card number, a PIN or a password.",
  "onboard.i_rent": "I rent",
  "onboard.my_own_home": "My own home",
  "onboard.with_family": "With family",
  "onboard.provided_by_work": "Provided by work",
  "onboard.or_more": "3 or more",
  "onboard.yes": "Yes",
  "onboard.no": "No",
  "onboard.tell_you_later": "Tell you later",
  "onboard.i_already_have_a_from": "I already have {a} from what you told me.",
  "onboard.the_big_things": "The big things",
  "onboard.three_short_questions_they_decide": "Three short questions. They decide which questions come later, so you are never asked about things that do not apply.",
  "onboard.where_do_you_live": "Where do you live?",
  "onboard.housing_is_usually_the_largest": "Housing is usually the largest cost that comes back every month.",
  "onboard.who_depends_on_you": "Who depends on you?",
  "onboard.children_change_what_a_household": "Children change what a household needs each month.",
  "onboard.children": "Children",
  "onboard.do_you_regularly_support_parents": "Do you regularly support parents or relatives?",
  "onboard.do_you_owe_money_to": "Do you owe money to anyone?",
  "onboard.a_bank_a_card_a": "A bank, a card, a shop, family or friends. Saying yes only means I will ask about each one.",
  "onboard.each_answer_is_saved_as": "Each answer is saved as soon as you tap it.",
  "words.a_chose_short_questions_so": "{a} chose short questions, so there are no recorded words for this person.",
  "words.you_chose_to_answer_short": "You chose to answer short questions instead. That works just as well.",
  "words.you_have_not_chosen_how": "You have not chosen how to tell me yet.",
  "words.continue": "Continue",
  "words.tell_me_in_my_own": "Tell me in my own words",
  "words.your_words": "Your words",
  "words.telling_me_in_your_own": "Telling me in your own words stays open: you can do it any time from What Buddgy knows.",
  "words.here_is_what_i_heard": "Here is what I heard",
  "words.here_is_what_you_wrote": "Here is what you wrote",
  "words.check_the_words_before_i": "Check the words before I read them.",
  "words.i_read_this_next_and": "I read this next and write back what I understood.",
  "words.for_the_reviewer_not_shown": "For the reviewer, not shown to the person:",
  "words.voice_note_the_sound_is": "Voice note: the sound is not kept, the words are",
  "words.typed": "Typed",
  "words.kept_open_it_again_from": "Kept: open it again from What Buddgy knows",
  "words.read_my_words": "Read my words",
  "words.new": "New",
  "words.changes_what_you_entered": "Changes what you entered",
  "words.already_known": "Already known",
  "words.about_you": "About you",
  "words.noted": "Noted",
  "words.which_one": "Which one?",
  "words.keep_what_you_already_entered": "Keep what you already entered",
  "words.removed_will_not_be_saved": "Removed: will not be saved",
  "words.already_known_nothing_to_save": "Already known: nothing to save",
  "words.waiting_for_your_choice": "Waiting for your choice",
  "words.needs_your_tap_before_it": "Needs your tap before it is saved",
  "words.will_be_saved": "Will be saved",
  "words.you_said_about": "You said “about”",
  "words.implied_please_confirm": "Implied: please confirm",
  "words.you_said_this_amount_in": "You said this amount in words. I wrote it as {a}. Is that right?",
  "words.i_wrote_a_but_i": "I wrote {a}, but I cannot find that number in your words. It may be a mistake in how I heard you. Change the amount, keep it, or remove it.",
  "words.i_cannot_find_these_words": "I cannot find these words in what you said, so I will not save this unless you tell me to.",
  "words.the_currency_here_does_not": "The currency here does not match your words. Check it before keeping it.",
  "words.a_chose_b": "{a} chose: {b}",
  "words.the_amount_in_a": "The amount, in {a}",
  "words.put_it_back": "Put it back",
  "words.keep_it_anyway": "Keep it anyway",
  "words.yes_that_is_right": "Yes, that is right",
  "words.done": "Done",
  "words.change_the_amount": "Change the amount",
  "words.remove": "Remove",
  "words.a_chose_short_questions_so_2": "{a} chose short questions, so there is nothing to read back here.",
  "words.nothing_yet_you_have_not": "Nothing yet: you have not told me in your own words. That is fine; the questions cover the same ground.",
  "words.here_is_what_i_understood": "Here is what I understood",
  "words.other": "Other",
  "words.amounts_with_no_currency_are": "Amounts with no currency are taken as {a}.",
  "words.one_card_needs": "One card needs",
  "words.that_card": "that card",
  "words.those_cards": "those cards",
  "words.a_your_own_tap_saving": "{a} your own tap. Saving without it leaves {b} out, so nothing is written that you did not check.",
  "words.save_nothing_kept": "Save: nothing kept",
  "words.this_card": "this card",
  "words.save_a": "Save {a}",
  "words.see_my_words_again": "See my words again",
  "words.nothing_is_saved_yet_keep": "Nothing is saved yet. Keep, change or remove each card, then save. Your words are under each one.",
  "build.all_of_it": "all of it",
  "build.about_a_in_every": "about {a} in every 100",
  "build.seen_in_your_transactions": "Seen in your transactions",
  "build.not_connected_yet": "(not connected yet)",
  "build.you_confirmed": "You confirmed",
  "build.you_said_roughly": "You said roughly",
  "build.estimated": "Estimated",
  "build.welcome_back_a": "Welcome back, {a}.",
  "build.everything_you_told_me_is": "Everything you told me is here. Carry on where you like.",
  "build.short_by": "Short by",
  "build.what_is_left_after_that": "What is left after that",
  "build.what_comes_in_in_a": "What comes in, in a month you can count on",
  "build.what_you_must_pay": "What you must pay",
  "build.answer_quick_question": "Answer 1 quick question",
  "build.answer_a_quick_questions": "Answer {a} quick questions",
  "build.see_my_plan": "See my plan",
  "build.answer_them_now": "Answer them now",
  "build.a_more_would_make_it": "{a} more would make it sharper: answer them any time.",
  "build.see_my_plan_now": "See my plan now",
  "build.what_i_told_you": "What I told you",
  "build.build_it_myself_instead": "Build it myself instead",
  "build.your_first_picture": "Your first picture",
  "build.what_buddgy_knows": "What Buddgy knows",
  "build.what_the_money_in_your": "What the money in your plan rests on",
  "build.change_my_last_answer": "Change my last answer",
  "build.build_my_plan_now": "Build my plan now",
  "build.nothing_more_to_ask_right": "Nothing more to ask right now",
  "build.nothing_left_to_ask": "Nothing left to ask",
  "build.question_stays": "question stays",
  "build.questions_stay": "questions stay",
  "build.a_open_because_you_said": "{a} open because you said “not sure” or “later”. The plan says what each one would change.",
  "build.every_part_of_your_picture": "Every part of your picture has an answer.",
  "build.later": "Later",
  "build.not_sure": "Not sure",
  "build.build_my_plan": "Build my plan",
  "build.ask_me_those_again": "Ask me those again",
  "build.a_left": "({a} left)",
  "build.households_like_yours_usually_spend": "Households like yours usually spend {a} {b} to {c} a month on this ({d}, {e}). Your figure stays as you gave it; I only ask in case a digit is missing or it is for a different period.",
  "build.that_answer_could_not_be": "That answer could not be used, so the question stays open.",
  "build.try_another_answer_or_not": "Try another answer, or “not sure” to come back to it.",
  "build.choose_the_order_on_its": "Choose the order on its own screen",
  "build.save_my_answer": "Save my answer",
  "build.yes_it_is_right": "Yes, it is right",
  "build.leave_it_out_of_the": "Leave it out of the plan",
  "build.none": "None.",
  "build.answer_as_a": "Answer as {a}",
  "build.simulation_a_s_own_answer": "Simulation: {a}'s own answer",
  "build.none_2": "None",
  "build.none_and_not_sure_keep": "“None” and “Not sure” keep the money for what you owe held until you choose.",
  "build.none_leaves_it_out_nothing": "“None” leaves it out; nothing is counted twice.",
  "build.none_means_it_does_not": "“None” means it does not apply to you. “Not sure” keeps it open and the plan says what it is missing.",
  "build.more_question": "more question",
  "build.a_after_this": "{a} after this.",
  "build.a_need": "A need",
  "build.covered": "covered",
  "build.not_fully_covered": "not fully covered",
  "build.a_of_b": "{a} of {b}",
  "build.of_a": "of {a}",
  "build.legal_risk": "Legal risk",
  "build.marked_and_shown_first_as": "Marked and shown first as a suggestion only, because cheques or a trust receipt are involved: that can carry legal risk, and it is worth speaking to the lender early. Not legal advice.",
  "build.move_up": "Move up",
  "build.move_a_up": "Move up: {a}",
  "build.move_down": "Move down",
  "build.move_a_down": "Move down: {a}",
  "build.this_month_there_is_enough": "This month there is enough for everything you owe, so the order does not matter.",
  "build.you_do_not_owe_anything": "You do not owe anything in this plan, so there is nothing to put in order.",
  "build.what_you_need_to_live": "What you need to live",
  "build.continue": "Continue",
  "build.when_money_is_short": "When money is short",
  "build.a_if_money_gets_short": "{a} If money gets short later, this is where you choose who is paid first.",
  "build.until_you_choose_a_is": "Until you choose, {a} is kept aside and not shared out. Nothing changes until you choose.",
  "build.the_first_payment_that_cannot": "The first payment that cannot be paid in full is {a}.",
  "build.done_the_plan_pays_in": "Done: the plan pays in this order. Move any item and the plan updates.{a}",
  "build.use_this_order": "Use this order",
  "build.which_would_you_pay_first": "Which would you pay first?",
  "build.what_you_must_pay_this": "What you must pay this month is more than what comes in. What you need to live is paid first. After that there is {a} for everything you owe, and the choice of order is yours, not mine.",
  "build.everything_else_you_owe_in": "Everything else you owe, in your order",
  "build.a_line": "A line",
  "build.no_trims": "no trims",
  "build.a_left_over": ", {a} left over",
  "build.that_goes_to_a": "That goes to {a}.",
  "build.it_frees_money_with_no": "It frees money with no job yet.",
  "build.accept_this_trim": "Accept this trim",
  "build.no_thank_you": "No, thank you",
  "build.trim_a_by_b_a": "Trim {a} by {b} a month",
  "build.no_more_trims_on_offer": "No more trims on offer.",
  "build.every_step_of_your_plan": "Every step of your plan has what it needs, so no trim is suggested.",
  "build.undo": "Undo",
  "build.a_b_less_a_month": "{a}: {b} less a month",
  "build.trims_you_accepted": "Trims you accepted",
  "build.offer_a_again": "Offer {a} again",
  "build.a_declined": "{a} declined.",
  "build.suggested_trims": "Suggested trims",
  "build.nothing_you_spend_is_changed": "Nothing you spend is changed unless you say so. Each trim says what it frees and what that buys. Decline one and it is not offered again.",
  "build.three_ways_to_run_this": "Three ways to run this month",
  "build.more_than_comes_in_by": "More than comes in, by",
  "build.left_over": "Left over",
  "build.a_cost": "A cost",
  "build.due_a": ", due {a}",
  "build.each_year": ", each year",
  "build.each_month": ", each month",
  "build.already_in_your_plan": "Already in your plan",
  "build.in_a": "(in {a})",
  "build.a_b_each_month_c": "{a}{b}: each month ({c})",
  "build.remove": "Remove",
  "build.lines_you_added": "Lines you added",
  "build.what_is_it_called": "What is it called?",
  "build.add_this_line": "Add this line",
  "build.use_this_plan": "Use this plan",
  "build.build_it_yourself": "Build it yourself",
  "build.your_plan_so_far_line": "Your plan so far, line by line. Change any amount, or add lines from the list. It is the same plan as the guided one.",
  "build.comes_in": "Comes in",
  "build.you_have_planned": "You have planned",
  "build.add_a_line": "Add a line",
  "build.something_not_in_the_list": "Something not in the list",
  "build.which_group_does_it_belong": "Which group does it belong to?",
  "build.a_line_of_your_own": "A line of your own is planned like the others in its group. The safety net and goals come after what you must pay, as in the guided plan.",
  "plan.worked_out": "Worked out",
  "plan.estimate": "Estimate",
  "plan.you_said": "You said",
  "plan.a_roughly": "{a}, roughly",
  "plan.you_told_me": "You told me",
  "plan.no_local_saving_rate_is": "No local saving rate is held for where you live, so it is treated as costly only from its own rate.",
  "plan.you_said_your_savings_earn": "You said your savings earn about {a}% a year.",
  "plan.a_savings_account_you_can": "A savings account you can take money out of pays about {a}% ({b}).",
  "plan.a_three_year_savings_certificate": "A three-year savings certificate pays about {a}% ({b}). That money is locked away, so it is only a guide.",
  "plan.no_savings_rate_is_known": "No savings rate is known, so {a}% is used as a guide.",
  "plan.you_chose_to_trim_a": "You chose to trim {a} from it.",
  "plan.this_month_there_is_not": "This month there is not enough for all of it: {a} is not covered.",
  "plan.something_you_need_it_is": "Something you need. It is paid in full before debts, savings and goals.{a}",
  "plan.money_you_give_to_family": "Money you give to family or to good causes. It is paid after what you need and after bills with a date.{a}",
  "plan.you_did_not_say_how": " You did not say how often this is paid, so I took it as each month.",
  "plan.part_of_how_you_live": "Part of how you live. It is kept in full unless you accept a trim.{a}{b}",
  "plan.you_already_collected_the_payout": "You already collected the payout, so the payments left are owed to the other members.",
  "plan.the_a_you_collect_on": "The {a} you collect on {b} is counted once, toward what it is for.",
  "plan.tell_me_how_much_you": " Tell me how much you collect, and when, so I can count it.",
  "plan.your_payment_to_the_savings": "Your payment to the savings circle.{a}",
  "plan.you_signed_cheques_or_a": ". You signed cheques or a trust receipt for it, which carries legal risk",
  "plan.missing_it_could_cost_you": ". Missing it could cost you what it pays for",
  "plan.it_is_paid_in_one": "It is paid in one sum on {a}; each month carries a share.",
  "plan.i_took_the_st_as": " I took the 1st as the due day until you tell me.",
  "plan.there_is_not_enough_this": "There is not enough this month for everything you owe, so this gets {a} of {b}, in the order you chose. Talking to the lender before the due date helps.",
  "plan.the_payment_you_agreed_to": "The payment you agreed to{a}.{b}{c}{d}",
  "plan.the_interest_rate_on_this": "The interest rate on this card is not known yet, so it is treated as expensive.",
  "plan.the_payment_does_not_cover": "The payment does not cover the interest, so what you owe grows.",
  "plan.the_lender_quotes_a_flat": "(the lender quotes {a}% flat)",
  "plan.this_debt_costs_about_a": "This debt costs about {a}% a year{b}. Interest is the extra you pay for borrowing.",
  "plan.smallest_amount_owed_first_as": "Smallest amount owed first, as chosen.",
  "plan.highest_rate_first": "Highest rate first.",
  "plan.a_b_paying_it_down": "{a} {b} Paying it down over {c} months saves more than saving the same money would earn. {d}",
  "plan.nothing_fixed_was_agreed_they": "Nothing fixed was agreed. They expect it back in about {a} months, so it is planned over that time",
  "plan.nothing_fixed_was_agreed_and": "Nothing fixed was agreed and no date was given, so it is planned over {a} months",
  "plan.there_is_no_room_for": ". There is no room for all of it this month",
  "plan.a_it_comes_after_the": "{a}. It comes after the safety net and before your goals{b}.",
  "plan.to_have_it_all_by": "To have it all by the date takes {a} a month for {b}.",
  "plan.a_is_due_on_b": "{a} is due on {b}.{c}{d} A bill that comes once is easier as a small amount each month: this month carries {e}.{f}",
  "plan.kept_small_while_an_expensive": ", kept small while an expensive debt is open",
  "plan.a_small_cushion_so_one": "A small cushion, so one surprise bill does not become a new debt: {a} of what you need and must pay{b}, which is {c}. You hold {d}. Built over {e} months.",
  "plan.a_fuller_cushion_of_a": "A fuller cushion of {a} ({b}), which is {c}. Many guides say three to six months; your figure comes from your own situation, and you can change it.",
  "plan.a_in_today_s_prices": "({a} in today's prices; prices rise, and nobody knows exactly how fast, so between {b} and {c} a year is assumed, {d} in the middle)",
  "plan.the_plan_can_give_it": "The plan can give it {a}.",
  "plan.a_b_c_d_it": "{a}{b}{c}. {d}It needs {e} a month.{f}",
  "plan.this_month_there_is_not_2": " This month there is not.",
  "plan.money_you_already_put_away": "Money you already put away for the long term. I do not suggest an amount; I only show whether there is room for it.{a}",
  "plan.worked_out_by_the_plan": "Worked out by the plan.",
  "plan.you_spend_now": "you spend now",
  "plan.it_asks_for": "it asks for",
  "plan.of_a_b": "of {a} {b}",
  "plan.an_estimate": ", an estimate",
  "plan.worked_out_by_the_plan_2": "Worked out by the plan from your other figures",
  "plan.your_words": "Your words",
  "plan.what_you_said_first": "What you said first",
  "plan.one_price_for_buying_and": ", one price for buying and selling",
  "plan.a_b_a_gram_of": "{a} {b} a gram of {c}, {d}{e}",
  "plan.original_amount": "Original amount",
  "plan.rate_used": "Rate used",
  "plan.source_of_the_rate_a": "Source of the rate: {a}",
  "plan.the_plan": "The plan",
  "plan.accept_this_trim": "Accept this trim",
  "plan.not_now": "Not now",
  "plan.a_trim_you_could_accept": "A trim you could accept",
  "plan.trim_this_by_a_a": "Trim this by {a} a month. {b} It stays as it is unless you accept.",
  "plan.close": "Close",
  "plan.where_this_number_comes_from": "Where this number comes from",
  "plan.source": "Source",
  "plan.step_of_the_plan": "Step of the plan",
  "plan.choose_who_is_paid_first": "Choose who is paid first",
  "plan.answer_it": "Answer it",
  "plan.add_an_income": "Add an income",
  "plan.see_the_dates": "See the dates",
  "plan.see_what_would_help": "See what would help",
  "plan.not_within_three_years_at": "not within three years at this pace",
  "plan.a_in_b": "{a}, in {b}",
  "plan.a_trim_would_start_it": " A trim would start it.",
  "plan.see_the_trims": "See the trims",
  "plan.highest_rate_first_or_smallest": "Highest rate first or smallest amount first: either order costs the same here, {a} in interest.",
  "plan.highest_rate_first_a_interest": "Highest rate first: {a} interest in total. Smallest amount first: {b}, the first one gone in {c}. Smallest first costs {d} {e}.",
  "plan.other_step_gets": "other step gets",
  "plan.other_steps_get": "other steps get",
  "plan.a_less": "; {a} less",
  "plan.you_would_owe_a_more": "; you would owe {a} more",
  "plan.this_version_uses_the_prices": "This version uses the prices of {a}.",
  "plan.made_when_you_tapped_make": "Made when you tapped “Make a new version”.",
  "plan.kept_aside_until_you_choose": "Kept aside until you choose who is paid first",
  "plan.use_this_plan": "Use this plan",
  "plan.change_something": "Change something",
  "plan.see_the_pay_dates": "See the pay dates",
  "plan.every_line_by_kind": "Every line, by kind",
  "plan.a_tap_one_to_see": "{a}; tap one to see where its number comes from",
  "plan.other": "Other",
  "plan.in_gold": "in gold",
  "plan.each_month": "each month?",
  "plan.of_a": "of {a}",
  "plan.when_your_safety_net_is": "When your safety net is ready",
  "plan.a_first_safety_net_is": "A first safety net is in place",
  "plan.about_a_of_what_you": ", about {a} of what you need",
  "plan.locked_until_a_date": "Locked until a date",
  "plan.a_first_safety_net_of": "A first safety net of {a}",
  "plan.a_fuller_one_of_a": "A fuller one of {a} ({b})",
  "plan.you_hold": "You hold",
  "plan.when_each_debt_is_cleared": "When each debt is cleared",
  "plan.a_the_last_date_shown": "{a}; the last date shown is {b}",
  "plan.a_about": "{a}, about",
  "plan.amount_not_known": "amount not known",
  "plan.legal_risk": ", legal risk",
  "plan.cleared_by": "cleared by {a}", "plan.cleared_in": "cleared in {a}",
  "plan.not_cleared_within_three_years": "not cleared within three years",
  "plan.expected_back_by_a_b": "expected back by {a}; {b}",
  "plan.payment_needed": "payment needed",
  "plan.amount_owed_needed": "amount owed needed",
  "plan.the_payment_does_not_cover_2": "the payment does not cover the interest",
  "plan.no_room_yet": "no room yet",
  "plan.a_interest": ", {a} interest",
  "plan.when_each_goal_is_reached": "When each goal is reached",
  "plan.the_date_has_passed": "the date has passed",
  "plan.on_time_a": "on time, {a}",
  "plan.after_your_date": "after your date: ",
  "plan.no_room_this_month": "no room this month",
  "plan.after_three_years": "after three years",
  "plan.needs_a_a_month": "needs {a} a month",
  "plan.bills_with_a_date": "Bills with a date",
  "plan.one_or_more_short_on": ", one or more short on the day",
  "plan.each_ready_on_the_day": ", each ready on the day",
  "plan.the_date_has_passed_was": "the date has passed: was it paid?",
  "plan.ready_on_the_day": "ready on the day",
  "plan.a_due_b": "{a}, due {b}",
  "plan.money_that_frees_up_later": "Money that frees up later",
  "plan.and_more": ", and more",
  "plan.a_a_month_from_b": "{a} a month from {b}",
  "plan.if_income_or_prices_move": "If income or prices move",
  "plan.still_covered": "still covered",
  "plan.what_would_make_this_plan": "What would make this plan sharper",
  "plan.open_question": "open question",
  "plan.a_is_an_estimate": "{a} is an estimate",
  "plan.your_own_figure_would_replace": "your own figure would replace it",
  "plan.answer_them": "Answer them",
  "plan.your_plan": "Your plan",
  "plan.where_your_a_goes_this": "Where your {a} goes this month",
  "plan.money_left_over_with_no": "Money left over, with no job yet",
  "plan.the_details": "The details",
  "plan.figures_are_for_planning_buddgy": "Figures are for planning. Buddgy gives information, not financial advice. Prices used: {a}.",
  "plan.what_you_must_pay_would": "What you must pay would be {a} more than what comes in.",
  "plan.everything_you_must_pay_would": "Everything you must pay would still be covered.",
  "plan.a_step_of_the_plan": "A step of the plan",
  "plan.these_would_get_less": "These would get less",
  "plan.you_would_owe_a_more_2": "You would owe {a} more.",
  "plan.cash_runs_short_on_a": "Cash runs short on {a}.",
  "plan.a_short_at_the_lowest": "{a} short at the lowest point. Holding back a little from an earlier pay, or moving a due date, would close it.",
  "plan.at_this_pace_the_money": "At this pace the money runs out on {a}.",
  "plan.no_income_is_known_yet": "No income is known yet.",
  "plan.add_an_income_to_see": "Add an income to see what each pay covers.",
  "plan.that_is_if_nothing_is": "That is if nothing is moved to savings. The plan above shows what would help.",
  "plan.no_pay": "no pay",
  "plan.due": "Due",
  "plan.a_can_be_taken_out": "{a} can be taken out",
  "plan.nothing_now": "nothing now",
  "plan.a_waits_for_a_later": "; {a} waits for a later pay",
  "plan.move_to_savings_and_goals": "Move to savings and goals",
  "plan.hold_back_for_bills_due": "Hold back for bills due after your next pay",
  "plan.a_to_b": "{a} to {b}",
  "plan.everyday_spending": "Everyday spending",
  "plan.a_a_day_for_b": "{a} a day for {b}",
  "plan.left_at_the_end": "Left at the end",
  "plan.a_on_b_goes_straight": "{a} on {b}, goes straight to what it is for",
  "plan.back_to_the_plan": "Back to the plan",
  "plan.pay_date_by_pay_date": "Pay date by pay date",
  "plan.a_month_can_add_up": "A month can add up and still run dry before pay day. This is the same plan on real dates, from {a}, starting with {b} in hand.",
  "plan.what_comes_in_in_a": "What comes in, in a month you can count on",
  "plan.short_this_month": "Short this month",
  "plan.money_left_over": "Money left over",
  "plan.what_you_owe": ": what you owe",
  "plan.what_it_costs": ": what it costs",
  "plan.the_amount": ": the amount",
  "plan.what_changes_in_your_plan": "What changes in your plan",
  "plan.prices_are_rising_faster_than": "Prices are rising faster than this plan assumed.",
  "plan.the_latest_reading_is_a": "The latest reading is {a} a year; the plan allowed for {b} to {c}. Goals priced in today's money would cost more by their dates.",
  "plan.go_back_to_the_earlier": "Go back to the earlier prices",
  "plan.make_a_new_version_with": "Make a new version with these prices",
  "plan.keep_this_version": "Keep this version",
  "plan.prices_updated_on_a": "Prices updated on {a}",
  "plan.your_plan_was_made_with": "Your plan was made with the prices of {a}. It is never changed without you. Your own figures did not change.",
  "plan.these_later_prices_are_invented": "These later prices are invented for this demonstration.",
  "after.continue": "Continue",
  "after.not_now": "Not now",
  "after.track_bank_messages_automatically": "Track bank messages automatically",
  "after.when_your_bank_or_wallet": "When your bank or wallet texts you about a payment, Buddgy records it, so the plan can be checked against what really happens.",
  "after.what_is_read": "What is read",
  "after.bank_and_wallet_messages_only": "Bank and wallet messages only. Personal messages never leave your phone.",
  "after.where_it_goes": "Where it goes",
  "after.to_buddget_s_server_to": "To Buddget's server, to become a transaction. A message it cannot read is passed to its AI service.",
  "after.how_long_it_is_kept": "How long it is kept",
  "after.the_message_for_days_then": "The message for 30 days, then only the transaction.",
  "after.turning_it_off": "Turning it off",
  "after.any_time_in_settings": "Any time, in Settings.",
  "after.nothing_is_switched_on_until": "Nothing is switched on until you continue. On Android your phone then asks its own question; on iPhone a two-minute setup with Shortcuts follows. “Not now” changes nothing else in the app.",
  "after.you_chose_to_continue_in": "You chose to continue. In the real app your phone now asks its own question; this demo stops here.",
  "after.not_now_you_can_turn": "Not now. You can turn it on later in Settings. Everything else works without it.",
  "after.change_this_choice": "Change this choice",
  "after.bank_messages": "Bank messages",
  "after.pay_day_what_to_set": "Pay day: what to set aside",
  "after.a_bill_is_due_in": "A bill is due in three days",
  "after.a_line_is_running_over": "A line is running over",
  "after.reminders": "Reminders",
  "after.choose_what_you_want_to": "Choose what you want to hear about. Amounts are never shown in a notification.",
  "after.continue_opens_your_phone_s": "“Continue” opens your phone's own question. The app works fully without notifications.",
  "after.pay_day": "pay day",
  "after.bills_due": "bills due",
  "after.lines_running_over": "lines running over",
  "after.all_off_you_can_turn": "All off. You can turn any of them on later.",
  "after.go_to_my_plan": "Go to my plan",
  "after.two_things_that_keep_the": "Two things that keep the plan true",
  "after.asked_now_after_your_first": "Asked now, after your first plan, so you can see what they are for. Each is its own choice, both are optional, and both can be changed later.",
  "after.stay": "Stay",
  "after.leave": "Leave",
  "after.your_answers_are_saved_leave": "Your answers are saved. Leave for now?",
  "after.when_you_come_back_on": "When you come back, on this phone or another, you start on What Buddgy knows with everything you told me.",
  "after.loading": "Loading",
  "after.offline": "Offline",
  "after.error_on_save": "Error on save",
  "after.empty": "Empty",
  "after.your_plan": "Your plan",
  "after.where_your_money_goes_this": "Where your money goes this month",
  "after.working_out_your_plan_on": "Working out your plan on this phone.",
  "after.you_are_offline": "You are offline.",
  "after.your_plan_and_the_questions": "Your plan and the questions work on this phone. Your words are kept, and read when you are back online.",
  "after.money_left_over_with_no": "Money left over, with no job yet",
  "after.show_the_error_again": "Show the error again",
  "after.try_again": "Try again",
  "after.could_not_save_try_again": "Could not save. Try again.",
  "after.your_answer_is_still_here": "Your answer is still here; nothing is lost.",
  "after.which_day_of_the_month": "Which day of the month is the rent due?",
  "after.the_st": "The 1st",
  "after.what_money_comes_in": "What money comes in?",
  "after.what_buddgy_knows": "What Buddgy knows",
  "after.the_first_question_is_a": "The first question is: {a}",
  "after.back": "Back",
  "after.screen_states": "Screen states",
  "after.the_same_screen_as_a": "The same screen as a person would see it while loading, offline, after a failed save, and before anything is entered. For the reviewer.",
  "fields.if_you_know_it": " (if you know it)",
  "fields.choose_a_day": "Choose a day",
  "fields.the_a": "The {a}",
  "fields.choose_all_that_apply": " (choose all that apply)",
  "fields.remove_this_one": "Remove this one",
  "fields.add_another": "Add another",
  "fields.add_one": "Add one",
  "view.for_the_reviewer": "For the reviewer",
  "view.back": "Back",
  "view.back_one_screen": "Back one screen",
  "view.close": "Close",
  "view.close_and_leave_for_now": "Close and leave for now",
  "view.a_leaving": "{a}. Leaving",
  "ui.on": "On",
  "ui.off": "Off",
  "state.you": "You",
  "state.how_to_tell_me": "How to tell me",
  "state.money_in": "Money in",
  "state.where_it_lives": "Where it lives",
  "state.the_big_things": "The big things",
  "state.your_words": "Your words",
  "state.what_i_understood": "What I understood",
  "state.what_buddgy_knows": "What Buddgy knows",
  "state.questions": "Questions",
  "state.when_money_is_short": "When money is short",
  "state.suggested_trims": "Suggested trims",
  "state.your_plan": "Your plan",
  "state.pay_dates": "Pay dates",
  "state.prices_updated": "Prices updated",
  "state.keeping_it_true": "Keeping it true",
  "state.build_it_yourself": "Build it yourself",
  "state.screen_states": "Screen states",
  "state.please_type_the_amount_in": "Please type the amount in numbers, for example 1500.",
  "state.pick_two_different_days": "Pick two different days.",
  "state.that_changes_nothing_on_file": "That changes nothing on file, so the question stays open.",
  "state.that_answer_could_not_be": "That answer could not be used.",
  "state.give_it_a_name_and": "Give it a name and pick the group it belongs to.",
})

add({
  "after.html_your_answer_is_in_the": "Your answer is in the plan.",
  "onboard.html_pick_one_of_the_three": "Pick one of the three to continue.",
  "build.html_no_costs_entered_yet_so": "No costs entered yet, so there is nothing to weigh.",
  "build.html_this_is_the_last_open": "This is the last open question.",
  "build.html_no_needs_entered_yet": "No needs entered yet.",
  "build.html_nothing_is_in_your_plan": "Nothing is in your plan yet. Add the lines you have below.",
  "build.html_give_it_a_name_and": "Give it a name and pick its group to add it.",
  "words.html_you_saved_what_i_understood": "You saved what I understood from these words. Reading them again shows the same cards.",
  "plan.html_no_step_would_get_less": "No step would get less.",
  "plan.html_this_pay_has_no_fixed": "This pay has no fixed date, so it is placed on the last day of the month.",
  "plan.html_nothing_in_your_plan_depends": "Nothing in your plan depends on the dollar or on gold, so no figure changes.",
})

add({
  "word.account": "account",
  "word.bill": "bill",
  "word.card": "card",
  "word.day": "day",
  "word.debt": "debt",
  "word.estimate": "estimate",
  "word.goal": "goal",
  "word.it": "it",
  "word.kind": "kind",
  "word.less": "less",
  "word.line": "line",
  "word.money": "money",
  "word.month": "month",
  "word.more": "more",
  "word.needed": "needed",
  "word.none": "none",
  "word.nothing": "nothing",
  "word.open": "open",
  "word.reached": "reached",
  "word.trim": "trim",
  "word.week": "week",
})

// Design pass (document 22): chapters, Buddgy's lines, reveals, the capsule, teaching notes, pickers.
add({
  "state.reveal_screen": "Reveal",
  "chapter.about": "About you",
  "chapter.money": "Your money",
  "chapter.questions": "A few questions",
  "chapter.plan": "Your plan",
  "frame.back": "Back",
  "frame.back_label": "Back one screen",
  "frame.chapter_of": "Part {n} of {total}: {name}",
  "frame.skip": "Skip",
  "frame.skip_label": "Skip for now: your answers are saved",
  "toast.part_done": "{part}: all there",
  "toast.dismiss": "Dismiss",
  "after.reminders_on": "On:",
  "after.saved": "Saved.",
  "keep.accepted": "Your plan is in use. Every pound has its job this month.",
  "state.loading_title": "Working out your plan",
  "state.loading_body": "This happens on your phone, so it takes a moment.",
  "state.offline_body": "Your plan still works here. Your words wait until you are back online.",
  "state.empty_title": "Nothing here yet",
  "state.empty_body": "Tell me what comes in, and your plan starts to appear.",
  "reveal.day_label": "What comes in each month",
  "reveal.day_chip": "about {a} a day",
  "reveal.a_month": "a month",
  "reveal.a_day": "A day",
  "reveal.a_week": "A week",
  "reveal.must_pay": "You must pay",
  "reveal.day_title": "That is about {a} a day.",
  "reveal.day_lead": "Every other number in your plan is sized against this.",
  "learn.days_line": "A month is also a number of days.",
  "learn.days_why": "Thinking of money a day at a time makes it easier to see what a cost really takes. A rough amount is fine now; you can correct it later.",
  "reveal.picture_label": "What you must pay this month",
  "reveal.short_chip": "more than comes in",
  "reveal.left_chip": "{a} left after it",
  "reveal.must_unit": "this month",
  "reveal.comes_in": "Comes in",
  "reveal.short_by": "Short by",
  "reveal.left_after": "Left after that",
  "reveal.picture_title": "Here is your first picture.",
  "reveal.picture_short": "What you must pay is more than what comes in. We will look at what can be done, together.",
  "reveal.picture_lead": "What you must pay comes first. What is left is what the rest of your plan works with.",
  "learn.first_line": "What must be paid comes before everything else.",
  "learn.first_why": "Bills with a due date, the things a household cannot go without, and what you owe are planned first, because they are not optional. Everything else is planned from what is left.",
  "cheer.title": "Your first plan is ready.",
  "cheer.body": "It covers everything you must pay this month. Have a look, then use it when you are ready.",
  "cheer.see": "See my plan",
  "questions.part_other": "Your money",
  "questions.opener_many": "{n} short ones about {part}.",
  "questions.opener_one": "One short one about {part}.",
  "questions.needed_progress": "Needed: {n} of {total}",
  "questions.optional_progress": "Optional: these make the plan sharper",
  "learn.costly_line": "A debt that costs more than saving earns is worth paying down first.",
  "learn.costly_why": "Interest is the extra you pay for borrowing. When a debt costs more a year than your savings would earn, paying it down saves more than saving the same money.",
  "learn.circle_line": "A payout still to come is money with a job.",
  "learn.circle_why": "Your monthly payment to the circle is a fixed commitment, and the payout you collect is counted once, toward what it is for.",
  "trims.now": "Now",
  "trims.with_trim": "With this trim",
  "learn.trims_line": "Every trim buys something specific, by a date.",
  "learn.trims_why": "Nothing in your spending is changed unless you say so. Each trim shows what the money would go to and when that is reached; you can decline, and it is not offered again.",
  "cur.change_label": "In {cur}: change the currency",
  "fields.choose_a_number": "Choose a number",
  "fields.choose_a_date": "Choose a date",
  "fields.choose_one": "Choose one",
  "capsule.short": "Short after what you must pay",
  "capsule.nothing_left": "Nothing left after what you must pay",
  "capsule.left": "Left after what you must pay",
  "capsule.was_now": "was {was}, now {now}",
  "learn.less": "Show less",
  "learn.why": "Why",
  "you.lead_short": "Your name, and how you would like to tell me. The rest is already filled in; change it if it is not right.",
  "you.how_label": "How would you like to tell me about your money?",
  "you.persona_chose": "For the reviewer: {name} chose “{way}”.",
  "income.per_month": "{a} a month",
  "income.typical_month": "{a} in a typical month",
  "income.each_pay": "{a} each pay",
  "income.lands_in": "Lands in",
  "income.choose_account": "Choose an account",
  "pick.day_big": "The {day}",
  "pick.of_each_month": "of each month",
  "pick.day_title": "Day of the month",
  "pick.date_title": "Choose a date",
  "pick.number_title": "How many",
  "pick.country_title": "Where you live",
  "pick.plancur_title": "The currency your plan is in",
  "pick.cur_title": "Currency of this amount",
  "pick.category_title": "What it is",
  "pick.provider_title": "Your bank or wallet",
  "pick.account_title": "Which account",
  "pick.opt_title": "Choose one",
  "pick.prev_month": "Previous month",
  "pick.next_month": "Next month",
  "pick.less": "One less",
  "pick.more": "One more",
  "pick.search_country": "Search countries",
  "pick.search_currency": "Search currencies",
  "pick.popular": "Popular",
  "pick.all": "All",
  "pick.banks": "Banks",
  "pick.wallets": "Wallets",
  "pick.other_bank": "Another bank or wallet: type its name",
  "pick.type_bank": "Type your bank's name",
  "pick.stands_alone": "It stands alone",
  "pick.done": "Done",
  "pick.choose_first": "Choose one to continue.",
  "learn.net_line": "A first, small safety net comes before paying extra on debt.",
  "learn.net_why": "Without a cushion, one surprise bill often goes back on a card or a loan. A small one first keeps a bad week from becoming new debt; the fuller one is built after.",
  "plan.hero_label": "Your plan this month",
  "plan.hero_unit": "comes in",
  "plan.hero_free": "No job yet",
  "plan.hero_chip_ok": "Everything is covered",
  "plan.hero_chip_timing_gap": "Covered, with one short week",
  "plan.hero_chip_needs_info": "One answer needed",
  "plan.hero_chip_shortfall": "Short this month",
  "plan.next_moves": "Your next three moves",
  "plan.move_pay": "Pay {label}: {amount}",
  "plan.move_move": "On pay day, move {amount} to savings and goals",
  "plan.move_hold": "Keep {amount} back for bills after your next pay",
  "learn.bills_line": "A yearly bill is a small monthly amount if started early.",
  "learn.bills_why": "Putting a little aside each month means the money is there on the day, instead of the whole amount at once.",
  "plan.bill_saved": "{a} set aside",
  "plan.bill_pace": "{a} a month",
  "plan.short_on_the_day": "{a} short on the day",
  "learn.paydates_line": "A month can add up and still run dry before pay day.",
  "learn.paydates_why": "Bills fall on dates, and pay arrives on dates. The lowest point is marked, so you can see it coming and hold a little back.",
  "plan.lowest_point": "Lowest point",
  "plan.day_assumed": "(day assumed)",
  "learn.prices_line": "A plan is a photograph of prices on a date.",
  "learn.prices_why": "Your plan keeps the prices it was made with and is never changed on its own. When they move, you see the effect on your own numbers and choose.",
  "plan.seg_held": "Kept aside until you choose",
  "plan.seg_free": "No job yet",
  "plan.seg_held_why": "This money is for what you owe. It waits until you choose who is paid first.",
  "plan.seg_free_why": "Money left over, with no job yet. You can give it one, or keep it as it is.",
  "understood.group_count": "{group}: {n}",
})

// Hand-written tables and templates, keyed like the rest so the Arabic draft covers them too.
add({
  'fmt.karat.1000': '24 karat', 'fmt.karat.999': '24 karat', 'fmt.karat.916': '22 karat', 'fmt.karat.875': '21 karat', 'fmt.karat.750': '18 karat', 'fmt.karat.other': 'gold',
  'fmt.gold': '{g} g of {karat} gold', 'fmt.ord': '{n}{suf}',
  'sched.weekly': 'Every {day}', 'sched.biweekly': 'Every two weeks, next on {day} {date}', 'sched.semimonthly': 'On the {a} and {b} of each month', 'sched.monthly_day': 'On the {day} of each month', 'sched.monthly': 'Each month', 'sched.annual': 'Once a year, in {month}', 'sched.none': 'No fixed day',
  'step.needs': 'What you need to live', 'step.known': 'Bills with a date coming up', 'step.owed': 'What you owe, and to family', 'step.living': 'Your lifestyle, as you live now', 'step.catchup': 'Catching up on a bill that is due soon', 'step.starter': 'A first safety net', 'step.costly': 'Paying down expensive debt', 'step.reserve': 'A fuller safety net', 'step.goals': 'Goals, and money owed to family', 'step.longterm': 'Long-term saving you already do',
  'stepwhy.needs': 'Rent, food, bills and the other things a household cannot go without. They are paid first, in full.',
  'stepwhy.known': 'Costs with a date, like school fees or a yearly licence. A little is set aside each month so the money is there on the day.',
  'stepwhy.owed': 'Payments you have agreed to: loans, cards, instalments, a savings circle, support you give. When money is short, you choose the order.',
  'stepwhy.living': 'What you spend on the things you enjoy. It is kept as you live now. Nothing here is cut unless you accept a trim.',
  'stepwhy.catchup': 'A bill that is due soon needs more this month than its usual share.',
  'stepwhy.starter': 'A small cushion, so one surprise bill does not turn into a new debt.',
  'stepwhy.costly': 'A debt that costs more than your savings could earn. Paying it down sooner saves money.',
  'stepwhy.reserve': 'A bigger cushion, sized from your own situation. You can change how fast it is built.',
  'stepwhy.goals': 'The things you are saving toward, and money owed to family with no fixed schedule.',
  'stepwhy.longterm': 'Money you already put away for the long term. The plan only shows whether there is room for it.',
  'source.voice': 'You said', 'source.typed': 'You wrote', 'source.question': 'You told me', 'source.calculator': 'Estimate', 'source.benchmark': 'Estimate',
  'level.needs_clarification': 'Not enough yet', 'levelwhy.needs_clarification': 'I need to know what comes in before I can plan.',
  'level.indicative': 'A first sketch', 'levelwhy.indicative': 'Enough for a rough picture. Something is still open, assumed, or does not add up yet.',
  'level.usable': 'Most of your money is in the picture', 'levelwhy.usable': 'The big things are confirmed by you. It gets sharper once it is checked against real spending.',
  'level.detailed': 'Checked against your real spending', 'levelwhy.detailed': 'What you told me matches what your transactions show.',
  'status.confirmed': 'You told us', 'status.estimated': 'Our estimate', 'status.question': 'One question left', 'status.needed': 'We still need this', 'status.nothing': 'Nothing here',
  'check.currency_assumed': 'Currency not said: taken as your planning currency', 'check.needs_readback': 'Said in words: check the digits', 'check.date_assumed': 'Date not said exactly: I picked the 1st', 'check.check_which_number': 'There was another number in your words', 'check.schedule_not_said': 'You did not say how often', 'check.schedule_mismatch': 'How often does not match your words', 'check.schedule_heard': 'How often: I will ask', 'check.quote_not_in_text': 'This is not in what you said', 'check.amount_not_in_quote': 'This amount is not in your words', 'check.currency_mismatch': 'The currency does not match your words',
  'domain.set': 'About you', 'domain.answered': 'About you', 'domain.incomes': 'Money in', 'domain.spend': 'Bills and spending', 'domain.debts': 'What you owe', 'domain.gameya': 'Savings circle', 'domain.irregular': 'Costs with a date', 'domain.goals': 'Goals', 'domain.accounts': 'Savings and accounts', 'domain.longterm': 'Long term',
  'group.housing': 'Housing', 'group.utilities': 'Bills', 'group.food': 'Food', 'group.transport': 'Transport', 'group.family': 'Family and children', 'group.health': 'Health', 'group.education': 'Education', 'group.household': 'Household and personal', 'group.leisure': 'Leisure', 'group.subscriptions': 'Subscriptions', 'group.giving': 'Giving', 'group.commitments': 'Commitments to people', 'group.debts': 'What you owe', 'group.reserve': 'Safety net', 'group.goals': 'Goals', 'group.longterm': 'Long term', 'group.known': 'Bills with a date',
  'standing.legal': 'cheques or a trust receipt signed', 'standing.priority': 'could lose the car or home', 'standing.standard': 'nothing signed, nothing at risk', 'standing.relational': 'owed to family or a friend', 'standing.legal_neutral': 'carries legal risk',
  'home.rent': 'rented', 'home.own': 'your own', 'home.own_paying': 'your own, still paying', 'home.own_paid': 'your own, paid off', 'home.family': 'with family', 'home.work': 'provided by work', 'home.said': 'said',
  'line.starter': 'A first safety net', 'line.full': 'A fuller safety net', 'line.default': 'A line', 'line.extra': 'Extra payment on {a}', 'line.repay': 'Repay {a}', 'line.payment': '{a} payment',
  'reach.same': '{part}: the date does not move yet.', 'reach.after': '{part} is reached on {after}{before}.', 'reach.instead': ' instead of {date}', 'reach.due': '{part}, due {due}, is short by {after} instead of {before}.',
  'desc.none': '{what}: none', 'desc.savings': 'Savings', 'desc.children': 'Children: {n}', 'desc.partner_earns': 'Partner: has an income', 'desc.partner_not': 'Partner: not earning at the moment', 'desc.home': 'Home: {a}', 'desc.car': 'Car: yes', 'desc.car_fin': 'Car: yes, on instalments', 'desc.priorities': 'Wants: a safety net', 'desc.rate': 'Savings earn about {a}% a year', 'desc.order': 'Pay in this order: {n} items', 'desc.covers': 'The allowance covers: {a}', 'desc.about': 'About you', 'desc.remove': 'Remove it: already counted', 'desc.choice': 'A choice on the card', 'desc.noted': 'Noted',
  'desc.slow': ', slow month {a}', 'desc.due_on': ', due on the {a}', 'desc.a_year': ' a year', 'desc.cost': 'A cost', 'desc.per_month': '{a} a month', 'desc.left': '{n} payments left', 'desc.apr': '{a}% a year', 'desc.horizon': 'no fixed schedule, about {n} months', 'desc.due_on_bare': 'due on the {a}', 'desc.collect': 'collect {a} on {date}', 'desc.paid_on': 'paid on the {a}', 'desc.due': 'due {a}', 'desc.set_aside': ', {a} already set aside', 'desc.kept': ', kept in savings', 'desc.by': ' by {a}', 'desc.saved': ', {a} saved', 'desc.number': ', number {n} in order', 'desc.indexed': ', price rises with prices', 'desc.fixed': ', price fixed', 'desc.detail': 'A detail about your money', 'desc.list': '{a}, {b}',
  'head.none.title': 'I need to know what comes in before I can plan.', 'head.none.text': 'Add an income and your plan appears here.',
  'head.short.held': '{a} is kept for what you owe until you choose who is paid first.', 'head.short.first': 'The first payment that cannot be paid in full is {a}.', 'head.short.run': ' If nothing changes, your cash runs out on {a}.',
  'head.short.title': 'What you must pay this month is {a} more than what comes in.', 'head.short.text': 'What you need to live on is paid first, in full. {rest}{run} Below is what can be paid, and what would help.',
  'head.info.title': 'One thing is still needed before I can say if this plan works.', 'head.info.left': ' Until then, {n} left out.', 'head.info.one': 'item is', 'head.info.many': 'items are',
  'head.gap.title': 'The month adds up, but cash runs short on {a}.', 'head.gap.title_nodate': 'The month adds up, but cash runs short before a pay day.', 'head.gap.text': 'You would be {a} short before your next pay. Holding a little back from an earlier pay, or moving a due date, would close it.',
  'head.lean.title': 'Covered in a usual month. In a slow month you would be short by {a} on what you need.', 'head.lean.hold': 'Holding back {a} from usual months would cover it.', 'head.lean.nohold': 'A usual month does not leave room to hold that back in time.', 'head.lean.second': ' In a slow month you would be short by {a} on what you need.',
  'head.ok.title': 'Everything you must pay is covered.', 'head.ok.free': '{a} is money left over, with no job yet.', 'head.ok.every': 'Every pound has a job this month.',
})

add({
  'trims.amount': 'trims {a}', 'trims.short': ', short {a}', 'plan.short_word': 'short', 'plan.reason': '{n} for {why}',
  'scenario.current': 'As you live now', 'scenario.chosen': 'With the trims you chose', 'scenario.all_trims': 'If you accepted every suggested trim',
})

add({ 'build.knows_title': 'What Buddgy knows', 'build.parts_of_money': 'Each part of your money', 'fields.choose_a_month': 'Choose a month', 'pick.month_title': 'Which month' })

add({
  "state.who_to_test": "Who to test as",
  "start.title": "Who would you like to test as?",
  "start.lead": "Every person here is invented. Go through the app as one of them, or start empty and type your own numbers.",
  "start.empty": "Start empty: use my own numbers",
  "start.empty_note": "Nothing is filled in. You type everything yourself, your own words included.",
  "start.people": "Invented people",
  "start.as": "Test as {a}",
  "helper.answer": "Test helper: fill with {a}'s answer",
  "helper.words": "Test helper: use {a}'s recorded words",
  "words.app_title": "Tell me about your money",
  "words.app_lead": "In your own words: what comes in, what goes out and what you owe. I turn each number into a card you check.",
  "words.answer_questions_instead": "Answer short questions instead",
  "menu.open": "Test menu",
  "menu.title": "Test menu",
  "menu.note": "For testing only: this menu is not part of the app.",
  "menu.person": "Switch person",
  "menu.empty": "Start empty",
  "menu.restart": "Restart this person",
  "menu.chooser": "Back to the list of people",
  "menu.stage": "Jump to a stage",
  "menu.language": "Language",
  "menu.theme": "Theme",
  "menu.auto": "Match device",
  "menu.light": "Light",
  "menu.dark": "Dark",
  "menu.cur": "Plan currency",
  "menu.change": "What would change",
  "menu.income_down": "First income 2,000 lower",
  "menu.income_up": "First income 2,000 higher",
  "menu.country": "Where they live",
  "menu.close": "Close",
  "people.karim.blurb": "One salary, a family of four, rent, a car instalment, a card and a loan from his brother.",
  "people.karim.tag": "Family of four",
  "people.salma.blurb": "Freelance designer paid in dollars, with a steady side income in pounds.",
  "people.salma.tag": "Paid in dollars",
  "people.hassan.blurb": "Driver paid in cash every Thursday; the rent is due on the first.",
  "people.hassan.tag": "Paid weekly in cash",
  "people.nour.blurb": "Two incomes on different days, a home on instalments, school fees and three goals.",
  "people.nour.tag": "Two incomes",
  "people.youssef.blurb": "One salary for four, a bank loan, a card, a shop instalment and a debt in gold.",
  "people.youssef.tag": "Short this month",
  "people.layla.blurb": "First budget: part-time pay every two weeks and help from family.",
  "people.layla.tag": "First budget",
  "people.mona.blurb": "Hotel work in Hurghada: full pay in winter, much less in summer.",
  "people.mona.tag": "Seasonal income",
  "people.tamer.blurb": "Salaried; gave his pay at setup and again in his message, and pays a club once a year.",
  "people.tamer.tag": "Said his pay twice",
  "people.dina.blurb": "Says one amount in words and is heard wrong once.",
  "people.dina.tag": "Heard wrong once",
  "people.faisal.blurb": "Lives in Riyadh and plans in riyals: one salary, rent, a car instalment and a small family.",
  "people.faisal.tag": "Lives in Saudi Arabia",
  "people.lena.blurb": "Lives in Berlin and plans in euros: a salary, a shared flat and saving for a trip.",
  "people.lena.tag": "Lives in Germany",
  "people.karim.name": "Karim",
  "people.salma.name": "Salma",
  "people.hassan.name": "Hassan",
  "people.nour.name": "Nour",
  "people.youssef.name": "Youssef",
  "people.layla.name": "Layla",
  "people.mona.name": "Mona",
  "people.tamer.name": "Tamer",
  "people.dina.name": "Dina",
  "people.faisal.name": "Faisal",
  "people.lena.name": "Lena",
  "card.on": "on {a}",
  "card.line_note": "Counted as this month's spending. The money leaves your account when the card is paid on the {a}.",
  "card.line_note_nodue": "Counted as this month's spending. The money leaves your account when the card is paid.",
  "card.limit": "Limit",
  "card.owed": "Owed",
  "card.available": "Available",
  "card.not_known": "Not known yet",
  "card.assumed": "Assumed",
  "card.costs_on_it": "On this card: {a}",
  "card.not_placed": "I could not place this yet: {a}",
  "card.answer_it": "Add it to my plan",
  "card.your_cards": "Your cards",
  "card.full_short": "paid in full",
  "card.carry_short": "carries a balance",
  "learn.cards_line": "Buying on a card is spending, but the cash leaves later, when you pay the card.",
  "learn.cards_why": "Paying in full each month costs nothing extra; carrying a balance costs interest.",
  "man.paid_with": "Paid with",
  "man.cash_or_account": "Cash or account",
  "card.removed_ask": "You removed a card that still carried a balance. What should happen to it?",
  "you.lead_empty": "Your name, and how you would like to tell me. Where you live and the currency of your plan can be changed below.",
  "onboard.whichever_is_easiest": "Whichever is easiest. Nothing is saved until you have seen it written back.",
  "onboard.your_income": "Your income",
  "onboard.add_your_income": "Add your income",
  "onboard.where_your_money_lives": "Where your money lives",
  "onboard.add_your_first_account": "Add your first account",
  "words.type_them": "Type your words",
  "head.living.title": "What you must pay is covered. Your everyday spending as you live now is {a} more than what is left.", "head.living.text": "The suggested trims show what would close the gap; nothing changes unless you choose it.",
  "plan.told_on": ", on {a}",
  "plan.in_cur": "in {a}",
  'live.moved': 'Moved to position {n}.', 'onboard.month_income': '{m} income',
  'you.language': 'Language', 'frame.draft': 'Draft for review',
  'words.cards_need': '{n} cards need', 'words.these_cards': 'these {n} cards', 'how.chose_this': '{name} chose this', 'onboard.savings_role': 'savings',
  'plan.first_net_when': 'A first safety net: {a}', 'plan.short_amount': '{a} short',
  'plan.wait_note': '{name} gets nothing this month: it comes after the safety net.', 'plan.wait_some': '{name} gets {a} of {b} this month: it comes after the safety net.',
  'line.due': '{a} (due {date})', 'line.payout': '{a} payout',
  'answered.savings': 'Savings', 'answered.debts': 'Debts', 'answered.goals': 'Goals', 'answered.gameya': 'Savings circle', 'answered.subs': 'Subscriptions', 'answered.irregular': 'Yearly costs', 'answered.support': 'Family support', 'answered.health': 'Health', 'answered.car': 'Car', 'answered.transport': 'Transport', 'answered.personal': 'Personal spending', 'answered.bills': 'Small bills', 'answered.lifestyle': 'Lifestyle', 'answered.food': 'Food', 'answered.events': 'Big events', 'answered.stock': 'Goods for sale', 'answered.owed': 'Money owed to you', 'answered.utilities': 'Bills', 'answered.children': 'Children', 'answered.household': 'Household', 'answered.income': 'Income', 'answered.debt': 'Debt',
})

// Month and day names; in Arabic the draft's own names.
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const byLang = (en, ar) => new Proxy(en, { get: (tg, p) => (LANG === 'ar' ? ar : tg)[p] })
export const MONTHS = byLang(MONTHS_EN, MONTHS_AR)
export const MONTHS_LONG = byLang(MONTHS_LONG_EN, MONTHS_AR)
export const DAYS = byLang(DAYS_EN, DAYS_AR)
export const day = (iso) => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`
export const dayY = (iso) => `${day(iso)} ${iso.slice(0, 4)}`
export const weekday = (iso) => DAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]
export const ord = (n) => (LANG === 'ar' ? String(n) : `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`)
export const money = (minor, cur) => ltr(fmt(minor, cur))
/** A count and its noun. In Arabic the noun is written so it reads with any number: "{noun}: {n}". */
export const plural = (n, one, many = `${one}s`) => (LANG === 'ar' ? `${ltr(n)} ${one}` : `${n} ${n === 1 ? one : many}`)
export const pct = (x) => ltr(`${Math.round(x * 1000) / 10}%`)

/** A value as the person said it: an amount in its currency, or grams of gold. */
export const said = (v) => (!v ? '' : v.mg !== undefined ? t('fmt.gold', { g: ltr(v.mg / 1000), karat: STR[`fmt.karat.${v.purity}`] ? t(`fmt.karat.${v.purity}`) : t('fmt.karat.other') }) : ltr(`${v.cur} ${Number(v.amt).toLocaleString('en-US')}`))

export const schedule = (c) =>
  c?.type === 'weekly' ? t('sched.weekly', { day: weekday(c.anchor) })
  : c?.type === 'biweekly' ? t('sched.biweekly', { day: weekday(c.anchor), date: day(c.anchor) })
  : c?.type === 'semimonthly' ? t('sched.semimonthly', { a: ord(c.days[0]), b: ord(c.days[1]) })
  : c?.type === 'monthly' ? (c.day ? t('sched.monthly_day', { day: ord(c.day) }) : t('sched.monthly'))
  : c?.type === 'annual' ? t('sched.annual', { month: MONTHS_LONG[c.month - 1] })
  : t('sched.none')

/** Tables read by key: each entry is looked up in the catalogue on use, so it follows the page's language. */
const table = (prefix, keys) => new Proxy(Object.fromEntries(keys.map((k) => [k, k])), { get: (tg, k) => (typeof k === 'string' && k in tg ? t(`${prefix}.${k}`) : undefined) })
const STEP_KEYS = ['needs', 'known', 'owed', 'living', 'catchup', 'starter', 'costly', 'reserve', 'goals', 'longterm']
/** The steps of the plan, in the order money reaches them, in everyday words. */
export const STEP = table('step', STEP_KEYS)
export const STEP_WHY = table('stepwhy', STEP_KEYS)
export const SOURCE = table('source', ['voice', 'typed', 'question', 'calculator', 'benchmark'])
const LEVEL_KEYS = ['needs_clarification', 'indicative', 'usable', 'detailed']
export const LEVEL = new Proxy(Object.fromEntries(LEVEL_KEYS.map((k) => [k, k])), { get: (tg, k) => (k in tg ? [t(`level.${k}`), t(`levelwhy.${k}`)] : undefined) })
const STATUS_TONE = { confirmed: 'good', estimated: 'warn', question: 'warn', needed: 'warn', nothing: '' }
export const STATUS = new Proxy(STATUS_TONE, { get: (tg, k) => (k in tg ? [t(`status.${k}`), tg[k]] : undefined) })

/** What each check on a card means, said plainly. Red ones need the person's own tap before anything is written. */
const CHECK_TONE = { currency_assumed: '', needs_readback: 'warn', date_assumed: '', check_which_number: 'warn', schedule_not_said: 'warn', schedule_mismatch: 'warn', schedule_heard: '', quote_not_in_text: 'bad', amount_not_in_quote: 'bad', currency_mismatch: 'bad' }
export const CHECK = new Proxy(CHECK_TONE, { get: (tg, k) => (k in tg ? [t(`check.${k}`), tg[k]] : undefined) })
export const RED = new Set(['quote_not_in_text', 'amount_not_in_quote', 'currency_mismatch'])

export const DOMAIN = table('domain', ['set', 'answered', 'incomes', 'spend', 'debts', 'gameya', 'irregular', 'goals', 'accounts', 'longterm'])
export const GROUP_LABEL = table('group', ['housing', 'utilities', 'food', 'transport', 'family', 'health', 'education', 'household', 'leisure', 'subscriptions', 'giving', 'commitments', 'debts', 'reserve', 'goals', 'longterm', 'known'])

/** A plan line's name in everyday words: the engine's reserve and extra-payment lines are renamed. */
export function lineLabel(l) {
  if (l.id === 'reserve.starter') return t('line.starter')
  if (l.id === 'reserve.full') return t('line.full')
  return labelText(l.label ?? t('line.default'))
}
/** An engine-built name ("X payment", "Repay X", "Extra to X", a category's label) in the page's words. */
export function labelText(raw) {
  const s = String(raw ?? '')
  let m
  if ((m = s.match(/^(.+) \(due (.+)\)$/))) return t('line.due', { a: labelText(m[1]), date: m[2] })
  if ((m = s.match(/^(.+) payout$/))) return t('line.payout', { a: labelText(m[1]) })
  if ((m = s.match(/^Extra to (.+)$/))) return t('line.extra', { a: labelText(m[1]) })
  if ((m = s.match(/^Repay (.+)$/))) return t('line.repay', { a: labelText(m[1]) })
  if ((m = s.match(/^(.+) payment$/))) return t('line.payment', { a: labelText(m[1]) })
  if (LANG === 'ar') { const cat = Object.values(CATS).find((c) => c.label === s); if (cat) return engPlain(s) }
  return s
}

/** The name of a step an engine message points at ("Starter reserve"), in the page's words. */
export const partName = (w) => (/^Starter reserve$/i.test(String(w)) ? t('line.starter') : /^Full reserve$/i.test(String(w)) ? t('line.full') : labelText(w))

/** "reached on X instead of Y", or nothing when the date does not move. */
export const reachText = (tr, f) => {
  const r = tr.reaches
  if (r?.after) return r.after === r.before ? t('reach.same', { part: partName(r.what) }) : t('reach.after', { part: partName(r.what), after: dayY(r.after), before: r.before ? t('reach.instead', { date: dayY(r.before) }) : '' })
  if (r?.due) return t('reach.due', { part: partName(r.what), due: dayY(r.due), after: f(r.shortAfter ?? 0), before: f(r.shortBefore ?? 0) })
  return ''
}

/** One fact as a short line, for a card or an answer preview. */
export function describe(c, o = {}) {
  const d = c.data
  const standing = (k) => (k === 'legal' && o.cheques === false ? t('standing.legal_neutral') : STR[`standing.${k}`] ? t(`standing.${k}`) : '')
  const list = (xs) => xs.filter(Boolean).reduce((x, y) => (x ? t('desc.list', { a: x, b: y }) : y), '')
  if (c.domain === 'answered') { const w = String(d).split('.')[0]; return t('desc.none', { what: STR[`answered.${w}`] ? t(`answered.${w}`) : w }) }
  if (c.domain === 'set') {
    if (c.path === 'household.children') return t('desc.children', { n: ltr(d.length) })
    if (c.path === 'household.partner') return d.earns ? t('desc.partner_earns') : t('desc.partner_not')
    if (c.path === 'housing') return t('desc.home', { a: STR[`home.${d.status}`] ? t(`home.${d.status}`) : t('home.said') })
    if (c.path === 'car') return d.financed ? t('desc.car_fin') : t('desc.car')
    if (c.path === 'prefs.priorities') return t('desc.priorities')
    if (c.path === 'prefs.savingsRate') return t('desc.rate', { a: ltr(d) })
    if (c.path === 'prefs.debtOrder') return t('desc.order', { n: ltr(d.length) })
    if (c.path === 'household.allowanceCovers') return t('desc.covers', { a: d.map((x) => engPlain(x)).join(', ') })
    return t('desc.about')
  }
  if (c.remove) return t('desc.remove')
  if (c.choice) return t('desc.choice')
  if (!d) return t('desc.noted')
  if (c.domain === 'incomes') return `${d.label}: ${said(d.value)}${d.low ? t('desc.slow', { a: said(d.low) }) : ''}`
  if (c.domain === 'spend') return `${d.label ?? labelText(CATS[d.cat]?.label ?? t('desc.cost'))}${d.value ? `: ${said(d.value)}` : ''}${d.cadence?.day ? t('desc.due_on', { a: ord(d.cadence.day) }) : d.cadence?.type === 'annual' ? t('desc.a_year') : ''}`
  if (c.domain === 'debts') {
    const parts = list([d.value ? said(d.value) : '', d.payment ? t('desc.per_month', { a: said(d.payment) }) : '', d.remaining ? t('desc.left', { n: ltr(d.remaining) }) : '', d.apr ? t('desc.apr', { a: ltr(d.apr) }) : '', d.horizonMonths ? t('desc.horizon', { n: ltr(d.horizonMonths) }) : '', d.cadence?.day ? t('desc.due_on_bare', { a: ord(d.cadence.day) }) : '', d.consequence ? standing(d.consequence) : ''])
    return `${d.label ?? d.creditor}${parts ? `: ${parts}` : ''}`
  }
  if (c.domain === 'gameya') { const parts = list([d.contribution ? t('desc.per_month', { a: said(d.contribution) }) : '', d.payout ? t('desc.collect', { a: said(d.payout), date: dayY(d.payoutDate) }) : '', d.cadence?.day ? t('desc.paid_on', { a: ord(d.cadence.day) }) : '']); return `${d.label}${parts ? `: ${parts}` : ''}` }
  if (c.domain === 'irregular') { const parts = list([d.value ? said(d.value) : '', d.due ? t('desc.due', { a: dayY(d.due) }) : '']); return `${d.label}${parts ? `: ${parts}` : ''}${d.saved ? t('desc.set_aside', { a: said(d.saved) }) : ''}${d.heldIn ? t('desc.kept') : ''}` }
  if (c.domain === 'goals') return `${d.label}${d.target ? `: ${said(d.target)}` : ''}${d.deadline ? t('desc.by', { a: dayY(d.deadline) }) : ''}${d.saved ? t('desc.saved', { a: said(d.saved) }) : ''}${d.heldIn ? t('desc.kept') : ''}${d.priority ? t('desc.number', { n: ltr(d.priority) }) : ''}${d.indexed === true ? t('desc.indexed') : d.indexed === false ? t('desc.fixed') : ''}`
  if (c.domain === 'accounts') return `${d.label}${d.balance ? `: ${said(d.balance)}` : ''}`
  if (c.domain === 'longterm') return `${d.label}: ${t('desc.per_month', { a: said(d.value) })}`
  return t('desc.detail')
}

/**
 * The plan's headline from its status, in the order of document 21, K2. Returns { tone, title, text, next }. Red is
 * for errors only (design system), so a shortfall, a short week and a missing answer all use the amber tone.
 */
/** A question's words. A removed card's question is worded here (the engine's sentence names the card it no longer has). */
export const askText = (q) => (String(q.id).startsWith('card:removed.') ? t('card.removed_ask') : unId(eng(q.strings?.ask, q.ask)))
/** An engine sentence that fell back to a record id (a cost with no name, "spend.food.groceries.0") shows the category's name. */
const unId = (x) => String(x).replace(/\b(?:spend|irregular)\.([a-z]+\.[a-z_]+)\.\d+\b/g, (m, cat) => (CATS[cat] ? labelText(CATS[cat].label) : m))

export function headline(plan) {
  const a = plan.alloc
  const f = (x) => money(x, plan.cur)
  const crit = plan.questions.find((q) => q.critical)
  // D39: the slow month. Covered in a usual month but short in a slow one: its own headline; otherwise a second line.
  const lean = plan.verdict.lean
  const leanShort = lean?.shortOnNeeds > 0
  const second = leanShort ? t('head.lean.second', { a: f(lean.shortOnNeeds) }) : ''
  if (a.income === 0) return { tone: 'warn', title: t('head.none.title'), text: t('head.none.text'), next: 'income' }
  if (plan.status === 'shortfall') {
    const rest = a.rankNeeded ? t('head.short.held', { a: f(a.undistributed) }) : a.firstMissed ? t('head.short.first', { a: labelText(a.firstMissed) }) : ''
    const run = plan.cashflow.runsOutOn ? t('head.short.run', { a: dayY(plan.cashflow.runsOutOn) }) : ''
    return { tone: 'warn', title: t('head.short.title', { a: f(a.shortfall) }), text: t('head.short.text', { rest, run }) + second, next: a.rankNeeded ? 'rank' : 'trims' }
  }
  if (plan.status === 'needs_info') return { tone: 'warn', title: t('head.info.title'), text: `${crit ? askText(crit) : ''}${plan.verdict.heldOut.length ? t('head.info.left', { n: plural(plan.verdict.heldOut.length, t('head.info.one'), t('head.info.many')) }) : ''}`, next: 'questions' }
  if (plan.status === 'timing_gap' && leanShort && !plan.cashflow.firstGapDate) return { tone: 'warn', lean: true, title: t('head.lean.title', { a: f(lean.shortOnNeeds) }), text: lean.holdBackPossible ? t('head.lean.hold', { a: f(lean.holdBack) }) : t('head.lean.nohold'), next: 'dates' }
  if (plan.status === 'timing_gap') return { tone: 'warn', title: plan.cashflow.firstGapDate ? t('head.gap.title', { a: dayY(plan.cashflow.firstGapDate) }) : t('head.gap.title_nodate'), text: t('head.gap.text', { a: f(plan.cashflow.timingGap) }) + second, next: 'dates' }
  // Must-pay covered, but everyday spending as lived does not fit in what is left (verdict.livingShort): amber, thoughtful.
  if (plan.status === 'ok' && plan.verdict?.livingShort > 0) return { tone: 'warn', living: true, title: plan.verdict.livingText ? eng(plan.verdict.livingText.strings, plan.verdict.livingText.text) : t('head.living.title', { a: f(plan.verdict.livingShort) }), text: t('head.living.text'), next: 'trims' }
  return { tone: 'good', title: t('head.ok.title'), text: a.free > 0 ? t('head.ok.free', { a: f(a.free) }) : t('head.ok.every'), next: null }
}
