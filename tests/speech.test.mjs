// How words with times become phrases with cut points.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { line, pauses, phrases, settle } from '../elvideo/scripts/lib/speech.mjs'

const RATE = 16000
/** Sound that is loud inside the given stretches and has the noise of a room elsewhere. */
const recording = (seconds, loud, room = 0.001) => Float32Array.from({ length: seconds * RATE }, (_, index) => {
	const time = index / RATE
	return Math.sin(index * 0.3) * (loud.some(([from, to]) => time >= from && time < to) ? 0.3 : room)
})

test('pauses are the stretches where nobody speaks, in quiet and in noisy rooms', () => {
	for (const room of [0.0001, 0.001, 0.03]) assert.deepEqual(pauses(recording(3, [[0.5, 1], [1.5, 2.2]], room), RATE), [[0, 0.5], [1, 1.5], [2.2, 3]], `room ${room}`)
	// A stop inside a word is not a pause.
	assert.deepEqual(pauses(recording(2, [[0, 0.8], [0.86, 2]]), RATE), [])
})

test('words end where they stop sounding', () => {
	const glued = [[0, 1.2, 'uno'], [1.2, 2, 'dos'], [2, 2.6, 'tres']]
	assert.deepEqual(settle(glued, [[0.7, 1.1], [2.4, 2.6]]), [[0, 0.7, 'uno'], [1.2, 2, 'dos'], [2, 2.4, 'tres']])
	assert.deepEqual(settle(glued, []), glued)
})

test('phrases break at sentences and breaths, and their times never reach the next word', () => {
	const words = [[1, 1.2, 'Hoy', 1], [1.2, 1.5, 'cayó.', 1], [1.6, 1.8, 'Nadie', 1], [1.8, 2, 'lo', 1], [2, 2.4, 'Kadyr', 0.3], [3.4, 3.6, 'vio', 1]]
	const found = phrases(words)
	assert.deepEqual(found.map(({ text }) => text), ['Hoy cayó.', 'Nadie lo Kadyr', 'vio'])
	assert.deepEqual(found.map(({ from, to }) => [from, to].map((time) => Number(time.toFixed(2)))), [[0.92, 1.55], [1.55, 2.54], [3.32, 3.74]])
	assert.equal(line(found[1]), '1.55 2.54  Nadie lo ~Kadyr~')
	assert.deepEqual(phrases([[0, 0.5, 'Uno.', 1], [0.52, 1, 'Dos.', 1]]).map(({ tight }) => tight), [false, true])
})

test('a repeated take points to the next one', () => {
	const say = (from, text) => text.split(' ').map((word, index) => [from + index * 0.2, from + index * 0.2 + 0.18, word, 1])
	const found = phrases([...say(0, 'esta taza no estaba en la mesa.'), ...say(3, 'perdón.'), ...say(5, 'esta taza ya no estaba en la mesa.')])
	assert.equal(found[0].again?.toFixed(2), '4.92')
	assert.equal(found[2].again, undefined)
})
