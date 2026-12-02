import { useState, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react'
import { invoker } from './invoker'

interface ToolProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: ReactNode
  label: string
  /** Lights the tile and shows the bar under the icon. */
  active: boolean
  ref?: Ref<HTMLButtonElement>
}

/** Tile with an icon and a caption below. A glowing bar under the icon shows it is on. */
export function Tool({ icon, label, active, ref, ...rest }: ToolProps) {
  return (
    <button ref={ref} type="button" className="tool" data-active={active} {...rest}>
      <span className="tool__tile">
        {icon}
        <span className="tool__bar" aria-hidden />
      </span>
      <span className="tool__label">{label}</span>
    </button>
  )
}

interface PopoverToolProps {
  id: string
  icon: ReactNode
  label: string
  /** Accessible name of the panel. Defaults to the label. */
  title?: string
  children: ReactNode
}

/** A Tool that opens a panel under it. The browser handles open, Esc and click-outside. */
export function PopoverTool({ id, icon, label, title, children }: PopoverToolProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Tool
        icon={icon}
        label={label}
        active={open}
        aria-haspopup="dialog"
        aria-expanded={open}
        {...invoker(`${id}-panel`)}
      />
      {/* Right after its button, which is the anchor. */}
      <div
        id={`${id}-panel`}
        popover="auto"
        role="dialog"
        aria-label={title ?? label}
        className="panel"
        onToggle={(e) => setOpen(e.newState === 'open')}
      >
        {children}
      </div>
    </>
  )
}

interface IconPopoverProps {
  id: string
  icon: ReactNode
  label: string
  children: ReactNode
}

/** Small icon-only button that opens a panel, right-aligned under the button. */
export function IconPopover({ id, icon, label, children }: IconPopoverProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        className="icon-btn"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        {...invoker(`${id}-panel`)}
      >
        {icon}
      </button>
      <div
        id={`${id}-panel`}
        popover="auto"
        role="dialog"
        aria-label={label}
        className="panel panel--end"
        onToggle={(e) => setOpen(e.newState === 'open')}
      >
        {children}
      </div>
    </>
  )
}
