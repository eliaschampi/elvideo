import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { studio } from '../elvideo/scripts/lib/studio.mjs'
import { brightness, folder, record, skill } from './kit.mjs'

test('plain text becomes a responsive scene, including a line added after generation', async () => {
	const text = '¿Una *gota*?\nola 2 | Un océano. | visual only'
	writeFileSync(join(folder, 'sol.txt'), text)
	const made = await skill('start.mjs', 'sol.txt', '--size', '360x640')
	assert.equal(made.status, 0, made.stderr)
	const file = join(folder, 'sol.html')
	const source = readFileSync(file, 'utf8')
	assert.equal((await skill('start.mjs', 'sol.txt')).status, 2)
	assert.equal(readFileSync(file, 'utf8'), source)
	writeFileSync(file, source.replace(text, text + '\n¡Extraordinariamente!'))
	const page = await studio(file)
	try {
		assert.deepEqual([...page.notes], [])
		assert.deepEqual(await page.evaluate('[...document.querySelectorAll("section")].map(s=>[s.id,s.querySelector("h1").textContent.trim(),s.querySelector("[data-note]").textContent])'), [['b1', '¿Una gota?', '?'], ['ola', 'Un océano.', 'visual only'], ['b3', '¡Extraordinariamente!', '?']])
		// The notes are for whoever makes the film, never for whoever watches it.
		assert.equal(await page.evaluate('[...document.querySelectorAll("[data-note]")].every(note=>note.closest("[aria-hidden]"))'), true)
		assert.equal(await page.evaluate('document.querySelector(".key").textContent'), 'gota?')
		assert.equal(await page.evaluate('[...document.querySelectorAll("h1")].every(h=>h.scrollWidth<=h.clientWidth)'), true)
	} finally { await page.close() }
	const rendered = await skill('render.mjs', file, 'test.mp4', '--draft', '--to', '.5')
	assert.equal(rendered.status, 0, rendered.stderr)
	assert.equal((await brightness(join(folder, 'test.mp4'))).length, 15)
})

test('a supplied voice and word timings travel with the scene, including spaces and accents', async () => {
	await record('voz #1.mp4', 'color=black:s=360x640:r=30:d=3', 'anullsrc=r=48000:cl=stereo:d=3')
	writeFileSync(join(folder, 'guión.txt'), 'agua | Agua clara\nluz | La luz')
	writeFileSync(join(folder, 'reloj.json'), JSON.stringify([[.1,.6,'Agua'],[.6,1,'clara'],[1.7,2,'La'],[2.2,2.8,'luz']]))
	const made = await skill('start.mjs', 'guión.txt', 'film.html', '--voice', 'voz #1.mp4', '--words', 'reloj.json', '--size', '640x360')
	assert.equal(made.status, 0, made.stderr)
	const page = await studio(join(folder, 'film.html'))
	try {
		assert.deepEqual([...page.notes], [])
		assert.deepEqual(await page.evaluate('[stage.at("luz"),stage.at("luz.luz")]'), [1.7,2.2])
		assert.equal(page.seconds, 3)
	} finally { await page.close() }
})

test('input cannot break out of the script tag or replace an existing file', async () => {
	writeFileSync(join(folder, 'raw.txt'), 'Just words')
	for (const args of [['--words','a.json'],['--fps','0'],['--size','0x0'],['--voice','missing.mp3'],['--language','"><script>']]) {
		assert.equal((await skill('start.mjs', 'raw.txt', ...args)).status, 2)
	}
	writeFileSync(join(folder, 'raw.txt'), '</ScRiPt ><img src=x>')
	const bad = await skill('start.mjs', 'raw.txt')
	assert.equal(bad.status, 2)
	assert.match(bad.stderr, /script tag/)
})

test('a literal pipe survives and voiced timing conflicts reach the review', async () => {
	await record('quiet.mp4', 'color=black:s=360x640:r=30:d=3', 'anullsrc=r=48000:cl=stereo:d=3')
	writeFileSync(join(folder, 'read.txt'), 'nombre 1 | Tú \\| yo')
	writeFileSync(join(folder, 'ticks.json'), JSON.stringify([[.2,1,'Tú'],[1.2,2.5,'yo']]))
	assert.equal((await skill('start.mjs', 'read.txt', '--voice', 'quiet.mp4', '--words', 'ticks.json', '--size', '360x640')).status, 0)
	const { stdout, stderr, status } = await skill('look.mjs', 'read.html', '--brief')
	assert.equal(status, 0, stderr)
	assert.match(stdout, /nombre asks for 1 s and the voice gives 3.0 s/)
	assert.doesNotMatch(stdout, /Cold read/)
})

test('the rehearsal is questioned until every beat is drawn', async () => {
	writeFileSync(join(folder, 'dos.txt'), 'uno 1.5 | Se dobla | una hoja\ndos 1.5 | | y vuela')
	assert.equal((await skill('start.mjs', 'dos.txt', '--size', '360x640')).status, 0)
	const file = join(folder, 'dos.html')
	const gray = await skill('look.mjs', 'dos.html', '--brief')
	assert.equal(gray.status, 0, gray.stderr)
	assert.match(gray.stdout, /still the gray rehearsal: uno, dos/)
	// Drawing one beat in its own section leaves the question for the other.
	const source = readFileSync(file, 'utf8')
	const drawn = (id) => `<section id="${id}"><i style="position:absolute;inset:200px 80px;background:#ff2d55"></i></section>`
	writeFileSync(file, source.replace('</main>', drawn('uno') + '</main>'))
	assert.match((await skill('look.mjs', 'dos.html', '--brief')).stdout, /still the gray rehearsal: dos/)
	writeFileSync(file, source.replace('</main>', drawn('uno') + drawn('dos') + '</main>'))
	assert.doesNotMatch((await skill('look.mjs', 'dos.html', '--brief')).stdout, /rehearsal/)
})

test('an open look gets its own cards, and the same guion always gets the same', async () => {
	const deal = async (name, text) => {
		writeFileSync(join(folder, name + '.txt'), text)
		const { stdout, status, stderr } = await skill('start.mjs', name + '.txt', name + '.html')
		assert.equal(status, 0, stderr)
		return stdout.match(/If the brief leaves the look open: (.*)/)[1]
	}
	const guiones = ['Un helado', 'Un banco', 'La gravedad', 'Zapatos nuevos', 'Mamá llama', 'Se fue la luz']
	const dealt = await Promise.all(guiones.map((text, index) => deal('cards' + index, text)))
	assert.equal(await deal('again', guiones[0]), dealt[0])
	assert.equal(new Set(dealt).size, guiones.length)
	for (let row = 0; row < 5; row++) assert.ok(new Set(dealt.map((cards) => cards.split(' · ')[row])).size > 1, `card ${row} is always the same`)
})
