/**
 * Performance quality: how well the player is typing, as a 0 to 100 score,
 * and what that does to the music. Pure functions and plain data, no audio or
 * React, so it can be tested on its own.
 *
 * Three signals feed the score over a short rolling window of keystrokes:
 *   accuracy     share of the window that was the right key
 *   consistency  how even the gaps between correct keys are
 *   speed        pace against a target, taken from the same gaps
 * A separate momentum counter (a streak that a mistake halves instead of
 * zeroing) decides which layers of the arrangement are playing.
 */

/** Keystrokes the score looks back over. Short, so a recovery is heard quickly. */
export const WINDOW = 10
/** Below this many keystrokes the score is not judged on rhythm and speed yet. */
const WARMUP = 4
/** Pace that counts as full speed, in words per minute (5 letters each). */
export const TARGET_WPM = 35
/** A gap longer than this is a pause, not uneven rhythm. */
const PAUSE_MS = 1500
/** Gap spread (stdev / mean) at which consistency reaches zero. */
const MAX_SPREAD = 0.6

const WEIGHTS = { accuracy: 0.5, consistency: 0.3, speed: 0.2 }

export interface Keystroke {
  correct: boolean
  /** Milliseconds since the previous keystroke, or null for the first one. */
  gap: number | null
  /**
   * This key is the first after a Space. The gap before it is the natural
   * pause between words, so it says nothing about rhythm.
   */
  afterSpace?: boolean
}

export interface Quality {
  /** 0 to 100. */
  score: number
  accuracy: number
  consistency: number
  speed: number
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

/** Scores a window of keystrokes. An empty window is a perfect start. */
export function scoreWindow(window: readonly Keystroke[]): Quality {
  if (window.length === 0) return { score: 100, accuracy: 1, consistency: 1, speed: 1 }

  const accuracy = window.filter((k) => k.correct).length / window.length

  // Rhythm and speed only from gaps between correct keys, without pauses.
  const gaps = window.flatMap((k) =>
    k.correct && !k.afterSpace && k.gap !== null && k.gap <= PAUSE_MS ? [k.gap] : [],
  )
  let consistency = 1
  let speed = 1
  if (window.length >= WARMUP && gaps.length >= 2) {
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
    const variance = gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length
    consistency = 1 - clamp(Math.sqrt(variance) / mean / MAX_SPREAD)
    // One word is five letters, so a steady gap of g ms is 12000 / g WPM.
    speed = clamp(12_000 / mean / TARGET_WPM)
  } else if (window.length >= WARMUP) {
    // Enough keys but no usable gaps: the player is stopping and starting.
    consistency = 0
    speed = 0
  }

  // Squared, so a few wrong keys already sound sloppy: half right is a quarter of the credit.
  const score =
    100 * (WEIGHTS.accuracy * accuracy ** 2 + WEIGHTS.consistency * consistency + WEIGHTS.speed * speed)
  return { score: Math.round(score), accuracy, consistency, speed }
}

// ---------- Layers ----------

export interface Layers {
  /** Bass note under each chord change. */
  bass: boolean
  /** A soft kick on the beat. */
  drums: boolean
}

/** Momentum needed for each layer to join in. */
export const BASS_AT = 12
export const DRUMS_AT = 24

export function layersFor(momentum: number): Layers {
  return { bass: momentum >= BASS_AT, drums: momentum >= DRUMS_AT }
}

/** After a mistake the arrangement loses its top layer, not everything. */
export function afterMistake(momentum: number): number {
  // Drums drop out, bass stays.
  if (momentum >= DRUMS_AT) return BASS_AT
  // Bass drops out.
  if (momentum >= BASS_AT) return Math.floor(BASS_AT / 2)
  return Math.floor(momentum / 2)
}

// ---------- Effect on the melody ----------

export interface Degrade {
  /** Multiplies note velocity. */
  velocity: number
  /** Multiplies how long the note is held. */
  length: number
  /** Pitch error in cents, signed. */
  cents: number
  /** The note is dropped (it still advances the song). */
  muted: boolean
  /** Pad level, 0 to 1. */
  pad: number
}

/** Largest pitch error, in cents, at a score of zero. Under about 10 is hard to hear. */
const MAX_CENTS = 60

/** At or above this score the melody is played clean. */
export const CLEAN_AT = 85

/**
 * How a score changes one melody note. `random` returns [0, 1), injected so
 * tests are repeatable. Smooth in the score: a little worse is a little less
 * polished, and only the bottom of the range drops notes.
 */
export function degrade(score: number, random: () => number = Math.random): Degrade {
  const q = clamp(score / 100)
  // 0 at the clean threshold, 1 at a score of zero.
  const bad = clamp((CLEAN_AT - score) / CLEAN_AT)
  const sign = random() < 0.5 ? -1 : 1
  return {
    velocity: 0.55 + 0.45 * q,
    length: 0.4 + 0.6 * clamp(q * 1.25),
    cents: sign * MAX_CENTS * bad ** 1.5 * (0.4 + 0.6 * random()),
    muted: score < 30 && random() < ((30 - score) / 30) * 0.35,
    pad: 0.35 + 0.65 * q,
  }
}

// ---------- Run summary ----------

export interface Summary {
  /** Mean score over the run, 0 to 100. */
  average: number
  /** Share of keystrokes played with the full arrangement and a clean melody, 0 to 1. */
  full: number
}

export interface Totals {
  keys: number
  scoreSum: number
  fullKeys: number
}

export const newTotals = (): Totals => ({ keys: 0, scoreSum: 0, fullKeys: 0 })

export function addToTotals(t: Totals, score: number, layers: Layers): Totals {
  const full = layers.drums && score >= CLEAN_AT
  return { keys: t.keys + 1, scoreSum: t.scoreSum + score, fullKeys: t.fullKeys + (full ? 1 : 0) }
}

export function summarize(t: Totals): Summary {
  if (t.keys === 0) return { average: 100, full: 0 }
  return { average: Math.round(t.scoreSum / t.keys), full: t.fullKeys / t.keys }
}

/** A perfect performance: clean on average and almost no wrong keys. */
export const PERFECT_AVERAGE = 90
export const PERFECT_ACCURACY = 0.97

export const isPerfect = (summary: Summary, accuracy: number) =>
  summary.average >= PERFECT_AVERAGE && accuracy >= PERFECT_ACCURACY

// ---------- Running state ----------

export interface Tracker {
  window: Keystroke[]
  momentum: number
  last: number | null
  /** The previous key was a Space. */
  spaced: boolean
}

export const newTracker = (): Tracker => ({ window: [], momentum: 0, last: null, spaced: false })

/** Adds a keystroke at time `now` (ms) and returns the new tracker and score. */
export function record(
  t: Tracker,
  correct: boolean,
  now: number,
  space = false,
): { tracker: Tracker; quality: Quality } {
  const gap = t.last === null ? null : now - t.last
  const window = [...t.window, { correct, gap, afterSpace: t.spaced }].slice(-WINDOW)
  const momentum = correct ? t.momentum + 1 : afterMistake(t.momentum)
  const tracker = { window, momentum, last: now, spaced: space }
  return { tracker, quality: scoreWindow(window) }
}
