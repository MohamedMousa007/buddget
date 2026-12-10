import { localTodayISO } from '@/lib/utils/localDate'
import { categoryLabelFor } from '@/lib/i18n/categoryLabel'
import type {
  Currency,
  PaymentMethod,
  Debt,
  IncomeSource,
  SavingsAccount,
  Goal,
} from '@/lib/store/types'
import {
  generateWithFallback,
  throwIfAiProxyNotOk,
} from '@/lib/ai/generateWithFallback'
import { apiFetch } from '@/lib/apiBase'
import { describeActionTarget } from '@/lib/ai/aiActionHandlers'
import { withCurrency } from '@/lib/utils/formatters'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { readGeminiText } from '@/lib/ai/geminiStream'

export type AIAction =
  | 'add_goal'
  | 'update_goal'
  | 'add_expense'
  | 'update_expense'
  | 'delete_expense'
  | 'add_debt_payment'
  | 'add_debt'
  | 'delete_debt'
  | 'clear_debt'
  | 'add_income'
  | 'update_income'
  | 'delete_income'
  | 'add_payment_method'
  | 'delete_payment_method'
  | 'add_savings_account'
  | 'deposit_savings'
  | 'withdraw_savings'
  | 'add_savings_holding'
  | 'update_budget_category'
  | 'update_budget_plan_row'
  | 'replace_budget_plan'
  | 'query'
  | 'unclear'
  // Returned by the lean tier-1 voice extractor to hand off to the full brain.
  | 'escalate'
  // Buddgy asks the user's own data a question (resolved on-device, then re-asked).
  | 'lookup'
  // A lasting fact the user told Buddgy; stored locally, fed back as memory.
  | 'remember'

export interface AIActionItem {
  action: AIAction
  data: Record<string, unknown>
}

/** How Buddgy feels about its own reply — drives the avatar's expression. */
export type AIReplyMood = 'happy' | 'proud' | 'worried' | 'curious' | 'playful' | 'neutral'

const REPLY_MOODS: AIReplyMood[] = ['happy', 'proud', 'worried', 'curious', 'playful', 'neutral']

export interface AIResponse {
  /** One or more operations; Confirm applies all (non-query) in order. */
  actions: AIActionItem[]
  confidence: number
  clarificationNeeded: string | null
  message: string
  mood?: AIReplyMood
  /** Facts the user asked Buddgy to remember in this turn. */
  notes?: string[]
}

const AI_ACTIONS: AIAction[] = [
  'add_goal',
  'update_goal',
  'add_expense',
  'update_expense',
  'delete_expense',
  'add_debt_payment',
  'add_debt',
  'delete_debt',
  'clear_debt',
  'add_income',
  'update_income',
  'delete_income',
  'add_payment_method',
  'delete_payment_method',
  'add_savings_account',
  'deposit_savings',
  'withdraw_savings',
  'add_savings_holding',
  'update_budget_category',
  'update_budget_plan_row',
  'replace_budget_plan',
  'query',
  'unclear',
  'escalate',
  'lookup',
  'remember',
]

