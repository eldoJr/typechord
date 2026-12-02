import { useEffect } from 'react'
import { SONG_BY_ID } from '../songs/library'
import { pianoNoteOff, pianoNoteOn } from '../songs/session'
import { useMusic } from '../store/music'
import { useSettings } from '../store/settings'
import { useSongs } from '../store/songs'
import { handleKeyDown } from '../typing/input'
import { Aurora } from './Aurora'
import { Deck } from './Deck'
import { Header } from './header/Header'
import { Piano } from './piano/Piano'

/** Main screen: header, the deck in the middle, piano at the bottom. */
export function Stage() {
  const chordHue = useMusic((s) => s.chord.hue)
  // A selected song tints the whole screen in its own color.
  const songHue = useSongs((s) => (s.currentId ? SONG_BY_ID.get(s.currentId)?.hue : undefined))
  const labels = useSettings((s) => s.labels)

  // Keys are read on the window, so typing works without clicking anything first.
  // It lives here, not in the deck, because the deck swaps its views.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => void handleKeyDown(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <main
      className="hue-scope relative grid min-h-dvh grid-rows-[auto_1fr_auto] overflow-hidden"
      style={{ '--accent-hue': songHue ?? chordHue } as React.CSSProperties}
    >
      <Aurora />
      <Header />

      {/* The deck sits centered in the space between the header and the piano. */}
      <div className="relative z-10 grid place-items-center px-4 py-6 sm:px-8">
        <Deck />
      </div>

      <div className="relative z-10">
        <Piano onNoteOn={pianoNoteOn} onNoteOff={pianoNoteOff} labels={labels} />
      </div>
    </main>
  )
}
