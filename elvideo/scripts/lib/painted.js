// Notes the words a scene paints on its canvases, which keep only their dots. It runs before the scene's own scripts.
(() => {
	const sheets = new WeakMap()
	const runs = (canvas) => sheets.get(canvas)?.runs ?? []
	/** A run is one call: its words, their size, the ends of their line and the corners of their ink. This takes it to another surface. */
	const carry = (run, { a, b, c, d, e, f }, alpha) => ({ ...run, alpha: run.alpha * alpha, size: run.size * Math.sqrt(Math.abs(a * d - b * c)), dots: run.dots.map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]) })
	const painted = (window.painted = { round: 0, hush: false, all: new Set(), runs, carry })

	const notes = {
		drawImage(context, source, x, y, ...rest) {
			const { width, height } = source
			const [left, top, wide, high, toX, toY, toWide, toHigh] = rest.length > 2 ? [x, y, ...rest] : [0, 0, width, height, x, y, rest[0] ?? width, rest[1] ?? height]
			const place = context.getTransform().translate(toX, toY).scale(toWide / wide, toHigh / high).translate(-left, -top)
			const inside = runs(source).filter(({ dots: [[from, line], [to]] }) => from + to >= left * 2 && from + to <= (left + wide) * 2 && line >= top && line <= top + high)
			return inside.map((run) => carry(run, place, context.globalAlpha))
		},
		fillText(context, text, x, y, most = Infinity, ink = context.fillStyle) {
			const words = String(text)
			const box = context.measureText(words)
			const share = Math.min(1, most / box.width)
			const [from, to, high, low] = [x - box.actualBoundingBoxLeft * share, x + box.actualBoundingBoxRight * share, y - box.actualBoundingBoxAscent, y + box.actualBoundingBoxDescent]
			if (!context.canvas.closest?.('[aria-hidden="true"]')) painted.all.add(words)
			const run = { words, round: painted.round, alpha: Number(String(ink).match(/^rgba\(.*, ([\d.]+)\)$/)?.[1] ?? 1), size: parseFloat(context.font.match(/[\d.]+(?=px)/)), dots: [[from, y], [to, y], [from, high], [to, high], [to, low], [from, low]] }
			return [carry(run, context.getTransform(), context.globalAlpha)]
		},
		strokeText: (context, text, x, y, most) => notes.fillText(context, text, x, y, most, context.strokeStyle),
	}
	for (const { prototype } of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) {
		for (const name of ['clearRect', 'drawImage', 'fill', 'fillRect', 'fillText', 'putImageData', 'stroke', 'strokeText']) {
			const paint = prototype[name]
			prototype[name] = function (...given) {
				const { canvas } = this
				const found = notes[name]?.(this, ...given) ?? []
				// The first mark of a round starts a canvas anew. One painted long ago keeps what it says.
				if (sheets.get(canvas)?.round !== painted.round) sheets.set(canvas, { round: painted.round, runs: [] })
				runs(canvas).push(...found)
				if (!(painted.hush && name.endsWith('Text'))) return paint.apply(this, given)
			}
		}
	}
})()
