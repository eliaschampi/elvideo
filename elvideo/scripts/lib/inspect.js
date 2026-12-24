// Measures a scene from inside its page: what can be read, what is covered, what stands still. look.mjs runs it.
/** Pictures of some frames at the size of a tile, whole or only one part of them. */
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
	const { studio } = window.stage
	const main = document.querySelector('main')
	const leads = []
	const lead = (frame, message) => leads.push([Number((frame / fps).toFixed(2)), message])
	let lastUpdate = performance.now()
	const progress = () => {
		if (performance.now() - lastUpdate < 5000) return
		lastUpdate = performance.now()
		return fetch('@progress', { method: 'POST' })
	}
	const step = Math.max(1, Math.round(fps / 6))
	const samples = []
	for (let frame = first; frame < last; frame += step) samples.push(frame)
	const page = (wide, high) => Object.assign(document.createElement('canvas'), { width: wide, height: high }).getContext('2d', { willReadFrequently: true })
	const picture = async (context, frame, blurred) => {
		const film = await studio.still(frame, blurred)
		context.imageSmoothingQuality = 'high'
		context.drawImage(film, 0, 0, context.canvas.width, context.canvas.height)
		return context
	}

	// ---- Text: where it is, how large, for how long ----------------------------------------------------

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
	/** Shows one moment and finds the text nodes it has: a scene may write a number anew every time. */
	const turn = (frame) => {
		studio.seek(frame / fps)
		for (const text of texts.values()) text.nodes = []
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

	/** How visible an element is, how much its ancestors enlarge it and how many degrees they turn it, at the moment the page shows. */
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
	/** What of a row is ink, from its top to its bottom, 0 to 1. The rest is room for accents and tails this text may not have. */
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

	function measure({ nodes }) {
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

	// What is seen besides words. A box that holds a text is still that text, and a box as large as the frame is the ground.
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
	const wordy = []
	for (const frame of samples) {
		await progress()
		turn(Math.min(frame + 1, frames - 1))
		const next = new Map([...texts.values()].map((text) => [text, measure(text)]))
		turn(frame)
		for (const text of texts.values()) {
			const now = measure(text)
			if (!now.rows.length || covered(now.rows, [frameBox]) < total(now.rows) * 0.05) continue
			text.seen.push(frame)
			if (next.has(text) && apart(now, next.get(text))) text.settled.push({ frame, ...now })
		}
		if (!seesThing()) wordy.push(frame)
	}
	const alone = (wordy.length * step) / fps
	if (texts.size > 2 && alone >= 3 && wordy.length > samples.length * 0.6 && !main.querySelector('script[type="x-shader/lens"], [data-rehearsal]')) lead(wordy[0], `words alone on a flat ground for ${alone.toFixed(1)} s. What does the viewer see happen?`)

	const small = Math.min(width, height) * 0.03
	const tall = height > width * 1.5
	const overlaps = new Set()
	for (const text of texts.values()) {
		const name = studio.named(text.owner)
		const middle = text.settled[text.settled.length >> 1]
		if (!text.seen.length) continue
		if (!middle) {
			lead(text.seen[0], `${name}: never stands still long enough to read`)
			continue
		}
		text.middle = middle
		studio.seek(middle.frame / fps)
		if (covered(middle.rows, [opening(text.owner)]) < covered(middle.rows, [frameBox]) * 0.985) lead(middle.frame, `${name}: something crops its letters. Look at accents and tails`)
		if (middle.size < small) lead(middle.frame, `${name}: ${Math.round(middle.size)} px is small on a phone. ${Math.round(small)} is the least, ${Math.round(small * 1.8)} is comfortable`)
		if (covered(middle.rows, [frameBox]) < total(middle.rows) * 0.98) lead(middle.frame, `${name}: the edge of the frame cuts it`)
		else if (tall) {
			// Each app draws its own buttons. These are the parts most of them cover.
			const zones = [['the top 8 %', { left: 0, top: 0, right: width, bottom: height * 0.08 }], ['the bottom 20 %', { left: 0, top: height * 0.8, right: width, bottom: height }], ['the right edge', { left: width * 0.88, top: height * 0.5, right: width, bottom: height * 0.8 }]]
			for (const [where, zone] of zones) if (covered(middle.rows, [zone]) > total(middle.rows) * 0.1) lead(middle.frame, `${name}: in ${where}, where apps put their own buttons and text`)
		}
		const time = (text.settled.length * step) / fps
		const needed = 0.3 + middle.words.length / 17
		if (!text.owner.closest('[data-captions], [data-spoken]') && time < needed - step / fps) lead(text.seen[0], `${name}: still for ${time.toFixed(1)} s and needs ${needed.toFixed(1)} s to read`)
		for (const other of texts.values()) {
			if (other === text || other.owner.contains(text.owner) || text.owner.contains(other.owner)) continue
			const pair = [text, other].map(({ owner }) => studio.named(owner)).sort().join(' and ')
			if (overlaps.has(pair)) continue
			// The same words in the same place are one text drawn in two parts. The box around a tilted text is larger than its letters.
			const clash = text.settled.find((now) => !now.tilted && other.settled.some(({ frame, rows, words, tilted }) => frame === now.frame && !tilted && words !== now.words && covered(now.rows, rows) > Math.min(total(now.rows), total(rows)) * 0.2))
			if (!clash) continue
			overlaps.add(pair)
			lead(clash.frame, `${pair}: one on top of the other`)
		}
	}

	// ---- Contrast, read from the finished pixels ---------------------------------------------------------

	const LINEAR = Float32Array.from({ length: 256 }, (_, value) => (value <= 10 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4))
	const light = (data, place) => 0.2126 * LINEAR[data[place]] + 0.7152 * LINEAR[data[place + 1]] + 0.0722 * LINEAR[data[place + 2]]
	const full = page(width, height)
	const waiting = [...texts.values()].filter(({ middle }) => middle)
	while (waiting.length) {
		await progress()
		const { frame } = waiting[0].middle
		const together = waiting.filter(({ settled }) => settled.some((now) => now.frame === frame))
		together.forEach((text) => waiting.splice(waiting.indexOf(text), 1))
		const written = (await picture(full, frame, false)).getImageData(0, 0, width, height).data
		main.dataset.bare = ''
		const blank = (await picture(full, frame, false)).getImageData(0, 0, width, height).data
		delete main.dataset.bare
		for (const { owner, settled } of together) {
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
				if (getComputedStyle(owner).webkitTextFillColor !== 'rgba(0, 0, 0, 0)') lead(frame, `${studio.named(owner)}: it is on the page and nobody can see it`)
				continue
			}
			// The body of each letter counts, not its soft edge. The worst tenth decides, because one lost letter spoils a word.
			const ratios = dots.filter(([change]) => change > most * 0.6).map(([, ratio]) => ratio).sort((one, two) => one - two)
			const worst = ratios[Math.floor(ratios.length / 10)]
			if (worst < 3) lead(frame, `${studio.named(owner)}: contrast ${worst.toFixed(1)} where it is weakest. 3 is the least, 4.5 reads in sunlight`)
		}
	}

	// ---- Faces -------------------------------------------------------------------------------------------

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
				lead(own[order], `${studio.named(text.owner)}: covers a face`)
			}
		}
	}

	// ---- Movement ------------------------------------------------------------------------------------------

	// Every glance goes to one large picture that is read once at the end, because each reading stops the graphics card.
	const [across, down] = glance
	const rows = Math.min(samples.length, Math.floor(8000 / down))
	const wall = Object.assign(document.createElement('canvas'), { width: across * Math.ceil(samples.length / rows), height: down * rows }).getContext('2d')
	wall.imageSmoothingQuality = 'high'
	const place = (index) => [across * Math.floor(index / rows), down * (index % rows), across, down]
	for (const [index, frame] of samples.entries()) {
		await progress()
		wall.drawImage(await studio.still(frame, false), ...place(index))
	}
	const glances = new Uint8Array(samples.length * across * down)
	let colored = 0
	for (const index of samples.keys()) {
		const { data } = wall.getImageData(...place(index))
		for (let dot = 0; dot < across * down; dot++) {
			const [red, green, blue] = [data[dot * 4], data[dot * 4 + 1], data[dot * 4 + 2]]
			glances[index * across * down + dot] = 0.2126 * red + 0.7152 * green + 0.0722 * blue
			if (Math.max(red, green, blue) - Math.min(red, green, blue) > 60) colored++
		}
	}
	const vivid = colored / glances.length
	if (!clips.length && vivid < 0.06 && !main.querySelector('[data-rehearsal]')) lead(first, `only ${Math.round(vivid * 100)} % of the picture has color, the rest is pale, gray or black. Is that this subject, or a habit?`)
	await fetch('@glances', { method: 'POST', body: glances })

	// ---- The join of a loop ----------------------------------------------------------------------------------

	let closes = false
	if (main.dataset.loop !== undefined && first === 0 && last === frames) {
		const small = page(Math.round(width / 4), Math.round(height / 4))
		const views = []
		for (const frame of [frames - 2, frames - 1, 0, 1]) views.push((await picture(small, Math.max(0, frame), false)).getImageData(0, 0, small.canvas.width, small.canvas.height).data)
		const [before, across, after] = [0, 1, 2].map((index) => views[index].reduce((sum, value, dot) => sum + Math.abs(value - views[index + 1][dot]), 0) / views[index].length)
		closes = across < Math.max(before, after) * 1.6 + 0.6
		if (!closes) lead(frames - 1, `the loop jumps: from the last frame to the first the picture changes by ${across.toFixed(1)}, and by ${Math.max(before, after).toFixed(1)} between their neighbors`)
	}
	return { leads, closes, step: step / fps, texts: [...texts.values()].filter(({ seen }) => seen.length).map(({ seen }) => [seen[0] / fps, (seen.at(-1) + step) / fps]) }
}
