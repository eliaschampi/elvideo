// The guion: beats from a text, timed by a voice or by a reader, and what can be anchored to them.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { studio } from '../elvideo/scripts/lib/studio.mjs'
import { folder, record, scene } from './kit.mjs'

const round = (value) => Number(value.toFixed(2))
const page = (guion, body = '') => `<main data-size="360x640" data-fps="30"><script type="text/guion">${guion}</script>${body}</main>`

/** Opens a scene and answers with its plan, its problems and whatever the questions find in the page. */
async function ask(name, body, questions = {}) {
	const set = await studio(scene(name, body))
	try {
		const answers = {}
		for (const [key, question] of Object.entries(questions)) answers[key] = await set.evaluate(question)
		const items = await set.evaluate('stage.studio.items().filter(({ element }) => element.id).map(({ element, at, end }) => [element.id, at, end])')
		return { ...answers, seconds: round(set.seconds), notes: [...set.notes], doubts: set.doubts.map(([, text]) => text), items: Object.fromEntries(items.map(([id, at, end]) => [id, [round(at), round(end)]])) }
	} finally {
		await set.close()
	}
}
const WORDS = "[...document.querySelectorAll('.word')].map((word) => [word.className, word.textContent, Number(word.style.getPropertyValue('--say'))])"

test('a silent guion gives beats, words, anchors and movement', async () => {
	const { items, seconds, notes, doubts, words, bare, named, moved, variable } = await ask('silent', page(`
		first 2 | One *two* three | a note with "quotes"
		Only text
		last 1.5 | | nobody speaks
	`, `<div><section id="first"><h1 data-line></h1><i id="mark" data-at="#first.two" data-until="#first.three+.1"></i></section><section id="last"></section></div>
	<b id="ball">o</b><script>stage.move('#ball', [[0, { x: 0, open: 1 }], ['b2', { x: 100 }, .5], ['b2+.25', { x: 0 }, .5], ['last', { open: 3 }, 0]])</script>`), {
		words: WORDS,
		bare: "stage.at('b2')",
		named: "[stage.at('first.two'), stage.at('last')]",
		moved: "[1.9, 2.25, 2.3, 2.9].map((time) => (stage.studio.seek(time), parseFloat(document.querySelector('#ball').style.translate)))",
		variable: "[3, 3.3].map((time) => (stage.studio.seek(time), document.querySelector('#ball').style.getPropertyValue('--open')))",
	})
	assert.deepEqual([notes, doubts], [[], []])
	assert.deepEqual(words.map(([kind, text]) => [kind, text]), [['word', 'One'], ['word key', 'two'], ['word', 'three']])
	assert.deepEqual(items.first, [0, 2])
	assert.equal(bare, 2)
	// Nine letters and a space need a little more than 1.2 s, and no section draws them.
	assert.ok(named[1] >= 3.2 && named[1] < 3.4, named[1])
	assert.deepEqual(items.last, [round(named[1]), round(named[1] + 1.5)])
	assert.equal(seconds, round(named[1] + 1.5))
	assert.equal(items.mark[0], round(Math.round(named[0] * 30) / 30))
	assert.equal(round(words[1][2]), round(named[0]))
	// The second step takes over from wherever the first one was, without a jump.
	assert.equal(moved[0], 0)
	assert.ok(moved[1] > 60 && moved[1] < 100 && moved[2] < moved[1] && moved[2] > moved[1] - 25, moved.join())
	assert.equal(moved[3], 0)
	assert.deepEqual(variable, ['1', '3'])
})

test('a voice sets the time of every beat and says where it is not sure', async () => {
	await record('said.mp4', 'color=gray:s=360x640:r=30:d=6', "aevalsrc='.3*sin(2*PI*200*t)':s=48000:d=6")
	const heard = [[0.8, 1, 'la'], [1, 1.5, 'taza'], [1.5, 2, 'cayó'], [3, 3.2, 'no'], [3.2, 3.5, 'se'], [3.5, 4, 'rompió'], [4, 4.2, 'no'], [4.2, 4.6, 'xyzw']]
	writeFileSync(join(folder, 'said.json'), JSON.stringify(heard))
	const { items, seconds, notes, doubts, words, second } = await ask('voiced', page(`
		fall | La taza cayó
		wait .9 | | silence
		whole 5 | No se rompió, no, Pallay
		end 1 | | the logo
	`, '<audio data-voice src="said.mp4" data-words="said.json" data-in=".5" data-out="5"></audio><div><section id="fall"><p data-line></p></section><section id="whole"></section><section id="end"></section></div><p id="late" data-at="#wait" data-line="whole"></p>'), { words: WORDS, second: "stage.at('whole.no:2')" })
	assert.deepEqual(notes, [])
	// The recording starts at .5, so everything comes half a second earlier. The first beat opens the film.
	assert.deepEqual([items.fall, items.whole, items.end, items.late[0]], [[0, 1.5], [2.5, 4.1], [4.1, 5.1], 1.5])
	assert.equal(seconds, 5.1)
	assert.deepEqual(words.slice(0, 4).map(([, text, say]) => [text, say]), [['La', 0.3], ['taza', 0.5], ['cayó', 1], ['No', 1]])
	assert.equal(round(second), 3.5)
	assert.equal(doubts.length, 2, doubts.join())
	assert.match(doubts.join(), /whole was timed without hearing "Pallay"/)
	assert.match(doubts.join(), /whole asks for 5 s and the voice gives 1\.6 s/)

	const retake = [...heard.slice(0, 3), [2, 2.2, 'perdón'], [2.2, 2.4, 'otra'], [2.4, 2.6, 'vez'], [2.6, 2.9, 'digo'], ...heard.slice(3, 6)]
	writeFileSync(join(folder, 'retake.json'), JSON.stringify(retake))
	const again = await ask('retake', page('La taza cayó\nNo se rompió', '<audio data-voice src="said.mp4" data-words="retake.json"></audio>'))
	assert.deepEqual(again.notes, [])
	assert.match(again.doubts.join(), /the voice also says "perdón otra vez digo"/)
})

