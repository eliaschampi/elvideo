// Serves a scene to the browser: its own files, frames of its footage, its sound and the words people say in it.
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DECODE, digest, each, faces, ffmpeg, identity, once, openPage, probe, Problem, raise, senses, tidy, words, wordTimes } from './machine.mjs'

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), '../../assets')
// The browser knows pictures and fonts by their first bytes.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' }

/** The frames of one clip as pictures, at the size the scene needs. Kept until the recording or the cut changes. Speed 0 holds one frame. */
async function clip(file, { from, speed, fps, count, width, height, zoom, cutout }) {
	const source = await probe(file)
	if (!source.width) raise(`${basename(file)} has no picture`)
	// Large enough to cover the stage with room to push in, never larger than the recording.
	const scale = Math.min(1, Math.max(width / source.width, height / source.height) * zoom)
	const size = [source.width, source.height].map((side) => Math.max(2, Math.round((side * scale) / 2) * 2))
	// Whole seconds are kept, so moving a cut a little costs nothing. A changed speed needs frames of its own.
	const start = speed === 1 ? Math.floor(from) : from
	const skip = Math.round((from - start) * fps)
	const frames = speed === 1 ? Math.ceil((skip + count) / fps) * fps : speed ? count : 1
	const pace = speed || 1
	const key = digest('v3', identity(file), start, speed, fps, frames, size)
	const plain = await once('frames', key, async (draft) => {
		// HDR recordings go through the system's own conversion first. A page reads JPEG as BT.601 full range.
		const flat = source.hdr ? 'scale_vt=color_matrix=bt709:color_primaries=bt709:color_transfer=bt709,hwdownload,format=p010le,' : ''
		const [matrix, range] = source.hdr ? ['bt709', 'tv'] : [source.matrix, source.range]
		const colors = `scale=${size.join(':')}:flags=bicubic,format=yuv420p10,colorspace=ispace=${matrix}:iprimaries=bt709:itrc=bt709:irange=${range}:space=smpte170m:primaries=bt709:trc=bt709:range=pc:format=yuv420p`
		// A photo is one frame, and seeking in it finds nothing.
		await ffmpeg(['-v', 'error', ...DECODE, ...(source.hdr ? ['-hwaccel_output_format', 'videotoolbox_vld'] : []), ...(source.seconds < 0.1 ? [] : ['-ss', String(start)]), '-t', String((frames / fps) * pace + 0.2), '-i', file, '-an', '-vf', `${flat}setpts=PTS/${pace},fps=${fps},${colors}`, '-frames:v', String(frames), '-strict', 'unofficial', '-color_range', 'pc', '-q:v', '2', '-y', join(draft, '%05d.jpg')])
	})
	const made = readdirSync(plain).length
	if (made <= skip) raise(`${basename(file)} has nothing at ${from} s`)
	if (!cutout) return { folder: key, skip, count: made, kind: 'jpg', width: size[0], height: size[1] }
	const folder = `${key}-cutout`
	await once('frames', folder, async (draft) => {
		const { empty } = (await senses(['cutout', plain, draft])) ?? raise('data-cutout needs a Mac with macOS 26')
		if (empty === made) raise(`${basename(file)}: no subject to cut out`)
	})
	return { folder, skip, count: made, kind: 'png', width: size[0], height: size[1] }
}

/**
 * Starts the server of one scene. Only this computer can reach it, and only with the address it hands out.
 * receive(path, bytes) gets what the page sends back: frames and the mixed sound.
 */
