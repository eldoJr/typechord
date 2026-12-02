import { ClipboardPaste, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { resetMusic } from '../../audio/music'
import { closeSong } from '../../songs/session'
import { useTyping } from '../../store/typing'
import { parseText } from '../../typing/words'

/**
 * Notepad: paste lyrics, a poem or anything else and type it instead of
 * random words. The text loops when you reach the end.
 */
export function TextPanel({ open }: { open: boolean }) {
  const [text, setText] = useState('')
  const active = useTyping((s) => s.customWords !== null)

  const start = () => {
    const words = parseText(text)
    if (words.length === 0) return
    closeSong()
    useTyping.getState().setCustomWords(words)
    resetMusic()
    // Hand the keyboard back to the typing area.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  const clear = () => {
    setText('')
    if (useTyping.getState().customWords) {
      useTyping.getState().setCustomWords(null)
      resetMusic()
    }
  }

  const paste = async () => {
    try {
      setText(await navigator.clipboard.readText())
    } catch {
      // Clipboard access was denied. The text box still accepts a normal paste.
    }
  }

  return (
    <section id="text-panel" className="notes" aria-label="Notepad" hidden={!open}>
      <h2 className="notes__title">Notepad: type your own text</h2>
      <div className="notes__body">
        <div className="notes__actions">
          <button
            type="button"
            className="notes__play"
            aria-label="Type this text"
            title="Type this text"
            disabled={!text.trim()}
            onClick={start}
          >
            <Play aria-hidden size={20} fill="currentColor" />
          </button>
          <div className="notes__small">
            <button type="button" className="notes__icon" aria-label="Paste from clipboard" title="Paste from clipboard" onClick={paste}>
              <ClipboardPaste aria-hidden size={16} />
            </button>
            <button type="button" className="notes__icon" aria-label="Clear text" title="Clear text" onClick={clear}>
              <Trash2 aria-hidden size={16} />
            </button>
          </div>
        </div>
        <textarea
          className="notes__input"
          data-active={active}
          value={text}
          rows={3}
          maxLength={10000}
          spellCheck={false}
          placeholder="Paste lyrics, a poem or any text to type (e.g. the first lines of a song)"
          aria-label="Text to type"
          onChange={(e) => setText(e.target.value)}
        />
      </div>
    </section>
  )
}
