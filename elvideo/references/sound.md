# Sound

## Voice

Keep the original delivery when it matters. For a new recording, give the speaker short lines and leave a pause before the turn. For a requested synthetic voice use an authorized tool and a voice cleared for the intended use. Confirm before saving or cloning a voice, spending or uploading. The skill itself accepts local files.

Use `start.mjs guion.txt scene.html --voice voice.wav --language es`. Add `--words words.json` for word times supplied as `[[0.2,0.5,"Hola"],…]`. The written script controls spelling. Listen at reported mismatches. A cut that loses a syllable may still produce a plausible transcript.

Keep macOS `say` out of client deliverables unless the applicable voice license explicitly covers that use. A test fixture grants no rights for publication.

## Mix

The mixer filters rumble on voices, evens levels and rides changes in volume. The encoder aims for −14 LUFS with headroom for AAC. Transients and silence can move the result. Measure the actual MP4.

| On a recording | Use |
| --- | --- |
| `muted` | Picture only |
| `data-volume=".6"` | Relative level |
| `data-fade=".4 1"` | Fade in and out in seconds |
| `<audio src="bed.wav" data-duck="12">` | A cleared bed, lowered by 12 dB under speech |
| `<audio src="hit.wav" data-at="#turn" data-duck="0">` | An isolated effect on the cut, outside the speech processor |

`data-sound="thud .34 .8"` on an element plays a made sound .34 s after it starts, at .8 of its level. The made sounds are `tick`, `pop`, `thud`, `snap`, `whoosh`, `rise` and `bell`. They follow their element. Keep quiet where it sets up an impact.

## A bed made in code

`stage.score(write, 10)` writes music with Web Audio over the whole film and lowers it by 10 dB under speech. `pad(audio, out, second, length, notes, level)` holds a chord that fades into the next one, with 60 as the middle C. The made sounds take `(audio, out, second)`, and `bell` a note too: choose one of the chord. Others are built with `shaped(audio, source, out, level, second, length)`, a blow that dies away, over `tone(audio, 'sine', second, length)` or `noise(audio, second, length)`. `sample(src, from, length)` reads a recording. With `data-loop` on `main`, what still rings at the end sounds over the beginning.

```html
<style>
main { background: #ff5a36 }
#sun { position: absolute; left: 340px; top: 700px; width: 400px; height: 400px; border-radius: 50%; background: #ffe14d }
</style>
<main data-size="1080x1920" data-fps="30" data-seconds="8" data-loop>
	<div id="sun"></div>
	<script>
	stage.on((t) => { sun.style.scale = 1 + .3 * Math.sin(t * Math.PI / 2) })
	stage.score((audio, out, { pad, bell }) => {
		for (const [bar, notes] of [[45, 52, 57, 60], [41, 48, 57, 64]].entries()) pad(audio, out, bar * 4, 4, notes)
		bell(audio, out, 4, 72)
	}, 10)
	</script>
</main>
```

Chords change where the picture changes. A bed that nobody has heard is a guess: say so, or ask who can listen.

## Lead the cut

Let the next voice arrive .4 seconds before its picture. Take the same amount from the source to keep lips in sync.

```html
<main data-size="1080x1920" data-fps="30">
	<video src="a.mp4" data-in="0" data-out="1.5"></video>
	<video id="answer" src="b.mp4" data-in="1" data-out="2.8" muted></video>
	<audio src="b.mp4" data-in=".6" data-out="2.8" data-at="#answer-.4"></audio>
</main>
```

## The sounds of the thing itself

`takes.mjs` lists sharp sounds in a wordless recording. Match the latch, tap or impact to the frame of contact. A short slice can travel with an object.

```html
<main data-size="1080x1920" data-fps="30">
	<video src="b.mp4" data-for="2.5" muted></video>
	<audio src="b.mp4" data-at="1" data-in="1" data-for=".3" data-duck="0"></audio>
</main>
```

Check the first and last syllables, consonants under effects, audible edits and the end of each fade. Only claim a listening check if you actually heard the export.
