import { MISTAKE_NOTE, PROGRESSION, noteForLetter } from '../music/theory'
import { transpose } from '../music/harmony'
import { SONG_BY_ID } from '../songs/library'
import { useMusic } from '../store/music'
import { useSettings } from '../store/settings'
import { useSongs } from '../store/songs'
import { noteOff, noteOn, playBass, playKick, setBackingLevel } from './engine'
import { NOTES_PER_CHORD } from '../music/harmony'
import {
  addToTotals,
  degrade,
  layersFor,
  newTotals,
  newTracker,
  record,
  summarize,
  type Summary,
  type Totals,
  type Tracker,
} from './quality'

/**
 * Turns typing events into sound. Plain TypeScript, no React: components only
 * forward events here.
 */

const NOTE_MS = 380
/** How the note on a Space differs from a letter note. */
export const SPACE_NOTE = { velocity: 0.85, length: 1.7 }

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function play(note: string, velocity: number, ms: number, cents = 0): void {
  noteOn(note, velocity, cents)
  window.setTimeout(() => noteOff(note), ms)
}

/** The song being played right now, if any. A selected but not started song does not count. */
function playingSong() {
  const { currentId, status } = useSongs.getState()
  return status === 'playing' ? SONG_BY_ID.get(currentId ?? '') : undefined
}

// ---------- Performance quality ----------

let tracker: Tracker = newTracker()
let totals: Totals = newTotals()
let bassNote: string | null = null
let padLevel = 1

/** The pad's current chord root, played by the bass layer. Set by the song session. */
export function setBassNote(note: string | null): void {
  bassNote = note
}

/**
 * Counts one keystroke towards the performance score and updates the store.
 * In a demo the score stays perfect, and the app's own typing still builds the layers.
 */
function judge(correct: boolean, space = false): { score: number; bass: boolean; drums: boolean } {
  const result = record(tracker, correct, performance.now(), space)
  tracker = result.tracker
  const demo = useSongs.getState().mode === 'demo'
  const score = demo ? 100 : result.quality.score
  const layers = layersFor(tracker.momentum)
  totals = addToTotals(totals, score, layers)
  const { quality, layers: shown, patch } = useSongs.getState()
  if (quality !== score || shown.bass !== layers.bass || shown.drums !== layers.drums) patch({ quality: score, layers })
  return { score, ...layers }
}

/** Layers under a correct note: bass on each chord change, a soft kick on the beat. */
function playLayers(step: number, layers: { bass: boolean; drums: boolean }): void {
  if (layers.bass && bassNote && step % NOTES_PER_CHORD === 0) playBass(bassNote, 0.7)
  if (layers.drums && step % 4 === 0) playKick(0.6)
}

/** How the run went so far, for the results screen. */
export const performanceSummary = (): Summary => summarize(totals)

/** Quiet low thud for a wrong letter or key, if the user wants it. */
export function playMistake(): void {
  // A refused key in Practice never reaches playSongStep, so it is counted here.
  if (playingSong()) judge(false)
  if (useSettings.getState().mistakeSound) play(MISTAKE_NOTE, 0.22, 90)
}

/** Faster typing plays a little louder. */
const velocityFor = (wpm: number) => clamp(0.5 + wpm / 250, 0.5, 0.9)

/**
 * One step of a song: every letter and space plays the next melody note.
 * A wrong key still takes its place, as a wrong note: the key's own note for
 * a piano key, otherwise a semitone off the melody note, so it clashes.
 */
export function playSongStep(correct: boolean, wpm: number, wrongNote?: string, space = false): void {
  const song = playingSong()
  if (!song) return
  const { melodyStep, notesPlayed, patch } = useSongs.getState()
  // The melody loops if the text is longer than the tune.
  const melodyNote = song.melody[melodyStep % song.melody.length]
  patch({ melodyStep: melodyStep + 1, notesPlayed: notesPlayed + 1 })
  const { score, ...layers } = judge(correct, space)
  const d = degrade(score)
  // The pad thins out as the playing gets rough. Only sent when it moves enough to hear.
  if (Math.abs(d.pad - padLevel) >= 0.05) {
    padLevel = d.pad
    setBackingLevel(d.pad)
  }
  // A Space ends a word, so its note is a phrase break: softer, and held longer to ring into the next word.
  const phrase = space ? SPACE_NOTE : { velocity: 1, length: 1 }
  if (!correct) {
    play(wrongNote ?? transpose(melodyNote, 1), 0.5 * d.velocity, NOTE_MS * d.length)
    return
  }
  if (!d.muted) {
    play(melodyNote, velocityFor(wpm) * d.velocity * phrase.velocity, NOTE_MS * d.length * phrase.length, d.cents)
  }
  playLayers(melodyStep, layers)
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
  tracker = newTracker()
  totals = newTotals()
  if (padLevel !== 1) setBackingLevel(1)
  padLevel = 1
  useMusic.getState().setChord(PROGRESSION[0])
}
