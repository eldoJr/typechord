import { ArrowLeft, Check, RotateCcw } from 'lucide-react'
import type { Song } from '../../songs/library'
import { isPerfect } from '../../audio/quality'
import { backToDetails, closeSong, setMode, startSong } from '../../songs/session'
import { useSongs } from '../../store/songs'
import { useTyping } from '../../store/typing'
import { SongCover } from './SongCover'

const formatTime = (ms: number) => {
  const seconds = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Shown when the last word is done: how it went, and what to do next. */
export function SongResult({ song }: { song: Song }) {
  const mode = useSongs((s) => s.mode)
  const sessionStart = useSongs((s) => s.startedAt)
  const finishedAt = useSongs((s) => s.finishedAt)
  const total = useSongs((s) => s.totalNotes)
  const summary = useSongs((s) => s.summary)
  const typingStart = useTyping((s) => s.startedAt)
  const keystrokes = useTyping((s) => s.keystrokes)
  const correct = useTyping((s) => s.correctKeystrokes)
  const bestStreak = useTyping((s) => s.bestStreak)

  // Time from the first key, so reading the song before typing does not count.
  const start = mode === 'demo' ? sessionStart : (typingStart ?? sessionStart)
  const elapsed = start !== null && finishedAt !== null ? finishedAt - start : 0
  const minutes = elapsed / 60000
  const wpm = minutes > 0 ? Math.round(correct / 5 / minutes) : 0
  const accuracy = keystrokes === 0 ? 100 : Math.round((correct / keystrokes) * 100)
  const mistakes = keystrokes - correct
  const demo = mode === 'demo'
  const perfect = !demo && summary !== null && isPerfect(summary, keystrokes === 0 ? 1 : correct / keystrokes)

  const stats = demo
    ? [
        { label: 'Time', value: formatTime(elapsed) },
        { label: 'Notes', value: String(total) },
      ]
    : [
        { label: 'WPM', value: String(wpm) },
        { label: 'Accuracy', value: `${accuracy}%` },
        { label: 'Mistakes', value: String(mistakes) },
        ...(summary
          ? [
              { label: 'Quality', value: String(summary.average) },
              { label: 'Full band', value: `${Math.round(summary.full * 100)}%` },
            ]
          : []),
        { label: 'Best streak', value: String(bestStreak) },
        { label: 'Time', value: formatTime(elapsed) },
      ]

  return (
    <div className="song-result" role="status">
      <div className="song-result__head">
        <span className="song-result__badge" aria-hidden>
          <Check size={18} strokeWidth={2.6} />
        </span>
        <SongCover song={song} iconSize={22} className="song-result__cover" />
        <div>
          <p className="eyebrow">{demo ? 'Demo finished' : perfect ? 'Perfect performance' : 'Song complete'}</p>
          <h2 className="song-result__title">{song.title}</h2>
          <p className="song-detail__artist">{song.artist}</p>
        </div>
      </div>

      <dl className="song-result__stats">
        {stats.map((s) => (
          <div key={s.label} className="readout">
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="song-result__actions">
        {demo ? (
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setMode('playalong')
              startSong()
            }}
          >
            Now play it yourself
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={startSong}>
            <RotateCcw aria-hidden size={17} />
            Play again
            <kbd>Enter</kbd>
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={backToDetails}>
          <ArrowLeft aria-hidden size={16} />
          Change mode
          <kbd>Esc</kbd>
        </button>
        <button type="button" className="btn-ghost" onClick={closeSong}>
          Back to free play
        </button>
      </div>
    </div>
  )
}
