import { create } from 'zustand'

/** The Flow stop's beats: Flow tab, then +, the + menu, voice, and holding + for the practice run. */
export type FlowBeat = 'intro' | 'log' | 'menu' | 'voice' | 'hold'

interface TourSession {
  flowBeat: FlowBeat
  setFlowBeat: (beat: FlowBeat) => void
  /** The Accounts stop showed its example page; the empty state comes next. */
  accountsArrived: boolean
  /** "Add more": free practice inside Accounts. */
  accountsFree: boolean
  setAccounts: (patch: Partial<Pick<TourSession, 'accountsArrived' | 'accountsFree'>>) => void
  /** Accounts draws its example page instead of the real one. Owned by the Accounts stop, cleared when it unmounts. */
  accountsExample: boolean
  setAccountsExample: (on: boolean) => void
  /** Income and Subscriptions showed their example page; the empty state comes next. */
  incomeArrived: boolean
  subsArrived: boolean
  setArrived: (patch: Partial<Pick<TourSession, 'incomeArrived' | 'subsArrived'>>) => void
  /** The page drawing its example instead of the real one. Owned by its stop, cleared when it unmounts. */
  example: 'income' | 'subs' | null
  setExample: (page: 'income' | 'subs' | null) => void
  /** Savings draws its types explainer instead of the page while the user has no savings. Owned by the Savings stop. */
  savingsExplain: boolean
  setSavingsExplain: (on: boolean) => void
  /** The tour asks the visible profile menu to open by itself (Income and Subscriptions live there). */
  menuOpen: boolean
  setMenuOpen: (open: boolean) => void
  /** Bumped when the stop that opened the menu leaves it: the open menu closes. */
  menuCloses: number
  closeMenu: () => void
  /** The bottom nav's one open tab while the tour locks the rest. */
  navLock: string | null
  setNavLock: (href: string | null) => void
  /** The user paused in this session: the Pro card may show once over the app. "Explore on my own" never sets it. */
  pausedNow: boolean
  setPausedNow: (on: boolean) => void
  /** Where Resume returns to: the page the pause happened on. Null after a pause over a sheet, which resumes at the stop's first beat. */
  resumePath: string | null
  setResumePath: (path: string | null) => void
  /** The first plan's cheer is open: the finish waits, so it never covers the cheer's Undo (BO-02). Raised before the activation that reaches the finish. */
  holdFinish: boolean
  setHoldFinish: (on: boolean) => void
  /** The tour moved to another stop: what the old one remembered is dropped. A pause keeps it, so Resume returns to the same beat. */
  resetStop: () => void
}

/** What the tour is showing inside a stop. Not saved: a new session starts the stop again, a pause in this one returns to the same beat. */
export const useTourSession = create<TourSession>()((set) => ({
  flowBeat: 'intro',
  setFlowBeat: (flowBeat) => set({ flowBeat }),
  accountsArrived: false,
  accountsFree: false,
  setAccounts: (patch) => set(patch),
  accountsExample: false,
  setAccountsExample: (accountsExample) => set({ accountsExample }),
  incomeArrived: false,
  subsArrived: false,
  setArrived: (patch) => set(patch),
  example: null,
  setExample: (example) => set({ example }),
  savingsExplain: false,
  setSavingsExplain: (savingsExplain) => set({ savingsExplain }),
  menuOpen: false,
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  menuCloses: 0,
  closeMenu: () => set((s) => ({ menuOpen: false, menuCloses: s.menuCloses + 1 })),
  navLock: null,
  setNavLock: (navLock) => set({ navLock }),
  pausedNow: false,
  setPausedNow: (pausedNow) => set({ pausedNow }),
  resumePath: null,
  setResumePath: (resumePath) => set({ resumePath }),
  holdFinish: false,
  setHoldFinish: (holdFinish) => set({ holdFinish }),
  resetStop: () => set({ flowBeat: 'intro', accountsArrived: false, accountsFree: false, incomeArrived: false, subsArrived: false, resumePath: null }),
}))
