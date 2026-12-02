import { useSettings } from '../store/settings'
import { previewNote } from './engine'
import type { InstrumentId } from './instruments'

/** Switches instrument and plays a short note so the choice can be heard. */
export function chooseInstrument(id: InstrumentId): void {
  useSettings.getState().setInstrument(id)
  previewNote()
}
