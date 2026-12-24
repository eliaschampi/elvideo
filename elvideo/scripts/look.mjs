#!/usr/bin/env node
// elvideo look: what a viewer would notice, in numbers and on one picture.
// Usage: node look.mjs <scene.html | film.mp4> [--at 1.2,3.4 [--part 0,420,1080,860]] [--from 2] [--to 3] [--language es]
// A scene is measured before it is rendered: size, time and contrast of its texts, covered faces, the parts apps cover, stillness.
// A film is measured as a file: format, loudness, shots, silence and the words a machine hears in it.
// --at only photographs those moments, large. Scenes also take beat and word cues like turn.no:2+.1. --part keeps one piece of them (left, top, width, height) at its real size, for edges and textures.
// Needs what render.mjs needs. Exit 0 after looking, 2 when it cannot. Leads do not fail: each one needs an answer, not always a change.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { DECODE, digest, each, probe, Problem, raise, run, tool, words } from './lib/machine.mjs'
import { sheet, strip } from './lib/sheet.mjs'
import { line, phrases } from './lib/speech.mjs'
import { studio } from './lib/studio.mjs'
import { report } from './lib/report.mjs'

const RATE = 6 // looks per second at how much moves
const QUESTIONS = `Cold read, on mute:
What do you see happening before the first cut?
Which image changes the meaning? What evidence remains at the end?
Could another subject use the same action?
Check every label and caption for clipping, contrast, spelling and time to read.`

/** How loud each moment is, for the drawing, and the quiet stretches. Takes samples from -1 to 1 of one channel. */
function hear(samples, rate, from) {
	const size = Math.round(rate / 20)
	const windows = Array.from({ length: Math.floor(samples.length / size) }, (_, index) => {
		let sum = 0
		for (let place = index * size; place < (index + 1) * size; place++) sum += samples[place] ** 2
		return Math.sqrt(sum / size)
	})
	// Quiet means 40 dB under the loudest moment, because a scene is measured before its loudness is set.
	const floor = Math.max(0.0002, 0.01 * windows.reduce((most, value) => Math.max(most, value), 0))
	const quiet = []
	let since = 0
	for (let index = 0; index <= windows.length; index++) {
		if (index < windows.length && windows[index] < floor) continue
		if (index - since >= 14) quiet.push([from + since / 20, from + index / 20])
		since = index + 1
	}
	const bars = Math.min(400, windows.length)
	const levels = Array.from({ length: bars }, (_, index) => Math.max(...windows.slice(Math.floor((index * windows.length) / bars), Math.floor(((index + 1) * windows.length) / bars))))
	return { levels, quiet }
}

/** How much changes between looks, and what follows from it: an empty opening, stretches where nothing moves, an end that meets the beginning. */
function watch(glances, dots, step, from) {
	const looks = Array.from({ length: Math.floor(glances.length / dots) }, (_, index) => glances.subarray(index * dots, (index + 1) * dots))
	const gap = (one, two) => one.reduce((sum, value, index) => sum + Math.abs(value - two[index]), 0) / dots
	const motion = looks.map((look, index) => (index ? gap(look, looks[index - 1]) : 0))
	const leads = []
	const mean = looks[0].reduce((sum, value) => sum + value, 0) / dots
	if (from === 0 && gap(looks[0], new Float32Array(dots).fill(mean)) < 4) leads.push([0, 'the first frame is almost empty, and it is the picture people see before anything moves'])
	let since = 0
	for (let index = 1; index <= motion.length; index++) {
		if (index < motion.length && motion[index] < 0.25) continue
		if ((index - 1 - since) * step >= 1.5) leads.push([from + since * step, `nothing moves for ${((index - 1 - since) * step).toFixed(1)} s`])
		since = index
	}
	return { motion, leads, loops: gap(looks[0], looks.at(-1)) < 6 }
}

