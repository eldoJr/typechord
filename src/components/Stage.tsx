import { motion, useReducedMotion } from 'framer-motion'
import { noteOff, noteOn } from '../audio/engine'
import { useMusic } from '../store/music'
import { useSettings } from '../store/settings'
import { Aurora } from './Aurora'
import { Header } from './header/Header'
import { Piano } from './piano/Piano'
import { StatsBar } from './StatsBar'
import { TypingArea } from './TypingArea'

/** Main screen: header, the typing deck in the middle, piano at the bottom. */
export function Stage() {
  const hue = useMusic((s) => s.chord.hue)
  const reduce = useReducedMotion()
  const labels = useSettings((s) => s.labels)

  return (
    <main
      className="hue-scope relative grid min-h-dvh grid-rows-[auto_1fr_auto] overflow-hidden"
      style={{ '--accent-hue': hue } as React.CSSProperties}
    >
      <Aurora />
      <Header />
      {/* The deck sits centered in the space between the header and the piano. */}
      <div className="relative z-10 grid place-items-center px-4 py-6 sm:px-8">
        <motion.section
          aria-label="Typing"
          className="deck"
          initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <StatsBar />
          <TypingArea />
        </motion.section>
      </div>

      <div className="relative z-10">
        <Piano onNoteOn={noteOn} onNoteOff={noteOff} labels={labels} />
      </div>
    </main>
  )
}
