import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePiano } from '../../store/piano'
import { buildSlots, chromaticOrder, spokenName } from './keys'
import { useKeyboardRange } from './useKeyboardRange'

interface PianoProps {
  onNoteOn: (note: string, velocity: number) => void
  onNoteOff: (note: string) => void
  /** Which keys show their note name. */
  labels?: 'c' | 'all' | 'none'
}

const DEFAULT_FOCUS = 'C4'

/** Lower on the key means louder, like pressing nearer the front of a real key. */
function velocityAt(e: React.PointerEvent, el: Element): number {
  const box = el.getBoundingClientRect()
  const t = (e.clientY - box.top) / box.height
  return 0.35 + 0.65 * Math.min(1, Math.max(0, t))
}

/**
 * Virtual piano. Play it with a mouse, finger (drag across keys to glide) or
 * the keyboard (Tab to the piano, arrow keys to move, Space/Enter to play).
 * Highlighting comes from the shared piano store, so notes triggered
 * elsewhere (such as by typing) light up the same keys.
 */
export function Piano({ onNoteOn, onNoteOff, labels = 'c' }: PianoProps) {
  const range = useKeyboardRange()
  const slots = useMemo(() => buildSlots(range), [range])
  const order = useMemo(() => chromaticOrder(slots), [slots])

  const rootRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, string>())
  const keyboardNote = useRef<string | null>(null)
  const [focusNote, setFocusNote] = useState(DEFAULT_FOCUS)
  // Roving tabindex: exactly one key is in the tab order.
  const tabNote = order.includes(focusNote) ? focusNote : (order.find((n) => n === DEFAULT_FOCUS) ?? order[0])

  const noteAt = (e: React.PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-note]')
    return el ? { note: el.dataset.note!, el } : null
  }

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    const hit = noteAt(e)
    if (!hit) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, hit.note)
    onNoteOn(hit.note, velocityAt(e, hit.el))
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    const previous = pointers.current.get(e.pointerId)
    if (previous === undefined) return
    const hit = noteAt(e)
    if (!hit || hit.note === previous) return
    onNoteOff(previous)
    pointers.current.set(e.pointerId, hit.note)
    onNoteOn(hit.note, velocityAt(e, hit.el))
  }

  const handlePointerEnd = (e: React.PointerEvent) => {
    const note = pointers.current.get(e.pointerId)
    if (note === undefined) return
    pointers.current.delete(e.pointerId)
    onNoteOff(note)
  }

  const focusKey = useCallback((note: string) => {
    setFocusNote(note)
    rootRef.current?.querySelector<HTMLElement>(`[data-note="${CSS.escape(note)}"]`)?.focus()
  }, [])

  const releaseKeyboardNote = useCallback(() => {
    if (keyboardNote.current === null) return
    onNoteOff(keyboardNote.current)
    keyboardNote.current = null
  }, [onNoteOff])

  const handleKeyDown = (e: React.KeyboardEvent, note: string) => {
    const index = order.indexOf(note)
    const move = (to: number) => {
      e.preventDefault()
      focusKey(order[Math.min(order.length - 1, Math.max(0, to))])
    }
    switch (e.key) {
      case 'ArrowRight': return move(index + 1)
      case 'ArrowLeft': return move(index - 1)
      case 'Home': return move(0)
      case 'End': return move(order.length - 1)
      case ' ':
      case 'Enter':
        e.preventDefault()
        if (e.repeat || keyboardNote.current !== null) return
        keyboardNote.current = note
        onNoteOn(note, 0.8)
    }
  }

  const handleKeyUp = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') releaseKeyboardNote()
  }

  // Release anything still held if the piano unmounts.
  useEffect(() => {
    const held = pointers.current
    return () => {
      held.forEach((note) => onNoteOff(note))
      held.clear()
      releaseKeyboardNote()
    }
  }, [onNoteOff, releaseKeyboardNote])

  const showLabel = (note: string) => labels === 'all' || (labels === 'c' && note.startsWith('C') && !note.includes('#'))

  return (
    <div className="piano" role="group" aria-label="Piano keyboard">
      <div className="piano__rail" aria-hidden />
      <div
        ref={rootRef}
        className="piano__keys"
        // Keep focus where it is, so Space after a click still submits a typed word.
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyUp={handleKeyUp}
      >
        {slots.map((slot, i) => (
          <div key={slot.white} className="piano__slot" style={{ '--i': i } as React.CSSProperties}>
            <PianoKey
              note={slot.white}
              kind="white"
              label={showLabel(slot.white) ? slot.white : undefined}
              tabbable={slot.white === tabNote}
              onFocus={setFocusNote}
              onKeyDown={handleKeyDown}
              onBlur={releaseKeyboardNote}
            />
            {slot.black && (
              <PianoKey
                note={slot.black}
                kind="black"
                label={labels === 'all' ? slot.black : undefined}
                tabbable={slot.black === tabNote}
                onFocus={setFocusNote}
                onKeyDown={handleKeyDown}
                onBlur={releaseKeyboardNote}
              />
            )}
          </div>
        ))}
      </div>
      {/* The key slip below the keys, like the front of a real keyboard. */}
      <div className="piano__front" aria-hidden />
    </div>
  )
}

interface PianoKeyProps {
  note: string
  kind: 'white' | 'black'
  label?: string
  tabbable: boolean
  onFocus: (note: string) => void
  onKeyDown: (e: React.KeyboardEvent, note: string) => void
  onBlur: () => void
}

const PianoKey = memo(function PianoKey({ note, kind, label, tabbable, onFocus, onKeyDown, onBlur }: PianoKeyProps) {
  const pressed = usePiano((s) => (s.pressed[note] ?? 0) > 0)
  const hinted = usePiano((s) => s.hint === note)
  const wrong = usePiano((s) => s.wrong === note)

  return (
    <button
      type="button"
      className={`piano__key piano__key--${kind}`}
      data-note={note}
      data-hint={hinted || undefined}
      data-wrong={wrong || undefined}
      aria-label={hinted ? `${spokenName(note)}, next note` : spokenName(note)}
      aria-pressed={pressed}
      tabIndex={tabbable ? 0 : -1}
      onFocus={() => onFocus(note)}
      onBlur={onBlur}
      onKeyDown={(e) => onKeyDown(e, note)}
    >
      {label && <span className="piano__label" aria-hidden>{label}</span>}
    </button>
  )
})
