import { onKeystroke, onWordComplete, resetMusic } from '../audio/music'
import { useTyping } from '../store/typing'

/** Glues typing state to the music engine. */

export function typeChar(char: string): void {
  const result = useTyping.getState().type(char)
  if (result) onKeystroke(char, result.correct, result.wpm)
}

export function submitWord(): void {
  const result = useTyping.getState().submitWord()
  if (result) onWordComplete(result.perfect, result.wordIndex, result.wpm)
}

export function restart(): void {
  useTyping.getState().reset()
  resetMusic()
}

/** Keys that a focused control (button, piano key, slider) uses for itself. */
const CONTROL_KEYS = new Set([' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

/** Window-level key handler. Returns true when the key was used for typing. */
export function handleKeyDown(e: KeyboardEvent): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false

  const target = e.target instanceof Element ? e.target : null
  // Let focused controls keep their own keys. Letters still type, so clicking
  // a button or piano key does not stop the typing.
  const control = target?.closest('button, a, select, textarea, input, [role="slider"]')
  if (control && !control.hasAttribute('data-typing-input')) {
    if (control.matches('input, select, textarea') || CONTROL_KEYS.has(e.key)) return false
  }
  // Esc closes an open menu first, it should not also restart the session.
  if (e.key === 'Escape' && document.querySelector(':popover-open')) return false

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
