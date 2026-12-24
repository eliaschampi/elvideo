// What is kept between runs, when two films are made at the same time.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'

const cache = (process.env.EL_CACHE = mkdtempSync(join(tmpdir(), 'elvideo-cache-')))
after(() => rmSync(cache, { recursive: true, force: true }))
const { once, tidy } = await import('../elvideo/scripts/lib/machine.mjs')

test('the same work asked for twice at once is kept once, and a failure leaves nothing', async () => {
	let made = 0
	const fill = async (draft) => {
		await new Promise((done) => setTimeout(done, 20))
		writeFileSync(join(draft, 'result'), String(++made))
	}
	const [one, two] = await Promise.all([once('work', 'key', fill), once('work', 'key', fill)])
	assert.equal(one, two)
	assert.equal(made, 1, "concurrent users must share one cold build")
	assert.deepEqual(readdirSync(join(cache, 'work')), ['key'])
	assert.equal(await once('work', 'key', () => assert.fail('it was already made')), one)
	await assert.rejects(once('work', 'broken', () => Promise.reject(new Error('no'))), /no/)
	assert.deepEqual(readdirSync(join(cache, 'work')), ['key'])
})

test('old frames go, recent ones stay, and one that disappears meanwhile does no harm', () => {
	const frames = join(cache, 'frames')
	for (const [name, days] of [['old', 4], ['yesterday', 1], ['now', 0]]) {
		mkdirSync(join(frames, name), { recursive: true })
		writeFileSync(join(frames, name, '00001.jpg'), 'x')
		const date = new Date(Date.now() - days * 86_400_000)
		utimesSync(join(frames, name), date, date)
	}
	symlinkSync(join(cache, 'gone'), join(frames, 'gone'))
	tidy()
	assert.deepEqual(['old', 'yesterday', 'now'].map((name) => existsSync(join(frames, name))), [false, true, true])
})
