import { create } from 'zustand'

/** intro: splash visible. leaving: splash is closing. ready: app only. */
export type Phase = 'intro' | 'leaving' | 'ready'

interface AppState {
  phase: Phase
  motionPaused: boolean
  setPhase: (phase: Phase) => void
  toggleMotion: () => void
}

export const useApp = create<AppState>((set) => ({
  phase: 'intro',
  motionPaused: false,
  setPhase: (phase) => set({ phase }),
  toggleMotion: () =>
    set((s) => {
      const motionPaused = !s.motionPaused
      document.documentElement.dataset.motion = motionPaused ? 'paused' : 'running'
      return { motionPaused }
    }),
}))
