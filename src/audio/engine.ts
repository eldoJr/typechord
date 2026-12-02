import type * as ToneNS from 'tone'
import { useAudioStatus } from '../store/audioStatus'
import { useSettings } from '../store/settings'
import { usePiano } from '../store/piano'
import type { InstrumentId } from './instruments'

/**
 * Sound engine: a sampled grand piano plus synth voices. Tone.js is imported
 * lazily so it stays out of the first bundle. Typing-to-music logic sits on
 * top of noteOn / noteOff.
 */

interface Instrument {
  triggerAttack(note: string, time?: number, velocity?: number): unknown
  triggerRelease(note: string, time?: number): unknown
}

interface Engine {
  Tone: typeof ToneNS
  voices: Record<Exclude<InstrumentId, 'piano'>, Instrument> & { sampler: ToneNS.Sampler }
  /** Background pad that sustains the song's harmony. Separate from the instruments. */
  backing: ToneNS.PolySynth
}

const SAMPLE_BASE_URL = 'https://tonejs.github.io/audio/salamander/'

/** Every third semitone is enough, Tone.Sampler pitch-shifts the gaps. */
function sampleMap(): Record<string, string> {
  const map: Record<string, string> = { A0: 'A0.mp3', C8: 'C8.mp3' }
  for (let octave = 1; octave <= 7; octave++) {
    for (const [note, file] of [
      ['C', 'C'],
      ['D#', 'Ds'],
      ['F#', 'Fs'],
      ['A', 'A'],
    ]) {
      map[`${note}${octave}`] = `${file}${octave}.mp3`
    }
  }
  return map
}

/** Release time in seconds: the sustain pedal makes notes ring on after the key is let go. */
const RELEASE_SUSTAIN_ON = 1.8
const RELEASE_SUSTAIN_OFF = 0.2

let enginePromise: Promise<Engine> | null = null

/** Starts the audio context and loads samples. Call from a user gesture. */
export function initAudio(): Promise<Engine> {
  enginePromise ??= (async () => {
    const Tone = await import('tone')
    await Tone.start()

    const setReleases: Array<(seconds: number) => void> = []

    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.3, sustain: 0.2, release: 1 },
    }).toDestination()
    setReleases.push((s) => synth.set({ envelope: { release: s } }))

    const bell = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 8,
      modulationIndex: 2,
      envelope: { attack: 0.001, decay: 1.4, sustain: 0, release: 1.4 },
      modulation: { type: 'square' },
      modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
    }).toDestination()
    setReleases.push((s) => bell.set({ envelope: { release: s } }))

    const epiano = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01,
      modulationIndex: 14,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 1.2, sustain: 0.1, release: 1.2 },
      modulation: { type: 'square' },
      modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
    }).toDestination()
    setReleases.push((s) => epiano.set({ envelope: { release: s } }))

    const marimba = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.6, sustain: 0, release: 0.4 },
    }).toDestination()
    setReleases.push((s) => marimba.set({ envelope: { release: s } }))

    const organ = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine4' },
      envelope: { attack: 0.02, decay: 0.1, sustain: 0.9, release: 0.3 },
    }).toDestination()
    setReleases.push((s) => organ.set({ envelope: { release: s } }))

    const padFilter = new Tone.Filter(1200, 'lowpass').toDestination()
    const pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.25, decay: 0.4, sustain: 0.7, release: 1.6 },
    }).connect(padFilter)
    setReleases.push((s) => pad.set({ envelope: { release: s } }))

    const stringsFilter = new Tone.Filter(2600, 'lowpass').toDestination()
    const strings = new Tone.PolySynth(Tone.AMSynth, {
      harmonicity: 1.5,
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.4, decay: 0.2, sustain: 0.8, release: 1.5 },
      modulation: { type: 'sine' },
    }).connect(stringsFilter)
    setReleases.push((s) => strings.set({ envelope: { release: s } }))

    useAudioStatus.setState({ samples: 'loading' })
    const sampler = new Tone.Sampler({
      urls: sampleMap(),
      baseUrl: SAMPLE_BASE_URL,
      release: 1.2,
      onload: () => useAudioStatus.setState({ samples: 'ready' }),
      // The synth keeps covering for the piano if the samples cannot be fetched.
      onerror: () => useAudioStatus.setState({ samples: 'error' }),
    }).toDestination()

    // Backing pad: detuned saws, filtered dark, with a long reverb, sitting well under the melody.
    const backingReverb = new Tone.Reverb({ decay: 7, preDelay: 0.05, wet: 0.55 }).toDestination()
    const backingChorus = new Tone.Chorus({ frequency: 0.25, delayTime: 4, depth: 0.6, wet: 0.5 })
      .connect(backingReverb)
      .start()
    const backingFilter = new Tone.Filter({ frequency: 900, type: 'lowpass', rolloff: -24, Q: 0.5 }).connect(
      backingChorus,
    )
    const backing = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', count: 3, spread: 24 },
      envelope: { attack: 1.4, decay: 0.8, sustain: 0.85, release: 3 },
    }).connect(backingFilter)
    backing.volume.value = -20

    const apply = () => {
      const { volume, muted, sustain } = useSettings.getState()
      const destination = Tone.getDestination()
      destination.mute = muted
      destination.volume.value = Tone.gainToDb(Math.max(volume, 0.0001))
      const release = sustain ? RELEASE_SUSTAIN_ON : RELEASE_SUSTAIN_OFF
      setReleases.forEach((set) => set(release))
      sampler.release = release
    }
    apply()
    useSettings.subscribe(apply)

    return {
      Tone,
      voices: { synth, bell, epiano, marimba, organ, pad, strings, sampler },
      backing,
    }
  })().catch((error) => {
    enginePromise = null
    throw error
  })
  return enginePromise
}

