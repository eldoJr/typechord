import { onKeystroke, onWordComplete, resetMusic } from '../audio/music'
import {
  acceptsUserTyping,
  backToDetails,
  closeSong,
  finishSong,
  startSong,
  toggleDemoPause,
} from '../songs/session'
import { useSongs } from '../store/songs'
import { useTyping } from '../store/typing'

/** Glues typing state to the music engine and the song session. */

export function typeChar(char: string): void {
  const typing = useTyping.getState()
  const result = typing.type(char)
  if (!result) return
  onKeystroke(char, result.correct, result.wpm)

  // A song ends on its last letter, with no Space needed.
  const after = useTyping.getState()
  const word = after.words[after.wordIndex]
  if (after.finite && after.wordIndex === after.words.length - 1 && after.typed.length === word.length) {
    submitWord()
  }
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
    useTyping.getState().backspace()
  } else if (e.key === ' ') {
    submitWord()
  } else if (e.key.length === 1) {
    typeChar(e.key)
  } else {
    return false
  }
  e.preventDefault()
  return true
}
