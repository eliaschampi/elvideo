// Exercise the CLI in a private home. Even a broken preview cannot reach a provider.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { plan } from '../elvideo/scripts/lib/gemini.mjs'
import { compare } from '../elvideo/scripts/lib/compare.mjs'
import { run, tool } from '../elvideo/scripts/lib/machine.mjs'
import { folder, record, skill } from './kit.mjs'

const cli = fileURLToPath(new URL('../elvideo/scripts/voice.mjs', import.meta.url))
const guion = 'precio | Cuesta *treinta* soles | do not upload\npausa 1 | | silencio\nfin | Y no se rompe'
const reading = 'Cuesta treinta soles\n\nY no se rompe'
const timed = (words) => words.split(' ').map((word, index) => [index, index + .9, word])

async function desk(name) {
	const dir = join(folder, name)
	const config = join(dir, '.config', 'elvideo')
	mkdirSync(config, { recursive: true })
	const put = (file, text) => writeFileSync(join(dir, file), text)
	put('guion.txt', guion)
	put('words.json', JSON.stringify(timed('Cuesta 30 soles Y no se rompe')))
	await run(tool('ffmpeg'), ['-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=d=10', join(dir, 'take.wav')])
	return { dir, put, config }
}

test('standard cost at both rate dates and output token ceiling', (t) => {
	const now = t.mock.method(Date, 'now', () => Date.UTC(2026, 11, 31))
	const reading = 'uno dos tres cuatro cinco seis siete'
	assert.match(plan(reading, 'Kore').preview, /710 audio tokens.*USD 0.010486/)
	now.mock.mockImplementation(() => Date.UTC(2027, 0, 1))
	assert.match(plan(reading, 'Kore').preview, /710 audio tokens.*USD 0.020972/)
	assert.match(plan('uno '.repeat(600).trim(), 'Kore').preview, /16384 audio tokens.*USD 0.303104/)
	assert.throws(() => plan('a'.repeat(32769), 'Kore'), /split/)
})

test('the speakers are listed by character, and an unknown one is refused with the list', () => {
	const ask = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
	const listed = ask('--voices')
	assert.equal(listed.status, 0)
	const [men, women, ...rest] = listed.stdout.trim().split('\n').map((row) => row.split(': '))
	assert.deepEqual([men[0], women[0], rest], ['man', 'woman', []])
	assert.deepEqual([men, women].map(([, names]) => names.split(', ').length), [16, 14])
	assert.match(men[1], /Orus firm/)
	assert.match(plan(reading, 'Orus').preview, /Orus, man, firm/)
	assert.throws(() => plan(reading, 'orus'), /no speaker called orus[^]*Orus firm/)
})

test('preview and invalid combinations never send, even with a key', async () => {
	const { dir, put } = await desk('offline')
	put('offline.mjs', 'globalThis.fetch = () => process.exit(99)')
	const ask = (...args) => spawnSync(process.execPath, ['--import', './offline.mjs', cli, 'guion.txt', ...args], {
		cwd: dir, env: { ...process.env, GEMINI_API_KEY: 'private-value' }, encoding: 'utf8',
	})
	const preview = ask('--gemini', 'Kore')
	assert.equal(preview.status, 0, preview.stderr)
	assert.match(preview.stdout, /0 requests/)
	assert.match(preview.stdout, /tokens.*USD/)
	assert.ok(preview.stdout.includes(reading))
	assert.doesNotMatch(preview.stdout, /private-value|do not upload|silencio/)
	for (const args of [['--send'], ['--style', 'calm'], ['--words', 'words.json'], ['--gemini', '../x', '--send'], ['take.wav', '--gemini', 'Kore', '--send'], ['--gemini', 'Kore', '--words', 'words.json', '--send']]) {
		assert.equal(ask(...args).status, 2, args.join(' '))
	}
	put('guion.txt', 'a | Hola\na | dos')
	assert.equal(ask('--gemini', 'Kore', '--send').status, 2)
})

