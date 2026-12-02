import { Headphones, Music, Play, Target, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Song } from '../../songs/library'
import { closeSong, demoSeconds, firstChordName, setMode, songWordCount, startSong } from '../../songs/session'
import { useSettings } from '../../store/settings'
import { useSongs, type SongMode } from '../../store/songs'
import { MelodyContour } from './MelodyContour'
import { SongCover } from './SongCover'

const MODES: { id: SongMode; label: string; icon: LucideIcon; text: string }[] = [
  {
    id: 'demo',
    label: 'Demo',
    icon: Headphones,
    text: 'Watch and listen. The song types itself and plays on the piano.',
  },
  {
    id: 'playalong',
    label: 'Play Along',
    icon: Music,
    text: 'You type, the melody follows. Each correct letter plays the next note.',
  },
  {
    id: 'practice',
    label: 'Practice',
    icon: Target,
    text: 'Typing stops on a wrong letter or piano key until you get it right.',
  },
]

const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** Song chosen, not started: the song on the left, mode choice and Play Song on the right. */
export function SongDetail({ song }: { song: Song }) {
  const mode = useSongs((s) => s.mode)
  const backingPad = useSettings((s) => s.backingPad)
  const setSettings = useSettings((s) => s.set)
  const playRef = useRef<HTMLButtonElement>(null)
  const words = songWordCount(song)

  // Arrow keys move between modes, as in any radio group.
  const onModeKey = (e: React.KeyboardEvent, index: number) => {
    const delta =
      e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (!delta) return
    e.preventDefault()
    const next = MODES[(index + delta + MODES.length) % MODES.length]
    setMode(next.id)
    document.getElementById(`mode-${next.id}`)?.focus()
  }

  // A new song brings its details in; keep the keyboard on the deck only if it was here already.
  useEffect(() => {
    if (document.activeElement?.closest('.song-detail')) playRef.current?.focus()
  }, [song.id])

  return (
    <div className="song-detail">
      <div className="song-detail__song">
        <div className="song-detail__head">
          <SongCover song={song} iconSize={26} className="song-detail__cover" />
          <div className="song-detail__titles">
            <p className="eyebrow">Selected song</p>
            <h2 className="song-detail__title">{song.title}</h2>
            <p className="song-detail__artist">{song.artist}</p>
            <ul className="chips" aria-label="About this song">
              <li>{song.melody.length} notes</li>
              <li>{words === null ? 'Instrumental' : `${words} words`}</li>
              <li>Demo {formatTime(demoSeconds(song))}</li>
            </ul>
          </div>
        </div>

        <div className="song-detail__melody">
          <p className="eyebrow">Melody</p>
          <MelodyContour melody={song.melody} />
        </div>

        <p className="song-detail__lyrics">
          {song.lyrics ? `“${song.lyrics}”` : 'No lyrics. You type random words, and each letter plays the next note.'}
        </p>
      </div>

      <div className="song-detail__side">
        <div className="song-detail__side-head">
          <p className="eyebrow" id="mode-label">
            Mode
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={backingPad}
            className="pad-toggle"
            title={`Warm pad: holds the harmony behind the melody, starting on ${firstChordName(song)}`}
            onClick={() => setSettings({ backingPad: !backingPad })}
          >
            <span className="pad-toggle__dot" aria-hidden />
            Warm pad
          </button>
        </div>
        <div className="modes" role="radiogroup" aria-labelledby="mode-label">
          {MODES.map((m, i) => (
            <button
              key={m.id}
              id={`mode-${m.id}`}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              tabIndex={mode === m.id ? 0 : -1}
              className="mode"
              onClick={() => setMode(m.id)}
              onDoubleClick={startSong}
              onKeyDown={(e) => onModeKey(e, i)}
            >
              <span className="mode__icon" aria-hidden>
                <m.icon size={16} />
              </span>
              <span className="mode__text">
                <span className="mode__label">{m.label}</span>
                <span className="mode__desc">{m.text}</span>
              </span>
              <span className="mode__check" aria-hidden />
            </button>
          ))}
        </div>

        <div className="song-detail__actions">
          <button ref={playRef} id="play-song" type="button" className="btn-primary" onClick={startSong}>
            <Play aria-hidden size={15} fill="currentColor" />
            Play Song
            <kbd>Enter</kbd>
          </button>
          <button type="button" className="btn-ghost" onClick={closeSong}>
            Back to free play
            <kbd>Esc</kbd>
          </button>
        </div>
      </div>
    </div>
  )
}
