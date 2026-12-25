// What a film must not do to whoever watches it, and what a change of shape leaves behind.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { probe, run, tool } from '../elvideo/scripts/lib/machine.mjs'
import { film, folder, patch, record, scene, skill } from './kit.mjs'

const leads = async (...args) => {
	const { status, stdout, stderr } = await skill('look.mjs', ...args, '--no-speech')
	assert.equal(status, 0, stderr)
	return stdout.split('\n').filter((line) => line.startsWith('- ')).join('\n')
}

test('more than three flashes in a second are named, by light or by red', { concurrency: 3 }, async (suite) => {
	const blink = (rate, on, off, rows = 1) => `color=black:s=360x640:r=30:d=3,format=gbrp,geq=${['r', 'g', 'b'].map((ink, index) => `${ink}='if(lt(Y,H*${rows})*lt(mod(T*${rate},1),.5),${on[index]},${off[index]})'`).join(':')}`
	const [white, black] = [[255, 255, 255], [0, 0, 0]]
	const cases = {
		white: [blink(10, white, black), true],
		third: [blink(5, white, black, 0.34), true],
		red: [blink(5, [230, 0, 0], [112, 112, 112]), true], // as bright as the gray
		three: [blink(3, white, black), false],
		corner: [blink(10, white, black, 0.15), false],
		soft: [blink(10, [120, 120, 120], [105, 105, 105]), false],
	}
	await Promise.all(Object.entries(cases).map(([name, [picture, harmful]]) => suite.test(name, async () => {
		const said = await leads(await record(`${name}.mp4`, picture))
		harmful ? assert.match(said, /flashes in a second/) : assert.doesNotMatch(said, /flashes in a second/)
	})))
})

const lighthouse = (size, css = '') => scene(`shape-${size}${css.length}`, `<style>main{background:#17294c;color:#fff;font:700 60px sans-serif}h1{position:absolute;left:80px;top:80px;font:inherit}svg{position:absolute;left:0;top:0;width:1080px;height:1920px}p{position:absolute;left:80px;top:1500px;margin:0}${css}</style>
<main data-size="${size}" data-fps="30" data-seconds="2"><h1>Every night</h1><div id="world"><svg viewBox="0 0 1080 1920"><defs><path id="spare" d="M0 5000h9v9z"/></defs><circle id="sun" cx="500" cy="500" r="120" fill="#fc6"/><rect id="tower" x="500" y="1200" width="100" height="400" fill="#fff"/><circle id="hidden" cx="500" cy="4000" r="50" opacity="0"/></svg><p>so that nobody gets lost</p></div>
<script>stage.move('#sun', [[0, { y: 3000 }], [.8, { y: 0 }, .5]])</script></main>`)

test('what never in the frames the frame is named, and one scene can serve two shapes', { concurrency: 3 }, async (suite) => {
	await Promise.all([
		suite.test('tall', async () => assert.doesNotMatch(await leads(lighthouse('1080x1920')), /never in the frame/)),
		suite.test('wide', async () => {
			const [said] = (await leads(lighthouse('1920x1080'))).match(/.*never in the frame.*/)
			assert.match(said, /tower/)
			assert.match(said, /nobody gets lost|\bp\b/)
			assert.doesNotMatch(said, /sun|spare|hidden/)
		}),
		suite.test('placed again', async () => assert.doesNotMatch(await leads(lighthouse('1920x1080', 'main[data-size="1920x1080"] #world{position:absolute;left:900px;scale:.56;transform-origin:0 0}')), /never in the frame/)),
	])
})

test('a feed film of 1080x1350 renders with its last rows whole', async () => {
	const made = await film(scene('feed', '<style>main{background:#1f6b55}b{position:absolute;left:0;right:0;bottom:0;height:100px;background:#e8b84a}</style><main data-size="1080x1350" data-fps="30" data-seconds=".4"><b></b></main>'))
	const { width, height } = await probe(made)
	assert.deepEqual([width, height], [1080, 1350])
	for (const [y, color] of [[1346, [232, 184, 74]], [1200, [31, 107, 85]]]) (await patch(made, 3, [100, y, 800, 4])).forEach((value, index) => assert.ok(Math.abs(value - color[index]) < 6, `${y}: ${value} is not ${color[index]}`))
})

test('a film whose sound outlasts its picture is looked at to the last frame', async () => {
	const silent = await record('short.mp4', 'testsrc2=s=360x640:r=30:d=2')
	const film = silent.replace('short', 'longer')
	await run(tool('ffmpeg'), ['-v', 'error', '-i', silent, '-f', 'lavfi', '-i', 'sine=d=2.4', '-c:v', 'copy', '-c:a', 'aac', '-y', film])
	await leads(film)
	await leads(film, '--at', '2.35')
})

test('a render replaces its own film and nothing else', async () => {
	const path = scene('mine', '<style>main{background:#1f6b55}</style><main data-size="360x640" data-fps="30" data-seconds=".2"><b>x</b></main>')
	const made = await film(path)
	assert.equal(await film(path), made)
	const wedding = await record('wedding.mp4', 'testsrc2=s=360x640:r=30:d=1')
	const notes = join(folder, 'notes.txt')
	writeFileSync(notes, 'mine')
	for (const target of [wedding, notes, folder, path]) {
		const before = target === folder || readFileSync(target)
		const { status, stderr } = await skill('render.mjs', path, target)
		assert.equal(status, 2, target)
		assert.match(stderr, /did not make/)
		if (target !== folder) assert.deepEqual(readFileSync(target), before)
	}
})
