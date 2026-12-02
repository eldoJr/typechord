import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion'
import { useEffect, useRef } from 'react'

const WEIGHT_BASE = 300
const WEIGHT_PEAK = 800
/** Pointer distance (px) at which a letter starts to react. */
const REACH = 220

interface VariableWordProps {
  text: string
  /** Seconds before the entrance starts. */
  delay?: number
  className?: string
}

/**
 * A heading whose letters rise in one by one, sweep through a weight wave,
 * and then swell as the pointer moves close to them.
 */
export function VariableWord({ text, delay = 0, className }: VariableWordProps) {
  const reduce = useReducedMotion()

  return (
    <h1
      aria-label={text}
      className={`flex select-none flex-wrap justify-center font-display leading-none ${className ?? ''}`}
    >
      {[...text].map((char, i) =>
        char === ' ' ? (
          <span key={i} aria-hidden className="inline-block w-[0.3em]" />
        ) : (
          <Letter key={i} char={char} index={i} delay={delay} reduce={!!reduce} />
        ),
      )}
    </h1>
  )
}

interface LetterProps {
  char: string
  index: number
  delay: number
  reduce: boolean
}

function Letter({ char, index, delay, reduce }: LetterProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const target = useMotionValue(WEIGHT_BASE)
  const weight = useSpring(target, { stiffness: 220, damping: 20 })
  const variation = useTransform(
    weight,
    (w) => `"wght" ${Math.round(w)}, "opsz" 144, "SOFT" 100`,
  )

  useEffect(() => {
    if (reduce) return
    const el = ref.current
    if (!el) return

    const onMove = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      const dx = e.clientX - (box.left + box.width / 2)
      const dy = e.clientY - (box.top + box.height / 2)
      const closeness = Math.max(0, 1 - Math.hypot(dx, dy) / REACH)
      target.set(WEIGHT_BASE + (WEIGHT_PEAK - WEIGHT_BASE) * closeness ** 2)
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    // One-time weight wave after the entrance.
    const start = (delay + 0.9 + index * 0.08) * 1000
    const up = window.setTimeout(() => target.set(WEIGHT_PEAK), start)
    const down = window.setTimeout(() => target.set(WEIGHT_BASE), start + 380)

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.clearTimeout(up)
      window.clearTimeout(down)
    }
  }, [reduce, delay, index, target])

  return (
    <motion.span
      ref={ref}
      aria-hidden
      className="inline-block"
      style={{ fontVariationSettings: reduce ? undefined : variation }}
      initial={reduce ? false : { y: '60%', opacity: 0, filter: 'blur(12px)' }}
      animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
      transition={{
        duration: 1.1,
        delay: delay + index * 0.06,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {char}
    </motion.span>
  )
}