export async function serve(scene, receive = async () => {}, progress = () => {}) {
	const file = resolve(scene)
	if (!existsSync(file) || !statSync(file).isFile()) raise(`no scene ${scene}`)
	tidy()
	const folder = dirname(file)
	const secret = randomBytes(12).toString('hex')
	const folders = new Map()
	const recordings = new Set()
	/** A recording can live anywhere on the disk. The page's own files must be beside it. */
	const media = (source) => {
		const path = resolve(folder, decodeURIComponent(source))
		if (!existsSync(path)) raise(`no file ${source}`)
		recordings.add(realpathSync(path))
		return path
	}

	const routes = {
		'@length': async (query) => JSON.stringify((await probe(media(query.get('src')))).seconds),
		'@words': async (query) => {
			const source = media(query.get('src'))
			return JSON.stringify(source.endsWith('.json') ? wordTimes(source) : await words(source, query.get('language')))
		},
		'@sound': async (query) => {
			const source = media(query.get('src'))
			const [speed, tune] = ['speed', 'tune'].map((name) => Number(query.get(name)))
			if (!speed || !(await probe(source)).sound) return Buffer.alloc(0)
			const pitch = 2 ** (tune / 12)
			const filters = [tune ? `aresample=48000,asetrate=${48000 * pitch},aresample=48000` : '', speed === pitch ? '' : `atempo=${speed / pitch}`].filter(Boolean)
			const { stdout } = await ffmpeg(['-v', 'error', '-ss', query.get('from'), '-t', String(query.get('seconds') * speed), '-i', source, '-vn', ...(filters.length ? ['-af', filters.join()] : []), '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1'])
			return stdout
		},
		'@clips': async (query, body) => {
			const made = await each(JSON.parse(body), 3, ({ src, ...cut }) => clip(media(src), cut))
			for (const { folder: name } of made) folders.set(name, await once('frames', name, () => raise('the frames disappeared')))
			return JSON.stringify(made)
		},
		// Where the faces are in each recording at each time. Nothing where the system has no eyes for it.
		'@faces': async (query, body) => JSON.stringify(await each(JSON.parse(body), 2, async ({ src, at }) => {
			const seen = await faces(media(src), at)
			return seen && at.map((second) => seen.find(([when]) => when === second)?.[1] ?? [])
		})),
		'@frame': async (query, body, [name, picture]) => {
			const place = folders.get(name)
			return place && /^\d+\.(jpg|png)$/.test(picture) ? readFileSync(join(place, picture)) : raise('no such frame')
		},
	}

	const server = createServer(async (request, response) => {
		const url = new URL(request.url, 'http://localhost')
		const [, key, ...path] = decodeURIComponent(url.pathname).split('/')
		try {
			// The page asks for footage and sound by name. What the browser fetches for a tag is not needed.
			if (/^(video|audio)$/.test(request.headers['sec-fetch-dest']) || url.pathname === '/favicon.ico') {
				response.writeHead(204).end()
				return
			}
			if (key !== secret) throw new Problem('not here')
			const parts = []
			for await (const part of request) parts.push(part)
			const body = Buffer.concat(parts)
			const [name, ...rest] = path
			if (name.startsWith('@')) {
				progress()
				if (name === '@progress') return response.end()
				// Native helpers have their own timeout. A first Swift build can outlast the page's shorter clock.
				const waiting = ['@clips', '@faces', '@words', '@sound'].includes(name) && setInterval(progress, 15_000)
				try {
					response.end(routes[name] ? await routes[name](url.searchParams, body, rest) : await receive(path.join('/'), body))
				} finally {
					if (waiting) clearInterval(waiting)
				}
				return
			}
			let wanted = resolve(folder, path.join('/'))
			if (!wanted.startsWith(folder + sep)) throw new Problem('outside the folder of the scene')
			if (!existsSync(wanted) && ['stage.js', 'solid.js', 'glass.js', 'guion.mjs'].includes(path.join('/'))) wanted = join(ASSETS, path.join('/'))
			if (!existsSync(wanted)) {
				response.statusCode = 404
				response.end()
				return
			}
			response.setHeader('content-type', TYPES[extname(wanted).toLowerCase()] ?? 'application/octet-stream')
			response.end(readFileSync(wanted))
		} catch (error) {
			response.statusCode = error instanceof Problem ? 422 : 500
			response.end(error.message)
		}
	})
	await new Promise((done) => server.listen(0, '127.0.0.1', done))
	return { address: `http://127.0.0.1:${server.address().port}/${secret}/${encodeURIComponent(basename(file))}`, recordings, close: () => server.close().closeAllConnections() }
}

/** Opens a scene with its camera ready, after a script of ours if there is one. Returns its plan and a way to ask the page. */
export async function studio(scene, receive, first) {
	const notes = new Set()
	let page
	const server = await serve(scene, receive, () => page?.progress())
	try {
		page = await openPage(`${server.address}?render`, { width: 1280, height: 720, first, onMessage: (note) => notes.add(note) })
		if (!(await page.evaluate('Boolean(window.stage)'))) raise('the scene does not load stage.js. Add <script src="stage.js"></script> before <main>')
		const plan = await page.evaluate('stage.studio.open()', { label: 'preparing the scene and media' })
		for (const problem of plan.problems) notes.add(problem)
		const close = async () => {
			await page.close()
			server.close()
		}
		return { ...plan, evaluate: page.evaluate, notes, recordings: server.recordings, close }
	} catch (error) {
		await page?.close()
		server.close()
		if (notes.size && error instanceof Problem) error.message += `\n${[...notes].map((note) => `- ${note}`).join('\n')}`
		throw error
	}
}
