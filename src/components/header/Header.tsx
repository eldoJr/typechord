import {
  CircleDot,
  CircleHelp,
  ClipboardList,
  ListMusic,
  Maximize,
  Menu,
  Minimize,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion, type Transition } from 'framer-motion'
import { useRef, useState } from 'react'
import { useSettings } from '../../store/settings'
import { HelpPanel, MorePanel, SettingsPanel, SoundsPanel } from './panels'
import { PatchPicker } from './PatchPicker'
import { SongsBrowser } from './SongsBrowser'
import { TextPanel } from './TextPanel'
import { IconPopover, PopoverTool, Tool } from './Tool'
import { useFullscreen } from './useFullscreen'
import { VolumeFader } from './VolumeFader'

const ICON = 22

const SLIDE: Transition = { duration: 0.5, ease: [0.16, 1, 0.3, 1] }

/**
 * Top bar: volume fader and instrument display on the left, the seven tools
 * centered, utility icons on the right. Songs swaps the tools for a song
 * browser that slides in from the left divider; the tools slide away to the
 * right and come back from the right when Songs closes.
 */
export function Header() {
  const sustain = useSettings((s) => s.sustain)
  const setSettings = useSettings((s) => s.set)
  const fullscreen = useFullscreen()
  const [notepadOpen, setNotepadOpen] = useState(false)
  const [songsOpen, setSongsOpen] = useState(false)
  const reduce = useReducedMotion()
  // Where focus goes back to after closing the browser.
  const returnFocus = useRef(false)

  const openSongs = () => setSongsOpen(true)
  const closeSongs = () => {
    returnFocus.current = true
    setSongsOpen(false)
  }

  const fromLeft = reduce ? {} : { x: -32 }
  const fromRight = reduce ? {} : { x: 96 }

  return (
    <header className="app-header" data-songs={songsOpen}>
      <div className="app-header__section mixer">
        <VolumeFader />
        <PatchPicker />
      </div>

      {/* popLayout takes the leaving side out of the grid, so the new layout applies at once. */}
      <AnimatePresence mode="popLayout" initial={false}>
        {songsOpen ? (
          <motion.div
            key="songs"
            className="songs-bar"
            // Esc from anywhere in the bar closes it. The browser handles Esc in the search first.
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return
              e.stopPropagation()
              closeSongs()
            }}
            initial={{ opacity: 0, ...fromLeft }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, ...fromLeft }}
            transition={SLIDE}
          >
            <Tool
              icon={<ListMusic aria-hidden size={ICON} />}
              label="Songs"
              active
              aria-expanded
              aria-controls="songs-row"
              title="Close songs (Esc)"
              onClick={closeSongs}
            />
            <SongsBrowser onClose={closeSongs} />
          </motion.div>
        ) : (
          <motion.div
            key="tools"
            role="group"
            aria-label="Tools"
            className="app-header__tools"
            initial={{ opacity: 0, ...fromRight }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, ...fromRight }}
            transition={SLIDE}
          >
            <Tool
              ref={(el) => {
                if (el && returnFocus.current) {
                  returnFocus.current = false
                  el.focus({ preventScroll: true })
                }
              }}
              icon={<ListMusic aria-hidden size={ICON} />}
              label="Songs"
              active={false}
              aria-expanded={false}
              onClick={openSongs}
            />

            <PopoverTool id="sounds" icon={<Volume2 aria-hidden size={ICON} />} label="Sounds">
              <SoundsPanel />
            </PopoverTool>

            <Tool
              icon={<PedalIcon />}
              label="Sustain"
              active={sustain}
              aria-pressed={sustain}
              onClick={() => setSettings({ sustain: !sustain })}
            />

            <Tool
              icon={<ClipboardList aria-hidden size={ICON} />}
              label="Notepad"
              active={notepadOpen}
              aria-expanded={notepadOpen}
              aria-controls="text-panel"
              onClick={() => setNotepadOpen((o) => !o)}
            />

            <PopoverTool id="settings" icon={<SlidersHorizontal aria-hidden size={ICON} />} label="Settings">
              <SettingsPanel />
            </PopoverTool>

            <Tool
              icon={<CircleDot aria-hidden size={ICON} />}
              label="Recorder"
              active={false}
              aria-disabled="true"
              title="Coming in the next step"
            />

            <Tool
              icon={<MetronomeIcon />}
              label="Metronome"
              active={false}
              aria-disabled="true"
              title="Coming in the next step"
            />
          </motion.div>
        )}

        {!songsOpen && (
          <motion.div
            key="utils"
            role="group"
            aria-label="Display and help"
            className="app-header__utils"
            initial={{ opacity: 0, ...fromRight }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, ...fromRight }}
            transition={SLIDE}
          >
            {fullscreen.supported && (
              <button
                type="button"
                className="icon-btn"
                aria-label={fullscreen.active ? 'Exit full screen' : 'Enter full screen'}
                title={fullscreen.active ? 'Exit full screen' : 'Enter full screen'}
                onClick={fullscreen.toggle}
              >
                {fullscreen.active ? <Minimize aria-hidden size={18} /> : <Maximize aria-hidden size={18} />}
              </button>
            )}
            <IconPopover id="help" icon={<CircleHelp aria-hidden size={18} />} label="Keyboard shortcuts">
              <HelpPanel />
            </IconPopover>
            <IconPopover id="more" icon={<Menu aria-hidden size={18} />} label="More">
              <MorePanel />
            </IconPopover>
          </motion.div>
        )}
      </AnimatePresence>

      <TextPanel open={notepadOpen} />
    </header>
  )
}

/** Sustain pedal. */
function PedalIcon() {
  return (
    <svg
      width={ICON}
      height={ICON}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 16 15 11l5.5 2c.9.35 1.5 1.1 1.5 2.1 0 1.1-.8 1.9-1.9 1.9H5c-1.2 0-2-.8-2-1.9z" />
      <path d="M15 11 13 6H9" />
    </svg>
  )
}

/** Metronome: a tapered body with a swinging arm. */
function MetronomeIcon() {
  return (
    <svg
      width={ICON}
      height={ICON}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M8.5 21 10.5 3h3l2 18z" />
      <path d="m12 16 4-9" />
      <path d="M6.5 21h11" />
    </svg>
  )
}
