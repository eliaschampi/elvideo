// What a finished film must keep: the colors, the time, the sound, and the same result every time.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import { brightness, film, fingerprint, folder, onsets, patch, record, row, scene, skill } from './kit.mjs'

const close = (actual, expected, room, message) => assert.ok(Math.abs(actual - expected) <= room, `${message}: ${actual}, expected ${expected} within ${room}`)

test('colors of the page and of the footage survive', async () => {
	const colors = ['e8542f', '1f6f54', '3355cc', 'f2e8d5', '808080', '101014']
	const clip = await record('colors.mp4', `${colors.map((color, index) => `color=0x${color}:s=360x160:r=30:d=1[c${index}]`).join(';')};${colors.map((_, index) => `[c${index}]`).join('')}vstack=inputs=${colors.length}`)
	const path = scene('colors', `<main data-size="720x960" data-fps="30"><section data-for="1"><video src="${clip}" data-for="1" muted style="width:360px;height:960px;object-fit:fill"></video>
		${colors.map((color, index) => `<i style="position:absolute;left:360px;top:${index * 160}px;width:360px;height:160px;background:#${color}"></i>`).join('')}</section></main>`)
	const target = await film(path)
	const apart = []
	for (const [index, color] of colors.entries()) {
		const at = (x) => [x + 80, index * 160 + 50, 200, 60]
		// Footage has to match its recording, which is already some levels away from the color it was made from.
		const wanted = { page: [0, 2, 4].map((place) => parseInt(color.slice(place, place + 2), 16)), footage: await patch(clip, 10, at(0)) }
		for (const [name, x] of [['footage', 0], ['page', 360]]) {
			const seen = await patch(target, 10, at(x))
			apart.push([name, color, seen.map((value, channel) => value - wanted[name][channel])])
		}
	}
	const worst = (name) => Math.max(...apart.filter(([kind]) => kind === name).flatMap(([, , gaps]) => gaps.map(Math.abs)))
	assert.ok(worst('footage') <= 3 && worst('page') <= 2, apart.map(([name, color, gaps]) => `${name} #${color} ${gaps.join(' ')}`).join('\n'))
})

test('picture and sound of a cut stay together', async () => {
	// The recording flashes and beeps at 1.0 s.
	const clip = await record('flash.mp4', "color=black:s=360x640:r=60:d=3,drawbox=c=white:t=fill:enable='between(t,1,1.2)'", "aevalsrc='if(between(t,1,1.2),.5*sin(2*PI*1000*t),0)':s=48000:d=3")
	const target = await film(scene('flash', `<main data-size="360x640" data-fps="30"><section data-for=".5"></section><video src="${clip}" data-in=".6" data-out="2"></video><video src="${clip}" data-in=".5" data-out="2.5" data-speed="2"></video></main>`))
	const light = await brightness(target)
	const flashes = light.flatMap((value, index) => (value > 128 && light[index - 1] <= 128 ? [index / 30] : []))
	const beeps = await onsets(target)
	// .5 + (1 - .6) = .9; the second clip starts at 1.9 and arrives twice as fast at 1.9 + .25
	assert.equal(flashes.length, 2, `flashes at ${flashes}`)
	assert.equal(beeps.length, 2, `beeps at ${beeps}`)
	for (const [index, expected] of [0.9, 2.15].entries()) {
		close(flashes[index], expected, 0.034, 'flash')
		close(beeps[index], expected, 0.034, 'beep')
	}
})

test('a made sound lands on its element', async () => {
	const target = await film(scene('cue', '<style>b{position:absolute;inset:0;background:#fff;animation:on .01s calc(.5s) both}@keyframes on{from{opacity:0}}</style><main data-size="360x640" data-fps="30"><section data-for="2"></section><section data-for="2"><b data-sound="thud"></b></section></main>'))
	const light = await brightness(target)
	close(light.findIndex((value) => value > 128) / 30, 2.5, 0.034, 'the element')
	close((await onsets(target))[0], 2.5, 0.02, 'its sound')
})

test('the shutter stays open: what moves leaves a trail, what rests stays sharp', async () => {
	// A bar of 20 px rests for half a second and then crosses 900 px in half a second: 60 px a frame, 30 of them with the shutter open.
	const target = await film(scene('shutter', '<style>b{position:absolute;left:40px;top:0;width:20px;height:100%;background:#fff;animation:go .5s linear .5s both}@keyframes go{to{transform:translateX(900px)}}</style><main data-size="1080x400" data-fps="30"><section data-for="1" style="background:#000"><b></b></section></main>'))
	const lit = (pixels) => pixels.flatMap((value, place) => (value > 24 ? [place] : []))
	const [still, moving] = [await row(target, 8, 200), await row(target, 22, 200)]
	close(lit(still).length, 20, 4, 'width of the resting bar')
	close(lit(moving).length, 50, 6, 'width of the moving bar')
	// One trail without gaps, darker than the bar that rests.
	assert.equal(lit(moving).at(-1) - lit(moving)[0] + 1, lit(moving).length)
	assert.ok(Math.max(...moving) < Math.max(...still) - 15, `${Math.max(...moving)} moving, ${Math.max(...still)} at rest`)
})

test('several recordings and drawings, each in its own box, are all seen', async () => {
	const clip = await record('boxed.mp4', 'color=0x3355cc:s=360x160:r=30:d=1')
	const boxes = [`<video src="${clip}" data-for="1" muted></video>`, '<canvas width="360" height="160"></canvas>'].flatMap((inside, column) => [0, 200].map((top) => `<div style="position:absolute;left:${column * 380}px;top:${top}px;width:360px;height:160px">${inside}</div>`))
	const target = await film(scene('boxes', `<main data-size="740x360" data-fps="30" data-seconds="1">${boxes.join('')}<script>for (const drawing of document.querySelectorAll('canvas')) { const pen = drawing.getContext('2d'); pen.fillStyle = '#e8542f'; pen.fillRect(0, 0, 360, 160) }</script></main>`))
	for (const [x, wanted] of [[0, [51, 85, 204]], [380, [232, 84, 47]]]) for (const y of [0, 200]) {
		const seen = await patch(target, 10, [x + 100, y + 40, 100, 60])
		assert.ok(seen.every((value, channel) => Math.abs(value - wanted[channel]) < 8), `box at ${x}, ${y}: ${seen}`)
	}
})

test('the same scene gives the same film', async () => {
	const body = `<style>.char{animation:fall .8s var(--drop) calc(var(--i)*.04s) both}@keyframes fall{from{transform:translateY(-500px) rotate(-20deg)}}h1{font:900 90px sans-serif}</style>
		<main data-size="360x640" data-fps="30" data-grain=".04" data-glow=".2"><section data-for="1.5" style="background:#dfe8d2"><h1 data-split="chars" data-sound="whoosh .1">Igual que ayer</h1></section></main>`
	const [one, two] = await Promise.all(['one', 'two'].map((name) => film(scene(name, body))))
	for (const stream of ['v', 'a']) assert.equal(await fingerprint(one, stream), await fingerprint(two, stream), `stream ${stream}`)
	const alone = join(folder, 'alone.mp4')
	assert.equal((await skill('render.mjs', join(folder, 'one.html'), alone, '--from', '.5', '--to', '1')).status, 0)
	const [whole, part] = [await brightness(one), await brightness(alone)]
	assert.equal(part.length, 15)
	part.forEach((value, index) => close(value, whole[index + 15], 1, `frame ${index} of the piece`))
})
