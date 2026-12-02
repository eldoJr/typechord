import { noteOff, noteOn, previewNote, setBacking, stopBacking } from '../audio/engine'
import { performanceSummary, playMistake, resetMusic, setBassNote } from '../audio/music'
import {
  chordName,
  detectKey,
  ending,
  harmonize,
  NOTES_PER_CHORD,
  parseKey,
  voicing,
  type Chord,
} from '../music/harmony'
import { useSettings } from '../store/settings'
import { usePiano } from '../store/piano'
import { useSongs, type SongMode } from '../store/songs'
import { useTyping } from '../store/typing'
import { typeChar, typeSpace } from '../typing/input'
import { generateWords } from '../typing/words'
import { SONG_BY_ID, type Song } from './library'
import type { EndingStyle } from '../music/harmony'

/**
 * A song session: pick a song, pick a mode, press Play Song.
 *
 * Demo types the song by itself. Play Along lets you type, one melody note per
 * correct letter. Practice is the same but refuses wrong letters and wrong
 * piano keys, so you only move on with the right one.
 */

/** Demo pace: one letter per beat, a short breath between words. */
const DEMO_LETTER_MS = 300
const DEMO_WORD_GAP_MS = 220
const DEMO_START_DELAY_MS = 500

export const currentSong = (): Song | undefined => SONG_BY_ID.get(useSongs.getState().currentId ?? '')

/** Letters only, so every typed character plays exactly one melody note. */
function songWords(song: Song): string[] {
  if (song.lyrics) {
    return song.lyrics
      .toLowerCase()
      .normalize('NFD')
      .replace(/[^a-z\s]/g, '')
      .split(/\s+/)
      .filter(Boolean)
  }
  // Instrumentals: random words with at least one letter per note.
  const words: string[] = []
  let letters = 0
  while (letters < song.melody.length) {
    const [word] = generateWords(1)
    words.push(word)
    letters += word.length
  }
  return words
}

/** Shown in the song details. Instrumentals have no fixed text. */
export function songWordCount(song: Song): number | null {
  return song.lyrics ? songWords(song).length : null
}

/** Rough demo length, from the demo pace. */
export function demoSeconds(song: Song): number {
  const words = song.lyrics ? songWords(song) : null
  const letters = words ? words.join('').length : song.melody.length
  const gaps = words ? words.length : Math.round(song.melody.length / 5)
  return Math.round((letters * DEMO_LETTER_MS + gaps * DEMO_WORD_GAP_MS) / 1000)
}

// ---------- Lifecycle ----------

let demoTimer = 0

function stopDemo(): void {
  window.clearTimeout(demoTimer)
  demoTimer = 0
  stopEnding()
}

function resetCounters() {
  return {
    melodyStep: 0,
    notesPlayed: 0,
    totalNotes: 0,
    startedAt: null,
    finishedAt: null,
    quality: 100,
    layers: { bass: false, drums: false },
    summary: null,
  }
}

/** Chooses a song and shows its details and mode picker. Nothing plays until Play Song. */
export function selectSong(id: string): void {
  const song = SONG_BY_ID.get(id)
  if (!song) return
  stopDemo()
  useSongs.getState().patch({ currentId: id, status: 'ready', ...resetCounters() })
  // First note as a preview. The click also unlocks audio if it is not running yet.
  previewNote(song.melody[0])
}

/** Leaves the song and returns to free play. */
export function closeSong(): void {
  stopDemo()
  const wasSong = useSongs.getState().currentId !== null
  useSongs.getState().patch({ currentId: null, status: 'ready', ...resetCounters() })
  if (wasSong) useTyping.getState().setCustomWords(null)
  resetMusic()
}

export function setMode(mode: SongMode): void {
  useSongs.getState().setMode(mode)
}

/** Starts (or restarts) the selected song in the selected mode. */
export function startSong(): void {
  const song = currentSong()
  if (!song) return
  stopDemo()
  const { mode } = useSongs.getState()
  const words = songWords(song)
  useTyping.getState().setCustomWords(words, { finite: true, strict: mode === 'practice' })
  useSongs.getState().patch({
    status: 'playing',
    ...resetCounters(),
    // Every letter and every space between words is a note.
    totalNotes: words.join(' ').length,
    startedAt: performance.now(),
  })
  useSongs.getState().addHistory(song.id)
  resetMusic()
  if (mode === 'demo') demoTimer = window.setTimeout(demoStep, DEMO_START_DELAY_MS)
}

