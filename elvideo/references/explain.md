# Explain

For a voice or a text that explains, teaches or tells. The words say it and the picture does it: on each phrase something acts, in a world drawn once.

1. **Kit.** Three to five pieces: a phone, a card, a wave, a figure. Draw them all in one style and keep it to the end, at any size.
2. **Verbs.** Give each phrase one in the note of the [guion](guion.md): it rings, the charge lands, it is crossed out. A phrase without a verb keeps the last picture.
3. **Jobs.** A color that means someone means them to the end ([Direction](direction.md#a-film-not-slides)). What matters has the strongest contrast in the frame, light or dark.
4. **Depth.** With a lamp: a bright edge toward it, shade on the other side, haze between. Flat: overlap, size and empty space. One way for the whole film.
5. **Journey.** Put the world in one element larger than the frame and travel it with `stage.move`. Cut when the place changes.
6. **Captions.** The word being said is bright, the ones before it rest and one may keep a mark. `<audio data-voice src="voice.wav">` makes every beat follow a voice.

## Lines of light

An idea without a body still moves like something. Sound crowds and parts:

```html
<style>
main { background: radial-gradient(80% 46% at 50% 62%, #203a86, #070b1c); color: #fff; font: 700 92px/1.12 "Avenir Next", sans-serif }
h1 { position: absolute; left: 90px; right: 130px; top: 200px; font: inherit }
.word { animation: say .16s calc(var(--say) * 1s) both, rest .2s calc(var(--said) * 1s) forwards }
.key { color: #ffc861 }
@keyframes say { from { opacity: 0; filter: blur(12px) } }
@keyframes rest { to { opacity: .6 } }
</style>
<main data-size="1080x1920" data-fps="30" data-glow=".3">
	<script type="text/guion">
	air | A speaker only *pushes* air | the lines crowd and part
	ear | Your ear makes it *music* | they turn gold, each at its own height
	</script>
	<canvas id="lines" width="1080" height="1920"></canvas>
	<div><section id="air"><h1 data-line></h1></section><section id="ear"><h1 data-line></h1></section></div>
	<script>
	const pen = lines.getContext('2d')
	stage.on((t) => {
		pen.clearRect(0, 0, 1080, 1920)
		for (let x = 0; x < 1; x += .013) {
			const since = (cue) => Math.min(1, Math.max(0, (t - stage.at(cue)) * 2 - x)) // the wave takes its time to cross
			const push = since('air.pushes'), heard = since('ear.makes')
			const crowd = push * Math.cos(x * 26 - t * 9)
			const tall = 300 + 90 * crowd + 190 * heard * Math.sin(x * 90) * Math.sin(x * 17 + t * 5)
			const ink = pen.createLinearGradient(0, 1190 - tall, 0, 1190 + tall)
			for (const [stop, light] of [[0, 0], [.5, .55 + .3 * crowd + .15 * heard], [1, 0]]) ink.addColorStop(stop, `rgb(${110 + 145 * heard} ${170 + 30 * heard} ${255 - 158 * heard} / ${light})`)
			pen.fillStyle = ink
			pen.fillRect(60 + x * 960 + 26 * push * Math.sin(x * 26 - t * 9), 1190 - tall, 5, tall * 2)
		}
	})
	</script>
</main>
```

## A drawn place

One lamp lights everything. Here a person is a bell with a head, known by one thing, here a red hood. It walks, turns or lifts an arm, and a crowd is the same figure in other colors:

```html
<style>
main { background: linear-gradient(#0b1638, #33457f 40%, #d9875a 63%, #17294c 63.2%, #070d20); color: #fff; font: 700 84px/1.2 "Avenir Next", sans-serif }
h1 { position: absolute; left: 90px; right: 130px; top: 180px; font: inherit }
.word { animation: say .16s calc(var(--say) * 1s) both }
.key { outline: 4px solid #ffc861; outline-offset: 4px }
@keyframes say { from { opacity: 0; filter: blur(12px) } }
#beam { position: absolute; left: 560px; top: 270px; width: 760px; height: 920px; background: linear-gradient(90deg, #ffdf9a, #ffdf9a00); clip-path: polygon(0 49%, 100% 22%, 100% 78%, 0 51%); transform-origin: 0 50%; mix-blend-mode: screen }
</style>
<main data-size="1080x1920" data-fps="30" data-glow=".35">
	<script type="text/guion">
	climb | Every night *someone* climbs | a small figure with a lamp
	light | so that *nobody* gets lost | the beam comes down and finds a boat
	</script>
	<svg viewBox="0 0 1080 1920">
		<linearGradient id="side"><stop stop-color="#ffd9b0"/><stop offset=".5" stop-color="#9c8fae"/><stop offset="1" stop-color="#2c3157"/></linearGradient>
		<linearGradient id="rock" x2="0" y2="1"><stop stop-color="#6a5570"/><stop offset="1" stop-color="#0c1228"/></linearGradient>
		<radialGradient id="lamp"><stop stop-color="#fff3cf"/><stop offset=".3" stop-color="#ffc861aa"/><stop offset="1" stop-color="#ffc86100"/></radialGradient>
		<path id="boat" d="M930 1256h120l-26 36h-68Zm54-10v-82l46 82Z" fill="#ffe2ad"/>
		<path d="M0 1480Q180 1170 420 1160T700 1180Q900 1260 1080 1640V1920H0Z" fill="url(#rock)"/>
		<path d="M500 1170 528 780h64l28 390Z" fill="url(#side)"/>
		<path d="M516 780h88v-16h-14v-50l-30-40-30 40v50h-14Z" fill="#1b2146"/>
		<circle id="top" cx="560" cy="736" r="170" fill="url(#lamp)"/>
		<g id="her"><path d="M10 170Q12 70 45 60 78 70 80 170Z" fill="url(#side)"/><circle cx="45" cy="42" r="24" fill="#d99b76"/><path d="M18 50Q20 8 45 8t27 42L64 40Q45 24 26 40Z" fill="#a8323a"/><circle cx="92" cy="104" r="70" fill="url(#lamp)"/></g>
	</svg>
	<div id="beam"></div>
	<div><section id="climb"><h1 data-line></h1></section><section id="light"><h1 data-line></h1></section></div>
	<script>
	stage.move('#her', [[0, { x: 40, y: 1200 }], [.1, { x: 420, y: 1006 }, 2.3]])
	stage.move('#top', [[0, { opacity: 0 }], ['light.that', { opacity: 1 }, .3]])
	stage.move('#beam', [[0, { opacity: 0, rotate: -50 }], ['light.that', { opacity: .9, rotate: 38 }, 1.3]])
	stage.move('#boat', [[0, { opacity: .12 }], ['light.gets', { opacity: 1 }, .3]])
	</script>
</main>
```
