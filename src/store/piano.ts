import { create } from 'zustand'

interface PianoState {
  /** Note name -> number of sources currently holding it (pointer, typing, ...). */
  pressed: Record<string, number>
  /** The key to play next, marked on the piano (song Play Along and Practice). */
  hint: string | null
  /** A key just pressed by mistake, flashed red for a moment. */
  wrong: string | null
  press: (note: string) => void
  release: (note: string) => void
  setHint: (note: string | null) => void
  flashWrong: (note: string) => void
}

let wrongTimer = 0

/** Visual state of the piano. The audio engine writes here, keys read from it. */
export const usePiano = create<PianoState>((set) => ({
  pressed: {},
  hint: null,
  wrong: null,
  press: (note) => set((s) => ({ pressed: { ...s.pressed, [note]: (s.pressed[note] ?? 0) + 1 } })),
  release: (note) =>
    set((s) => {
      const count = (s.pressed[note] ?? 0) - 1
      const pressed = { ...s.pressed }
      if (count <= 0) delete pressed[note]
      else pressed[note] = count
      return { pressed }
    }),
  setHint: (hint) => set((s) => (s.hint === hint ? s : { hint })),
  flashWrong: (wrong) => {
    window.clearTimeout(wrongTimer)
    set({ wrong })
    wrongTimer = window.setTimeout(() => set({ wrong: null }), 350)
  },
}))