test('one authorized request, fixed host, scoped key, safe failure and no overwritten takes', async () => {
	const { dir, put, config } = await desk('google')
	const env = { ...process.env, HOME: dir, XDG_CONFIG_HOME: '', GOOGLE_GEMINI_BASE_URL: 'https://invalid.example' }
	delete env.GEMINI_API_KEY
	put('network.mjs', `
		import { appendFileSync, readFileSync } from 'node:fs'
		globalThis.fetch = async (url, options) => {
			const key = options.headers['x-goog-api-key']
			appendFileSync('calls', JSON.stringify({url, key, body: JSON.parse(options.body), redirect: options.redirect, timeout: !!options.signal}) + '\\n')
			if (process.env.CASE === 'quota') return Response.json({ error: { message: key } }, {status:429})
			if (process.env.CASE === 'timeout') throw new Error(key)
			if (process.env.CASE === 'oversize') return new Response('x', {headers:{'content-length':'1000000000'}})
			const bytes = readFileSync('take.wav')
			if (process.env.CASE !== 'silent') bytes.writeInt16LE(1024, bytes.length - 20)
			const data = (process.env.CASE === 'partial' ? bytes.subarray(0, 200) : bytes).toString('base64')
			const finishReason = process.env.CASE === 'short' ? 'MAX_TOKENS' : 'STOP'
			return Response.json({ candidates: [{ finishReason, content: {parts: [{inlineData: {mimeType:'audio/wav', data}}]} }] })
		}
	`)
	const ask = (mode) => {
		const result = spawnSync(process.execPath, ['--import', './network.mjs', cli, 'guion.txt', '--gemini', 'Kore', '--style', 'calm', '--send'], {
			encoding: 'utf8', cwd: dir, env: { ...env, CASE: mode },
		})
		assert.doesNotMatch(result.stdout + result.stderr, /private-value|override-key/)
		return result
	}
	const calls = () => readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n').map(JSON.parse)
	put('.env', 'GEMINI_API_KEY=private-value')
	assert.match(ask('missing').stderr, /GEMINI_API_KEY/)
	assert.equal(existsSync(join(dir, 'calls')), false)
	const path = join(config, 'env')
	writeFileSync(path, 'GEMINI_API_KEY=private-value\n', { mode: 0o600 })
	chmodSync(path, 0o644)
	assert.match(ask('open').stderr, /600/)
	assert.equal(existsSync(join(dir, 'calls')), false)
	chmodSync(path, 0o600)
	put('guion-Kore-1.wav', 'mine')
	const first = ask('ok')
	assert.equal(first.status, 0, first.stderr)
	assert.match(first.stdout, /guion-Kore-2.wav/)
	assert.equal(readFileSync(join(dir, 'guion-Kore-1.wav'), 'utf8'), 'mine')
	const expected = readFileSync(join(dir, 'take.wav'))
	expected.writeInt16LE(1024, expected.length - 20)
	assert.deepEqual(readFileSync(join(dir, 'guion-Kore-2.wav')), expected)
	assert.equal(calls().length, 1)
	const [{url, key, body, redirect, timeout}] = calls()
	assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent')
	assert.equal(key, 'private-value')
	assert.equal(redirect, 'error')
	assert.ok(timeout)
	assert.deepEqual(body.contents, [{role:'user', parts:[{text:reading, speech_metadata:{style:'calm'}}]}])
	assert.deepEqual(body.generationConfig.speechConfig, {voiceConfig:{voice:'Kore'}})
	assert.equal(body.generationConfig.maxOutputTokens, 710)
	env.GEMINI_API_KEY = 'override-key'
	for (const [mode, reason] of [['quota', /429/], ['timeout', /unknown/i], ['short', /MAX_TOKENS/], ['partial', /WAV/], ['silent', /silent/], ['oversize', /large/]]) {
		const before = calls().length
		const result = ask(mode)
		assert.equal(result.status, 2, mode)
		assert.match(result.stderr, reason)
		assert.equal(calls().length, before + 1)
		assert.equal(calls().at(-1).key, 'override-key')
	}
	assert.deepEqual(readdirSync(dir).filter(name => name.endsWith('.wav')).sort(), ['guion-Kore-1.wav', 'guion-Kore-2.wav', 'take.wav'])
})