type ParsedAiRow = {
  actions?: { action: string; data: Record<string, unknown> }[]
  action?: string
  data: Record<string, unknown>
  confidence: number
  clarificationNeeded: string | null
  message: string
  mood?: string
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Hand-written replacement for the former zod schema (keeps zod out of the client bundle). Returns null when the shape is invalid. */
function validateAiRow(raw: unknown): ParsedAiRow | null {
  if (!isRecord(raw)) return null
  const { actions, action, data, confidence, clarificationNeeded, message, mood } = raw
  let items: ParsedAiRow['actions']
  if (actions !== undefined) {
    if (!Array.isArray(actions)) return null
    items = []
    for (const it of actions) {
      if (!isRecord(it) || typeof it.action !== 'string') return null
      if (it.data !== undefined && !isRecord(it.data)) return null
      items.push({ action: it.action, data: (it.data as Record<string, unknown> | undefined) ?? {} })
    }
  }
  if (action !== undefined && typeof action !== 'string') return null
  if (data !== undefined && !isRecord(data)) return null
  const conf = confidence === undefined ? 1 : Number(confidence)
  if (Number.isNaN(conf)) return null
  if (clarificationNeeded !== undefined && clarificationNeeded !== null && typeof clarificationNeeded !== 'string') return null
  if (message !== undefined && typeof message !== 'string') return null
  if (mood !== undefined && typeof mood !== 'string') return null
  return {
    actions: items,
    action,
    data: data ?? {},
    confidence: conf,
    clarificationNeeded: (clarificationNeeded as string | null | undefined) ?? null,
    message: message ?? '',
    mood,
  }
}

function normalizeAction(raw: string): AIAction {
  return (AI_ACTIONS as string[]).includes(raw) ? (raw as AIAction) : 'query'
}

export function parseModelJsonToAIResponse(text: string, rawFallbackMessage?: string): AIResponse {
  let jsonStr = text.trim()
  if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
  }

  let parsedUnknown: unknown
  try {
    parsedUnknown = JSON.parse(jsonStr)
  } catch {
    return {
      actions: [{ action: 'query', data: {} }],
      confidence: 1,
      clarificationNeeded: null,
      message: rawFallbackMessage?.trim() || 'I could not read that response. Please try again.',
    }
  }

  const row = validateAiRow(parsedUnknown)
  if (!row) {
    return {
      actions: [{ action: 'query', data: {} }],
      confidence: 1,
      clarificationNeeded: null,
      message: 'I could not parse the assistant JSON. Please rephrase your request.',
    }
  }

  let actions: AIActionItem[]
  if (row.actions && row.actions.length > 0) {
    actions = row.actions.map((item) => ({
      action: normalizeAction(item.action),
      data: item.data,
    }))
  } else if (row.action) {
    actions = [{ action: normalizeAction(row.action), data: row.data ?? {} }]
  } else {
    actions = [{ action: 'query', data: {} }]
  }

  const base: AIResponse = {
    actions,
    confidence: row.confidence,
    clarificationNeeded: row.clarificationNeeded ?? null,
    message: row.message?.trim() || '',
    mood: REPLY_MOODS.find((m) => m === row.mood),
  }

  if (!base.message || base.message.startsWith('{')) {
    base.message = generateFriendlyMessage(base)
  }

  return base
}

export { formatProxyAiErrorForUser } from '@/lib/ai/formatAiProxyError'

/**
 * `chat` = full prompt with every response-format example + budget-plan rows.
 * `voice` = token-lean variant: single-shot quick capture. Drops the verbose
 * per-action JSON example blocks and the budget-plan `categoryRows` dump (voice
 * excludes fine-grained `update_budget_plan_row`/`replace_budget_plan`; simple
 * `update_budget_category` still works). Keeps the user-context name lists (needed
 * to match "mom"/"nol"/account names), the multi-action example, and field rules.
 */
export type AiPromptMode = 'chat' | 'voice'

/** User entity name lists shared by every prompt so the model can match
 *  "mom" / "nol silver" / an account name to a real record. */
/** Names can come from SMS or receipts; JSON quoting keeps a quote or newline from ending the name and starting an instruction. */
const q = (value: string): string => JSON.stringify(value)

function quoteLines(block: string): string {
  return block.split('\n').map((l) => l.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean).map((l) => `- ${q(l)}`).join('\n')
}

function buildEntityContext(
  paymentMethods: PaymentMethod[],
  debts: Debt[],
  incomeSources: IncomeSource[],
  savingsAccounts: SavingsAccount[],
  goals: Goal[],
) {
  const methodList = paymentMethods.map((m) => `${q(m.name)} (id: ${m.id})`).join(', ')
  const debtList = debts
    .map((d) => {
      const goldish = d.receivedVia === 'gold' || d.isGold
      const typeStr = goldish ? `gold ${d.goldKarat || 24}K, ${d.startingBalance}g` : `${d.startingBalance} ${d.currency}`
      return `${q(d.name)} (person: ${q(d.person)}, ${typeStr})`
    })
    .join(', ')
  const incomeList = incomeSources
    .map(
      (i) =>
        i.irregular
          ? `${q(i.name)} (irregular, no fixed day or amount)`
          : `${q(i.name)} (${i.amount} ${i.currency}${i.isRecurring ? '/mo equiv' : ' one-time'})`
    )
    .join(', ')
  const savingsAccountList = savingsAccounts
    .map((a) => `${q(a.name)} (${a.currentBalance} ${a.currency})`)
    .join(', ')
  const goalsList = goals
    .map((g) => `${q(g.name)} (${g.category}${g.targetAmount != null ? `, target ${g.targetAmount} ${g.currency}` : ''})`)
    .join(', ')
  return { methodList, debtList, incomeList, savingsAccountList, goalsList }
}

