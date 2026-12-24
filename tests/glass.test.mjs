// A sheet of glass bends what the page shows behind it, frosts its middle, shines toward the light and keeps what it holds sharp.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { studio } from '../elvideo/scripts/lib/studio.mjs'
import { scene } from './kit.mjs'

// A red ground that turns blue at x = 180, and a sheet over the middle of it: 60 to 300 across, 200 to 440 down.
const page = (sheet, more = '') => `<style>main { background: linear-gradient(90deg, #e0102a 50%, #0b5bd3 50%) } #pane { position: absolute; left: 60px; top: 200px; width: 240px; height: 240px; border-radius: 40px; --frost: 0 }</style>
	<main data-size="360x640" data-fps="30" data-seconds="1">${sheet}${more}</main>`

/** Rows of pixels of some frames, and what the stage complained about. */
async function rows(name, body, asked) {
	const set = await studio(scene(name, body))
	try {
		const seen = await set.evaluate(`(async () => {
			const rows = []
			for (const [frame, x, y, wide, high] of ${JSON.stringify(asked)}) {
				const copy = new OffscreenCanvas(360, 640).getContext('2d')
				copy.drawImage(await stage.studio.still(frame, false), 0, 0)
				rows.push([...copy.getImageData(x, y, wide, high).data])
			}
			return rows
		})()`)
		return { seen, notes: [...set.notes] }
	} finally {
		await set.close()
	}
}
const dots = (row) => Array.from({ length: row.length / 4 }, (_, index) => row.slice(index * 4, index * 4 + 3))
const bright = (row) => dots(row).reduce((sum, [red, green, blue]) => sum + red + green + blue, 0) / row.length

test('the rim shows what lies further in, from the first frame, and the middle stays where it is', async () => {
	// Blue begins at 180. On the right half everything is blue, so a stripe near the rim tells where the light comes from.
	const stripe = '<i style="position:absolute;left:250px;top:0;width:8px;height:640px;background:#ffe14d"></i>'
	const { seen: [plain, bent], notes } = await rows('bend', page('<div id="pane" data-glass="50"></div>', '').replace('<div id="pane"', `${stripe}<div id="pane"`), [[0, 0, 100, 360, 1], [0, 0, 320, 360, 1]])
	assert.deepEqual(notes, [])
	const yellow = (row) => dots(row).flatMap(([red, green], index) => (red > 180 && green > 150 ? [index] : []))
	const [open, sheet] = [yellow(plain), yellow(bent)]
	assert.deepEqual([open[0], open.at(-1)], [250, 257])
	assert.ok(sheet.at(-1) > 265, `the stripe reaches ${sheet.at(-1)} on the sheet`)
	assert.ok(dots(bent)[179][0] > 150 && dots(bent)[181][2] > 150, 'the middle is not bent')
	assert.deepEqual(dots(bent)[320], dots(plain)[320])
})

test('the frost softens the page and not the words on the sheet, and both numbers can move', async () => {
	const words = '<b style="position:absolute;left:110px;top:100px;width:20px;height:40px;background:#fff"></b>'
	const { seen: [clear, frosted, word], notes } = await rows('frost', page(`<div id="pane" data-glass="30">${words}</div>`, "<script>stage.move('#pane', [[0, { frost: 0 }], [.5, { frost: 10 }, .1]])</script>"), [[5, 160, 280, 40, 1], [25, 160, 280, 40, 1], [25, 165, 320, 10, 1]])
	assert.deepEqual(notes, [])
	const step = (row) => Math.max(...dots(row).slice(1).map(([red], index) => Math.abs(red - dots(row)[index][0])))
	assert.ok(step(clear) > 50, `a clean edge steps by ${step(clear)}`) // 100 on a Mac and 71 on Linux, which blurs the last pixel its own way
	assert.ok(step(frosted) < 30, `a frosted one by ${step(frosted)}`)
	const edge = dots(word).map(([, green]) => green)
	assert.ok(edge.some((value, index) => index && value - edge[index - 1] > 150), `the word blurs too: ${edge}`)
})

test('the rim turned to the light is the bright one', async () => {
	const { seen: [left, right], notes } = await rows('rim', page('<div id="pane" data-glass="30" style="--light-side: -80; --light-high: 5"></div>').replace('linear-gradient(90deg, #e0102a 50%, #0b5bd3 50%)', '#303030'), [[0, 60, 300, 3, 40], [0, 297, 300, 3, 40]])
	assert.deepEqual(notes, [])
	assert.ok(bright(left) > bright(right) * 1.25, `${bright(left)} toward the light, ${bright(right)} away from it`)
})

test('a sheet the page cannot reach, or without a size, says why', async () => {
	const { notes } = await rows('screened', page('<div id="veil" style="opacity:.9"><div id="pane" data-glass></div></div>', '<div id="flat" data-glass></div>'), [])
	assert.match(notes.join('\n'), /div#pane: the page does not reach this glass, because div#veil has opacity/)
	assert.match(notes.join('\n'), /div#flat: data-glass needs a box with a size/)
})

test('a color with the name of a number of the stage is told instead of vanishing', async () => {
	const { notes } = await rows('taken', '<style>:root { --ground: #123456; --wall: .4; --frost: calc(2 * 3) }</style>' + page('<div id="pane" data-glass></div>', '<canvas data-solid><script type="x-shader/solid">vec2 map(vec3 p) { return vec2(sdSphere(p, .1), 0); }</script></canvas>'), [])
	assert.deepEqual(notes, [':root: --ground is a number here. Give #123456 another name'])
})
