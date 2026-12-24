// Keep the first read small without losing the rest of a transcript or any measurements.
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function report(full, { brief, important = [], summary, pictures = [] }) {
	if (!brief) return console.log(full)
	const lines = [...important]
	let room = 1600
	let more = false
	for (const row of summary) {
		if (row.length + 1 > room) { more = true; break }
		lines.push(row)
		room -= row.length + 1
	}
	if (more || pictures.length > 1) {
		const file = join(mkdtempSync(join(tmpdir(), 'elvideo-report-')), 'report.txt')
		writeFileSync(file, full, { mode: 0o600 })
		lines.push(`Full report: ${file}`)
	}
	if (pictures.length) lines.push(pictures[0])
	console.log(lines.join('\n'))
}
