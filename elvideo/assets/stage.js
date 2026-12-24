// elvideo stage: the page is the film. Every frame is a function of t, so the same page always gives the same film.
//
//   <script src="stage.js"></script>
//   <main data-size="1080x1920" data-fps="30"> sections, videos and sounds </main>
//
// Open it with: node render.mjs scene.html --play. Motion, footage, words and sound are described in references/motion.md.
(() => {
	'use strict'

	const FLOW = 'section, video, canvas[data-clip]'
	const TIMED = `${FLOW}, audio, [data-at], [data-for], [data-until]`
	const RATE = 48_000
	const HAIR = 1e-6
	const asked = new URLSearchParams(location.search)
	const here = document.currentScript.src
	const problems = new Set()
	const hooks = []
	const scores = []
	const lengths = new Map()
	const beats = new Map()
	const doubts = []
	const moves = []
	let main, fps, width, height, seconds, items, motions
	let clips = []
	let film, matter

	const complain = (message) => problems.add(message)
	const named = (element) => {
		const name = element.tagName.toLowerCase() + (element.id ? `#${element.id}` : element.classList[0] ? `.${element.classList[0]}` : '')
		const text = (element.dataset.clip ?? element.getAttribute('src') ?? element.textContent).trim().replace(/\s+/g, ' ')
		return text ? `${name} "${text.length > 30 ? `${text.slice(0, 28)}…` : text}"` : name
	}
	const ask = async (route, body) => {
		const answer = await fetch(route, body && { method: 'POST', body: body instanceof Uint8Array ? body : JSON.stringify(body) })
		if (!answer.ok) throw new Error(await answer.text())
		return answer
	}
	const onFrame = (time) => Math.round(time * fps) / fps

	// Chance repeats itself: the same page draws the same numbers on every run.
	let seed = 0x9e3779b9
	Math.random = () => {
		seed = (seed + 0x6d2b79f5) | 0
		let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
		return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32
	}

	/** A damped spring from 0 to 1. At 0 it settles without passing its mark; .3 passes it by 5 %, .5 by 16 %. */
	function ease(bounce = 0) {
		const damping = 1 - bounce
		const speed = damping < 1 ? 6.4 / damping : 8.6
		const turn = speed * Math.sqrt(Math.max(0, 1 - damping ** 2))
		return (time) => time <= 0 ? 0 : time >= 1 ? 1 : 1 - Math.exp(-damping * speed * time) * (turn ? Math.cos(turn * time) + ((damping * speed) / turn) * Math.sin(turn * time) : 1 + speed * time)
	}
	/** The same spring as a CSS easing. */
	function spring(bounce) {
		const at = ease(bounce)
		return `linear(${Array.from({ length: 61 }, (_, index) => (index === 60 ? 1 : at(index / 60).toFixed(4))).join(', ')})`
	}

	// The page's own rules always win over these.
	const base = document.createElement('style')
	base.textContent = `@layer stage {
		:root { --snap: ${spring(0.3)}; --drop: ${spring(0.5)}; --glide: ${spring(0)}; --leave: cubic-bezier(.6, 0, .9, .3) }
		html, body { margin: 0 }
		main { position: relative; overflow: hidden; contain: strict }
		section, .clip, [data-solid] { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover }
		main :is(h1, h2, h3, h4, p) { margin: 0; font: inherit }
		main, main * { transition: none !important } /* a transition runs on its own clock */
		main audio, main script, main style, main template { display: none }
		.word, .char { display: inline-block; white-space: pre }
	}`
	document.currentScript.before(base)

	// ---- When everything happens ---------------------------------------------------------------------

	// "cat", "cat+.2", "cat.pushes", "cat.no:2-.1": an element or a beat, one of its words, which one when it repeats, and an offset.
	const NAME = /^([\w-]+)(?:(?<!-)\.([\p{L}\p{M}\p{N}_]+)(?::(\d+))?)?\s*([+-].*)?$/u
	/** The second a name stands for, or why there is none. */
	function anchor(text) {
		const [, name, word, place = 1, more = 0] = text.match(NAME) ?? []
		const beat = beats.get(name)
		const at = word ? beat?.words.filter((one) => plain(one.text) === plain(word))[place - 1]?.at : (items.find(({ element }) => element.id === name)?.at ?? beat?.at)
		if (at !== undefined) return { at: at + Number(more) }
		return { why: word ? (beat ? `the beat ${name} does not say "${word}"${place > 1 ? ` ${place} times` : ''}` : `no beat of the guion is called ${name}`) : `#${name ?? text} must come earlier in the page to be followed` }
	}

	/** "2.5" counts from the owner, "-.3" from the end of the previous sibling, "#fall+.2" from the start of an element or a beat. */
	function moment(text, element, owner, cursor) {
		if (!NAME.test(text.slice(1)) || text[0] !== '#') return (/^[+-]/.test(text) ? cursor : owner.at) + Number(text)
		const { at, why } = anchor(text.slice(1))
		if (why) complain(`${named(element)}: ${why}`)
		return at ?? owner.at
	}

	/** Siblings follow each other; separate parents run side by side. Returns when the last thing inside ends. */
	function schedule(parent, owner) {
		let cursor = owner.at
		let latest = owner.at
		for (const element of parent.children) {
			if (!element.matches(TIMED)) {
				latest = Math.max(latest, schedule(element, owner))
				continue
			}
			const flows = element.matches(FLOW)
			const { at, for: lasts, until, in: from = 0, out, speed = 1, duck } = element.dataset
			const beat = flows ? beats.get(element.id) : undefined
			const start = at === undefined ? (beat?.at ?? (flows ? cursor : owner.at)) : moment(at, element, owner, cursor)
			const stop = until === undefined ? (at === undefined && lasts === undefined && out === undefined ? beat?.end : undefined) : moment(until, element, owner, cursor)
			if ([start, stop ?? 0, from, speed, lasts ?? 0, out ?? 0].some((value) => Number.isNaN(Number(value)))) complain(`${named(element)}: a time is not a number of seconds`)
			const item = { element, owner, at: onFrame(Math.max(owner.at, start)), from: onFrame(Number(from)), speed: Number(speed) }
			items.push(item)
			const inside = schedule(element, item)
			const media = item.speed ? (out ?? lengths.get(element)) : undefined
			const length = lasts ?? (stop !== undefined ? stop - item.at : media !== undefined ? (media - from) / speed : inside > item.at ? inside - item.at : undefined)
			if (length !== undefined) item.end = onFrame(item.at + Number(length))
			else if (flows) complain(`${named(element)}: say how long it lasts with data-for`)
			if (item.end <= item.at) complain(`${named(element)}: it ends before it starts`)
			if (flows) cursor = item.end ?? cursor
			if (duck === undefined) latest = Math.max(latest, item.end ?? 0)
		}
		return latest
	}

	function plan() {
		items = []
		const root = { element: main, at: 0, from: 0, speed: 1 }
		const latest = Math.max(schedule(main, root), ...[...beats.values()].map(({ end }) => end))
		seconds = onFrame(Number(main.dataset.seconds ?? latest))
		root.end = seconds
		items.unshift(root)
		for (const { id, at } of beats.values()) main.style.setProperty(`--${id}`, at)
		for (const item of items) {
			item.end = Math.min(item.end ?? Infinity, item.owner?.end ?? seconds)
			item.element.style.setProperty('--at', item.at)
			item.element.style.setProperty('--for', Number((item.end - item.at).toFixed(4)))
			// Everything on the page can move when a named element starts.
			if (item.element.id) main.style.setProperty(`--${item.element.id}`, Number(item.at.toFixed(4)))
		}
	}
	const home = (element) => items.find((item) => item.element === element.closest(`main, ${TIMED}`)) ?? items[0]

	// ---- Words ---------------------------------------------------------------------------------------

	const plain = (word) => word.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '')
	const digits = (word) => /^\p{N}+$/u.test(word)
	/** How different two words sound on paper: 0 for the same, 1 for nothing in common. */
	function distance(one, two) {
		if (one && two && digits(one) !== digits(two)) return 0.45 // a machine writes 30 where a person writes thirty
		let row = Array.from({ length: two.length + 1 }, (_, index) => index)
		for (let line = 1; line <= one.length; line++) {
			const next = [line]
			for (let index = 1; index <= two.length; index++) next[index] = Math.min(next[index - 1] + 1, row[index] + 1, row[index - 1] + (one[line - 1] === two[index - 1] ? 0 : 1))
			row = next
		}
		return row[two.length] / Math.max(one.length, two.length, 1)
	}

	/** Gives every written word the time at which it was spoken, and which heard word gave it. The text is the author's; only the clock comes from the recording. */
	function align(written, heard) {
		const script = written.map(plain)
		const audio = heard.map(({ text }) => plain(text))
		// Supplied timings and automatic captions usually match word for word.
		if (script.length === audio.length && script.every((text, i) => text === audio[i])) return heard.map(({ at, end }, i) => [at, end, i])
		const rows = written.length + 1
		const columns = heard.length + 1
		if (rows * columns > 4_000_000) throw new Error('too many words to align at once. Cut the recording or split the script into shorter scenes')
		const SKIP = 0.6
		let previous = Float64Array.from({ length: columns }, (_, column) => column * SKIP * 0.5)
		let current = new Float64Array(columns)
		const step = new Uint8Array(rows * columns)
		for (let row = 1; row < rows; row++) {
			current[0] = row * SKIP
			for (let column = 1; column < columns; column++) {
				const match = previous[column - 1] + distance(script[row - 1], audio[column - 1])
				const missing = previous[column] + SKIP
				const best = Math.min(match, missing, current[column - 1] + SKIP * 0.5)
				current[column] = best
				step[row * columns + column] = best === match ? 0 : best === missing ? 1 : 2
			}
			;[previous, current] = [current, previous]
		}
		const times = Array(written.length)
		let row = written.length
		let column = heard.length
		while (row > 0 && column > 0) {
			const way = step[row * columns + column]
			if (way === 0) times[row - 1] = [heard[column - 1].at, heard[column - 1].end, column - 1]
			if (way !== 2) row--
			if (way !== 1) column--
		}
		// A word nobody recognized shares the silence between its neighbors.
		for (let index = 0; index < times.length; index++) {
			if (times[index]) continue
			let after = index
			while (after < times.length && !times[after]) after++
			const from = times[index - 1]?.[1] ?? heard[0]?.at ?? 0
			const to = Math.max(from, times[after]?.[0] ?? heard.at(-1)?.end ?? from)
			for (let missing = index; missing < after; missing++) times[missing] = [from + ((to - from) * (missing - index)) / (after - index), from + ((to - from) * (missing - index + 1)) / (after - index)]
		}
		return times
	}

	async function heardWords(sources = items) {
		const heard = []
		for (const { element, at, end, from, speed } of sources) {
			const source = element.dataset.clip ?? (element.matches('audio') ? element.getAttribute('src') : null)
			if (!source || element.hasAttribute('muted') || element.dataset.duck !== undefined) continue
			const list = await (await ask(`@words?${new URLSearchParams({ src: element.dataset.words ?? source, language: document.documentElement.lang || 'es' })}`)).json()
			if (!Array.isArray(list) || !list.every((word, index) => Array.isArray(word) && Number.isFinite(word[0]) && word[0] >= 0 && Number.isFinite(word[1]) && word[1] >= word[0] && typeof word[2] === 'string' && (!index || word[0] >= list[index - 1][0]))) {
				throw new Error(`${named(element)}: expected word times in order as [[start, end, "word"], ...] in seconds`)
			}
			for (const [start, stop, text] of list) {
				const begins = at + (start - from) / speed
				if (begins > at - 0.05 && begins < end - 0.05) heard.push({ at: Math.max(at, begins), end: Math.min(end, at + (stop - from) / speed), text })
			}
		}
		return heard.sort((one, two) => one.at - two.at)
	}

	const span = (name, text) => Object.assign(document.createElement('span'), { className: name, textContent: text })
	/** Puts one timed span per word into an element. Times count from the start of the item that holds it. *Stars* mark the word that matters. */
	function speak(element, words, times, origin) {
		element.replaceChildren(...words.flatMap((word, index) => {
			const part = span(/^[^\p{L}\p{N}]*\*.+\*[^\p{L}\p{N}]*$/u.test(word) ? 'word key' : 'word', word.replaceAll('*', ''))
			part.style.setProperty('--say', Number((times[index][0] - origin).toFixed(3)))
			part.style.setProperty('--said', Number((times[index][1] - origin).toFixed(3)))
			return index ? [' ', part] : [part]
		}))
	}

	/** data-captions: lines that come and go with the voice. data-spoken: a text whose words arrive when they are said and stay. */
	async function listen() {
		const holders = main.querySelectorAll('[data-captions], [data-spoken]')
		if (!holders.length) return
		const heard = await heardWords()
		if (!heard.length) return complain('captions: nobody speaks in this film')
		for (const holder of holders) {
			const { at, end } = home(holder)
			const near = heard.filter((word) => word.at >= at - 0.05 && word.at < end)
			if (holder.dataset.spoken !== undefined) {
				const words = holder.textContent.trim().split(/\s+/)
				speak(holder, words, align(words, near), at)
				continue
			}
			let lines = holder.textContent.split('\n').map((line) => line.trim().split(/\s+/).filter(Boolean)).filter((line) => line.length)
			if (!lines.length) {
				const most = Number(holder.dataset.captions || 4)
				near.forEach(({ text, at: start }, index) => {
					const before = near[index - 1]
					if (!before || lines.at(-1).length >= most || start - before.end > 0.3 || /[.,;:!?…]$/.test(before.text)) lines.push([])
					lines.at(-1).push(text)
				})
			}
			const times = align(lines.flat(), near)
			let used = 0
			const timed = lines.map((words) => ({ words, times: times.slice(used, (used += words.length)) }))
			holder.replaceChildren(...timed.map(({ words, times: own }, index) => {
				const line = span('line', '')
				const starts = onFrame(own[0][0])
				const next = timed[index + 1] ? onFrame(timed[index + 1].times[0][0]) : Infinity
				line.dataset.at = starts - at
				// A line stays through a short pause and leaves when the voice stops for longer.
				line.dataset.for = Math.max(1 / fps, (next - own.at(-1)[1] < 0.5 ? next : own.at(-1)[1] + 0.3) - starts)
				speak(line, words, own, starts)
				return line
			}))
		}
		plan()
	}

	// ---- The guion -----------------------------------------------------------------------------------

	/** One beat for each line: "id 2.5 | words | note". The id, the seconds and the note can be left out. The note is for whoever draws. */
	function read(text) {
		for (const line of text.split('\n').map((row) => row.trim()).filter(Boolean)) {
			const fields = line.split(/(?<!\\)\|/).map((part) => part.trim().replaceAll('\\|', '|'))
			const [head, words] = fields.length > 1 ? fields : ['', fields[0]]
			const [match, id = `b${beats.size + 1}`, lasts] = head.match(/^([A-Za-z_][\w-]*)?(?:(?:^|\s+)(\d+\.?\d*|\.\d+))?$/) ?? []
			if (match === undefined) complain(`guion: "${head}" is not a name, or a name and seconds. Write: name 2.5 | words | note`)
			else if (beats.has(id)) complain(`guion: two beats are called ${id}`)
			else if (lasts === undefined ? !words : !(Number(lasts) > 0)) complain(`guion: ${id} needs words or how many seconds it lasts`)
			else beats.set(id, { id, lasts: lasts && Number(lasts), note: fields[2], words: words.split(/\s+/).filter(Boolean).map((word) => ({ text: word })) })
		}
	}

	/** Without a voice, words come at the pace of a calm reader and the line then rests. */
	function pace(list) {
		let cursor = 0
		for (const beat of list) {
			const letters = beat.words.reduce((sum, { text }) => sum + text.length + 1, 0)
			const length = beat.lasts ?? Math.max(1.2, 0.6 + letters / 15)
			const rate = Math.min(1 / 15, (length * 0.75) / (letters || 1))
			beat.at = cursor
			let said = cursor
			for (const word of beat.words) {
				word.at = said
				word.end = said += (word.text.length + 1) * rate
			}
			beat.end = cursor = onFrame(cursor + length)
		}
	}

	/** With a voice, each beat starts on its first word. Beats without words take the pauses, or follow the voice at the end. */
	function follow(list, heard, voiceEnd) {
		const words = list.flatMap((beat) => beat.words)
		const used = new Set()
		align(words.map(({ text }) => text), heard).forEach(([at, end, source], index) => {
			const known = source !== undefined && distance(plain(words[index].text), plain(heard[source].text)) <= 0.5
			if (source !== undefined) used.add(source)
			Object.assign(words[index], { at, end, known: known || !plain(words[index].text) }) // a dash is never heard
		})
		if (words.filter(({ known }) => known).length < words.length / 2) complain('guion: the voice says something else. Fewer than half of the written words were heard')
		let cursor = 0
		for (const [index, beat] of list.entries()) {
			beat.at = index ? onFrame(beat.words[0]?.at ?? cursor) : 0
			cursor = beat.words.at(-1)?.end ?? beat.at + beat.lasts
			const lost = beat.words.filter(({ known }) => !known).map(({ text }) => text)
			if (lost.length > 2 && lost.length === beat.words.length) complain(`guion: ${beat.id} was not heard in the voice`)
			else if (lost.length) doubts.push([beat.at, `guion: ${beat.id} was timed without hearing "${lost.join(' ')}"`])
		}
		for (const [index, beat] of list.entries()) {
			beat.end = list[index + 1]?.at ?? onFrame(Math.max(voiceEnd, beat.words.at(-1)?.end ?? beat.at + beat.lasts))
			if (beat.end <= beat.at) complain(`guion: the voice leaves no time for ${beat.id}`)
			else if (beat.lasts && Math.abs(beat.end - beat.at - beat.lasts) > 0.3) doubts.push([beat.at, `guion: ${beat.id} asks for ${beat.lasts} s and the voice gives ${(beat.end - beat.at).toFixed(1)} s`])
		}
		// A run nobody wrote is usually a repeated take.
		let run = []
		for (let index = 0; index <= heard.length; index++) {
			if (index < heard.length && !used.has(index)) {
				run.push(heard[index])
				continue
			}
			if (run.length > 3) doubts.push([run[0].at, `guion: the voice also says "${run.slice(0, 8).map(({ text }) => text).join(' ')}"`])
			run = []
		}
	}

	async function guion() {
		const written = main.querySelectorAll('script[type="text/guion"]')
		if (!written.length) return
		read([...written].map((element) => element.textContent).join('\n'))
		const list = [...beats.values()]
		if (!list.length) return complain('guion: it has no beats')
		// Keep a starter editable by changing only the script. An authored section takes precedence.
		const template = main.querySelector('template[data-each]')
		if (template) {
			for (const { id } of list) {
				if (document.getElementById(id)) continue
				const section = document.createElement('section')
				section.id = id
				if (template.dataset.each === 'rehearsal') section.dataset.rehearsal = ''
				section.append(template.content.cloneNode(true))
				template.before(section)
			}
		}
		const [voice, ...more] = main.querySelectorAll('audio[data-voice]')
		if (more.length) complain('guion: only one audio can have data-voice')
		if (!voice) return pace(list)
		const { at = 0, in: from = 0, out = lengths.get(voice), speed = 1 } = voice.dataset
		const source = { element: voice, at: Number(at), from: Number(from), speed: Number(speed) }
		source.end = source.at + (out - source.from) / source.speed
		if (!(source.end > source.at)) return complain(`${named(voice)}: the voice of the guion needs its times in seconds`), pace(list)
		const heard = await heardWords([source])
		if (heard.length && list.some(({ words }) => words.length)) return follow(list, heard, source.end)
		complain('guion: nobody speaks in the voice')
		pace(list)
	}

	/** data-line: the words of the beat around it, or of the one it names, each with its second. */
	function letter() {
		for (const holder of main.querySelectorAll('[data-line]')) {
			let around = holder
			while (around && !beats.has(around.id)) around = around.parentElement
			const beat = beats.get(holder.dataset.line || around?.id)
			if (!beat) complain(`${named(holder)}: data-line finds no beat${holder.dataset.line ? ` called ${holder.dataset.line}` : ' around it'}`)
			else speak(holder, beat.words.map(({ text }) => text), beat.words.map((word) => [word.at, word.end]), home(holder).at)
		}
		const undrawn = [...main.querySelectorAll('[data-rehearsal]')]
		for (const section of undrawn) for (const slate of section.querySelectorAll('[data-note]')) slate.textContent = beats.get(section.id).note || '?'
		if (undrawn.length) doubts.push([beats.get(undrawn[0].id).at, `still the gray rehearsal: ${undrawn.map(({ id }) => id).join(', ')}. Draw each in its own <section id="${undrawn[0].id}">, or restyle the template and leave data-each empty`])
	}

	/** Physics that can be rewound. start is the first state, step(state, dt, t) changes it. Answers with the state at any second. */
	function simulate(start, step, rate = 120) {
		const kept = [structuredClone(typeof start === 'function' ? start() : start)]
		let state = structuredClone(kept[0])
		let done = 0
		const advance = (of, dt) => {
			// Chance inside a step depends on which step it is, so it is the same however the film is walked.
			const [luck, before] = [Math.random, seed]
			seed = Math.imul(done + 1, 0x9e3779b1)
			step(of, dt, done / rate)
			;[Math.random, seed] = [luck, before]
		}
		return (time) => {
			const wanted = Math.floor(Math.max(0, time) * rate + HAIR)
			if (wanted < done) {
				done = Math.floor(wanted / rate) * rate
				state = structuredClone(kept[done / rate])
			}
			while (done < wanted) {
				advance(state, 1 / rate)
				if (++done % rate === 0) kept[done / rate] ??= structuredClone(state)
			}
			const now = structuredClone(state)
			const rest = time - done / rate
			if (rest > HAIR) advance(now, rest) // the shutter looks between two steps
			return now
		}
	}

	/** Prepares what stage.move promised, once every name has its second. */
	function rig() {
		for (const { target, stops } of moves) {
			const element = typeof target === 'string' ? document.querySelector(target) : target
			if (!element) {
				complain(`stage.move: nothing here matches ${target}`)
				continue
			}
			const steps = stops.map(([when, values, lasts = 0.6, bounce = 0]) => {
				const { at, why } = typeof when === 'number' ? { at: when } : anchor(when)
				if (why) complain(`stage.move: ${why}`)
				return { at: at ?? 0, values, lasts, curve: typeof bounce === 'function' ? bounce : bounce === 'fall' ? (share) => share * share : ease(bounce) }
			}).sort((one, two) => one.at - two.at)
			// Resolve interruptions once. Seeking backwards or forward then samples just one segment per property.
			const tracks = new Map()
			const sample = (track, time) => {
				const segment = track.findLast(({ at }) => at <= time)
				if (!segment) return track[0].from
				const { at, from, to, lasts, curve } = segment
				return time >= at + lasts ? to : from + (to - from) * curve((time - at) / lasts)
			}
			// The first stop says where things begin. What it leaves out begins as the page has it.
			const css = getComputedStyle(element)
			const [x, y] = css.translate.split(' ')
			const usual = { x: [x, 0], y: [y, 0], scale: [css.scale, 1], rotate: [css.rotate, 0], opacity: [css.opacity, 1] }
			const found = (name, to) => {
				const [text, plain] = usual[name] ?? [css.getPropertyValue(`--${name}`), to]
				const value = parseFloat(text)
				return Number.isNaN(value) ? plain : value
			}
			for (const [index, { at, values, lasts, curve }] of steps.entries()) {
				for (const [name, to] of Object.entries(values)) {
					const track = tracks.get(name) ?? []
					track.push({ at, from: track.length ? sample(track, at) : index ? found(name, to) : to, to, lasts, curve })
					tracks.set(name, track)
				}
			}
			hooks.push({ item: items[0], draw(time) {
				const now = {}
				for (const [name, track] of tracks) now[name] = sample(track, time)
				const { x, y, scale, rotate, opacity, ...rest } = now
				if (x !== undefined || y !== undefined) element.style.translate = `${x ?? 0}px ${y ?? 0}px`
				if (scale !== undefined) element.style.scale = scale
				if (rotate !== undefined) element.style.rotate = `${rotate}deg`
				if (opacity !== undefined) element.style.opacity = opacity
				for (const [name, amount] of Object.entries(rest)) element.style.setProperty(`--${name}`, amount)
			} })
		}
	}

	function split() {
		for (const element of main.querySelectorAll('[data-split]')) {
			const text = element.textContent.trim().replace(/\s+/g, ' ')
			let index = 0
			element.replaceChildren(...text.split(' ').flatMap((word, place) => {
				const part = span('word', element.dataset.split === 'words' ? word : '')
				if (element.dataset.split === 'words') part.style.setProperty('--i', index++)
				else part.append(...[...new Intl.Segmenter().segment(word)].map(({ segment }) => {
					const letter = span('char', segment)
					letter.style.setProperty('--i', index++)
					return letter
				}))
				return place ? [' ', part] : [part]
			}))
			element.style.setProperty('--count', index)
		}
	}

	// ---- Footage -------------------------------------------------------------------------------------

	/** Every video becomes a canvas that shows exactly the frame of its time, cut out from its background when asked. */
	async function develop() {
		const takes = items.filter(({ element }) => element.matches('canvas[data-clip]'))
		const answers = takes.length ? await (await ask('@clips', takes.map(({ element, at, end, from, speed }) => ({
			src: element.dataset.clip, from, speed, fps, count: Math.round((end - at) * fps), width, height, zoom: Number(element.dataset.zoom ?? 1.2), cutout: element.dataset.cutout !== undefined,
		})))).json() : []
		clips = takes.map((item, index) => {
			const { folder, skip, count, kind, width: wide, height: high } = answers[index]
			const canvas = Object.assign(item.element, { width: wide, height: high })
			const context = canvas.getContext('2d')
			const first = Math.round(item.at * fps)
			const last = Math.round(item.end * fps) - 1
			const pictures = new Map()
			let shown
			let before = -1
			const fetched = (number) => {
				if (!pictures.has(number)) pictures.set(number, ask(`@frame/${folder}/${String(number + 1).padStart(5, '0')}.${kind}`).then((answer) => answer.blob()).then(createImageBitmap))
				return pictures.get(number)
			}
			const place = (frame) => Math.min(skip + frame - first, count - 1)
			return {
				/** Waits for the picture of this frame. Who walks through the film, by one frame or by five, finds the next ones on their way. */
				async ready(frame) {
					if (frame < first - 8 || frame > last) return
					const step = frame - before
					before = frame
					const reach = step > 0 && step <= 8 ? Math.max(8, step * 4) : 0
					for (let ahead = frame; ahead <= Math.min(last, frame + reach); ahead += Math.max(1, step)) if (ahead >= first) fetched(place(ahead)).catch(() => {})
					if (frame < first) return
					const picture = await fetched(place(frame))
					for (const [number, old] of pictures) {
						if (number >= place(frame) && number <= place(frame) + reach) continue
						pictures.delete(number)
						old.then((image) => image.close())
					}
					if (shown === picture) return
					context.clearRect(0, 0, wide, high)
					context.drawImage(picture, 0, 0)
					shown = picture
				},
			}
		})
	}

	// ---- One moment ----------------------------------------------------------------------------------

	function gather() {
		motions = document.getAnimations().filter(({ effect }) => main.contains(effect.target)).map((animation) => {
			animation.pause()
			return { animation, target: animation.effect.target, item: home(animation.effect.target) }
		})
	}

	/** Puts the whole page at one moment. Nothing depends on the moment before. */
	function seek(time) {
		for (const item of items) {
			const on = time > item.at - HAIR && time < item.end - HAIR
			if (item.on !== on) item.element.style.visibility = (item.on = on) ? '' : 'hidden'
		}
		for (const { animation, item } of motions) if (item.on) animation.currentTime = (time - item.at) * 1000
		for (const { draw, item } of hooks) if (item.on) draw(time - item.at, item.end - item.at)
	}

	// ---- Sound ---------------------------------------------------------------------------------------

	const decay = (parameter, from, to, start, length) => {
		parameter.setValueAtTime(from, start)
		parameter.exponentialRampToValueAtTime(to, start + length)
	}
	let hiss
	function noise(audio, start, length) {
		hiss ??= (() => {
			const buffer = audio.createBuffer(1, RATE * 2, RATE)
			const data = buffer.getChannelData(0)
			for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1
			return buffer
		})()
		const source = new AudioBufferSourceNode(audio, { buffer: hiss, loop: true })
		source.start(start, start % 1.7, length + 0.05)
		return source
	}
	const tone = (audio, type, start, length) => {
		const source = new OscillatorNode(audio, { type })
		source.start(start)
		source.stop(start + length + 0.05)
		return source
	}
	const shaped = (audio, source, out, level, start, length) => {
		const gain = new GainNode(audio, { gain: 0 })
		gain.gain.setValueAtTime(0, start)
		gain.gain.linearRampToValueAtTime(level, start + 0.002)
		gain.gain.exponentialRampToValueAtTime(1e-4, start + length)
		source.connect(gain).connect(out)
	}
	/** A held chord for a bed. It comes in over a quarter of its length and leaves over the first quarter of the next one. Notes are semitones, 60 is the middle C. */
	function pad(audio, out, at, length, notes, level = 0.2) {
		const edge = Float32Array.from({ length: 33 }, (_, index) => (level / notes.length) * Math.sin((Math.PI * index) / 64))
		const hand = new GainNode(audio, { gain: 0 })
		hand.gain.setValueCurveAtTime(edge, at, length / 4)
		hand.gain.setValueCurveAtTime(edge.toReversed(), at + length, length / 4)
		hand.connect(new BiquadFilterNode(audio, { type: 'lowpass', frequency: 1100, Q: 0.4 })).connect(out)
		for (const note of notes) for (const side of [-1, 1]) {
			const voice = tone(audio, 'triangle', at, length * 1.25)
			voice.frequency.value = 440 * 2 ** ((note - 69) / 12)
			voice.detune.value = side * 5
			voice.connect(new StereoPannerNode(audio, { pan: side * 0.5 })).connect(hand)
		}
	}
	/** Sounds made from physics instead of files: nothing to license, and each one lands on its own frame. */
	const SOUNDS = {
		tick: (audio, out, at) => shaped(audio, noise(audio, at, 0.03).connect(new BiquadFilterNode(audio, { type: 'bandpass', frequency: 3400, Q: 1.5 })), out, 0.9, at, 0.03),
		pop(audio, out, at) {
			const body = tone(audio, 'sine', at, 0.12)
			decay(body.frequency, 620, 170, at, 0.07)
			shaped(audio, body, out, 0.5, at, 0.11)
		},
		thud(audio, out, at) {
			const body = tone(audio, 'sine', at, 0.4)
			decay(body.frequency, 150, 44, at, 0.13)
			shaped(audio, body, out, 0.95, at, 0.38)
			shaped(audio, noise(audio, at, 0.06).connect(new BiquadFilterNode(audio, { type: 'lowpass', frequency: 700 })), out, 0.5, at, 0.06)
		},
		snap(audio, out, at) {
			const body = tone(audio, 'triangle', at, 0.06)
			decay(body.frequency, 1500, 320, at, 0.04)
			shaped(audio, body, out, 0.35, at, 0.06)
			shaped(audio, noise(audio, at, 0.04).connect(new BiquadFilterNode(audio, { type: 'highpass', frequency: 2400 })), out, 0.45, at, 0.035)
		},
		/** Loudest in the middle, so it belongs to the fastest frame of the movement. */
		whoosh(audio, out, at) {
			const start = Math.max(0, at - 0.22)
			const band = new BiquadFilterNode(audio, { type: 'bandpass', Q: 0.9, frequency: 260 })
			decay(band.frequency, 260, 2300, start, 0.24)
			band.frequency.exponentialRampToValueAtTime(420, start + 0.55)
			const gain = new GainNode(audio, { gain: 0 })
			gain.gain.setValueCurveAtTime(Float32Array.from({ length: 48 }, (_, index) => 0.8 * Math.sin((Math.PI * index) / 47) ** 3), start, 0.52)
			noise(audio, start, 0.55).connect(band).connect(gain).connect(out)
		},
		/** Grows for a second and stops dead on its mark. */
		rise(audio, out, at) {
			const start = Math.max(0, at - 1.2)
			const band = new BiquadFilterNode(audio, { type: 'bandpass', Q: 2.2, frequency: 300 })
			decay(band.frequency, 300, 5200, start, at - start || 0.01)
			const gain = new GainNode(audio, { gain: 0 })
			decay(gain.gain, 0.004, 0.55, start, at - start || 0.01)
			gain.gain.setValueAtTime(0, at)
			noise(audio, start, at - start).connect(band).connect(gain).connect(out)
		},
		bell: (audio, out, at, note = 78) => [1, 2.76, 5.4, 8.93].forEach((partial, index) => {
			const body = tone(audio, 'sine', at, 1.8)
			body.frequency.value = 440 * 2 ** ((note - 69) / 12) * partial
			shaped(audio, body, out, 0.22 / (index + 1), at, 1.7 / (index + 1))
		}),
	}

	/** Where the voice is, every 20 ms, from 0 to 1. Opens a little early and closes slowly, as a hand on a fader does. In a loop the end knows what comes next. */
	function presence(buffer, loops) {
		const step = RATE / 50
		const data = buffer.getChannelData(0)
		const level = Array.from({ length: Math.ceil(data.length / step) }, (_, index) => {
			let sum = 0
			for (let sample = index * step; sample < Math.min(data.length, (index + 1) * step); sample++) sum += data[sample] ** 2
			return Math.sqrt(sum / step) > 0.012 ? 1 : 0
		})
		const ahead = loops ? [...level, ...level.slice(0, 7)] : level
		const early = level.map((_, index) => Math.max(...ahead.slice(index, index + 7)))
		let hand = 0
		const ride = () => Float32Array.from(early, (target) => (hand += (target - hand) * (target > hand ? 0.35 : 0.06)))
		if (loops) ride()
		return ride()
	}

	/** Rides the fader as a person at the desk does: quiet words up, loud ones down, 7 dB at most, and the noise between them left alone. */
	function ridden(buffer) {
		const step = RATE / 50
		const data = buffer.getChannelData(0)
		const power = Float32Array.from({ length: Math.ceil(data.length / step) }, (_, index) => {
			let sum = 0
			for (let sample = index * step; sample < Math.min(data.length, (index + 1) * step); sample++) sum += data[sample] ** 2
			return sum / step
		})
		let hand = 1
		const forward = power.map((_, index) => {
			const near = [...power.subarray(Math.max(0, index - 20), index + 21)].filter((value) => value > 1.4e-4)
			if (near.length > 4) hand += (Math.min(2.2, Math.max(0.45, (0.11 / Math.sqrt(near.reduce((sum, value) => sum + value, 0) / near.length)) ** 0.8)) - hand) * 0.12
			return hand
		})
		// Smoothed in both directions, so the hand is already there when the loud word comes.
		for (let index = forward.length - 2; index >= 0; index--) forward[index] += (forward[index + 1] - forward[index]) * 0.88 * 0.5
		return forward
	}

	async function mix() {
		const length = Math.max(1, Math.round(seconds * RATE))
		const sources = items.filter(({ element }) => element.matches('audio, canvas[data-clip]') && !element.hasAttribute('muted'))
		const cues = [...main.querySelectorAll('[data-sound]')]
		if (!sources.length && !cues.length && !scores.length) return null
		// What still sounds when a loop ends is heard over its beginning.
		const loops = main.dataset.loop !== undefined
		const tail = loops ? Math.min(length, 5 * RATE) : 0
		const desk = new OfflineAudioContext(2, length + tail, RATE)
		const record = async (src, from, length, speed = 1) => {
			const bytes = await (await ask(`@sound?${new URLSearchParams({ src, from, speed, seconds: length })}`)).arrayBuffer()
			return bytes.byteLength > 100 ? desk.decodeAudioData(bytes) : null
		}
		const recordings = await Promise.all(sources.map(({ element, at, end, from, speed }) => record(element.dataset.clip ?? element.getAttribute('src'), from, end - at, speed)))
		const lane = (audio, index, out, level) => {
			const { element, at, end } = sources[index]
			const gain = new GainNode(audio, { gain: 0 })
			const volume = Number(element.dataset.volume ?? 1) * level
			const [fadeIn, fadeOut] = (element.dataset.fade ?? '.012').split(' ').map(Number)
			const stops = Math.min(end, at + recordings[index].duration)
			if (loops && !element.dataset.fade && element.dataset.duck !== undefined && at < HAIR && stops > seconds - HAIR) gain.gain.value = volume // a bed as long as the loop does not breathe at the join
			else {
				gain.gain.setValueAtTime(0, at)
				gain.gain.linearRampToValueAtTime(volume, at + fadeIn)
				gain.gain.setValueAtTime(volume, Math.max(at + fadeIn, stops - (fadeOut ?? fadeIn)))
				gain.gain.linearRampToValueAtTime(0, stops)
			}
			const source = new AudioBufferSourceNode(audio, { buffer: recordings[index] })
			source.connect(gain).connect(out)
			source.start(at)
			source.stop(stops)
		}
		/** People stand at different distances from the microphone. Brings each recording to the same strength. */
		const evened = (buffer) => {
			const data = buffer.getChannelData(0)
			const parts = []
			for (let start = 0; start + 4800 <= data.length; start += 4800) {
				let sum = 0
				for (let sample = start; sample < start + 4800; sample++) sum += data[sample] ** 2
				if (sum / 4800 > 3e-5) parts.push(sum / 4800)
			}
			const strength = Math.sqrt(parts.reduce((sum, part) => sum + part, 0) / (parts.length || 1))
			return strength ? Math.min(6, Math.max(0.2, 0.1 / strength)) : 1
		}

		const booth = new OfflineAudioContext(2, length, RATE)
		const clean = new BiquadFilterNode(booth, { type: 'highpass', frequency: 80 })
		clean.connect(booth.destination)
		sources.forEach(({ element }, index) => recordings[index] && element.dataset.duck === undefined && lane(booth, index, clean, evened(recordings[index])))
		const voice = await booth.startRendering()
		const present = presence(voice, loops)

		const spoken = new AudioBufferSourceNode(desk, { buffer: voice })
		const fader = new GainNode(desk)
		fader.gain.setValueCurveAtTime(ridden(voice), 0, seconds)
		spoken.connect(fader).connect(desk.destination)
		spoken.start()
		/** A fader that goes down by so many decibels while somebody speaks. */
		const under = (decibels) => {
			const depth = 1 - 10 ** (-Number(decibels) / 20)
			const hand = new GainNode(desk)
			hand.gain.setValueCurveAtTime(present.map((value) => 1 - value * depth), 0, seconds)
			hand.connect(desk.destination)
			return hand
		}
		sources.forEach(({ element }, index) => {
			if (recordings[index] && element.dataset.duck !== undefined) lane(desk, index, under(element.dataset.duck || 12), 0.55)
		})
		for (const { write, duck } of scores) await write(desk, under(duck), { ...SOUNDS, tone, noise, shaped, pad, sample: (src, from, length) => record(src, from, length) })
		// The same small room for every effect keeps them in one place.
		const room = new ConvolverNode(desk, { buffer: (() => {
			const buffer = desk.createBuffer(2, RATE * 0.45, RATE)
			for (const side of [0, 1]) buffer.getChannelData(side).forEach((_, index, data) => (data[index] = (Math.random() * 2 - 1) * Math.exp(-index / (RATE * 0.07))))
			return buffer
		})() })
		const wet = new GainNode(desk, { gain: 0.16 })
		room.connect(wet).connect(desk.destination)
		for (const element of cues) {
			const [name, late = 0, level = 1] = element.dataset.sound.trim().split(/\s+/)
			if (!SOUNDS[name]) {
				complain(`${named(element)}: no sound called ${name}. There are ${Object.keys(SOUNDS).join(', ')}`)
				continue
			}
			const item = home(element)
			const delay = motions.find(({ target }) => target === element)?.animation.effect.getTiming().delay ?? 0
			const at = item.at + delay / 1000 + Number(late)
			seek(Math.min(at + 0.05, seconds - 0.01))
			const { left, right } = element.getBoundingClientRect()
			const side = new StereoPannerNode(desk, { pan: Math.max(-0.7, Math.min(0.7, ((left + right) / width - 1) * 0.7)) })
			const out = new GainNode(desk, { gain: 0.42 * Number(level) })
			out.connect(side)
			side.connect(desk.destination)
			side.connect(room)
			SOUNDS[name](desk, out, at)
		}
		const mixed = await desk.startRendering()
		const whole = desk.createBuffer(2, length, RATE)
		for (const side of [0, 1]) {
			const [from, to] = [mixed, whole].map((buffer) => buffer.getChannelData(side))
			to.set(from.subarray(0, length))
			for (let sample = 0; sample < tail; sample++) to[sample] += from[length + sample]
		}
		return pressed(whole)
	}

	/** Holds the loud moments. Chrome's compressor starts closed and hands everything over 6 ms late, so it hears half a second of silence first, and what it adds is cut off. */
	async function pressed(whole) {
		const lead = RATE / 2
		const late = 0.006 * RATE
		const press = new OfflineAudioContext(2, lead + late + whole.length, RATE)
		const tape = new AudioBufferSourceNode(press, { buffer: whole })
		tape.connect(new DynamicsCompressorNode(press, { threshold: -12, ratio: 3, attack: 0.004, release: 0.12 })).connect(press.destination)
		tape.start(lead / RATE)
		const heard = await press.startRendering()
		for (const side of [0, 1]) whole.copyToChannel(heard.getChannelData(side).subarray(lead + late), side)
		return whole
	}

	function wav(buffer) {
		const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)]
		const view = new DataView(new ArrayBuffer(44 + left.length * 8))
		const text = (place, letters) => [...letters].forEach((letter, index) => view.setUint8(place + index, letter.charCodeAt()))
		text(0, 'RIFF')
		view.setUint32(4, 36 + left.length * 8, true)
		text(8, 'WAVEfmt ')
		view.setUint32(16, 16, true)
		view.setUint16(20, 3, true)
		view.setUint16(22, 2, true)
		view.setUint32(24, RATE, true)
		view.setUint32(28, RATE * 8, true)
		view.setUint16(32, 8, true)
		view.setUint16(34, 32, true)
		text(36, 'data')
		view.setUint32(40, left.length * 8, true)
		left.forEach((value, index) => {
			view.setFloat32(44 + index * 8, value, true)
			view.setFloat32(48 + index * 8, right[index], true)
		})
		return new Uint8Array(view.buffer)
	}

	// ---- The camera ----------------------------------------------------------------------------------

	const VERTEX = `#version 300 es
	out vec2 uv;
	void main() { vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2.; uv = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`
	const COMMON = `#version 300 es
	precision highp float;
	uniform sampler2D frame;
	uniform float t, count, share, grain, glow, flip;
	uniform vec2 size;
	in vec2 uv;
	out vec4 color;
	vec3 light(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
	vec3 code(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
	float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031 + fract(count * .61803)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
	vec3 at(vec2 p) { return textureLod(frame, p, 0.).rgb; }
	vec3 soft(vec2 p, float level) {
		vec2 s = exp2(level) / size; vec3 sum = vec3(0);
		for (int i = 0; i < 9; i++) sum += textureLod(frame, p + s * (vec2(i % 3, i / 3) - 1.), level).rgb * (i % 2 == 0 ? (i == 4 ? .25 : .0625) : .125);
		return sum;
	}`
	// Light adds up while the shutter is open, so the sum is made of light, not of screen values.
	const EXPOSE = `${COMMON} void main() { color = vec4(light(texture(frame, uv).rgb) * share, 1); }`
	const DEVELOP = (lens) => `${COMMON}
	${lens}
	void main() {
		vec2 p = vec2(uv.x, mix(uv.y, 1. - uv.y, flip));
		vec3 c = lens(p);
		if (glow > 0.) c = mix(c, (soft(p, 3.) + soft(p, 4.5) + soft(p, 6.)) / 3., glow);
		c = code(c);
		if (grain > 0.) {
			vec2 g = floor(p * size / 1.5);
			float bright = dot(c, vec3(.2126, .7152, .0722));
			c += grain * (chance(g) + chance(g + 71.7) - 1.) * (.35 + 2.6 * bright * (1. - bright));
		}
		color = vec4(c, 1);
	}`
	// Four samples travel in each pixel: first the full-size brightness, then color at half size, as video stores them.
	const PACK = `${COMMON}
	vec3 pixel(vec2 p) { return texture(frame, p / size).rgb; }
	const vec3 LUMA = vec3(.2126, .7152, .0722);
	void main() {
		vec2 place = floor(gl_FragCoord.xy);
		vec4 dots = vec4(chance(gl_FragCoord.xy), chance(gl_FragCoord.xy + 19.1), chance(gl_FragCoord.xy + 47.3), chance(gl_FragCoord.xy + 83.9));
		vec4 value;
		if (place.y < size.y) {
			for (int i = 0; i < 4; i++) value[i] = 16. + 219. * dot(pixel(vec2(place.x * 4. + float(i) + .5, place.y + .5)), LUMA);
		} else {
			for (int i = 0; i < 2; i++) {
				vec2 p = vec2(place.x * 4. + float(i) * 2., (place.y - size.y) * 2. + 1.);
				vec3 c = (pixel(p) + pixel(p + vec2(1, 0))) * .5;
				float y = dot(c, LUMA);
				value[i * 2] = 128. + 224. * (c.b - y) / 1.8556;
				value[i * 2 + 1] = 128. + 224. * (c.r - y) / 1.5748;
			}
		}
		color = (value + dots - .5) / 255.;
	}`

	/** Photographs the page: opens the shutter, lets it move, closes it, develops the picture and hands it over. */
	function camera() {
		if (!('drawElementImage' in CanvasRenderingContext2D.prototype)) throw new Error('this browser cannot draw HTML into a canvas. Use Chromium 157 or later')
		const canvas = Object.assign(document.createElement('canvas'), { width, height })
		canvas.setAttribute('content', 'drawable')
		canvas.style.cssText = `display: block; width: ${width}px; height: ${height}px`
		main.setAttribute('drawable', '')
		main.replaceWith(canvas)
		canvas.append(main)
		const gl = canvas.getContext('webgl2', { alpha: false, antialias: false })
		if (!gl?.getExtension('EXT_color_buffer_float')) throw new Error('this browser has no WebGL 2 with float buffers')
		gl.getExtension('EXT_float_blend')

		const program = (source) => {
			const linked = gl.createProgram()
			for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, source]]) {
				const shader = gl.createShader(kind)
				gl.shaderSource(shader, text)
				gl.compileShader(shader)
				if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`lens: ${gl.getShaderInfoLog(shader).trim()}`)
				gl.attachShader(linked, shader)
			}
			gl.linkProgram(linked)
			const places = new Map()
			return (values) => {
				gl.useProgram(linked)
				for (const [name, value] of Object.entries({ size: [width, height], ...values })) {
					if (!places.has(name)) places.set(name, gl.getUniformLocation(linked, name))
					Array.isArray(value) ? gl.uniform2f(places.get(name), ...value) : gl.uniform1f(places.get(name), value)
				}
				gl.drawArrays(gl.TRIANGLES, 0, 3)
			}
		}
		const sheet = (wide, high, inner, type, levels = 1) => {
			const texture = gl.createTexture()
			gl.bindTexture(gl.TEXTURE_2D, texture)
			gl.texStorage2D(gl.TEXTURE_2D, levels, inner, wide, high)
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
			const target = gl.createFramebuffer()
			gl.bindFramebuffer(gl.FRAMEBUFFER, target)
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
			return { texture, target, wide, high }
		}
		const onto = (page) => {
			gl.bindFramebuffer(gl.FRAMEBUFFER, page?.target ?? null)
			gl.viewport(0, 0, page?.wide ?? width, page?.high ?? height)
		}
		const lens = main.querySelector('script[type="x-shader/lens"]')?.textContent ?? 'vec3 lens(vec2 p) { return at(p); }'
		const [expose, finish, pack] = [EXPOSE, DEVELOP(lens), PACK].map(program)
		const scene = sheet(width, height, gl.RGBA8)
		const exposed = sheet(width, height, gl.RGBA16F, 0, 8)
		const print = sheet(width, height, gl.RGBA16F)
		const parcel = sheet(width / 4, height * 1.5, gl.RGBA8)
		const look = { grain: Number(main.dataset.grain ?? 0), glow: Number(main.dataset.glow ?? 0) }
		const open = Number(main.dataset.shutter ?? 180) / 360 / fps

		const painted = () => new Promise((done, failed) => {
			const late = setTimeout(() => failed(new Error('the page stopped painting')), 10_000)
			canvas.onpaint = () => {
				clearTimeout(late)
				done()
			}
			canvas.requestPaint()
		})
		const bodies = [...main.querySelectorAll('*')].filter((element) => !element.matches('script, style, audio, defs, defs *'))
		const drawings = [...main.querySelectorAll('canvas:not([data-clip], [data-solid], [data-solid] *)')]
		const fine = bodies.map((element) => (element.matches('[data-glass]') ? 2 : 1)) // the light on the edge of glass is a hairline, and wide steps leave grooves
		/** How far anything on screen moves while the shutter is open, in pixels. */
		const travel = (time) => {
			const seen = (element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
			const boxes = () => bodies.map((element) => (seen(element) ? element.getBoundingClientRect() : null))
			// A flood of color grows inside a box that stands still.
			const clips = () => bodies.map((element) => (seen(element) ? getComputedStyle(element).clipPath : '').match(/-?[\d.]+(?:px|%)/g))
			seek(time + open * 0.98)
			const [after, cut, later] = [boxes(), clips(), matter?.read(time + open * 0.98)]
			seek(time)
			const flood = clips().reduce((most, sizes, index) => sizes?.length === cut[index]?.length ? Math.max(most, ...(sizes ?? []).map((size, place) => Math.abs(parseFloat(size) - parseFloat(cut[index][place])) * (size.endsWith('%') ? height / 100 : 1))) : most, 0)
			return Math.max(flood, matter?.expose(matter.read(time), later) ?? 0, boxes().reduce((most, box, index) => {
				const then = after[index]
				if (!box || !then || Math.max(box.right, then.right) < 0 || Math.max(box.bottom, then.bottom) < 0 || Math.min(box.left, then.left) > width || Math.min(box.top, then.top) > height) return most
				return Math.max(most, fine[index] * Math.max(Math.abs(box.left - then.left), Math.abs(box.right - then.right), Math.abs(box.top - then.top), Math.abs(box.bottom - then.bottom)))
			}, 0))
		}

		/** Exposes one frame. A still page needs one look; a fast one as many as its longest step asks for. */
		async function shoot(frame, blurred = true) {
			const time = frame / fps
			await Promise.all(clips.map((clip) => clip.ready(frame)))
			const moved = blurred && open > 0 ? travel(time) : 0
			const drawn = blurred && open > 0 && drawings.some((element) => element.checkVisibility({ visibilityProperty: true }))
			const solid = blurred && matter?.read(time).some(Boolean)
			const looks = Math.min(48, Math.max(drawn ? 8 : solid ? 3 : 1, Math.ceil(moved / 3)))
			onto(exposed)
			gl.clearColor(0, 0, 0, 0)
			gl.clear(gl.COLOR_BUFFER_BIT)
			for (let index = 0; index < looks; index++) {
				seek(time + (open * index) / looks)
				matter?.draw(time + (open * index) / looks, index, looks)
				await painted()
				gl.bindTexture(gl.TEXTURE_2D, scene.texture)
				gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, main)
				onto(exposed)
				gl.enable(gl.BLEND)
				gl.blendFunc(gl.ONE, gl.ONE)
				expose({ share: 1 / looks })
				gl.disable(gl.BLEND)
			}
			gl.bindTexture(gl.TEXTURE_2D, exposed.texture)
			if (look.glow || lens.includes('soft(')) gl.generateMipmap(gl.TEXTURE_2D)
			return { ...look, t: time, count: frame }
		}

		const shelves = [0, 1, 2].map(() => {
			const buffer = gl.createBuffer()
			gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
			gl.bufferData(gl.PIXEL_PACK_BUFFER, width * height * 1.5, gl.STREAM_READ)
			gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
			return buffer
		})
		const breath = () => new Promise((done) => {
			const { port1, port2 } = new MessageChannel()
			port1.onmessage = done
			port2.postMessage(0)
		})
		/** Sends every frame from first to last, two on their way while the next one is exposed. */
		async function roll(first, last, blurred) {
			const travelling = []
			for (let frame = first; frame < last; frame++) {
				const values = await shoot(frame, blurred)
				onto(print)
				finish({ ...values, flip: 0 })
				onto(parcel)
				gl.bindTexture(gl.TEXTURE_2D, print.texture)
				pack(values)
				if (travelling.length === 2) await travelling.shift()
				const shelf = shelves[frame % 3]
				gl.bindBuffer(gl.PIXEL_PACK_BUFFER, shelf)
				gl.readPixels(0, 0, width / 4, height * 1.5, gl.RGBA, gl.UNSIGNED_BYTE, 0)
				gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
				const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
				gl.flush()
				travelling.push((async () => {
					while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await breath()
					gl.deleteSync(fence)
					const bytes = new Uint8Array(width * height * 1.5)
					gl.bindBuffer(gl.PIXEL_PACK_BUFFER, shelf)
					gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes)
					gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
					await ask(`@film/${frame - first}`, bytes)
				})())
			}
			await Promise.all(travelling)
		}
		/** One finished frame as a canvas that can be drawn elsewhere, before the next await. */
		async function still(frame, blurred) {
			const values = await shoot(frame, blurred)
			onto(null)
			finish({ ...values, flip: 1 })
			return canvas
		}
		return { roll, still }
	}

	// ---- The rehearsal: the same page, live ----------------------------------------------------------

	async function rehearse() {
		const screen = document.createElement('style')
		screen.textContent = 'body { background: #181818; height: 100vh; overflow: hidden } main { margin: 0 auto } #el-bar { position: fixed; inset: auto 0 0; width: 100%; margin: 0; z-index: 9 } #el-note { position: fixed; left: 8px; bottom: 26px; font: 13px ui-monospace, monospace; color: #ddd; z-index: 9; white-space: pre }'
		const bar = Object.assign(document.createElement('input'), { id: 'el-bar', type: 'range', min: 0, max: Math.round(seconds * fps) - 1, value: 0 })
		const note = Object.assign(document.createElement('div'), { id: 'el-note' })
		document.head.append(screen)
		document.body.append(bar, note)
		const fit = () => (main.style.zoom = Math.min(innerWidth / width, (innerHeight - 24) / height))
		addEventListener('resize', fit)
		fit()
		const buffer = await mix().catch((error) => void complain(String(error)))
		const speaker = new AudioContext()
		let playing
		let shown = -1
		const now = () => (playing ? Math.min(seconds - 1 / fps, playing.from + speaker.currentTime - playing.began) : Number(bar.value) / fps)
		const stop = () => {
			if (!playing) return
			bar.value = Math.floor(now() * fps)
			playing.source?.stop()
			playing = undefined
		}
		const start = async () => {
			await speaker.resume()
			const from = now() >= seconds - 2 / fps ? 0 : now()
			const source = buffer && new AudioBufferSourceNode(speaker, { buffer })
			source?.connect(speaker.destination)
			source?.start(0, from)
			playing = { source, from, began: speaker.currentTime }
		}
		const turn = async () => {
			const frame = Math.floor(now() * fps + HAIR)
			if (frame !== shown) {
				await Promise.all(clips.map((clip) => clip.ready(frame)))
				seek((shown = frame) / fps)
				matter?.draw(frame / fps)
				if (playing) bar.value = frame
				note.textContent = `${(frame / fps).toFixed(2)} s   space plays, arrows step\n${[...problems, ...doubts.map(([, text]) => text)].join('\n')}`
			}
			if (playing && frame >= Math.round(seconds * fps) - 1) stop()
			requestAnimationFrame(turn)
		}
		addEventListener('keydown', (event) => {
			if (event.code === 'Space') playing ? stop() : start()
			else if (/ArrowLeft|ArrowRight/.test(event.code)) {
				stop()
				bar.value = Number(bar.value) + (event.code === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 10 : 1)
			} else return
			event.preventDefault()
		})
		bar.addEventListener('pointerdown', stop)
		turn()
	}

	// ---- Opening -------------------------------------------------------------------------------------

	async function open() {
		main = document.querySelector('main') ?? document.body.appendChild(document.createElement('main'))
		;[width, height] = (main.dataset.size ?? '1080x1920').split('x').map(Number)
		fps = Number(main.dataset.fps ?? 30)
		if (!(Number.isFinite(fps) && fps > 0)) throw new Error('data-fps must be a positive frame rate')
		if (!(width > 0 && height > 0 && width % 4 === 0 && height % 4 === 0)) throw new Error(`data-size: ${width}x${height} must be multiples of 4`)
		Object.assign(main.style, { width: `${width}px`, height: `${height}px` })
		for (const video of main.querySelectorAll('video')) {
			const canvas = document.createElement('canvas')
			for (const { name, value } of video.attributes) canvas.setAttribute(name === 'src' ? 'data-clip' : name, value)
			canvas.classList.add('clip')
			video.replaceWith(canvas)
		}
		await Promise.all([...main.querySelectorAll('canvas[data-clip], audio')].map(async (element) => {
			const source = element.dataset.clip ?? element.getAttribute('src')
			lengths.set(element, await (await ask(`@length?${new URLSearchParams({ src: source })}`)).json())
			if (Number(element.dataset.out ?? 0) > lengths.get(element) + 0.05) complain(`${named(element)}: data-out is past the end, ${lengths.get(element).toFixed(2)} s`)
		}))
		split()
		await guion()
		plan()
		letter()
		await listen()
		for (const hook of hooks) hook.item = home(hook.element ?? main)
		await document.fonts.ready
		// Measure the actual font and line breaks at the delivery size. Preserve readable type or ask for a shorter line.
		const settled = Object.assign(document.createElement('style'), { textContent: 'main * { animation: none !important }' })
		document.head.append(settled) // type is fitted, and movements begin, from the page as it stands and not from its entrances
		for (const box of main.querySelectorAll('[data-fit]')) {
			let size = Math.floor(parseFloat(getComputedStyle(box).fontSize))
			let min = Math.ceil(Math.min(width, height) * 0.03)
			const fits = () => box.scrollWidth <= box.clientWidth && box.scrollHeight <= box.clientHeight
			if (fits()) continue
			while (min < size) {
				const trial = Math.ceil((min + size) / 2)
				box.style.fontSize = trial + 'px'
				if (fits()) min = trial
				else size = trial - 1
			}
			box.style.fontSize = min + 'px'
			if (!fits()) complain(`${named(box)}: split this line to fit the picture`)
		}
		await Promise.all([...document.images].map((image) => image.decode().catch(() => complain(`${named(image)}: the image does not load`))))
		if (!(seconds > 0 && Number.isFinite(seconds))) throw new Error('the film has no length. Give a section data-for, or main data-seconds')
		await develop()
		const solids = [...main.querySelectorAll('canvas[data-solid]')]
		if (solids.length) matter = await (await import(new URL('solid.js', here))).build(solids, { complain, named, home })
		const panes = [...main.querySelectorAll('[data-glass]')]
		const glass = panes.length && (await import(new URL('glass.js', here))).build(panes, { complain, named })
		rig() // now that the numbers of solids and glass have a value of their own
		if (glass) hooks.push({ item: items[0], draw: glass })
		settled.remove()
		// The camera takes the page inside a canvas, and an element that moves starts its animations again. They are gathered afterwards.
		if (asked.has('render')) film = camera()
		gather()
		seek(0)
		if (!film) return rehearse()
	}

	const loaded = new Promise((done) => (document.readyState === 'complete' ? done() : addEventListener('load', done)))
	const ready = loaded.then(open)
	// Whoever opened the page reports the failure; a person looking at it reads it on the page.
	ready.catch((error) => !asked.has('render') && document.body.prepend(Object.assign(document.createElement('pre'), { textContent: error.message })))

	window.stage = {
		spring,
		/** The same spring for scripts: takes progress from 0 to 1 and gives how far it got. */
		ease,
		/** The second of the film at which a named element, a beat or one of its words starts. For use inside stage.on and stage.score. */
		at(id) {
			if (!items) throw new Error(`stage.at('${id}') is not known until the film is planned. Ask inside stage.on or stage.score, or give the name itself to stage.move`)
			const { at, why } = anchor(id)
			if (at !== undefined) return at
			const element = document.getElementById(id)
			if (!element) throw new Error(`stage.at: ${id.includes('.') ? why : `nothing here is called ${id}`}`)
			return home(element).at
		},
		/** Takes one element through the film: [when, { x, y, scale, rotate, opacity, anything }, seconds, bounce]. Other names become CSS variables. 'fall' as the bounce gathers speed and stops dead. */
		move(target, stops) {
			moves.push({ target, stops })
		},
		simulate,
		/** Draws something at every moment. Time counts from the start of the section that holds the script. */
		on(draw, element = document.currentScript?.parentElement) {
			hooks.push({ draw, element })
		},
		/** Music written in code, from 0 to the end of the film. It goes down by so many decibels while somebody speaks. */
		score(write, duck = 0) {
			scores.push({ write, duck })
		},
		/** For the scripts of the skill. */
		studio: {
			async open() {
				// What was noticed on the way usually explains the failure.
				await ready.catch((error) => {
					throw new Error([...problems, error.message].join('. '))
				})
				const cuts = [...new Set(items.filter(({ element }) => element.matches(FLOW) && element.dataset.at === undefined).map(({ at }) => at))].sort((one, two) => one - two)
				return { width, height, fps, seconds, frames: Math.round(seconds * fps), cuts, problems: [...problems], doubts }
			},
			seek,
			named,
			items: () => items,
			roll: (first, last, blurred) => film.roll(first, last, blurred),
			still: (frame, blurred) => film.still(frame, blurred),
			async sound() {
				const buffer = await mix()
				if (buffer) await ask('@mix', wav(buffer))
				return { sound: Boolean(buffer), problems: [...problems] }
			},
		},
	}
})()