/** Back to the song details, keeping the song selected. */
export function backToDetails(): void {
  stopDemo()
  useSongs.getState().patch({ status: 'ready', ...resetCounters() })
}

/** Called when the last word is done: the ending plays, then the results show. */
export function finishSong(): void {
  const song = currentSong()
  stopDemo()
  const summary = performanceSummary()
  // The app's own demo always plays the song's full ending.
  if (song) playEnding(song, useSongs.getState().mode === 'demo' ? 100 : summary.average)
  useSongs.getState().patch({ status: 'finished', finishedAt: performance.now(), summary })
}

// ---------- Ending ----------

/** Timing of each ending, in ms: the breath after the last melody note, the gap between rolled notes, how long it is held. */
const ENDING_SHAPE: Record<EndingStyle, { breath: number; roll: number; hold: number; velocity: number }> = {
  ring: { breath: 120, roll: 0, hold: 2000, velocity: 0.3 },
  chord: { breath: 200, roll: 0, hold: 2200, velocity: 0.42 },
  roll: { breath: 220, roll: 45, hold: 2600, velocity: 0.42 },
}
/** Below this average quality a run ends plainly, however the song would end. */
const PLAIN_ENDING_BELOW = 60

let endingTimers: number[] = []
let endingActive = false
/** Final-chord notes currently held, so an interrupted ending can let them go. */
const endingHeld = new Set<string>()

function stopEnding(): void {
  endingTimers.forEach((t) => window.clearTimeout(t))
  endingTimers = []
  endingActive = false
  endingHeld.forEach((note) => noteOff(note))
  endingHeld.clear()
}

function songKey(song: Song): Chord {
  return (song.key && parseKey(song.key)) || detectKey(song.melody)
}

/**
 * The ending suits the song (see `Song.ending`) and how it was played: a
 * clean run gets the song's own ending, a rough one just rings out, and the
 * notes are softer the rougher the run. The pad settles on the home chord
 * and fades with the last notes.
 */
function playEnding(song: Song, quality: number): void {
  const key = songKey(song)
  const { melodyStep } = useSongs.getState()
  const last = song.melody[(melodyStep - 1 + song.melody.length) % song.melody.length]
  const style: EndingStyle = quality < PLAIN_ENDING_BELOW ? 'ring' : (song.ending ?? 'chord')
  const shape = ENDING_SHAPE[style]
  const notes = ending(key, last, style)
  const loudness = 0.7 + 0.3 * Math.min(1, Math.max(0, quality / 100))

  endingActive = true
  const at = (ms: number, fn: () => void) => endingTimers.push(window.setTimeout(fn, ms))

  if (useSettings.getState().backingPad) {
    padChord = -2
    setBacking(voicing(key))
    useSongs.getState().patch({ harmony: chordName(key) })
  }

  notes.forEach((note, i) => {
    // Rolled notes swell a little towards the top; struck chords are even, the bass slightly under.
    const lift = notes.length > 1 ? i / (notes.length - 1) : 1
    const velocity = shape.velocity * loudness * (style === 'roll' ? 0.85 + 0.15 * lift : i === 0 ? 0.9 : 1)
    at(shape.breath + i * shape.roll, () => {
      endingHeld.add(note)
      noteOn(note, velocity)
    })
    at(shape.breath + shape.hold, () => {
      if (endingHeld.delete(note)) noteOff(note)
    })
  })

  // The pad lets go with the piano, so both fade together.
  at(shape.breath + shape.hold, () => {
    endingActive = false
    stopBacking()
    padChord = -1
  })
}

export function toggleDemoPause(): void {
  const { status, mode } = useSongs.getState()
  if (mode !== 'demo') return
  if (status === 'playing') {
    stopDemo()
    useSongs.getState().patch({ status: 'paused' })
  } else if (status === 'paused') {
    useSongs.getState().patch({ status: 'playing' })
    demoTimer = window.setTimeout(demoStep, DEMO_LETTER_MS)
  }
}

/** Whether the user's own keys should type right now. */
export function acceptsUserTyping(): boolean {
  const { currentId, status, mode } = useSongs.getState()
  if (!currentId) return true
  return status === 'playing' && mode !== 'demo'
}

// ---------- Demo ----------

function demoStep(): void {
  const { status, mode } = useSongs.getState()
  if (status !== 'playing' || mode !== 'demo') return
  const { words, wordIndex, typed } = useTyping.getState()
  const word = words[wordIndex]
  if (word === undefined) return
  if (typed.length < word.length) {
    typeChar(word[typed.length])
    demoTimer = window.setTimeout(demoStep, DEMO_LETTER_MS)
  } else {
    typeSpace()
    demoTimer = window.setTimeout(demoStep, DEMO_WORD_GAP_MS)
  }
}

