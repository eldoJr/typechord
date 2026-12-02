import { useCallback, useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  document.addEventListener('fullscreenchange', onChange)
  return () => document.removeEventListener('fullscreenchange', onChange)
}

const isActive = () => document.fullscreenElement !== null

export function useFullscreen() {
  const active = useSyncExternalStore(subscribe, isActive)
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen().catch(() => {})
  }, [])
  // iOS Safari has no fullscreen API for pages.
  return { active, toggle, supported: document.fullscreenEnabled }
}
