// elvideo glass: an element becomes a thick sheet of glass over whatever the page shows behind it. What it holds stays sharp.
// stage.js loads this file when the page has a [data-glass]. How to use it: references/interface.md.
import { NUMBERS, register } from './solid.js'

const THICK = 0.9 // the flat part under the round edge, in widths of that edge
const PRISM = [0.93, 1, 1.07] // red bends less than blue

/** How far sideways a ray travels inside the sheet, in widths of the edge. depth goes from 0, the rim, to 1, where the sheet turns flat. */
function shift(depth) {
	const rest = 1 - depth
	const high = Math.sqrt(1 - rest * rest)
	const slope = Math.atan2(rest, high)
	return (high + THICK) * Math.tan(slope - Math.asin(Math.sin(slope) / 1.5))
}
const MOST = shift(0)

/** Where each point takes its light from, as a picture: the way in red and green, and in blue how much of the sheet is frosted there. */
function chart(width, height, corners, edge) {
	const page = Object.assign(document.createElement('canvas'), { width, height })
	const pen = page.getContext('2d')
	const sheet = pen.createImageData(width, height)
	for (let y = 0, place = 0; y < height; y++) {
		for (let x = 0; x < width; x++, place += 4) {
			const [across, down] = [x + 0.5 - width / 2, y + 0.5 - height / 2]
			const corner = corners[down > 0 ? (across > 0 ? 2 : 3) : across > 0 ? 1 : 0]
			const [wide, high] = [Math.abs(across) - width / 2, Math.abs(down) - height / 2]
			const depth = corner - Math.hypot(Math.max(wide + corner, 0), Math.max(high + corner, 0)) - Math.min(Math.max(wide, high) + corner, 0)
			// A corner sharper than the edge is rounded inside, or a crease would cross it.
			const round = Math.max(corner, edge)
			const out = [Math.max(wide + round, 0) * Math.sign(across), Math.max(high + round, 0) * Math.sign(down)]
			const share = depth >= edge ? 0 : shift(Math.max(0, depth) / edge) / MOST / (Math.hypot(...out) || 1)
			const calm = Math.min(1, Math.max(0, (depth / edge - 0.4) / 0.6))
			// A picture has 256 steps for the way. Each point rounds its own way, so they do not show as teeth.
			const loose = ((52.9829189 * ((x * 0.06711056 + y * 0.00583715) % 1)) % 1) - 0.5
			sheet.data.set([127.5 - 127.5 * out[0] * share + loose, 127.5 - 127.5 * out[1] * share + loose, 255 * calm * calm * (3 - 2 * calm), 255], place)
		}
	}
	pen.putImageData(sheet, 0, 0)
	return page.toDataURL()
}

const node = (name, values = {}, ...inside) => {
	const made = document.createElementNS('http://www.w3.org/2000/svg', name)
	for (const [key, value] of Object.entries(values)) made.setAttribute(key, value)
	made.append(...inside)
	return made
}

/** What keeps the page behind from reaching an element, if anything does. */
function screened(element) {
	for (let holder = element.parentElement; holder && holder.tagName !== 'MAIN'; holder = holder.parentElement) {
		const style = getComputedStyle(holder)
		const cause = ['filter', 'backdropFilter', 'clipPath', 'maskImage'].find((name) => style[name] !== 'none') ?? (style.opacity !== '1' ? 'opacity' : style.mixBlendMode !== 'normal' ? 'mixBlendMode' : undefined)
		if (cause) return [holder, cause.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)]
	}
	return null
}

