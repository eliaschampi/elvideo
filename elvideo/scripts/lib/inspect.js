// Measures a scene from inside its page: what can be read, what is covered, what stands still. look.mjs runs it.
window.photograph = async (frames, [width, height], part) => {
	const plate = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')
	plate.imageSmoothingQuality = 'high'
	for (const [index, frame] of frames.entries()) {
		const film = await window.stage.studio.still(frame, true)
		plate.drawImage(film, ...(part ?? [0, 0, film.width, film.height]), 0, 0, width, height)
		const blob = await new Promise((done) => plate.canvas.toBlob(done, 'image/jpeg', 0.88))
		await fetch(`@tile/${index}`, { method: 'POST', body: blob })
		await fetch('@progress', { method: 'POST' })
	}
}

window.inspect = async ({ width, height, fps, frames, glance, first, last }) => {
	const { stage: { studio }, painted } = window
	const main = document.querySelector('main')
	const leads = []
	const lead = (frame, message) => leads.push([Number((frame / fps).toFixed(2)), message])
	const quote = ({ words }) => `"${words.length > 30 ? `${words.slice(0, 28)}…` : words}"`
	const named = (text) => (text.words === undefined ? studio.named(text.owner) : `canvas${text.owner.id && `#${text.owner.id}`} ${quote(text)}`)
	/** Forty painted labels with one defect are one thing to fix, so they share a lead. */
	const flaws = {}
	const tell = (text, frame, message, kind, worth = 0) => (text.words === undefined ? lead(frame, `${named(text)}: ${message}`) : (flaws[kind] ??= []).push({ text, frame, message, worth }))
	let lastUpdate = performance.now()
	const progress = () => {
		if (performance.now() - lastUpdate < 5000) return
		lastUpdate = performance.now()
		return fetch('@progress', { method: 'POST' })
	}
	const step = Math.max(1, Math.round(fps / 6))
	const samples = []
	for (let frame = first; frame < last; frame += step) samples.push(frame)
	const page = (wide, high, often = true) => Object.assign(document.createElement('canvas'), { width: wide, height: high }).getContext('2d', { willReadFrequently: often })
	const pixels = async (context, frame) => {
		const { width: wide, height: high } = context.canvas
		context.imageSmoothingQuality = 'high'
		context.drawImage(await studio.still(frame, false), 0, 0, wide, high)
		return context.getImageData(0, 0, wide, high).data
	}

	// ---- Text: where it is, how large, for how long

	const bare = document.createElement('style')
	bare.textContent = 'main[data-bare] * { -webkit-text-fill-color: transparent !important }'
	document.head.append(bare)

	/** Each text people read as one thing. Text marked aria-hidden is decoration. */
	const texts = new Map()
	const owners = new WeakMap()
	const ownerOf = (node) => {
		let owner = node.parentElement
		if (owner.closest('script, style, template, [aria-hidden="true"]')) return null
		while (!owner.matches('.line') && getComputedStyle(owner).display.startsWith('inline') && owner.parentElement !== main) owner = owner.parentElement
		return owner
	}
	/** Shows one moment and finds its text nodes: a scene may write a number anew every time. */
	const turn = (frame) => {
		painted.round++
		studio.seek(frame / fps)
		for (const text of texts.values()) Object.assign(text, { nodes: [], now: undefined })
		canvases.forEach(listen)
		const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (!node.data.trim()) continue
			if (!owners.has(node)) owners.set(node, ownerOf(node))
			const owner = owners.get(node)
			if (!owner) continue
			if (!texts.has(owner)) texts.set(owner, { owner, nodes: [], seen: [], settled: [] })
			texts.get(owner).nodes.push(node)
		}
	}

	const spoken = /[\p{L}\p{N}].*[\p{L}\p{N}]/u // a lone letter is part of a round seal, or a drawing
	const shape = (words) => words.replace(/\s+/g, '').replace(/\d+/g, '0') // a number that counts is one text
	const spelled = (words) => shape(words).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
	const canvases = [...main.querySelectorAll('canvas:not([data-clip], [data-solid], [aria-hidden="true"])')]
	/** Finds the texts of a canvas. What follows on one line is one text, painted by words or letters. */
	function listen(canvas, index) {
		const box = canvas.getBoundingClientRect()
		if (!box.width) return // it only feeds a texture
		const page = new DOMMatrix([box.width / canvas.width, 0, 0, box.height / canvas.height, box.left, box.top])
		const { alpha } = standing(canvas, new Map())
		const lines = []
		for (const { words, round, size, dots: [start, end, ...corners] } of painted.runs(canvas).map((run) => painted.carry(run, page, alpha)).filter((run) => run.alpha >= 0.5)) {
			let line = lines.at(-1)
			if (!words.trim()) {
				if (line) line.words += ' '
				continue
			}
			// An outline or a shadow repeats the words in their place.
			if (line?.last === words && Math.hypot(start[0] - line.start[0], start[1] - line.start[1]) < size * 0.15) continue
			const turned = Math.atan2(end[1] - start[1], end[0] - start[0])
			const [across, down] = line ? [start[0] - line.end[0], start[1] - line.end[1]] : [Infinity, 0]
			const ahead = across * Math.cos(turned) + down * Math.sin(turned)
			const beside = Math.abs(down * Math.cos(turned) - across * Math.sin(turned))
			if (!(ahead > -size * 0.4 && ahead < size * 1.2 && beside < size * 0.2 && Math.abs(turned - line.turned) < 0.05 && Math.abs(size / line.size - 1) < 0.35)) lines.push((line = { words: '', size, turned, live: true, xs: [], ys: [] }))
			else if (ahead > size * (words.length > 1 ? 0.12 : 0.45)) line.words += ' '
			Object.assign(line, { words: line.words + words, size: Math.min(size, line.size), start, end, last: words, live: line.live && round === painted.round })
			for (const [x, y] of corners) line.xs.push(x), line.ys.push(y)
		}
		for (const { words: said, size, turned, live, xs, ys } of lines) {
			const words = said.trim().replace(/\s+/g, ' ')
			if (!spoken.test(words)) continue
			const key = `${index} ${shape(words)}`
			if (!texts.has(key)) texts.set(key, { owner: canvas, words, nodes: [], seen: [], settled: [] })
			const text = texts.get(key)
			text.counts ||= text.words !== words
			text.words = words
			text.now ??= { rows: [], words, size, live, tilted: Math.abs(turned) > 0.035 }
			const row = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) }
			const again = text.now.rows.findIndex((other) => shared(row, other) > area(row) / 2)
			text.now.rows[again < 0 ? text.now.rows.length : again] = row
			text.now.size = Math.min(size, text.now.size)
		}
	}

	/** How visible an element is now, and how much it is enlarged and turned. */
	function standing(element, known) {
		if (element === main || !element) return { alpha: 1, scale: 1, turn: 0 }
		if (known.has(element)) return known.get(element)
		const style = getComputedStyle(element)
		const above = standing(element.parentElement, known)
		const { a, b, c, d } = new DOMMatrix(style.transform)
		const own = style.scale === 'none' ? 1 : Number(style.scale.split(' ').at(-1))
		const state = { alpha: style.visibility === 'hidden' || style.display === 'none' ? 0 : above.alpha * Number(style.opacity), scale: above.scale * own * Math.sqrt(Math.abs(a * d - b * c)) * Number(style.zoom || 1), turn: above.turn + (parseFloat(style.rotate.split(' ').at(-1)) || 0) + (Math.atan2(b, a) * 180) / Math.PI }
		known.set(element, state)
		return state
	}

	const pen = page(1, 1)
	const inks = new Map()
	/** What of a row is ink, from top to bottom, 0 to 1. The rest is room for accents and tails. */
	function ink(node) {
		if (inks.get(node)?.data === node.data) return inks.get(node).share
		const style = getComputedStyle(node.parentElement)
		pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
		const text = { uppercase: node.data.toLocaleUpperCase(), lowercase: node.data.toLocaleLowerCase() }[style.textTransform] ?? node.data
		const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down, actualBoundingBoxAscent: high, actualBoundingBoxDescent: low } = pen.measureText(text)
		const share = [(up - high) / (up + down), (up + low) / (up + down)]
		inks.set(node, { data: node.data, share })
		return share
	}

	function measure({ nodes, now }) {
		if (now) return now
		const known = new Map()
		const rows = []
		let words = ''
		let size = Infinity
		let tilted = false
		for (const node of nodes) {
			const { alpha, scale, turn } = standing(node.parentElement, known)
			if (alpha < 0.5) continue
			tilted ||= Math.abs(turn) > 2
			const range = document.createRange()
			range.selectNodeContents(node)
			const [from, to] = ink(node)
			for (const { left, right, top: roof, height: room } of range.getClientRects()) {
				if (right - left < 1 || !node.data.trim()) continue
				const [top, bottom] = [roof + room * from, roof + room * to]
				const row = rows.find((other) => Math.min(bottom, other.bottom) - Math.max(top, other.top) > (bottom - top) / 2)
				if (row) Object.assign(row, { left: Math.min(left, row.left), top: Math.min(top, row.top), right: Math.max(right, row.right), bottom: Math.max(bottom, row.bottom) })
				else rows.push({ left, top, right, bottom })
			}
			if (node.data.trim()) size = Math.min(size, parseFloat(getComputedStyle(node.parentElement).fontSize) * scale)
			words += node.data
		}
		return { rows, words: words.trim().replace(/\s+/g, ' '), size, tilted }
	}
	const apart = (one, two) => one.rows.length === two.rows.length && one.words === two.words && one.rows.every((row, index) => ['left', 'top', 'right', 'bottom'].every((side) => Math.abs(row[side] - two.rows[index][side]) < 1.5))
	const area = ({ left, top, right, bottom }) => Math.max(0, right - left) * Math.max(0, bottom - top)
	const cross = (one, two) => ({ left: Math.max(one.left, two.left), top: Math.max(one.top, two.top), right: Math.min(one.right, two.right), bottom: Math.min(one.bottom, two.bottom) })
	const shared = (one, two) => area(cross(one, two))
	const covered = (rows, others) => rows.reduce((sum, row) => sum + others.reduce((part, other) => part + shared(row, other), 0), 0)
	const total = (rows) => rows.reduce((sum, row) => sum + area(row), 0)
	const frameBox = { left: 0, top: 0, right: width, bottom: height }

	/** The window an element is seen through: the frame, less what its ancestors crop with overflow, a mask or clip-path: inset(). */
	function opening(element) {
		let box = frameBox
		for (let holder = element; holder !== main; holder = holder.parentElement) {
			const { overflow, clipPath, maskImage } = getComputedStyle(holder)
			const inset = clipPath.match(/^inset\((.*?)(?: round .*)?\)$/)?.[1].split(' ')
			if (overflow === 'visible' && maskImage === 'none' && !inset) continue
			const { left, top, right, bottom } = holder.getBoundingClientRect()
			const [up = '0', across = up, down = up, back = across] = inset ?? []
			const vertical = (part) => (part.endsWith('%') ? (parseFloat(part) / 100) * (bottom - top) : (parseFloat(part) * (bottom - top)) / holder.offsetHeight)
			const horizontal = (part) => (part.endsWith('%') ? (parseFloat(part) / 100) * (right - left) : (parseFloat(part) * (right - left)) / holder.offsetWidth)
			box = cross(box, { left: left + horizontal(back), top: top + vertical(up), right: right - horizontal(across), bottom: bottom - vertical(down) })
		}
		return box
	}

	// What is seen besides words. A box with a text is that text, and one as large as the frame is the ground.
	const things = [...main.querySelectorAll('*')].filter((element) => {
		if (element.closest('script, style, template, audio, defs, [data-rehearsal]')) return false
		if (element.matches('svg, img, canvas')) return true
		const { backgroundColor, backgroundImage, borderTopWidth, boxShadow } = getComputedStyle(element)
		return !element.textContent.trim() && !element.closest('svg') && (backgroundImage !== 'none' || boxShadow !== 'none' || borderTopWidth !== '0px' || !/^rgba\(.*, 0\)$/.test(backgroundColor))
	})
	const seesThing = () => {
		const known = new Map()
		return things.some((element) => {
			const box = area(cross(element.getBoundingClientRect(), frameBox)) / (width * height)
			return box > 0.004 && (box < 0.9 || element.matches('svg, img, canvas')) && standing(element, known).alpha > 0.3
		})
	}
	// A drawing made for another shape can stay outside for the whole film.
	const absent = new Set([...things, ...main.querySelectorAll('svg :not(text, text *, defs *, clipPath *, mask *, pattern *, symbol *, marker *)')])
	const shown = new Set()
	const within = (rows) => covered(rows, [frameBox]) > Math.min(total(rows), width * height) * 0.05
	const wordy = []
	for (const frame of samples) {
		await progress()
		turn(Math.min(frame + 1, frames - 1))
		const next = new Map([...texts.values()].map((text) => [text, measure(text)]))
		turn(frame)
		for (const text of texts.values()) {
			const now = measure(text)
			if (!now.rows.length) continue
			shown.add(text)
			if (!within(now.rows)) continue
			text.seen.push(frame)
			if (next.has(text) && apart(now, next.get(text))) text.settled.push({ frame, ...now })
		}
		if (!seesThing()) wordy.push(frame)
		const known = new Map()
		for (const element of absent) {
			const box = element.getBoundingClientRect()
			if (!area(box) || standing(element, known).alpha < 0.3) continue
			shown.add(element)
			if (within([box])) absent.delete(element)
		}
	}
	const lost = [...shown].filter((one) => (one.nodes ? !one.seen.length : absent.has(one) && !absent.has(one.parentElement))).map((one) => (one.nodes ? named(one) : studio.named(one)))
	if (lost.length && !first && last === frames) lead(0, `${lost.slice(0, 4).join(', ')}${lost.length > 4 ? ` and ${lost.length - 4} more` : ''}: never in the frame. Place for this shape or take out`)
	const alone = (wordy.length * step) / fps
	if (texts.size > 2 && alone >= 3 && wordy.length > samples.length * 0.6 && !main.querySelector('script[type="x-shader/lens"], [data-rehearsal]')) lead(wordy[0], `words alone on a flat ground for ${alone.toFixed(1)} s. What does the viewer see happen?`)

	// A text that is typed or highlighted leaves pieces of itself. The whole answers for them.
	const halfway = ({ settled }) => settled[settled.length >> 1]
	for (const [key, text] of texts) {
		if (text.words === undefined) continue
		const now = halfway(text)
		const whole = (other) => other !== text && other.owner === text.owner && other.words && shape(other.words).includes(shape(text.words)) && (!now || (halfway(other) && covered(now.rows, halfway(other).rows) > total(now.rows) / 2))
		if ([...texts.values()].some(whole)) texts.delete(key)
	}
	// Nobody has to read what the voice is saying.
	const script = spelled([...document.querySelectorAll('script[type="text/guion"]')].map(({ textContent }) => textContent).join(' '))

	const small = Math.min(width, height) * 0.03
	const tall = height > width * 1.5
	const overlaps = new Set()
	for (const text of texts.values()) {
		if (!text.seen.length) continue
		const middle = (text.middle = halfway(text))
		if (!middle) {
			tell(text, text.seen[0], 'never stands still long enough to read', 'restless')
			continue
		}
		studio.seek(middle.frame / fps)
		if (covered(middle.rows, [opening(text.owner)]) < covered(middle.rows, [frameBox]) * 0.985) tell(text, middle.frame, 'something crops its letters. Look at accents and tails', 'cropped')
		if (middle.size < small) tell(text, middle.frame, `${Math.round(middle.size)} px is small on a phone. ${Math.round(small)} is the least, ${Math.round(small * 1.8)} is comfortable`, 'small', middle.size)
		if (covered(middle.rows, [frameBox]) < total(middle.rows) * 0.98) tell(text, middle.frame, 'the edge of the frame cuts it', 'edge')
		else if (tall) {
			// Each app draws its own buttons. These are the parts most of them cover.
			const zones = [['the top 8 %', { ...frameBox, bottom: height * 0.08 }], ['the bottom 20 %', { ...frameBox, top: height * 0.8 }], ['the right edge', { left: width * 0.88, top: height * 0.5, right: width, bottom: height * 0.8 }]]
			for (const [where, zone] of zones) if (covered(middle.rows, [zone]) > total(middle.rows) * 0.1) tell(text, middle.frame, `in ${where}, where apps put their own buttons and text`, where)
		}
		const time = ((text.counts ? text.seen : text.settled).length * step) / fps
		const needed = 0.3 + middle.words.length / 17
		if (!text.owner.closest('[data-captions], [data-spoken]') && !(text.words && script.includes(spelled(text.words))) && time < needed - step / fps) tell(text, text.seen[0], `still for ${time.toFixed(1)} s and needs ${needed.toFixed(1)} s to read`, 'brief', time - needed)
		for (const other of texts.values()) {
			if (other === text || other.owner.contains(text.owner) || text.owner.contains(other.owner)) continue
			const pair = [text, other].map(named).sort().join(' and ')
			if (overlaps.has(pair)) continue
			// The same words in the same place are one text in two parts. A tilted text's box is larger than its letters.
			const clash = text.settled.find((now) => !now.tilted && other.settled.some(({ frame, rows, words, tilted }) => frame === now.frame && !tilted && words !== now.words && covered(now.rows, rows) > Math.min(total(now.rows), total(rows)) * 0.2))
			if (!clash) continue
			overlaps.add(pair)
			lead(clash.frame, `${pair}: one on top of the other`)
		}
	}

	// ---- Contrast, read from the finished pixels

	const LINEAR = Float32Array.from({ length: 256 }, (_, value) => (value <= 10 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4))
	const light = (data, place) => 0.2126 * LINEAR[data[place]] + 0.7152 * LINEAR[data[place + 1]] + 0.0722 * LINEAR[data[place + 2]]
	const full = page(width, height)
	const waiting = [...texts.values()].filter(({ middle }) => middle && middle.live !== false) // a stored text is painted with its ground
	while (waiting.length) {
		await progress()
		const { frame } = waiting[0].middle
		const together = waiting.filter(({ settled }) => settled.some((now) => now.frame === frame))
		together.forEach((text) => waiting.splice(waiting.indexOf(text), 1))
		const written = await pixels(full, frame)
		main.dataset.bare = ''
		painted.hush = true
		const blank = await pixels(full, frame)
		painted.hush = false
		delete main.dataset.bare
		for (const text of together) {
			const { owner, settled } = text
			const dots = []
			let most = 0
			for (const { left, top, right, bottom } of settled.find((now) => now.frame === frame).rows) {
				for (let y = Math.max(0, Math.floor(top)); y < Math.min(height, bottom); y += 2) {
					for (let x = Math.max(0, Math.floor(left)); x < Math.min(width, right); x += 2) {
						const place = (y * width + x) * 4
						const [ink, paper] = [light(written, place), light(blank, place)]
						const change = Math.abs(written[place] - blank[place]) + Math.abs(written[place + 1] - blank[place + 1]) + Math.abs(written[place + 2] - blank[place + 2])
						if (change < 12) continue
						most = Math.max(most, change)
						dots.push([change, (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05)])
					}
				}
			}
			if (dots.length < 8) {
				text.unseen = true
				if (getComputedStyle(owner).webkitTextFillColor !== 'rgba(0, 0, 0, 0)') tell(text, frame, 'it is on the page and nobody can see it', 'unseen')
				continue
			}
			// The body of each letter counts, not its soft edge. The worst tenth decides, because one lost letter spoils a word.
			const ratios = dots.filter(([change]) => change > most * 0.6).map(([, ratio]) => ratio).sort((one, two) => one - two)
			const worst = ratios[Math.floor(ratios.length / 10)]
			if (worst < 3) tell(text, frame, `contrast ${worst.toFixed(1)} where it is weakest. 3 is the least, 4.5 reads in sunlight`, 'pale', worst)
		}
	}

	// ---- Faces

	const clips = studio.items().filter(({ element }) => element.matches('canvas[data-clip]'))
	const asked = clips.map((item) => ({ item, frames: samples.filter((frame, index) => index % 3 === 0 && frame / fps >= item.at && frame / fps < item.end) })).filter(({ frames: own }) => own.length && texts.size)
	const answers = asked.length ? await (await fetch('@faces', { method: 'POST', body: JSON.stringify(asked.map(({ item, frames: own }) => ({ src: item.element.dataset.clip, at: own.map((frame) => Number((item.from + (frame / fps - item.at) * item.speed).toFixed(2))) }))) })).json() : []
	const touched = new Set()
	for (const [index, { item, frames: own }] of asked.entries()) {
		const { element } = item
		for (const [order, boxes] of (answers[index] ?? []).entries()) {
			if (!boxes?.length) continue
			turn(own[order])
			const frame = element.getBoundingClientRect()
			const { objectFit, objectPosition } = getComputedStyle(element)
			const scale = [frame.width / element.width, frame.height / element.height]
			if (objectFit !== 'fill') scale.fill(Math[objectFit === 'contain' ? 'min' : 'max'](...scale))
			const place = objectPosition.split(' ').map((part) => parseFloat(part) / 100)
			const seen = opening(element)
			const faces = boxes.map(([x, y, wide, high]) => {
				const left = frame.left + (frame.width - element.width * scale[0]) * place[0] + x * element.width * scale[0]
				const top = frame.top + (frame.height - element.height * scale[1]) * place[1] + y * element.height * scale[1]
				return { left, top, right: left + wide * element.width * scale[0], bottom: top + high * element.height * scale[1] }
			}).filter((face) => shared(face, seen) > area(face) * 0.3).map((face) => cross(face, seen))
			for (const text of texts.values()) {
				const { rows } = measure(text)
				const face = faces.find((box) => rows.length && covered(rows, [box]) > area(box) * 0.04)
				if (!face || touched.has(text)) continue
				touched.add(text)
				tell(text, own[order], 'covers a face', 'face')
			}
		}
	}

	// ---- Movement

	// Every glance goes to one large picture, read once: each reading stops the graphics card.
	const [across, down] = glance
	const rows = Math.min(samples.length, Math.floor(8000 / down))
	const wall = page(across * Math.ceil(samples.length / rows), down * rows, false)
	wall.imageSmoothingQuality = 'high'
	// Reduced by halves: in one step the browser skips dots, and loses a small thing that trembles.
	const halves = []
	for (let half = 2; width / half > across * 2; half *= 2) halves.push(page(Math.round(width / half), Math.round(height / half), false))
	const reduced = (picture) => halves.reduce((from, half) => {
		half.drawImage(from, 0, 0, half.canvas.width, half.canvas.height)
		return half.canvas
	}, picture)
	const place = (index) => [across * Math.floor(index / rows), down * (index % rows), across, down]
	for (const [index, frame] of samples.entries()) {
		await progress()
		wall.drawImage(reduced(await studio.still(frame, false)), ...place(index))
	}
	const glances = new Uint8Array(samples.length * across * down)
	let colored = 0
	const strong = Array(12).fill(0) // by hue
	for (const index of samples.keys()) {
		const { data } = wall.getImageData(...place(index))
		for (let dot = 0; dot < across * down; dot++) {
			const [red, green, blue] = [data[dot * 4], data[dot * 4 + 1], data[dot * 4 + 2]]
			glances[index * across * down + dot] = 0.2126 * red + 0.7152 * green + 0.0722 * blue
			const [most, least] = [Math.max(red, green, blue), Math.min(red, green, blue)]
			if (most - least > 60) colored++
			if (most < 153 || least > most * 0.4) continue
			const hue = (most === red ? (green - blue) / (most - least) + 6 : most === green ? (blue - red) / (most - least) + 2 : (red - green) / (most - least) + 4) * 2
			strong[Math.round(hue) % 12]++
		}
	}
	const vivid = colored / glances.length
	const filmed = clips.some(({ element }) => element.dataset.speed !== '0') // a photo stands still
	if (!filmed && vivid < 0.06 && !main.querySelector('[data-rehearsal]')) lead(first, `only ${Math.round(vivid * 100)} % of the picture has color, the rest is pale, gray or black. Is that this subject, or a habit?`)
	const [loud, families] = [strong.reduce((sum, dots) => sum + dots, 0) / glances.length, strong.filter((dots) => dots > glances.length * 0.02).length]
	if (!filmed && families > 3 && loud > 0.3) lead(first, `${families} strong colors fill ${Math.round(loud * 100)} % of the picture. What does each one say? Drop those that say nothing`)
	await fetch('@glances', { method: 'POST', body: glances })

	// ---- The join of a loop

	let closes = false
	if (main.dataset.loop !== undefined && first === 0 && last === frames) {
		const small = page(Math.round(width / 4), Math.round(height / 4))
		const views = []
		for (const frame of [frames - 2, frames - 1, 0, 1]) views.push(await pixels(small, Math.max(0, frame)))
		const [before, across, after] = [0, 1, 2].map((index) => views[index].reduce((sum, value, dot) => sum + Math.abs(value - views[index + 1][dot]), 0) / views[index].length)
		closes = across < Math.max(before, after) * 1.6 + 0.6
		if (!closes) lead(frames - 1, `the loop jumps: from the last frame to the first the picture changes by ${across.toFixed(1)}, and by ${Math.max(before, after).toFixed(1)} between their neighbors`)
	}
	for (const [kind, list] of Object.entries(flaws)) {
		const [worst, ...rest] = list.filter(({ text }) => kind === 'unseen' || !text.unseen).sort((one, two) => one.worth - two.worth)
		if (worst) lead(worst.frame, `${named(worst.text)}: ${worst.message}${rest.length ? `. The same in ${rest.length} more: ${rest.slice(0, 5).map(({ text }) => quote(text)).join(', ')}${rest.length > 5 ? '…' : ''}` : ''}`)
	}
	const read = [...texts.values()].filter(({ seen }) => seen.length)
	const known = read.map(({ words = '' }) => spelled(words)).join(' ')
	const solids = [...main.querySelectorAll('[data-solid][data-text]')].map(({ dataset }) => dataset.text)
	return {
		leads, closes, step: step / fps,
		texts: read.map(({ seen }) => [seen[0] / fps, (seen.at(-1) + step) / fps]),
		painted: read.filter(({ words }) => words !== undefined).length,
		unread: [...new Set([...painted.all, ...solids].map((words) => words.trim()))].filter((words) => spoken.test(words) && !known.includes(spelled(words))).map((words) => quote({ words })),
	}
}
