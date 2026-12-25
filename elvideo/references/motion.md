# Motion

Load `<script src="stage.js"></script>` before `main`. The renderer supplies it. Word cues and things that cross the film are in [Guion](guion.md).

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
| On `main` | `data-size="1080x1920"`, `data-fps="30"`, `data-seconds` to fix the length, `data-grain=".03"`, `data-glow=".2"`, `data-shutter="180"` in degrees, `data-loop` |

CSS animations obey the same clock and count from the start of the closest timed element around them: `animation-delay: .3s` is .3 s into its section. `calc((var(--fall) - var(--at)) * 1s)` waits, inside another section, for the element called `fall`. Inside `stage.on` it is `stage.at('fall')`.

## Weight

Motion is believed when things weigh something. A cause, a blow, an answer:

```html
<style>
main { background: #1d3f6e }
.box { position: absolute; left: 325px; top: 1090px; width: 430px; height: 300px; background: #efe6d2; transform-origin: 50% 100%; animation: fall .34s cubic-bezier(.5, 0, 1, .6) both, land .4s var(--drop) .34s }
.table { position: absolute; top: 1390px; width: 100%; height: 90px; background: #0e1f38 }
@keyframes fall { from { translate: 0 -1500px; rotate: -9deg } }
@keyframes land { from { scale: 1.1 .78 } }
</style>
<main data-size="1080x1920" data-fps="30" data-seconds="3">
	<div id="world">
		<div class="table"></div>
		<div id="hit" class="box" data-at="1"></div>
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

- A fall speeds up and stops dead. The answer comes after it: it squashes, the table shakes, the neighbor hops, and any impact sound lands on the same frame.
- Arrive on a spring and leave with `var(--leave)`. `--glide` stops without passing its mark, `--snap` passes it by 5 % and `--drop` by 16 %. `stage.spring(.4)` makes another one.
- Try .5 to .8 s for a heavy arrival and .2 to .3 for a small response.
- The eye follows one thing. A 30 to 70 ms stagger can show which part moved the rest.
- The camera blurs what moves fast, so never draw that blur by hand. `data-shutter="0"` with `steps()` looks like stop motion.

## Words that act

A word can do what it says: *heavy* falls, *late* arrives late, *divorce* is torn in two. `data-split="chars"` or `"words"` wraps each piece in `.char` or `.word` with its place in `--i`, and the whole has `--count`. `animation: poke .16s var(--snap) calc(var(--i) * .07s) both` sets them off one by one.

Take the letters from the subject's own signs, labels, receipts or handwriting. A licensed font file sits beside the scene.

## Materials

Paper, chalk and print are worn, and one filter does it for letters and lines:

```html
<style>
main { background: #c8452d; color: #f3ead8; font: 900 330px/1 "Avenir Next Condensed", sans-serif }
h1 { position: absolute; left: 60px; top: 560px; filter: url(#worn) }
</style>
<main data-size="1080x1920" data-fps="30" data-grain=".05">
	<section data-for="2"><h1>PAID</h1></section>
	<svg width="0" height="0"><filter id="worn">
		<feTurbulence type="fractalNoise" baseFrequency=".19" numOctaves="3" seed="4" result="grit"/>
		<feDisplacementMap in="SourceGraphic" scale="10" result="edge"/>
		<feColorMatrix in="grit" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -8 5.7"/>
		<feComposite in="edge" operator="in"/>
	</filter></svg>
</main>
```

A lower frequency bites larger. A higher last number leaves more ink. Under a light, whatever stands on something needs a contact shadow.

## Depth

The same take twice, with words between them, puts a person in front of the words:

```html
<main data-size="1080x1920" data-fps="30">
	<video id="her" src="take.mp4" data-in="1" data-out="3"></video>
	<h1 style="position:absolute;left:60px;top:300px;font:900 300px sans-serif;color:#f4efe2">STILL<br>HERE</h1>
	<video src="take.mp4" data-in="1" data-out="3" data-at="#her" muted data-cutout></video>
</main>
```

The Mac makes the cutout, about .1 s a frame the first time. Check hair and fingers. A video fills its parent, so a positioned box makes it a window.

## The camera

- Put the world in one element and the captions in another. Push, pan and shake the world only.
- Move toward something, for a reason, and stop there. `data-zoom="1.6"` keeps the pixels a video needs to come 1.6 times closer.
- A lens is a function over the finished picture:

```html
<main data-size="1080x1920" data-fps="30">
	<section data-for="2" style="background:#c2973b;font:900 260px/1 sans-serif;padding:600px 60px;box-sizing:border-box">CRASH</section>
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

`stage.on((t, length) => { … }, element)` runs at every moment the shutter looks. `t` goes from 0 to `length` in the element's section. Draw from `t` alone. `Math.random()` repeats itself on every run, so draw chance once, outside.

The camera does not see your own WebGL canvas. Keep it out of the page and copy it: `stage.on((t) => { renderer.render(scene, camera); view.getContext('2d').drawImage(renderer.domElement, 0, 0) })`, with `view` a plain canvas in the page.

Transitions, timers, animated GIFs and frames from other sites run on their own clock and do not work. `preserve-3d` children are painted in page order, not by depth.

## When it is slow

A still picture takes one look and a fast one up to 48. Masks, filters and large shadows are painted again for each. Work on a piece with `--from` and `--to`.
