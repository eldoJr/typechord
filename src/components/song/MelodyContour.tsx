import { useMemo } from 'react'

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "C#4" -> MIDI note number. */
function midi(note: string): number {
  const match = /^([A-G])(#?)(\d)$/.exec(note)
  if (!match) return 60
  return (Number(match[3]) + 1) * 12 + STEPS[match[1]] + (match[2] ? 1 : 0)
}

interface MelodyContourProps {
  melody: string[]
  /** Notes already played, drawn lit. */
  played?: number
}

/** The melody as a small piano roll: one bar per note, higher notes sit higher. Decorative. */
export function MelodyContour({ melody, played = 0 }: MelodyContourProps) {
  const bars = useMemo(() => {
    const pitches = melody.map(midi)
    const low = Math.min(...pitches)
    const span = Math.max(1, Math.max(...pitches) - low)
    return pitches.map((p) => (p - low) / span)
  }, [melody])

  const width = 100 / bars.length

  return (
    <svg className="contour" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden>
      {bars.map((level, i) => (
        <rect
          key={i}
          className="contour__note"
          data-played={i < played}
          x={i * width + width * 0.15}
          y={20 - level * 18}
          width={width * 0.7}
          height={3}
          rx={1}
        />
      ))}
    </svg>
  )
}
