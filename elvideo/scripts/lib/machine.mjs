// What this computer already has: ffmpeg, a Chromium browser and, on a Mac, Apple's own ears and eyes.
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

export const ffmpeg = (args) => run(tool('ffmpeg'), args)

/** The chip decodes camera footage ten times faster than the processor. */
export const DECODE = process.platform === 'darwin' ? ['-hwaccel', 'videotoolbox'] : []

export const browser = () => find([process.env.EL_BROWSER, ...BROWSERS])

export function raise(message) {
	throw new Problem(message)
}

/** Ends a command: one line for what was expected to fail, the whole trace for the rest. */
export function quit(name, error) {
	console.error(`${name}: ${error instanceof Problem || error.code?.startsWith('ERR_PARSE_ARGS') ? error.message : error.stack}`)
	process.exitCode = 2
}

function stopGroup(child) {
	if (!child.pid) return
	try {
		process.kill(-child.pid, 'SIGKILL')
	} catch (error) {
		if (error.code !== 'ESRCH') throw error
	}
}

const active = new Set()
const stopAll = () => { for (const stop of [...active].reverse()) stop() }
function cancel(signal) {
	process.exit(signal === 'SIGINT' ? 130 : 143)
}
/** Exit handlers must be synchronous. Scope them to active work so importing this library changes no signals. */
export function onExit(stop) {
	if (!active.size) {
		process.once('exit', stopAll)
		process.once('SIGINT', cancel)
		process.once('SIGTERM', cancel)
	}
	active.add(stop)
	return () => {
		active.delete(stop)
		if (active.size) return
		process.removeListener('exit', stopAll)
		process.removeListener('SIGINT', cancel)
		process.removeListener('SIGTERM', cancel)
	}
}
function supervise(child) {
	child.once('close', onExit(() => stopGroup(child)))
}

