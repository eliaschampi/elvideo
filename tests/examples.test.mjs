// Every example in the references has to work as it is written, because a reader will copy it.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { each, run, tool } from '../elvideo/scripts/lib/machine.mjs'
import { folder, record, skill } from './kit.mjs'

const SHELF = fileURLToPath(new URL('../elvideo/references/', import.meta.url))
const examples = readdirSync(SHELF).sort().flatMap((name) => {
	let title
	return [...readFileSync(join(SHELF, name), 'utf8').matchAll(/^## (.*)|```html\n([\s\S]*?)```/gm)].flatMap(([, heading, code]) => {
		if (heading) title = heading
		return code ? [{ name: `${name}: ${title}`, code }] : []
	})
})
// What an example may show without teaching something wrong: a bare second, a hold, a silence.
const HARMLESS = /silence for|nothing moves for|first frame is almost empty/

test('every example works', { concurrency: 3 }, async (suite) => {
	assert.ok(examples.length >= 7, 'the references lost their examples')
	const picture = (color) => `color=0x${color}:s=540x960:r=30:d=4,drawbox=x=180:y=300:w=180:h=300:c=0xf2e8d5:t=fill`
	const taps = "aevalsrc='.6*sin(2*PI*900*t)*exp(-40*mod(t,1))':s=48000:d=4"
	await Promise.all(Object.entries({ take: '2c5f4a', a: '37506b', b: '7a3b2e', detail: 'c9a24b' }).map(([name, color]) => record(`${name}.mp4`, picture(color), taps)))
	await run(tool('ffmpeg'), ['-v', 'error', '-f', 'lavfi', '-i', picture('2c5f4a'), '-frames:v', '1', '-y', join(folder, 'coat.jpg')])
	const said = 'it was still there in the middle of the road'.split(' ').map((word, index) => [0.3 + index * 0.23, 0.5 + index * 0.23, word])
	writeFileSync(join(folder, 'words.json'), JSON.stringify(said))
	await each(examples, 3, ({ name, code }, index) => suite.test(name, { skip: code.includes('data-cutout') && process.platform !== 'darwin' && 'cutouts need a Mac' }, async () => {
		const path = join(folder, `example-${index}.html`)
		// The recordings of this test do not speak, so their words are given.
		const spoken = code.includes('data-captions') ? code.replaceAll('src="take.mp4"', 'src="take.mp4" data-words="words.json"') : code
		writeFileSync(path, spoken.startsWith('<!doctype') ? spoken : `<!doctype html><html lang="en"><meta charset="utf-8"><script src="stage.js"></script>\n${spoken}</html>`)
		const { status, stdout, stderr } = await skill('look.mjs', path)
		assert.equal(status, 0, stderr)
		assert.deepEqual(stdout.split('\n').filter((line) => line.startsWith('- ') && !HARMLESS.test(line)), [])
	}))
})