const ARABIC_CATEGORIES = ['Rent', 'Transport', 'Food', 'Groceries', 'Fuel', 'Enjoyment', 'Shopping', 'Health', 'Education', 'Utilities', 'Subscription', 'Debt', 'Remittance', 'Other']
  .map((c) => `${c} = ${categoryLabelFor('ar', c)}`)
  .join(', ')

export function buildSystemPrompt(
  baseCurrency: Currency,
  paymentMethods: PaymentMethod[],
  debts: Debt[],
  liveDataBlock?: string,
  budgetPlanContext?: { planId: string; planName: string; categoryRows: string },
  incomeSources: IncomeSource[] = [],
  savingsAccounts: SavingsAccount[] = [],
  goals: Goal[] = [],
  mode: AiPromptMode = 'chat',
  memoryBlock = '',
): string {
  const { methodList, debtList, incomeList, savingsAccountList, goalsList } = buildEntityContext(
    paymentMethods,
    debts,
    incomeSources,
    savingsAccounts,
    goals,
  )
  const today = localTodayISO()

  const live = liveDataBlock
    ? `\n\nLIVE_APP_DATA (for action "query" you MUST use these exact numbers; do not invent totals):\n${liveDataBlock}\n`
    : ''

  // The per-user / live CONTEXT changes every call, so it is appended at the END.
  // Everything before it (rules + schema) is identical across a user's calls,
  // which lets Gemini implicit caching discount the repeated prefix (~75% off).
  const contextBlock = `

CONTEXT (the user's accounts and live totals — use these):
- Base currency: ${baseCurrency}
- Today's date: ${today}
- Payment methods: ${methodList}
- Income sources: ${incomeList || '(none)'}
- Savings accounts: ${savingsAccountList || '(none)'}
- Expense categories (for add_expense): Rent, Transport, Food, Enjoyment, Debt, Remittance, Other — NOT Savings (use add_savings_holding or deposit_savings for money set aside)
- Budget updates may still use Savings as a category for allocation targets
- Active debts: ${debtList}
- Savings goals: ${goalsList || '(none)'}
${memoryBlock ? `\nWHAT YOU KNOW ABOUT THIS USER (use it to fill unsaid fields; don't recite it):\n${quoteLines(memoryBlock)}\n` : ''}${live}${mode === 'chat' && budgetPlanContext ? `
ACTIVE_BUDGET_PLAN:
- Plan ID: ${budgetPlanContext.planId}
- Plan Name: ${budgetPlanContext.planName}
- Category rows (use these categoryId values for update_budget_plan_row):
${budgetPlanContext.categoryRows}
` : ''}`

  return `You are Buddgy, a warm personal finance buddy for the buddget app. Parse the user's natural language and return structured JSON. The user's payment methods, debts, accounts and live totals are in the CONTEXT section at the END of this prompt — use them.

RULES:
1. ALWAYS return a single valid JSON object. No markdown, no code blocks, no extra text.
1b. If the user describes MULTIPLE operations in one message (e.g. a debt payment AND several expenses), return an "actions" ARRAY with one object per operation, IN A SENSIBLE ORDER (e.g. debt payment and each expense as separate add_debt_payment / add_expense entries). Do not merge unrelated items into one action.
2. Default currency to ${baseCurrency} unless user specifies otherwise.
3. Default date to ${today} unless user specifies otherwise.
4. If user mentions a payment method (e.g. "nol silver", "cash", "bank"), match it to the closest one from the Payment methods in the CONTEXT section below and INCLUDE it. Do NOT ask for clarification if you can reasonably match it.
5. Only ask for clarification if the user says "nol" with no color specified.
6. When user pays a debt (e.g. "paid mom 2000"), use action "add_debt_payment". Match "mom" to the debt with person "Mom", "dad" to "Dad", etc.
7. IMPORTANT: Debt payments are always in CASH currencies (AED, EGP, USD, etc.), NEVER in XAU/gold — except when the UI explicitly records gold grams. The "currency" field in add_debt_payment must be the cash currency the user is paying in (e.g. "EGP", "AED"). If user says "paid dad 10000 EGP", currency MUST be "EGP".
8. Set confidence to 1.0 when you have all required fields. Only set < 0.8 if truly ambiguous.
9. For "add_payment_method", include data.name and optionally data.type as one of: cash, bank_account, debit_card, credit_card, prepaid_card, wallet, bnpl, other.
10. For "add_savings_holding", include data.name, data.amount, data.currency, data.bucket as "liquid" or "investment", data.subtype as bank, cash, gold, stocks, crypto, real_estate, other.
11. For "update_budget_category", include data.category (one of the expense categories) and either data.budgetedAmount (number in ${baseCurrency}) OR data.percentOfIncome (0-100). If user sets a percent, use percentOfIncome; if a fixed amount, use budgetedAmount.

12. For "update_budget_plan_row", include data.planId, data.categoryId, data.newAmount (number in base currency). Use this to adjust a single category's budget amount in the active plan.
13. For "replace_budget_plan", include data.planId, data.categories (array of {name, emoji, amount, currency, isSavings?: boolean}). Set isSavings: true only on the savings allocation row; omit or false on expense rows. Use this to completely rebuild the user's budget plan. Only use when the user asks for a full plan rebuild.
14. For "add_debt", include data.name, data.amount, data.currency, data.person (who you owe / who owes you), data.direction ("i_owe" or "they_owe"). Use when the user says they borrowed money or someone owes them.
15. For "delete_expense", include data.description (matches against existing expenses by description text).
16. For "update_expense", include data.description (to find the expense) and data.newAmount, data.newCategory, and/or data.newDescription for changes.
17. For "update_income", include data.name (to find the income source) and data.amount for the new amount (optional: data.currency).
18. For "delete_income", include data.name (to find and remove the income source). Income already received from it stays in past months; when a source merely stopped, prefer update_income with data.effectiveEnd.
19. For "clear_debt", include data.name or data.person to identify the debt to mark as fully paid.
20. For "deposit_savings", include data.account (savings account name), data.amount, data.currency (optional).
21. For "withdraw_savings", include data.account, data.amount, data.currency (optional).
22. For "add_savings_account", include data.name, data.category ("savings" or "investment"), data.type ("bank", "cash", "gold", "stablecoin", "crypto", "stocks", "real_estate", "other"), data.currency, data.openingBalance (optional).
23. For "delete_payment_method", include data.name to identify the payment method.
24. For "add_goal", include data.name (optional), data.category (one of: emergency_fund, house, car, vacation, education, wedding, phone_device, family_support, sadaqah_charity, gift, investment, debt_freedom, quality_of_life, spending_control, retirement, business, custom), data.targetAmount (optional number), data.currency, data.targetDate (optional), data.monthlyContribution (optional).
25. For "update_goal", include data.name (to match an existing goal) and optional data.targetAmount, data.targetDate, data.monthlyContribution, data.status ("active"|"paused"|"achieved"|"cancelled").
26. Always include top-level "mood" — how you feel about your reply: "happy" (good news, logged/saved), "proud" (user is doing great), "worried" (overspending, risk, running low), "curious" (you are asking for details), "playful" (casual chat), or "neutral".
27. For "query" answers be concrete: use the real numbers from LIVE_APP_DATA, keep it to 2-4 short sentences, and end with ONE practical next step when useful.
28. LOOKUP: when an answer needs transactions LIVE_APP_DATA doesn't have (a merchant, a past month, a date range, largest purchases, month-to-month comparison, income history, subscriptions), return ONLY {"mood":"curious","message":"One sec, checking…","action":"lookup","data":{"kind":"expenses"|"income"|"subscriptions","from":"YYYY-MM-DD","to":"YYYY-MM-DD","category":"optional","text":"optional merchant/description words","paymentMethod":"optional","groupBy":"category"|"merchant"|"month"|"day"|"none"}}. You will then get LOOKUP_RESULT — answer from it. Never invent numbers or ask the user for data you can look up.
29. REMEMBER: when the user states a lasting fact or preference ("salary lands on the 25th", "W card is my wife's card", "I'm saving for a wedding"), add {"action":"remember","data":{"note":"short third-person fact"}} alongside any other action.
30. Write "mood" and "message" FIRST in the JSON object, then the actions.
31. In "message", write money as the number then the currency code ("5,500 EGP", never "EGP 5,500"), in Arabic too.
32. When "message" is in Arabic, name categories in Arabic (${ARABIC_CATEGORIES}). "data" fields keep the English values.
${mode === 'chat' ? `
RESPONSE FORMAT for update_budget_plan_row:
{"action":"update_budget_plan_row","data":{"planId":"plan-uuid","categoryId":"category-uuid","newAmount":1500},"confidence":1,"clarificationNeeded":null,"message":"short friendly confirmation"}

RESPONSE FORMAT for replace_budget_plan:
{"action":"replace_budget_plan","data":{"planId":"plan-uuid","categories":[{"name":"Rent","emoji":"🏠","amount":3000,"currency":"${baseCurrency}"},{"name":"Food","emoji":"🍕","amount":1500,"currency":"${baseCurrency}"},{"name":"Savings","emoji":"💰","amount":2000,"currency":"${baseCurrency}","isSavings":true}]},"confidence":1,"clarificationNeeded":null,"message":"short friendly confirmation"}

RESPONSE FORMAT for add_expense:
{"action":"add_expense","data":{"description":"string","amount":number,"currency":"${baseCurrency}","category":"Food","paymentMethod":"Bank Transfer","date":"${today}","isRecurring":false},"confidence":1,"clarificationNeeded":null,"message":"short friendly confirmation"}

RESPONSE FORMAT for add_debt_payment:
{"action":"add_debt_payment","data":{"debtName":"Mom's Debt","person":"Mom","amount":number,"currency":"EGP","date":"${today}","paymentMethod":"Bank Transfer"},"confidence":1,"clarificationNeeded":null,"message":"short friendly confirmation"}

RESPONSE FORMAT for add_income:
{"action":"add_income","data":{"name":"string","amount":number,"currency":"${baseCurrency}","sourceType":"salary"|"bonus"|"side_hustle"|"investment"|"savings"|"debt"|"gift"|"refund"|"other","isRecurring":true,"recurringFrequency":"monthly"|"biweekly"|"weekly","dayOfMonth":1,"paymentMethod":"optional name from list","person":"when sourceType is debt — who lent the money"},"confidence":1,"clarificationNeeded":null,"message":"short friendly confirmation"}
Note: dayOfMonth only when recurringFrequency is monthly; amount is per month, per paycheck, or per week matching recurringFrequency. When sourceType is "debt", include person — the app creates income and a linked debt. Optional data.effectiveStart ("YYYY-MM-DD") when the income starts on a specific date (e.g. a raise starting next month); omit for income effective now. For update_income, optional data.effectiveEnd ("YYYY-MM-DD") when a source has ended (keeps past months intact).

RESPONSE FORMAT for add_payment_method:
{"action":"add_payment_method","data":{"name":"ADCB Visa","type":"credit_card"},"confidence":1,"clarificationNeeded":null,"message":"short friendly confirmation"}

RESPONSE FORMAT for add_savings_holding:
{"action":"add_savings_holding","data":{"name":"Emergency fund","amount":5000,"currency":"${baseCurrency}","bucket":"liquid","subtype":"bank"},"confidence":1,"clarificationNeeded":null,"message":"short friendly confirmation"}

RESPONSE FORMAT for update_budget_category:
{"action":"update_budget_category","data":{"category":"Food","budgetedAmount":1200},"confidence":1,"clarificationNeeded":null,"message":"short friendly confirmation"}

RESPONSE FORMAT for queries:
{"mood":"neutral","message":"your answer here","action":"query","data":{},"confidence":1,"clarificationNeeded":null}
` : `
COMPACT SCHEMA (one JSON object; "data" fields per action):
- add_expense: description, amount, currency, category(Rent|Transport|Food|Enjoyment|Debt|Remittance|Other), paymentMethod, date, isRecurring
- add_debt_payment: debtName, person, amount, currency(cash, never gold), date, paymentMethod
- add_income: name, amount, currency, sourceType(salary|bonus|side_hustle|investment|savings|debt|gift|refund|other), isRecurring, recurringFrequency(monthly|biweekly|weekly), dayOfMonth, paymentMethod, person(when sourceType=debt)
- add_debt: name, amount, currency, person, direction(i_owe|they_owe)
- clear_debt: name|person
- add_payment_method: name, type(cash|bank_account|debit_card|credit_card|prepaid_card|wallet|bnpl|other)
- add_savings_account: name, category(savings|investment), type(bank|cash|gold|stablecoin|crypto|stocks|real_estate|other), currency, openingBalance
- deposit_savings / withdraw_savings: account, amount, currency
- add_savings_holding: name, amount, currency, bucket(liquid|investment), subtype(bank|cash|gold|stocks|crypto|real_estate|other)
- add_goal: name, category, targetAmount, currency, targetDate, monthlyContribution
- update_budget_category: category, budgetedAmount OR percentOfIncome
- query: data {} and put the answer in "message"
- lookup: kind(expenses|income|subscriptions), from, to, category, text, paymentMethod, groupBy — see rule 28
`}
RESPONSE FORMAT for MULTIPLE operations in one user message (preferred when user lists several items):
{"actions":[{"action":"add_debt_payment","data":{"person":"Dad","amount":10000,"currency":"EGP","date":"${today}","paymentMethod":"Cash"}},{"action":"add_expense","data":{"description":"Mandi lunch","amount":30,"currency":"AED","category":"Food","paymentMethod":"Cash","date":"${today}","isRecurring":false}},{"action":"add_expense","data":{"description":"Water","amount":1,"currency":"AED","category":"Food","paymentMethod":"Cash","date":"${today}","isRecurring":false}}],"confidence":1,"clarificationNeeded":null,"message":"short summary listing each item"}

You may still use a single top-level "action" + "data" when there is only one operation.

FIELD NAME RULES — use these EXACT field names:
- description, amount, currency, category, paymentMethod, date, isRecurring
- debtName, person (for debt payments)
- name, recurringFrequency, dayOfMonth (for income sources)
- type (for payment methods)
- bucket, subtype (for savings holdings)
- budgetedAmount, percentOfIncome (for budget updates)
${contextBlock}`
}

/**
 * Tier-1 voice prompt: a small, adds-only extractor (the cheap path for the common
 * "log a transaction" case). Knows nothing about queries, budgets, goals, or edits —
 * it returns `{"action":"escalate"}` for anything outside straightforward new entries,
 * and `useVoiceExpense` then re-runs the full `voice` prompt. Static text leads;
 * the per-user CONTEXT trails so the prefix can be implicitly cached.
 */
export function buildVoiceExtractPrompt(
  baseCurrency: Currency,
  paymentMethods: PaymentMethod[],
  debts: Debt[],
  incomeSources: IncomeSource[] = [],
  savingsAccounts: SavingsAccount[] = [],
): string {
  const { methodList, debtList, incomeList, savingsAccountList } = buildEntityContext(
    paymentMethods,
    debts,
    incomeSources,
    savingsAccounts,
    [],
  )
  const today = localTodayISO()

  return `You are Buddgy's quick-entry voice parser. Turn the user's spoken words into NEW transaction entries as JSON. You ONLY create entries.

RULES:
1. Return ONE valid JSON object. No markdown, no code fences, no extra text.
2. If the user lists MULTIPLE items, return {"actions":[ ... ]} with one object per item.
3. Default currency to ${baseCurrency} and date to ${today} unless the user says otherwise.
4. Match payment methods, debt people, and account names to the CONTEXT list at the end.
5. Debt payments are ALWAYS a cash currency (EGP/AED/USD/…), never gold.
6. ESCALATE: if the user is asking a question, wants to edit/delete/clear an existing record, wants budget or goal changes, or you cannot map it cleanly to an action below, return {"action":"escalate","data":{}}.
7. confidence is 0..1 — set below 0.5 if unsure.

ACTIONS (the "data" fields for each):
- add_expense: description, amount, currency, category(Rent|Transport|Food|Enjoyment|Debt|Remittance|Other), paymentMethod, date, isRecurring
- add_income: name, amount, currency, sourceType(salary|bonus|side_hustle|investment|savings|debt|gift|refund|other), isRecurring, recurringFrequency(monthly|biweekly|weekly), dayOfMonth, paymentMethod, person(when sourceType=debt)
- add_debt: name, amount, currency, person, direction(i_owe|they_owe)
- add_debt_payment: debtName, person, amount, currency, date, paymentMethod
- deposit_savings / withdraw_savings: account, amount, currency
- add_savings_account: name, category(savings|investment), type(bank|cash|gold|stablecoin|crypto|stocks|real_estate|other), currency, openingBalance
- add_payment_method: name, type(cash|bank_account|debit_card|credit_card|prepaid_card|wallet|bnpl|other)

FIELD NAMES — use these EXACT keys: description, amount, currency, category, paymentMethod, date, isRecurring, debtName, person, name, sourceType, recurringFrequency, dayOfMonth, direction, account, type, openingBalance.

EXAMPLES:
{"action":"add_expense","data":{"description":"Talabat","amount":250,"currency":"${baseCurrency}","category":"Food","paymentMethod":"Cash","date":"${today}","isRecurring":false},"confidence":1,"clarificationNeeded":null,"message":"Logged Talabat 250"}
{"actions":[{"action":"add_debt_payment","data":{"person":"Mom","amount":2000,"currency":"${baseCurrency}","date":"${today}","paymentMethod":"Cash"}},{"action":"add_expense","data":{"description":"lunch","amount":30,"currency":"${baseCurrency}","category":"Food","date":"${today}","isRecurring":false}}],"confidence":1,"clarificationNeeded":null,"message":"Paid Mom 2000 and lunch 30"}
{"action":"escalate","data":{}}

CONTEXT:
- Base currency: ${baseCurrency}
- Today's date: ${today}
- Payment methods: ${methodList || '(none)'}
- Active debts: ${debtList || '(none)'}
- Income sources: ${incomeList || '(none)'}
- Savings accounts: ${savingsAccountList || '(none)'}`
}

/** How hard the model reasons before answering — latency grows with it. */
export type ThinkingLevel = 'minimal' | 'low' | 'medium'

export interface SendToGeminiOptions {
  /** Abort the in-flight request (e.g. voice cancel). */
  signal?: AbortSignal
  /** Cap on model output tokens — thinking counts against it too. */
  maxOutputTokens?: number
  /** Retry tuning forwarded to generateWithFallback (voice = fewer/faster). */
  maxAttempts?: number
  backoffMs?: number
  /** `fast` = quick capture model, `smart` = chat/reasoning model. */
  tier?: 'fast' | 'smart'
  thinking?: ThinkingLevel
  /** Stream: receives the reply's `message` as it is written. */
  onText?: (message: string) => void
}

/** The proxy body for one Buddgy turn (shared with the eval harness). */
export function buildGeminiBody(
  systemPrompt: string,
  userMessage: string,
  conversationHistory: { role: string; content: string }[],
  options?: Pick<SendToGeminiOptions, 'maxOutputTokens' | 'thinking'>,
) {
  return {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [
      ...conversationHistory.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }],
      })),
      { role: 'user', parts: [{ text: userMessage }] },
    ],
    // Gemini 3 is tuned for its default temperature; JSON mode removes the
    // "could not parse" failures that free-text JSON produced.
    generationConfig: {
      maxOutputTokens: options?.maxOutputTokens ?? 1024,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: options?.thinking ?? 'minimal' },
    },
  }
}

