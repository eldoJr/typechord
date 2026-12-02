import type { EndingStyle } from '../music/harmony'
/**
 * Built-in songs. All are public domain. Melodies are simplified to the main
 * tune (pitch only; your typing sets the rhythm). Songs with lyrics also give
 * you their words to type; the others use random words.
 */

export interface Song {
  id: string
  title: string
  /** Composer, or a genre for traditional tunes. */
  artist: string
  melody: string[]
  lyrics?: string
  isNew?: boolean
  /**
   * Key for the backing harmony, such as "D" or "Am". Only needed when the
   * stored melody does not end on its home note, which throws off detection.
   */
  key?: string
  /** Cover color, used behind the portrait or genre icon. */
  hue: number
  /** How the song ends. Gentle songs ring out, lyrical ones roll, the rest close on a chord (the default). */
  ending?: EndingStyle
}

/** Public-domain portraits in public/covers (sources in public/covers/CREDITS.md). */
const PORTRAITS: Record<string, string> = {
  'Johann Sebastian Bach': 'bach',
  'Antonio Vivaldi': 'vivaldi',
  'Charles Gounod': 'gounod',
  'Wolfgang Amadeus Mozart': 'mozart',
  'Richard Wagner': 'wagner',
  'Ludwig van Beethoven': 'beethoven',
  'Erik Satie': 'satie',
  'Scott Joplin': 'joplin',
  'Johannes Brahms': 'brahms',
}

export function portraitFor(artist: string): string | undefined {
  const file = PORTRAITS[artist]
  return file && `${import.meta.env.BASE_URL}covers/${file}.jpg`
}

/** Icon shown for genres and for composers with no known portrait. */
export type CoverIcon = 'gospel' | 'christmas' | 'carol' | 'traditional' | 'note'

export function iconFor(artist: string): CoverIcon {
  if (artist === 'Gospel') return 'gospel'
  if (artist === 'Christmas') return 'christmas'
  if (artist === 'Christmas Carol') return 'carol'
  if (artist === 'Traditional') return 'traditional'
  return 'note'
}

const m = (notes: string) => notes.trim().split(/\s+/)