/** Prepares every sheet of the page and answers with what has to be done at each moment: --bend, --frost and the light can all move. */
export function build(elements, { complain, named }) {
	for (const [name, value] of Object.entries({ bend: 1, frost: 9, 'light-side': NUMBERS['light-side'], 'light-high': NUMBERS['light-high'] })) register(name, value, complain)
	const shelf = node('defs')
	const svg = node('svg', { width: 0, height: 0, style: 'position: absolute' }, shelf)
	document.querySelector('main').append(svg)
	const panes = elements.map((element, index) => {
		const [width, height] = [element.offsetWidth, element.offsetHeight]
		if (!width || !height) return void complain(`${named(element)}: data-glass needs a box with a size`)
		const [behind, cause] = screened(element) ?? []
		if (behind) complain(`${named(element)}: the page does not reach this glass, because ${named(behind)} has ${cause}. Put it on the glass itself or on what it holds`)
		const style = getComputedStyle(element)
		const short = Math.min(width, height)
		const corners = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((corner) => {
			const [text] = style[`border${corner}Radius`].split(' ')
			return Math.min(short / 2, (parseFloat(text) * (text.endsWith('%') ? short : 100)) / 100)
		})
		const edge = Math.min(short / 2, Number(element.dataset.glass) || Math.min(44, short / 4))
		const map = node('feImage', { width, height, preserveAspectRatio: 'none', result: 'map', href: chart(width, height, corners, edge) })
		const bends = PRISM.map((_, hue) => node('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G', result: `way${hue}` }))
		const only = (hue) => node('feColorMatrix', { in: `way${hue}`, result: `hue${hue}`, values: [0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((column) => Number(row === hue && column === hue)).join(' ')).join(' ') + ' 0 0 0 1 0' })
		const add = (one, two, result) => node('feComposite', { in: one, in2: two, operator: 'arithmetic', k2: 1, k3: 1, result })
		const blur = node('feGaussianBlur', { in: 'bent', result: 'soft' })
		const lit = ['toward', 'away'].map((result) => node('feColorMatrix', { in: 'map', result }))
		const thin = (exponent, amplitude, result, from) => node('feComponentTransfer', { ...(from && { in: from }), result }, node('feFuncA', { type: 'gamma', exponent, amplitude }))
		shelf.append(node('filter', { id: `el-glass-${index}`, filterUnits: 'userSpaceOnUse', x: 0, y: 0, width, height, 'color-interpolation-filters': 'sRGB' },
			map,
			...bends.flatMap((bend, hue) => [bend, only(hue)]), add('hue0', 'hue1', 'two'), add('two', 'hue2', 'steps'),
			node('feGaussianBlur', { in: 'steps', stdDeviation: 0.8, result: 'bent' }),
			blur, node('feColorMatrix', { in: 'map', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'calm' }), node('feComposite', { in: 'soft', in2: 'calm', operator: 'in', result: 'frosted' }),
			lit[0], thin(7, 7, 'line'), thin(2, 0.3, 'sheen', 'toward'), lit[1], thin(7, 3, 'exit'), // the rim shines toward the light, and less where the light leaves
			node('feMerge', {}, ...['bent', 'frosted', 'sheen', 'exit', 'line'].map((name) => node('feMergeNode', { in: name })))))
		element.style.backdropFilter = `url(#el-glass-${index})`
		return { element, edge, bends, blur, lit }
	})
	return () => {
		for (const pane of panes) {
			if (!pane) continue
			const style = getComputedStyle(pane.element)
			const told = ['bend', 'frost', 'light-side', 'light-high'].map((name) => parseFloat(style.getPropertyValue(`--${name}`)))
			if (told.join() === pane.told) continue
			pane.told = told.join()
			const [bend, frost, side, high] = told
			pane.bends.forEach((one, hue) => one.setAttribute('scale', 2 * MOST * pane.edge * bend * PRISM[hue]))
			pane.blur.setAttribute('stdDeviation', Math.max(0, frost))
			const [a, b] = [(side * Math.PI) / 180, (high * Math.PI) / 180]
			const [x, y] = [Math.sin(a) * Math.cos(b), -Math.sin(b)]
			pane.lit.forEach((one, back) => {
				const way = back ? 2 : -2
				one.setAttribute('values', `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${way * x} ${way * y} 0 0 ${-(way * (x + y)) / 2}`)
			})
		}
	}
}
