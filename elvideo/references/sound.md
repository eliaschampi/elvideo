# Sound

## Choose the source

- Keep supplied speech, the sound of each clip and intentional quiet. Music comes from uploads or an authorized library, matched to the measured cut. Look into wordless files with `takes.mjs bed.mp3 hit.wav --no-speech --brief`, and into dialogue as in [Cut](cut.md).
- To make speech, music or effects, use Sound (`audiogen:generate-audio`) if the host has it and it is authorized (F9, F10), or another generator on request. Generate dry speech separately. Give an effect a source, a distance and a time of contact.
- With neither, the stage makes effects and a simple bed [in code](#made-in-code).
- Keep macOS test voices out of deliverables unless licensed for that use.

## Voice

```sh
node scripts/voice.mjs guion.txt
node scripts/voice.mjs guion.txt voz.m4a --language es --brief
node scripts/start.mjs guion.txt scene.html --voice voz.m4a --music bed.wav
```

Use the edited `scene.html` as the script after changes. Exit 1 flags silence or differences, 2 a failed check. Listen before changing anything.

With local transcription, `--save-words times.json` saves a match for reuse. Else supply `[[0.2,0.5,"Hola"]]`. Pass `--words times.json` to the starter or check. Supplied times test text and digital silence only. Check the MP4 with its own transcript and by ear.

### Only when Gemini TTS is requested

`voice.mjs --voices` lists 16 men and 14 women by character. Offer one of each that suits this film, not the last one used. `voice.mjs guion.txt --gemini <speaker> --style "calm and close"` previews text, style and cost locally. Check the project tier and quota. Google may review free input. Only with authorization for that text and any charges (F10), repeat with `--send`. One request writes a new numbered WAV. Check it as above. On a timeout check usage before another take.

Use `GEMINI_API_KEY` or a private `elvideo/env` file under `$XDG_CONFIG_HOME` (default `~/.config`), mode 600. Never print a key or ask for one in chat.

## Mix

The stage is the mixer. Place every voice, bed and effect with its own `<audio>` and never write a script that mixes files: moving a cue is one number. It filters rumble on voices, evens levels, makes room under speech and aims for −14 LUFS. Measure the actual MP4.

| On a recording | Use |
| --- | --- |
| `muted` | Picture only |
| `data-volume=".6"` `data-fade=".4 1"` | Relative level. Fade in and out in seconds |
| `data-in="1.2"` `data-for=".8"` | A piece of a longer recording |
| `data-pan="-.6"` `data-tune="-4"` | Side, from −1 left to 1 right. Semitones, from −12 to 12, at the same length |
| `<audio src="bed.wav" data-duck="12">` | A cleared bed, lowered by 12 dB under speech |
| `<audio src="hit.wav" data-at="#turn" data-duck="0">` | An isolated effect on the cut, outside the speech processor |

Use `data-duck="0"` on effects so they never become captions. A bed stops with the picture or when the source runs out. Keep its ending intentional.

## Made in code

`data-sound="thud .34 .8"` plays .34 s after its element starts, at .8. The made sounds are `tick`, `pop`, `thud`, `snap`, `whoosh`, `rise` and `bell`. They follow their element. `stage.score` writes a bed, here 10 dB lower under speech. Its chords change where the picture changes. With a melody, let each movement be one of its notes:

```js
stage.score((audio, out, { pad, bell }) => {
	pad(audio, out, 0, stage.at('turn'), [45, 52, 57, 60]) // second, length, notes. 60 is middle C
	bell(audio, out, stage.at('turn'), 72)
}, 10)
```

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

`takes.mjs` lists sharp sounds in a wordless recording. Match the latch, tap or impact to the frame of contact. `<audio src="b.mp4" data-at="1" data-in="1" data-for=".3" data-duck="0">` is a slice that can travel with an object.

## Listen

Open the light copy that `takes.mjs` or `look.mjs` prints. Check the first and last syllables, consonants under effects, audible edits and the end of each fade. Only claim a listening check if you actually heard the export.
