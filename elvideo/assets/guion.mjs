/** One beat for each line: "id 2.5 | words | note". The id, the seconds and the note can be left out. The note is for whoever draws. */
export function readBeats(text, complain) {
	const beats = new Map()
	for (const line of text.split('\n').map((row) => row.trim()).filter(Boolean)) {
		const fields = line.split(/(?<!\\)\|/).map((part) => part.trim().replaceAll('\\|', '|'))
		const [head, words] = fields.length > 1 ? fields : ['', fields[0]]
		const [match, id = `b${beats.size + 1}`, lasts] = head.match(/^([A-Za-z_][\w-]*)?(?:(?:^|\s+)(\d+\.?\d*|\.\d+))?$/) ?? []
		if (match === undefined) complain(`guion: "${head}" is not a name, or a name and seconds. Write: name 2.5 | words | note`)
		else if (beats.has(id)) complain(`guion: two beats are called ${id}`)
		else if (lasts === undefined ? !words : !(Number(lasts) > 0)) complain(`guion: ${id} needs words or how many seconds it lasts`)
		else beats.set(id, { id, lasts: lasts && Number(lasts), note: fields[2], words: words.split(/\s+/).filter(Boolean).map((word) => ({ text: word })) })
	}
	return beats
}
