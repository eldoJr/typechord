import { create } from 'zustand'

interface PianoState {
  /** Note name -> number of sources currently holding it (pointer, typing, ...). */
  pressed: Record<string, number>
  press: (note: string) => void
  release: (note: string) => void
}

/** Visual state of the piano. The audio engine writes here, keys read from it. */
export const usePiano = create<PianoState>((set) => ({
  pressed: {},
  press: (note) =>
    set((s) => ({ pressed: { ...s.pressed, [note]: (s.pressed[note] ?? 0) + 1 } })),
  release: (note) =>
    set((s) => {
      const count = (s.pressed[note] ?? 0) - 1
      const pressed = { ...s.pressed }
      if (count <= 0) delete pressed[note]
      else pressed[note] = count
      return { pressed }
    }),
}))
