import type * as ToneNS from 'tone'
import { useAudioStatus } from '../store/audioStatus'
import { useSettings } from '../store/settings'
import { usePiano } from '../store/piano'
import type { InstrumentId } from './instruments'

/**
 * Sound engine: a sampled grand piano and string section plus synth voices. Tone.js is imported
 * lazily so it stays out of the first bundle. Typing-to-music logic sits on
 * top of noteOn / noteOff.
 */

interface Instrument {
  triggerAttack(note: string | number, time?: number, velocity?: number): unknown
  triggerRelease(note: string, time?: number): unknown
}

interface Engine {
  Tone: typeof ToneNS
  voices: Record<Exclude<InstrumentId, 'piano'>, Instrument> & {
    sampler: ToneNS.Sampler
    /** Sampled string section. The synth `strings` covers for it until it loads. */
    stringSamples: ToneNS.Sampler
  }
  /** Background pad that sustains the song's harmony. Separate from the instruments. */
  backing: ToneNS.PolySynth
  /** The same pad played by the string section. */
  backingStrings: ToneNS.Sampler
  /** Both pads play through this, so the level can follow the playing quality. */
  backingLevel: ToneNS.Volume
  /** The string samples have downloaded. An empty Sampler reports itself loaded, so this is tracked here. */
  stringsReady: () => boolean
  /** The string samples could not be loaded, so the synth pad stands in. */
  stringsFailed: () => boolean
  /** Song layers that join in when the player types well. */
  bass: ToneNS.Synth
  kick: ToneNS.MembraneSynth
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

/** Real string section, CC0 (see public/samples/strings/CREDITS.md). Cello below G3, violins from G3. */
const STRING_NOTES = ['C2', 'E2', 'G2', 'B2', 'D3', 'F3', 'G3', 'A3', 'B3', 'D4', 'F#4', 'A4', 'C5', 'E5', 'G5', 'B5', 'D6']
const STRINGS_BASE_URL = `${import.meta.env.BASE_URL}samples/strings/`

/** A sample lasts 6 s. A held pad chord is bowed again this often, overlapping the fade. */
const REBOW_MS = 4000

/** Hall reverb mix when on. Enough to place the instrument in a room without blurring fast typing. */
const HALL_WET = 0.22

/** Release time in seconds: the sustain pedal makes notes ring on after the key is let go. */
const RELEASE_SUSTAIN_ON = 1.8
const RELEASE_SUSTAIN_OFF = 0.2

/** Pad level at full quality, in dB. */
const BACKING_DB = -20
/** How far the pad drops at the lowest quality, in dB. */
const BACKING_DROP_DB = 14
let enginePromise: Promise<Engine> | null = null

/** Starts the audio context and loads samples. Call from a user gesture. */
export function initAudio(): Promise<Engine> {
  enginePromise ??= (async () => {
    const Tone = await import('tone')
    await Tone.start()

    const setReleases: Array<(seconds: number) => void> = []

    // Every melody instrument plays into the hall, which passes its dry sound on as well.
    const hall = new Tone.Reverb({ decay: 2.4, preDelay: 0.018, wet: HALL_WET }).toDestination()

    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.3, sustain: 0.2, release: 1 },
    }).connect(hall)
    setReleases.push((s) => synth.set({ envelope: { release: s } }))

