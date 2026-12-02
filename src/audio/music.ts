import { MISTAKE_NOTE, PROGRESSION, noteForLetter } from '../music/theory'
import { transpose } from '../music/harmony'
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

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function play(note: string, velocity: number, ms: number): void {
  noteOn(note, velocity)
  window.setTimeout(() => noteOff(note), ms)
}

/** The song being played right now, if any. A selected but not started song does not count. */
function playingSong() {
  const { currentId, status } = useSongs.getState()
  return status === 'playing' ? SONG_BY_ID.get(currentId ?? '') : undefined
}

/** Quiet low thud for a wrong letter or key, if the user wants it. */
export function playMistake(): void {
  if (useSettings.getState().mistakeSound) play(MISTAKE_NOTE, 0.22, 90)
}

/** Faster typing plays a little louder. */
const velocityFor = (wpm: number) => clamp(0.5 + wpm / 250, 0.5, 0.9)

/**
 * One step of a song: every letter and space plays the next melody note.
 * A wrong key still takes its place, as a wrong note: the key's own note for
 * a piano key, otherwise a semitone off the melody note, so it clashes.
 */
export function playSongStep(correct: boolean, wpm: number, wrongNote?: string): void {
  const song = playingSong()
  if (!song) return
  const { melodyStep, notesPlayed, patch } = useSongs.getState()
  // The melody loops if the text is longer than the tune.
  const melodyNote = song.melody[melodyStep % song.melody.length]
  patch({ melodyStep: melodyStep + 1, notesPlayed: notesPlayed + 1 })
  if (correct) play(melodyNote, velocityFor(wpm), NOTE_MS)
  else play(wrongNote ?? transpose(melodyNote, 1), 0.5, NOTE_MS)
}

/** Backspace in a song: the melody steps back with the letter, so retyping it plays the same note. */
export function stepSongBack(): void {
  if (!playingSong()) return
  const { melodyStep, notesPlayed, patch } = useSongs.getState()
  patch({ melodyStep: Math.max(0, melodyStep - 1), notesPlayed: Math.max(0, notesPlayed - 1) })
}

/**
 * A letter in free play: a correct one plays the letter's own note, a mistake
 * plays a quiet low thud. In a song it plays the next song step, and a letter
 * refused by Practice plays the thud while the song waits.
 */
export function onKeystroke(char: string, correct: boolean, wpm: number, rejected = false, wrongNote?: string): void {
  if (playingSong()) {
    if (rejected) playMistake()
    else playSongStep(correct, wpm, wrongNote)
    return
  }
  if (!correct) {
    playMistake()
    return
  }
  const note = noteForLetter(char)
  if (note) play(note, velocityFor(wpm), NOTE_MS)
}

/**
 * A finished word plays the next chord of the progression, strummed upward.
 * A word with mistakes plays only the root and fifth, softly, so it sounds hollow.
 */
export function onWordComplete(perfect: boolean, wordIndex: number, wpm: number): void {
  // Songs are in their own keys (and color the UI themselves), so no progression chords.
  if (useSongs.getState().currentId) return

  const chord = PROGRESSION[wordIndex % PROGRESSION.length]
  useMusic.getState().setChord(chord)

  if (!useSettings.getState().wordChords) return

  // Faster typing strums faster.
  const strumMs = clamp(90 - wpm, 15, 80)
  const notes = perfect ? chord.notes : chord.notes.slice(0, 2)
  notes.forEach((note, i) => {
    window.setTimeout(() => play(note, perfect ? 0.6 : 0.3, perfect ? 1400 : 600), i * strumMs)
  })
}

/** Back to the first chord, for restarts. */
export function resetMusic(): void {
  useMusic.getState().setChord(PROGRESSION[0])
}
