const WHITE_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const
/** White keys that have a black key to their right. */
const HAS_SHARP = new Set(['C', 'D', 'F', 'G', 'A'])

export interface KeySlot {
  white: string
  /** The black key sitting on this slot's right edge, if any. */
  black?: string
}

export interface KeyboardRange {
  startOctave: number
  octaves: number
}

export function buildSlots({ startOctave, octaves }: KeyboardRange): KeySlot[] {
  const slots: KeySlot[] = []
  for (let o = startOctave; o < startOctave + octaves; o++) {
    for (const name of WHITE_NAMES) {
      slots.push({
        white: `${name}${o}`,
        black: HAS_SHARP.has(name) ? `${name}#${o}` : undefined,
      })
    }
  }
  return slots
}

/** All notes from low to high, black keys included. Used for arrow-key navigation. */
export function chromaticOrder(slots: KeySlot[]): string[] {
  return slots.flatMap((s) => (s.black ? [s.white, s.black] : [s.white]))
}

/** "C#4" -> "C sharp 4", so screen readers read it properly. */
export function spokenName(note: string): string {
  return note.replace('#', ' sharp ').replace(/^([A-G])(?! sharp)(\d)/, '$1 $2')
}
