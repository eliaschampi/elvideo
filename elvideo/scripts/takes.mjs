#!/usr/bin/env node
// elvideo takes: reads recordings so that nobody has to watch them.
// Usage: node takes.mjs <file or folder> [...] [--language es] [--no-speech]
//        node takes.mjs <file> --from 46 --to 63     every word with the second it starts, and [where it ends] before a pause
// Speech comes out as phrases with cut points for data-in and data-out. Pictures come out as one sheet with their times.
// ~word~ marks what the machine was not sure of, often a name or a price. + marks a phrase with no pause before it: a cut there is heard.
// Speech needs a Mac with macOS 26.
// Exit 0 with a list, 2 without one. What it learned is kept, so a second run is quick.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { DECODE, digest, each, faces, identity, listen, once, probe, Problem, raise, run, tool, words } from './lib/machine.mjs'
import { sheet } from './lib/sheet.mjs'
import { report } from './lib/report.mjs'
import { line, phrases } from './lib/speech.mjs'

const MEDIA = /^[^.].*\.(mp4|mov|m4v|mkv|webm|avi|mts|mp3|wav|m4a|aac|flac|ogg|opus|aiff?)$/i
const TILES = 36 // on one sheet

/** Small pictures of the whole recording, one per keyframe, and how blurred each one is. */
async function moments(file) {
	const folder = await once('moments', digest(identity(file)), async (draft) => {
		const { stdout } = await run(tool('ffmpeg'), ['-v', 'error', ...DECODE, '-skip_frame', 'nokey', '-i', file, '-an', '-vf', 'scale=360:-2:out_color_matrix=bt601:out_range=pc,blurdetect,metadata=print:key=lavfi.blur:file=-', '-fps_mode', 'passthrough', '-q:v', '4', '-y', join(draft, '%05d.jpg')])
		const list = [...stdout.toString().matchAll(/pts_time:([\d.]+)\s+lavfi\.blur=([\d.]+|nan)/g)].map(([, time, blur], index) => ({ time: Number(time), blur: Number(blur) || 99, picture: `${String(index + 1).padStart(5, '0')}.jpg` }))
		writeFileSync(join(draft, 'list.json'), JSON.stringify(list))
	})
	return JSON.parse(readFileSync(join(folder, 'list.json'), 'utf8')).map((moment) => ({ ...moment, picture: join(folder, moment.picture) }))
}

/** The sharpest picture of each equal part of the recording. */
function pick(list, count, seconds) {
	const parts = Array.from({ length: count }, (_, index) => list.filter(({ time }) => time >= (seconds * index) / count && time < (seconds * (index + 1)) / count))
	return parts.filter((part) => part.length).map((part) => part.reduce((best, moment) => (moment.blur < best.blur ? moment : best)))
}

/** Taps, clicks and other sudden sounds of a recording nobody speaks in. They are cut points and music. */
async function hits(file) {
	const samples = await listen(file, '-af', 'highpass=f=120')
	const power = Array.from({ length: Math.floor(samples.length / 160) }, (_, index) => samples.subarray(index * 160, index * 160 + 160).reduce((sum, value) => sum + value ** 2, 0) / 160)
	const found = []
	power.forEach((value, index) => {
		const before = power.slice(Math.max(0, index - 30), index).sort((one, two) => one - two)
		const usual = before[before.length >> 1] ?? 0
		if (value > 1e-4 && value > usual * 12 && index / 100 - (found.at(-1)?.time ?? -1) > 0.15) found.push({ time: index / 100, force: value / (usual + 1e-6) })
	})
	return found.sort((one, two) => two.force - one.force).slice(0, 6).map(({ time }) => time).sort((one, two) => one - two)
}

async function read(file, language) {
	const info = await probe(file)
	// Without a transcriber the pictures and the sounds still help.
	const [heard, seen] = await Promise.all([info.sound && language ? words(file, language).catch((error) => (error instanceof Problem ? null : raise(error.stack))) : [], info.width ? moments(file) : []])
	const speaks = heard?.filter(([, , , sure]) => sure > 0.4).length >= 4
	const looks = info.width ? Array.from({ length: 6 }, (_, index) => Number((((index + 0.5) * info.seconds) / 6).toFixed(2))) : []
	const [people, taps] = await Promise.all([looks.length ? faces(file, looks) : [], info.sound && !speaks ? hits(file) : []])
	const speech = !language ? 'speech skipped' : !heard ? 'speech unavailable' : 'no clear speech detected'
	return { file, info, speech, speaks, phrases: speaks ? phrases(heard) : [], seen, taps, people: people?.filter(([, boxes]) => boxes.length).length ?? 0 }
}