const shots = (cuts, seconds, name = 'shot') => {
	const edges = [0, ...cuts.filter((cut) => cut > 0.1 && cut < seconds - 0.1), seconds]
	const lengths = edges.slice(1).map((edge, index) => edge - edges[index])
	const sorted = [...lengths].sort((one, two) => one - two)
	return `${lengths.length} ${name}${lengths.length === 1 ? '' : 's'}: ${lengths.map((length) => length.toFixed(1)).join(' ')}${lengths.length > 2 ? ` (middle ${sorted[sorted.length >> 1].toFixed(1)}, longest ${sorted.at(-1).toFixed(1)})` : ''}`
}
const tileSize = (width, height, count, brief, part) => {
	if (part) [, , width, height] = part
	const columns = part ? Math.max(1, Math.min(count, Math.floor(1200 / width))) : count === 1 ? 1 : count <= 4 ? count : height > width ? (brief ? 5 : 6) : 4
	const room = brief && count > 4 ? Math.sqrt((440_000 * width) / (height * count)) : 420 // an agent pays a picture by its area
	const wide = Math.floor(Math.min(part ? width : count === 1 ? 620 : room, (1200 - (columns - 1) * 4) / columns))
	return { columns, wide, high: Math.round((wide * height) / width) }
}
/** The moments where most changes, away from those already chosen: transitions break there. */
const busiest = (motion, step, from, taken, count) => {
	const picked = []
	for (const index of [...motion.keys()].sort((one, two) => motion[two] - motion[one])) {
		const time = from + (index - 0.5) * step
		if (picked.length === count || motion[index] < 0.5) break
		if ([...taken, ...picked].every((other) => Math.abs(other - time) >= 0.18)) picked.push(time)
	}
	return [...taken, ...picked].sort((one, two) => one - two)
}
const spread = (from, to, count, fps) => Array.from({ length: count }, (_, index) => from + ((to - from - 1 / fps) * index) / (count - 1))

async function lookAtScene(scene, options, work) {
	const pieces = new Map()
	const set = await studio(scene, async (path, bytes) => void pieces.set(path, bytes) ?? '')
	try {
		const { width, height, fps, seconds, frames, cuts, notes, evaluate } = set
		const cues = new Map()
		if (options.names.length) {
			const starts = await evaluate(`${JSON.stringify(options.names)}.map(name => stage.at(name))`)
			options.names.forEach((name, index) => {
				const time = starts[index]
				if (!Number.isFinite(time) || time < 0 || time >= seconds) raise(`cue ${name} is outside the scene or has an invalid offset`)
				cues.set(name, time)
			})
		}
		const { from, to, times, more } = options.moments(seconds, fps, height > width, cues)
		const [first, last] = [Math.round(from * fps), Math.round(to * fps)]
		if (last <= first) raise('choose at least one frame')
		const glance = height > width ? [36, 64] : [64, 36]
		const frameAt = time => Math.min(frames - 1, Math.round(time * fps))
		await evaluate(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'lib/inspect.js'), 'utf8'))
		const photograph = async (moments) => {
			const part = options.part(width, height)
			const { columns, wide, high } = tileSize(width, height, moments.length, more, part)
			await evaluate(`photograph(${JSON.stringify([moments.map(frameAt), [wide, high], part]).slice(1, -1)})`, { label: 'taking pictures' })
			const files = moments.map((time, index) => {
				const file = join(work, `${index}.jpg`)
				writeFileSync(file, pieces.get(`@tile/${index}`))
				return { file, label: `${(frameAt(time) / fps).toFixed(2)} s` }
			})
			return { files, columns, wide }
		}
		const facts = (state) => [
			`${seconds.toFixed(2)} s, ${width}x${height}, ${fps} fps, ${state}not rendered yet`,
			shots(cuts, seconds, 'section'),
			...(cues.size ? [`Full export: --at ${times.map(time => Number((frameAt(time) / fps).toFixed(6))).join(',')}`] : []),
			...Array.from(cues, ([name, time]) => `${name} = ${time.toFixed(2)} s`),
		]
		if (options.close) return { facts: facts(''), ...(await photograph(times)), leads: [...notes].map((note) => [undefined, note]), blockers: [...notes] }
		const seen = await evaluate(`inspect(${JSON.stringify({ width, height, fps, frames, first, last, glance })})`, { label: 'checking the picture' })
		const { motion, leads, loops } = watch(pieces.get('@glances'), glance[0] * glance[1], seen.step, from)
		const pictures = await photograph(busiest(motion, seen.step, from, times, more))
		const { sound, problems } = await evaluate('stage.studio.sound()', { label: 'checking sound' })
		for (const problem of problems) notes.add(problem)
		let heard = { levels: [], quiet: [] }
		if (sound) {
			const wav = pieces.get('@mix')
			const both = new Float32Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length))
			heard = hear(Float32Array.from({ length: (to - from) * 48000 }, (_, index) => both[(index + Math.round(from * 48000)) * 2] ?? 0), 48000, from)
		}
		return {
			facts: facts(sound ? '' : 'silent, '),
			blockers: [...notes],
			leads: [...[...notes].map((note) => [undefined, note]), ...(set.doubts ?? []), ...leads, ...seen.leads],
			quiet: heard.quiet,
			loops: loops || seen.closes,
			closes: seen.closes,
			...pictures,
			drawing: { seconds: to - from, from, motion, step: seen.step, levels: heard.levels, cuts: cuts.filter((cut) => cut > from && cut < to), texts: seen.texts },
		}
	} finally {
		await set.close()
	}
}

