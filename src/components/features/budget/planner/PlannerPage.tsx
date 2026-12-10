'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Info, Target } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { TourBubble } from '@/components/features/tour/TourBubble'
import { PageBody } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useConfirm } from '@/components/ui/dialog/DialogProvider'
import { SelectableCard } from '@/components/ui/SelectableCard'
import type { CreateIntent } from '@/lib/budget/templates'
import { openRecordSheet, watchSavedRecord } from '@/lib/budget/recordSheets'
import { registerBackGuard } from '@/lib/navigation/backGuard'
import { useFullFlowMarker } from '@/lib/navigation/fullFlow'
import { currentAnswers, type AnswerStore } from '@/lib/planner/profile/confirmAnswer'
import { buildPlannerPlan, liveAmountsOf, readPlanner, type PlannerState } from '@/lib/planner/profile/fromState'
import { estimateFor } from '@/lib/planner/policy'
import { reopenPlan } from '@/lib/planner/reopen'
import { dropReplacedDrafts, isDerivable, savePlannerPlan } from '@/lib/planner/savePlan'
import { canApprove, withoutTrim, withTrim } from '@/lib/planner/review/choices'
import { heldPrefs, saveDebtOrder, saveScenario, saveSpare, saveTrims } from '@/lib/planner/review/prefs'
import { cheerBody } from '@/lib/planner/review/text'
import { saveEstimate, saveFields, saveNone, saveRemove, saveSkip, saveTold, setPrefs, type FieldError, type SaveOutcome } from '@/lib/planner/flow/answers'
import { askAgain, holdQuestions, initialDraft, keepGoing, popStep, resumeDraft, skipQuestion, stepDone, type PlannerDraft, type StepHow } from '@/lib/planner/flow/draft'
import { formOf, type FormValues } from '@/lib/planner/flow/form'
import { progressOf, type Progress } from '@/lib/planner/flow/progress'
import { flowOf, isAmountScreen, leftOf, listField, missingRequired, noneTile, savesOnTap, sheetTiles, topicOf, type Flow } from '@/lib/planner/flow/queue'
import { askText } from '@/lib/planner/flow/text'
import type { Loose } from '@/lib/planner/types'
import { localTodayISO } from '@/lib/utils/localDate'
import { newClientId, useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { useBudgetPageCopy } from '../usePageCopy'
import { AnswersSheet } from './AnswersSheet'
import { BlankBuilder } from './BlankBuilder'
import { blankLinesOf } from '@/lib/planner/blank/lines'
import { DescribeBox } from './DescribeBox'
import { PlanChecklist, PlanKnownSheet } from './PlanKnownSheet'
import { PlanQuestionField } from './PlanQuestionField'
import { PlanReview } from './PlanReview'
import { KeyboardFooter } from './KeyboardFooter'
import { QuestionBar } from './QuestionBar'
import { usePlannerCopy, type PlannerWords } from './usePlannerCopy'

export interface PlannerPageProps {
  intent: CreateIntent | null
  onClose: () => void
  /** A saved v3 draft to reopen straight on its review (Continue from the chooser). */
  resumeId?: string | null
  /** The plan was saved and approved: the page promotes it and activates it. `cheer` is the first-plan cheer's sentence, from the plan. */
  onApprove: (planId: string, cheer: string) => void
  /** Build it yourself: the lines page instead of the questions. */
  blank?: boolean
}

const pick = (s: PlannerState & Record<string, unknown>): PlannerState => ({
  profile: s.profile, settings: s.settings, paymentMethods: s.paymentMethods, incomeSources: s.incomeSources, subscriptions: s.subscriptions,
  savingsAccounts: s.savingsAccounts, investmentHoldings: s.investmentHoldings, debts: s.debts, goals: s.goals, expenses: s.expenses,
  incomeEvents: s.incomeEvents, debtPayments: s.debtPayments, savingsTransactions: s.savingsTransactions, accountAdjustments: s.accountAdjustments,
  exchangeRates: s.exchangeRates, goldPricePerGram: s.goldPricePerGram, goldPriceAvailable: s.goldPriceAvailable, lastRatesFetch: s.lastRatesFetch,
  lastGoldFetch: s.lastGoldFetch, plannerAnswers: s.plannerAnswers,
})

const planNow = () => buildPlannerPlan(useFinanceStore.getState(), new Date())
const asked = (id: string): Loose | null =>
  buildPlannerPlan({ ...useFinanceStore.getState(), plannerAnswers: useFinanceStore.getState().plannerAnswers.filter((a) => a.q !== id) }, new Date()).plan.questions.find((x: Loose) => x.id === id) ?? null

const heading = (text: string) => <h2 className="text-xl font-semibold leading-snug tracking-tight" tabIndex={-1}>{text}</h2>

/** The Budget Builder's question flow (flag planner_v3): describe it once, then one question at a time until there is enough for a solid plan. */
export function PlannerPage({ intent, onClose, resumeId = null, onApprove, blank = false }: PlannerPageProps) {
  useFullFlowMarker()
  const words = usePlannerCopy()
  const page = useBudgetPageCopy()
  const confirm = useConfirm()
  const state = useFinanceStore(useShallow(pick as never)) as unknown as PlannerState
  const goals = state.goals
  const { read, plan } = useMemo(() => buildPlannerPlan(state, new Date()), [state])
  const cur: string = plan.cur

  const stored = useSettingsStore((s) => s.budgetPlannerDraft)
  const saveDraft = useSettingsStore((s) => s.saveBudgetPlannerDraft)
  const clearDraft = useSettingsStore((s) => s.clearBudgetPlannerDraft)
  const [blankMode, setBlankMode] = useState(blank && resumeId === null)
  const [draft, setDraft] = useState<PlannerDraft>(() => (blank ? null : resumeDraft(stored, intent, Date.now())) ?? initialDraft(intent, Date.now()))
  const [focus, setFocus] = useState<string | null>(null)
  const [changing, setChanging] = useState<{ q: Loose; seed: FormValues | null } | null>(null)
  const [sheet, setSheet] = useState<'answers' | 'known' | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [told, setTold] = useState('')
  const [fold, setFold] = useState(false)
  const [failed, setFailed] = useState<'save' | 'blocked' | null>(null)
  const [why, setWhy] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(resumeId)
  const [reviewing, setReviewing] = useState(resumeId !== null)
  const [declined, setDeclined] = useState<string[]>([])
  const [approving, setApproving] = useState(false)
  const [approveFailed, setApproveFailed] = useState<'save' | 'blocked' | 'too_big' | null>(null)
  const aborter = useRef<AbortController | null>(null)

  useEffect(() => { if (!resumeId && !blankMode) saveDraft({ ...draft, savedAt: Date.now() }) }, [draft, saveDraft, resumeId, blankMode])
  useEffect(() => {
    const wrote = stored && resumeDraft(stored, intent, Date.now())
    // D48: a new intent starts with no spare money accepted; an acceptance never carries over to another intent.
    if (!resumeId && (blank || !wrote)) setPrefs(useFinanceStore.getState(), { intent: intent ?? null, intentGoal: null, spare: null })
    else if (!resumeId) setPrefs(useFinanceStore.getState(), { intent: draft.intent ?? null })
    // Once, on entry: a resumed draft already wrote its intent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => aborter.current?.abort(), [])

  const flow: Flow = flowOf({ questions: plan.questions, draft, focus, changing: changing?.q ?? null, neededCount: plan.questionSummary?.needed ?? 0, hasGoals: goals.length > 0 })
  const at = localTodayISO()

  const leave = useCallback(async () => {
    // A blank plan with no line in it has no answers to keep: no "Your answers are saved" (iOS round 13, finding 6).
    if (blankMode && !blankLinesOf(read.profile).length) return onClose()
    const ok = await confirm({ title: words.t('after.your_answers_are_saved_leave'), body: words.t('after.when_you_come_back_on'), confirmLabel: words.t('after.leave'), cancelLabel: words.t('after.stay') })
    if (ok) onClose()
  }, [blankMode, confirm, onClose, read.profile, words])
  useEffect(() => registerBackGuard(() => { void leave(); return true }), [leave])

  const commit = (q: Loose, how: StepHow, write: (store: AnswerStore) => SaveOutcome): SaveOutcome => {
    const out = write(useFinanceStore.getState())
    // On Change, the answer it already had changes nothing: the edit is done, not a dead Continue (iOS round 13b, finding 4).
    if (!out.ok && out.reason === 'no_effect' && changing) { setChanging(null); return { ok: true } }
    if (!out.ok) return out
    const after = planNow().plan
    const pr = progressOf(plan, after, q, how, draft.skip)
    setProgress(pr)
    setWhy(null)
    setFocus(null)
    if (changing) setChanging(null)
    else setDraft((d) => holdQuestions(stepDone(d, { q: q.id, topic: topicOf(q), how, ...(pr.held.length ? { held: pr.held } : {}) }), pr.held))
    return out
  }

  const skip = (q: Loose) => { setDraft((d) => skipQuestion(d, q.id, topicOf(q))); setProgress(null); setFocus(null); setWhy(null) }
  const reopen = (id: string) => {
    const q = asked(id)
    if (!q) return false
    setChanging({ q, seed: formOf(currentAnswers(useFinanceStore.getState().plannerAnswers).get(id)?.body.values as Record<string, unknown> | undefined) })
    return true
  }
  const focusQuestion = (id: string) => {
    setSheet(null)
    setDraft((d) => ({ ...d, opened: true, goalSkip: true, skip: Object.fromEntries(Object.entries(d.skip).filter(([k]) => k !== id)) }))
    setFocus(id)
  }
  const change = (id: string) => {
    setSheet(null)
    if (draft.skip[id]) return focusQuestion(id)
    reopen(id)
  }
  const back = () => {
    if (changing) return setChanging(null)
    const { draft: d, step } = popStep(draft)
    if (!step) return
    setDraft(d)
    setProgress(null)
    if (step.how === 'skip') return setFocus(step.q)
    if (step.how === 'record' && step.recordId) {
      return openRecordSheet(step.sheet ?? 'debt', { editingId: step.recordId, planFields: true })
    }
    if (!reopen(step.q)) setDraft(draft)
  }

  const build = () => {
    const st = useFinanceStore.getState()
    const now = new Date()
    const { read: r, plan: p } = buildPlannerPlan(st, now)
    const res = savePlannerPlan(st, p, { newId: newClientId, snapshot: r.market, live: liveAmountsOf(st, now), typedByHand: blankMode }, { name: page.planNames.built(p.meta.intent, p.meta.asOf), planId: savedId })
    if (!res.ok) return setFailed(res.reason === 'blocked' ? 'blocked' : 'save')
    setSavedId(res.planId)
    setReviewing(true)
  }
  // "Build it yourself" writes no plan until "Use this plan": `savedId` starts null there, so that save makes a new draft and
  // the active plan is never the one written (iOS round 10: a draft made on open was left behind on Leave).

  const prefs = useMemo(() => heldPrefs(state.plannerAnswers), [state.plannerAnswers])
  const prices = useMemo(() => {
    const plan0 = resumeId ? useFinanceStore.getState().budgetPlans.find((x) => x.id === resumeId) : null
    if (!plan0 || !isDerivable(plan0)) return null
    const out = reopenPlan(plan0, { profile: read.profile, market: read.market })
    return out.state === 'not_derivable' ? null : out.prices
  }, [resumeId, read])

  const approve = () => {
    const st = useFinanceStore.getState()
    const now = new Date()
    const { read: r, plan: p } = buildPlannerPlan(st, now)
    if (!canApprove(p)) return
    setApproving(true)
    const res = savePlannerPlan(st, p, { newId: newClientId, snapshot: r.market, live: liveAmountsOf(st, now) }, { name: page.planNames.built(p.meta.intent, p.meta.asOf), planId: savedId })
    if (!res.ok) {
      setApproving(false)
      return setApproveFailed(res.reason)
    }
    setApproveFailed(null)
    dropReplacedDrafts(useFinanceStore.getState(), res.planId)
    clearDraft()
    onApprove(res.planId, cheerBody(words, p))
  }
  const chooseTrim = (lineId: string) => { setDeclined((d) => d.filter((x) => x !== lineId)); saveTrims(useFinanceStore.getState(), withTrim(plan, prefs.trims, lineId)) }
  const undoTrim = (lineId: string) => (declined.includes(lineId) ? setDeclined((d) => d.filter((x) => x !== lineId)) : void saveTrims(useFinanceStore.getState(), withoutTrim(prefs.trims, lineId)))
  const acceptSpare = (id: string) => void saveSpare(useFinanceStore.getState(), { ...prefs.spare, [id]: true })
  const undoSpare = (id: string) => void saveSpare(useFinanceStore.getState(), Object.fromEntries(Object.entries(prefs.spare).filter(([k]) => k !== id)))
  const backToQuestions = (id?: string) => {
    setReviewing(false)
    setApproveFailed(null)
    if (id) { setBlankMode(false); focusQuestion(id) }
  }
  const appIds = useMemo(() => new Set(((readPlanner({ ...state, plannerAnswers: [] }, new Date()).profile.spend ?? []) as Loose[]).map((r) => r.id as string)), [state])
  const toIncome = () => {
    const q = (plan.questions as Loose[]).find((x) => x.domain === 'income') ?? plan.questions[0]
    setBlankMode(false)
    if (q) focusQuestion(q.id as string)
    else setDraft((d) => ({ ...d, opened: true }))
  }

  const lead = (key: 'enough.lead' | 'build.every_part_of_your_picture') => words.t(key, { n: flow.fresh.length })
  const sheets = (
    <>
      <AnswersSheet open={sheet === 'answers'} onClose={() => setSheet(null)} words={words} plan={plan} base={sheet === 'answers' ? buildPlannerPlan({ ...state, plannerAnswers: [] }, new Date()).plan.questions : []}
        answers={currentAnswers(state.plannerAnswers)} skip={draft.skip} onChange={change} onAnswer={focusQuestion} onKnown={() => setSheet('known')} />
      <PlanKnownSheet open={sheet === 'known'} onClose={() => setSheet(null)} plan={plan} words={words} onAnswer={focusQuestion} />
    </>
  )

  const known: number | null = plan.quality.known.percent
  const bar = (
    <QuestionBar
      words={words} topic={flow.topic} upTo={flow.view === 'enough' && flow.next ? flow.next : flow.topic}
      back={flow.changing ? 'keep' : draft.trail.length && flow.view !== 'goal' && flow.view !== 'opener' ? 'undo' : 'none'}
      canSkip={flow.view === 'question' || flow.view === 'goal'}
      known={known} left={plan.alloc.income ? leftOf(plan) : null} cur={cur} move={progress?.move ?? null} cleared={progress?.cleared ?? null}
      onBack={back} onClose={() => void leave()}
      onSkip={() => {
        if (flow.view === 'goal') return (setPrefs(useFinanceStore.getState(), { intentGoal: null }), setDraft((d) => ({ ...d, goalSkip: true })))
        if (!flow.q) return
        // Skip on Change (device round 4, finding 16): the earlier answer stops counting and the question waits as skipped.
        if (flow.changing) { saveSkip(useFinanceStore.getState(), flow.q.id as string); setChanging(null) }
        skip(flow.q)
      }}
      onAnswers={() => setSheet('answers')} onKnown={() => setSheet('known')}
    />
  )

  const dock = (label: string, onClick: () => void, extra?: React.ReactNode) => (
    <div className="flex flex-col gap-2 pt-2">
      {extra}
      <Button size="touch" className="w-full" onClick={onClick}>{label}</Button>
    </div>
  )
  const buildFailed = failed ? <p role="alert" className="text-sm text-[var(--color-brand-red-text)]">{words.t(failed === 'blocked' ? 'build.plan_changed' : 'build.could_not_save')}</p> : null
  const buildButton = (
    <>
      {buildFailed}
      <Button size="touch" className="w-full" onClick={build}>{words.t('build.build_my_plan')}</Button>
    </>
  )

  let body: React.ReactNode
  if (flow.view === 'opener') {
    body = (
      <DescribeBox words={words} cur={cur} text={told} onText={setTold} intro={intent ? words.t(`questions.intent_${intent}`) : undefined}
        onSkip={() => setDraft((d) => ({ ...d, opened: true }))}
        onUse={(lines) => { if (lines.length) saveTold(useFinanceStore.getState(), lines, cur, at); setDraft((d) => ({ ...d, opened: true })) }}>
        <button type="button" aria-expanded={fold} onClick={() => setFold((v) => !v)} className="flex min-h-11 items-center justify-between rounded-xl px-1 text-start" data-raw-button-ok="a fold toggle">
          <span className="flex flex-col"><b className="text-sm">{known === null ? words.t('known.none_short') : words.t('known.n', { n: words.ltr(known) })}</b><small className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('opener.checklist')}</small></span>
          {fold ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />}
        </button>
        {fold ? <PlanChecklist plan={plan} words={words} onAnswer={focusQuestion} /> : null}
      </DescribeBox>
    )
  } else if (flow.view === 'goal') {
    body = (
      <div data-goal-pick className="flex flex-col gap-4">
        <TourBubble mode="inline" mood="curious" title={words.t('questions.intent_goal')} />
        {heading(words.t('goalpick.title'))}
        <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('goalpick.lead')}</p>
        <div className="flex flex-col gap-2">
          {goals.map((g) => (
            <SelectableCard key={g.id} as="action" layout="list" onClick={() => { setPrefs(useFinanceStore.getState(), { intentGoal: g.id, spare: null }); setDraft((d) => ({ ...d, intentGoal: g.id })) }}>
              <Target className="size-[18px]" aria-hidden /><span dir="auto" className="flex-1 text-start text-[0.9375rem] font-medium">{g.name}</span><ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
            </SelectableCard>
          ))}
        </div>
      </div>
    )
  } else if (flow.view === 'enough') {
    body = (
      <div data-enough className="flex flex-col gap-4">
        <TourBubble mode="inline" mood="happy" title={words.t('topic.done', { a: words.t(`topic.${flow.last?.topic ?? 'home'}`) })} />
        {heading(words.t('enough.title'))}
        <p className="text-sm text-[var(--color-brand-text-secondary)]">{lead('enough.lead')}</p>
        <Button variant="ghost" size="touch" onClick={() => flow.next && setDraft((d) => keepGoing(d, flow.next as never))}>{words.t('enough.keep')}</Button>
        {dock(words.t('build.build_my_plan'), build, buildFailed)}
      </div>
    )
  } else if (flow.view === 'end') {
    const open = plan.questions.filter((x: Loose) => draft.skip[x.id])
    body = (
      <div data-end className="flex flex-col gap-4">
        <TourBubble mode="inline" mood="done" title={open.length ? words.t('build.a_open_because_you_said', { a: open.length }) : words.t('build.every_part_of_your_picture')} />
        {heading(plan.questions.length ? words.t('build.nothing_more_to_ask_right') : words.t('build.nothing_left_to_ask'))}
        {open.map((x: Loose) => (
          <div key={x.id} className="flex items-center justify-between gap-2 text-sm"><span dir="auto">{askText(words, x, cur)}</span><span className="shrink-0 text-xs text-[var(--color-brand-text-secondary)]">{String(draft.skip[x.id]).startsWith('later') ? words.t('q.chip_skipped') : words.t('q.chip_estimated')}</span></div>
        ))}
        {open.length ? <Button variant="ghost" size="touch" onClick={() => setDraft(askAgain)}>{words.t('build.ask_me_those_again')}</Button> : null}
        {dock(words.t('build.build_my_plan'), build, buildFailed)}
      </div>
    )
  } else if (flow.q) {
    body = (
      <QuestionScreen
        key={`${flow.q.id}:${flow.changing ? 'change' : 'ask'}`}
        q={flow.q} flow={flow} words={words} plan={plan} profile={read.profile} cur={cur} seed={changing?.seed ?? null} progress={flow.changing ? null : progress}
        why={why === flow.q.id} onWhy={() => setWhy((w) => (w === flow.q?.id ? null : flow.q?.id ?? null))} firstInTopic={!flow.last || flow.last.topic !== flow.topic}
        intent={draft.intent} onSave={(form) => commit(flow.q as Loose, 'answer', (st) => saveFields(st, read.profile, flow.q as Loose, form, at))}
        onNone={() => commit(flow.q as Loose, 'none', (st) => saveNone(st, read.profile, flow.q as Loose, at))}
        onRemove={() => commit(flow.q as Loose, 'answer', (st) => saveRemove(st, read.profile, flow.q as Loose))}
        onEstimate={() => commit(flow.q as Loose, 'estimate', (st) => saveEstimate(st, read.profile, plan, flow.q as Loose, at))}
        onRecord={(tile) => {
          const q = flow.q as Loose
          aborter.current?.abort()
          aborter.current = new AbortController()
          void watchSavedRecord(tile.kind, { signal: aborter.current.signal }).then((id) => { if (id) setDraft((d) => stepDone(d, { q: q.id, topic: topicOf(q), how: 'record', recordId: id, sheet: tile.kind })) })
          openRecordSheet(tile.kind, { ...(tile.preset ? { preset: tile.preset } : {}), ...(tile.lenderRow ? { lenderRow: true } : {}), planFields: true })
        }}
      />
    )
  }

  if (reviewing) {
    return (
      <PageBody className="space-y-3 lg:pb-6" data-planner-flow="review">
        <PlanReview
          words={words} plan={plan} read={read} prefs={prefs} declined={declined} inflation={read.market.inflation ?? null} prices={prices}
          madeOn={resumeId ? useFinanceStore.getState().budgetPlans.find((x) => x.id === resumeId)?.planner?.asOf ?? null : null} intentName={plan.meta.intent ? words.t(`budget.${plan.meta.intent}` as 'budget.save') : null}
          approving={approving} failed={approveFailed}
          onConfirmOrder={(order) => void saveDebtOrder(useFinanceStore.getState(), order)}
          onAcceptTrim={chooseTrim} onUndoTrim={undoTrim} onAcceptSpare={acceptSpare} onUndoSpare={undoSpare} onDeclineTrim={(id) => setDeclined((d) => (d.includes(id) ? d : [...d, id]))}
          onScenario={(sc) => void saveScenario(useFinanceStore.getState(), sc)}
          onChange={() => backToQuestions()} onQuestions={(id) => backToQuestions(id ?? plan.questions[0]?.id)}
          onApprove={approve} onAskChat={() => useSettingsStore.getState().openAiChatWithSeed(words.t('ask.title'))}
        />
      </PageBody>
    )
  }

  if (blankMode) {
    return (
      <PageBody className="space-y-3 lg:pb-6" data-planner-flow="blank">
        <BlankBuilder words={words} plan={plan} profile={read.profile} appIds={appIds} cur={cur} failed={failed} onUse={build} onClose={() => void leave()} onIncome={toIncome} />
      </PageBody>
    )
  }

  return (
    <PageBody className="space-y-3 lg:pb-6" data-planner-flow={flow.view}>
      {bar}
      {body}
      {sheets}
    </PageBody>
  )
}

interface QuestionScreenProps {
  q: Loose
  flow: Flow
  words: PlannerWords
  plan: Loose
  profile: Loose
  cur: string
  seed: FormValues | null
  progress: Progress | null
  why: boolean
  onWhy: () => void
  firstInTopic: boolean
  intent: CreateIntent | null
  onSave: (form: FormValues) => SaveOutcome
  onNone: () => SaveOutcome
  onRemove: () => SaveOutcome
  onEstimate: () => SaveOutcome
  onRecord: (tile: NonNullable<ReturnType<typeof sheetTiles>>[number]) => void
}

/** One question: its words, the answer controls (tiles, one amount, a list), at most one primary and one quiet action. */
function QuestionScreen({ q, flow, words, plan, profile, cur, seed, progress, why, onWhy, firstInTopic, intent, onSave, onNone, onRemove, onEstimate, onRecord }: QuestionScreenProps) {
  const [form, setForm] = useState<FormValues>(seed ?? {})
  const [errors, setErrors] = useState<FieldError[]>([])
  const [reason, setReason] = useState<string | null>(null)
  const tiles = sheetTiles(q)
  const list = listField(q)
  const rows = list ? ((form[list.key] as unknown[] | undefined) ?? []).length : 0
  const shape = tiles ? 'record' : savesOnTap(q) ? 'choice' : isAmountScreen(q) ? 'amount' : list ? 'list' : 'form'
  const inTopic = flow.fresh.filter((x) => topicOf(x) === flow.topic).length
  const est = isAmountScreen(q) && !flow.changing ? estimateFor(q, profile, plan) : null

  const run = (out: SaveOutcome) => {
    if (out.ok) return
    setErrors(out.errors)
    setReason(out.reason === 'no_effect' ? words.t('form.nothing_to_fill') : out.errors.length ? null : words.t('form.fill_or_skip'))
  }
  const tapSave = (label: string) => run(onSave({ [q.fields[0].key]: label }))
  const insight = progress?.down
    ? words.t('known.down', { a: progress.down.part ? words.t(`known.part.${progress.down.part}` as 'known.part.food') : words.label(progress.down.label ?? ''), from: words.ltr(`${progress.down.from}%`), to: words.ltr(`${progress.down.to}%`) })
    : plan.quality.known.percent === null ? words.t('known.nothing') : null
  const intro = firstInTopic && !flow.changing ? words.t(inTopic > 1 ? (`topic.intro_many.${flow.topic}` as 'topic.intro_many.home') : (`topic.intro_one.${flow.topic}` as 'topic.intro_one.home'), { n: inTopic }) : null
  const whyText = why ? words.t('studio.why', { a: words.eng(q.strings?.why, q.why) }) : null
  const primary = q.id === 'debts.rank' || tiles || savesOnTap(q) || (list && !rows) ? null : (
    <KeyboardFooter><Button size="touch" className="w-full" disabled={missingRequired(q, form)} onClick={() => run(onSave(form))}>{words.t('build.continue')}</Button></KeyboardFooter>
  )
  const id = String(q.id)

  return (
    <div className="flex flex-col gap-4" data-q={q.id} data-shape={shape}>
      {intro ? <TourBubble mode="inline" mood="curious" title={intro} text={firstInTopic && intent && flow.last === null ? words.t(`questions.intent_${intent}`) : undefined} /> : null}
      <div className="flex items-start justify-between gap-2">
        {heading(askText(words, q, cur))}
        <button type="button" aria-expanded={why} aria-label={words.t('q.why_label')} onClick={onWhy} className="flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--color-brand-text-secondary)]" data-raw-button-ok="the why toggle">
          <Info className="size-5" aria-hidden />
        </button>
      </div>
      {insight ? <p className="text-sm text-[var(--color-brand-text-secondary)]" data-insight>{insight}</p> : null}
      {whyText ? <p className="text-sm text-[var(--color-brand-text-secondary)]">{whyText}</p> : null}
      {isAmountScreen(q) && plan.alloc.income > 0 ? <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('q.sub_income', { a: words.money(plan.alloc.income, cur) })}</p> : null}
      {id.startsWith('plausible:') && q.reference ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('build.households_like_yours_usually_spend', { a: q.reference.low.cur, b: words.ltr(q.reference.low.amt.toLocaleString('en-US')), c: words.ltr(q.reference.high.amt.toLocaleString('en-US')), d: String(q.reference.src).split(':')[0], e: '' })}</p> : null}
      {tiles ? (
        <div className="flex flex-col gap-2">
          {tiles.map((x) => (
            <SelectableCard key={x.label} as="action" layout="list" onClick={() => onRecord(x)}>
              <span className="flex-1 text-start text-[0.9375rem] font-medium">{x.label === 'income' ? words.t(q.id === 'income.any' ? 'rec.tile.income_first' : 'rec.tile.income') : x.label === 'lent' ? words.t('rec.tile.lent') : words.plain(x.label)}</span><ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
            </SelectableCard>
          ))}
        </div>
      ) : id === 'debts.rank' ? null : (
        <PlanQuestionField q={q} form={form} errors={errors} words={words} cur={cur} onChange={(f) => { setForm(f); setErrors([]); setReason(null) }} onTap={tapSave} />
      )}
      {reason ? <p role="alert" className="text-xs text-[var(--color-brand-red-text)]">{reason}</p> : null}
      {noneTile(q) && !rows ? (
        <SelectableCard as="action" layout="list" onClick={() => run(onNone())}>
          <span className="flex-1 text-start text-[0.9375rem] font-medium">{words.t(`none.${String(q.id).split(':')[0]}` as 'none.debts.any')}</span>
        </SelectableCard>
      ) : null}
      {id.startsWith('plausible:') ? <Button variant="ghost" size="touch" onClick={() => run(onNone())}>{words.t('build.yes_it_is_right')}</Button> : null}
      {id.startsWith('fix:') ? <Button variant="ghost" size="touch" onClick={() => run(onRemove())}>{words.t('build.leave_it_out_of_the')}</Button> : null}
      {est ? <Button variant="ghost" size="touch" onClick={() => run(onEstimate())}>{words.t('q.estimate', { a: words.money(est.minor, est.value.cur) })}</Button> : null}
      {primary}
    </div>
  )
}
