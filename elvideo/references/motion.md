# Motion

The page is the film: HTML and CSS, a clock, and a camera that photographs them with a real shutter. Any look the web can draw, the film can have. Start from the subject, never from an effect.

## The clock

`section` and `video` follow each other inside one parent. Separate parents run side by side. Anything else is on screen as long as its parent.

| Attribute | Meaning |
| --- | --- |
| `data-for="2.5"` | How long it lasts |
| `data-in="46.9" data-out="50.6"` | The part of a recording |
| `data-speed="2"` | Twice as fast. `0` with `data-for` holds one frame |
| `data-at="1.2"` | Starts 1.2 s into its parent. With a sign, `-.2` counts from the end of the section or video before it |
| `data-at="#fall+.2"` | Starts .2 s after the element with that id. That one must come earlier in the page |
| `data-until="#end"` | Ends when that one starts |
| On `main` | `data-size="1080x1920"`, `data-fps="30"`, `data-seconds` to fix the length, `data-grain=".03"`, `data-glow=".2"`, `data-shutter="180"` in degrees |

CSS animations obey the same clock. Second 0 of an animation is the start of the closest timed element around it, so `animation-delay: .3s` means .3 s into its section. Every named element also gives the page its start: `calc((var(--fall) - var(--at)) * 1s)` waits, inside another section, for the one called `fall`. In scripts it is `stage.at('fall')`.

## Weight

Motion is believed when things weigh something. A cause, a blow, an answer:

```html
<style>
main { background: #a9c9bd; color: #1f3f66 }
.box { position: absolute; left: 325px; top: 1090px; width: 430px; height: 300px; background: #c49a68; transform-origin: 50% 100%; animation: fall .34s cubic-bezier(.5, 0, 1, .6) both, land .4s var(--drop) .34s }
.table { position: absolute; top: 1390px; width: 100%; height: 90px; background: #bb8147 }
@keyframes fall { from { translate: 0 -1500px; rotate: -9deg } }
@keyframes land { from { scale: 1.1 .78 } }
</style>
<main data-size="1080x1920" data-fps="30">
	<div id="world">
		<section data-for="1"><div class="table"></div></section>
		<section id="hit" data-for="2"><div class="table"></div><div class="box" data-sound="thud .34"></div></section>
	</div>
	<script>
	stage.on((t) => {
		const since = t - stage.at('hit') - .34
		const force = since < 0 ? 0 : 20 * Math.exp(-11 * since)
		world.style.translate = `${force * Math.sin(t * 91)}px ${force * Math.cos(t * 77)}px`
	})
	</script>
</main>
```

- A fall speeds up and stops dead. The answer comes after it: it squashes, the table shakes, the neighbor hops, and the sound is on the same frame.
- Arrive on a spring and leave with `var(--leave)`. `--glide` stops without passing its mark, `--snap` passes it by 5 % and `--drop` by 16 %. `stage.spring(.4)` makes another one.
- Large things take .5 to .8 s and small ones .2 to .3. Leaving takes half as long as arriving.
- The eye follows one thing. What belongs together starts 30 to 70 ms apart.
- Then hold still. People read and laugh while nothing moves. Text needs .3 s and one more second for every 17 letters.
- The camera blurs what moves fast by itself, so never draw blur by hand. `data-shutter="0"` with `steps()` looks like stop motion.

## Words that act

A word can do what it says: *heavy* falls, *late* arrives late, *divorce* is torn in two.

```html
<style>
main { background: #e9e2cf; color: #b3271a; font: 400 210px/1 "Marker Felt", "Comic Sans MS", cursive }
h1 { position: absolute; left: 80px; right: 80px; top: 620px }
.char { rotate: calc(sin(var(--i) * 2.4) * 11deg); animation: poke .16s var(--snap) calc(var(--i) * .07s) both }
@keyframes poke { from { opacity: 0; scale: .4 } }
</style>
<main data-size="1080x1920" data-fps="30">
	<section data-for="3"><h1 data-split="chars">a toddler was here</h1></section>
</main>
```

`data-split="chars"` or `"words"` wraps each piece in `.char` or `.word` with its place in `--i`; the whole has `--count`. Take the letters from the world of the subject: its signs, labels, receipts, handwriting. A font file must sit beside the scene, with a license for this use.

