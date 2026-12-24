// A film that repeats: its sound goes over the join without a breath and its last picture leads into the first.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { run, tool } from '../elvideo/scripts/lib/machine.mjs'
import { film, folder, patch, record, scene, skill, strength } from './kit.mjs'

const page = (body, more = 'data-loop') => `<main data-size="360x640" data-fps="30" data-seconds="3" ${more}>${body}</main>`

test('what still rings at the end of a loop is heard over its beginning', async () => {
	const ring = '<script>stage.score((audio, out, { bell }) => bell(audio, out, 2.7))</script>'
	const [loop, plain] = await Promise.all([film(scene('ring', page(ring)), '--draft'), film(scene('ring-once', page(ring, '')), '--draft')])
	const [over, silent] = await Promise.all([strength(loop, 0.05, 0.5), strength(plain, 0.05, 0.5)])
	assert.ok(over > silent + 30, `${over.toFixed(1)} dB in the loop, ${silent.toFixed(1)} without it`)
})

test('a bed as long as the loop does not breathe at the join, and makes room before the voice comes round again', async () => {
	await record('bed.mp4', 'color=gray:s=360x640:r=30:d=3', '.3*sin(2*PI*2000*t)'.replace(/^/, "aevalsrc='").concat("':s=48000:d=3"))
	await record('first.mp4', 'color=gray:s=360x640:r=30:d=1', "aevalsrc='.4*sin(2*PI*300*t)':s=48000:d=1")
	const bed = '<audio src="bed.mp4" data-duck="12"></audio>'
	const alone = await film(scene('bed', page(bed)), '--draft')
	const [start, edge, middle] = await Promise.all([strength(alone, 0.003, 0.01), strength(alone, 2.985, 2.997), strength(alone, 1.4, 1.6)])
	assert.ok(middle - edge < 1, `the end is ${(middle - edge).toFixed(1)} dB under the middle`)
	assert.ok(middle - start < 1, `the beginning is ${(middle - start).toFixed(1)} dB under the middle`)
	const spoken = await film(scene('round', page(`<video src="first.mp4"></video>${bed}`)), '--draft')
	const [before, after, open] = await Promise.all([[2.94, 3], [0.2, 0.8], [2, 2.6]].map(([from, to]) => strength(spoken, from, to, 2000)))
	assert.ok(open - before > 5, `the bed is still ${(open - before).toFixed(1)} dB under its level when the loop turns`)
	assert.ok(open - after > 8, `${(open - after).toFixed(1)} dB under the voice`)
})

test('look tells a loop that jumps from one that closes', async () => {
	const ball = (path) => `<style>main{background:#0fd3c0}i{position:absolute;left:0;top:200px;width:200px;height:200px;background:#e0102a}</style>${page(`<i id="it"></i><script>stage.on((t) => { it.style.translate = ${path} })</script>`)}`
	const [closed, open] = await Promise.all([['closed', "(80 + 80 * Math.cos(t * Math.PI * 2 / 3)) + 'px'"], ['open', "(t * 50) + 'px'"]].map(async ([name, path]) => (await skill('look.mjs', scene(name, ball(path)), '--brief')).stdout))
	assert.match(closed, /The loop closes/)
	assert.doesNotMatch(closed, /the loop jumps/)
	assert.match(open, /- 3\.0 s {2}the loop jumps: from the last frame to the first the picture changes by \d+\.\d, and by \d\.\d between their neighbors/)
})

test('a flood that grows inside a still box is blurred like anything that moves', async () => {
	const flood = await film(scene('flood', `<style>main{background:#fff}#red{position:absolute;inset:0;background:#e0102a;clip-path:inset(0 calc(360px - var(--open) * 1px) 0 0)}</style><main data-size="360x640" data-fps="30" data-seconds="1" data-shutter="360"><div id="red"></div><script>stage.move('#red', [[0, { open: 0 }, .01], [0, { open: 360 }, 1, (share) => share]])</script></main>`))
	// At frame 15 the edge goes from 180 to 192 while the shutter is open: halfway it is half red.
	const [red, half, white] = await Promise.all([170, 185, 200].map((x) => patch(flood, 15, [x, 300, 2, 2])))
	assert.ok(red[1] < 60 && white[1] > 240, `${red} and ${white}`)
	assert.ok(half[1] > 90 && half[1] < 235, `the edge is ${half}`)
})

/** Two turns of a film with nothing between them: what sounds above a frequency from one moment to another, sample by sample. */
async function turned(file, above, from, to) {
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', file, '-filter_complex', `[0:a]asplit[a][b];[a][b]concat=v=0:a=1,highpass=f=${above}:p=2,highpass=f=${above}:p=2,atrim=${from}:${to}`, '-ac', '1', '-ar', '48000', '-f', 'f32le', 'pipe:1'])
	return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length))
}

test('the finished file turns without a click, also after an app compresses it again', async () => {
	// Whole turns of a low note: anything above 2.5 kHz where the loop closes was added on the way.
	const made = await film(scene('turn', page('<script>stage.score((audio, out) => { const low = new OscillatorNode(audio, { frequency: 220 }); low.connect(new GainNode(audio, { gain: .3 })).connect(out); low.start() })</script>')), '--draft')
	const again = made.replace('.mp4', '-app.m4a')
	await run(tool('ffmpeg'), ['-v', 'error', '-i', made, '-vn', '-c:a', 'aac', '-b:a', '128k', '-y', again])
	for (const file of [made, again]) {
		const loudest = 20 * Math.log10((await turned(file, 2500, 2.9, 3.1)).reduce((most, value) => Math.max(most, Math.abs(value)), 1e-9))
		assert.ok(loudest < -50, `a click of ${loudest.toFixed(1)} dB where the loop closes`)
	}
})
