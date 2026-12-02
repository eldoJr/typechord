import { create } from 'zustand'
import { generateWords, repeatTo } from '../typing/words'

/** Live WPM looks at the last 10 seconds of correct keystrokes. */
const WPM_WINDOW_MS = 10_000
const REFILL_THRESHOLD = 20

/** Timestamps of recent correct keystrokes. Not in the store: nothing renders from it. */
let stamps: number[] = []

function liveWpm(startedAt: number | null, now: number): number {
  if (startedAt === null) return 0
  stamps = stamps.filter((t) => now - t <= WPM_WINDOW_MS)
  // A floor on the span avoids huge numbers from the first few keys.
  const seconds = Math.max(1.5, Math.min(WPM_WINDOW_MS, now - startedAt) / 1000)
  return Math.round(stamps.length / 5 / (seconds / 60))
}

export interface TypeResult {
  correct: boolean
  wpm: number
}

export interface SubmitResult {
  perfect: boolean
  /** Index of the word that was just finished. */
  wordIndex: number
  wpm: number
}

interface TypingState {
  /** Words from the user's own text, or null for random words. */
  customWords: string[] | null
  words: string[]
  /** What was typed for each finished word. */
  typedWords: string[]
  wordIndex: number
  /** What has been typed for the current word. */
  typed: string
  startedAt: number | null
  keystrokes: number
  correctKeystrokes: number
  streak: number
  bestStreak: number
  wpm: number

  /** Returns null when the word is already full. */
  type: (char: string) => TypeResult | null
  backspace: () => void
  /** Returns null while the current word is unfinished. */
  submitWord: () => SubmitResult | null
  /** Recomputes WPM so it decays when typing stops. */
  tick: () => void
  reset: () => void
  /** Switches to the user's own text (or back to random words with null) and restarts. */
  setCustomWords: (words: string[] | null) => void
}

const moreWords = (custom: string[] | null, count: number) =>
  custom ? repeatTo(custom, count) : generateWords(count)

const initial = (custom: string[] | null) => ({
  words: moreWords(custom, 60),
  typedWords: [] as string[],
  wordIndex: 0,
  typed: '',
  startedAt: null as number | null,
  keystrokes: 0,
  correctKeystrokes: 0,
  streak: 0,
  bestStreak: 0,
  wpm: 0,
})

export const useTyping = create<TypingState>((set, get) => ({
  customWords: null,
  ...initial(null),

  type: (char) => {
    const s = get()
    const word = s.words[s.wordIndex]
    if (s.typed.length >= word.length) return null

    const now = performance.now()
    const typedChar = char.toLowerCase()
    const correct = typedChar === word[s.typed.length]
    const startedAt = s.startedAt ?? now
    if (correct) stamps.push(now)

    const streak = correct ? s.streak + 1 : 0
    const wpm = liveWpm(startedAt, now)
    set({
      typed: s.typed + typedChar,
      startedAt,
      keystrokes: s.keystrokes + 1,
      correctKeystrokes: s.correctKeystrokes + (correct ? 1 : 0),
      streak,
      bestStreak: Math.max(s.bestStreak, streak),
      wpm,
    })
    return { correct, wpm }
  },

  backspace: () => {
    const { typed } = get()
    if (typed) set({ typed: typed.slice(0, -1) })
  },

  submitWord: () => {
    const s = get()
    const word = s.words[s.wordIndex]
    if (s.typed.length < word.length) return null

    const words =
      s.wordIndex + 1 > s.words.length - REFILL_THRESHOLD
        ? [...s.words, ...moreWords(s.customWords, 40)]
        : s.words
    set({
      words,
      typedWords: [...s.typedWords, s.typed],
      wordIndex: s.wordIndex + 1,
      typed: '',
    })
    return { perfect: s.typed === word, wordIndex: s.wordIndex, wpm: s.wpm }
  },

  tick: () => {
    const { startedAt, wpm } = get()
    const next = liveWpm(startedAt, performance.now())
    if (next !== wpm) set({ wpm: next })
  },

  reset: () => {
    stamps = []
    set(initial(get().customWords))
  },

  setCustomWords: (customWords) => {
    stamps = []
    set({ customWords, ...initial(customWords) })
  },
}))
