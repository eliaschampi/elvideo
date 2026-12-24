// What look.mjs has to notice, and what it has to leave alone.
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { run, tool } from '../elvideo/scripts/lib/machine.mjs'
import { film, folder, record, scene, skill } from './kit.mjs'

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
	assert.match((await skill('look.mjs', join(folder, 'close.html'), '--at', '.5', '--at', '1.5')).stdout, /close-html-at-\.5-1\.5\.jpg/)
})

test('silence is told as a fact, because it can be what the brief asks for', async () => {
	const quiet = scene('mute', page('<section data-for="2"><p>Año en pie</p></section>'))
	const before = await skill('look.mjs', quiet, '--brief')
	assert.match(before.stdout, /30 fps, silent, not rendered yet/)
	const after = await skill('look.mjs', await film(quiet, '--draft'), '--brief', '--no-speech')
	assert.match(after.stdout.split('\n')[0], /MB, silent$/)
	for (const { stdout } of [before, after]) assert.doesNotMatch(stdout, /^- .*(sound|silen|loud)/m)
})

test('a short report keeps all blockers and saves overflow for local search', async () => {
	const marks = Array.from({ length: 24 }, (_, i) => `<p id="copy${i}" style="font-size:12px;top:${300+45*i}px">a tiny bit of text</p>`).join('')
	const file = scene('dense', page(`<section data-for="1.3">${marks}</section><script>console.error("asset missing")</script>`))
	const { status, stdout, stderr } = await skill('look.mjs', file, '--brief')
	assert.equal(status, 0, stderr)
	assert.match(stdout, /Blocked: asset missing/)
	assert.ok(stdout.length < 2200)
	const path = stdout.match(/Full report: (.+)/)?.[1]
	assert.ok(path, stdout)
	assert.match(readFileSync(path, 'utf8'), /copy23/)
	assert.match(stdout, /Picture: .*jpg/)
})

test('words alone and a picture without color are questioned, a drawn and colorful one is not', async () => {
	const words = (more = '') => page(`<section data-for="4">${more}<p style="top:300px">Año en pie</p><p style="top:700px">otra cosa</p><p style="top:1100px">y otra más</p></section>`)
	const bare = (await look(scene('bare', words()))).join('\n')
	assert.match(bare, /words alone on a flat ground for 4\.0 s/)
	assert.match(bare, /only 0 % of the picture has color/)
	const ball = '<style>main{background:#ffc400!important}</style><canvas data-solid><script type="x-shader/solid">vec2 map(vec3 p) { return vec2(sdSphere(p - vec3(.2, 0, 0), .25), 0); } Matter matter(float id, vec3 p, vec3 n) { return gloss(hex(0xe0102a)); }</script></canvas>'
	assert.doesNotMatch((await look(scene('drawn', words(ball)))).join('\n'), /words alone|has color/)
})

test('the sheet of a finished film shows its colors', async () => {
	const film = await record('flat.mp4', 'color=0x0fd8c4:s=360x640:r=30:d=1')
	const { stdout } = await skill('look.mjs', film, '--at', '.5')
	const { stdout: seen } = await run(tool('ffmpeg'), ['-v', 'error', '-i', stdout.match(/Picture: (.+)/)[1], '-vf', 'crop=40:40:200:300,scale=1:1:flags=area,format=rgb24', '-frames:v', '1', '-f', 'rawvideo', 'pipe:1'])
	assert.ok([15, 216, 196].every((value, index) => Math.abs(value - [...seen][index]) <= 6), [...seen].join())
})

test('two projects with the same file name keep their own sheets, and the parts of a scene are not called shots', async () => {
	const one = scene('twin', page('<section data-for="1"><p>una</p></section><section data-for="1"><p>dos</p></section>'))
	mkdirSync(join(folder, 'other'))
	const two = join(folder, 'other', 'twin.html')
	copyFileSync(one, two)
	const [first, second] = await Promise.all([one, two].map(async (path) => (await skill('look.mjs', path, '--brief')).stdout))
	assert.notEqual(first.match(/Picture: (.+)/)[1], second.match(/Picture: (.+)/)[1])
	assert.match(first, /2 sections: 1\.0 1\.0/)
})

