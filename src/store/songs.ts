import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Layers, Summary } from '../audio/quality'

const HISTORY_LIMIT = 30

/**
 * demo: the app types the song and plays it.
 * playalong: you type, each correct letter plays the next note.
 * practice: like play along, but a wrong letter or piano key stops you until you get it right.
 */
export type SongMode = 'demo' | 'playalong' | 'practice'

/** ready: song chosen, mode picker shown. playing / paused: in progress. finished: results shown. */
export type SongStatus = 'ready' | 'playing' | 'paused' | 'finished'

interface SongsState {
  /** The selected song, or null for free play. */
  currentId: string | null
  mode: SongMode
  status: SongStatus
  /** Index of the next melody note to play. */
  melodyStep: number
  /** Total notes played this run, for progress (the melody may loop). */
  notesPlayed: number
  /** Note count of one run of the song text, for progress. */
  totalNotes: number
  startedAt: number | null
  finishedAt: number | null
  /** How well the player is typing right now, 0 to 100. */
  quality: number
  /** Which extra layers of the arrangement are playing. */
  layers: Layers
  /** Set when a run finishes. */
  summary: Summary | null
  /** Name of the chord the backing harmony is on, such as "G" or "Am". */
  harmony: string | null
  /** Played song ids, most recent first. */
  history: string[]

  setMode: (mode: SongMode) => void
  patch: (patch: Partial<Omit<SongsState, 'history'>>) => void
  addHistory: (id: string) => void
}

export const useSongs = create<SongsState>()(
  persist(
    (set) => ({
      currentId: null,
      mode: 'playalong',
      status: 'ready',
      melodyStep: 0,
      notesPlayed: 0,
      totalNotes: 0,
      startedAt: null,
      finishedAt: null,
      quality: 100,
      layers: { bass: false, drums: false },
      summary: null,
      harmony: null,
      history: [],
      setMode: (mode) => set({ mode }),
      patch: (patch) => set(patch),
      addHistory: (id) => set((s) => ({ history: [id, ...s.history.filter((h) => h !== id)].slice(0, HISTORY_LIMIT) })),
    }),
    {
      name: 'typechord:songs',
      // History and the preferred mode survive a reload. The session itself does not.
      partialize: (s) => ({ history: s.history, mode: s.mode }),
    },
  ),
)
