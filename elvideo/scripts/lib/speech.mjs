// Turns timed words into phrases an editor can cut by.

/** The power of a recording in each stretch of so many samples. Takes one channel, -1 to 1. */
export const power = (samples, size) => Float32Array.from({ length: Math.floor(samples.length / size) }, (_, index) => samples.subarray(index * size, (index + 1) * size).reduce((sum, value) => sum + value ** 2, 0) / size)

/** The stretches of at least .1 s where nobody speaks, as [from, to]. Breath counts as a pause. */
export function pauses(samples, rate) {
	const loud = power(samples, Math.round(rate / 100)).map((value) => 10 * Math.log10(value + 1e-9))
	const sorted = loud.toSorted()
	const [room, voice] = [sorted[Math.floor(sorted.length * 0.05)], sorted[Math.floor(sorted.length * 0.9)]]
	// In a noisy room the noise sets the bar; in a quiet one, breath does, some 30 dB under the voice.
	const bar = Math.max(room + (voice - room) * 0.35, voice - 30)
	const found = []
	let since = 0
	for (let index = 0; index <= loud.length; index++) {
		// One loud hundredth inside a pause is a click of the tongue, not a word.
		if (index < loud.length && (loud[index] < bar || (loud[index - 1] < bar && loud[index + 1] < bar))) continue
		if (index - since >= 10) found.push([since / 100, index / 100])
		since = index + 1
	}
	return found
}

/** Transcribers glue each word to the next one. Gives every pause back to the border it belongs to, so words start and end where they sound. */
export function settle(words, quiet) {
	const settled = words.map((word) => [...word])
	for (const [from, to] of quiet) {
		let border = 0
		let nearest = Infinity
		for (let index = 0; index <= settled.length; index++) {
			const time = index < settled.length ? words[index][0] : words.at(-1)[1]
			const far = time < from ? from - time : time > to ? time - to : 0
			if (far < nearest) [border, nearest] = [index, far]
		}
		if (nearest > 0.35) continue // a stop inside a long word
		const [before, after] = [settled[border - 1], settled[border]]
		if (before && from > before[0] + 0.04) before[1] = Math.min(before[1], from)
		if (after && to < after[1] - 0.04) after[0] = Math.max(after[0], to)
	}
	return settled.map(([from, to, ...rest]) => [Number(from.toFixed(3)), Number(Math.max(from + 0.04, to).toFixed(3)), ...rest])
}

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean)

/** How much two phrases share, from 0 to 1, whatever the order. */
function alike(one, two) {
	const [first, second] = [plain(one), plain(two)]
	const left = [...second]
	const common = first.filter((word) => left.includes(word) && left.splice(left.indexOf(word), 1)).length
	return (2 * common) / (first.length + second.length || 1)
}

/**
 * Phrases end where a sentence ends, where the speaker breathes, or at a comma when they grow long.
 * Their times are cut points: a little air around the words, never past the middle of the pause.
 */
export function phrases(words) {
	const groups = []
	for (const word of words) {
		const group = groups.at(-1)
		const last = group?.at(-1)
		const pause = last && word[0] - last[1]
		if (!last || pause > 0.4 || /[.!?…]$/.test(last[2]) || (group.length >= 8 && (/[,;:]$/.test(last[2]) || pause > 0.2)) || (group.length >= 14 && pause > 0.09)) groups.push([word])
		else group.push(word)
	}
	const found = groups.map((group, index) => {
		const before = groups[index - 1]?.at(-1)[1] ?? 0
		const after = groups[index + 1]?.[0][0] ?? Infinity
		return {
			from: Math.max(0, group[0][0] - 0.08, (group[0][0] + before) / 2),
			to: Math.min(group.at(-1)[1] + 0.14, (group.at(-1)[1] + after) / 2),
			text: group.map(([, , text]) => text).join(' '),
			// Words the machine was not sure of are often names and prices.
			marked: group.map(([, , text, sure]) => (sure < 0.5 ? `~${text}~` : text)).join(' '),
			tight: index > 0 && group[0][0] - before < 0.08,
		}
	})
	found.forEach((phrase, index) => {
		if (plain(phrase.text).length > 2) phrase.again = found.slice(index + 1, index + 12).find((other) => alike(phrase.text, other.text) > 0.65)?.from
	})
	return found
}
export const line = ({ from, to, marked, again, tight }) => `${from.toFixed(2)} ${to.toFixed(2)} ${tight ? '+' : ' '}${marked}${again === undefined ? '' : `  (said again at ${again.toFixed(2)})`}`
