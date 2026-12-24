# Matter

A `<canvas data-solid>` is a thing with light on it. You write its shape and what it is made of. The stage brings the window, soft shadows, reflections, light through ice and the color of the page bouncing back.

```html
<style>main { background: #0fd3c0 } #pop { --wall: .7 }</style>
<main data-size="1080x1920" data-fps="30" data-seconds="2">
	<canvas data-solid id="pop"><script type="x-shader/solid">
	uniform float turn, bite;
	vec2 map(vec3 p) { // the distance to the thing, and which matter is there
		p.xz *= rot(turn);
		float ice = sdRoundBox(p, vec3(.38, .55, .15), .15);
		ice = smax(ice, bite - length(p - vec3(.4, .5, 0)), .03);
		float stick = sdRoundBox(p + vec3(0, .8, 0), vec3(.07, .3, .025), .025);
		return opU(vec2(ice, 1), vec2(stick, 2));
	}
	Matter matter(float id, vec3 p, vec3 n) { // no ?: between matters, WebGL refuses it
		if (id < 1.5) return jelly(hex(0xff1f4b));
		return matte(hex(0xf2b566));
	}
	</script></canvas>
	<script>
	stage.move('#pop', [
		[0, { turn: -.7, bite: 0 }],
		[.1, { turn: .35 }, 1, .3],
		[1.2, { bite: .27 }, .1],
	])
	</script>
</main>
```

- The canvas is 2 units tall with 0 in the middle, y up and z toward you. It fills its parent unless CSS says otherwise. Words go in front or behind by their order in the page.
- `uniform float turn` reads `--turn`, from `stage.move` or a CSS animation. `uniform vec3 skin` reads the color in `--skin`. `t` counts seconds in its section. `x y scale rotate opacity` move the canvas itself, so name a uniform `px`, `big`.
- Things that touch or shade each other go in one `map`: canvases do not see each other.
- The usual names are there: `sdSphere sdBox sdRoundBox sdEllipsoid sdTorus sdCapsule smin smax opU rot hash noise fbm`. Also `sdCylinder(p, radius, half)` and `sdCone(p, low, high, half)` along y, and `hex(0xff1f4b)`.
- **Letters.** `data-text="Hola"` on the canvas, in its own CSS `font`. `sdPuff(p, 1.)` inflates them like balloons, `sdText(p, .1, .02)` cuts them from a block with depth and a round edge. `look.mjs` cannot read them: check them in the sheet and give the canvas an `aria-label`.
- **Printed on it.** In `matter`, `word(p.xy) < 0.` is the ink of those letters. An `<img>`, `<svg viewBox>` or `<canvas>` put inside the solid is a label: `vec4 label = print(p.xy, .6)`, .6 wide, then `mix(cloth, label.rgb, label.a)`. The canvas is read at every moment: a face that blinks, a phone that plays its app. Around a can, `print(vec2(atan(p.x, p.z) * radius, p.y), .8)`. Repeat in `matter` the turns made in `map`, so the print travels with the thing.

| Matter | For |
| --- | --- |
| `matte(color)` | Clay, paper, wood, powder |
| `satin(color)` | Plastic, rubber, skin |
| `gloss(color)` | Glaze, candy, lacquer, anything wet |
| `metal(color)` | Gold, chrome |
| `jelly(color)` | Ice, gummies, wax, glass, juice |
| `lit(color)` | Embers, neon, a screen |

Change one with `Matter m = gloss(c); m.rough = .1; m.clear = .5; m.glow = c * .3; return m;`

| CSS on the canvas | The room |
| --- | --- |
| `--light-side: -38` `--light-high: 48` | Degrees. Left is negative, 180 is behind: ice and wax glow |
| `--light-soft: .35` `--light: #fff3e2` | From 0, hard sun, to 1, a cloudy day. Its color |
| `--wall: .5` `--ground: -.8` | A wall that far behind, or a floor at that height, takes the shadow over your page |
| `--room: #0fd3c0` `--lens: 30` | The color all around, by default the closest background. Degrees of view: 15 flattens, 60 bulges |

These names are taken, and all of them move with `stage.move`. Turn a thing 20 to 40 degrees so the light slides over it. Break large flat faces with a bevel, a drip, `fbm` in the color or the radius. Ten seconds of film take one to two minutes. `--draft` takes a fifth. Loops and `noise` in `map` cost the most: skip them while a plain box around them is far.

## Things that fall, pile up and swing

`stage.simulate(start, step)` runs physics that can be rewound. `step` changes the state by `dt` seconds. Ask for any second. For ropes, cloth and piles, keep each point's last place and correct the distances a few times in every step.

```html
<style>main { background: #2130e8 }</style>
<main data-size="1080x1920" data-fps="30" data-seconds="2">
	<canvas id="view" width="1080" height="1920"></canvas>
	<script>
	const pen = view.getContext('2d')
	const drops = stage.simulate(Array.from({ length: 13 }, (_, i) => ({ x: 120 + i * 70, y: -i * 190, v: 0 })), (all, dt) => {
		for (const drop of all) {
			drop.v += 5200 * dt
			drop.y += drop.v * dt
			if (drop.y > 1500) { drop.y = 1500; drop.v *= -.45 }
		}
	})
	stage.on((t) => {
		pen.clearRect(0, 0, 1080, 1920)
		pen.fillStyle = '#ffd60a'
		for (const { x, y } of drops(t)) { pen.beginPath(); pen.arc(x, y, 62, 0, 7); pen.fill() }
	})
	</script>
</main>
```
