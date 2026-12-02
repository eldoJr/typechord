import { RotateCcw } from 'lucide-react'
import { restart } from '../typing/input'
import { useMusic } from '../store/music'
import { useTyping } from '../store/typing'

/** Top strip of the typing deck: live readouts on the left, restart on the right. */
export function StatsBar() {
  const wpm = useTyping((s) => s.wpm)
  const keystrokes = useTyping((s) => s.keystrokes)
  const correct = useTyping((s) => s.correctKeystrokes)
  const streak = useTyping((s) => s.streak)
  const best = useTyping((s) => s.bestStreak)
  const chord = useMusic((s) => s.chord)

  const accuracy = keystrokes === 0 ? 100 : Math.round((correct / keystrokes) * 100)

  return (
    <div className="deck__bar">
      <dl className="readouts" aria-label="Stats">
        <Readout label="WPM" value={wpm} />
        <Readout label="Accuracy" value={accuracy} unit="%" />
        <Readout label="Streak" value={streak} unit={best > 0 ? `/ ${best}` : undefined} />
        <div className="readout readout--chord">
          <dt>Chord</dt>
          {/* Keyed on the name so it re-animates on every change. */}
          <dd key={chord.name} className="chord-pill">
            {chord.name}
          </dd>
        </div>
      </dl>

      <button type="button" className="deck__restart" onClick={restart}>
        <RotateCcw aria-hidden size={15} />
        <span>Restart</span>
        <kbd>Esc</kbd>
      </button>
    </div>
  )
}

function Readout({ label, value, unit }: { label: string; value: number; unit?: string }) {
  return (
    <div className="readout">
      <dt>{label}</dt>
      <dd>
        {value}
        {unit && <span className="readout__unit">{unit}</span>}
      </dd>
    </div>
  )
}
