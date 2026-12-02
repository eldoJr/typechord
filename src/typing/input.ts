import { onKeystroke, onWordComplete, playMistake, playSongStep, resetMusic, stepSongBack } from '../audio/music'
import { acceptsUserTyping, backToDetails, closeSong, finishSong, startSong, toggleDemoPause } from '../songs/session'
import { useSongs } from '../store/songs'
import { useTyping } from '../store/typing'

const songRunning = () => {
  const { currentId, status } = useSongs.getState()
  return currentId !== null && status === 'playing'
}

/**
 * Glues typing state to the music engine and the song session. `wrongNote`
 * is the piano key that was played, when a wrong piano key typed this.
 */
export function typeChar(char: string, wrongNote?: string): void {
  const typing = useTyping.getState()
  const word = typing.words[typing.wordIndex]
  // In a song, a letter where the space belongs is a wrong space.
  if (songRunning() && word !== undefined && typing.typed.length >= word.length) {
    wrongSpace(wrongNote)
    return
  }
  const result = typing.type(char)
  if (!result) return
  onKeystroke(char, result.correct, result.wpm, result.rejected, wrongNote)

  // A song ends on its last letter, with no Space needed.
  const after = useTyping.getState()
  const current = after.words[after.wordIndex]
  if (after.finite && after.wordIndex === after.words.length - 1 && after.typed.length === current.length) {
    submitWord()
  }
}

/**
 * The Space key. In a song a space is a note too: at the end of a word it
 * plays the next melody note and moves on; in the middle of a word it is a
 * wrong letter. In free play it finishes the word.
 */
export function typeSpace(wrongNote?: string): void {
  if (!songRunning()) {
    submitWord()
    return
  }
  const typing = useTyping.getState()
  const word = typing.words[typing.wordIndex]
  if (word === undefined) return
  if (typing.typed.length < word.length) {
    typeChar(' ', wrongNote)
    return
  }
  if (wrongNote) {
    wrongSpace(wrongNote)
    return
  }
  playSongStep(true, typing.wpm, undefined, true)
  submitWord()
}

/** A wrong key where a space belongs: refused in Practice, a wrong note in Play Along. */
function wrongSpace(wrongNote?: string): void {
  const typing = useTyping.getState()
  if (typing.strict) {
    typing.reject()
    playMistake()
    return
  }
  typing.miss()
  playSongStep(false, typing.wpm, wrongNote, true)
  submitWord()
}

export function submitWord(): void {
  const result = useTyping.getState().submitWord()
  if (!result) return
  onWordComplete(result.perfect, result.wordIndex, result.wpm)
  const { finite, wordIndex, words } = useTyping.getState()
  if (finite && wordIndex >= words.length) finishSong()
}

/** Restart: the song from the top when one is running, otherwise fresh words. */
export function restart(): void {
  const { currentId, status } = useSongs.getState()
  if (currentId && status !== 'ready') {
    startSong()
    return
  }
  useTyping.getState().reset()
  resetMusic()
}

/** Keys that a focused control (button, piano key, slider) uses for itself. */
const CONTROL_KEYS = new Set([' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

/** Song shortcuts: Enter starts, Esc steps back, Space pauses the demo. Returns true when handled. */
function handleSongKey(e: KeyboardEvent): boolean {
  const { currentId, status, mode } = useSongs.getState()
  if (!currentId) return false

  if (e.key === 'Escape') {
    if (status === 'ready') closeSong()
    else backToDetails()
    return true
  }
  if (e.key === 'Enter' && (status === 'ready' || status === 'finished')) {
    startSong()
    return true
  }
  if (e.key === ' ' && mode === 'demo' && (status === 'playing' || status === 'paused')) {
    toggleDemoPause()
    return true
  }
  // Swallow typing keys while the song is not taking input (details, results, demo).
  return !acceptsUserTyping() && (e.key.length === 1 || e.key === 'Backspace')
}

/** Window-level key handler. Returns true when the key was used. */
export function handleKeyDown(e: KeyboardEvent): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false

  const target = e.target instanceof Element ? e.target : null
  // Let focused controls keep their own keys. Letters still type, so clicking
  // a button or piano key does not stop the typing.
  const control = target?.closest('button, a, select, textarea, input, [role="slider"]')
  if (control && !control.hasAttribute('data-typing-input')) {
    if (control.matches('input, select, textarea') || CONTROL_KEYS.has(e.key)) return false
    // Typing a letter means the user has moved on from the control (often one
    // they just clicked, such as Restart). Let go of it, so the Space that
    // ends the word types instead of pressing the control again.
    if (e.key.length === 1 && control instanceof HTMLElement) control.blur()
  }
  // Esc closes an open menu first, it should not also do anything else.
  if (e.key === 'Escape' && document.querySelector(':popover-open')) return false

  if (handleSongKey(e)) {
    e.preventDefault()
    return true
  }

  if (e.key === 'Escape') {
    restart()
  } else if (e.key === 'Backspace') {
    if (useTyping.getState().typed) stepSongBack()
    useTyping.getState().backspace()
  } else if (e.key === ' ') {
    typeSpace()
  } else if (e.key.length === 1) {
    typeChar(e.key)
  } else {
    return false
  }
  e.preventDefault()
  return true
}
