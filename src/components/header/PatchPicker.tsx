import { ChevronDown, ChevronUp } from 'lucide-react'
import { useRef } from 'react'
import { INSTRUMENT_GROUPS, INSTRUMENTS, type InstrumentId } from '../../audio/instruments'
import { chooseInstrument } from '../../audio/select'
import { useAudioStatus, type SampleStatus } from '../../store/audioStatus'
import { useSettings } from '../../store/settings'

const pad = (n: number) => String(n).padStart(3, '0')

const groupOf = (id: InstrumentId) => INSTRUMENT_GROUPS.find((g) => g.items.some((i) => i.id === id))?.name ?? ''

const STATUS_TEXT: Record<SampleStatus, string> = {
  idle: 'Standby',
  loading: 'Loading',
  ready: 'Ready',
  error: 'Offline',
}

/**
 * Instrument display, styled like a synth's patch screen. The whole list
 * scrolls like a drum, with the current sound in the highlighted middle row.
 * Step with the arrows, click a row, or scroll over the screen. Wraps at both ends.
 */
export function PatchPicker() {
  const instrument = useSettings((s) => s.instrument)
  const samples = useAudioStatus((s) => s.samples)
  const lastWheel = useRef(0)

  const count = INSTRUMENTS.length
  const index = Math.max(0, INSTRUMENTS.findIndex((i) => i.id === instrument))
  // Synth voices need no download, only the sampled piano does.
  const status: SampleStatus = instrument === 'piano' || samples === 'idle' ? samples : 'ready'

  const step = (delta: 1 | -1) => chooseInstrument(INSTRUMENTS[(index + delta + count) % count].id)

  return (
    <div className="patch" role="group" aria-label="Instrument">
      <div
        className="patch__screen"
        onWheel={(e) => {
          const now = performance.now()
          if (now - lastWheel.current < 160 || e.deltaY === 0) return
          lastWheel.current = now
          step(e.deltaY > 0 ? 1 : -1)
        }}
      >
        <div className="patch__drum">
          <ol className="patch__list" style={{ '--index': index } as React.CSSProperties}>
            {INSTRUMENTS.map((item, i) => {
              const current = i === index
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="patch__row"
                    data-current={current}
                    tabIndex={-1}
                    aria-hidden={!current && Math.abs(i - index) > 1}
                    aria-label={current ? `${item.label}, selected` : `Select ${item.label}`}
                    title={`${groupOf(item.id)} · ${item.label}`}
                    onClick={() => !current && chooseInstrument(item.id)}
                  >
                    <span className="patch__number">{pad(i + 1)}</span>
                    <span className="patch__name">{item.label}</span>
                    {current && (
                      <span
                        className="patch__status"
                        data-status={status}
                        title={STATUS_TEXT[status]}
                        aria-hidden
                      />
                    )}
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
        {/* Announces the change to screen readers. */}
        <span className="sr-only" aria-live="polite">
          {`${INSTRUMENTS[index].label}, ${groupOf(instrument)}, ${STATUS_TEXT[status]}`}
        </span>
      </div>

      <div className="patch__arrows">
        <button type="button" className="patch__arrow" aria-label="Previous instrument" onClick={() => step(-1)}>
          <ChevronUp aria-hidden size={16} />
        </button>
        <button type="button" className="patch__arrow" aria-label="Next instrument" onClick={() => step(1)}>
          <ChevronDown aria-hidden size={16} />
        </button>
      </div>
    </div>
  )
}
