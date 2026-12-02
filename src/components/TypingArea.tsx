import { memo, useEffect, useRef } from 'react'
import { acceptsUserTyping } from '../songs/session'
import { submitWord, typeChar } from '../typing/input'
import { SONG_BY_ID } from '../songs/library'
import { useSongs } from '../store/songs'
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
  const hasStarted = useTyping((s) => s.keystrokes > 0)
  const custom = useTyping((s) => s.customWords !== null)
  const song = useSongs((s) => (s.currentId ? SONG_BY_ID.get(s.currentId) : undefined))
  const inputRef = useRef<HTMLInputElement>(null)

  const mode = useSongs((s) => s.mode)
  const paused = useSongs((s) => s.status === 'paused')
  const rejectCount = useTyping((s) => s.rejectCount)

  // Keeps WPM decaying while idle. Keys themselves are read in Stage.
  useEffect(() => {
    const timer = window.setInterval(tick, 500)
    return () => window.clearInterval(timer)
  }, [tick])

  const chunkIndex = Math.floor(wordIndex / CHUNK)
  const start = chunkIndex * CHUNK
  const done = wordIndex - start

  return (
    <>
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
            if (!acceptsUserTyping()) {
              e.currentTarget.value = ''
              return
            }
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
                rejectCount={status === 'current' ? rejectCount : 0}
              />
            )
          })}
        </div>
      </div>

      <div className="deck__foot">
        <div
          className="deck__progress"
          role="progressbar"
          aria-label="Words in this line"
          aria-valuemin={0}
          aria-valuemax={CHUNK}
          aria-valuenow={done}
        >
          <span style={{ '--progress': done / CHUNK } as React.CSSProperties} />
        </div>
        <p className="deck__hint">
          {song ? (
            <SongHint mode={mode} paused={paused} started={hasStarted} />
          ) : hasStarted ? (
            <>
              <kbd>Space</kbd> next word <span aria-hidden>·</span> <kbd>Esc</kbd> restart
            </>
          ) : (
            <>Start typing. Every letter plays a note, every word a chord.</>
          )}
        </p>
        <span className="deck__source">{song ? `♪ ${song.title}` : custom ? 'Your text' : 'Random words'}</span>
      </div>
    </>
  )
}

interface WordProps {
  word: string
  status: 'done' | 'current' | 'next'
  typed: string
  rejectCount: number
}

const Word = memo(function Word({ word, status, typed, rejectCount }: WordProps) {
  const flawed = status === 'done' && typed !== word

  return (
    <span className={`word ${flawed ? 'word--flawed' : ''}`} aria-label={word}>
      {[...word].map((char, i) => {
        let state = ''
        if (i < typed.length) state = typed[i] === char ? 'ok' : 'bad'
        const caret = status === 'current' && i === typed.length
        // Practice refuses wrong letters: the letter waiting to be typed shakes. The key replays it.
        const shake = caret && rejectCount > 0
        return (
          <span
            key={shake ? `${i}:${rejectCount}` : i}
            aria-hidden
            className={`letter ${state} ${caret ? 'is-caret' : ''} ${shake ? 'is-refused' : ''}`}
          >
            {char}
          </span>
        )
      })}
      {status === 'current' && typed.length >= word.length && <span aria-hidden className="caret-end" />}
    </span>
  )
})

const SONG_HINTS = {
  demo: 'Listen along. The song types itself.',
  playalong: 'Type the words. The highlighted piano key is the next note.',
  practice: 'Type, or play the highlighted key. A wrong letter or key stops you.',
} as const

function SongHint({ mode, paused, started }: { mode: keyof typeof SONG_HINTS; paused: boolean; started: boolean }) {
  if (mode === 'demo') {
    return (
      <>
        {paused ? 'Paused.' : SONG_HINTS.demo} <kbd>Space</kbd> {paused ? 'resume' : 'pause'}{' '}
        <span aria-hidden>·</span> <kbd>Esc</kbd> modes
      </>
    )
  }
  return started ? (
    <>
      <kbd>Space</kbd> next word <span aria-hidden>·</span> <kbd>Esc</kbd> modes
    </>
  ) : (
    <>{SONG_HINTS[mode]}</>
  )
}
