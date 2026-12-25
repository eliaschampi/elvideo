// Gemini 3.8 Flash TTS, one speaker. See SOURCES.md for the REST schema and Standard rates.
import { linkSync, lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join } from 'node:path'
import { parseEnv } from 'node:util'
import { audible, onExit, raise, tool } from './machine.mjs'

const MODEL = 'gemini-3.8-flash-tts'
/** The speakers of this model, in Google's own words. */
const SPEAKERS = {
	man: { Achird: 'friendly', Algenib: 'gravelly', Algieba: 'smooth', Alnilam: 'firm', Charon: 'informative', Enceladus: 'breathy', Fenrir: 'excitable', Iapetus: 'clear', Orus: 'firm', Puck: 'upbeat', Rasalgethi: 'informative', Sadachbia: 'lively', Sadaltager: 'knowledgeable', Schedar: 'even', Umbriel: 'easy-going', Zubenelgenubi: 'casual' },
	woman: { Achernar: 'soft', Aoede: 'breezy', Autonoe: 'bright', Callirrhoe: 'easy-going', Despina: 'smooth', Erinome: 'clear', Gacrux: 'mature', Kore: 'firm', Laomedeia: 'upbeat', Leda: 'youthful', Pulcherrima: 'forward', Sulafat: 'warm', Vindemiatrix: 'gentle', Zephyr: 'bright' },
}
export const voices = Object.entries(SPEAKERS).map(([who, named]) => `${who}: ${Object.entries(named).map((pair) => pair.join(' ')).join(', ')}`).join('\n')
const LIMIT = 48 * 1024 ** 2 // 16,384 tokens at 25/s, mono 24 kHz WAV as base64, plus JSON

function apiKey() {
	if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY
	const root = process.env.XDG_CONFIG_HOME || join(homedir(), '.config')
	if (!isAbsolute(root)) raise('use an absolute XDG_CONFIG_HOME')
	const path = join(root, 'elvideo', 'env')
	const info = lstatSync(path, { throwIfNoEntry: false })
	if (info) {
		if (!info.isFile() || info.size > 8192 || (info.mode & 0o077) || info.uid !== process.getuid()) raise('use a private elvideo/env file owned by you with mode 600')
		const key = parseEnv(readFileSync(path, 'utf8')).GEMINI_API_KEY
		if (key) return key
	}
	raise('set GEMINI_API_KEY in your environment or private elvideo/env file')
}

export function plan(text, voice, style) {
	const who = Object.keys(SPEAKERS).find((kind) => Object.hasOwn(SPEAKERS[kind], voice)) ?? raise(`no speaker called ${voice}. There are\n${voices}`)
	if (Buffer.byteLength(text) + Buffer.byteLength(style ?? '') > 32_768) raise('split the reading into shorter scripts')
	const count = text.split(/\s+/).length
	const maxOutputTokens = Math.min(16_384, 500 + count * 30)
	// Standard USD per million tokens. Use the input ceiling so preview never needs a token-count request.
	const [inputRate, audioRate] = Date.now() < Date.UTC(2027, 0, 1) ? [0.5, 9] : [1, 18]
	const microUSD = 8192 * inputRate + maxOutputTokens * audioRate
	const preview = `${MODEL} · ${voice}, ${who}, ${SPEAKERS[who][voice]} · ${count} words · 0 requests
Up to ${maxOutputTokens} audio tokens (~${maxOutputTokens / 25} s). Standard estimate at limits USD ${(microUSD / 1_000_000).toFixed(6)}. Free tier subject to quota.
--send sends this reading and style to Google once. Free input may be reviewed. Billing depends on the project.`
	const body = {
		contents: [{ role: 'user', parts: [{ text, ...(style && { speech_metadata: { style } }) }] }],
		generationConfig: { responseModalities: ['AUDIO'], maxOutputTokens, speechConfig: { voiceConfig: { voice } } },
	}
	return { preview, body }
}

async function request(body, key) {
	const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
		method: 'POST', redirect: 'error', signal: AbortSignal.timeout(180_000),
		headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
		body: JSON.stringify(body),
	}).catch(() => raise('Gemini request outcome unknown. Check usage before sending again'))
	// Provider diagnostics may echo the key or script.
	if (!response.ok || Number(response.headers.get('content-length')) > LIMIT) {
		await response.body?.cancel()
		if (!response.ok) raise(`Gemini returned HTTP ${response.status}. Check credentials, model access and quota`)
		raise('Gemini response too large')
	}
	const chunks = []
	let bytes = 0
	for await (const chunk of response.body) {
		bytes += chunk.length
		if (bytes > LIMIT) raise('Gemini response too large')
		chunks.push(chunk)
	}
	const candidate = JSON.parse(Buffer.concat(chunks).toString())?.candidates?.[0]
	if (candidate?.finishReason !== 'STOP') raise(candidate?.finishReason === 'MAX_TOKENS' ? 'Gemini stopped at MAX_TOKENS. Split the script' : 'Gemini returned no complete reading')
	const parts = candidate.content?.parts
	const { data, mimeType } = parts?.[0]?.inlineData ?? {}
	if (parts?.length !== 1 || mimeType !== 'audio/wav' || typeof data !== 'string') raise('expected one Gemini WAV')
	const wav = Buffer.from(data, 'base64')
	if (wav.length <= 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE' || wav.readUInt32LE(4) + 8 !== wav.length) raise('incomplete Gemini WAV')
	return wav
}

/** Prepare the destination before spending. Publish the completed take without racing another writer. */
export async function generate(input, body) {
	const key = apiKey()
	tool('ffmpeg')
	const folder = dirname(input)
	const stem = basename(input, extname(input))
	const speaker = body.generationConfig.speechConfig.voiceConfig.voice
	const draft = mkdtempSync(join(folder, '.voice-'))
	const clean = () => rmSync(draft, { recursive: true, force: true })
	const release = onExit(clean)
	try {
		const wav = await request(body, key)
		const file = join(draft, 'voice.wav')
		writeFileSync(file, wav, { mode: 0o600 })
		if (!await audible(file).catch(() => raise('invalid Gemini WAV'))) raise('Gemini WAV is silent')
		for (let take = 1; take <= 10_000; take++) {
			const path = join(folder, `${stem}-${speaker}-${take}.wav`)
			try {
				linkSync(file, path)
				return path
			} catch (error) {
				if (error.code !== 'EEXIST') throw error
			}
		}
		raise('too many takes with this name')
	} finally {
		clean()
		release()
	}
}
