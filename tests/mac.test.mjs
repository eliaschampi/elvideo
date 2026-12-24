// The parts that use Apple's own ears and eyes. They run on a Mac with macOS 26 and are skipped elsewhere.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { release } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { run, tool, words as transcribe } from '../elvideo/scripts/lib/machine.mjs'
import { folder, patch, record, scene, skill } from './kit.mjs'

const skip = (process.platform !== 'darwin' || Number(release().split('.')[0]) < 25) && 'needs macOS 26'
const render = async (name, body, ...options) => {
	const target = join(folder, `${name}.mp4`)
	const { status, stderr } = await skill('render.mjs', scene(name, body), target, ...options)
	assert.equal(status, 0, stderr)
	return target
}

test('HDR recordings keep the brightness the system gives them', { skip }, async () => {
	const levels = [0, 38, 75, 100]
	const bars = levels.map((level, index) => `color=black:s=640x180:r=30:d=1,format=yuv420p10le,lutyuv=y=${64 + 8.76 * level}:u=512:v=512[b${index}]`).join(';')
	await run(tool('ffmpeg'), ['-v', 'error', '-f', 'lavfi', '-i', `${bars};[b0][b1][b2][b3]vstack=4`, '-c:v', 'hevc_videotoolbox', '-profile:v', 'main10', '-pix_fmt', 'p010le', '-b:v', '8M', '-colorspace', 'bt2020nc', '-color_primaries', 'bt2020', '-color_trc', 'arib-std-b67', '-tag:v', 'hvc1', '-y', join(folder, 'hlg.mov')])
	const film = await render('hdr', '<main data-size="640x720" data-fps="30"><video src="hlg.mov" data-zoom="1"></video></main>')
	const seen = await Promise.all(levels.map(async (_, index) => (await patch(film, 10, [200, index * 180 + 50, 200, 80]))[1]))
	// 75 % of HLG is the white of a sheet of paper. macOS shows it at 191.
	assert.ok(seen[0] < 6 && Math.abs(seen[2] - 191) <= 5 && seen[3] > 245, seen.join())
})

test('a cutout keeps the subject and lets the page through', { skip }, async () => {
	const mug = 'M200 140H480L462 520Q460 548 430 548H250Q220 548 218 520Z'
	await render('thing', `<main data-size="720x720" data-fps="30"><section data-for=".4" style="background:#9fb6a8"><svg viewBox="0 0 720 720"><ellipse cx="345" cy="550" rx="230" ry="22" fill="#0004"/><path d="M470 210C590 200 590 420 460 410" fill="none" stroke="#c23b22" stroke-width="40"/><path d="${mug}" fill="#c23b22"/></svg></section></main>`)
	const film = await render('cutout', '<main data-size="720x720" data-fps="30" style="background:#0000ff"><video src="thing.mp4" data-cutout muted></video></main>')
	const [corner, body] = await Promise.all([[20, 20, 80, 80], [280, 300, 120, 120]].map((box) => patch(film, 5, box)))
	assert.ok(corner[2] > 240 && corner[0] < 15, `corner ${corner}`)
	assert.ok(body[0] > 170 && body[2] < 60, `body ${body}`)
})

test('takes read a recording as phrases', { skip }, async (context) => {
	const voice = spawnSync('say', ['-v', '?'], { encoding: 'utf8' }).stdout.match(/^(.*?)\s+es_/m)?.[1]
	if (!voice) return context.skip('no Spanish voice on this Mac')
	const sound = join(folder, 'said.aiff')
	await run('/usr/bin/say', ['-v', voice, '-o', sound, 'El gato empujó la taza blanca. [[slnc 1200]] La taza cayó al suelo de la cocina.'])
	await record('silent.mp4', 'testsrc=s=360x640:r=30:d=8')
	await run(tool('ffmpeg'), ['-v', 'error', '-i', join(folder, 'silent.mp4'), '-i', sound, '-c:v', 'copy', '-c:a', 'aac', '-y', join(folder, 'said.mp4')])
	const { status, stdout, stderr } = await skill('takes.mjs', 'said.mp4')
	assert.equal(status, 0, stderr)
	const phrases = [...stdout.matchAll(/^([\d.]+) ([\d.]+) ([ +])(.*)$/gm)].map(([, from, to, joined, text]) => ({ from: Number(from), to: Number(to), joined, text }))
	assert.equal(phrases.length, 2, stdout)
	assert.match(phrases[0].text, /empujó/i) // a synthetic voice is not always understood
	assert.match(phrases[1].text, /suelo|cocina/i)
	assert.ok(phrases[1].from - phrases[0].to > 0.7 && phrases[1].joined === ' ', stdout)
	assert.match(stdout, /Pictures: .*\.jpg/)
	const words = await skill('takes.mjs', 'said.mp4', '--from', String(phrases[1].from), '--to', '8')
	assert.match(words.stdout, /^[\d.]+ La /i)
	writeFileSync(join(folder, 'voice.txt'), 'El gato empujó la taza blanca.\nLa taza cayó al suelo de la cocina.')
	const review = await skill('voice.mjs', 'voice.txt', 'said.mp4', '--brief')
	assert.match(review.stdout, /local transcription/, review.stderr)
	assert.ok([0, 1].includes(review.status), review.stderr)
	// Use what the installed recognizer actually heard to exercise a matching export.
	const heard = await transcribe(join(folder, 'said.mp4'), 'es')
	writeFileSync(join(folder, 'heard.txt'), heard.map(word => word[2]).join(' '))
	const save = () => skill('voice.mjs', 'heard.txt', 'said.mp4', '--save-words', 'heard.json')
	assert.equal((await save()).status, 0)
	const path = join(folder, 'heard.json')
	const stored = readFileSync(path, 'utf8')
	assert.deepEqual(JSON.parse(stored).map(word => word[2]), heard.map(word => word[2]))
	assert.equal((await skill('voice.mjs', 'heard.txt', 'said.mp4', '--words', 'heard.json')).status, 0)
	assert.equal((await save()).status, 2)
	assert.equal(readFileSync(path, 'utf8'), stored)
	const start = await skill('start.mjs', 'voice.txt', '--voice', sound, '--size', '360x640')
	assert.equal(start.status, 0, start.stderr)
	const pass = await skill('render.mjs', 'voice.html', 'voice.mp4', '--draft')
	assert.equal(pass.status, 0, pass.stderr)
	const check = await skill('look.mjs', 'voice.mp4', '--brief')
	assert.equal(check.status, 0, check.stderr)
	assert.match(check.stdout, /suelo|cocina/i)
})
