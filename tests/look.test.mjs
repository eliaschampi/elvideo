// What look.mjs has to notice, and what it has to leave alone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { record, scene, skill } from './kit.mjs'

const look = async (...args) => {
	const { status, stdout, stderr } = await skill('look.mjs', ...args)
	assert.equal(status, 0, stderr)
	return stdout.split('\n').filter((line) => line.startsWith('- '))
}
const page = (sections) => `<style>main{background:#c9c0b0;color:#1c2a33;font:700 120px/1.1 sans-serif}p{position:absolute;left:80px;top:900px}</style><main data-size="1080x1920" data-fps="30">${sections}</main>`

test('each defect of a text is named, once, on its element', { concurrency: 3 }, async (suite) => {
	const defects = {
		small: ['<p id="small" style="font-size:24px">tiny words</p>', /24 px is small on a phone/],
		low: ['<p id="low" style="top:1700px">down here</p>', /in the bottom 20 %/],
		wide: ['<p id="wide" style="left:800px;white-space:nowrap">too wide</p>', /the edge of the frame cuts it/],
		pile: ['<p id="pile">one thing</p><p style="top:930px">another</p>', /one on top of the other/],
		pale: ['<p id="pale" style="color:#b3aa9a">pale words</p>', /contrast 1\.\d where it is weakest/],
		cut: ['<p id="cut" style="font-size:240px;line-height:.75;overflow:hidden">AÑO</p>', /something crops its letters/],
		hidden: ['<p id="hidden" style="color:#c9c0b0">nobody</p>', /nobody can see it/],
		quick: ['<p id="quick" data-for=".5">nobody can finish this sentence in half a second</p>', /still for 0\.\d s and needs 3\.\d s to read/],
		restless: ['<style>@keyframes go{to{transform:translateX(300px)}}</style><p id="restless" style="animation:go 2s linear both">moving</p>', /never stands still long enough to read/],
	}
	await Promise.all(Object.entries(defects).map(([name, [body, expected]]) => suite.test(name, async () => {
		const leads = (await look(scene(name, page(`<section data-for="2">${body}</section>`)))).filter((line) => line.includes(`#${name}`))
		assert.equal(leads.length, 1, leads.join('\n'))
		assert.match(leads[0], expected)
	})))
})

test('a scene in order has no leads, even when it is quiet', async () => {
	const good = `<style>@keyframes go{to{transform:translateX(600px)}}i{position:absolute;top:400px;width:420px;height:420px;background:#a5361f;animation:go 2s linear both}</style>
		<section data-for="2"><p data-sound="bell .9 .1">Año en pie</p><p aria-hidden="true" style="font-size:20px;top:1800px">decoration</p><i data-sound="bell 0 .1"></i></section>`
	assert.deepEqual(await look(scene('good', page(good))), [])
	// The same words twice in one place are one text drawn in two halves.
	const halves = [0, 50].map((side) => `<div style="position:absolute;inset:0;clip-path:inset(0 ${50 - side}% 0 ${side}%)"><p>Año en pie</p></div>`).join('')
	assert.deepEqual((await look(scene('halves', page(`<section data-for="2">${halves}</section>`)))).filter((line) => line.includes('on top of')), [])
})

test('an opening with nothing in it is told, because it is the picture people see first', async () => {
	const late = '<style>p{animation:on .2s 1s both}@keyframes on{from{opacity:0}}</style><section data-for="2"><p>Año en pie</p></section>'
	assert.ok((await look(scene('late', page(late)))).some((line) => /^- 0\.0 s {2}the first frame is almost empty/.test(line)))
})

test('a finished film is measured as a file', async () => {
	const film = await record('gap.mp4', "testsrc=s=360x640:r=30:d=3,drawbox=c=black:t=fill:enable='between(t,1,1.99)'", "aevalsrc='if(between(t,1,2),0,.9*sin(2*PI*440*t))':s=48000:d=3")
	const leads = (await look(film)).join('\n')
	assert.match(leads, /1\.0 s {2}black for 1\.0 s/)
	assert.match(leads, /1\.\d s {2}silence for [01]\.\d s/)
	assert.match(leads, /loudness is -\d+\.\d LUFS/)
})

test('a close look only photographs', async () => {
	const { status, stdout, stderr } = await skill('look.mjs', scene('close', page('<section data-for="2"><p style="font-size:20px">tiny</p></section>')), '--at', '.5,1.5')
	assert.equal(status, 0, stderr)
	assert.match(stdout, /Picture: .*close-html-at-\.5-1\.5\.jpg/)
	assert.doesNotMatch(stdout, /Leads|Cold read/)
})
