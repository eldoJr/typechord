import { memo, useEffect, useRef } from 'react'
import { handleKeyDown, submitWord, typeChar } from '../typing/input'
import { useTyping } from '../store/typing'

/** Words shown at once. The view flips to the next set when the last one is done. */
const CHUNK = 10

/**
 * The words to type. Keys are captured on the window, so there is nothing to
 * click first. A hidden input lets phones bring up their keyboard.
 */
export function TypingArea() {
  const words = useTyping((s) => s.words)
  const typedWords = useTyping((s) => s.typedWords)
  const wordIndex = useTyping((s) => s.wordIndex)
  const typed = useTyping((s) => s.typed)
  const tick = useTyping((s) => s.tick)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => void handleKeyDown(e)
    window.addEventListener('keydown', onKey)
    const timer = window.setInterval(tick, 500)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearInterval(timer)
    }
  }, [tick])

  const chunkIndex = Math.floor(wordIndex / CHUNK)
  const start = chunkIndex * CHUNK

  return (
    <div className="typing" onClick={() => inputRef.current?.focus()}>
      <input
        ref={inputRef}
        className="sr-only"
        data-typing-input
        aria-label="Typing input"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        // Soft keyboards often send no usable keydown, so read the text they insert.
        onInput={(e) => {
          const { data, inputType } = e.nativeEvent as InputEvent
          if (inputType === 'deleteContentBackward') useTyping.getState().backspace()
          else if (data) {
            for (const ch of data) {
              if (ch === ' ') submitWord()
              else typeChar(ch)
            }
          }
          e.currentTarget.value = ''
        }}
      />
      <div key={chunkIndex} className="typing__chunk">
        {words.slice(start, start + CHUNK).map((word, i) => {
          const index = start + i
          const status = index < wordIndex ? 'done' : index === wordIndex ? 'current' : 'next'
          return (
            <Word
              key={index}
              word={word}
              status={status}
              typed={status === 'done' ? typedWords[index] : status === 'current' ? typed : ''}
            />
          )
        })}
      </div>
    </div>
  )
}

interface WordProps {
  word: string
  status: 'done' | 'current' | 'next'
  typed: string
}

const Word = memo(function Word({ word, status, typed }: WordProps) {
  const flawed = status === 'done' && typed !== word

  return (
    <span className={`word ${flawed ? 'word--flawed' : ''}`} aria-label={word}>
      {[...word].map((char, i) => {
        let state = ''
        if (i < typed.length) state = typed[i] === char ? 'ok' : 'bad'
        const caret = status === 'current' && i === typed.length
        return (
          <span key={i} aria-hidden className={`letter ${state} ${caret ? 'is-caret' : ''}`}>
            {char}
          </span>
        )
      })}
      {status === 'current' && typed.length >= word.length && <span aria-hidden className="caret-end" />}
    </span>
  )
})
