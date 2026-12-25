#!/usr/bin/env node
// Local reading, transcript review or an explicitly requested single Gemini take.
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readBeats } from '../assets/guion.mjs'
import { compare } from './lib/compare.mjs'
import { generate, plan, voices } from './lib/gemini.mjs'
import { audible, probe, Problem, raise, tongue, words, wordTimes } from './lib/machine.mjs'
import { report } from './lib/report.mjs'

const usage = `usage: node voice.mjs guion.txt|scene.html [recording [--language es] [--words times.json | --save-words times.json] [--brief]]
       node voice.mjs --voices
       node voice.mjs guion.txt --gemini <speaker> [--style "calm and close"] [--send]`

function reading(file) {
	if (!/\.(txt|html?)$/i.test(file)) raise(usage)
	const info = statSync(file, { throwIfNoEntry: false })
	if (!info?.isFile() || info.size > 4 * 1024 ** 2) raise('give a guion or scene up to 4 MiB')
	const source = readFileSync(file, 'utf8')
	const guion = /\.txt$/i.test(file) ? source : [...source.matchAll(/<script\b[^>]*?\stype\s*=\s*["']text\/guion["'][^>]*>([\s\S]*?)<\/script\s*>/gi)].map(match => match[1]).join('\n')
	const beats = readBeats(guion, raise)
	return [...beats.values()].map(({ words }) => words.map(({ text }) => text.replaceAll('*', '')).join(' ')).join('\n').trim() || raise('no spoken words in this guion')
}

async function review(text, file, { language = 'es', words: supplied, 'save-words': save, brief }) {
	tongue(language)
	if (save && (supplied || !save.endsWith('.json'))) raise('--save-words needs local transcription and a new .json file')
	const info = await probe(file)
	if (!info.sound) raise('the recording has no audio')
	const heard = supplied ? wordTimes(supplied, info.seconds) : await words(file, language)
	const silent = supplied && !await audible(file)
	const changes = compare(text.split(/\s+/), heard, language)
	const title = `${silent ? 'Recording is silent. ' : ''}${changes.length} ${changes.length === 1 ? 'difference' : 'differences'} against ${supplied ? 'supplied word times' : 'local transcription'}. Check the recording by ear.`
	const lines = changes.map(({ at, wrote, heard }) => {
		const kind = !wrote ? 'added' : !heard ? 'missing' : 'changed'
		return `${at.toFixed(2)} ${kind}: ${[wrote && `guion "${wrote}"`, heard && `voice "${heard}"`].filter(Boolean).join(', ')}`
	})
	const important = [title]
	if (!silent && heard.at(-1)?.[1] >= info.seconds - .1) important.push('Last word timed near the end. Listen for a clipped syllable.')
	if (save && !changes.length) {
		if (!heard.length || heard.some(([start]) => start >= info.seconds)) raise('check the transcription times before export')
		const times = heard.map(([start, end, word]) => [start, Math.min(end, info.seconds), word])
		try {
			writeFileSync(save, JSON.stringify(times) + '\n', { flag: 'wx', mode: 0o600 })
		} catch (error) {
			if (error.code === 'EEXIST') raise('word times already exist. Choose another name')
			throw error
		}
		important.push(`Word times: ${save}`)
	}
	report([...important, ...lines].join('\n'), { brief, important, summary: lines })
	if (silent || changes.length) process.exitCode = 1
}

try {
	const { values, positionals } = parseArgs({ allowPositionals: true, options: {
		language: { type: 'string' }, words: { type: 'string' }, 'save-words': { type: 'string' }, brief: { type: 'boolean' },
		gemini: { type: 'string' }, style: { type: 'string' }, send: { type: 'boolean' }, voices: { type: 'boolean' }, help: { type: 'boolean' },
	} })
	if (values.help || values.voices) { console.log(values.help ? usage : voices); process.exit() }
	const [input, file] = positionals
	const { gemini, style, send } = values
	if (!input || positionals.length > 2 || Object.values(values).includes('')) raise(usage)
	if (!file && (values.words || values['save-words'] || values.language || values.brief)) raise(usage)
	if (gemini ? file || !/\.txt$/i.test(input) : send || style) raise(usage)
	const text = reading(input)
	if (gemini) {
		const { preview, body } = plan(text, gemini, style)
		if (send) {
			const path = await generate(resolve(input), body)
			console.log(`Voice: ${path}\nUnchecked. Run voice.mjs with the script and this file to compare.`)
		} else console.log(`${preview}\nStyle: ${style || 'default'}\n\n${text}`)
	} else if (file) await review(text, resolve(file), values)
	else console.log(text)
} catch (error) {
	const known = error instanceof Problem || error.code?.startsWith('ERR_PARSE_ARGS')
	console.error('voice:', known ? error.message : 'could not complete the operation. Check files and permissions. If sent, check usage before retrying')
	process.exitCode = 2
}
