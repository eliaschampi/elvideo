// A solid is lit by the stage. The author gives its shape and its matter, the brief its colors and the film its numbers.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { studio } from '../elvideo/scripts/lib/studio.mjs'
import { film, patch, row, scene } from './kit.mjs'

const RED = 'Matter matter(float id, vec3 p, vec3 n) { return matte(hex(0xe0102a)); }'
const solid = (code, { style = '', more = '', rest = '' } = {}) => `<style>main { background: #ffc400 } #it { --light-side: -45; --light-high: 15; ${style} }</style>
	<main data-size="360x640" data-fps="30" data-seconds="1"><canvas data-solid id="it" ${more}><script type="x-shader/solid">${code}</script></canvas>${rest}</main>`
const near = (color, wanted, room) => assert.ok(color.every((value, index) => Math.abs(value - wanted[index]) <= room), `${color} is not ${wanted}`)
const isRed = ([red, green]) => red > 60 && red > green * 2.2

/** Opens a scene, asks it one thing and answers with that and with what the stage complained about. */
async function ask(name, body, question = '0') {
	const page = await studio(scene(name, body))
	try {
		return { answer: await page.evaluate(question), notes: [...page.notes] }
	} finally {
		await page.close()
	}
}

test('a solid has a lit side, a dark side, a shadow on the wall and leaves the ground alone', async () => {
	const ball = await film(scene('ball', solid(`vec2 map(vec3 p) { return vec2(sdSphere(p, .45), 0); } ${RED}`, { style: '--wall: .5' })))
	const [lit, dark, clean, shaded] = await Promise.all([[70, 300], [292, 345], [8, 40], [342, 380]].map(([x, y]) => patch(ball, 10, [x, y, 14, 14])))
	assert.ok(isRed(lit) && lit[0] > dark[0] * 1.6, `lit ${lit}, dark ${dark}`)
	near(clean, [255, 196, 0], 6)
	assert.ok(shaded[0] < clean[0] * 0.8, `shadow ${shaded}`)
})

test('the film moves a solid by its numbers, and its brand color comes from CSS', async () => {
	const code = `uniform float big; uniform vec3 brand;
		vec2 map(vec3 p) { return vec2(sdSphere(p, big), 0); }
		Matter matter(float id, vec3 p, vec3 n) { return matte(brand); }`
	const rest = "<script>stage.move('#it', [[0, { big: .1 }], [.5, { big: .5 }, .2]])</script>"
	const grown = await film(scene('grown', solid(code, { style: '--brand: #e0102a', rest })))
	near(await patch(grown, 5, [90, 310, 14, 14]), [255, 196, 0], 6)
	assert.ok(isRed(await patch(grown, 28, [90, 310, 14, 14])))
	assert.ok(isRed(await patch(grown, 5, [173, 313, 14, 14])))
})

test('letters of any font stand in the picture where the words say', async () => {
	const letter = await film(scene('letter', solid(`vec2 map(vec3 p) { return vec2(sdText(p, .06, .01), 0); } ${RED}`, { style: 'font: 900 300px/1 sans-serif', more: 'data-text="L"' })))
	assert.ok(isRed(await patch(letter, 10, [218, 402, 12, 12])), 'the foot of the L')
	near(await patch(letter, 10, [218, 250, 12, 12]), [255, 196, 0], 6)
})

test('inflated letters leave a soft shade on the wall behind, never a second outline', async () => {
	const balloon = await film(scene('balloon', solid(`vec2 map(vec3 p) { return vec2(sdPuff(p + vec3(0, .6, 0), 1.), 0); } ${RED}`, { style: '--wall: .3; font: 900 200px/1 sans-serif', more: 'data-text="H"' })))
	// The wall is farther than the letter, so what is right behind it shows a little above.
	const wall = await row(balloon, 10, 432)
	const jump = Math.max(...wall.slice(1).map((value, index) => Math.abs(value - wall[index])))
	assert.ok(jump <= 4, `a line of ${jump} levels on the wall`)
})