test('a text that the scene writes again at every moment is read like any other', async () => {
	const count = page('<section data-for="3"><i style="position:absolute;top:300px;width:400px;height:400px;background:#a5361f"></i><p id="count"></p><script>stage.on((t) => { document.querySelector("#count").textContent = t < .5 ? "" : `${Math.min(30, Math.floor(t * 20))} Tierras` })</script></section>')
	assert.deepEqual((await look(scene('count', count))).filter((line) => line.includes('#count')), [])
	const low = (await look(scene('count-low', count.replace('id="count"', 'id="count" style="top:1700px"')))).filter((line) => line.includes('#count'))
	assert.match(low.join('\n'), /in the bottom 20 %/)
})

test('a part of a moment is seen at its real size, in a scene and in a film', async () => {
	const file = scene('part', '<style>main{background:#0fd3c0}i{position:absolute;left:200px;top:300px;width:40px;height:30px;background:#e0102a}</style><main data-size="360x640" data-fps="30" data-seconds="1"><i></i></main>')
	for (const subject of [file, await film(file, '--from', '0', '--to', '.5')]) {
		const { status, stdout, stderr } = await skill('look.mjs', subject, '--at', '.3', '--part', '200,300,80,60')
		assert.equal(status, 0, stderr)
		const { stdout: seen } = await run(tool('ffmpeg'), ['-v', 'error', '-i', stdout.match(/Picture: (.+)/)[1], '-vf', 'format=rgb24', '-frames:v', '1', '-f', 'rawvideo', 'pipe:1'])
		assert.equal(seen.length, 80 * 60 * 3)
		const dot = (x, y) => [...seen.subarray((y * 80 + x) * 3, (y * 80 + x) * 3 + 3)]
		assert.ok(dot(34, 25)[0] > 190 && dot(34, 25)[1] < 60, `inside ${dot(34, 25)}`)
		assert.ok(dot(46, 25)[0] < 60 && dot(46, 25)[1] > 180, `beside ${dot(46, 25)}`)
	}
	for (const [args, said] of [[['--part', '0,0,20,20'], /--part needs the moments/], [['--at', '0', '--part', '300,0,80,60'], /not left,top,width,height inside 360x640/]]) {
		const { status, stderr } = await skill('look.mjs', file, ...args)
		assert.equal(status, 2)
		assert.match(stderr, said)
	}
})

test('a storyboard follows the exact word after a retime and agrees with explicit seconds', async () => {
	const make = length => scene('story', `<main data-size="360x640" data-fps="30"><script type="text/guion">
		wait ${length} |
		turn 2 | No no
	</script>
	<section id="wait" style="background:navy"></section>
	<section id="turn" style="background:gold"></section></main>`)
	const proof = async (path, at) => {
		const result = await skill('look.mjs', path, '--at', at)
		assert.equal(result.status, 0, result.stderr)
		return { text: result.stdout, image: readFileSync(result.stdout.match(/Picture: (.+)/)[1]) }
	}
	for (const length of [1, 2]) {
		const path = make(length)
		const named = await proof(path, '0,turn-.1,turn.no:2+.1')
		assert.ok(named.text.includes(`turn.no:2+.1 = ${length}.30 s`), named.text)
		assert.ok(named.text.includes(`Full export: --at 0,${length - .1},${length + .3}`), named.text)
		const timed = await proof(path, `0,${length - .1},${length + .3}`)
		assert.ok(named.image.equals(timed.image))
	}
	const replay = await skill('look.mjs', make(1), '--brief', '--at', 'turn+.019,0,turn+.01,turn+.019')
	assert.match(replay.stdout, /Full export: --at 1\.033333,0,1,1\.033333/)
	for (const wrong of ['turn.missing', 'turn+oops', '../file', 'turn,,0']) {
		const result = await skill('look.mjs', make(1), '--at', wrong)
		assert.equal(result.status, 2, wrong)
		assert.doesNotMatch(result.stderr, /\n\s+at /)
	}
})
