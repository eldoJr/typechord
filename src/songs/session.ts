import { noteOff, noteOn, previewNote } from '../audio/engine'
import { playMistake, resetMusic } from '../audio/music'
import { usePiano } from '../store/piano'
import { useSongs, type SongMode } from '../store/songs'
import { useTyping } from '../store/typing'
import { submitWord, typeChar } from '../typing/input'
import { generateWords } from '../typing/words'
import { SONG_BY_ID, type Song } from './library'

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
}

function resetCounters() {
  return { melodyStep: 0, notesPlayed: 0, totalNotes: 0, startedAt: null, finishedAt: null }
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
    totalNotes: words.join('').length,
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

/** Called when the last word is done. */
export function finishSong(): void {
  stopDemo()
  useSongs.getState().patch({ status: 'finished', finishedAt: performance.now() })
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
    submitWord()
    demoTimer = window.setTimeout(demoStep, DEMO_WORD_GAP_MS)
  }
}

// ---------- What comes next ----------

interface Expected {
  /** The letter to type next. */
  char: string
  /** The melody note it will play. */
  note: string
  /** The current word is complete, so the next letter starts a new word. */
  atWordEnd: boolean
}

export function expected(): Expected | null {
  const song = currentSong()
  if (!song) return null
  const { words, wordIndex, typed } = useTyping.getState()
  const word = words[wordIndex]
  if (word === undefined) return null
  const atWordEnd = typed.length >= word.length
  const char = atWordEnd ? words[wordIndex + 1]?.[0] : word[typed.length]
  if (!char) return null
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

// ---------- Piano input ----------

/** How many pointers hold each note we started, so release only ends our own notes. */
const sounding = new Map<string, number>()

/**
 * Piano key presses. In Practice the piano is an input: the right key types
 * the next letter, a wrong key is refused. Otherwise keys just play.
 */
export function pianoNoteOn(note: string, velocity: number): void {
  const { currentId, status, mode } = useSongs.getState()
  if (currentId && status === 'playing' && mode === 'practice') {
    const next = expected()
    if (!next) return
    if (note === next.note) {
      if (next.atWordEnd) submitWord()
      typeChar(next.char)
    } else {
      useTyping.getState().reject()
      usePiano.getState().flashWrong(note)
      playMistake()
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
