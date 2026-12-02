/**
 * Music rules for TypeChord. Everything is locked to C major pentatonic, so
 * any letter sequence sounds fine, and the chord progression is I - V - vi - IV.
 */

/** Three octaves of C major pentatonic, low to high. */
export const SCALE = [
  'C3', 'D3', 'E3', 'G3', 'A3',
  'C4', 'D4', 'E4', 'G4', 'A4',
  'C5', 'D5', 'E5', 'G5', 'A5',
] as const

/**
 * Each keyboard row climbs the scale from left to right, and the rows are
 * stacked: bottom row is lowest, top row is highest. Neighbouring letters
 * give stepwise melodies, and typing a word feels like running a hand along keys.
 */
const ROWS = [
  { letters: 'qwertyuiop', start: 5 },
  { letters: 'asdfghjkl', start: 3 },
  { letters: 'zxcvbnm', start: 0 },
]

const LETTER_TO_NOTE = new Map<string, string>()
for (const { letters, start } of ROWS) {
  ;[...letters].forEach((letter, col) => LETTER_TO_NOTE.set(letter, SCALE[start + col]))
}

export function noteForLetter(char: string): string | undefined {
  return LETTER_TO_NOTE.get(char.toLowerCase())
}

export interface Chord {
  name: string
  /** Lowest to highest. */
  notes: string[]
  /** Accent hue for the UI while this chord is current. */
  hue: number
}

export const PROGRESSION: Chord[] = [
  { name: 'C', notes: ['C3', 'G3', 'C4', 'E4', 'G4'], hue: 200 },
  { name: 'G', notes: ['G2', 'D3', 'G3', 'B3', 'D4'], hue: 150 },
  { name: 'Am', notes: ['A2', 'E3', 'A3', 'C4', 'E4'], hue: 310 },
  { name: 'F', notes: ['F2', 'C3', 'F3', 'A3', 'C4'], hue: 40 },
]

/** Soft, low, short note played on a mistake instead of a wrong pitch. */
export const MISTAKE_NOTE = 'A1'
