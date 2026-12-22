// Shared by the tests: small recordings with known colors and beeps, and rulers for finished films.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after } from 'node:test'
import { run, tool } from '../elvideo/scripts/lib/machine.mjs'

const SCRIPTS = fileURLToPath(new URL('../elvideo/scripts/', import.meta.url))
export const folder = mkdtempSync(join(tmpdir(), 'elvideo-test-'))
after(() => rmSync(folder, { recursive: true, force: true }))

/** Runs a script of the skill the way a person does. */
export function skill(script, ...args) {
	return new Promise((done, failed) => {
		const child = spawn(process.execPath, [join(SCRIPTS, script), ...args], { cwd: folder })
		const said = { stdout: '', stderr: '' }
		for (const name of ['stdout', 'stderr']) child[name].setEncoding('utf8').on('data', (text) => (said[name] += text))
		child.on('error', failed)
		child.on('close', (status) => done({ status, ...said }))
	})
}

/** Renders a scene and answers with the film. */
export async function film(path, ...options) {
	const target = path.replace('.html', '-film.mp4')
	const { status, stderr } = await skill('render.mjs', path, target, ...options)
	assert.equal(status, 0, stderr)
	return target
}

export function scene(name, body, head = '') {
	const path = join(folder, `${name}.html`)
	writeFileSync(path, `<!doctype html><html lang="es"><meta charset="utf-8"><script src="stage.js"></script>${head}${body}</html>`)
	return path
}

/** Records a clip from ffmpeg's own sources, tagged as cameras tag theirs. */
export async function record(name, picture, sound) {
	const path = join(folder, name)
	const tags = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
	await run(tool('ffmpeg'), ['-v', 'error', '-f', 'lavfi', '-i', picture, ...(sound ? ['-f', 'lavfi', '-i', sound] : []), '-vf', 'format=gbrp,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-crf', '8', ...tags, '-c:a', 'aac', '-b:a', '192k', '-shortest', '-y', path])
	return path
}

/** The mean color of a patch of a film at one frame, decoded as players decode it. */
export async function patch(film, frame, [x, y, width, height]) {
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', film, '-vf', `select=eq(n\\,${frame}),scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int,format=rgb24,crop=${width}:${height}:${x}:${y},scale=1:1:flags=area`, '-frames:v', '1', '-f', 'rawvideo', 'pipe:1'])
	return [...stdout]
}

/** Brightness of the pixels of one row of a frame, 0 to 255. */
export async function row(film, frame, line) {
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', film, '-vf', `select=eq(n\\,${frame}),scale=in_range=tv:out_range=pc,format=gray,crop=iw:1:0:${line}`, '-frames:v', '1', '-f', 'rawvideo', 'pipe:1'])
	return [...stdout]
}

/** Brightness of every frame, 0 to 255. */
export async function brightness(film) {
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', film, '-vf', 'scale=1:1:flags=area,format=gray', '-f', 'rawvideo', 'pipe:1'])
	return [...stdout]
}

/** Seconds at which a film starts to sound after at least a fifth of a second of quiet. */
export async function onsets(film, threshold = 0.05) {
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', film, '-ac', '1', '-ar', '48000', '-f', 'f32le', 'pipe:1'])
	const samples = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length))
	const found = []
	let quiet = Infinity
	samples.forEach((value, index) => {
		if (Math.abs(value) < threshold) return void quiet++
		if (quiet > 9600) found.push(index / 48000)
		quiet = 0
	})
	return found
}

/** Integrated loudness in LUFS and true peak in dB. */
export async function loudness(film) {
	const { stderr } = await run(tool('ffmpeg'), ['-hide_banner', '-i', film, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
	return [/I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:)/, /Peak:\s+(-?[\d.]+) dBFS(?![\s\S]*Peak:)/].map((pattern) => Number(stderr.match(pattern)[1]))
}

/** Strength in dB of one stretch of a film, all of it or only what sounds near a frequency. */
export async function strength(film, from, to, frequency) {
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', film, '-af', `${frequency ? `bandpass=f=${frequency}:width_type=h:w=60,bandpass=f=${frequency}:width_type=h:w=60,` : ''}atrim=${from}:${to}`, '-ac', '1', '-f', 'f32le', 'pipe:1'])
	const samples = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length))
	return 10 * Math.log10(samples.reduce((sum, value) => sum + value ** 2, 0) / samples.length)
}

export async function fingerprint(film, stream) {
	const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', '-i', film, '-map', `0:${stream}`, '-f', 'md5', 'pipe:1'])
	return stdout.toString().trim()
}
