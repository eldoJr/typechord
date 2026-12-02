import { CircleHelp, ClipboardList, Maximize, Menu, Minimize, SlidersHorizontal, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { useSettings } from '../../store/settings'
import { HelpPanel, MorePanel, SettingsPanel, SoundsPanel } from './panels'
import { PatchPicker } from './PatchPicker'
import { TextPanel } from './TextPanel'
import { IconPopover, PopoverTool, Tool } from './Tool'
import { useFullscreen } from './useFullscreen'
import { VolumeFader } from './VolumeFader'

const ICON = 22

/**
 * Top bar laid out like a hardware panel: brand, volume fader and instrument
 * display, a strip of labelled tools, and utility icons on the right.
 */
export function Header() {
  const sustain = useSettings((s) => s.sustain)
  const setSettings = useSettings((s) => s.set)
  const fullscreen = useFullscreen()
  const [notepadOpen, setNotepadOpen] = useState(false)

  return (
    <header className="app-header">
      <div className="app-header__section brand">
        <BrandMark />
        <div className="brand__text">
          <span className="brand__name">TypeChord</span>
          <span className="brand__tagline">Type · Hear · Play</span>
        </div>
      </div>

      <div className="app-header__section mixer">
        <VolumeFader />
        <PatchPicker />
      </div>

      <div role="group" aria-label="Tools" className="app-header__tools">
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
      </div>

      <div role="group" aria-label="Display and help" className="app-header__utils">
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
      </div>

      <TextPanel open={notepadOpen} />
    </header>
  )
}

/** Sustain pedal. */
function PedalIcon() {
  return (
    <svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 16 15 11l5.5 2c.9.35 1.5 1.1 1.5 2.1 0 1.1-.8 1.9-1.9 1.9H5c-1.2 0-2-.8-2-1.9z" />
      <path d="M15 11 13 6H9" />
    </svg>
  )
}

/** Five bars of different heights: part waveform, part piano keys. */
function BrandMark() {
  return (
    <svg className="brand__mark" viewBox="0 0 28 28" aria-hidden>
      {[8, 16, 22, 14, 10].map((h, i) => (
        <rect
          key={i}
          x={2 + i * 5}
          y={(28 - h) / 2}
          width="3"
          height={h}
          rx="1.5"
          fill="currentColor"
          style={{ '--i': i } as React.CSSProperties}
        />
      ))}
    </svg>
  )
}
