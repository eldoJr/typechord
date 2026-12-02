import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ending, parseKey } from '../src/music/harmony.ts'

const G = parseKey('G')!
const Am = parseKey('Am')!
const octave = (note: string) => Number(note.at(-1))

test('ring ending is only a soft bass note on the home pitch', () => {
  assert.deepEqual(ending(G, 'G4', 'ring'), ['G2'])
})

test('chord ending is the home triad over its bass, without sub-bass', () => {
  assert.deepEqual(ending(G, 'G4', 'chord'), ['G2', 'G3', 'B3', 'D4'])
  assert.ok(ending(G, 'G4', 'chord').every((n) => octave(n) >= 2))
})

test('minor keys end on a minor chord', () => {
  const notes = ending(Am, 'A4', 'chord')
  assert.ok(notes.includes('C4') && !notes.includes('C#4'), notes.join(' '))
})

test('roll ending puts the home note nearest the last melody note on top', () => {
  assert.equal(ending(G, 'E5', 'roll').at(-1), 'G5')
  assert.equal(ending(G, 'C5', 'roll').at(-1), 'G4')
  // Never inside or below the triad, even when the tune ends low.
  assert.equal(ending(G, 'G3', 'roll').at(-1), 'G4')
  const notes = ending(G, 'B4', 'roll')
  assert.equal(notes.at(-1), 'G4')
  assert.ok(notes.length <= 5)
  assert.ok(notes.every((n) => octave(n) >= 2))
})

