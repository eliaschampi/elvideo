// When things happen: the clock of a scene, its anchors, its captions and its held frames.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { studio } from '../elvideo/scripts/lib/studio.mjs'
import { brightness, folder, record, scene, skill } from './kit.mjs'

/** Opens a scene and answers with the start and the end of everything that has an id or a class. */
async function clock(name, body) {
	const set = await studio(scene(name, body))
	try {
		const list = await set.evaluate("stage.studio.items().map(({ element, at, end }) => [element.id || element.className || element.localName, at, end, element.textContent, [...element.querySelectorAll(':scope > .word')].map((word) => [word.className, Number(word.style.getPropertyValue('--say'))])])")
		return { ...set, items: list, at: Object.fromEntries(list.map(([key, at, end]) => [key, [Number(at.toFixed(3)), Number(end.toFixed(3))]])), start: await set.evaluate("getComputedStyle(document.querySelector('main')).getPropertyValue('--two')") }
	} finally {
		await set.close()
	}
}

test('sections follow each other and anything can follow something by name', async () => {
	const { at, seconds, start, notes } = await clock('clock', `<main data-size="360x640" data-fps="30">
		<div><section id="one" data-for="1"></section><section id="two" data-for="1.5"><i id="late" data-at=".5"></i></section><section id="early" data-at="-.5" data-for="1"></section></div>
		<div><i id="follow" data-at="#one+.2" data-until="#two+.3"></i><i id="lead" data-at="#two-.25" data-for=".5"></i></div></main>`)
	assert.deepEqual([...notes], [])
	assert.deepEqual(at, { main: [0, 3], one: [0, 1], two: [1, 2.5], late: [1.5, 2.5], early: [2, 3], follow: [0.2, 1.3], lead: [0.767, 1.267] })
	assert.equal(seconds, 3)
	assert.equal(Number(start), 1)
})

test('captions keep the written words and take the time of the spoken ones', async () => {
	await record('voice.mp4', 'color=gray:s=360x640:r=30:d=6', "aevalsrc='.3*sin(2*PI*200*t)':s=48000:d=6")
	// The recording says one word wrong, joins two and adds one that is not in the script.
	writeFileSync(join(folder, 'voice.json'), JSON.stringify([[1, 1.3, 'la'], [1.3, 1.8, 'tasa'], [1.8, 2.4, 'sobrevivió'], [2.4, 2.6, 'eh'], [2.6, 2.7, 'al'], [2.7, 3.4, 'gato'], [4.5, 5, 'ayer']]))
	const { items } = await clock('captions', `<main data-size="360x640" data-fps="30"><video src="voice.mp4" data-words="voice.json" data-in=".5" data-out="5.8"></video><p data-captions>
		la taza sobrevivió
		al *gato*
		ayer
	</p></main>`)
	const lines = items.filter(([name]) => name === 'line').map(([, at, end, text, words]) => ({ text, at: Number(at.toFixed(2)), end: Number(end.toFixed(2)), words }))
	assert.deepEqual(lines.map(({ text }) => text), ['la taza sobrevivió', 'al gato', 'ayer'])
	// The recording starts at .5, so everything is heard half a second earlier in the film.
	assert.deepEqual(lines.map(({ at }) => at), [0.5, 2.1, 4])
	assert.deepEqual(lines.map(({ end }) => end), [2.1, 3.2, 4.8])
	assert.deepEqual(lines[0].words, [['word', 0], ['word', 0.3], ['word', 0.8]])
	assert.equal(lines[1].words[1][0], 'word key')
})

test('speed 0 holds one frame', async () => {
	await record('blink.mp4', "color=black:s=360x640:r=30:d=2,drawbox=c=white:t=fill:enable='between(n,33,33)'")
	const target = join(folder, 'held.mp4')
	const { status, stderr } = await skill('render.mjs', scene('held', '<main data-size="360x640" data-fps="30"><video src="blink.mp4" data-in="1.1" data-speed="0" data-for="1"></video></main>'), target)
	assert.equal(status, 0, stderr)
	const light = await brightness(target)
	assert.equal(light.length, 30)
	assert.ok(light.every((value) => value > 240), light.join())
})

test('a transition never moves anything', async () => {
	const target = join(folder, 'jump.mp4')
	const body = '<main data-size="360x640" data-fps="30" style="background:#000"><section data-for="1"><b style="position:absolute;inset:0;background:#fff;transition:opacity .5s linear"></b></section><script>stage.on((t) => (document.querySelector("b").style.opacity = t < .5 ? 0 : 1))</script></main>'
	const { status, stderr } = await skill('render.mjs', scene('jump', body), target)
	assert.equal(status, 0, stderr)
	assert.deepEqual((await brightness(target)).map((value) => (value > 250 ? 1 : value < 5 ? 0 : value)), Array.from({ length: 30 }, (_, index) => (index < 15 ? 0 : 1)))
})
