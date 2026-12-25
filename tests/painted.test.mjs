// Words painted on a canvas, what the review says it did not check, too many colors, and the light copies.
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { probe, run, tool } from '../elvideo/scripts/lib/machine.mjs'
import { folder, record, scene, skill } from './kit.mjs'

const ask = async (...args) => {
	const { status, stdout, stderr } = await skill('look.mjs', ...args)
	assert.equal(status, 0, stderr)
	return { stdout, leads: stdout.split('\n').filter((line) => line.startsWith('- ')) }
}
/** A photo-like ground with something moving, and words painted by the script. `c` is the context, `t` the time. */
const canvas = (draw, setup = '') => `<main data-size="1080x1920" data-fps="30"><section data-for="2"><canvas id="c" width="1080" height="1920"></canvas><script>{
	const c = document.querySelector('#c').getContext('2d')
	${setup}
	stage.on((t) => {
		c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1
		c.fillStyle = '#c9c0b0'; c.fillRect(0, 0, 1080, 1920)
		c.fillStyle = '#a5361f'; c.fillRect(100 + 300 * t, 400, 420, 420)
		c.fillStyle = '#1c2a33'; c.font = '700 100px sans-serif'; c.textAlign = 'left'
		${draw}
	})
}</script></section></main>`

test('each defect of a painted text is named once, with its words', { concurrency: 3 }, async (suite) => {
	const defects = {
		small: ["c.font = '24px sans-serif'; c.fillText('tiny words', 80, 1000)", /24 px is small on a phone/],
		shrunk: ["c.scale(.25, .25); c.fillText('tiny words', 320, 4000)", /25 px is small on a phone/],
		letters: ["c.font = '24px sans-serif'; let x = 80; for (const one of 'tiny words') { c.fillText(one, x, 1000); x += c.measureText(one).width + 2 }", /24 px is small on a phone/],
		stored: ['c.drawImage(label, 80, 950, 200, 50)', /25 px is small on a phone/, "const label = Object.assign(document.createElement('canvas'), { width: 800, height: 200 }); { const l = label.getContext('2d'); l.font = '100px sans-serif'; l.fillText('tiny words', 20, 120) }"],
		low: ["c.fillText('tiny words', 80, 1750)", /in the bottom 20 %/],
		wide: ["c.fillText('tiny words', 800, 1100)", /the edge of the frame cuts it/],
		pale: ["c.fillStyle = '#b3aa9a'; c.fillText('tiny words', 80, 1100)", /contrast 1\.\d where it is weakest/],
		quick: ["if (t < .3) c.fillText('tiny words', 80, 1100)", /still for 0\.\d s and needs 0\.9 s to read/],
		restless: ["c.fillText('tiny words', 80 + 200 * t, 1100)", /never stands still long enough to read/],
	}
	await Promise.all(Object.entries(defects).map(([name, [draw, expected, setup]]) => suite.test(name, async () => {
		const { leads } = await ask(scene(`painted-${name}`, canvas(draw, setup)))
		assert.equal(leads.length, 1, leads.join('\n'))
		assert.match(leads[0], /canvas#c "tiny words": /)
		assert.match(leads[0], expected)
	})))
})

test('a painted scene in order has no leads: outlines, shadows, typing, counting and round seals are not defects', async () => {
	const draw = `
		c.save(); c.globalAlpha = .6; c.fillText('Año en pie', 88, 1108); c.restore()
		c.lineWidth = 6; c.strokeText('Año en pie', 80, 1100); c.fillText('Año en pie', 80, 1100)
		c.fillText('Todo a tiempo'.slice(0, Math.ceil(t * 40)), 80, 1300)
		c.fillText('S/ ' + Math.min(90, Math.floor(t * 180)), 80, 950)
		c.font = '20px sans-serif'; [...'SELLO DE LA CASA'].forEach((one, i) => { c.save(); c.translate(800, 1000); c.rotate(i * .39); c.fillText(one, 0, -90); c.restore() })`
	const { stdout, leads } = await ask(scene('painted-good', canvas(draw)), '--brief')
	assert.deepEqual(leads, [], stdout)
	assert.match(stdout, /^No leads$/m)
	assert.match(stdout, /Texts checked: 0 on the page, 3 painted/)
})

test('forty painted labels with one defect are one lead', async () => {
	const draw = "c.font = '20px sans-serif'; for (let i = 0; i < 40; i++) c.fillText('label ' + String.fromCharCode(97 + i % 26) + (i > 25 ? 'z' : ''), 80 + 300 * (i % 3), 900 + 40 * Math.floor(i / 3))"
	const { leads } = await ask(scene('painted-many', canvas(draw)))
	const small = leads.filter((line) => /small on a phone/.test(line))
	assert.equal(small.length, 1, leads.join('\n'))
	assert.match(small[0], /The same in 39 more: "label \w+", /)
	assert.ok(small[0].length < 400, small[0])
})

test('what was not checked is said', async () => {
	const texture = "const mask = new OffscreenCanvas(400, 100).getContext('2d'); mask.font = '80px sans-serif'; mask.fillText('GRACIAS', 0, 80); mask.getImageData(0, 0, 400, 100)"
	const path = scene('painted-lost', canvas("c.fillText('Año en pie', 80, 1100)", texture))
	assert.match((await ask(path)).stdout, /Not checked, faint or used as texture, mask or 3D: "GRACIAS"$/m)
	const hidden = scene('painted-hidden', canvas("c.fillText('Año en pie', 80, 1100)", "const f = document.querySelector('#c').parentElement.appendChild(Object.assign(document.createElement('canvas'), { style: 'display:none' })).getContext('2d'); f.fillText('FELIZ', 0, 80)"))
	assert.match((await ask(hidden)).stdout, /Not checked, faint .*: "FELIZ"$/m)
	const faint = scene('painted-faint', canvas("c.fillText('Año en pie', 80, 1100); c.globalAlpha = .3; c.fillText('apenas', 80, 1300)"))
	assert.match((await ask(faint)).stdout, /Not checked, faint .*: "apenas"$/m)
	const { stdout } = await ask(path, '--brief', '--at', '.5')
	assert.match(stdout, /Pictures only\. Text, sound, color and movement were not checked/)
})

test('many strong colors at once are questioned, two are not', async () => {
	const stripes = (colors, more = '') => `<main data-size="1080x1920" data-fps="30" data-seconds="1"><style>.clip{position:absolute;width:300px;height:300px}i{position:absolute;left:0;width:1080px;height:${1920 / colors.length}px}@keyframes go{to{transform:translateX(200px)}}b{position:absolute;width:200px;height:200px;background:#fff;animation:go 1s linear both}</style>${colors.map((color, index) => `<i style="top:${(1920 / colors.length) * index}px;background:${color}"></i>`).join('')}<b></b>${more}</main>`
	const five = ['#ff3b30', '#ffcc00', '#34c759', '#00c7ff', '#af52de']
	await run(tool('ffmpeg'), ['-v', 'error', '-f', 'lavfi', '-i', 'color=gray:s=300x300', '-frames:v', '1', '-y', join(folder, 'thing.jpg')])
	// A photo is a clip that stands still, so it does not excuse the colors around it.
	for (const more of ['', '<video src="thing.jpg" data-speed="0" data-for="1" muted></video>']) {
		const loud = await ask(scene(`loud${more.length}`, stripes(five, more)))
		assert.match(loud.leads.join('\n'), /5 strong colors fill \d+ % of the picture/, more)
	}
	const calm = await ask(scene('calm', stripes(['#d4141e', '#f6eedd', '#d4141e', '#f0b429', '#17130f'])))
	assert.doesNotMatch(calm.leads.join('\n'), /strong colors/)
})

test('grain does not pass for movement', async () => {
	const { leads } = await ask(scene('grainy', '<main data-size="1080x1920" data-fps="30" data-seconds="3" data-grain=".06"><style>b{position:absolute;left:200px;top:500px;width:600px;height:600px;background:#a5361f;animation:go .5s linear both}@keyframes go{from{transform:translateX(-400px)}}main{background:#c9c0b0}</style><b></b></main>'))
	assert.match(leads.join('\n'), /nothing moves for 2\.\d s/)
})

test('a small thing that trembles counts as movement, in the scene and in the film', async () => {
	const quiet = scene('quiet', '<main data-size="1080x1920" data-fps="30" data-seconds="3" data-grain=".06"><style>main{background:#e4572e}b{position:absolute;left:420px;top:900px;width:240px;height:420px;background:#1c1a3a}</style><b id="phone"></b><script>stage.on((t) => { phone.style.translate = `${Math.sin(t * 60) * 7}px 0` })</script></main>')
	const film = join(folder, 'quiet.mp4')
	assert.equal((await skill('render.mjs', quiet, film, '--draft')).status, 0)
	for (const file of [quiet, film]) assert.doesNotMatch((await ask(file, '--no-speech')).leads.join('\n'), /nothing moves/, file)
})

test('a film and a recording come with a light copy, so nobody opens the whole file', { concurrency: 2 }, async (suite) => {
	const heavy = await record('heavy.mp4', "testsrc2=s=1080x1920:r=30:d=2,noise=alls=40:allf=t", 'sine=f=330:r=48000:d=2')
	const make = (name, ...sound) => run(tool('ffmpeg'), ['-v', 'error', '-f', 'lavfi', '-i', ...sound, '-y', join(folder, name)])
	await Promise.all([make('bed.wav', 'sine=f=330:r=48000:d=12', '-ac', '2'), make('hit.wav', 'sine=f=90:r=48000:d=0.3')])
	await suite.test('film', async () => {
		const { stdout } = await ask(heavy, '--brief', '--no-speech')
		const copy = stdout.match(/Light copy to watch and hear: (.+\.mp4) \([\d.]+ MB instead of [\d.]+ MB\)/)?.[1]
		assert.ok(copy, stdout)
		assert.ok(statSync(copy).size < statSync(heavy).size / 8)
		const { seconds, width, sound } = await probe(copy)
		assert.ok(Math.abs(seconds - 2) < 0.15 && width === 360 && sound)
		assert.doesNotMatch((await ask(heavy, '--at', '1')).stdout, /Light copy/)
	})
	await suite.test('recording', async () => {
		const { stdout } = await skill('takes.mjs', 'bed.wav', 'hit.wav', '--no-speech', '--brief')
		const copies = [...stdout.matchAll(/(\d) \| Light copy to hear: (.+\.wav) \(/g)]
		assert.deepEqual(copies.map(([, number]) => number), ['1'], stdout) // a short hit is light already
		assert.ok(statSync(copies[0][2]).size < statSync(join(folder, 'bed.wav')).size / 4)
		assert.ok(Math.abs((await probe(copies[0][2])).seconds - 12) < 0.05)
	})
})