test('a picture inside a solid is printed on it, and only where it says', async () => {
	const code = `vec2 map(vec3 p) { return vec2(sdBox(p, vec3(.5, .5, .05)), 0); }
		Matter matter(float id, vec3 p, vec3 n) { vec4 label = print(p.xy, .5); return matte(mix(hex(0xffffff), label.rgb, label.a)); }`
	const label = '</script><svg viewBox="0 0 100 100"><rect width="100" height="50" fill="#e0102a"/><circle cx="50" cy="80" r="15" fill="#0b5bd3"/></svg><script>'
	const box = await film(scene('label', solid(code + label)))
	assert.ok(isRed(await patch(box, 10, [173, 270, 14, 14])), 'the red half is above')
	const blue = await patch(box, 10, [175, 364, 10, 10])
	assert.ok(blue[2] > 100 && blue[2] > blue[0] * 2, `the dot below is ${blue}`)
	for (const [x, y] of [[110, 364], [60, 300]]) assert.ok((([red, green, blue]) => Math.min(red, green, blue) > Math.max(red, green, blue) * 0.7)(await patch(box, 10, [x, y, 10, 10])), 'the box itself stays white')
	// A canvas inside is alive: what it draws at each moment is what the solid wears.
	const screen = '</script><canvas id="screen" width="100" height="100"></canvas><script>'
	const rest = "<script>stage.on((t) => { const pen = screen.getContext('2d'); pen.fillStyle = t < .5 ? '#e0102a' : '#0b5bd3'; pen.fillRect(0, 0, 100, 100) })</script>".replace('screen.', "document.querySelector('#screen').")
	const alive = await film(scene('alive', solid(code + screen, { rest })))
	const [before, after] = [await patch(alive, 5, [173, 313, 14, 14]), await patch(alive, 25, [173, 313, 14, 14])]
	assert.ok(isRed(before) && after[2] > after[0] * 2, `${before} then ${after}`)
	const bare = await ask('nothing', solid(code))
	assert.match(bare.notes.join('\n'), /canvas#it: print\(\) needs an img, svg or canvas inside/)
	const loose = await ask('loose', solid(code + '</script><svg><rect width="9" height="9"/></svg><script>'))
	assert.match(loose.notes.join('\n'), /canvas#it: what is inside cannot be printed\. give the svg inside a viewBox/)
})

test('the same moment is the same picture, whatever was drawn before it', async () => {
	const { answer, notes } = await ask('order', solid(`uniform float turn;
		vec2 map(vec3 p) { p.xz *= rot(turn + t); return vec2(sdBox(p, vec3(.3)), 0); } ${RED}`, { rest: "<script>stage.move('#it', [[0, { turn: 0 }, 1], [.3, { turn: 2 }, .5]])</script>" }), `(async () => {
		const seen = async (frame) => {
			const copy = new OffscreenCanvas(360, 640).getContext('2d')
			copy.drawImage(await stage.studio.still(frame, true), 0, 0)
			return copy.getImageData(0, 0, 360, 640).data.reduce((sum, value, index) => (sum * 31 + value * (index % 7 + 1)) % 1000003, 7)
		}
		return [await seen(14), await seen(2), await seen(25), await seen(14)]
	})()`)
	assert.deepEqual(notes, [])
	assert.equal(answer[0], answer[3])
	assert.equal(new Set(answer).size, 3)
})

test('a solid at rest is equally sharp whatever moves beside it or was seen before', async () => {
	const body = solid(`vec2 map(vec3 p) { return vec2(sdRoundBox(p + vec3(0, .5, 0), vec3(.2), .02), 0); } ${RED}`, {
		rest: "<b id=\"fly\" style=\"position:absolute;left:0;top:20px;width:40px;height:40px;background:#0b5bd3\"></b><script>stage.move('#fly', [[0, { x: 0 }], [.4, { x: 300 }, .2]])</script>",
	})
	// One row of pixels across the box, from a page of its own that sees only these frames.
	const across = async (name, ...frames) => (await ask(name, body, `(async () => {
		const copy = new OffscreenCanvas(360, 640).getContext('2d')
		for (const frame of ${JSON.stringify(frames)}) copy.drawImage(await stage.studio.still(frame, true), 0, 0)
		return [...copy.getImageData(0, 480, 360, 1).data]
	})()`)).answer
	const calm = await across('calm', 25)
	for (const [name, frames] of Object.entries({ beside: [13], after: [13, 25], before: [2, 13] })) {
		const most = Math.max(...(await across(name, ...frames)).map((value, index) => Math.abs(value - calm[index])))
		assert.ok(most <= 2, `${name}: the same thing differs by ${most}`)
	}
})

test('a solid that cannot be drawn says where', async () => {
	const wrong = await ask('wrong', solid(`vec2 map(vec3 p) {
		float r = .4;
		return vec2(sdSphere(p, radius), 0);
	} ${RED}`))
	assert.match(wrong.notes.join('\n'), /canvas#it: shader line 3: .*radius/)
	const taken = await ask('taken', solid(`uniform float x; vec2 map(vec3 p) { return vec2(sdSphere(p, .3 + x), 0); } ${RED}`))
	assert.match(taken.notes.join('\n'), /canvas#it: stage\.move uses x for the canvas itself/)
})

test('physics gives the same state in any order, chance included', async () => {
	const { answer, notes } = await ask('fall', `<main data-size="360x640" data-fps="30" data-seconds="3"><script>
		window.state = stage.simulate({ y: 0, v: 0, hits: 0, path: [] }, (s, dt) => {
			s.v += 900 * dt
			s.y += s.v * dt
			if (s.y > 500) { s.y = 500; s.v *= -.4 - Math.random() * .3; s.hits++ }
		})
	</script></main>`, '[2.51, .4, 2.51, 1.003, 0, 1.003, 2.9, 2.51].map((time) => { Math.random(); const { y, v, hits } = state(time); return [y, v, hits].join() })')
	assert.deepEqual(notes, [])
	assert.equal(new Set([answer[0], answer[2], answer[7]]).size, 1)
	assert.equal(answer[3], answer[5])
	assert.equal(answer[4], '0,0,0')
	const [y, , hits] = answer[1].split(',').map(Number)
	assert.ok(Math.abs(y - 72) < 2 && hits === 0, `half of 900 by .4 squared is 72, not ${y}`)
	assert.ok(Number(answer[0].split(',')[2]) >= 2, 'it never touched the ground')
})

test("'fall' gathers speed and stops dead", async () => {
	const { answer } = await ask('drop', `<main data-size="360x640" data-fps="30" data-seconds="2"><b id="drop">o</b><script>stage.move('#drop', [[0, { y: 0 }], [0, { y: 100 }, 1, 'fall']])</script></main>`,
		"[.25, .5, 1, 1.1, 1.5].map((time) => (stage.studio.seek(time), parseFloat(document.querySelector('#drop').style.translate.split(' ').at(-1))))")
	assert.deepEqual(answer.map(Math.round), [6, 25, 100, 100, 100])
})