test('one reading from text and HTML, excluding directions and preserving rests', async () => {
	const { dir, put } = await desk('script')
	const text = join(dir, 'guion.txt')
	const scene = join(dir, 'scene.html')
	assert.equal((await skill('start.mjs', text, scene)).status, 0)
	for (const source of [text, scene]) {
		const answer = await skill('voice.mjs', source)
		assert.equal(answer.status, 0, answer.stderr)
		assert.equal(answer.stdout, reading + '\n')
	}
	put('scene.html', `<main><script type='text/guion'>a | *Tú* \\| yo</script><script type="text/guion">fin | Fin</script><script>throw 1</script></main>`)
	assert.equal((await skill('voice.mjs', scene)).stdout, 'Tú | yo\nFin\n')
	put('guion.txt', 'pausa 2 | | silencio')
	assert.equal((await skill('voice.mjs', text)).status, 2)
})

test('the final word near the edge is a listening cue, and stale times cannot start a scene', async () => {
	const { dir, put } = await desk('edges')
	const [script, take, times] = ['guion.txt', 'take.wav', 'words.json'].map(file => join(dir, file))
	const bytes = readFileSync(take)
	bytes.writeInt16LE(1024, bytes.length - 20)
	put('take.wav', bytes)
	const check = (...extra) => skill('voice.mjs', script, take, '--words', times, '--brief', ...extra)
	const last = end => put('words.json', JSON.stringify([...timed('Cuesta 30 soles Y no se'), [9, end, 'rompe']]))
	last(10)
	const edge = await check()
	assert.equal(edge.status, 0, edge.stderr)
	assert.match(edge.stdout, /last word.*end/i)
	last(9.78)
	assert.doesNotMatch((await check()).stdout, /last word/i)
	assert.equal((await check('--save-words', join(dir, 'other.json'))).status, 2)
	assert.ok(!existsSync(join(dir, 'other.json')))
	last(11)
	for (const result of [await check(), await skill('start.mjs', script, '--voice', take, '--words', times)]) {
		assert.equal(result.status, 2)
		assert.match(result.stderr, /past the recording/)
	}
	assert.ok(!existsSync(join(dir, 'guion.html')))
})

test('voice checks real media, reports mismatches by time, and never calls supplied timings a listening check', async () => {
	const { dir, put } = await desk('review')
	const review = (name = 'take.wav') => skill('voice.mjs', join(dir,'guion.txt'), join(dir,name), '--words', join(dir,'words.json'))
	const silent = await review()
	assert.equal(silent.status, 1)
	assert.match(silent.stdout, /silent/i)
	const bytes = readFileSync(join(dir, 'take.wav'))
	put('half.wav', bytes.subarray(0, bytes.length / 2))
	assert.equal((await review('half.wav')).status, 2)
	bytes.writeInt16LE(1024, bytes.length - 20)
	put('take.wav', bytes)
	const good = await review()
	assert.equal(good.status, 0, good.stderr)
	assert.match(good.stdout, /supplied/i)
	put('words.json', JSON.stringify(timed('Cuesta trece soles Y se rompe Y se rompe')))
	const changed = await review()
	assert.equal(changed.status, 1)
	assert.match(changed.stdout, /1.00 changed.*treinta.*trece/)
	assert.match(changed.stdout, /3.90 missing.*no/)
	assert.match(changed.stdout, /6.00 added.*Y se rompe/)
	for (const bad of ['bad', {}, [[1,2,'uno'],[0,1,'dos']], [[0,1000,'all']], [[0,1,5]]]) {
		put('words.json', JSON.stringify(bad))
		assert.equal((await review()).status, 2)
	}
	await record('mute.mp4', 'color=black:s=128x128:d=1')
	assert.match((await review('../mute.mp4')).stderr, /no audio/)
})

