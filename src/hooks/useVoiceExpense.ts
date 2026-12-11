'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/components/auth/auth-context'
import { useT } from '@/lib/i18n'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { useMonthlyStats } from '@/hooks/useMonthlyStats'
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder'
import { transcribeAudio } from '@/lib/voice/transcribeAudio'
import { runAiCommand, type AiCommandStats } from '@/lib/ai/runAiCommand'
import { classifyVoiceIntent } from '@/lib/voice/classifyVoiceIntent'
import { needsEscalation } from '@/lib/voice/escalation'
import {
  buildAIActionHandlerContext,
  executeActionItem,
  validateActionItem,
} from '@/lib/ai/aiActionHandlers'
import type { AIResponse, AIActionItem } from '@/lib/ai/gemini'
import {
  logVoiceStage,
  runStage,
  VoiceStageError,
  type VoiceStage,
} from '@/lib/voice/voiceStages'
import { isOnline } from '@/hooks/useNetworkStatus'
import { isNative } from '@/lib/native/isNative'
import { usePendingAiJobs, savePendingMedia, deletePendingMedia } from '@/lib/store/usePendingAiJobs'
import { useBuddgyMoodWhile, useBuddgyMoodOnce } from '@/lib/ai/useBuddgyMood'
import { parseQuickAdd, type QuickAddParse } from '@/lib/buddgy/local/parseQuickAdd'
import { FIAT_CURRENCIES } from '@/lib/constants/finance'
import { localTodayISO } from '@/lib/utils/localDate'

export type VoiceState =
  | 'idle'
  | 'permission'
  | 'recording'
  | 'processing'
  | 'confirming'
  | 'answer'
  | 'clarify'
  | 'error'
  /** Offline: recording saved on-device, queued for the pending-captures chip. */
  | 'queued'
  /** Practice only: what was heard, shown and never saved. */
  | 'practice'

const TRANSCRIBE_TIMEOUT_MS = 20_000
// Extract may run two sequential model calls (tier-1 → escalate to tier-2), so it
// gets a wider budget than a single stage.
const EXTRACT_TIMEOUT_MS = 30_000
/** A practice clip ends by itself, so it stays one short sentence. */
const PRACTICE_MAX_MS = 5_000

/**
 * Turn a transcript into an AIResponse via the two-tier router:
 * heuristic pre-route → lean tier-1 extractor → escalate to the full brain only
 * when needed. The tier taken is logged on the `extract` breadcrumb.
 */
async function extractCommand(
  store: ReturnType<typeof useFinanceStore.getState>,
  stats: AiCommandStats,
  monthFilter: string,
  text: string,
  signal: AbortSignal,
): Promise<AIResponse> {
  if (classifyVoiceIntent(text) === 'complex') {
    const r = await runAiCommand({ store, stats, monthFilter, text, mode: 'voice', signal })
    logVoiceStage('extract', 'ok', 'tier=2')
    return r
  }
  const tier1 = await runAiCommand({ store, stats, monthFilter, text, mode: 'voiceExtract', signal })
  if (needsEscalation(tier1)) {
    const r = await runAiCommand({ store, stats, monthFilter, text, mode: 'voice', signal })
    logVoiceStage('extract', 'ok', 'tier=1→2')
    return r
  }
  logVoiceStage('extract', 'ok', 'tier=1')
  return tier1
}

export interface VoicePracticeResult {
  transcript: string
  parse: QuickAddParse
}

export interface UseVoiceExpenseOptions {
  /**
   * The tour's practice run: the same recording and transcription, read on the device instead of by the model, and
   * nothing is ever written (no expense, no transcript, no stored audio, no AI usage).
   */
  practice?: boolean
}

/** A practice sentence read without the model; only a plain expense counts. */
function readPractice(text: string): QuickAddParse | null {
  const { settings } = useFinanceStore.getState()
  const parse = parseQuickAdd(text, {
    baseCurrency: settings.baseCurrency,
    knownCurrencies: [...FIAT_CURRENCIES],
    paymentMethodNames: [],
    today: localTodayISO(new Date()),
    locale: settings.language === 'ar' ? 'ar' : 'en',
  })
  return parse?.tool === 'add_expense' ? parse : null
}

