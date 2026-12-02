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
  /** Strict mode: the wrong letter was refused and not added. */
  rejected: boolean
  wpm: number
}

export interface SessionOptions {
  /** Exactly these words, no refills: the session ends after the last one. */
  finite?: boolean
  /** A wrong letter is refused, so the user must type the right one to go on. */
  strict?: boolean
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
  finite: boolean
  strict: boolean
  /** Goes up on every refused letter, so the view can replay its shake. */
  rejectCount: number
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
  setCustomWords: (words: string[] | null, options?: SessionOptions) => void
  /** Counts a wrong input that is not a letter (a wrong piano key in strict mode). */
  reject: () => void
  /**
   * A wrong key where the space belongs (Play Along). It counts as a mistake and
   * marks the word as flawed; the caller then finishes the word.
   */
  miss: () => void
}

const moreWords = (custom: string[] | null, count: number) => (custom ? repeatTo(custom, count) : generateWords(count))

const initial = (custom: string[] | null, finite = false) => ({
  words: finite && custom ? [...custom] : moreWords(custom, 60),
  typedWords: [] as string[],
  wordIndex: 0,
  typed: '',
  startedAt: null as number | null,
  keystrokes: 0,
  correctKeystrokes: 0,
  streak: 0,
  bestStreak: 0,
  wpm: 0,
  rejectCount: 0,
})

export const useTyping = create<TypingState>((set, get) => ({
  customWords: null,
  finite: false,
  strict: false,
  ...initial(null),

  type: (char) => {
    const s = get()
    const word = s.words[s.wordIndex]
    if (word === undefined || s.typed.length >= word.length) return null

    const now = performance.now()
    const typedChar = char.toLowerCase()
    const correct = typedChar === word[s.typed.length]
    const startedAt = s.startedAt ?? now
    if (correct) stamps.push(now)

    const streak = correct ? s.streak + 1 : 0
    const wpm = liveWpm(startedAt, now)
    const rejected = s.strict && !correct
    set({
      typed: rejected ? s.typed : s.typed + typedChar,
      rejectCount: s.rejectCount + (rejected ? 1 : 0),
      startedAt,
      keystrokes: s.keystrokes + 1,
      correctKeystrokes: s.correctKeystrokes + (correct ? 1 : 0),
      streak,
      bestStreak: Math.max(s.bestStreak, streak),
      wpm,
    })
    return { correct, rejected, wpm }
  },

  reject: () => {
    const s = get()
    set({
      keystrokes: s.keystrokes + 1,
      streak: 0,
      rejectCount: s.rejectCount + 1,
      startedAt: s.startedAt ?? performance.now(),
    })
  },

  miss: () => {
    const s = get()
    set({ typed: `${s.typed} `, keystrokes: s.keystrokes + 1, streak: 0, startedAt: s.startedAt ?? performance.now() })
  },
  backspace: () => {
    const { typed } = get()
    if (typed) set({ typed: typed.slice(0, -1) })
  },

  submitWord: () => {
    const s = get()
    const word = s.words[s.wordIndex]
    if (word === undefined || s.typed.length < word.length) return null

    const words =
      !s.finite && s.wordIndex + 1 > s.words.length - REFILL_THRESHOLD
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
    const { customWords, finite } = get()
    set(initial(customWords, finite))
  },

  setCustomWords: (customWords, { finite = false, strict = false } = {}) => {
    stamps = []
    set({ customWords, finite, strict, ...initial(customWords, finite) })
  },
}))
