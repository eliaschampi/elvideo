# Sound

A film has to work mute, because many first seconds are. Then sound makes it land.

## What the mix already does

Rumble under 80 Hz goes. Every recording comes to the same strength, and a fader rides quiet words up and loud ones down, 7 dB at most. Music goes down while somebody speaks. The film leaves at −14 LUFS with its peaks under −1 dBTP. Do not do any of this again by hand.

| On the element | Does |
| --- | --- |
| `muted` | Keeps the picture only |
| `data-volume=".6"` | Its level next to the others |
| `data-fade=".4 1"` | Seconds to come in and to go out |
| `<audio src="song.wav" data-duck="12">` | Music, 12 dB lower under the voice |
| `data-sound="thud .34 1.2"` | A made sound, the seconds it waits after the element starts to move, its level |

The made sounds are `tick`, `pop`, `thud`, `snap`, `whoosh`, `rise` and `bell`. They come from physics, not from files, so there is nothing to license, and each one is heard from the side where its element is. Use them for what touches, lands or breaks. A whoosh on every cut is the sound of a template.

## The voice

1. **The person's own.** Nothing else sounds like them. A phone at a hand's width, in a room with clothes and curtains, is enough. Give them the text in short lines, written the way they talk, and ask for the whole thing twice.
2. **A voice already recorded.** Search the takes before writing a script. People say it better when they are not reading.
3. **A synthetic one**, when the person chooses it and its license covers this use.

| Synthetic voice | Price | For a business |
| --- | --- | --- |
| Qwen3-TTS, Kokoro | Free, on this computer, after a large download | Yes, Apache-2.0 |
| ElevenLabs | From 6 USD a month | On a paid plan. What was made on the free one stays without commercial rights |
| F5-TTS, XTTS-v2 | Free | No |
| The Mac's own `say` | Free | No. Apple allows personal, non-commercial use. Good for timing a draft |

Checked in December 2026: read the license again before relying on it. Ask before downloading or paying (F10). A synthetic voice comes in as any recording, `<audio src="voice.wav">`, and captions find their times in it.

## Sound arrives first

A cut feels smooth when the next voice starts before its picture. Take the same time from both, so lips stay in place:

```html
<main data-size="1080x1920" data-fps="30">
	<video src="a.mp4" data-in="0" data-out="1.5"></video>
	<video id="answer" src="b.mp4" data-in="1" data-out="2.8" muted></video>
	<audio src="b.mp4" data-in=".6" data-out="2.8" data-at="#answer-.4"></audio>
</main>
```

## The sounds of the thing itself

The best music for a product is the product. Where nobody speaks, `takes.mjs` lists taps, clicks and zips with their seconds. Cut one and play it as an instrument:

```html
<main data-size="1080x1920" data-fps="30">
	<video src="b.mp4" data-in="0" data-out="2.5" muted></video>
	<script>
	stage.score(async (audio, out, { sample }) => {
		const tap = await sample('b.mp4', 1, .18)
		for (let beat = 0; beat < 12; beat++) {
			const hit = new AudioBufferSourceNode(audio, { buffer: tap, playbackRate: [1, 1, 1.5, .75][beat % 4] })
			hit.connect(out)
			hit.start(beat * .2)
		}
	})
	</script>
</main>
```

Then cut on the beat: here every .2 s.

## Written in code

`stage.score(write, 12)` calls `write(audio, out, tools)` once, with a Web Audio context that lasts the whole film; 12 is how many dB it goes down under the voice. The tools are the made sounds, `(audio, out, second)`, and:

- `tone(audio, 'sine', second, length)` and `noise(audio, second, length)` give a source.
- `shaped(audio, source, out, level, second, length)` gives it a sharp start and a tail.
- `sample(file, from, length)` gives a piece of a recording.

Horns, rain, a clock, a crowd of ticks: write what the place would sound like, at a tenth of the voice. A quiet place needs its clock or its fridge. Total silence sounds like a fault, unless it comes right before the turn.

## Music and rights

- A song people know needs a license for this use, even for ten seconds, even "for promotion".
- TikTok offers businesses its Commercial Music Library, chosen inside the app. Render without music when it will be added there.
- Keep each license beside the film.

## What needs human ears

Nobody has heard the film yet. Name the seconds where a cut touches a word, where a name is said, where the joke lands and where music meets the voice, and ask the person to listen with headphones once and on the phone once.