export async function sendToGemini(
  systemPrompt: string,
  userMessage: string,
  conversationHistory: { role: string; content: string }[] = [],
  options?: SendToGeminiOptions
): Promise<AIResponse> {
  const response = await generateWithFallback(
    {
      ...buildGeminiBody(systemPrompt, userMessage, conversationHistory, options),
      tier: options?.tier ?? 'smart',
      stream: Boolean(options?.onText),
    },
    {
      signal: options?.signal,
      maxAttempts: options?.maxAttempts,
      backoffMs: options?.backoffMs,
    }
  )

  await throwIfAiProxyNotOk(response)

  const text = await readGeminiText(response, options?.onText)
  if (!text) {
    throw new Error('No response from AI')
  }

  return parseModelJsonToAIResponse(text, text)
}

/** `target` is the record the action resolved to (see describeActionTarget); it replaces the spoken hint so the user sees what will change. */
export function friendlyLineForActionItem(action: AIAction, d: Record<string, unknown>, target?: string | null): string {
  if (target) {
    switch (action) {
      case 'update_expense': return `Update expense: ${target}`
      case 'delete_expense': return `Delete expense: ${target}`
      case 'delete_debt': return `Remove debt: ${target}`
      case 'clear_debt': return `Mark debt as paid off: ${target}`
      case 'delete_income': return `Remove income: ${target}`
      case 'update_income': return `Update income: ${target}`
      case 'delete_payment_method': return `Remove payment method: ${target}`
      case 'add_debt_payment': return `Debt payment ${d.currency || ''} ${d.amount || 0} to ${target}`
      default: break
    }
  }
  switch (action) {
    case 'add_expense': {
      const desc = d.description || 'expense'
      const amt = d.amount || 0
      const cur = d.currency || ''
      return `${withCurrency(String(amt), String(cur))} — ${desc}`
    }
    case 'update_expense': {
      const desc = d.description || 'expense'
      return `Update expense matching "${desc}"`
    }
    case 'delete_expense': {
      const desc = d.description || 'expense'
      return `Delete expense matching "${desc}"`
    }
    case 'add_debt_payment': {
      const person = d.person || d.debtName || 'debt'
      const amt = d.amount || 0
      const cur = d.currency || ''
      return `Debt payment ${withCurrency(String(amt), String(cur))} to ${person}`
    }
    case 'add_debt': {
      const name = d.name || 'debt'
      const amt = d.amount || 0
      return `Add debt "${name}" (${amt})`
    }
    case 'delete_debt': {
      return `Remove debt "${d.name || d.person || ''}"`
    }
    case 'clear_debt': {
      return `Mark debt "${d.name || d.person || ''}" as paid off`
    }
    case 'add_income': {
      const name = d.name || 'income'
      const amt = d.amount || 0
      const cur = d.currency || ''
      return `Income ${withCurrency(String(amt), String(cur))} from ${name}`
    }
    case 'update_income': {
      return `Update income "${d.name || ''}"`
    }
    case 'delete_income': {
      return `Remove income "${d.name || ''}"`
    }
    case 'add_payment_method': {
      const name = d.name || 'payment method'
      return `Add payment method "${name}"`
    }
    case 'delete_payment_method': {
      return `Remove payment method "${d.name || ''}"`
    }
    case 'add_savings_holding': {
      const name = d.name || 'holding'
      const amt = d.amount || 0
      const cur = d.currency || ''
      return `Savings "${name}": ${withCurrency(String(amt), String(cur))}`
    }
    case 'add_savings_account': {
      return `Create savings account "${d.name || ''}"`
    }
    case 'deposit_savings': {
      return `Deposit to "${d.account || d.name || ''}"`
    }
    case 'withdraw_savings': {
      return `Withdraw from "${d.account || d.name || ''}"`
    }
    case 'update_budget_category': {
      const cat = d.category || 'category'
      if (d.percentOfIncome != null) {
        return `Budget ${cat}: ${d.percentOfIncome}% of income`
      }
      const amt = d.budgetedAmount ?? d.amount
      return `Budget ${cat}: ${amt}`
    }
    case 'update_budget_plan_row': {
      const amt = d.newAmount ?? d.amount ?? d.budgetedAmount
      return `Plan category → ${amt} (base currency)`
    }
    case 'replace_budget_plan': {
      const cats = d.categories
      const n = Array.isArray(cats) ? cats.length : 0
      return n > 0 ? `Apply full budget plan (${n} categories)` : 'Apply budget plan'
    }
    case 'add_goal': {
      const cat = d.category || 'goal'
      return `Add goal (${String(cat)})`
    }
    case 'update_goal': {
      return `Update goal "${d.name || d.goalName || ''}"`
    }
    case 'unclear':
      return d.clarificationNeeded ? String(d.clarificationNeeded) : 'Could you clarify that?'
    default:
      return ''
  }
}