export interface UseVoiceCommandResult {
  state: VoiceState
  /** Parsed AI command — confirmation list, query answer, or clarification. */
  response: AIResponse | null
  /** Editable add-actions shown in the recap (mutated via updateDraftField/removeDraftAction). */
  draftActions: AIActionItem[]
  /** Per-item validation error, aligned by index with draftActions. */
  itemErrors: (string | null)[]
  transcript: string | null
  error: string | null
  /** Practice only: what was heard and how it reads. */
  practiceResult: VoicePracticeResult | null
  amplitude: number
  animTime: number
  start: () => Promise<void>
  stop: () => Promise<void>
  cancel: () => Promise<void>
  /** Edit one field of a recap item before saving. */
  updateDraftField: (index: number, key: string, value: unknown) => void
  /** Drop one item from the recap. */
  removeDraftAction: (index: number) => void
  /** Apply all recap items. Returns true when everything was saved. */
  confirm: () => boolean
  reset: () => void
  requestPermission: () => Promise<void>
  /** Hand the transcript off to the full AI chat to continue the conversation. */
  openInChat: () => void
}

/** Stores the audio on-device and enqueues a pending voice job. */
async function queueVoiceCapture(audio: Blob, mimeType: string | null): Promise<boolean> {
  try {
    const arrayBuffer = await audio.arrayBuffer()
    const bytes = new Uint8Array(arrayBuffer)
    let binary = ''
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + 8192, bytes.length)))
    }
    const { newClientId } = await import('@/lib/store/useFinanceStore')
    const id = newClientId()
    if (!(await savePendingMedia(id, btoa(binary)))) return false
    const added = usePendingAiJobs.getState().addJob({
      id,
      kind: 'voice',
      mimeType: audio.type || mimeType || 'audio/mp4',
      createdAt: new Date().toISOString(),
    })
    if (!added) void deletePendingMedia(id)
    return added
  } catch {
    return false
  }
}

