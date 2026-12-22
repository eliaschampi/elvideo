// What this computer already has: ffmpeg, a Chromium browser and, on a Mac, Apple's own ears and eyes.
// Every script finds its tools here, so none of them asks for an install before looking.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { accessSync, constants, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { homedir, release, tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pauses, settle } from './speech.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const HOUR = 3_600_000

const BROWSERS = [
	'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'brave-browser', 'microsoft-edge',
	...['Google Chrome', 'Chromium', 'Helium', 'Brave Browser', 'Microsoft Edge', 'Vivaldi'].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`),
]
// LosslessCut ships complete ffmpeg and ffprobe builds.
const FOLDERS = ['/opt/homebrew/bin', '/usr/local/bin', '/Applications/LosslessCut.app/Contents/Resources']

export class Problem extends Error {}

const runs = (path) => {
	try {
		accessSync(path, constants.X_OK)
		return true
	} catch {
		return false
	}
}

/** The first of these programs that can run. A name without a slash is looked up on PATH and in the usual folders. */
function find(names) {
	const folders = [...(process.env.PATH ?? '').split(delimiter), ...FOLDERS]
	return names.filter(Boolean).flatMap((name) => (name.includes('/') ? [name] : folders.map((folder) => join(folder, name)))).find(runs)
}

const found = new Map()
export function tool(name) {
	if (!found.has(name)) {
		const beside = process.env.EL_FFMPEG && join(dirname(process.env.EL_FFMPEG), name)
		found.set(name, find([beside, name]))
	}
	return found.get(name) ?? raise(`no ${name} found. Install ffmpeg (brew install ffmpeg) or LosslessCut, or set EL_FFMPEG`)
}

/** The chip decodes camera footage ten times faster than the processor. */
export const DECODE = process.platform === 'darwin' ? ['-hwaccel', 'videotoolbox'] : []

export const browser = () => find([process.env.EL_BROWSER, ...BROWSERS])

export function raise(message) {
	throw new Problem(message)
}

/** Runs a program to its end. Rejects with the last lines it wrote when it fails. */
export function run(program, args, { input } = {}) {
	return new Promise((done, failed) => {
		const child = spawn(program, args, { stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] })
		const out = []
		const err = []
		child.stdout.on('data', (chunk) => out.push(chunk))
		child.stderr.on('data', (chunk) => err.push(chunk))
		child.on('error', failed)
		child.on('close', (code) => {
			const stderr = Buffer.concat(err).toString()
			if (code === 0) done({ stdout: Buffer.concat(out), stderr })
			else failed(new Problem(`${program.split('/').pop()} failed: ${stderr.trim().split('\n').slice(-3).join(' | ')}`))
		})
		if (input) child.stdin.on('error', () => {}).end(input)
	})
}

/** Does the work for every item, a few at a time, and keeps the order of the answers. */
export async function each(items, width, work) {
	const answers = Array(items.length)
	let next = 0
	await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => {
		while (next < items.length) {
			const index = next++
			answers[index] = await work(items[index], index)
		}
	}))
	return answers
}

// ---- Things worth keeping between runs -------------------------------------------------------------

const CACHE = process.env.EL_CACHE ?? join(process.platform === 'darwin' ? join(homedir(), 'Library/Caches') : (process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache')), 'elvideo')

export const digest = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 20)

/** A file by content as far as the clock can tell: the same path, size and date is the same recording. */
export function identity(file) {
	const { size, mtimeMs } = statSync(file)
	return digest(resolve(file), size, mtimeMs)
}

/** A folder filled once per key. It appears under its final name only when complete, so an interrupted run never leaves half a result. */
export async function once(kind, key, fill) {
	const folder = join(CACHE, kind, key)
	if (existsSync(folder)) {
		utimesSync(folder, new Date(), new Date()) // the date says when it was last useful
		return folder
	}
	mkdirSync(join(CACHE, kind), { recursive: true })
	const draft = mkdtempSync(`${folder}-`)
	try {
		await fill(draft)
		renameSync(draft, folder)
	} catch (error) {
		rmSync(draft, { recursive: true, force: true })
		// Another run can finish the same work first.
		if (!/^(EEXIST|ENOTEMPTY)$/.test(error.code)) throw error
	}
	return folder
}

/** Extracted frames are large and quick to make again. Keeps the last 8 GB used and nothing untouched for three days. Another film may be using what is less than an hour old. */
export function tidy() {
	const folder = join(CACHE, 'frames')
	if (!existsSync(folder)) return
	const sets = readdirSync(folder).map((name) => ({ path: join(folder, name), used: statSync(join(folder, name), { throwIfNoEntry: false })?.mtimeMs ?? 0 })).sort((one, two) => two.used - one.used)
	let room = 8e9
	for (const { path, used } of sets) {
		try {
			for (const name of readdirSync(path)) room -= statSync(join(path, name)).size
		} catch (error) {
			if (error.code !== 'ENOENT') throw error // the other film just finished it
			continue
		}
		const idle = Date.now() - used
		if (idle > HOUR && (room < 0 || idle > 72 * HOUR)) rmSync(path, { recursive: true, force: true })
	}
}

// ---- What a recording is ---------------------------------------------------------------------------

/** Size as people see it, frame rate, length and whether it has sound. Cover art and data tracks do not count. */
export async function probe(file) {
	if (!existsSync(file)) raise(`no file ${file}`)
	const { stdout } = await run(tool('ffprobe'), ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file])
	const { streams = [], format = {} } = JSON.parse(stdout)
	const picture = streams.find((stream) => stream.codec_type === 'video' && !stream.disposition?.attached_pic && stream.avg_frame_rate !== '0/0')
	const [top, bottom] = (picture?.avg_frame_rate ?? '0/1').split('/').map(Number)
	const turned = picture && Math.abs(picture.side_data_list?.find((data) => data.rotation !== undefined)?.rotation ?? 0) % 180 === 90
	return {
		seconds: Number(format.duration) || 0,
		width: (turned ? picture.height : picture?.width) ?? 0,
		height: (turned ? picture.width : picture?.height) ?? 0,
		rate: bottom ? top / bottom : 0,
		hdr: /arib-std-b67|smpte2084/.test(picture?.color_transfer ?? ''),
		// How the file codes its colors. Small recordings without a label are old ones, and those use BT.601.
		matrix: /^(bt709|smpte170m|bt470bg)$/.test(picture?.color_space) ? picture.color_space : picture?.width * picture?.height < 900_000 ? 'smpte170m' : 'bt709',
		range: picture?.color_range === 'pc' ? 'pc' : 'tv',
		codec: picture && `${picture.codec_name} ${picture.pix_fmt}`,
		sound: streams.some((stream) => stream.codec_type === 'audio'),
	}
}

// ---- Apple's ears and eyes -------------------------------------------------------------------------

/** Runs senses.swift, compiled once per version. Null where the system does not offer it, so callers say what is missing. */
export async function senses(args) {
	if (process.platform !== 'darwin' || !runs('/usr/bin/swiftc')) return null
	const source = join(HERE, 'senses.swift')
	const folder = await once('senses', digest(readFileSync(source, 'utf8'), release()), (draft) => run('/usr/bin/swiftc', ['-O', '-parse-as-library', source, '-o', join(draft, 'senses')]))
	const { stdout } = await run(join(folder, 'senses'), args.map(String))
	return JSON.parse(stdout)
}

/** The sound of a file as one channel of samples from -1 to 1, 16,000 a second. */
export async function listen(file, ...filters) {
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '16000', ...filters, '-f', 'f32le', 'pipe:1'])
	return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length))
}

/** Every spoken word of a recording as [start, end, word, confidence]. Kept, so a second question costs nothing. */
export async function words(file, language) {
	const folder = await once('words', digest('v3', identity(file), language), async (draft) => {
		const sound = join(draft, 'sound.wav')
		await run(tool('ffmpeg'), ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '16000', '-y', sound])
		const heard = (await senses(['words', sound, language])) ?? raise('no transcriber on this system. Put the words of each recording in a JSON file and use data-words')
		rmSync(sound)
		writeFileSync(join(draft, 'words.json'), JSON.stringify(heard.length ? settle(heard, pauses(await listen(file), 16000)) : heard))
	})
	return JSON.parse(readFileSync(join(folder, 'words.json'), 'utf8'))
}

/** The faces at each of these seconds as [[second, [[x, y, width, height], …]], …], in fractions of the picture. Null without a Mac. */
export async function faces(file, seconds) {
	const folder = await once('faces', digest(identity(file), seconds), async (draft) => writeFileSync(join(draft, 'faces.json'), JSON.stringify(await senses(['faces', file, seconds.join(',')]))))
	return JSON.parse(readFileSync(join(folder, 'faces.json'), 'utf8'))
}

// ---- The browser -----------------------------------------------------------------------------------

const FLAGS = [
	'--headless=new', '--remote-debugging-pipe', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--hide-scrollbars',
	'--force-color-profile=srgb', '--disable-lcd-text', '--autoplay-policy=no-user-gesture-required',
	// Lets a canvas photograph the page. Newer browsers do it without being asked.
	'--enable-blink-features=CanvasDrawElement',
	// The page paints as fast as the machine allows instead of waiting for a screen that is not there.
	'--disable-frame-rate-limit', '--disable-gpu-vsync',
	// A picture that is still being decoded is waited for instead of left out of the frame.
	'--disable-checker-imaging',
]

/**
 * Opens a page in a new headless browser with an empty profile.
 * Commands travel over a pipe. The browser closes when the pipe does, so it cannot outlive this script, even one that was killed.
 */
export async function openPage(address, { width, height, onMessage = () => {} }) {
	const program = browser() ?? raise('no Chromium browser found. Install one or set EL_BROWSER')
	const profile = mkdtempSync(join(tmpdir(), 'elvideo-'))
	// Helium disturbs the pixels a page reads back, to hide the visitor. A film has to come out as it was drawn.
	mkdirSync(join(profile, 'Default'))
	writeFileSync(join(profile, 'Default/Preferences'), JSON.stringify({ helium: { noise: { enabled: false } } }))
	const flags = [...FLAGS, `--user-data-dir=${profile}`]
	if (process.env.CI) flags.push('--no-sandbox', '--enable-unsafe-swiftshader') // hosted runners forbid the browser's own sandbox and have no graphics card
	const child = spawn(program, [...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], detached: true })
	const [commands, answers] = child.stdio.slice(3)
	const waiting = new Map()
	const listeners = new Set()
	const fail = (error) => {
		for (const { failed } of waiting.values()) failed(error)
		waiting.clear()
	}
	const ended = new Promise((done) => {
		child.on('error', (error) => done(fail(error)))
		child.on('exit', () => done(fail(new Problem('the browser closed too early'))))
	})
	commands.on('error', () => {})
	let pieces = []
	answers.on('data', (chunk) => {
		let start = 0
		for (let end = chunk.indexOf(0); end !== -1; end = chunk.indexOf(0, start)) {
			const message = JSON.parse(Buffer.concat([...pieces, chunk.subarray(start, end)]))
			pieces = []
			start = end + 1
			if (message.id === undefined) {
				listeners.forEach((listener) => listener(message))
				continue
			}
			const { done, failed } = waiting.get(message.id) ?? {}
			waiting.delete(message.id)
			message.error ? failed?.(new Problem(message.error.message)) : done?.(message.result)
		}
		if (start < chunk.length) pieces.push(chunk.subarray(start))
	})
	let last = 0
	const send = (method, params = {}, sessionId) => new Promise((done, failed) => {
		waiting.set(++last, { done, failed })
		commands.write(`${JSON.stringify({ id: last, method, params, sessionId })}\0`)
	})
	const close = async () => {
		// The launcher can be a shell script, so a browser that ignores the pipe is ended with its whole group.
		const force = setTimeout(() => process.kill(-child.pid, 'SIGKILL'), 4000)
		commands.end()
		await ended
		clearTimeout(force)
		rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
	}

	try {
		// Some browsers bundle a content blocker that holds requests while it starts and then reloads the page. It is closed as it appears.
		listeners.add(({ method, params }) => method === 'Target.attachedToTarget' && params.targetInfo.url.startsWith('chrome-extension:') && send('Target.closeTarget', { targetId: params.targetInfo.targetId }).catch(() => {}))
		await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: 'background_page' }, { type: 'service_worker' }, { exclude: true }] })
		const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
		const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
		const tell = (method, params) => send(method, params, sessionId)
		let arrived = () => {}
		listeners.add(({ method, params }) => {
			if (method === 'Page.frameNavigated' && !params.frame.url.startsWith('about:')) listeners.add(({ method: next }) => next === 'Page.loadEventFired' && arrived())
			if (method === 'Runtime.exceptionThrown') onMessage(`script error: ${(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text).split('\n').slice(0, 2).join(' ')}`)
			if (method === 'Runtime.consoleAPICalled' && /error|warning/.test(params.type)) onMessage(params.args.map(({ value, description }) => value ?? description).join(' '))
			if (method === 'Log.entryAdded' && params.entry.level === 'error' && params.entry.source === 'network') onMessage(`${params.entry.text} ${params.entry.url ?? ''}`)
		})
		for (const domain of ['Page', 'Runtime', 'Log']) await tell(`${domain}.enable`)
		await tell('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
		const loaded = new Promise((done) => (arrived = done))
		const { errorText } = await tell('Page.navigate', { url: address })
		if (errorText) raise(`cannot open the scene: ${errorText}`)
		await Promise.race([loaded, ended.then(() => raise('the browser closed too early'))])
		const evaluate = async (expression) => {
			const { result, exceptionDetails } = await tell('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
			if (exceptionDetails) raise((exceptionDetails.exception?.description ?? exceptionDetails.text).split('\n')[0].replace(/^Error: /, ''))
			return result.value
		}
		/** Photographs the whole page as a JPEG. */
		const photograph = async () => {
			const [wide, high] = await evaluate('[document.body.scrollWidth, Math.ceil(document.body.getBoundingClientRect().height)]')
			const { data } = await tell('Page.captureScreenshot', { format: 'jpeg', quality: 84, captureBeyondViewport: true, clip: { x: 0, y: 0, width: wide, height: high, scale: 1 } })
			return Buffer.from(data, 'base64')
		}
		return { evaluate, photograph, close }
	} catch (error) {
		await close()
		throw error
	}
}
