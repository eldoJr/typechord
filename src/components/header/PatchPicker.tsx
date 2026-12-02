import { ChevronDown, ChevronUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { INSTRUMENTS } from '../../audio/instruments'
import { chooseInstrument } from '../../audio/select'
import { useSettings } from '../../store/settings'

const pad = (n: number) => String(n).padStart(3, '0')

/**
 * Instrument selector in the style of a synth patch display: the current
 * sound in the middle, its neighbours above and below. Step with the arrows,
 * a click on a neighbour, or the mouse wheel. Wraps around at both ends.
 */
export function PatchPicker() {
  const instrument = useSettings((s) => s.instrument)
  const [direction, setDirection] = useState<1 | -1>(1)
  const lastWheel = useRef(0)

  const count = INSTRUMENTS.length
  const index = Math.max(0, INSTRUMENTS.findIndex((i) => i.id === instrument))
  const at = (offset: number) => (index + offset + count) % count

  const step = (delta: 1 | -1) => {
    const next = INSTRUMENTS[at(delta)]
    setDirection(delta)
    chooseInstrument(next.id)
  }

  const rows = [-1, 0, 1].map((offset) => ({
    offset,
    number: at(offset) + 1,
    ...INSTRUMENTS[at(offset)],
  }))

  return (
    <div
      className="patch"
      role="group"
      aria-label="Instrument"
      onWheel={(e) => {
        const now = performance.now()
        if (now - lastWheel.current < 160 || e.deltaY === 0) return
        lastWheel.current = now
        step(e.deltaY > 0 ? 1 : -1)
      }}
    >
      <div className="patch__screen" data-direction={direction}>
        {rows.map((row) =>
          row.offset === 0 ? (
            <div key={row.id} className="patch__row patch__row--current" aria-live="polite">
              <span className="patch__number">{pad(row.number)}</span>
              <span className="patch__name">{row.label}</span>
            </div>
          ) : (
            <button
              key={row.id}
              type="button"
              className="patch__row"
              tabIndex={-1}
              aria-label={`Select ${row.label}`}
              onClick={() => step(row.offset as 1 | -1)}
            >
              <span className="patch__number">{pad(row.number)}</span>
              <span className="patch__name">{row.label}</span>
            </button>
          ),
        )}
      </div>
      <div className="patch__arrows">
        <button type="button" className="patch__arrow" aria-label="Previous instrument" onClick={() => step(-1)}>
          <ChevronUp aria-hidden size={18} />
        </button>
        <button type="button" className="patch__arrow" aria-label="Next instrument" onClick={() => step(1)}>
          <ChevronDown aria-hidden size={18} />
        </button>
      </div>
    </div>
  )
}