test('the starter rejects video without an audio stream in either sound role', async () => {
	const { dir } = await desk('mute')
	const clip = await record('video-only.mp4', 'color=black:s=128x128:d=1')
	for (const role of ['--voice', '--music']) {
		const result = await skill('start.mjs', join(dir, 'guion.txt'), role, clip)
		assert.equal(result.status, 2)
		assert.match(result.stderr, /audio/)
	}
	assert.equal(existsSync(join(dir, 'guion.html')), false)
})

test('a music bed stays outside voice processing and cannot lengthen the scene', async () => {
	const { dir } = await desk('bed & voice')
	const html = join(dir, 'mix.html')
	const made = await skill('start.mjs', join(dir, 'guion.txt'), html, '--music', join(dir, 'take.wav'), '--size', '360x640')
	assert.equal(made.status, 0, made.stderr)
	assert.match(readFileSync(html, 'utf8'), /<audio data-duck="12" src="take.wav"/)
	const draft = await skill('render.mjs', html, join(dir, 'out.mp4'), '--draft')
	assert.equal(draft.status, 0, draft.stderr)
	assert.match(draft.stdout, /with sound/)
	assert.match(draft.stdout, /4\.\d+ s/)
	const result = await skill('takes.mjs', join(dir, 'take.wav'), '--no-speech', '--brief')
	assert.equal(result.status, 0, result.stderr)
	assert.match(result.stdout, /speech skipped/)
	assert.equal((await skill('takes.mjs', join(dir, 'take.wav'), '--no-speech', '--from', '0')).status, 2)
})

const differ = (written, said, language = 'es') => compare(written.split(' '), said ? timed(said) : [], language)

test('a number is the same in digits and in words, and another number never is', () => {
	for (const [wrote, said] of [
		['Cuesta treinta soles', 'cuesta 30 soles.'], ['mil doscientos clientes', '1,200 clientes'], ['mil doscientos clientes', '1.200 clientes'], ['en dos mil veintiséis', 'en 2026'],
		['tres coma cinco', '3,5'], ['cuarenta y nueve con noventa', '49.90'], ['cincuenta por ciento', '50%'], ['cuarenta y nueve soles', 'S/49'], ['doscientas una personas', '201 personas'],
		['cinco millones', '5.000.000'], ['a las doce treinta', 'a las 12:30'], ['Son 30', 'son treinta'], ['código cero cero siete', 'código 007'],
	]) assert.deepEqual(differ(wrote, said), [], `${wrote} / ${said}`)
	for (const said of ['cuesta trece soles', 'cuesta 13 soles', 'cuesta 30.5 soles', 'cuesta 300 soles']) assert.equal(differ('Cuesta treinta soles', said).length, 1, said)
	assert.equal(differ('tres coma cinco', '35').length, 1)
	assert.equal(differ('Quedan sesenta', 'quedan setenta').length, 1)
	for (const [one, two] of [['año', 'ano'], ['Aún no llegó', 'Aún llegó'], ['no es', 'noes'], ['-5', '5'], ['3.5', '35'], ['13', '30'], ['30%', '30']]) assert.ok(differ(one, two).length, one)
	assert.ok(differ('30', '31', 'en').length)
	assert.deepEqual(differ('Se fue. Volvió el gato.', 'se fue volvió el gato volvió el gato'), [{at:5, wrote:'', heard:'volvió el gato'}])
	assert.deepEqual(differ('Hola a todos', ''), [{at:0, wrote:'Hola a todos', heard:''}])
	assert.throws(() => differ('a '.repeat(2500), 'b '.repeat(2500)), /split/i)
})