async function lookAtFilm(film, options, work) {
	const info = await probe(film)
	if (!info.width) raise(`${basename(film)} has no picture`)
	const { from, to, times, more } = options.moments(info.seconds, info.rate, info.height > info.width)
	const [across, down] = info.height > info.width ? [36, 64] : [64, 36]
	const photograph = async (moments) => {
		const part = options.part(info.width, info.height)
		const { columns, wide, high } = tileSize(info.width, info.height, moments.length, more, part)
		const crop = part ? `crop=${part[2]}:${part[3]}:${part[0]}:${part[1]},` : ''
		const files = await each(moments, 4, async (time, index) => {
			const file = join(work, `${index}.jpg`)
			await run(tool('ffmpeg'), ['-v', 'error', ...DECODE, '-ss', String(Math.max(0, time - 0.5 / info.rate)), '-i', film, '-frames:v', '1', '-vf', `${crop}scale=${wide}:${high}:flags=area:out_color_matrix=bt601:out_range=pc`, '-q:v', '3', '-y', file])
			return { file, label: `${time.toFixed(2)} s` }
		})
		return { files, columns, wide }
	}
	const format = `${info.seconds.toFixed(2)} s, ${info.width}x${info.height}, ${Number(info.rate.toFixed(2))} fps, ${info.codec}, ${(statSync(film).size / 1e6).toFixed(1)} MB`
	if (options.close) return { facts: [format], ...(await photograph(times)), leads: [] }
	const only = ['-ss', String(from), '-t', String(to - from)]
	const [watched, listened, spoken] = await Promise.all([
		run(tool('ffmpeg'), ['-hide_banner', ...DECODE, ...only, '-i', film, '-filter_complex', `[0:v]split[one][two];[one]scale=320:-2,scdet=threshold=10,blackdetect=d=0.15:pix_th=0.08[shots];[two]fps=${RATE},scale=${across}:${down}:flags=area,format=gray[glances]`, '-map', '[shots]', '-f', 'null', '-', '-map', '[glances]', '-f', 'rawvideo', 'pipe:1']),
		info.sound ? run(tool('ffmpeg'), ['-hide_banner', ...only, '-i', film, '-af', 'ebur128=peak=true,aresample=16000', '-ac', '1', '-f', 'f32le', 'pipe:1']) : null,
		info.sound && options.speech ? words(film, options.language).catch((error) => (error instanceof Problem ? null : raise(error.stack))) : null,
	])
	const { motion, leads, loops } = watch(watched.stdout, across * down, 1 / RATE, from)
	// Consecutive detections within one wipe describe a single boundary.
	const cuts = [...watched.stderr.matchAll(/lavfi\.scd\.time: ?([\d.]+)/g)].map(([, time]) => from + Number(time))
		.filter((time, index, all) => !index || time - all[index - 1] > 0.1)
	for (const [, start, length] of watched.stderr.matchAll(/black_start:([\d.]+) black_end:[\d.]+ black_duration:([\d.]+)/g)) leads.push([from + Number(start), `black for ${Number(length).toFixed(1)} s`])
	let heard = { levels: [], quiet: [] }
	let loudness = 'silent'
	if (listened) {
		heard = hear(new Float32Array(listened.stdout.buffer.slice(listened.stdout.byteOffset, listened.stdout.byteOffset + listened.stdout.length)), 16000, from)
		const [level, peak] = [/I:\s+(-?[\d.]+|-inf) LUFS(?![\s\S]*I:)/, /Peak:\s+(-?[\d.]+|-inf) dBFS(?![\s\S]*Peak:)/].map((pattern) => Number(listened.stderr.match(pattern)?.[1].replace('-inf', '-70')))
		loudness = `sound ${level.toFixed(1)} LUFS, peak ${peak.toFixed(1)} dB`
		if (level <= -69) loudness = 'silent'
		else if (level < -16.5 || level > -12.5) leads.push([undefined, `loudness is ${level.toFixed(1)} LUFS. Phones expect about -14`])
		if (peak > -0.8) leads.push([undefined, `peaks reach ${peak.toFixed(1)} dB and will crackle after the app compresses them again. Stay under -1`])
	}
	return {
		facts: [
			`${format}, ${loudness}`,
			`Estimated: ${shots(cuts.map(time => time - from), to - from)}`,
			...(spoken?.length ? ['A machine hears:', ...phrases(spoken.filter(([start, end]) => end > from && start < to)).map((phrase) => `  ${line(phrase)}`)] : info.sound && !spoken ? [options.speech ? 'Speech unavailable' : 'Speech check skipped'] : []),
		],
		leads,
		quiet: heard.quiet,
		loops,
		...(await photograph(busiest(motion, 1 / RATE, from, times, more))),
		drawing: { seconds: to - from, from, motion, step: 1 / RATE, levels: heard.levels, cuts, texts: [] },
	}
}

