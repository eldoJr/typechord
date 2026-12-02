import { restart } from '../typing/input'
import { useMusic } from '../store/music'
import { useTyping } from '../store/typing'

/** Live speed, accuracy, streak and the chord that is currently sounding. */
export function StatsBar() {
  const wpm = useTyping((s) => s.wpm)
  const keystrokes = useTyping((s) => s.keystrokes)
  const correct = useTyping((s) => s.correctKeystrokes)
  const streak = useTyping((s) => s.streak)
  const best = useTyping((s) => s.bestStreak)
  const chord = useMusic((s) => s.chord)

  const accuracy = keystrokes === 0 ? 100 : Math.round((correct / keystrokes) * 100)

  return (
    <section aria-label="Stats" className="flex flex-wrap items-end justify-center gap-x-12 gap-y-4 px-6 pt-8">
      <Stat label="WPM" value={wpm} />
      <Stat label="Accuracy" value={`${accuracy}%`} />
      <Stat label="Streak" value={streak} hint={best > 0 ? `best ${best}` : undefined} />

      <div className="flex flex-col items-center gap-1">
        <span className="text-xs uppercase tracking-[0.25em] text-fg-subtle">Chord</span>
        {/* Keyed on the name so the pill re-animates on every change. */}
        <span key={chord.name} className="chord-pill font-display text-3xl">
          {chord.name}
        </span>
      </div>


      <button
        type="button"
        onClick={restart}
        className="cursor-pointer rounded-full border border-border bg-transparent px-4 py-2 text-xs tracking-wide text-fg-muted transition-colors hover:text-fg"
      >
        Restart <kbd className="ms-1 text-fg-subtle">Esc</kbd>
      </button>
    </section>
  )
}

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-xs uppercase tracking-[0.25em] text-fg-subtle">{label}</span>
      <span className="font-display text-4xl tabular-nums">{value}</span>
      <span className="h-4 text-xs text-fg-subtle">{hint}</span>
    </div>
  )
}
