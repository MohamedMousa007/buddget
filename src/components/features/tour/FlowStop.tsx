'use client'

import { useEffect, useRef } from 'react'
import { VoiceRecordOverlay } from '@/components/voice/VoiceRecordOverlay'
import { useVoiceExpense } from '@/hooks/useVoiceExpense'
import { useVoiceHoldGesture } from '@/hooks/useVoiceHoldGesture'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { withNativeFlow } from '@/lib/native/appLockPolicy'
import { getMicPermissionStatus, requestMicPermission } from '@/lib/native/voiceRecorder'
import { nextTourStop, pauseTour } from '@/lib/onboarding/tour'
import { useTourSession, type FlowBeat } from '@/lib/onboarding/tourSession'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { holeBox } from './geometry'
import { TourBubble } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { useDesktop } from './useDesktop'
import { useTourLayout } from './useTourLayout'

const TARGET: Record<FlowBeat, string | null> = { intro: 'flow', log: 'fab', menu: null, voice: 'fab', hold: 'fab' }
/** The ring sits further out on +, so the teal button still reads as highlighted. */
const PAD: Record<FlowBeat, number> = { intro: 6, log: 12, menu: 6, voice: 12, hold: 12 }
const HOLD_MS = 600

/**
 * The Flow stop: the Flow tab, the + button and its menu, then a voice practice run on +. The practice has its own
 * recorder in practice mode, held from a catcher laid over +, so the app's real voice capture never runs here.
 */
export function FlowStop() {
  const copy = useTourCopy()
  const beat = useTourSession((s) => s.flowBeat)
  const setBeat = useTourSession((s) => s.setFlowBeat)
  const modal = useSettingsStore((s) => s.activeModal)
  const desktop = useDesktop()
  const voice = useVoiceExpense({ practice: true })
  const busy = voice.state !== 'idle'
  const layout = useTourLayout(TARGET[beat])
  const hole = layout?.target ? holeBox(layout.target, PAD[beat], layout.vw, layout.vh) : null

  const leave = () => {
    setBeat('intro')
    nextTourStop()
  }

  const menuOpened = useRef(false)
  useEffect(() => {
    if (modal === 'quickAdd') {
      menuOpened.current = true
      if (beat === 'log') setBeat('menu')
      return
    }
    if (beat !== 'menu' || !menuOpened.current) return
    menuOpened.current = false
    // Closing the menu carries on to voice; a tile opened from it is the user's own move, so the tour waits there.
    if (modal === null) setBeat('voice')
    else pauseTour()
  }, [beat, modal, setBeat])

  const tryVoice = async () => {
    if (getMicPermissionStatus() !== 'granted') {
      const status = await withNativeFlow(() => requestMicPermission()).catch(() => 'denied' as const)
      if (status !== 'granted') return leave()
    }
    setBeat('hold')
  }

  const trashRef = useRef<HTMLDivElement>(null)
  const { handlers, posX, posY, nearTrash } = useVoiceHoldGesture({
    trashRef,
    holdMs: HOLD_MS,
    onTap: () => {},
    onHoldStart: () => void voice.start(),
    onHoldEnd: () => void voice.stop(),
    onHoldCancel: () => void voice.cancel(),
  })

  const bubble = (() => {
    if (voice.state === 'practice') return { title: copy.practice.said }
    if (busy) return null
    if (beat === 'intro') return { title: copy.flowIntro.title, text: copy.flowIntro.text, primary: { label: copy.next, onClick: () => setBeat('log') } }
    if (beat === 'log') {
      return {
        title: copy.flowLog.title,
        text: copy.flowLog.text,
        primary: { label: copy.flowLog.showMe, onClick: () => useSettingsStore.getState().setActiveModal('quickAdd') },
        ghost: { label: copy.later, onClick: leave },
      }
    }
    if (beat === 'menu') {
      // Next closes the menu; the effect above carries on to voice.
      return modal === 'quickAdd'
        ? { title: copy.flowMenu.title, text: copy.flowMenu.text, primary: { label: copy.next, onClick: () => useSettingsStore.getState().setActiveModal(null) } }
        : null
    }
    if (beat === 'voice' && desktop) {
      return { title: copy.flowDesktop.title, text: copy.flowDesktop.text, primary: { label: copy.next, onClick: leave } }
    }
    if (beat === 'voice') {
      return {
        title: copy.flowVoice.title,
        text: copy.flowVoice.text,
        primary: { label: copy.flowVoice.tryIt, onClick: () => void tryVoice() },
        ghost: { label: copy.later, onClick: leave },
      }
    }
    return { title: copy.flowVoice.title, ghost: { label: copy.later, onClick: leave } }
  })()

  const fab = beat === 'hold' ? layout?.target : null

  return (
    <>
      {bubble && layout ? (
        <>
          {voice.state === 'practice' ? null : <TourSpotlight hole={hole} sheetOpen={layout.sheetOpen} />}
          <TourBubble {...bubble} hole={voice.state === 'practice' ? null : hole} sheetTop={layout.sheetTop} vh={layout.vh} />
        </>
      ) : null}
      {fab ? (
        <button
          type="button"
          data-raw-button-ok="an invisible hold target laid over the + button for the voice practice"
          aria-label={copy.flowVoice.title}
          className="tour-catch fixed touch-none select-none rounded-full"
          style={{ left: fab.left, top: fab.top, width: fab.width, height: fab.height }}
          {...handlers}
        />
      ) : null}
      <VoiceRecordOverlay
        state={voice.state}
        amplitude={voice.amplitude}
        animTime={voice.animTime}
        response={voice.response}
        draftActions={voice.draftActions}
        itemErrors={voice.itemErrors}
        transcript={voice.transcript}
        error={voice.error}
        posX={posX}
        posY={posY}
        nearTrash={nearTrash}
        trashRef={trashRef}
        onCancel={() => void voice.cancel()}
        onConfirm={() => {}}
        onUpdateField={voice.updateDraftField}
        onRemove={voice.removeDraftAction}
        onRedo={voice.reset}
        onClose={voice.reset}
        onOpenChat={voice.reset}
        practice={{ result: voice.practiceResult, onTryAgain: voice.reset, onDone: () => { voice.reset(); leave() } }}
      />
    </>
  )
}
