import { create } from 'zustand'

/** The Flow stop's beats: Flow tab, then +, the + menu, voice, and holding + for the practice run. */
export type FlowBeat = 'intro' | 'log' | 'menu' | 'voice' | 'hold'

interface TourSession {
  flowBeat: FlowBeat
  setFlowBeat: (beat: FlowBeat) => void
}

/** What the tour is showing inside a stop. Not saved: a new session starts the stop again, a pause in this one returns to the same beat. */
export const useTourSession = create<TourSession>()((set) => ({
  flowBeat: 'intro',
  setFlowBeat: (flowBeat) => set({ flowBeat }),
}))