    const bell = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 8,
      modulationIndex: 2,
      envelope: { attack: 0.001, decay: 1.4, sustain: 0, release: 1.4 },
      modulation: { type: 'square' },
      modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
    }).connect(hall)
    setReleases.push((s) => bell.set({ envelope: { release: s } }))

    const epiano = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01,
      modulationIndex: 14,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 1.2, sustain: 0.1, release: 1.2 },
      modulation: { type: 'square' },
      modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
    }).connect(hall)
    setReleases.push((s) => epiano.set({ envelope: { release: s } }))

    const marimba = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.6, sustain: 0, release: 0.4 },
    }).connect(hall)
    setReleases.push((s) => marimba.set({ envelope: { release: s } }))

    const organ = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine4' },
      envelope: { attack: 0.02, decay: 0.1, sustain: 0.9, release: 0.3 },
    }).connect(hall)
    setReleases.push((s) => organ.set({ envelope: { release: s } }))

    const padFilter = new Tone.Filter(1200, 'lowpass').connect(hall)
    const pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.25, decay: 0.4, sustain: 0.7, release: 1.6 },
    }).connect(padFilter)
    setReleases.push((s) => pad.set({ envelope: { release: s } }))

    const stringsFilter = new Tone.Filter(2600, 'lowpass').connect(hall)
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
    }).connect(hall)

    // String samples: fetched once, shared by the melody voice and the pad. Until they
    // arrive (or if they cannot), the synth strings and the synth pad play instead.
    const stringSamples = new Tone.Sampler({ attack: 0.02, release: 0.6, volume: -4 }).connect(hall)
    const backingStrings = new Tone.Sampler({ attack: 0.6, release: 2.5, volume: -15 })
    let stringsReady = false
    let stringsFailed = false
    const stringBuffers = new Tone.ToneAudioBuffers({
      urls: Object.fromEntries(STRING_NOTES.map((n) => [n, `${n.replace('#', 's')}.m4a`])),
      baseUrl: STRINGS_BASE_URL,
      onload: () => {
        for (const note of STRING_NOTES) {
          const buffer = stringBuffers.get(note)
          stringSamples.add(note as ToneNS.Unit.Note, buffer)
          backingStrings.add(note as ToneNS.Unit.Note, buffer)
        }
        stringsReady = true
        // A pad chord asked for while the samples were loading starts now.
        if (backingWanted.length) setBacking(backingWanted)
      },
      onerror: () => {
        stringsFailed = true
        if (backingWanted.length) setBacking(backingWanted)
      },
    })

    // Backing pad: detuned saws, filtered dark, with a long reverb, sitting well under the melody.
    const backingLevel = new Tone.Volume(0).toDestination()
    const backingReverb = new Tone.Reverb({ decay: 7, preDelay: 0.05, wet: 0.55 }).connect(backingLevel)
    // The string pad skips the chorus (real strings already move) but shares the long reverb.
    backingStrings.connect(new Tone.Filter({ frequency: 2800, type: 'lowpass', rolloff: -12 }).connect(backingReverb))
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
    backing.volume.value = BACKING_DB
    // Layers that join in on a streak. Kept quiet: the melody leads.
    const bass = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.4, sustain: 0.3, release: 0.6 },
      volume: -12,
    }).toDestination()
    const kick = new Tone.MembraneSynth({
      pitchDecay: 0.04,
      octaves: 5,
      envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.1 },
      volume: -14,
    }).toDestination()

    const apply = () => {
      const { volume, muted, sustain, hall: hallOn } = useSettings.getState()
      const destination = Tone.getDestination()
      destination.mute = muted
      destination.volume.value = Tone.gainToDb(Math.max(volume, 0.0001))
      const release = sustain ? RELEASE_SUSTAIN_ON : RELEASE_SUSTAIN_OFF
      setReleases.forEach((set) => set(release))
      sampler.release = release
      // A bowed note needs some release even without the pedal.
      stringSamples.release = sustain ? RELEASE_SUSTAIN_ON : 0.6
      hall.wet.value = hallOn ? HALL_WET : 0
    }
    apply()
    useSettings.subscribe(apply)

    return {
      Tone,
      voices: { synth, bell, epiano, marimba, organ, pad, strings, sampler, stringSamples },
      backing,
      backingStrings,
      backingLevel,
      stringsReady: () => stringsReady,
      stringsFailed: () => stringsFailed,
      bass,
      kick,
    }
  })().catch((error) => {
    enginePromise = null
    throw error
  })
  return enginePromise
}

/** Per note: how many sources hold it, and which instrument is sounding it. */
const holds = new Map<string, { count: number; instrument?: Instrument }>()

/**
 * Starts a note. `cents` detunes it (a fraction of a semitone, either way);
 * the note is still released by its plain name.
 */
