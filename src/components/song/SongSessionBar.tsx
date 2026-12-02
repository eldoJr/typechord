import { ArrowLeft, Pause, Play, RotateCcw } from 'lucide-react'
import type { Song } from '../../songs/library'
import { backToDetails, startSong, toggleDemoPause } from '../../songs/session'
import { useSettings } from '../../store/settings'
import { useSongs } from '../../store/songs'
import { useTyping } from '../../store/typing'
import { SongCover } from './SongCover'

const LAYER_LABELS = [
  { id: 'melody', text: 'melody' },
  { id: 'bass', text: '+ bass' },
  { id: 'drums', text: '+ bass, drums' },
] as const
const MODE_LABEL = { demo: 'Demo', playalong: 'Play Along', practice: 'Practice' } as const

/** Top strip of the deck while a song runs: the song, its progress, and controls. */
export function SongSessionBar({ song }: { song: Song }) {
  const mode = useSongs((s) => s.mode)
  const status = useSongs((s) => s.status)
  const played = useSongs((s) => s.notesPlayed)
  const total = useSongs((s) => s.totalNotes)
  const harmony = useSongs((s) => s.harmony)
  const quality = useSongs((s) => s.quality)
  const layers = useSongs((s) => s.layers)
  const layerId = layers.drums ? 'drums' : layers.bass ? 'bass' : 'melody'
  const backingPad = useSettings((s) => s.backingPad)
  const wpm = useTyping((s) => s.wpm)
  const keystrokes = useTyping((s) => s.keystrokes)
  const correct = useTyping((s) => s.correctKeystrokes)

  const accuracy = keystrokes === 0 ? 100 : Math.round((correct / keystrokes) * 100)
  const progress = total === 0 ? 0 : Math.min(1, played / total)
  const paused = status === 'paused'

  return (
    <div className="deck__bar session-bar">
      <div className="session-bar__song">
        <SongCover song={song} playing={!paused} iconSize={16} className="session-bar__cover" />
        <div className="session-bar__titles">
          <span className="session-bar__title">{song.title}</span>
          <span className="session-bar__meta">
            <span className="mode-chip" data-mode={mode}>
              {MODE_LABEL[mode]}
            </span>
            {song.artist}
          </span>
        </div>
      </div>

      <dl className="readouts" aria-label="Progress">
        <div className="readout">
          <dt>Notes</dt>
          <dd>
            {Math.min(played, total)}
            <span className="readout__unit">/ {total}</span>
          </dd>
        </div>
        {backingPad && harmony && (
          <div className="readout readout--chord">
            <dt>Chord</dt>
            {/* Keyed on the name so it re-animates on every change. */}
            <dd key={harmony} className="chord-pill">
              {harmony}
            </dd>
          </div>
        )}
        {mode !== 'demo' && (
          <>
            <div className="readout">
              <dt>WPM</dt>
              <dd>{wpm}</dd>
            </div>
            <div className="readout">
              <dt>Accuracy</dt>
              <dd>
                {accuracy}
                <span className="readout__unit">%</span>
              </dd>
            </div>
            <div className="readout readout--quality" data-quality={quality >= 80 ? 'good' : quality >= 50 ? 'fair' : 'poor'}>
              <dt>Quality</dt>
              <dd>
                {quality}
                {/* All labels share one cell, so the readout is always as wide as the longest and never reflows. */}
                <span className="readout__unit readout__layers">
                  {LAYER_LABELS.map((l) => (
                    <span key={l.id} aria-hidden={l.id !== layerId} data-active={l.id === layerId}>
                      {l.text}
                    </span>
                  ))}
                </span>
              </dd>
            </div>
          </>
        )}
      </dl>

      <div className="session-bar__controls">
        {mode === 'demo' && (
          <button
            type="button"
            className="icon-control"
            aria-label={paused ? 'Resume demo' : 'Pause demo'}
            title={paused ? 'Resume (Space)' : 'Pause (Space)'}
            onClick={toggleDemoPause}
          >
            {paused ? (
              <Play aria-hidden size={16} fill="currentColor" />
            ) : (
              <Pause aria-hidden size={16} fill="currentColor" />
            )}
          </button>
        )}
        <button
          type="button"
          className="icon-control"
          aria-label="Restart song"
          title="Restart song"
          onClick={startSong}
        >
          <RotateCcw aria-hidden size={16} />
        </button>
        <button type="button" className="deck__restart" onClick={backToDetails}>
          <ArrowLeft aria-hidden size={15} />
          <span>Modes</span>
          <kbd>Esc</kbd>
        </button>
      </div>

      <div
        className="session-bar__progress"
        role="progressbar"
        aria-label="Song progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(played, total)}
      >
        <span style={{ '--progress': progress } as React.CSSProperties} />
      </div>
    </div>
  )
}
