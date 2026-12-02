import { useApp } from '../store/app'

/** Lets users stop the ambient background animation (WCAG 2.2.2). */
export function MotionToggle() {
  const paused = useApp((s) => s.motionPaused)
  const toggle = useApp((s) => s.toggleMotion)

  return (
    <button
      type="button"
      onClick={toggle}
      className="absolute end-5 top-5 z-10 cursor-pointer rounded-full border border-border bg-transparent px-4 py-2 text-xs tracking-wide text-fg-muted transition-colors hover:text-fg"
    >
      {paused ? 'Play motion' : 'Pause motion'}
    </button>
  )
}
