// Compare the words themselves. Timing alignment can tolerate substitutions that would change a price.
import { raise } from './machine.mjs'

const ONES = 'cero un dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiun veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split(' ')
const TENS = 'treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' ')
const HUNDREDS = 'cien ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos'.split(' ')
const NUMBERS = new Set([...ONES, ...TENS, ...HUNDREDS, 'mil', 'millon', 'millones'])

/** A number in Spanish words, as it is read aloud. */
function say(number) {
	const and = (words, rest, joint = ' ') => (rest ? words + joint + say(rest) : words)
	if (number < 30) return ONES[number]
	if (number < 100) return and(TENS[Math.floor(number / 10) - 3], number % 10, ' y ')
	if (number < 1000) return number === 100 ? HUNDREDS[0] : and(HUNDREDS[Math.floor(number / 100)], number % 100)
	if (number < 1e6) return and(number < 2000 ? 'mil' : `${say(Math.floor(number / 1000))} mil`, number % 1000)
	return and(number < 2e6 ? 'un millon' : `${say(Math.floor(number / 1e6))} millones`, number % 1e6)
}

// Keep the source index when one price, date or abbreviation becomes several words.
function expand(texts, spanish) {
	const parts = texts.flatMap((text, source) => {
		let clean = text.toLowerCase().normalize('NFC')
		if (spanish) clean = clean.normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC')
			.replace(/(?<=\d)[.,](?=\d{3}(?!\d))/g, '')
			.replace(/(s\/|[$€])(\d+(?:[.,]\d+)?)/g, '$2 $1')
			.replace(/%/g, ' por ciento').replace(/\$/g, ' dolares ').replace(/€/g, ' euros ').replace(/s\//g, ' soles ')
			.replace(/[-−](?=\d)/g, ' menos ').replace(/(?<=\d)[.,](?=\d)/g, ' coma ')
			.replace(/(?<![\p{L}\d])\d+(?![\p{L}\d])/gu, digits => /^0.|\d{10}/.test(digits) ? [...digits].map(Number).map(say).join(' ') : say(Number(digits)))
			.replace(/\b(veinti)?un[oa]\b/g, '$1un').replace(/(ci|ini)entas\b/g, '$1entos')
		return (clean.match(/[\p{L}\p{M}\p{N}]+|[%€$−-]/gu) ?? []).map(word => ({ word, source }))
	})
	if (spanish) for (const [i, part] of parts.entries()) {
		if (/^(con|punto)$/.test(part.word) && NUMBERS.has(parts[i-1]?.word) && NUMBERS.has(parts[i+1]?.word)) part.word = 'coma'
	}
	return parts
}

/** A longest common subsequence from the end pairs the first of two identical takes with the script. */
export function compare(written, heard, language) {
	const spanish = /^es\b/i.test(language)
	const said = heard.map(([, , text]) => text)
	const script = expand(written, spanish)
	const audio = expand(said, spanish)
	const width = audio.length + 1
	if (script.length === audio.length && script.every(({ word }, i) => word === audio[i].word)) return []
	if ((script.length + 1) * width > 4_000_000) raise('too many words to compare at once. Split the script')
	const shared = new Uint16Array((script.length + 1) * width)
	for (let i = script.length - 1; i >= 0; i--) {
		for (let j = audio.length - 1; j >= 0; j--) {
			const cell = i * width + j
			shared[cell] = script[i].word === audio[j].word ? 1 + shared[cell + width + 1] : Math.max(shared[cell + width], shared[cell + 1])
		}
	}
	const original = (items, texts) => [...new Set(items.map(({ source }) => source))].map(index => texts[index]).join(' ')
	const changes = []
	let i = 0, j = 0
	while (i < script.length || j < audio.length) {
		if (script[i]?.word === audio[j]?.word) {
			i++
			j++
			continue
		}
		const start = i, from = j
		while (script[i]?.word !== audio[j]?.word) {
			const cell = i * width + j
			if (j === audio.length || (i < script.length && shared[cell + width] >= shared[cell + 1])) i++
			else j++
		}
		changes.push({
			at: j > from ? heard[audio[from].source][0] : heard[audio[j - 1]?.source]?.[1] ?? 0,
			wrote: original(script.slice(start, i), written),
			heard: original(audio.slice(from, j), said),
		})
	}
	return changes
}