/** Per note: how many sources hold it, and which instrument is sounding it. */
const holds = new Map<string, { count: number; instrument?: Instrument }>()

export function noteOn(note: string, velocity = 0.8): void {
  usePiano.getState().press(note)

  const hold = holds.get(note) ?? { count: 0 }
  hold.count++
  holds.set(note, hold)
  if (hold.count > 1) return

  initAudio()
    .then(({ Tone, voices }) => {
      // The user may have let go while audio was still loading.
      if (holds.get(note) !== hold) return
      const choice = useSettings.getState().instrument
      // The synth covers for the piano until its samples have downloaded.
      const instrument: Instrument =
        choice !== 'piano' ? voices[choice] : voices.sampler.loaded ? voices.sampler : voices.synth
      hold.instrument = instrument
      instrument.triggerAttack(note, Tone.now(), velocity)
    })
    .catch(() => {})
}

export function noteOff(note: string): void {
  const hold = holds.get(note)
  if (!hold) return
  usePiano.getState().release(note)

  hold.count--
  if (hold.count > 0) return
  holds.delete(note)

  const { instrument } = hold
  if (!instrument) return
  initAudio()
    .then(({ Tone }) => instrument.triggerRelease(note, Tone.now()))
    .catch(() => {})
}

/** Plays a short note so a newly chosen instrument can be heard. Needs a user gesture on first use. */
export function previewNote(note = 'E4'): void {
  noteOn(note, 0.6)
  window.setTimeout(() => noteOff(note), 350)
}

// ---------- Backing pad ----------

let backingHeld = new Set<string>()

/** Moves the background pad to these notes: shared notes ring on, others fade out and in. */
export function setBacking(notes: string[]): void {
  initAudio()
    .then(({ Tone, backing }) => {
      const next = new Set(notes)
      const now = Tone.now()
      backingHeld.forEach((n) => !next.has(n) && backing.triggerRelease(n, now))
      next.forEach((n) => !backingHeld.has(n) && backing.triggerAttack(n, now, 0.5))
      backingHeld = next
    })
    .catch(() => {})
}

/** Lets the pad fade out. Does nothing if audio never started. */
export function stopBacking(): void {
  if (backingHeld.size === 0) return
  backingHeld = new Set()
  initAudio()
    .then(({ Tone, backing }) => backing.releaseAll(Tone.now()))
    .catch(() => {})
}