test('a guion that cannot be followed says why', async () => {
	await record('other.mp4', 'color=gray:s=360x640:r=30:d=4')
	const broken = await ask('broken', page(`
		one | uno
		one | dos
		año 2 | tres
		empty | | nothing
	`, '<section data-for="1"><p data-line="ghost"></p><i data-at="#one.dos"></i></section><script>stage.move("#nobody", [[0, { x: 1 }]])</script>'))
	for (const reason of [/two beats are called one/, /"año 2" is not a name/, /empty needs words/, /no beat called ghost/, /one does not say "dos"/, /nothing here matches #nobody/]) assert.match(broken.notes.join('\n'), reason)

	writeFileSync(join(folder, 'other.json'), JSON.stringify([[0, 1, 'completely'], [1, 2, 'different'], [2, 3, 'speech']]))
	const other = await ask('other', page('fall | La taza azul cayó', '<audio data-voice src="other.mp4" data-words="other.json"></audio>'))
	assert.match(other.notes.join('\n'), /the voice says something else/)
})

test('a key word keeps its mark behind Spanish punctuation, and a fitted line is measured at rest', async () => {
	const { words, notes, wide } = await ask('marks', page('uno 2 | ¡*Ahora*! ¿*salta*? «*alto*», no', `<style>@keyframes swell { from { scale: .4 } } .word { animation: swell .3s calc(var(--say) * 1s) both }</style>
		<section id="uno"><h1 data-line data-fit style="font:900 200px/1 sans-serif;width:300px;height:300px"></h1></section>`), {
		words: WORDS,
		wide: "(stage.studio.seek(1.9), (() => { const box = document.querySelector('h1'); return [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight, parseFloat(getComputedStyle(box).fontSize)] })())",
	})
	assert.deepEqual(notes, [])
	assert.deepEqual(words.map(([kind]) => kind), ['word key', 'word key', 'word key', 'word'])
	assert.ok(wide[0] <= 0 && wide[1] <= 0 && wide[2] < 200, wide.join())
})

test('a number the machine writes with digits is the word the author wrote', async () => {
	await record('count.mp4', 'color=gray:s=360x640:r=30:d=3', "aevalsrc='.3*sin(2*PI*200*t)':s=48000:d=3")
	writeFileSync(join(folder, 'count.json'), JSON.stringify([[0.2, 0.5, 'Caben'], [0.5, 1, '30'], [1, 1.6, 'Tierras']]))
	const { doubts, notes, words } = await ask('count', page('fit | Caben *treinta* Tierras', '<audio data-voice src="count.mp4" data-words="count.json"></audio><section id="fit"><h1 data-line></h1></section>'), { words: WORDS })
	assert.deepEqual([notes, doubts], [[], []])
	assert.deepEqual(words.map(([, text, at]) => [text, round(at)]), [['Caben', 0.2], ['treinta', 0.5], ['Tierras', 1]])
})

test('a second asked before the film is planned says where to ask', async () => {
	const { notes } = await ask('early', page('one 1 | Hola', "<script>stage.at('one.hola')</script>"))
	assert.match(notes.join('\n'), /stage\.at\('one\.hola'\) is not known until the film is planned\. Ask inside stage\.on/)
})

test('what the first stop leaves out begins as the page has it', async () => {
	const page = await studio(scene('left-out', '<style>#it{opacity:.8;--open:4;width:50px;height:50px;background:red}</style><main data-size="360x640" data-fps="30" data-seconds="3"><div id="it"></div><script>stage.move("#it", [[0, { x: 10 }], [1, { opacity: 0, open: 6, rotate: 90 }, 1, (share) => share]])</script></main>'))
	try {
		assert.deepEqual([...page.notes], [])
		const at = (second) => page.evaluate(`(stage.studio.seek(${second}),[it.style.translate,it.style.opacity,it.style.getPropertyValue('--open'),it.style.rotate])`)
		assert.deepEqual(await at(0.5), ['10px', '0.8', '4', '0deg'])
		assert.deepEqual(await at(1.5), ['10px', '0.4', '5', '45deg'])
		assert.deepEqual(await at(2.5), ['10px', '0', '6', '90deg'])
	} finally { await page.close() }
	// The numbers of a sheet of glass and of a solid have a value of their own, and an entrance in CSS is not where things stand.
	const numbers = await studio(scene('left-numbers', '<style>@keyframes come{from{opacity:0}}#pane{width:200px;height:200px;animation:come 2s both}</style><main data-size="360x640" data-fps="30" data-seconds="3"><div id="pane" data-glass></div><canvas data-solid id="ball"><script type="x-shader/solid">uniform float bite; vec2 map(vec3 p) { return vec2(length(p) - .3 - bite, 0); } Matter matter(float id, vec3 p, vec3 n) { return matte(vec3(1)); }</script></canvas><script>stage.move("#pane", [[0, { x: 0 }], [1, { frost: 0, opacity: .5 }, 1, (share) => share]]); stage.move("#ball", [[0, { x: 0 }], [1, { bite: 1 }, 1, (share) => share]])</script></main>'))
	try {
		assert.deepEqual([...numbers.notes], [])
		assert.deepEqual(await numbers.evaluate(`(stage.studio.seek(1.5),[pane.style.getPropertyValue('--frost'),pane.style.opacity,ball.style.getPropertyValue('--bite')])`), ['4.5', '0.75', '0.5'])
	} finally { await numbers.close() }
})
