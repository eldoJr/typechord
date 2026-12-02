import { Volume1, Volume2, VolumeX } from 'lucide-react'
import { useSettings } from '../../store/settings'

/** Vertical volume fader with a mute button. */
export function VolumeFader() {
  const volume = useSettings((s) => s.volume)
  const muted = useSettings((s) => s.muted)
  const setVolume = useSettings((s) => s.setVolume)
  const toggleMuted = useSettings((s) => s.toggleMuted)

  const percent = Math.round(volume * 100)
  const shown = muted ? 0 : percent
  const Icon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2

  return (
    <div className="fader">
      <button
        type="button"
        className="toolbar-btn toolbar-btn--icon"
        aria-label="Mute"
        aria-pressed={muted}
        onClick={toggleMuted}
      >
        <Icon aria-hidden size={18} />
      </button>
      <input
        type="range"
        className="fader__input"
        min={0}
        max={100}
        value={shown}
        style={{ '--fill': `${shown}%` } as React.CSSProperties}
        aria-label="Volume"
        aria-valuetext={muted ? 'Muted' : `${percent}%`}
        onChange={(e) => setVolume(Number(e.target.value) / 100)}
      />
    </div>
  )
}