export function useVoiceExpense({ practice = false }: UseVoiceExpenseOptions = {}): UseVoiceCommandResult {
  const { session } = useAuth()
  const vt = useT().voice
  const monthFilter = useSettingsStore((s) => s.monthFilter)
  const stats = useMonthlyStats()
  const statsRef = useRef<AiCommandStats>(stats)
  useEffect(() => { statsRef.current = stats }, [stats])

  const recorder = useVoiceRecorder()
  const { start: recStart, stop: recStop, cancel: recCancel, requestPermission: recRequestPermission } = recorder
  const stageFormat = useCallback(
    (stage: VoiceStage) => (message: string) => vt.errors.stepFormat(vt.stages[stage], message),
    [vt],
  )
  const abortRef = useRef<AbortController | null>(null)

  // What the pipeline is doing after the mic: processing, confirming, answering. Recording and the permission prompt belong to the recorder.
  const [pipeline, setState] = useState<VoiceState>('idle')
  const state: VoiceState = recorder.state !== 'idle' ? recorder.state : pipeline

  // Buddgy mirrors what the mic is doing. Bound declaratively so an unmount
  // mid-recording releases the mood instead of freezing the orb.
  useBuddgyMoodWhile('thinking', state === 'processing')
  useBuddgyMoodOnce('error', state === 'error')
  const [response, setResponse] = useState<AIResponse | null>(null)
  /** Editable copy of the extracted add-actions shown in the recap. */
  const [draftActions, setDraftActions] = useState<AIActionItem[]>([])
  /** Per-item validation error, aligned by index with draftActions. */
  const [itemErrors, setItemErrors] = useState<(string | null)[]>([])
  const [transcript, setTranscript] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [practiceResult, setPracticeResult] = useState<VoicePracticeResult | null>(null)
  const practiceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const stopRef = useRef<() => Promise<void>>(async () => {})
  useEffect(() => () => clearTimeout(practiceTimer.current), [])
  const reset = useCallback(() => {
    setState('idle')
    setResponse(null)
    setDraftActions([])
    setItemErrors([])
    setTranscript(null)
    setError(null)
    setPracticeResult(null)
  }, [])

  const requestPermission = useCallback(async () => {
    const denied = await recRequestPermission()
    if (denied) {
      setError(denied)
      setState('error')
    }
  }, [recRequestPermission])

  const start = useCallback(async () => {
    setError(null)
    setResponse(null)
    setTranscript(null)
    setPracticeResult(null)
    const out = await recStart()
    if (out.kind === 'error') {
      setError(out.message)
      setState('error')
    }
    if (practice && out.kind === 'recording') {
      clearTimeout(practiceTimer.current)
      practiceTimer.current = setTimeout(() => void stopRef.current(), PRACTICE_MAX_MS)
    }
  }, [recStart, practice])

  const stop = useCallback(async () => {
    clearTimeout(practiceTimer.current)
    const recording = await recStop()
    if (!recording) return
    setState('processing')

    const abort = new AbortController()
    abortRef.current = abort

    // Each stage owns and clears its own timer, so a resolved stage's timeout can
    // never fire mid-next-stage and abort it (which would strand the UI).
    const withTimeout = <T,>(p: Promise<T>, ms: number, stage: VoiceStage, msg: string): Promise<T> => {
      let handle: ReturnType<typeof setTimeout> | undefined
      const timeout = new Promise<T>((_, reject) => {
        handle = setTimeout(() => {
          abort.abort()
          reject(new VoiceStageError(stage, msg))
        }, ms)
      })
      return Promise.race([p, timeout]).finally(() => clearTimeout(handle))
    }

    try {
      const { audio, inlineText, mimeType } = recording
      let text = inlineText?.trim() ?? ''

      if (practice) {
        if (!text && audio && !isOnline()) throw new VoiceStageError('transcribe', vt.errors.offline)
        if (!text && audio) {
          text = await runStage('transcribe', vt.errors.serverUnreachable, () =>
            withTimeout(
              transcribeAudio({ audio, mimeType, signal: abort.signal, accessToken: session?.access_token, errors: { tooLarge: vt.errors.tooLarge, transcriptionFailed: vt.errors.transcriptionFailed }, practice: true }),
              TRANSCRIBE_TIMEOUT_MS,
              'transcribe',
              vt.errors.transcribeSlow,
            ),
            stageFormat('transcribe'),
          )
        }
        const parse = text ? readPractice(text) : null
        if (!parse) throw new VoiceStageError('transcribe', vt.errors.noCatch)
        setPracticeResult({ transcript: text, parse })
        setState('practice')
        return
      }

      // Offline capture-now-process-later (native): keep the recording on
      // device and queue it — the PendingCapturesChip replays it through
      // transcription once the network returns. Web offline falls through to
      // the normal transcribe error (no queue).
      if (!text && audio && isNative() && !isOnline()) {
        const saved = await queueVoiceCapture(audio, mimeType)
        if (saved) {
          logVoiceStage('transcribe', 'ok', 'queued_offline')
          setState('queued')
          return
        }
      }

      // Web offline (no capture queue): fail fast with an honest message
      // instead of a 20s timeout ending in "couldn't reach the server".
      if (!text && audio && !isNative() && !isOnline()) {
        throw new VoiceStageError(
          'transcribe',
          vt.errors.offline,
        )
      }

      if (!text && audio) {
        text = await runStage('transcribe', vt.errors.serverUnreachable, () =>
          withTimeout(
            transcribeAudio({ audio, mimeType, signal: abort.signal, accessToken: session?.access_token, errors: { tooLarge: vt.errors.tooLarge, transcriptionFailed: vt.errors.transcriptionFailed } }),
            TRANSCRIBE_TIMEOUT_MS,
            'transcribe',
            vt.errors.transcribeSlow,
          ),
          stageFormat('transcribe'),
        )
      }

      if (!text) throw new VoiceStageError('transcribe', vt.errors.noCatch)
      setTranscript(text)

      const store = useFinanceStore.getState()
      const aiResponse = await runStage('extract', vt.errors.assistantNoReply, () =>
        withTimeout(
          extractCommand(store, statsRef.current, monthFilter, text, abort.signal),
          EXTRACT_TIMEOUT_MS,
          'extract',
          vt.errors.extractSlow,
        ),
        stageFormat('extract'),
      )

      setResponse(aiResponse)
      const writeActions = aiResponse.actions.filter(
        (a) => a.action !== 'query' && a.action !== 'unclear' && a.action !== 'escalate',
      )
      const needsClarify =
        !!aiResponse.clarificationNeeded || aiResponse.actions.some((a) => a.action === 'unclear')

      if (writeActions.length > 0) {
        // Seed an editable, deep-cloned draft the recap can mutate per item.
        setDraftActions(writeActions.map((a) => ({ action: a.action, data: { ...a.data } })))
        setItemErrors([])
        setState('confirming')
      } else if (needsClarify) {
        setState('clarify')
      } else {
        setState('answer')
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return
      const msg = e instanceof VoiceStageError ? e.userMessage : e instanceof Error ? e.message : vt.errors.saveFallback
      setError(msg)
      setState('error')
    } finally {
      abortRef.current = null
    }
  }, [monthFilter, recStop, session, vt, stageFormat, practice])
  useEffect(() => { stopRef.current = stop }, [stop])

  const cancel = useCallback(async () => {
    clearTimeout(practiceTimer.current)
    abortRef.current?.abort()
    abortRef.current = null
    await recCancel()
    reset()
  }, [reset, recCancel])

  const updateDraftField = useCallback((index: number, key: string, value: unknown) => {
    setDraftActions((prev) =>
      prev.map((a, i) => (i === index ? { action: a.action, data: { ...a.data, [key]: value } } : a)),
    )
    // Clear this row's error as the user edits it.
    setItemErrors((prev) => (prev.length ? prev.map((e, i) => (i === index ? null : e)) : prev))
  }, [])

  const removeDraftAction = useCallback((index: number) => {
    setDraftActions((prev) => prev.filter((_, i) => i !== index))
    setItemErrors((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const confirm = useCallback((): boolean => {
    if (practice || draftActions.length === 0) return false
    const store = useFinanceStore.getState()
    const ctx = buildAIActionHandlerContext(store)

    // Validate every item; on any failure stay in the recap with per-item errors
    // so the user can fix or remove just the offending row (no full-recap wipe).
    const errs = draftActions.map(({ action, data }) =>
      validateActionItem(ctx, action, data as Record<string, unknown>),
    )
    if (errs.some(Boolean)) {
      logVoiceStage('validate', 'fail', errs.filter(Boolean).join(' | '))
      setItemErrors(errs)
      return false
    }
    logVoiceStage('validate', 'ok', `items=${draftActions.length}`)

    try {
      for (const { action, data } of draftActions) {
        executeActionItem(ctx, action, data as Record<string, unknown>)
      }
      logVoiceStage('apply', 'ok', `items=${draftActions.length}`)
    } catch (e) {
      const msg = e instanceof Error ? e.message : vt.errors.saveFallback
      logVoiceStage('apply', 'fail', msg)
      setError(vt.errors.stepFormat(vt.stages.apply, msg))
      setState('error')
      return false
    }
    reset()
    return true
  }, [draftActions, reset, vt, practice])

  const openInChat = useCallback(() => {
    const text = transcript
    reset()
    if (text && !practice) useSettingsStore.getState().openAiChatWithSeed(text)
  }, [transcript, reset, practice])

  return {
    state,
    response,
    draftActions,
    itemErrors,
    transcript,
    error,
    practiceResult,
    amplitude: recorder.amplitude,
    animTime: recorder.animTime,
    start,
    stop,
    cancel,
    updateDraftField,
    removeDraftAction,
    confirm,
    reset,
    requestPermission,
    openInChat,
  }
}
