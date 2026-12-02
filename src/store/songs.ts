import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const HISTORY_LIMIT = 30

interface SongsState {
  /** Song whose melody typing plays, or null for free play. */
  currentId: string | null
  /** Played song ids, most recent first. */
  history: string[]
  setCurrent: (id: string | null) => void
}

export const useSongs = create<SongsState>()(
  persist(
    (set) => ({
      currentId: null,
      history: [],
      setCurrent: (id) =>
        set((s) => ({
          currentId: id,
          history: id ? [id, ...s.history.filter((h) => h !== id)].slice(0, HISTORY_LIMIT) : s.history,
        })),
    }),
    {
      name: 'typechord:songs',
      // Only the history survives a reload. The typing session does not, so neither does the song.
      partialize: (s) => ({ history: s.history }),
    },
  ),
)