/** Include grandchildren such as the Swift compiler. Wait for the pipes to close before removing their scratch files. */
export function run(program, args, { input, timeoutMs = 300_000 } = {}) {
	return new Promise((done, failed) => {
		const child = spawn(program, args, { detached: true, stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] })
		supervise(child)
		let overdue = false
		const timer = setTimeout(() => {
			overdue = true
			stopGroup(child)
		}, timeoutMs)
		const out = []
		const err = []
		const collect = (chunks) => (chunk) => {
			chunks.push(chunk)
			if (!overdue) timer.refresh()
		}
		child.stdout.on('data', collect(out))
		child.stderr.on('data', collect(err))
		child.on('error', failed)
		child.on('close', (code) => {
			clearTimeout(timer)
			if (overdue) return failed(new Problem(`${program.split('/').pop()} timed out after ${timeoutMs / 1000} s`))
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

// ---- Things worth keeping between runs

const CACHE = process.env.EL_CACHE ?? join(process.platform === 'darwin' ? join(homedir(), 'Library/Caches') : (process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache')), 'elvideo')

export const digest = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 20)

/** The same path, size and date is the same recording. */
export function identity(file) {
	const { size, mtimeMs } = statSync(file)
	return digest(resolve(file), size, mtimeMs)
}

// The rename below arbitrates between processes. Within one job even the first build is shared.
const building = new Map()
export async function once(kind, key, fill) {
	const folder = join(CACHE, kind, key)
	if (building.has(folder)) return building.get(folder)
	if (existsSync(folder)) {
		utimesSync(folder, new Date(), new Date()) // the date says when it was last useful
		return folder
	}
	mkdirSync(join(CACHE, kind), { recursive: true })
	const pending = build(folder, fill).finally(() => building.delete(folder))
	building.set(folder, pending)
	return pending
}

/** An answer that is asked for once: the files it left in its folder, and itself. */
export async function kept(kind, key, ask) {
	const folder = await once(kind, key, async (draft) => writeFileSync(join(draft, `${kind}.json`), JSON.stringify(await ask(draft))))
	return { folder, answer: JSON.parse(readFileSync(join(folder, `${kind}.json`), 'utf8')) }
}

async function build(folder, fill) {
	const draft = mkdtempSync(`${folder}-`)
	const release = onExit(() => rmSync(draft, { recursive: true, force: true }))
	try {
		await fill(draft)
		renameSync(draft, folder)
	} catch (error) {
		rmSync(draft, { recursive: true, force: true })
		// Another run can finish the same work first.
		if (!/^(EEXIST|ENOTEMPTY)$/.test(error.code)) throw error
	} finally {
		release()
	}
	return folder
}

/** Extracted frames are large and quick to make again. Keeps the last 8 GB used, for three days. What is less than an hour old may be in use. */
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

// ---- What a recording is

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

/** A small copy to watch or hear. Some agents send every file they opened again at each step, so a whole film costs them minutes. */
export async function light(file, target) {
	const { width, height } = await probe(file)
	const picture = ['-vf', `scale=${width > height ? 640 : 360}:-2,fps=15`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '32k']
	await ffmpeg(['-v', 'error', '-i', file, ...(width ? picture : ['-vn']), '-ac', '1', '-ar', '16000', '-y', target])
	const [small, whole] = [target, file].map((path) => `${(statSync(path).size / 1e6).toFixed(1)} MB`)
	return `Light copy to ${width ? 'watch and hear' : 'hear'}: ${target} (${small} instead of ${whole})`
}

// ---- Apple's ears and eyes

/** Runs senses.swift, compiled once per version. Null where the system does not offer it, so callers say what is missing. */
export async function senses(args) {
	if (process.platform !== 'darwin' || !runs('/usr/bin/swiftc')) return null
	const source = join(HERE, 'senses.swift')
	const folder = await once('senses', digest(readFileSync(source, 'utf8'), release()), (draft) => run('/usr/bin/swiftc', ['-O', '-parse-as-library', source, '-o', join(draft, 'senses')]))
	const { stdout } = await run(join(folder, 'senses'), args.map(String))
	return JSON.parse(stdout)
}

/** Raw samples as numbers. */
export const floats = (bytes) => new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))

/** The sound of a file as one channel of samples from -1 to 1, 16,000 a second. */
export async function listen(file, ...filters) {
	const { stdout } = await ffmpeg(['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '16000', ...filters, '-f', 'f32le', 'pipe:1'])
	return floats(stdout)
}

// A supplied transcript can match perfectly while its track contains only zeros.
export async function audible(file) {
	const { stderr } = await ffmpeg(['-hide_banner', '-nostats', '-xerror', '-i', file, '-map', '0:a:0', '-af', 'astats=measure_perchannel=none:measure_overall=Peak_level', '-f', 'null', '-'])
	const peak = stderr.match(/Peak level dB: (-?[\d.]+|-inf)(?![\s\S]*Peak level dB:)/)?.[1]
	if (!peak) raise('could not measure the recording')
	return peak !== '-inf'
}

/** Imported times are shared by the voice check and the scene. */
export function wordTimes(file, seconds = Infinity) {
	const expected = 'expected word times in order as [[start, end, "word"], ...] in seconds'
	const info = statSync(file, { throwIfNoEntry: false })
	if (!info?.isFile() || info.size > 4 * 1024 ** 2) raise('supply a word times file up to 4 MiB')
	let list
	try {
		list = JSON.parse(readFileSync(file, 'utf8'))
	} catch (error) {
		if (error instanceof SyntaxError) raise(expected)
		throw error
	}
	if (!Array.isArray(list) || !list.every((word, index) => Array.isArray(word) && Number.isFinite(word[0]) && word[0] >= 0 && Number.isFinite(word[1]) && word[1] >= word[0] && typeof word[2] === 'string' && (!index || word[0] >= list[index - 1][0]))) raise(expected)
	if (list.some(([, end]) => end > seconds + .05)) raise('supplied word times extend past the recording')
	return list
}

export const tongue = (code) => (/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(code) ? code : raise('use a language such as es or en-US'))

/** Every spoken word of a recording as [start, end, word, confidence]. */
export async function words(file, language) {
	const { answer } = await kept('words', digest('v3', identity(file), language), async (draft) => {
		const sound = join(draft, 'sound.wav')
		await ffmpeg(['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '16000', '-y', sound])
		const heard = (await senses(['words', sound, language])) ?? raise('no transcriber on this system. Put the words of each recording in a JSON file and use data-words')
		rmSync(sound)
		return heard.length ? settle(heard, pauses(await listen(file), 16000)) : heard
	})
	return answer
}

/** The faces at each of these seconds as [[second, [[x, y, width, height], …]], …], in fractions of the picture. Null without a Mac. */
export const faces = async (file, seconds) => (await kept('faces', digest(identity(file), seconds), () => senses(['faces', file, seconds.join(',')]))).answer

// ---- The browser

const FLAGS = [
	'--headless=new', '--remote-debugging-pipe', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--hide-scrollbars',
	'--force-color-profile=srgb', '--disable-lcd-text', '--autoplay-policy=no-user-gesture-required',
	// Lets a canvas photograph the page. Newer browsers do it without being asked.
	'--enable-blink-features=CanvasDrawElement',
	// The page paints as fast as it can instead of waiting for a screen that is not there.
	'--disable-frame-rate-limit', '--disable-gpu-vsync',
	// A picture that is still being decoded is waited for instead of left out of the frame.
	'--disable-checker-imaging',
]

/**
 * Opens a page in a new headless browser with an empty profile.
 * Commands travel over a pipe. The browser closes when the pipe does, so it cannot outlive this script, even one that was killed.
 */
export async function openPage(address, { width, height, first, onMessage = () => {}, timeoutMs = 20_000 }) {
	// A standalone shell has no Dock icon. Keep the regular browser for interactive --play.
	const shell = process.platform === 'darwin' && join(CACHE, `chrome-headless-shell-mac-${process.arch === 'arm64' ? 'arm64' : 'x64'}`, 'chrome-headless-shell')
	const program = find([process.env.EL_BROWSER, shell, 'chrome-headless-shell']) ?? browser() ?? raise('no Chromium browser found. Install one or set EL_BROWSER')
	const profile = mkdtempSync(join(tmpdir(), 'elvideo-'))
	// Helium disturbs the pixels a page reads back, to hide the visitor. A film has to come out as it was drawn.
	mkdirSync(join(profile, 'Default'))
	writeFileSync(join(profile, 'Default/Preferences'), JSON.stringify({ helium: { noise: { enabled: false } } }))
	const flags = [...FLAGS, `--user-data-dir=${profile}`]
	if (program.endsWith('chrome-headless-shell')) flags.push('--enable-gpu')
	if (process.env.CI) flags.push('--no-sandbox', '--enable-unsafe-swiftshader') // hosted runners forbid the browser's own sandbox and have no graphics card
	const child = spawn(program, [...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], detached: true })
	supervise(child)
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
	const send = (method, params = {}, sessionId, { timeoutMs: limit = timeoutMs, label = method } = {}) => new Promise((done, failed) => {
		const id = ++last
		const timer = setTimeout(() => {
			waiting.delete(id)
			failed(new Problem(`${label} timed out after ${limit / 1000} s without progress`))
		}, limit)
		const finish = (answer) => (value) => {
			clearTimeout(timer)
			answer(value)
		}
		waiting.set(id, { done: finish(done), failed: finish(failed), timer })
		commands.write(`${JSON.stringify({ id, method, params, sessionId })}\0`)
	})
	const close = async () => {
		// The launcher can be a shell script, so a browser that ignores the pipe is ended with its whole group.
		const force = setTimeout(() => stopGroup(child), 4000)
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
		if (first) await tell('Page.addScriptToEvaluateOnNewDocument', { source: first })
		await tell('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
		const loaded = new Promise((done) => (arrived = done))
		const { errorText } = await tell('Page.navigate', { url: address })
		if (errorText) raise(`cannot open the scene: ${errorText}`)
		let loadTimer
		const late = new Promise((_, fail) => {
			loadTimer = setTimeout(() => fail(new Problem('page load timed out. Check external scripts, fonts and images')), timeoutMs)
		})
		await Promise.race([loaded, ended.then(() => raise('the browser closed too early')), late]).finally(() => clearTimeout(loadTimer))
		const evaluate = async (expression, { timeoutMs = 45_000, label = 'scene script' } = {}) => {
			const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId, { timeoutMs, label })
			if (exceptionDetails) raise((exceptionDetails.exception?.description ?? exceptionDetails.text).split('\n')[0].replace(/^Error: /, ''))
			return result.value
		}
		/** Photographs the whole page as a JPEG. */
		const photograph = async () => {
			const [wide, high] = await evaluate('[document.body.scrollWidth, Math.ceil(document.body.getBoundingClientRect().height)]')
			const { data } = await tell('Page.captureScreenshot', { format: 'jpeg', quality: 84, captureBeyondViewport: true, clip: { x: 0, y: 0, width: wide, height: high, scale: 1 } })
			return Buffer.from(data, 'base64')
		}
		// A long render may run for hours as long as it keeps delivering frames.
		const progress = () => {
			for (const { timer } of waiting.values()) timer.refresh()
		}
		return { evaluate, photograph, close, progress }
	} catch (error) {
		await close()
		throw error
	}
}
