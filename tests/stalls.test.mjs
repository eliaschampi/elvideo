// A stopped helper or a promise that never settles must leave the next job usable.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { watch } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { folder, scene } from './kit.mjs'
import { test } from 'node:test'
import { openPage, run } from '../elvideo/scripts/lib/machine.mjs'

test('a tool that stalls after writing a prefix fails and releases its pipes', async () => {
	await assert.rejects(run(process.execPath, ['-e', 'process.stdout.write("prefix");setTimeout(()=>{}, 1800)'], { timeoutMs: 450 }), /timed out/)
	assert.equal((await run(process.execPath, ['-p', '2+2'])).stdout.toString(), '4\n')
})

test('an unanswered browser command times out, then the page can close', async () => {
	const page = await openPage('data:text/html,<main></main>', { width: 360, height: 640 })
	try {
		await assert.rejects(page.evaluate('new Promise(resolve=>setTimeout(resolve,1600))', { timeoutMs: 300 }), /timed out/)
		assert.equal(await page.evaluate('2+2'), 4)
	} finally {
		await page.close()
	}
})

test('interrupting an export cleans its staging directory and preserves the old film', { timeout: 15_000 }, async () => {
	const file = scene('interrupted', '<main data-size="360x640"><section data-for="2"></section><script>stage.score(() => new Promise(() => {}))</script></main>')
	const target = join(folder, 'prior.mp4')
	writeFileSync(target, 'my film')
	const watcher = watch(folder, { signal: AbortSignal.timeout(8000) })
	const child = spawn(process.execPath, [fileURLToPath(new URL('../elvideo/scripts/render.mjs', import.meta.url)), file, target], { cwd: folder })
	const closed = once(child, 'close')
	try {
		for await (const { filename } of watcher) {
			if (filename.startsWith('.elvideo-film-')) break
		}
		child.kill('SIGTERM')
		const [code, signal] = await closed
		assert.ok(signal === 'SIGTERM' || code === 143)
		assert.equal(readFileSync(target, 'utf8'), 'my film')
		assert.deepEqual(readdirSync(folder).filter(name => name.startsWith('.elvideo-film-')), [])
	} finally {
		if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL')
	}
})
