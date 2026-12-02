import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BASS_AT,
  CLEAN_AT,
  addToTotals,
  isPerfect,
  newTotals,
  summarize,
  DRUMS_AT,
  afterMistake,
  degrade,
  layersFor,
  newTracker,
  record,
  scoreWindow,
  type Tracker,
} from '../src/audio/quality.ts'

/** Types a key every 200 ms with a Space every `every` keys, followed by a 900 ms word pause. */
function runWords(count: number, every: number) {
  let tracker = newTracker()
  let now = 1000
  let score = 100
  let space = false
  for (let i = 0; i < count; i++) {
    now += space ? 900 : 200
    space = (i + 1) % every === 0
    const r = record(tracker, true, now, space)
    tracker = r.tracker
    score = r.quality.score
  }
  return score
}

/** Types `count` keys with the given gap pattern; `wrongAt` lists indexes of mistakes. */
function run(count: number, gap: (i: number) => number, wrongAt: number[] = [], start: Tracker = newTracker()) {
  let tracker = start
  let now = start.last ?? 1000
  let score = 100
  for (let i = 0; i < count; i++) {
    now += gap(i)
    const r = record(tracker, !wrongAt.includes(i), now)
    tracker = r.tracker
    score = r.quality.score
  }
  return { tracker, score }
}

const steady = () => 200 // 60 WPM

test('empty window is a perfect start', () => {
  assert.equal(scoreWindow([]).score, 100)
})

test('fast, accurate, steady typing scores 100', () => {
  assert.equal(run(30, steady).score, 100)
})

test('mistakes lower the score in proportion', () => {
  const one = run(30, steady, [29]).score
  const three = run(30, steady, [27, 28, 29]).score
  assert.ok(one < 100 && one >= 90, `one mistake in ten: ${one}`)
  assert.ok(three < one, `three mistakes (${three}) should score below one (${one})`)
})

test('half the keys wrong sounds clearly worse than clean', () => {
  const sloppy = run(30, steady, [25, 26, 27, 28, 29]).score
  assert.ok(sloppy < 70, `sloppy: ${sloppy}`)
  assert.ok(Math.abs(degrade(sloppy, () => 0.99).cents) >= 5, 'detune should be audible')
})

test('uneven rhythm scores below even rhythm at the same accuracy', () => {
  const wobbly = run(30, (i) => (i % 2 ? 90 : 420)).score
  assert.ok(wobbly < 90, `wobbly: ${wobbly}`)
})

test('slow typing scores below target speed but keeps accuracy credit', () => {
  const slow = run(30, () => 1000).score // 12 WPM
  assert.ok(slow < 90 && slow > 60, `slow: ${slow}`)
})

test('a pause does not count as uneven rhythm', () => {
  const paused = run(30, (i) => (i === 25 ? 5000 : 200)).score
  assert.ok(paused >= 95, `paused: ${paused}`)
})

test('the score recovers after a bad patch', () => {
  const bad = run(10, steady, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  const better = run(10, steady, [], bad.tracker)
  assert.ok(bad.score < 40, `bad: ${bad.score}`)
  assert.equal(better.score, 100)
})

test('score is always an integer from 0 to 100', () => {
  for (let n = 1; n < 40; n++) {
    const { score } = run(n, (i) => 50 + ((i * 97) % 700), [1, 4, 5, 9, 14])
    assert.ok(Number.isInteger(score) && score >= 0 && score <= 100, `${n}: ${score}`)
  }
})

test('layers join at their thresholds', () => {
  assert.deepEqual(layersFor(BASS_AT - 1), { bass: false, drums: false })
  assert.deepEqual(layersFor(BASS_AT), { bass: true, drums: false })
  assert.deepEqual(layersFor(DRUMS_AT), { bass: true, drums: true })
})

test('a mistake drops only the top layer', () => {
  assert.deepEqual(layersFor(afterMistake(DRUMS_AT + 40)), { bass: true, drums: false })
  assert.deepEqual(layersFor(afterMistake(BASS_AT)), { bass: false, drums: false })
  assert.equal(afterMistake(5), 2)
  assert.equal(afterMistake(0), 0)
})

test('momentum builds from correct keys and starts at zero', () => {
  const { tracker } = run(DRUMS_AT, steady)
  assert.deepEqual(layersFor(tracker.momentum), { bass: true, drums: true })
  assert.deepEqual(layersFor(newTracker().momentum), { bass: false, drums: false })
})

test('clean play is not degraded', () => {
  const d = degrade(CLEAN_AT, () => 0.9)
  assert.equal(d.cents, 0)
  assert.equal(d.muted, false)
  assert.equal(degrade(100, () => 0).muted, false)
})

test('degradation grows as the score falls and stays bounded', () => {
  const rnd = () => 0.99
  const at = (s: number) => degrade(s, rnd)
  assert.ok(Math.abs(at(60).cents) < Math.abs(at(30).cents))
  assert.ok(Math.abs(at(30).cents) < Math.abs(at(0).cents))
  assert.ok(Math.abs(at(0).cents) <= 60)
  assert.ok(at(0).velocity < at(50).velocity && at(50).velocity < at(100).velocity)
  assert.ok(at(0).length < at(50).length && at(50).length <= at(100).length)
  assert.ok(at(0).pad < at(100).pad)
})

test('notes are only muted at the bottom of the range', () => {
  assert.equal(degrade(60, () => 0).muted, false)
  assert.equal(degrade(5, () => 0).muted, true)
  assert.equal(degrade(5, () => 0.99).muted, false)
})

test('summary averages scores and counts full-band keys', () => {
  let t = newTotals()
  t = addToTotals(t, 100, { bass: true, drums: true })
  t = addToTotals(t, 100, { bass: true, drums: false })
  t = addToTotals(t, 50, { bass: true, drums: true })
  t = addToTotals(t, 80, { bass: false, drums: false })
  const s = summarize(t)
  assert.equal(s.average, 83)
  assert.equal(s.full, 0.25)
  assert.deepEqual(summarize(newTotals()), { average: 100, full: 0 })
})

test('perfect needs both a clean average and near-perfect accuracy', () => {
  assert.equal(isPerfect({ average: 95, full: 0.9 }, 0.98), true)
  assert.equal(isPerfect({ average: 95, full: 0.9 }, 0.9), false)
  assert.equal(isPerfect({ average: 80, full: 0.5 }, 1), false)
})

test('the pause after a Space does not lower the score', () => {
  assert.equal(runWords(40, 4), 100)
  assert.equal(runWords(40, 3), 100)
})

test('an uneven gap inside a word still lowers the score after Spaces are ignored', () => {
  let tracker = newTracker()
  let now = 1000
  let score = 100
  for (let i = 0; i < 20; i++) {
    now += i % 2 ? 80 : 450
    const r = record(tracker, true, now, false)
    tracker = r.tracker
    score = r.quality.score
  }
  assert.ok(score < 90, `wobbly: ${score}`)
})
