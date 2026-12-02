import { AnimatePresence, motion } from 'framer-motion'
import { noteOff, noteOn } from '../audio/engine'
import { useMusic } from '../store/music'
import { useSettings } from '../store/settings'
import { useTyping } from '../store/typing'
import { Aurora } from './Aurora'
import { Header } from './header/Header'
import { Piano } from './piano/Piano'
import { StatsBar } from './StatsBar'
import { TypingArea } from './TypingArea'
import { VariableWord } from './VariableWord'

/** Main screen: stats on top, words in the middle, piano at the bottom. */
export function Stage() {
  const hue = useMusic((s) => s.chord.hue)
  const hasStarted = useTyping((s) => s.keystrokes > 0)
  const labels = useSettings((s) => s.labels)

  return (
    <main
      className="hue-scope relative grid min-h-dvh grid-rows-[auto_auto_1fr_auto] overflow-hidden"
      style={{ '--accent-hue': hue } as React.CSSProperties}
    >
      <Aurora />
      <Header />
      <div className="relative z-10">
        <StatsBar />
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center gap-6 py-8">
        {/* Fixed height, so the words do not jump when the prompt leaves. */}
        <div className="grid h-[clamp(4rem,10vw,7rem)] place-items-center">
          <AnimatePresence>
            {!hasStarted && (
              <motion.div
                key="prompt"
                exit={{ opacity: 0, y: -16, filter: 'blur(8px)' }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <VariableWord text="Start typing" delay={0.5} className="text-[clamp(2.5rem,7vw,5rem)]" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <TypingArea />
      </div>

      <div className="relative z-10">
        <Piano onNoteOn={noteOn} onNoteOff={noteOff} labels={labels} />
      </div>
    </main>
  )
}
