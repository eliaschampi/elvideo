# Photos

When a film sells or proves something, its real photo persuades more than anything drawn. Never generate a thing that exists: people notice. To explain or tell, [draw](explain.md).

1. **Find.** Supplied files first. Then the brand's own catalog at full size. Then a library whose license covers this film. Keep each original with its address and permission (F9). If nothing shows the thing, ask for a phone photo taken beside a window. HEIC becomes JPEG with `sips -s format jpeg a.heic --out a.jpg`.
2. **Choose.** Open every photo. Look for one clear light, an angle that shows what the line says and enough pixels for its space. One good photo gives three shots: whole, detail and edge.
3. **Color.** Pick it from the photos: the ground from a wall, a table or a leaf, then the letters and the accent, each with its [job](direction.md#a-film-not-slides).
4. **Join.** Shared grain, and an ink or a shadow, make photo and letters one page.
5. **Move.** Photos that take turns with a slow zoom are slides. Let something of the subject act on them: a cable that runs from one to the next, a stamp, a word that covers. A product keeps its shape and its light (F8).

## Printed in one ink

A photo is a video that holds one frame. On a Mac `data-cutout` lifts the thing off its background, and `multiply` prints it on whatever lies behind:

```html
<style>
main { background: #b9d7ea; color: #12324f; font: 900 236px/.84 "Avenir Next Condensed", sans-serif }
h1 { position: absolute; left: 70px; top: 200px }
.ink { position: absolute; left: 150px; top: 600px; width: 780px; height: 780px; border-radius: 50%; background: #ffb52e }
#thing { position: absolute; left: 60px; top: 560px; width: 960px; height: 900px; mix-blend-mode: multiply; filter: grayscale(1) contrast(1.35) brightness(1.15) }
</style>
<main data-size="1080x1920" data-fps="30" data-seconds="3" data-grain=".08">
	<h1>FORTY<br>WINTERS</h1>
	<i class="ink"></i>
	<div id="thing"><video src="coat.jpg" data-speed="0" data-for="3" muted data-cutout></video></div>
	<script>stage.move('#thing', [[0, { scale: .9, rotate: -6 }], [0, { scale: 1, rotate: 0 }, 1.4, .3]])</script>
</main>
```

Take the technique, and the layout from your subject.

- **In color.** Replace `multiply` and its filter with `filter: drop-shadow(0 30px 24px #0006)`.
- **As a print.** An `<img>` in a tilted box with `overflow: hidden`, a pale edge and a shadow keeps its background. Letters may cross the edge.
- **Without a Mac.** A catalog photo on white disappears into the page with `multiply` alone.
- Check the cut edges with `look.mjs scene.html --at 1 --part x,y,width,height`.