## Materials

Clean flat color looks like software. Things from the world are worn, uneven and lit from one side. Make the material once, in code:

```html
<style>
main { background: #3b3d40; color: #f3f0e6; font: 700 300px/1 "DIN Condensed", sans-serif }
h1 { position: absolute; left: 80px; top: 700px; -webkit-mask: var(--worn); mask: var(--worn) }
.chalk { position: absolute; left: 90px; top: 1040px; width: 600px; fill: none; stroke: #f3f0e6; stroke-width: 12; filter: url(#rough); overflow: visible }
</style>
<main data-size="1080x1920" data-fps="30" data-grain=".03">
	<section data-for="2"><h1>STOP</h1><svg class="chalk" viewBox="0 0 600 300"><ellipse cx="300" cy="120" rx="290" ry="100"/></svg></section>
	<svg width="0" height="0"><filter id="rough"><feTurbulence baseFrequency=".7" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter></svg>
	<script>
	const paint = Object.assign(document.createElement('canvas'), { width: 600, height: 600 }), pen = paint.getContext('2d')
	pen.fillRect(0, 0, 600, 600)
	pen.globalCompositeOperation = 'destination-out'
	for (let dot = 0; dot < 5000; dot++) {
		pen.globalAlpha = .3 + Math.random() * .6
		pen.beginPath()
		pen.arc(Math.random() * 600, Math.random() * 600, Math.random() ** 3 * 3.4, 0, 7)
		pen.fill()
	}
	document.documentElement.style.setProperty('--worn', `url(${paint.toDataURL()})`)
	</script>
</main>
```

A mask crops what leaves the element's box: leave padding for accents and tails. Everything that stands on something needs a contact shadow.

## Depth

The same take twice, with words between them, puts a person in front of the words:

```html
<main data-size="1080x1920" data-fps="30">
	<video id="her" src="take.mp4" data-in="1" data-out="3"></video>
	<h1 style="position:absolute;left:60px;top:300px;font:900 300px sans-serif;color:#f4efe2">STILL<br>HERE</h1>
	<video src="take.mp4" data-in="1" data-out="3" data-at="#her" muted data-cutout></video>
</main>
```

The Mac makes the cutout, some .1 s for each frame the first time. Look at hair and fingers before trusting it. A video fills its parent, so put it in a positioned box to make a window, and style it as any element: `filter`, `clip-path`, `mask`, blend modes, perspective.

## The camera

- Put the world in one element and the captions in another. Push, pan and shake the world only.
- Move toward something, for a reason, and stop there. `data-zoom="1.6"` on a video keeps the pixels needed to come 1.6 times closer.
- A lens is a function over the finished picture:

```html
<main data-size="1080x1920" data-fps="30">
	<section data-for="2" style="background:#e9e2cf;font:900 260px/1 sans-serif;padding:600px 60px;box-sizing:border-box">CRASH</section>
	<script type="x-shader/lens">
	vec3 lens(vec2 p) { // from 0,0 at the top left to 1,1. Colors are light: twice as bright is twice the number
		vec2 split = (p - .5) * .03 * smoothstep(.5, .55, t) * (1. - smoothstep(.55, .9, t));
		return vec3(at(p + split).r, at(p).g, at(p - split).b);
	}
	</script>
</main>
```

`at(p)` reads the picture, `soft(p, 4.)` reads it blurred, from 1 to 7. `t` is the second and `size` the pixels.

## Drawing in code

`stage.on((t, length) => { … }, element)` runs at every moment the shutter looks, with `t` counted from the start of the element's section. Draw from `t` alone. `Math.random()` repeats itself on every run, so draw chance once, outside.

The camera does not see a WebGL canvas that is in the page. Keep it out and copy it: `stage.on((t) => { renderer.render(scene, camera); view.getContext('2d').drawImage(renderer.domElement, 0, 0) })`, with `view` a plain canvas in the page.

Transitions are switched off, because they run on their own clock. Timers, animated GIFs and frames from other sites do not work either, and `preserve-3d` children are painted in page order, not by depth.

## When it is slow

A still picture takes one look and a fast one up to 48. Masks, filters and large shadows are painted again for each. Work on a piece with `--from` and `--to`, and render everything once at the end.
