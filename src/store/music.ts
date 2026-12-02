import { create } from 'zustand'
import { PROGRESSION, type Chord } from '../music/theory'

interface MusicState {
  chord: Chord
  setChord: (chord: Chord) => void
}

/** The chord currently driving the UI color. */
export const useMusic = create<MusicState>((set) => ({
  chord: PROGRESSION[0],
  setChord: (chord) => set({ chord }),
}))
