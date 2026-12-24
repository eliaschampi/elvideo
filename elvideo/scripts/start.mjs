#!/usr/bin/env node
// Make an editable first pass. Preserve the script for the shared guion reader.
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { probe, raise, wordTimes } from './lib/machine.mjs'

// Left alone, every agent walks into the same film. The words of the guion choose a different corner for each one.
const DECK = [
	['larger than the frame', 'seen from right above', 'cut in half to show its inside', 'a tiny set with a wall and a floor', 'one camera move, no cuts', 'so close it becomes a landscape', 'the frame itself is the object'],
	['low sun, long shadow', 'lit from behind until it glows', 'one hard lamp in a dark room', 'window light on something wet', 'flat ink, no light at all', 'a light that travels and finds things'],
	['glazed and dripping', 'folded paper', 'inflated like a balloon', 'wax that melts', 'stitched cloth', 'clay with fingerprints', 'chrome', 'clear ice', 'painted wood'],
	['stop motion, two frames a pose', 'a long hold, then one blow', 'the end first, then how', 'everything falls once and piles up', 'it loops on its last gesture', 'slower and slower until it snaps'],
	['hot pink and bottle green', 'butter yellow and oxblood', 'lilac and tomato', 'lime and aubergine', 'mint and chocolate', 'peach and emerald', 'violet and egg yolk', 'magenta and saffron', 'sky blue and brick', 'cherry and turquoise', 'mustard and lavender'],
	['the object writes the word', 'letters of the same matter', 'letters take the hit', 'the word is a sign in the scene', 'one word larger than the frame', 'no words until the end'],
]
function deal(text) {
	let seed = 2166136261
	const next = (sign) => (seed = Math.imul(seed ^ sign, 16777619) >>> 0)
	for (const letter of text) next(letter.codePointAt())
	return DECK.map((cards, row) => cards[(next(row + 1) >>> 8) % cards.length])
}

const usage = 'usage: node start.mjs guion.txt [scene.html] [--voice take.wav] [--music bed.wav] [--words words.json] [--language es] [--size 1080x1920] [--fps 30]'
try {
	const { values, positionals } = parseArgs({ allowPositionals: true, options: {
		voice: { type: 'string' }, music: { type: 'string' }, words: { type: 'string' }, language: { type: 'string', default: 'es' },
		size: { type: 'string', default: '1080x1920' }, fps: { type: 'string', default: '30' }, help: { type: 'boolean' },
	} })
	if (values.help) { console.log(usage); process.exit() }
	const [input, output] = positionals
	if (!input || positionals.length > 2) raise(usage)
	const file = resolve(output ?? input.slice(0, input.length - extname(input).length) + '.html')
	if (!/\.html?$/i.test(file)) raise('give the scene a .html filename')
	const { voice, music, words, size, fps, language } = values
	if (words && !voice) raise('--words needs --voice')
	if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(language)) raise('use a language such as es or en-US')
	if (!/^\d+x\d+$/.test(size) || !size.split('x').every(n => n >= 128 && n <= 7680 && n % 4 === 0)) raise('use dimensions from 128 to 7680, both multiples of four, e.g. 1080x1920')
	if (!/^\d+$/.test(fps) || fps < 1 || fps > 120) raise('use 1 to 120 whole frames per second')
	const path = (name) => {
		if (!statSync(name, { throwIfNoEntry: false })?.isFile()) raise(`no file ${name}`)
		return encodeURI(relative(dirname(file), resolve(name))).replaceAll('&', '%26')
	}
	if (words && !words.endsWith('.json')) raise('--words needs a .json file')
	const tracks = []
	const labels = []
	for (const [role, source] of Object.entries({ voice, music })) {
		if (source === undefined) continue
		const src = path(source)
		const info = await probe(resolve(source))
		if (!info.sound) raise(`--${role} needs a file with audio`)
		if (role === 'voice') {
			if (words) wordTimes(words, info.seconds)
			tracks.push(`<audio data-voice src="${src}"${words ? ` data-words="${path(words)}"` : ''}></audio>`)
			labels.push(words ? 'supplied word times' : 'local voice alignment')
		} else {
			tracks.push(`<audio data-duck="12" src="${src}"></audio>`)
			labels.push('music')
		}
	}
	const script = readFileSync(input, 'utf8').trim()
	if (!script) raise('write one short line per beat')
	if (/<\/script|<!--/i.test(script)) raise('remove the script tag or HTML comment from the guion')
	const scene = `<!doctype html>
<html lang="${language}">
<meta charset="utf-8">
<!-- direction
Who is watching and what can they see for themselves?
Which detail belongs only to this subject?
What is already happening in frame zero?
Which word, gesture or silence changes the picture?
Where do the material, light and type come from?
What trace remains at the end?
-->
<script src="stage.js"></script>
<style>
/* A gray rehearsal of the timing. Nothing here is the film: draw each beat from its note. */
main { background: #777; color: #fff; container-type: size }
h1 { position: absolute; inset: 14% 13% 52% 8%; font: 800 15cqmin/1 system-ui, sans-serif }
[data-note] { position: absolute; inset: 52% 13% 24% 8%; padding: 4cqmin; border: .6cqmin dashed; font: 500 5.4cqmin/1.25 ui-monospace, monospace }
</style>
<main data-size="${size}" data-fps="${fps}">
<script type="text/guion">
${script}
</script>
${tracks.join('\n')}
<template data-each="rehearsal"><h1 data-line data-fit></h1><p data-note data-fit aria-hidden="true"></p></template>
</main>
</html>
`
	writeFileSync(file, scene, { flag: 'wx' })
	console.log(`${file}\n${size} · ${fps} fps · ${labels.join(' + ') || 'silent'} · gray rehearsal, edit the guion inside it\nIf the brief leaves the look open: ${deal(script).join(' · ')}`)
} catch (error) {
	console.error(`start: ${error.code === 'EEXIST' ? 'scene already exists. Edit it or choose another name' : error.message}`)
	process.exitCode = 2
}
