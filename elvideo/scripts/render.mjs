#!/usr/bin/env node
// elvideo render: turns a scene into a film.
// Usage: node render.mjs <scene.html> [film.mp4] [--draft] [--from 3] [--to 6]
//        node render.mjs <scene.html> --play     opens the scene in your browser, with sound, until you stop it
// Needs Node 22, ffmpeg and a Chromium browser (EL_FFMPEG and EL_BROWSER for unusual places).
// --draft skips motion blur and halves the size. Exit 0 with a film, 2 without one.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { browser, Problem, raise, run, tool } from './lib/machine.mjs'
import { serve, studio } from './lib/studio.mjs'

const LOUDNESS = -14 // LUFS. Phones play it without turning it down.
const PEAK = 0.79 // -2 dB, so the peaks AAC adds stay under -1 dBTP

/** Reads the loudness of the mix and answers with the filter that brings it to the target without breaking the peaks. */
async function level(sound) {
	const { stderr } = await run(tool('ffmpeg'), ['-hide_banner', '-i', sound, '-af', 'ebur128', '-f', 'null', '-'])
	const loudness = Number(stderr.match(/I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:)/)?.[1] ?? -70)
	const gain = loudness < -60 ? 0 : Math.min(30, LOUDNESS - loudness)
	return `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=${PEAK}:level=false:attack=2:release=60,aresample=48000`
}

async function play(scene) {
	const { address } = await serve(scene)
	const program = browser() ?? raise('no Chromium browser found. Install one or set EL_BROWSER')
	const app = program.match(/^(.*\.app)\//)?.[1]
	const [command, ...args] = app ? ['open', '-a', app, address] : [program, address]
	spawn(command, args, { stdio: 'ignore', detached: true }).unref()
	console.log(`Playing ${address}\nSpace plays and stops, arrows step one frame, shift and arrows ten. Reload after a change.`)
}

async function film(scene, target, { draft, from, to }) {
	const began = performance.now()
	const work = mkdtempSync(join(tmpdir(), 'elvideo-film-'))
	const sound = join(work, 'mix.wav')
	const waiting = new Map()
	let encoder
	let next = 0
	let writing = Promise.resolve()
	/** Frames can arrive out of order. Each answer waits until its frame is written, which keeps the page from running ahead. */
	const receive = (path, bytes) => {
		if (path === '@mix') return void writeFileSync(sound, bytes)
		const written = new Promise((done, failed) => waiting.set(Number(path.split('/')[1]), { bytes, done, failed }))
		writing = writing.then(async () => {
			for (; waiting.has(next); next++) {
				const { bytes: frame, done, failed } = waiting.get(next)
				waiting.delete(next)
				if (encoder.exitCode !== null) {
					failed(new Problem('ffmpeg stopped'))
					continue
				}
				if (!encoder.stdin.write(frame)) await Promise.race([new Promise((ready) => encoder.stdin.once('drain', ready)), encoder.ended])
				done()
			}
		})
		return written.then(() => '')
	}

	let set
	try {
		set = await studio(scene, receive)
		const { width, height, fps, frames, evaluate, notes, recordings } = set
		if (existsSync(target) && recordings.has(realpathSync(target))) raise(`${target} is a recording of this film. Write to another name`)
		if (notes.size) raise(`fix the scene first:\n${[...notes].map((note) => `- ${note}`).join('\n')}`)
		const first = Math.round((from ?? 0) * fps)
		const last = Math.min(frames, to === undefined ? frames : Math.round(to * fps))
		if (!(first < last)) raise(`nothing between ${from ?? 0} and ${to} s. The film lasts ${set.seconds} s`)
		const mixed = await evaluate('stage.studio.sound()')
		if (mixed.problems.length) raise(`fix the sound first:\n${mixed.problems.map((note) => `- ${note}`).join('\n')}`)

		const draftFile = join(work, 'film.mp4')
		const audio = mixed.sound ? ['-ss', String(first / fps), '-i', sound] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']
		const picture = draft ? ['-vf', 'scale=iw/2:-2', '-preset', 'veryfast', '-crf', '25'] : ['-preset', 'medium', '-crf', '18', '-maxrate', '20M', '-bufsize', '40M']
		encoder = spawn(tool('ffmpeg'), [
			'-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'nv12', '-s', `${width}x${height}`, '-r', String(fps), '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-i', 'pipe:0', ...audio,
			'-map', '0:v', '-map', '1:a', '-c:v', 'libx264', ...picture, '-pix_fmt', 'yuv420p', '-g', String(fps * 2), '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
			...(mixed.sound ? ['-af', await level(sound)] : []), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String((last - first) / fps), '-movflags', '+faststart', '-y', draftFile,
		], { stdio: ['pipe', 'ignore', 'pipe'] })
		let complaint = ''
		encoder.stderr.on('data', (chunk) => (complaint += chunk))
		encoder.stdin.on('error', () => {})
		encoder.ended = new Promise((done) => encoder.on('close', done))
		await evaluate(`stage.studio.roll(${first}, ${last}, ${!draft})`).catch((error) => raise(complaint.trim() || error.message))
		encoder.stdin.end()
		if ((await encoder.ended) !== 0) raise(`ffmpeg failed: ${complaint.trim()}`)
		copyFileSync(draftFile, target)
		const size = statSync(target).size / 1e6
		console.log(`${target}\n${((last - first) / fps).toFixed(2)} s, ${draft ? `${width / 2}x${height / 2} draft` : `${width}x${height}`}, ${fps} fps, ${size.toFixed(1)} MB, ${mixed.sound ? 'with sound' : 'silent'}. Made in ${((performance.now() - began) / 1000).toFixed(0)} s.`)
	} finally {
		await set?.close()
		encoder?.kill()
		rmSync(work, { recursive: true, force: true })
	}
}

try {
	const { values, positionals: [scene, target] } = parseArgs({ allowPositionals: true, options: { draft: { type: 'boolean' }, play: { type: 'boolean' }, from: { type: 'string' }, to: { type: 'string' } } })
	if (!scene) raise('usage: node render.mjs <scene.html> [film.mp4] [--draft] [--from 3] [--to 6] | --play')
	const time = (text) => (text === undefined ? undefined : Number.isFinite(Number(text)) ? Number(text) : raise(`${text} is not a number of seconds`))
	if (values.play) await play(scene)
	else await film(scene, resolve(target ?? scene.replace(/\.html?$/, '') + (values.draft ? '-draft.mp4' : '.mp4')), { draft: values.draft, from: time(values.from), to: time(values.to) })
} catch (error) {
	console.error(`render: ${error instanceof Problem || error.code?.startsWith('ERR_PARSE_ARGS') ? error.message : error.stack}`)
	process.exit(2)
}
