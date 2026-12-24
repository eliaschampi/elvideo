# Sound

## Choose the source

- Keep supplied speech and intentional quiet. Use existing music only from uploads or an authorized library. If a file is missing, ask for that file or access. Keep working on the picture.
- Inspect known wordless files with `takes.mjs bed.mp3 hit.wav --no-speech --brief`. For dialogue or interviews use [Cut](cut.md). Keep the original sound on a clip unless the edit calls for a replacement.
- For new speech, effects, ambience or instrumental music, use Sound (`audiogen:generate-audio`) if available and authorized (F9, F10). Generate dry speech separately. Give effects a source, perspective and time of contact. Match music to the measured cut. Keep each result as a local file. If unavailable, omit that layer and suggest adding Sound only for requested audio. Never compose music in code or switch providers after a failure.
- Use another generator only when explicitly requested. Keep macOS test voices out of deliverables unless licensed for that use.

## Voice

```sh
node scripts/voice.mjs guion.txt
node scripts/voice.mjs guion.txt voz.m4a --language es --brief
node scripts/start.mjs guion.txt scene.html --voice voz.m4a --music bed.wav
```

Use the edited `scene.html` as the script after changes. Exit 1 flags silence or differences. Exit 2 means the check failed. Listen before changing anything.

With local transcription, `--save-words times.json` saves a match for reuse. Else supply `[[0.2,0.5,"Hola"]]`. Pass `--words times.json` to the starter or check. Supplied times test text and digital silence only. Check the MP4 with its own transcript and by ear.

If a word reaches the cut, listen to its release. For a fixed length, move spare quiet to the end if the earlier pause can afford it. Retain the take and update timings after edits.

### Only when Gemini TTS is requested

`voice.mjs guion.txt --gemini Kore --style "calm and close"` previews text, style and cost locally. Check the project tier and quota. Google may review free input. Only with authorization for that text and any charges (F10), repeat with `--send`. One request writes a new numbered WAV. Check it as above. On a timeout check usage before another take.

Use `GEMINI_API_KEY` or a private `elvideo/env` file under `$XDG_CONFIG_HOME` (default `~/.config`), mode 600. Never print a key or ask for one in chat.

## Mix

The mixer filters rumble on voices, evens levels and rides changes in volume. The encoder aims for −14 LUFS with headroom for AAC. Transients and silence can move the result. Measure the actual MP4.

| On a recording | Use |
| --- | --- |
| `muted` | Picture only |
| `data-volume=".6"` | Relative level |
| `data-fade=".4 1"` | Fade in and out in seconds |
| `<audio src="bed.wav" data-duck="12">` | A cleared bed, lowered by 12 dB under speech |
| `<audio src="hit.wav" data-at="#turn" data-duck="0">` | An isolated effect on the cut, outside the speech processor |

Use `data-duck="0"` on effects so they never become captions. A bed stops with the picture or when the source runs out. Keep its ending intentional.

When editing existing cues or explicitly asked for procedural effects, `data-sound="thud .34 .8"` starts .34 s after the element at .8 level. The made sounds are `tick`, `pop`, `thud`, `snap`, `whoosh`, `rise` and `bell`. They follow their element.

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
