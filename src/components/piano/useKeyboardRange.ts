import { useSyncExternalStore } from 'react'
import { useSettings } from '../../store/settings'
import type { KeyboardRange } from './keys'

const RANGES = {
  small: { startOctave: 4, octaves: 2 },
  medium: { startOctave: 3, octaves: 3 },
  large: { startOctave: 2, octaves: 5 },
} satisfies Record<string, KeyboardRange>

type Size = keyof typeof RANGES

const FIXED: Record<2 | 3 | 5, KeyboardRange> = {
  2: RANGES.small,
  3: RANGES.medium,
  5: RANGES.large,
}

const mediumQuery = window.matchMedia('(min-width: 640px)')
const largeQuery = window.matchMedia('(min-width: 1100px)')

function subscribe(onChange: () => void) {
  mediumQuery.addEventListener('change', onChange)
  largeQuery.addEventListener('change', onChange)
  return () => {
    mediumQuery.removeEventListener('change', onChange)
    largeQuery.removeEventListener('change', onChange)
  }
}

function getSize(): Size {
  if (largeQuery.matches) return 'large'
  if (mediumQuery.matches) return 'medium'
  return 'small'
}

/** Octaves to show: the user's choice, or by screen width (2 phone, 3 tablet, 5 desktop). */
export function useKeyboardRange(): KeyboardRange {
  const size = useSyncExternalStore(subscribe, getSize)
  const setting = useSettings((s) => s.octaves)
  return setting === 'auto' ? RANGES[size] : FIXED[setting]
}
