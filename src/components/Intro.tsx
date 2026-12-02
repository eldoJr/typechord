import {
  animate,
  motion,
  type MotionStyle,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion'
import { useCallback, useEffect } from 'react'
import { initAudio } from '../audio/engine'
import { useApp } from '../store/app'
import { Aurora } from './Aurora'
import { MotionToggle } from './MotionToggle'
import { VariableWord } from './VariableWord'

const RINGS = [0, 1, 2, 3]
/** Bar heights (%) for the piano-key strip: a soft wave. */
const KEYS = Array.from({ length: 28 }, (_, i) =>
  Math.round(35 + 55 * Math.abs(Math.sin(i * 0.55))),
)

/** Keys that should not start the app. */
const IGNORED_KEYS = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape', 'CapsLock'])

/**
 * Opening screen. Click or press any key to start. The screen closes with a
 * circular wipe centered on the pointer, which also unlocks audio.
 */
export function Intro() {
  const setPhase = useApp((s) => s.setPhase)
  const reduce = useReducedMotion()

  // Pointer position drives both the spotlight and the wipe origin.
  const x = useMotionValue(window.innerWidth / 2)
  const y = useMotionValue(window.innerHeight / 2)
  const radius = useMotionValue(150) // vmax
  const clipPath = useMotionTemplate`circle(${radius}vmax at ${x}px ${y}px)`
  const spotlight = useMotionTemplate`radial-gradient(38rem circle at ${x}px ${y}px, var(--glow), transparent 60%)`

  const enter = useCallback(() => {
    if (useApp.getState().phase !== 'intro') return
    setPhase('leaving')
    initAudio().catch(() => {})
    animate(radius, 0, {
      duration: reduce ? 0.3 : 1.1,
      ease: [0.76, 0, 0.24, 1],
      onComplete: () => setPhase('ready'),
    })
  }, [radius, reduce, setPhase])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (IGNORED_KEYS.has(e.key) || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      enter()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enter])

  return (
    <motion.section
      aria-label="Welcome to TypeChord"
      className="hue-scope fixed inset-0 z-50 grid place-items-center overflow-hidden"
      style={{ clipPath, '--accent-hue': 265 } as MotionStyle}
      onPointerMove={(e) => {
        x.set(e.clientX)
        y.set(e.clientY)
      }}
    >
      <Aurora />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: spotlight }}
      />
      {RINGS.map((i) => (
        <div key={i} className="ring" style={{ '--i': i } as React.CSSProperties} aria-hidden />
      ))}

      <MotionToggle />

      <div className="relative z-10 flex flex-col items-center gap-8 px-6 text-center">
        <motion.p
          className="text-xs uppercase tracking-[0.4em] text-fg-subtle"
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          A typing instrument
        </motion.p>

        <VariableWord
          text="TypeChord"
          delay={0.3}
          className="text-[clamp(3.5rem,13vw,10rem)] tracking-tight"
        />

        <motion.p
          className="max-w-md text-balance text-lg text-fg-muted"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1.5, ease: [0.16, 1, 0.3, 1] }}
        >
          Every word you type becomes a melody. Every sentence, a chord.
        </motion.p>

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <button type="button" className="cta" onClick={enter}>
            <span className="cta-dot" aria-hidden />
            Press any key to begin
          </button>
          <p className="mt-4 text-xs text-fg-subtle">Best with sound on</p>
        </motion.div>
      </div>

      <div className="keystrip" aria-hidden>
        {KEYS.map((h, i) => (
          <i key={i} style={{ '--h': h, '--i': i } as React.CSSProperties} />
        ))}
      </div>
    </motion.section>
  )
}
