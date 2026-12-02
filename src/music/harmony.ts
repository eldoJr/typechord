/**
 * Harmony for the background pad. The songs only store melodies, so this
 * finds each song's key and picks a fitting chord for every few melody notes.
 */

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** Melody notes per chord. About one bar of a simple tune. */
export const NOTES_PER_CHORD = 4

export interface Chord {
  /** Pitch class of the root, 0 = C. */
  root: number
  minor: boolean
}

function midi(note: string): number {
  const match = /^([A-G])(#?)(\d)$/.exec(note)
  if (!match) return 60
  return (Number(match[3]) + 1) * 12 + STEPS[match[1]] + (match[2] ? 1 : 0)
}

const nameOf = (m: number) => `${NAMES[m % 12]}${Math.floor(m / 12) - 1}`
/** The note a number of semitones up (or down, if negative). */
export const transpose = (note: string, semitones: number) => nameOf(midi(note) + semitones)

// Krumhansl-Kessler key profiles: how strongly each scale degree implies a key.
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]

function correlate(a: number[], b: number[]): number {
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
  const ma = mean(a)
  const mb = mean(b)
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < 12; i++) {
    num += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return da && db ? num / Math.sqrt(da * db) : 0
}

/**
 * The key that best fits the melody's notes. Tunes nearly always end on their
 * home note, so the last note weighs a lot; the first a little.
 */
export function detectKey(melody: string[]): Chord {
  const counts = new Array(12).fill(0)
  melody.forEach((n, i) => {
    counts[midi(n) % 12] += i === melody.length - 1 ? Math.max(4, melody.length / 6) : i === 0 ? 1.5 : 1
  })
  let best: Chord = { root: 0, minor: false }
  let bestScore = -Infinity
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const minor of [false, true]) {
      const profile = minor ? MINOR_PROFILE : MAJOR_PROFILE
      const rotated = profile.map((_, i) => profile[(i - tonic + 12) % 12])
      const score = correlate(counts, rotated)
      if (score > bestScore) {
        bestScore = score
        best = { root: tonic, minor }
      }
    }
  }
  return best
}

/** Chords that belong to the key, most common first. Minor keys use a major V, as in most tunes. */
function diatonicChords(key: Chord): Chord[] {
  const degrees: [number, boolean][] = key.minor
    ? [
        [0, true],
        [5, true],
        [7, false],
        [8, false],
        [3, false],
        [10, false],
      ]
    : [
        [0, false],
        [5, false],
        [7, false],
        [9, true],
        [2, true],
        [4, true],
      ]
  return degrees.map(([step, minor]) => ({ root: (key.root + step) % 12, minor }))
}

const tones = (c: Chord) => [c.root, (c.root + (c.minor ? 3 : 4)) % 12, (c.root + 7) % 12]

/**
 * One chord per NOTES_PER_CHORD melody notes. Each chord is the key's chord
 * that holds the most of those notes, with a lean towards the common chords
 * and towards the tonic at the start and the end.
 */
export function harmonize(melody: string[], knownKey?: string): Chord[] {
  const key = (knownKey && parseKey(knownKey)) || detectKey(melody)
  const options = diatonicChords(key)
  const segments = Math.ceil(melody.length / NOTES_PER_CHORD)
  const chords: Chord[] = []

  for (let s = 0; s < segments; s++) {
    const notes = melody.slice(s * NOTES_PER_CHORD, (s + 1) * NOTES_PER_CHORD).map((n) => midi(n) % 12)
    let best = options[0]
    let bestScore = -Infinity
    options.forEach((chord, rank) => {
      const t = tones(chord)
      let score = -rank * 0.15
      notes.forEach((pc, i) => {
        // The first note of a bar usually falls on the beat, so it counts most.
        const weight = i === 0 ? 1.5 : 1
        if (pc === chord.root) score += 1.2 * weight
        else if (t.includes(pc)) score += 1 * weight
        else score -= 0.5 * weight
      })
      if ((s === 0 || s === segments - 1) && rank === 0) score += 1
      if (score > bestScore) {
        bestScore = score
        best = chord
      }
    })
    chords.push(best)
  }
  return chords
}

/**
 * Notes for the pad: the root low in the bass, and the triad in a warm middle
 * register below the melody (roughly E3 to D#4).
 */
export function voicing(chord: Chord): string[] {
  const bass = 36 + chord.root // C2 to B2
  const upper = tones(chord).map((pc) => {
    let m = 48 + pc
    if (m < 52) m += 12
    return m
  })
  return [bass, ...upper.sort((a, b) => a - b)].map(nameOf)
}

/**
 * The final chord, voiced the way a pianist ends a piece: the root doubled in
 * the bass (two octaves apart), the full triad in the middle, and the home
 * note on top, just above where the melody finished, so the tune lands there.
 */
/**
 * How a song ends after its last melody note.
 *   ring   the last note rings and the pad settles home; only a soft bass note lands under it
 *   chord  a soft home chord, struck together
 *   roll   the home chord rolled gently upward to the home note on top
 */
export type EndingStyle = 'ring' | 'chord' | 'roll'

/** Notes of the final chord, low to high. Kept compact: no sub-bass, at most five notes. */
export function ending(key: Chord, lastMelodyNote: string, style: EndingStyle): string[] {
  const bass = 36 + key.root // C2 to B2
  if (style === 'ring') return [nameOf(bass)]
  const third = key.minor ? 3 : 4
  const middle = [48 + key.root, 48 + key.root + third, 48 + key.root + 7].map((m) => (m < 50 ? m + 12 : m))
  if (style === 'chord') return [bass, ...middle].sort((x, y) => x - y).map(nameOf)
  // Home note on top: the one nearest the last melody note, above the triad, so the roll lands close to the tune.
  const last = midi(lastMelodyNote)
  const floor = Math.max(...middle)
  let top = floor + 1 + ((key.root - (floor + 1)) % 12 + 12) % 12
  if (Math.abs(top + 12 - last) < Math.abs(top - last)) top += 12
  return [...new Set([bass, ...middle, top])].sort((x, y) => x - y).map(nameOf)
}

/** The tonic chord as a pad voicing. */
export const tonicChord = (key: Chord): Chord => ({ root: key.root, minor: key.minor })

/** "D" -> D major, "Am" -> A minor. */
export function parseKey(name: string): Chord | null {
  const match = /^([A-G])(#?)(m?)$/.exec(name)
  if (!match) return null
  return { root: (STEPS[match[1]] + (match[2] ? 1 : 0)) % 12, minor: match[3] === 'm' }
}

export const chordName = (c: Chord) => `${NAMES[c.root]}${c.minor ? 'm' : ''}`
