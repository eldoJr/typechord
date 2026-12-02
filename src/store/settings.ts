import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { InstrumentId } from '../audio/instruments'

export type PadSound = 'strings' | 'synth'
export type LabelMode = 'c' | 'all' | 'none'
/** How many octaves the piano shows. Auto picks by screen width. */
export type OctaveSetting = 'auto' | 2 | 3 | 5

interface Preferences {
  instrument: InstrumentId
  labels: LabelMode
  octaves: OctaveSetting
  /** 0 to 1. */
  volume: number
  muted: boolean
  /** Sustain pedal: notes ring on after the key is released. */
  sustain: boolean
  /** Quiet low note on a wrong key. */
  mistakeSound: boolean
  /** Chord strummed when a word is finished. */
  wordChords: boolean
  /** Warm pad sustaining the harmony behind songs. */
  backingPad: boolean
  /** What plays the pad: the sampled string section or the synth. */
  padSound: PadSound
  /** Concert-hall reverb on the instruments. */
  hall: boolean
}

const DEFAULTS: Preferences = {
  instrument: 'piano',
  labels: 'c',
  octaves: 'auto',
  volume: 0.8,
  muted: false,
  sustain: true,
  mistakeSound: true,
  wordChords: true,
  backingPad: true,
  padSound: 'strings',
  hall: true,
}

interface SettingsState extends Preferences {
  set: (patch: Partial<Preferences>) => void
  setInstrument: (instrument: InstrumentId) => void
  setLabels: (labels: LabelMode) => void
  setVolume: (volume: number) => void
  toggleMuted: () => void
  reset: () => void
}

/** User preferences, kept in localStorage. */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (patch) => set(patch),
      setInstrument: (instrument) => set({ instrument }),
      setLabels: (labels) => set({ labels }),
      // Moving the slider also un-mutes, as most players do.
      setVolume: (volume) => set({ volume, muted: false }),
      toggleMuted: () => set((s) => ({ muted: !s.muted })),
      reset: () => set(DEFAULTS),
    }),
    { name: 'typechord:settings' },
  ),
)
