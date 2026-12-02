import { useRef } from 'react'
import { useSettings } from '../../store/settings'

/** One segment per 10%. Index 0 is the bottom segment. */
const SEGMENTS = Array.from({ length: 10 }, (_, i) => i)
const STEP = 0.05

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * Volume as a vertical LED meter. Drag anywhere on it, scroll over it, or
 * focus it and use the arrow keys. The lit segments are the level, so the
 * scale and the value always line up.
 */
export function VolumeFader() {
  const volume = useSettings((s) => s.volume)
  const muted = useSettings((s) => s.muted)
  const setVolume = useSettings((s) => s.setVolume)
  const ref = useRef<HTMLDivElement>(null)

  // A volume saved as muted shows at zero until it changes, which also unmutes.
  const level = muted ? 0 : volume
  const percent = Math.round(level * 100)

  const setFromPointer = (clientY: number) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    setVolume(Math.round(clamp01(1 - (clientY - box.top) / box.height) * 100) / 100)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const next: Record<string, number> = {
      ArrowUp: level + STEP,
      ArrowRight: level + STEP,
      ArrowDown: level - STEP,
      ArrowLeft: level - STEP,
      PageUp: level + 0.1,
      PageDown: level - 0.1,
      Home: 0,
      End: 1,
    }
    if (!(e.key in next)) return
    e.preventDefault()
    setVolume(Math.round(clamp01(next[e.key]) * 100) / 100)
  }

  return (
    <div className="volume">
      <div
        ref={ref}
        className="volume__meter"
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        title={muted ? 'Volume: muted' : `Volume: ${percent}%`}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={muted ? 'Muted' : `${percent}%`}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          setFromPointer(e.clientY)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) setFromPointer(e.clientY)
        }}
        onWheel={(e) => {
          if (e.deltaY !== 0) setVolume(Math.round(clamp01(level + (e.deltaY < 0 ? STEP : -STEP)) * 100) / 100)
        }}
        onKeyDown={handleKeyDown}
      >
        {SEGMENTS.map((i) => (
          <i
            key={i}
            aria-hidden
            data-on={level > i / 10 + 0.001}
            style={{ '--seg': i / (SEGMENTS.length - 1) } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  )
}
