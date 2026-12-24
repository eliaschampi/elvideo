# Interface

For an app, a website, a component library or anything made of glass. The interface is the place where something happens. It is not the event.

1. **Build the one screen that matters** in HTML, three times its size, with the product's real colors, radii, font and words. Read them from its CSS or its site. A screenshot blurs and cannot answer.
2. **One panel fills the width.** Three controls at most, with content somebody would type. No lorem, no invented figures (F8).
3. **Something from outside touches it at a point:** a drop, a thumb, a key, a coin, a message that lands. The change starts at that point and runs over the rest.
4. **The panel answers like a thing.** It sinks, tips toward the blow, comes back on a spring.
5. **End on the state the buyer wants,** and hold it.

## Glass

`data-glass` turns an element into a thick sheet: its round edge bends the page behind it, its middle is frosted, its rim shines toward the lamp and what it holds stays sharp.

```html
<style>
main { background: radial-gradient(90% 60% at 0 0, #7a4dff, transparent), radial-gradient(90% 60% at 100% 40%, #0aa5ff, transparent), #1b0f3a; color: #fff; font: 650 60px/1.2 system-ui, sans-serif }
.behind { position: absolute; left: 60px; top: 460px; font: 900 420px/1 system-ui, sans-serif; color: #a98bff }
#card { position: absolute; left: 90px; top: 720px; width: 820px; height: 380px; padding: 70px; box-sizing: border-box; border-radius: 76px; background: #1a103855; box-shadow: 0 60px 120px -30px #0009; --frost: 13 }
</style>
<main data-size="1080x1920" data-fps="30" data-seconds="3">
	<div class="behind" aria-hidden="true">Hola</div>
	<div id="card" data-glass="50">Nueva tienda</div>
	<script>
	stage.move('#card', [
		[0, { y: 0, bend: 1 }],
		[1, { y: 34, bend: 2.4 }, .07],
		[1.07, { y: 0, bend: 1 }, .9, .6],
	])
	stage.move('main', [[0, { 'light-side': -42 }], [1, { 'light-side': 34 }, 1.6]])
	</script>
</main>
```

| On the sheet | |
| --- | --- |
| `data-glass="50"` | How wide the round edge is, in pixels. Empty, up to 44 |
| `--bend: 1` | How much the edge bends. Shake it with a blow. 0 is a flat pane |
| `--frost: 9` | How blurred the middle is. 0 is clear |
| `--light-side: -38` `--light-high: 48` | The lamp of the [solids](matter.md), so a drop and a panel share it |
| `background` `box-shadow` | Its tint and its shadow. Keep both clear |

- Put something with edges behind it: large letters, a photo, a thing. Over a flat color glass is a gray box.
- When words get lost on it, raise `--frost` and calm what lies behind before making the tint thicker. An opaque sheet is a card.
- `opacity`, `filter`, `mask`, `clip-path` or another sheet around it hides the page from it. Give them to the sheet itself or to what it holds. A field inside a card is plain clear color.
- Its size is read once. Move `scale`, never `width`. Bring it in by moving it: while it fades, the page shows twice, bent and straight.
- A round clear sheet that grows, with `--frost: 0` and `bend` going to 0, is a wave that bends the whole page.

## One color, the whole skin

Derive every color from one hue, `oklch(.54 .19 var(--h))`, and changing the brand is one number. To pass from one skin to the next, put both in the same place and open the second one from the point of contact with `clip-path: circle(calc(var(--open) * 1700px) at 700px 700px)`. Clear skins add up when they overlap: cut the same circle out of the first one with a `mask`.

A cursor blinks and stops while somebody types. Each letter lands on its key, and each key on a `tick`. The [mix](sound.md) has the bed.
