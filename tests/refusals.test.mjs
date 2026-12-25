// What goes wrong is said in one line that tells what to do. And the scene's server opens nothing else.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { openPage } from '../elvideo/scripts/lib/machine.mjs'
import { serve } from '../elvideo/scripts/lib/studio.mjs'
import { folder, record, scene, skill } from './kit.mjs'

const main = (inside, extra = '') => `<main data-size="360x640" data-fps="30" ${extra}>${inside}</main>`

test('a scene that cannot be filmed says why', { concurrency: 3 }, async (suite) => {
	await record('short.mp4', 'testsrc=s=360x640:r=30:d=1', 'sine=440:d=1')
	const cases = {
		'no length': [main('<p>hola</p>'), /no length. Give a section data-for/],
		'a missing recording': [main('<video src="nope.mp4"></video>'), /no file nope\.mp4/],
		'a cut past the end': [main('<video src="short.mp4" data-in=".2" data-out="4"></video>'), /data-out is past the end, 1\.0\d s/],
		'an anchor that comes later': [main('<i id="a" data-at="#b"></i><section id="b" data-for="1"></section>'), /#b must come earlier in the page/],
		'a time that is not a number': [main('<section data-for="two"></section>'), /a time is not a number of seconds/],
		'an unknown sound': [main('<section data-for="1"><b data-sound="boing">x</b></section>'), /no sound called boing. There are tick, pop/],
		'a lens that does not compile': [main('<section data-for="1"></section><script type="x-shader/lens">vec3 lens(vec2 p){return nope;}</script>'), /lens: ERROR/],
		'a script that fails': [main('<section data-for="1"></section><script>nope()</script>'), /script error: ReferenceError: nope is not defined/],
		'a name that nothing has': [main('<section data-for="1"></section><script>stage.on(() => stage.at("ghost"))</script>'), /nothing here is called ghost/],
		'an image that is not there': [main('<section data-for="1"><img src="nope.png"></section>'), /the image does not load/],
	}
	await Promise.all(Object.entries(cases).map(([name, [body, expected]], index) => suite.test(name, async () => {
		const { status, stderr } = await skill('render.mjs', scene(`bad-${index}`, body))
		assert.equal(status, 2)
		assert.match(stderr, expected)
		assert.doesNotMatch(stderr, /\n\s+at /, 'no stack for a mistake in the scene')
	})))
})

test('a film never lands on a recording it uses', async () => {
	const original = await record('original.mp4', 'testsrc=s=360x640:r=30:d=1')
	const before = readFileSync(original)
	const { status, stderr } = await skill('render.mjs', scene('greedy', main('<video src="original.mp4"></video>')), 'original.mp4')
	assert.equal(status, 2)
	assert.match(stderr, /original\.mp4 is a recording of this film/)
	assert.ok(before.equals(readFileSync(original)))
})

test('a wrong command says how to use it', { concurrency: 3 }, async (suite) => {
	const good = scene('good', main('<section data-for="1"></section>'))
	const cases = [['render.mjs', [], /usage: node render\.mjs/], ['render.mjs', ['nope.html'], /no scene nope\.html/], ['render.mjs', [good, '--from', 'x'], /x is not a number of seconds/], ['render.mjs', [good, '--from', '4'], /nothing between 4/], ['render.mjs', [good, '--fast'], /Unknown option '--fast'/], ['look.mjs', [], /usage: node look\.mjs/], ['look.mjs', ['nope.mp4'], /no file nope\.mp4/], ['takes.mjs', [], /usage: node takes\.mjs/], ['takes.mjs', ['nope'], /no file nope/]]
	await Promise.all(cases.map(([script, args, expected]) => suite.test(`${script} ${args.join(' ').replace(folder, '')}`, async () => {
		const { status, stderr } = await skill(script, ...args)
		assert.equal(status, 2)
		assert.match(stderr, expected)
	})))
})

test('the server of a scene gives only what is beside it, and only to who has the address', async () => {
	mkdirSync(join(folder, 'inside'))
	writeFileSync(join(folder, 'secret.txt'), 'private')
	writeFileSync(join(folder, 'inside/beside.txt'), 'hello')
	const path = join(folder, 'inside/page.html')
	writeFileSync(path, `<!doctype html><script src="stage.js"></script>${main('<section data-for="1"></section>')}`)
	const { address, close } = await serve(path)
	try {
		const base = dirname(address)
		const get = async (url) => {
			const answer = await fetch(url)
			return [answer.status, await answer.text()]
		}
		assert.match(address, /^http:\/\/127\.0\.0\.1:/)
		assert.deepEqual(await get(`${base}/beside.txt`), [200, 'hello'])
		assert.equal((await get(`${base}/stage.js`))[0], 200)
		assert.equal((await get(`${base}/%2e%2e%2fsecret.txt`))[1].includes('private'), false)
		assert.equal((await get(`${new URL(address).origin}/beside.txt`))[0], 422)
		// The same page is the live rehearsal when no camera is asked for.
		const notes = []
		const page = await openPage(address, { width: 900, height: 700, onMessage: (note) => notes.push(note) })
		try {
			assert.equal(await page.evaluate("new Promise((done) => { const wait = () => document.querySelector('#el-bar') ? done(document.querySelector('#el-bar').max) : setTimeout(wait, 50); wait() })"), '29')
			assert.deepEqual(notes, [])
		} finally {
			await page.close()
		}
	} finally {
		close()
	}
})

test('a mistaken output path cannot destroy the scene itself', async () => {
	const file = scene('important', main('<section data-for=".2">Original</section>'))
	const before = readFileSync(file)
	const { status, stderr } = await skill('render.mjs', file, file)
	assert.equal(status, 2, stderr)
	assert.match(stderr, /important\.html exists and this version did not make it/)
	assert.deepEqual(readFileSync(file), before)
})