// ---------- What comes next ----------

interface Expected {
  /** The key to type next: a letter, or a space between words. */
  char: string
  /** The melody note it will play. */
  note: string
  /** The current word is complete, so a space comes next. */
  atWordEnd: boolean
}

export function expected(): Expected | null {
  const song = currentSong()
  if (!song) return null
  const { words, wordIndex, typed } = useTyping.getState()
  const word = words[wordIndex]
  if (word === undefined) return null
  const atWordEnd = typed.length >= word.length
  // The last word ends the song on its last letter, with no space after it.
  if (atWordEnd && wordIndex >= words.length - 1) return null
  const char = atWordEnd ? ' ' : word[typed.length]
  const { melodyStep } = useSongs.getState()
  return { char, note: song.melody[melodyStep % song.melody.length], atWordEnd }
}

// Marks the next key on the piano in Play Along and Practice.
function syncHint(): void {
  const { status, mode } = useSongs.getState()
  const show = status === 'playing' && mode !== 'demo'
  usePiano.getState().setHint(show ? (expected()?.note ?? null) : null)
}
useSongs.subscribe(syncHint)
useTyping.subscribe(syncHint)

// ---------- Backing pad ----------

/** Chords for the selected song, worked out once per song. */
let harmony: { songId: string; chords: Chord[] } | null = null

function chordsFor(song: Song): Chord[] {
  if (harmony?.songId !== song.id) harmony = { songId: song.id, chords: harmonize(song.melody, song.key) }
  return harmony.chords
}

let padChord = -1
/** The pad sound the current chord was started with. */
let padSoundUsed: string | null = null

/**
 * Keeps the pad on the chord for the melody's current place. It starts with
 * Play Song (so it is already sounding before the first key) and fades out on
 * pause, finish, or leaving the song.
 */
function syncBacking(): void {
  const song = currentSong()
  const { status, melodyStep } = useSongs.getState()
  const enabled = useSettings.getState().backingPad

  // The ending holds the pad on the home chord; it stops the pad itself.
  if (endingActive && status === 'finished') return

  if (!song || status !== 'playing' || !enabled) {
    if (padChord !== -1) stopBacking()
    padChord = -1
    return
  }
  const chords = chordsFor(song)
  // The chord for the note about to play; the melody (and its chords) loop.
  const index = Math.floor((melodyStep % song.melody.length) / NOTES_PER_CHORD) % chords.length
  const { padSound } = useSettings.getState()
  if (index === padChord && padSound === padSoundUsed) return
  padChord = index
  padSoundUsed = padSound
  setBacking(voicing(chords[index]))
  setBassNote(voicing(chords[index])[0])
  useSongs.getState().patch({ harmony: chordName(chords[index]) })
}
useSongs.subscribe(syncBacking)
useSettings.subscribe(syncBacking)

/** The first chord, for the song details before anything plays. */
export function firstChordName(song: Song): string {
  return chordName(chordsFor(song)[0])
}

// ---------- Piano input ----------

/** How many pointers hold each note we started, so release only ends our own notes. */
const sounding = new Map<string, number>()

/**
 * Piano key presses. In Play Along and Practice the piano is an input: the
 * hinted key types the next letter or space. Another key is refused in
 * Practice, and in Play Along it takes the place as a wrong note. Otherwise
 * keys just play.
 */
export function pianoNoteOn(note: string, velocity: number): void {
  const { currentId, status, mode } = useSongs.getState()
  if (currentId && status === 'playing' && mode !== 'demo') {
    const next = expected()
    if (!next) return
    if (note === next.note) {
      if (next.atWordEnd) typeSpace()
      else typeChar(next.char)
      return
    }
    usePiano.getState().flashWrong(note)
    if (mode === 'practice') {
      useTyping.getState().reject()
      playMistake()
    } else if (next.atWordEnd) {
      typeSpace(note)
    } else {
      // Any character other than the expected letter counts as a wrong one.
      typeChar('?', note)
    }
    return
  }
  sounding.set(note, (sounding.get(note) ?? 0) + 1)
  noteOn(note, velocity)
}

export function pianoNoteOff(note: string): void {
  const count = sounding.get(note)
  if (!count) return
  if (count === 1) sounding.delete(note)
  else sounding.set(note, count - 1)
  noteOff(note)
}
