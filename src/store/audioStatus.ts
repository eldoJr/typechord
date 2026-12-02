import { create } from 'zustand'

/** idle: audio not started yet. loading: piano samples downloading. ready: everything can play. */
export type SampleStatus = 'idle' | 'loading' | 'ready' | 'error'

export const useAudioStatus = create<{ samples: SampleStatus }>(() => ({ samples: 'idle' }))