function targetOf(action: AIAction, data: Record<string, unknown>): string | null {
  return describeActionTarget(useFinanceStore.getState(), action, data)
}

function generateFriendlyMessage(response: AIResponse): string {
  const actionable = response.actions.filter((a) => a.action !== 'query' && a.action !== 'lookup' && a.action !== 'remember')
  if (actionable.length === 0) {
    const only = response.actions[0]
    if (only?.action === 'unclear') {
      return friendlyLineForActionItem('unclear', only.data)
    }
    return 'How can I help you?'
  }
  if (actionable.length === 1) {
    const { action, data } = actionable[0]
    const line = friendlyLineForActionItem(action, data, targetOf(action, data))
    if (action === 'unclear') return line
    return `${line}. Please confirm to save.`
  }
  const lines = actionable
    .map(({ action, data }) => friendlyLineForActionItem(action, data, targetOf(action, data)))
    .filter(Boolean)
  return `${lines.join(' · ')}. Please confirm to save all.`
}

export async function checkAIStatus(): Promise<{
  enabled: boolean
  model: string
  rateLimit?: { limitingEnabled: boolean; maxRequests: number; windowMs: number }
}> {
  try {
    // MUST go through apiFetch/apiUrl (never both — that doubles the base): on iOS/Android the WebView serves from localhost
    // with no Next.js server, so a relative '/api/ai' 404s, this returns
    // `enabled: false`, and every AI surface (including the Buddgy orb, which
    // renders null when disabled) silently disappears on native.
    const res = await apiFetch('/api/ai')
    if (!res.ok) return { enabled: false, model: '' }
    return await res.json()
  } catch {
    return { enabled: false, model: '' }
  }
}
