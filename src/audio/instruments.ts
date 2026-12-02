export type InstrumentId =
  | 'piano'
  | 'epiano'
  | 'bell'
  | 'marimba'
  | 'organ'
  | 'synth'
  | 'pad'
  | 'strings'

export interface InstrumentInfo {
  id: InstrumentId
  label: string
}

/** Grouped for the Sounds panel. The flat list below keeps this order for the patch display. */
export const INSTRUMENT_GROUPS: { name: string; items: InstrumentInfo[] }[] = [
  {
    name: 'Pianos',
    items: [
      { id: 'piano', label: 'Concert Grand Piano' },
      { id: 'epiano', label: 'Electric Piano' },
    ],
  },
  {
    name: 'Keys & mallets',
    items: [
      { id: 'bell', label: 'Music Box' },
      { id: 'marimba', label: 'Marimba' },
      { id: 'organ', label: 'Church Organ' },
    ],
  },
  {
    name: 'Synths & strings',
    items: [
      { id: 'synth', label: 'Soft Synth' },
      { id: 'pad', label: 'Warm Pad' },
      { id: 'strings', label: 'String Ensemble' },
    ],
  },
]

export const INSTRUMENTS: InstrumentInfo[] = INSTRUMENT_GROUPS.flatMap((g) => g.items)
