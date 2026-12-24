# Guion

Run `node scripts/start.mjs guion.txt scene.html` with a UTF-8 file, one beat per line. Add `--voice voz.wav --language es` for narration, `--words times.json` for supplied word times and `--music bed.wav` for a [mix](sound.md). Use `--size 1920x1080 --fps 30` for landscape. Edit the script inside the resulting HTML. The text file is only imported once.

```text
moves     | This mug survived *three* moves | boxes land on the table
turn 1.2  |                                 | nothing moves
cat       | Then we got a cat               | the paw pushes, slowly
```

- `name seconds | words | note`. Only the words are required. A plain line of text also works, and beats without a name are `b1`, `b2`… by their place. A beat without words needs its seconds.
- Start a name with an ASCII letter or `_`. Then digits and `-` also work. Notes show only in the rehearsal. Escape a literal pipe as `\|`.

The starter is a gray rehearsal: the words of each beat and, in a box, its note. Draw a beat by writing its `<section id="cat">`. For a film of type alone, restyle `<template data-each="rehearsal">` and leave `data-each` empty. Until then `look.mjs` lists what is not drawn. On a fixed box, `data-fit` shrinks type to fit after fonts load. Split a line if it gets too small.

## The clock

- **With a voice,** `<audio data-voice src="voice.wav">` sets every time, in the language of `<html lang>`. A beat starts on its first word and lasts until the next one. Beats without words take the pause, or follow the voice at the end. Seconds in the guion do not move the voice. Where nothing transcribes, use `data-words="words.json"` with `[[0.2,0.5,"Hola"],…]` in seconds.
- **Without one,** a beat lasts its seconds, or what a calm reader needs.
- Large mismatches stop the render. Listen at reported doubts about words, retakes or durations. `takes.mjs voice.wav --from 0 --to 9` prints the second of every word.

## What follows it

| Write | Gets |
| --- | --- |
| `<section id="cat">` | The start and the end of that beat, unless it has times of its own |
| `<h1 data-line>` | The words of the beat around it, each a `.word` with `--say` and `--said`. `*word*` is also `.key`. `data-line="cat"` names another beat |
| `data-at="#cat.pushed-.1"` | The moment a word is said. `#cat.no:2` is the second "no" |
| `stage.at('cat.pushed')` | The same second, inside `stage.on` or `stage.score` |

Check the action with `look.mjs scene.html --at 0,cat,cat.pushed+.1`. Names follow the voice even without a section. For MP4s use seconds.

## One thing through the whole film

`stage.move(element, stops)` carries an element across beats, on the clock of the film. A stop is `[when, values, seconds, bounce]`. The first one says where it begins; what it leaves out begins as the page has it. Values are `x`, `y`, `scale`, `rotate`, `opacity`. Any other name becomes a CSS variable, and a script of yours cannot also set it. In place of the bounce, `'fall'` gathers speed and stops dead: a blow, a drop, an exit. `stage.ease(bounce)` gives the same spring to your own drawings, from 0 to 1.

```html
<style>
main { background: #6a1fe0; color: #fff3d6; font: 900 130px/1.05 Rockwell, serif }
h1 { position: absolute; left: 80px; right: 80px; top: 300px }
.key { color: #ffd21f }
#cup { position: absolute; left: 380px; top: 1000px; width: 320px; height: 340px; background: #ff7a1a; border-radius: 20px 20px 70px 70px; transform-origin: 0 100% }
</style>
<main data-size="1080x1920" data-fps="30">
	<script type="text/guion">
	moves | This mug survived *three* moves | it hops
	cat | Then the cat pushed it | it leaves on the word
	end 1 | | an empty table
	</script>
	<div>
		<section id="moves"><h1 data-line></h1></section>
		<section id="cat"><h1 data-line></h1></section>
	</div>
	<div id="cup"></div>
	<script>
	stage.move('#cup', [
		[0, { x: 0, rotate: 0 }],
		['moves.three', { rotate: -8 }, .3, .5],
		['moves.moves', { rotate: 0 }, .4, .5],
		['cat.pushed', { x: -900, rotate: -90 }, .7],
	])
	</script>
</main>
```
