// What the mix does by itself: the same strength for every take, a steady voice, music that makes room, and a film as loud as phones expect.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { run, tool } from '../elvideo/scripts/lib/machine.mjs'
import { film, folder, loudness, onsets, record, scene, skill, strength } from './kit.mjs'

const close = (actual, expected, room, message) => assert.ok(Math.abs(actual - expected) <= room, `${message}: ${actual.toFixed(1)}, expected ${expected} within ${room}`)
const shot = (name, seconds, sound) => record(name, `color=gray:s=360x640:r=30:d=${seconds}`, `aevalsrc='${sound}':s=48000:d=${seconds}`)
const page = (body) => `<main data-size="360x640" data-fps="30">${body}</main>`

test('a film is as loud as phones expect, whether it was recorded low or loud', async () => {
	await Promise.all([['low', 0.02], ['loud', 0.95]].map(async ([name, level]) => {
		await shot(`${name}.mp4`, 4, `${level}*sin(2*PI*220*t)*(.6+.4*sin(2*PI*3*t))`)
		const [integrated, peak] = await loudness(await film(scene(name, page(`<video src="${name}.mp4"></video>`))))
		close(integrated, -14, 1, `${name} loudness`)
		assert.ok(peak <= -1, `${name} peaks at ${peak} dB`)
	}))
})

test('sharp hits never reach the ceiling', async () => {
	await shot('hits.mp4', 4, '.9*exp(-60*mod(t,.8))*sin(2*PI*180*t)')
	const [, peak] = await loudness(await film(scene('hits', page('<video src="hits.mp4"></video>'))))
	assert.ok(peak <= -1, `${peak} dB`)
})

test('a blow is heard on its instant, and a film opens as strong as it goes on', async () => {
	const tone = (from, to) => `{ const note = new OscillatorNode(audio, { frequency: 2000 }); note.connect(new GainNode(audio, { gain: .3 })).connect(out); note.start(${from}); note.stop(${to}) }`
	const made = await film(scene('instant', `<main data-size="360x640" data-fps="30" data-seconds="3"><script>stage.score((audio, out) => { ${tone(0, 1)} ${tone(2, 3)} })</script></main>`), '--draft')
	const [, blow] = await onsets(made)
	close(blow * 1000, 2000, 2, 'the blow, in milliseconds')
	close(await strength(made, 0.002, 0.01), await strength(made, 0.4, 0.6), 1, 'the first moment')
})

test('the noise of an empty room does not become a roar', async () => {
	await shot('room.mp4', 3, '.004*(random(0)*2-1)')
	const [integrated] = await loudness(await film(scene('room', page('<video src="room.mp4"></video>'))))
	assert.ok(integrated < -20, `${integrated} LUFS`)
})

test('two takes from different distances come to the same strength', async () => {
	await shot('near.mp4', 2, '.6*sin(2*PI*300*t)')
	await shot('far.mp4', 2, '.04*sin(2*PI*300*t)')
	const target = await film(scene('distances', page('<video src="near.mp4"></video><video src="far.mp4"></video>')))
	close(await strength(target, 2.5, 3.8) - await strength(target, 0.2, 1.5), 0, 1.5, 'the far take next to the near one')
})

test('inside a take, quiet words come up and the room between them does not', async () => {
	// Three seconds of a loud voice, two of the room, three of the same voice 14 dB lower.
	await shot('words.mp4', 8, 'if(lt(t,3),.5*sin(2*PI*300*t),if(lt(t,5),.0025*sin(2*PI*300*t),.1*sin(2*PI*300*t)))')
	const target = await film(scene('steady', page('<video src="words.mp4"></video>')))
	const [loud, room, quiet] = await Promise.all([[0.8, 2.2], [3.8, 4.2], [5.8, 7.6]].map(([from, to]) => strength(target, from, to)))
	assert.ok(loud - quiet < 6, `14 dB apart in the recording, ${(loud - quiet).toFixed(1)} in the film`)
	assert.ok(loud - room > 30, `the room is ${(loud - room).toFixed(1)} dB under the voice`)
})

test('music goes down while somebody speaks and comes back', async () => {
	await shot('talk.mp4', 6, 'if(between(t,2,4),.4*sin(2*PI*300*t),0)')
	await shot('song.mp4', 6, '.3*sin(2*PI*2000*t)')
	const target = await film(scene('duck', page('<video src="talk.mp4"></video><audio src="song.mp4" data-at="0" data-duck="12"></audio>')))
	const [before, during, after] = await Promise.all([[0.3, 1.5], [2.5, 3.8], [5.2, 5.9]].map(([from, to]) => strength(target, from, to, 2000)))
	close(before - during, 12, 3, 'how far the music goes down')
	close(before - after, 0, 1.5, 'and how it comes back')
})

test('one sound is placed, tuned and sent to a side from the page, so no film needs a mixer of its own', async () => {
	await shot('note.mp4', 3, '.3*sin(2*PI*440*t)')
	const target = await film(scene('placed', page('<section data-for="4"></section><audio src="note.mp4" data-at="1" data-in="0" data-for="2" data-duck="0" data-pan="-1" data-tune="12" data-volume=".5"></audio>')), '--draft')
	const [start] = await onsets(target)
	close(start, 1, 0.03, 'where it starts')
	close(await strength(target, 1.2, 2.8, 880) - await strength(target, 1.2, 2.8, 440), 40, 25, 'an octave up')
	assert.ok(await strength(target, 1.2, 2.8) - await strength(target, 3.2, 3.8) > 20, 'it ends on time')
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', target, '-ac', '2', '-f', 'f32le', 'pipe:1'])
	const samples = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length))
	const [left, right] = [0, 1].map((side) => samples.reduce((most, value, index) => (index % 2 === side ? Math.max(most, Math.abs(value)) : most), 0))
	assert.ok(left > right * 20, `left ${left}, right ${right}`)
})

test('a video supplies narration and a separate bed follows the same mix through the starter', async () => {
	const voice = await shot('voice #1.mp4', 6, 'if(between(t,2,4),.4*sin(2*PI*300*t),0)')
	const bed = await shot('bed & room.mp4', 8, '.3*sin(2*PI*2000*t)')
	writeFileSync(join(folder, 'read.txt'), 'line | Ahora')
	writeFileSync(join(folder, 'clock.json'), '[[2,4,"Ahora"]]')
	const made = await skill('start.mjs', 'read.txt', 'both.html', '--size', '360x640', '--voice', voice, '--words', 'clock.json', '--music', bed)
	assert.equal(made.status, 0, made.stderr)
	const target = await film(join(folder, 'both.html'), '--draft')
	const [before, during, after] = await Promise.all([[.3, 1.5], [2.5, 3.8], [5.2, 5.9]].map(([from, to]) => strength(target, from, to, 2000)))
	close(before - during, 12, 3, 'bed under narration')
	close(before - after, 0, 1.5, 'return after narration')
})