function describe({ file, info, speech, speaks, phrases: said, taps, people }, number) {
	const about = [`${info.seconds.toFixed(1)} s`, info.width && `${info.width}x${info.height}`, info.width && `${Math.round(info.rate)} fps`, info.hdr && 'HDR', people && `a face in ${people} of 6 looks`, !info.sound && 'silent', info.sound && !speaks && `${speech}${taps.length ? `, sounds at ${taps.map((time) => time.toFixed(2)).join(' ')}` : ''}`]
	return [`## ${number}. ${basename(file)}  ${about.filter(Boolean).join(', ')}`, ...said.map(line)].join('\n')
}

try {
	const { values, positionals } = parseArgs({ allowPositionals: true, options: { 'no-speech': { type: 'boolean' }, brief: { type: 'boolean' }, language: { type: 'string', default: 'es' }, from: { type: 'string' }, to: { type: 'string' } } })
	if (!positionals.length) raise('usage: node takes.mjs <file or folder> [...] [--language es] [--no-speech] | <file> --from 46 --to 63')
	const files = positionals.flatMap((path) => {
		const place = resolve(path)
		if (!statSync(place, { throwIfNoEntry: false })) raise(`no file ${path}`)
		return statSync(place).isDirectory() ? readdirSync(place).filter((name) => MEDIA.test(name)).sort().map((name) => join(place, name)) : [place]
	})
	if (!files.length) raise('no recordings there')
	if (values.from !== undefined || values.to !== undefined) {
		if (values['no-speech']) raise('--from and --to need speech')
		const [from, to] = [Number(values.from ?? 0), Number(values.to ?? Infinity)]
		const list = (await words(files[0], values.language)).filter(([start, end]) => end > from && start < to)
		console.log(list.map(([start, end, text], index) => `${start.toFixed(2)} ${text}${(list[index + 1]?.[0] ?? Infinity) - end > 0.08 ? ` [${end.toFixed(2)}]` : ''}`).join(' ') || 'nobody speaks there')
		process.exit()
	}
	const takes = await each(files, 3, (file) => read(file, values['no-speech'] ? null : values.language))
	const descriptions = takes.map((take, index) => describe(take, index + 1))

	const share = Math.max(1, Math.min(6, Math.floor(TILES / takes.length)))
	const pictures = takes.flatMap(({ seen, info, speaks }, index) => pick(seen, speaks ? Math.min(share, 3) : share, info.seconds).map(({ time, picture }) => ({ file: picture, label: `${index + 1} at ${time.toFixed(1)}` })))
	const folder = join(tmpdir(), 'elvideo-takes')
	mkdirSync(folder, { recursive: true })
	const sheets = []
	for (let start = 0; start < pictures.length; start += TILES) {
		const target = join(folder, `${digest(files)}-${sheets.length + 1}.jpg`)
		const some = pictures.slice(start, start + TILES)
		const columns = Math.min(12, Math.max(6, Math.ceil(Math.sqrt(some.length * 1.7))))
		await sheet(target, some, { columns, wide: Math.floor((1240 - (columns - 1) * 4) / columns) })
		sheets.push(target)
	}
	const picturesByFile = sheets.map((path) => `Pictures: ${path}`)
	const text = descriptions.join('\n\n') + (sheets.length ? `\n\n${picturesByFile.join('\n')}\nEach tile says recording and second.` : '')
	const rows = descriptions.map((description) => description.split('\n'))
	report(text, { brief: values.brief, summary: [...rows.map(([title]) => title), ...rows.flatMap(([, ...lines], index) => lines.map((line) => `${index + 1} | ${line}`))], pictures: picturesByFile })
} catch (error) {
	console.error(`takes: ${error instanceof Problem || error.code?.startsWith('ERR_PARSE_ARGS') ? error.message : error.stack}`)
	process.exitCode = 2
}