const LIBRARY: Song[] = [
  {
    id: 'angels-we-have-heard',
    title: 'Angels We Have Heard on High',
    artist: 'Christmas Carol',
    hue: 210,
    isNew: true,
    melody: m(
      'A4 A4 A4 C5 C5 A#4 A4 A4 G4 A4 C5 A4 G4 F4 A4 A4 A4 C5 C5 A#4 A4 A4 G4 A4 C5 A4 G4 F4 C5 D5 C5 A#4 A4 A#4 C5 A#4 A4 G4 A4 A#4 A4 G4 F4 G4 C4 F4 G4 A4 A#4 A4 G4 F4',
    ),
    lyrics:
      "Angels we have heard on high sweetly singing o'er the plains and the mountains in reply echoing their joyous strains gloria in excelsis deo",
  },
  {
    id: 'auld-lang-syne',
    title: 'Auld Lang Syne',
    artist: 'Traditional',
    hue: 30,
    isNew: true,
    melody: m('C4 F4 F4 F4 A4 G4 F4 G4 A4 F4 F4 A4 C5 D5 D5 C5 A4 A4 F4 G4 F4 G4 A4 F4 D4 D4 C4 F4'),
    lyrics:
      'Should auld acquaintance be forgot and never brought to mind should auld acquaintance be forgot and auld lang syne',
  },
  {
    id: 'autumn-four-seasons',
    ending: 'roll',
    title: 'Autumn (The Four Seasons)',
    artist: 'Antonio Vivaldi',
    hue: 25,
    isNew: true,
    melody: m('F4 F4 F4 A4 G4 F4 C5 C5 C5 E5 D5 C5 F5 F5 E5 D5 C5 A#4 A4 G4 F4 F4 F4 A4 G4 F4 C5 A4 F4'),
  },
  {
    id: 'ave-maria-gounod',
    ending: 'roll',
    key: 'C',
    title: 'Ave Maria',
    artist: 'Charles Gounod',
    hue: 220,
    isNew: true,
    melody: m('E5 F5 G5 C6 B5 A5 G5 F5 E5 D5 E5 F5 G5 A5 G5 E5 F5 G5 A5 B5 C6 D6 C6 B5 A5 G5'),
    lyrics: 'Ave Maria gratia plena dominus tecum benedicta tu in mulieribus',
  },
  {
    id: 'ave-verum-corpus',
    ending: 'roll',
    key: 'D',
    title: 'Ave Verum Corpus',
    artist: 'Wolfgang Amadeus Mozart',
    hue: 265,
    isNew: true,
    melody: m('A4 D5 F#4 A4 G#4 G4 B4 A4 G4 G4 F#4 F#4 E4 E4 A4 A4 B4 C#5 D5 C#5 B4 A4'),
    lyrics: 'Ave verum corpus natum de Maria virgine vere passum immolatum in cruce pro homine',
  },
  {
    id: 'bella-ciao',
    title: 'Bella Ciao',
    artist: 'Traditional',
    hue: 5,
    isNew: true,
    melody: m(
      'E4 A4 B4 C5 A4 E4 A4 B4 C5 A4 E4 A4 B4 C5 B4 A4 C5 B4 A4 E5 E5 E5 D5 E5 F5 F5 F5 E5 D5 F5 E5 D5 C5 B4 E5 C5 B4 A4',
    ),
    lyrics:
      "Una mattina mi son alzato o bella ciao bella ciao bella ciao ciao ciao una mattina mi son alzato e ho trovato l'invasor",
  },
  {
    id: 'bridal-chorus',
    title: 'Bridal Chorus [Wedding March]',
    artist: 'Richard Wagner',
    hue: 330,
    isNew: true,
    melody: m(
      'C4 F4 F4 F4 C4 G4 E4 F4 C4 F4 A#4 A#4 A4 G4 F4 E4 F4 G4 C4 F4 F4 F4 C4 G4 E4 F4 C4 F4 A#4 G4 F4 E4 D4 C4',
    ),
  },
  {
    id: 'air-on-g',
    ending: 'ring',
    title: 'Air on the G String',
    artist: 'Johann Sebastian Bach',
    hue: 255,
    melody: m('F#5 F#5 B5 G5 E5 D5 C#5 D5 C#5 B4 A4 B4 A4 G4 F#4 E4 D4 C#4 D4 E4 F#4 G4 A4'),
  },
  {
    id: 'amazing-grace',
    title: 'Amazing Grace',
    artist: 'Gospel',
    hue: 35,
    melody: m(
      'D4 G4 B4 G4 B4 A4 G4 E4 D4 D4 G4 B4 G4 B4 A4 D5 B4 D5 B4 D5 B4 G4 D4 E4 G4 G4 E4 D4 D4 G4 B4 G4 B4 A4 G4',
    ),
    lyrics:
      'Amazing grace how sweet the sound that saved a wretch like me I once was lost but now am found was blind but now I see',
  },
  {
    id: 'fur-elise',
    ending: 'roll',
    title: 'Für Elise',
    artist: 'Ludwig van Beethoven',
    hue: 320,
    melody: m(
      'E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4',
    ),
  },
  {
    id: 'canon-in-d',
    ending: 'roll',
    key: 'D',
    title: 'Canon in D',
    artist: 'Johann Pachelbel',
    hue: 200,
    melody: m(
      'F#5 E5 D5 C#5 B4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 G4 E4 D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4',
    ),
  },
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    artist: 'Ludwig van Beethoven',
    hue: 140,
    melody: m('E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4'),
  },
  {
    id: 'gymnopedie',
    ending: 'ring',
    key: 'D',
    title: 'Gymnopédie No. 1',
    artist: 'Erik Satie',
    hue: 180,
    melody: m('F#5 A5 G5 F#5 C#5 B4 C#5 D5 A4 F#4 F#5 A5 G5 F#5 C#5 B4 C#5 D5 A4 C#5'),
  },
  {
    id: 'greensleeves',
    ending: 'roll',
    title: 'Greensleeves',
    artist: 'Traditional',
    hue: 100,
    melody: m(
      'A4 C5 D5 E5 F5 E5 D5 B4 G4 A4 B4 C5 A4 A4 G#4 A4 B4 G#4 E4 A4 C5 D5 E5 F5 E5 D5 B4 G4 A4 B4 C5 B4 A4 G#4 F#4 G#4 A4 A4',
    ),
    lyrics:
      'Alas my love you do me wrong to cast me off discourteously for I have loved you well and long delighting in your company',
  },
  {
    id: 'entertainer',
    title: 'The Entertainer',
    artist: 'Scott Joplin',
    hue: 15,
    melody: m(
      'D4 D#4 E4 C5 E4 C5 E4 C5 C5 D5 D#5 E5 C5 D5 E5 B4 D5 C5 D4 D#4 E4 C5 E4 C5 E4 C5 A4 G4 F#4 A4 C5 E5 D5 C5 A4 D5',
    ),
  },
  {
    id: 'turkish-march',
    title: 'Rondo alla Turca',
    artist: 'Wolfgang Amadeus Mozart',
    hue: 0,
    melody: m(
      'B4 A4 G#4 A4 C5 D5 C5 B4 C5 E5 F5 E5 D#5 E5 B5 A5 G#5 A5 B5 A5 G#5 A5 C6 A5 C6 B5 A5 G5 A5 B5 A5 G5 A5 B5 A5 G5 F#5 E5',
    ),
  },
  {
    id: 'minuet-in-g',
    title: 'Minuet in G',
    artist: 'Christian Petzold',
    hue: 60,
    melody: m('D5 G4 A4 B4 C5 D5 G4 G4 E5 C5 D5 E5 F#5 G5 G4 G4 C5 D5 C5 B4 A4 B4 C5 B4 A4 G4 F#4 G4 A4 B4 G4 B4 A4'),
  },
  {
    id: 'twinkle',
    ending: 'ring',
    title: 'Twinkle Twinkle Little Star',
    artist: 'Traditional',
    hue: 50,
    melody: m('C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4 G4 G4 F4 F4 E4 E4 D4 G4 G4 F4 F4 E4 E4 D4'),
    lyrics:
      'Twinkle twinkle little star how I wonder what you are up above the world so high like a diamond in the sky',
  },
  {
    id: 'lullaby',
    ending: 'ring',
    title: 'Lullaby',
    artist: 'Johannes Brahms',
    hue: 280,
    melody: m('E4 E4 G4 E4 E4 G4 E4 G4 C5 B4 A4 A4 G4 D4 E4 F4 D4 D4 E4 F4 D4 F4 B4 A4 G4 B4 C5'),
  },
  {
    id: 'jingle-bells',
    key: 'C',
    title: 'Jingle Bells',
    artist: 'Christmas',
    hue: 350,
    melody: m(
      'E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4 F4 F4 F4 F4 F4 E4 E4 E4 E4 D4 D4 E4 D4 G4 E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4 F4 F4 F4 F4 F4 E4 E4 E4 G4 G4 F4 D4 C4',
    ),
    lyrics: 'Jingle bells jingle bells jingle all the way oh what fun it is to ride in a one horse open sleigh',
  },
  {
    id: 'silent-night',
    ending: 'ring',
    title: 'Silent Night',
    artist: 'Christmas',
    hue: 230,
    melody: m(
      'G4 A4 G4 E4 G4 A4 G4 E4 D5 D5 B4 C5 C5 G4 A4 A4 C5 B4 A4 G4 A4 G4 E4 A4 A4 C5 B4 A4 G4 A4 G4 E4 D5 D5 F5 D5 B4 C5 E5 C5 G4 E4 G4 F4 D4 C4',
    ),
    lyrics:
      'Silent night holy night all is calm all is bright round yon virgin mother and child holy infant so tender and mild sleep in heavenly peace',
  },
]

/** Alphabetical, as in the carousel. */
export const SONGS: Song[] = [...LIBRARY].sort((a, b) => a.title.localeCompare(b.title, 'en'))

export const SONG_BY_ID = new Map(SONGS.map((s) => [s.id, s]))

/** Lowercase, no accents, so "fur" finds "Für Elise". */
export const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