const work = mkdtempSync(join(tmpdir(), 'elvideo-look-'))
try {
	const { values, positionals: [subject] } = parseArgs({ allowPositionals: true, options: { brief: { type: 'boolean' }, 'no-speech': { type: 'boolean' }, at: { type: 'string', multiple: true }, part: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, language: { type: 'string', default: 'es' } } })
	const at = values.at?.flatMap(group => group.split(',').map(value => value.trim()))
	if (at?.some(value => !value)) raise('--at needs seconds or a scene cue')
	const names = at?.filter(value => !Number.isFinite(Number(value))) ?? []
	if (!subject) raise('usage: node look.mjs <scene.html | film.mp4> [--at 1.2,3.4 or scene cues like turn.no:2] [--part left,top,width,height] [--from 2] [--to 3]')
	const number = (text) => (Number.isFinite(Number(text)) ? Number(text) : raise(`${text} is not a number of seconds`))
	const moments = (seconds, fps, tall, cues) => {
		const [from, to] = [number(values.from ?? 0), Math.min(seconds, number(values.to ?? seconds))]
		if (from < 0 || !(from < to)) raise(`nothing between ${from} and ${to} s. It lasts ${seconds.toFixed(2)} s`)
		const even = values.brief ? (tall ? 5 : 4) : 12
		const times = at ? at.map(value => cues?.get(value) ?? number(value)) : spread(from, to, Math.max(2, Math.min(even, Math.round((to - from) * fps))), fps)
		return { from, to, times: times.map((time) => Math.max(0, Math.min(time, seconds - 1 / fps))), more: values.brief && !at ? even : 0 }
	}
	const close = at !== undefined
	if (values.part && !close) raise('--part needs the moments: --at 1.2')
	const part = (wide, high) => {
		if (!values.part) return undefined
		const [left, top, width, height, ...extra] = values.part.split(',').map(number)
		if (extra.length) raise('--part needs four numbers')
		if (!(left >= 0 && top >= 0 && width >= 2 && height >= 2 && left + width <= wide && top + height <= high)) raise(`--part ${values.part} is not left,top,width,height inside ${wide}x${high}`)
		return [left, top, width, height]
	}
	const { facts, leads, blockers = [], quiet = [], loops, closes, files, columns, wide, drawing } = await (/\.html?$/i.test(subject) ? lookAtScene : lookAtFilm)(subject, { moments, names, part, close, language: values.language, speech: !values['no-speech'] }, work)
	const folder = join(tmpdir(), 'elvideo-look', digest(dirname(resolve(subject))).slice(0, 6)) // two projects can both have a scene.html
	mkdirSync(folder, { recursive: true })
	const key = names.length || at?.join('-').length > 96 ? digest(at) : at?.join('-')
	const target = join(folder, `${basename(subject).replace(/\W+/g, '-')}${close ? `-at-${key}` : ''}${values.part ? `-part-${values.part.replace(/,/g, '-')}` : ''}.jpg`)
	const width = columns * wide + (columns - 1) * 4
	await sheet(target, files, { columns, wide, below: close ? '' : strip(drawing, width) })
	for (const [start, end] of quiet) if (end - start < drawing.seconds) leads.push([start, `silence for ${(end - start).toFixed(1)} s`])
	leads.sort(([one = -1], [two = -1]) => one - two)
	// Twelve equal cars give one lead, not twelve.
	const told = new Map()
	for (const [time, text] of leads) told.set(text, { time: told.get(text)?.time ?? time, times: (told.get(text)?.times ?? 0) + 1 })
	const describe = ([text, { time, times }]) => `- ${time === undefined ? '' : `${time.toFixed(1)} s  `}${text}${times > 1 ? ` (${times} times)` : ''}`
	const loop = closes ? ['The loop closes: the last frame leads into the first'] : loops ? ['Opening and closing pictures are similar'] : []
	const picture = `Picture: ${target}`
	const full = [subject, ...facts, ...loop, ...(told.size ? ['Leads, each one needs an answer:', ...[...told].map(describe)] : close ? [] : ['No leads']), picture, ...(close ? [] : ['Its strip shows, from the top: texts, movement, sound. White lines are cuts.', QUESTIONS])].join('\n')
	const important = [facts[0], ...blockers.map(text => `Blocked: ${text}`)]
	const summary = [...[...told].filter(([text]) => !blockers.includes(text)).map(describe), ...loop, ...facts.slice(1)]
	report(full, { brief: values.brief, important, summary, pictures: [picture] })
} catch (error) {
	console.error(`look: ${error instanceof Problem || error.code?.startsWith('ERR_PARSE_ARGS') ? error.message : error.stack}`)
	process.exitCode = 2
} finally {
	rmSync(work, { recursive: true, force: true })
}
