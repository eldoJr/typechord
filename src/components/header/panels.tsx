import { RotateCcw, Settings2 } from 'lucide-react'
import { chooseInstrument } from '../../audio/select'
import { INSTRUMENT_GROUPS } from '../../audio/instruments'
import { useApp } from '../../store/app'
import { useSettings, type LabelMode, type OctaveSetting, type PadSound } from '../../store/settings'
import { restart } from '../../typing/input'
import { Segmented, Setting, SwitchRow } from './controls'

/** Every instrument, grouped. Picking one plays a short preview note. */
export function SoundsPanel() {
  const instrument = useSettings((s) => s.instrument)

  return (
    <>
      <h2 className="panel__title">Sounds</h2>
      {INSTRUMENT_GROUPS.map((group) => (
        <div key={group.name} role="radiogroup" aria-label={group.name} className="sound-group">
          <h3 className="panel__subtitle">{group.name}</h3>
          <div className="sound-grid">
            {group.items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={item.id === instrument}
                className="sound-chip"
                onClick={() => chooseInstrument(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  )
}

const LABEL_OPTIONS: { value: LabelMode; label: string }[] = [
  { value: 'c', label: 'C only' },
  { value: 'all', label: 'All' },
  { value: 'none', label: 'Hidden' },
]

const PAD_OPTIONS: { value: PadSound; label: string }[] = [
  { value: 'strings', label: 'Strings' },
  { value: 'synth', label: 'Synth' },
]
const OCTAVE_OPTIONS: { value: OctaveSetting; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 5, label: '5' },
]

export function SettingsPanel() {
  const s = useSettings()
  const motionPaused = useApp((a) => a.motionPaused)
  const toggleMotion = useApp((a) => a.toggleMotion)

  return (
    <>
      <h2 className="panel__title">Settings</h2>
      <Setting label="Note names on keys">
        <Segmented label="Note names" options={LABEL_OPTIONS} value={s.labels} onChange={s.setLabels} />
      </Setting>
      <Setting label="Piano octaves">
        <Segmented label="Piano octaves" options={OCTAVE_OPTIONS} value={s.octaves} onChange={(octaves) => s.set({ octaves })} />
      </Setting>
      <SwitchRow
        label="Chord on every word"
        description="Strum the next chord when you finish a word"
        checked={s.wordChords}
        onChange={(wordChords) => s.set({ wordChords })}
      />
      <SwitchRow
        label="Warm pad behind songs"
        description="A soft pad that holds the harmony while a song plays"
        checked={s.backingPad}
        onChange={(backingPad) => s.set({ backingPad })}
      />
      <Setting label="Pad sound">
        <Segmented label="Pad sound" options={PAD_OPTIONS} value={s.padSound} onChange={(padSound) => s.set({ padSound })} />
      </Setting>
      <SwitchRow
        label="Concert hall"
        description="Room reverb on the instruments"
        checked={s.hall}
        onChange={(hall) => s.set({ hall })}
      />
      <SwitchRow
        label="Mistake sound"
        description="A quiet low note on a wrong key"
        checked={s.mistakeSound}
        onChange={(mistakeSound) => s.set({ mistakeSound })}
      />
      <SwitchRow
        label="Background motion"
        checked={!motionPaused}
        onChange={() => toggleMotion()}
      />
      <button type="button" className="panel__action" onClick={s.reset}>
        <RotateCcw aria-hidden size={16} />
        Reset to defaults
      </button>
    </>
  )
}

const SHORTCUTS: { keys: string[]; text: string }[] = [
  { keys: ['A', '–', 'Z'], text: 'Type to play melody notes' },
  { keys: ['Space'], text: 'Finish the word and play its chord' },
  { keys: ['Backspace'], text: 'Delete a letter in the current word' },
  { keys: ['Esc'], text: 'Restart' },
  { keys: ['Tab'], text: 'Move focus to the piano' },
  { keys: ['←', '→'], text: 'Move along the piano keys' },
  { keys: ['Space', 'Enter'], text: 'Play the focused piano key' },
]

export function HelpPanel() {
  return (
    <>
      <h2 className="panel__title">Keyboard shortcuts</h2>
      <ul className="shortcuts">
        {SHORTCUTS.map((row) => (
          <li key={row.text}>
            <span className="shortcuts__keys">
              {row.keys.map((k, i) => (k === '–' ? <span key={i}>–</span> : <kbd key={i}>{k}</kbd>))}
            </span>
            <span>{row.text}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

export function MorePanel() {
  const reset = useSettings((s) => s.reset)
  return (
    <>
      <h2 className="panel__title">TypeChord</h2>
      <p className="panel__text">
        Type words and hear them as melodies and chords. Every note stays in C major pentatonic, so it always
        sounds good.
      </p>
      <button type="button" className="panel__action" onClick={restart}>
        <RotateCcw aria-hidden size={16} />
        Restart <kbd>Esc</kbd>
      </button>
      <button type="button" className="panel__action" onClick={reset}>
        <Settings2 aria-hidden size={16} />
        Reset settings
      </button>
    </>
  )
}
