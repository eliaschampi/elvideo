// Puts many moments on one picture: tiles with their times, and under them what a score shows, movement, sound, cuts and texts.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openPage } from './machine.mjs'

const safe = (text) => String(text).replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt()};`)

/** Four rows on the same clock: when each text shows, how much moves, how loud it is, and a line at every cut. */
export function strip({ seconds, from = 0, motion, step, levels, cuts, texts }, width) {
	const [TEXT, MOVE, SOUND, HIGH] = [22, 52, 46, 136]
	const x = (time) => (((time - from) / seconds) * width).toFixed(1)
	const every = [0.1, 0.5, 1, 2, 5, 10, 30, 60].find((unit) => seconds / unit <= 20) ?? 120
	const marks = Array.from({ length: Math.floor(seconds / every) + 1 }, (_, index) => from + index * every)
	const lanes = []
	const bars = texts.map(([start, end]) => {
		let lane = lanes.findIndex((free) => free <= start)
		if (lane === -1) lane = lanes.push(0) - 1
		lanes[lane] = end
		return lane < 4 ? `<rect x="${x(start)}" y="${2 + lane * 5}" width="${Math.max(2, x(end) - x(start))}" height="3.5" fill="#7fb8ff"/>` : ''
	})
	const most = Math.max(4, ...motion)
	const hill = motion.map((value, index) => `${x(from + index * step)},${(TEXT + MOVE - (value / most) ** 0.6 * (MOVE - 4)).toFixed(1)}`)
	const loud = Math.max(0.05, ...levels)
	const middle = TEXT + MOVE + SOUND / 2
	const wave = levels.map((value, index) => `M${(((index + 0.5) / levels.length) * width).toFixed(1)} ${(middle - (value / loud) ** 0.6 * (SOUND / 2 - 2)).toFixed(1)}V${(middle + (value / loud) ** 0.6 * (SOUND / 2 - 2) + 0.5).toFixed(1)}`)
	return `<svg width="${width}" height="${HIGH}" style="display:block;background:#101010;font:11px system-ui">
		<polygon points="0,${TEXT + MOVE} ${hill.join(' ')} ${width},${TEXT + MOVE}" fill="#e9a13b"/>
		<path d="${wave.join('')}" stroke="#59c48d" stroke-width="${Math.max(1, (width / levels.length) * 0.7).toFixed(1)}"/>${bars.join('')}
		${cuts.map((cut) => `<path d="M${x(cut)} 0V${HIGH - 16}" stroke="#fff" stroke-opacity=".55"/>`).join('')}
		${marks.map((mark) => `<text x="${Math.max(2, Math.min(width - 24, x(mark)))}" y="${HIGH - 4}" fill="#bbb">${Number(mark.toFixed(1))}</text>`).join('')}</svg>`
}

/** Lays the pictures out in rows and photographs the page. Each picture is a file with a label. */
export async function sheet(target, pictures, { columns, wide, below = '' }) {
	const folder = mkdtempSync(join(tmpdir(), 'elvideo-sheet-'))
	try {
		const path = join(folder, 'sheet.html')
		writeFileSync(path, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#2a2a2a;width:${columns * wide + (columns - 1) * 4}px}main{display:grid;grid-template-columns:repeat(${columns},${wide}px);gap:4px}figure{margin:0;position:relative}img{display:block;width:100%}figcaption{position:absolute;left:0;top:0;padding:1px 6px;background:#000c;color:#fff;font:600 14px/1.4 system-ui}svg{margin-top:4px}</style><main>${pictures.map(({ file, label }) => `<figure><img src="${pathToFileURL(file)}"><figcaption>${safe(label)}</figcaption></figure>`).join('')}</main>${below}`)
		const page = await openPage(pathToFileURL(path).href, { width: columns * wide + (columns - 1) * 4, height: 600 })
		try {
			writeFileSync(target, await page.photograph())
		} finally {
			await page.close()
		}
	} finally {
		rmSync(folder, { recursive: true, force: true })
	}
}