export function noteOn(note: string, velocity = 0.8, cents = 0): void {
  usePiano.getState().press(note)

  const hold = holds.get(note) ?? { count: 0 }
  hold.count++
  holds.set(note, hold)
  if (hold.count > 1) return

  initAudio()
    .then(({ Tone, voices, stringsReady }) => {
      // The user may have let go while audio was still loading.
      if (holds.get(note) !== hold) return
      const choice = useSettings.getState().instrument
      // The synth covers for the piano until its samples have downloaded.
      const instrument: Instrument =
        choice === 'piano'
          ? voices.sampler.loaded
            ? voices.sampler
            : voices.synth
          : choice === 'strings' && stringsReady()
            ? voices.stringSamples
            : voices[choice]
      hold.instrument = instrument
      const pitch = cents === 0 ? note : Tone.Frequency(note).toFrequency() * 2 ** (cents / 1200)
      instrument.triggerAttack(pitch, Tone.now(), velocity)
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
/** The pad voice holding `backingHeld`, so a change of pad sound releases the right one. */
let backingVoice: Instrument | null = null
let rebowTimer = 0

/** The chord the pad should be on, kept so it can start once the strings have loaded. */
let backingWanted: string[] = []

/**
 * The voice for the pad, or null while the string samples are still loading:
 * the pad then waits for them rather than starting on the synth and switching.
 */
function padVoice(engine: Engine): Instrument | null {
  if (useSettings.getState().padSound === 'synth' || engine.stringsFailed()) return engine.backing
  return engine.stringsReady() ? engine.backingStrings : null
}

/**
 * A sample ends after a few seconds, so a held string chord is bowed again
 * before it fades. Without the release first, the new stroke overlaps the old.
 */
function scheduleRebow(engine: Engine): void {
  window.clearTimeout(rebowTimer)
  if (backingVoice !== engine.backingStrings || backingHeld.size === 0) return
  rebowTimer = window.setTimeout(() => {
    if (backingVoice !== engine.backingStrings) return
    const now = engine.Tone.now()
    backingHeld.forEach((n) => engine.backingStrings.triggerAttack(n, now, 0.4))
    scheduleRebow(engine)
  }, REBOW_MS)
}

/** Moves the background pad to these notes: shared notes ring on, others fade out and in. */
export function setBacking(notes: string[]): void {
  backingWanted = notes
  initAudio()
    .then((engine) => {
      // Stopped, or moved on, before audio was ready.
      if (backingWanted !== notes) return
      const now = engine.Tone.now()
      const voice = padVoice(engine)
      if (!voice) return
      // The pad sound changed (or the strings just loaded): hand the chord over.
      if (backingVoice && backingVoice !== voice) {
        backingHeld.forEach((n) => backingVoice!.triggerRelease(n, now))
        backingHeld = new Set()
      }
      backingVoice = voice
      const next = new Set(notes)
      backingHeld.forEach((n) => !next.has(n) && voice.triggerRelease(n, now))
      next.forEach((n) => !backingHeld.has(n) && voice.triggerAttack(n, now, 0.5))
      backingHeld = next
      scheduleRebow(engine)
    })
    .catch(() => {})
}

/** Lets the pad fade out. Does nothing if audio never started. */
export function stopBacking(): void {
  window.clearTimeout(rebowTimer)
  backingWanted = []
  if (backingHeld.size === 0) return
  backingHeld = new Set()
  backingVoice = null
  initAudio()
    .then(({ Tone, backing, backingStrings }) => {
      backing.releaseAll(Tone.now())
      backingStrings.releaseAll(Tone.now())
    })
    .catch(() => {})
}

/** Quieter pad when the playing is rough. `level` is 0 (roughest) to 1 (clean). */
export function setBackingLevel(level: number): void {
  initAudio()
    .then(({ Tone, backingLevel }) => {
      const db = -(1 - Math.min(1, Math.max(0, level))) * BACKING_DROP_DB
      backingLevel.volume.rampTo(db, 0.25, Tone.now())
    })
    .catch(() => {})
}

// ---------- Bass and drums ----------

/** A bass note, held a little over half a second. */
export function playBass(note: string, velocity = 0.8): void {
  initAudio()
    .then(({ Tone, bass }) => bass.triggerAttackRelease(note, 0.55, Tone.now(), velocity))
    .catch(() => {})
}

export function playKick(velocity = 0.8): void {
  initAudio()
    .then(({ Tone, kick }) => kick.triggerAttackRelease('C1', 0.2, Tone.now(), velocity))
    .catch(() => {})
}
