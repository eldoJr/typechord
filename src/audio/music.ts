import { MISTAKE_NOTE, PROGRESSION, noteForLetter } from '../music/theory'
import { SONG_BY_ID } from '../songs/library'
import { useMusic } from '../store/music'
import { useSettings } from '../store/settings'
import { useSongs } from '../store/songs'
import { noteOff, noteOn } from './engine'

/**
 * Turns typing events into sound. Plain TypeScript, no React: components only
 * forward events here.
 */

const NOTE_MS = 380

/** Position in the current song's melody. */
let melodyStep = 0

const currentSong = () => SONG_BY_ID.get(useSongs.getState().currentId ?? '')

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function play(note: string, velocity: number, ms: number): void {
  noteOn(note, velocity)
  window.setTimeout(() => noteOff(note), ms)
}

/**
 * A correct letter plays a note: the next note of the song when one is
 * playing, otherwise the letter's own note. A mistake plays a quiet low thud.
 */
export function onKeystroke(char: string, correct: boolean, wpm: number): void {
  if (!correct) {
    if (useSettings.getState().mistakeSound) play(MISTAKE_NOTE, 0.22, 90)
    return
  }
  const letterNote = noteForLetter(char)
  if (!letterNote) return
  const song = currentSong()
  // The melody loops when it runs out.
  const note = song ? song.melody[melodyStep++ % song.melody.length] : letterNote
  // Faster typing plays a little louder.
  play(note, clamp(0.5 + wpm / 250, 0.5, 0.9), NOTE_MS)
}

/**
 * A finished word plays the next chord of the progression, strummed upward.
 * A word with mistakes plays only the root and fifth, softly, so it sounds hollow.
 */
export function onWordComplete(perfect: boolean, wordIndex: number, wpm: number): void {
  const chord = PROGRESSION[wordIndex % PROGRESSION.length]
  useMusic.getState().setChord(chord)

  // Songs are in their own keys, so the C major chords would clash with them.
  if (currentSong() || !useSettings.getState().wordChords) return

  // Faster typing strums faster.
  const strumMs = clamp(90 - wpm, 15, 80)
  const notes = perfect ? chord.notes : chord.notes.slice(0, 2)
  notes.forEach((note, i) => {
    window.setTimeout(() => play(note, perfect ? 0.6 : 0.3, perfect ? 1400 : 600), i * strumMs)
  })
}

/** Back to the first chord and the start of the melody, for restarts. */
export function resetMusic(): void {
  melodyStep = 0
  useMusic.getState().setChord(PROGRESSION[0])
}
