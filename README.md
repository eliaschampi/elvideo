# elvideo 0.4.3

Turn an idea, a script, voice, music or raw footage into an editable short film with Claude Code, Codex, OpenCode or Gemini CLI. The script sets the timing. One HTML page holds the picture and the mix. A local browser renders the page at exact times, then ffmpeg writes the MP4.

<img src="examples/gota.webp" width="24%" alt="A drop of violet dye falls on a glass panel and the whole interface turns violet, then green, then day, and night brings the first drop back"> <img src="examples/chispa.webp" width="24%" alt="A match lights on a wafer, its flame freezes into a raspberry ice pop, blackberry glaze pours over it, someone takes a bite and the last drop dots the i of Chispa"> <img src="examples/punto.webp" width="24%" alt="A red full stop bounces off the baseline and comes back as an ellipsis"> <img src="examples/mug.webp" width="24%" alt="A mug survives three moves and a divorce until the cat arrives">

No footage, 3D models or stock in any of them. In [One drop](examples/gota.html), dye falls on a panel of thick glass and a whole interface takes its color. It has no cuts and no visible end: the last frame leads into the first. Its colors, radii and type are those of [RenUI 4](https://eliaschampi.github.io/renweb/). In [Chispa](examples/chispa.html), a silent ad for an ice cream shop that does not exist, a match strikes a wafer and its flame freezes into the ice pop. [The bouncing full stop](examples/punto.html) is type, two inks and one continuous ball. [The mug](examples/mug.html) is drawn by hand in SVG. They test the skill. They are not templates.

## Make a first cut

From the checkout, write one beat per line. Ordinary sentences work. A name gives a beat a stable cue. Seconds and visual notes are optional.

```sh
printf '%s\n' 'inicio | Punto *final*' 'vuelo | ¿Y si rebota?' 'fin 2 | Continuará' > guion.txt
node elvideo/scripts/start.mjs guion.txt scene.html
node elvideo/scripts/look.mjs scene.html --brief
# Draw the beats in scene.html and check the sheet again before rendering.
node elvideo/scripts/render.mjs scene.html corto.mp4
node elvideo/scripts/look.mjs corto.mp4 --brief --no-speech
```

## Bring your own recordings

Use the files you have. Start a cut from the [footage](elvideo/references/cut.md) or an animation from the [guion](elvideo/references/guion.md). Each command runs locally.

```sh
node elvideo/scripts/takes.mjs interview.mov insert.mp4 --brief
node elvideo/scripts/takes.mjs bed.mp3 tap.wav --no-speech --brief
node elvideo/scripts/voice.mjs guion.txt voz.m4a --language es --brief
node elvideo/scripts/start.mjs guion.txt voz.html --voice voz.m4a --music bed.mp3
```

Both tracks are optional. The voice sets the clock. The music drops 12 dB under speech and ends with the picture or the source, whichever comes first. To use a video as narration, pass it to `--voice` and mute any duplicate picture track. To cut the picture itself, put the chosen ranges in the scene.

```html
<video src="interview.mov" data-in="3.2" data-out="8.4"></video>
<audio src="bed.mp3" data-duck="12" data-fade=".2 .6"></audio>
<audio src="tap.wav" data-at="1.2" data-duck="0" data-pan="-.6"></audio>
```

The page is the mixer, so moving a cue is one number and never a script. `data-pan` places a sound between left and right. `data-tune` changes its pitch by semitones at the same length.

To move between computers, add `--save-words tiempos.json` to the voice check on a Mac with local transcription. A match creates a new file beside your working files. Take it with the exact recording. A fresh edit needs fresh timings.

Without native speech recognition, add `--words tiempos.json` to both the voice check and the starter. Use ordered seconds such as `[[0.2,0.6,"Punto"],[0.7,1.1,"final"]]`. A supplied transcript checks text and timing bounds. Listen for a clipped syllable or an incorrect word. Check again against the finished MP4 using its own transcript.

## Use real photos

A photo is a clip that holds one frame. On a Mac `data-cutout` lifts the product off its background, ready to be printed in one ink over the page.

```html
<video src="coat.jpg" data-speed="0" data-for="3" muted data-cutout></video>
```

[Photos](elvideo/references/photos.md) tells where to find them, how to choose them, take the colors from them and join them with the letters.

## Explain or tell

For a voice that explains something or tells a story, draw one world and let something act on each phrase. [Explain](elvideo/references/explain.md) has two scenes to start from: lines of light for an idea without a body, and a drawn place with one lamp.

## When a track is missing

Run `node elvideo/scripts/voice.mjs guion.txt` for the reading alone. Record it yourself, or request speech, effects or instrumental music from an agent with Sound. Keep speech, effects and music separate until the [mix](elvideo/references/sound.md). A Resolve connector can check the project and bin and perform a requested [handoff](elvideo/references/resolve.md). Neither service is needed for local editing.

### Optional Gemini 3.8 Flash TTS

```sh
node elvideo/scripts/voice.mjs --voices
node elvideo/scripts/voice.mjs guion.txt --gemini <speaker> --style "cercana y tranquila"
```

The first command lists 16 men and 14 women by character. The second is a local preview and needs no key. It prints the exact reading, style, output cap and estimated Standard cost at the token limits. Check [rates](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash-tts) and [project limits](https://aistudio.google.com/rate-limit). Free tier availability depends on the project. Google may review free input. A paid project can incur charges.

Only after authorizing that upload and any cost, add `--send`. The command sends text, style and voice to Google once and saves a fresh numbered WAV beside the script. It never sends media or visual notes. Verify the WAV with `voice.mjs guion.txt guion-<speaker>-1.wav` using the actual filename. Check usage after a timeout before considering another take.

On each computer provide `GEMINI_API_KEY` in the calling process or in a private environment file. The process wins. The fallback is `$XDG_CONFIG_HOME/elvideo/env` or `~/.config/elvideo/env`, with one line of the form `GEMINI_API_KEY=…`. Set the file mode to 600. The generator reads it only on send. Keep secrets out of chat, scenes, shell history and the checkout.

## Animate the script

A silent film follows explicit durations or estimated reading time. Add `--size 1920x1080 --fps 30` for landscape.

The page starts as a gray rehearsal: the words of each beat with its visual note in a box. It is gray on purpose, so nobody mistakes it for a look. Its direction note asks for three stills: the opening, the turn and the payoff. For an open brief, `start.mjs` also deals five cards to tell ideas apart: view, light, matter, movement and letters. Draw the stills, look at them with `look.mjs scene.html --at 0,turn,end` and animate once somebody says yes. Draw each beat in its own section. `look.mjs` lists the ones still missing. For continuous motion, place your subject outside the sections and give it stops inside a script in `main`.

```js
stage.move('#ball', [
    [0, {x: 0, y: 0}],
    ['vuelo.rebota', {x: 280, y: -160}, .4, .32],
    ['fin', {x: 640, y: 0}, .5, .45],
])
```

Change the recording and the movement follows the word. See [guion and motion cues](elvideo/references/guion.md) for repeated words, silent pauses, overrides and alignment warnings.

### A storyboard that follows the voice

```sh
node elvideo/scripts/look.mjs examples/chispa.html --at raspa+.5,frio+1.4,muerde+.5,marca+.5
```

Open the printed sheet. Does the match become the ice pop, and does its glaze finish the lettering? For a narrated scene, use a word like `--at vuelo.rebota` or a repeated word like `--at turn.no:2+.1`. When the take changes, the same command follows the new timing. Copy the numeric `--at` from the report to `look.mjs film.mp4` to inspect the same frames in a full export at the same frame rate.

## Give it light

`data-solid` turns a canvas into a lit thing. Write its shape and its matter. The stage brings the lamp, soft shadows, reflections, light through ice and the page color bouncing back.

```html
<canvas data-solid id="gota" style="--wall: .6"><script type="x-shader/solid">
uniform float squash;
vec2 map(vec3 p) { return vec2(sdEllipsoid(p, vec3(.3 + squash, .3 - squash, .3)), 0); }
Matter matter(float id, vec3 p, vec3 n) { return jelly(hex(0xb3283f)); }
</script></canvas>
```

`stage.move('#gota', …)` drives `squash`. With `data-text="Hola"` the letters of any font become balloons or blocks of the same matter. `stage.simulate` runs physics that gives the same second in any order, so a pile that is still falling can be reviewed at 2.3 s. [Matter](elvideo/references/matter.md) has the whole vocabulary on one page.

`data-glass` turns any element into a thick sheet that bends the page behind its edge, splits the colors, frosts the middle and shines toward the same lamp.

```html
<div id="card" data-glass="50" style="border-radius: 76px; --frost: 13">Nueva tienda</div>
```

`stage.move('#card', …)` shakes `bend` with a blow. [Interface](elvideo/references/interface.md) tells how to film an app or a website without pasting screenshots.

## Close the loop

`data-loop` on `main` folds what still rings at the end over the beginning, keeps the music from breathing at the join and lets `look.mjs` measure whether the last picture leads into the first. Check the seam in the encoded file.

## Use with an agent

For a handoff between Claude Code, Gemini CLI or another host, include the scene, local assets and matching word times. The agent needs shell access and a way to inspect the sheets. Image generation, Sound and playback depend on the host. You can paste this brief with your files.

```text
Usa elvideo con guion.txt, voz.wav y tiempos.json. Conserva la toma.
Elige un detalle que nos permita reconocer qué cambió sin oír la voz.
Ancla el giro a una palabra o pausa. Si faltan herramientas, usa el material
local. Revisa antes, durante y después del giro en la escena y el MP4.
Entrega las fuentes e indica qué pudiste ver y escuchar.
```

```text
$elvideo Haz un reel con guion.txt y voz.wav. Que el punto final se escape
de la frase y rebote. Entrega el MP4 vertical y la escena editable.
```

```text
Use $elvideo to cut my interviews into a 30-second short. Keep the speaker's
meaning, caption in English and show the product before the price.
```

Six fresh agents got the skill, one short brief each and no examples to look at: backpacks made from sails, why ice floats, a café that opens at five, an app that splits the bill, why bubbles are round, and a finished film that had to speak English. [What it took and what they missed](evals/results/0.2.0.md#blind-use).

<img src="evals/results/0.2.0-blind.webp" width="720" alt="Six moments of each film: a sail that becomes a backpack, an ice cube with a face, and a paper café whose shutter rises">
<img src="evals/results/0.2.0-blind-2.webp" width="720" alt="Six moments of each film: a restaurant bill that splits into three glass cards, and a cube of soap film that relaxes into a round bubble">

[The skill](elvideo/SKILL.md#start-here) starts with one reference. A small correction stays local. For original work it offers up to three ideas, draws the chosen one as three stills and animates after a yes. It inspects the scene on mute and measures the finished export. No workflow guarantees sharing or reach.

## Tools

| Command under `elvideo/scripts/` | What it does |
| --- | --- |
| `start.mjs guion.txt [scene.html]` | Creates a gray rehearsal with optional `--voice` and `--music`. Deals five cards for an open look. |
| `voice.mjs guion.txt [take]` | Prints the reading or checks a take. Accepts edited HTML scenes locally. Exit 1 flags differences or digital silence and 2 indicates failure. `--voices` lists the speakers for `--gemini`. |
| `takes.mjs footage/ --brief` | Reads recordings as phrases and contact sheets. Use `--no-speech` for effects and music. Use `--from 2 --to 5` on one take for exact word times. A heavy sound gets a light copy. |
| `look.mjs scene.html --brief` | Checks layout, legibility, cuts, faces when available and sound. Reads the words painted on a canvas too and names the ones it could not check. Asks about beats not drawn, words alone on a flat ground, pictures without color and what each strong color says when there are many. Says whether a loop closes. Open the sheet. Use `--at 0,1.2` or a scene cue like `--at vuelo.rebota` for close views and `--part 0,420,1080,860` for a piece at real size. |
| `render.mjs scene.html [film.mp4]` | Encodes at final resolution. `--draft` halves dimensions and skips shutter sampling. `--from` and `--to` export a range. `--play` opens a live session until Ctrl-C. |
| `look.mjs film.mp4 --brief` | Measures the actual file, including loudness, silence, estimated cuts, motion and speech. `--no-speech` skips transcription. It leaves a light copy to watch and hear, so no agent has to open the whole file. |

Brief mode keeps blockers visible, limits the remaining text to 1,600 characters and gives a path to overflow. Its sheet shows a few even moments and the ones where most changes, because that is where a transition breaks. Omit the flag for the full read. Measurements are prompts for judgment. A deliberate pause can be the punchline.

## Install

Use Node 22+, ffmpeg and ffprobe, and Chromium 157+ with WebGL 2 and HTML-in-canvas. No npm dependencies. On Mac, elvideo also checks [LosslessCut](https://github.com/mifi/lossless-cut) for ffmpeg. Native speech, face checks and cutouts use macOS 26+ and Swift command line tools. First use can compile a helper and fetch a language pack. Linux supports supplied word times.

```sh
git clone https://github.com/eliaschampi/elvideo.git
cd elvideo
./install.sh
```

The installer links this checkout into Claude Code and Codex. Keep the checkout in place. It preserves existing entries. Use `./install.sh --opencode --gemini` to include those clients or `./install.sh --target DIR` for one skills directory.

Set `EL_BROWSER`, `EL_FFMPEG` or `EL_CACHE` for custom locations. For background work without a browser app in the Mac Dock, unpack a matching [Chrome for Testing headless shell](https://googlechromelabs.github.io/chrome-for-testing/) under `~/Library/Caches/elvideo/`, keeping the `chrome-headless-shell-mac-arm64` or `chrome-headless-shell-mac-x64` folder. The scripts also check PATH for `chrome-headless-shell`. No browser downloads happen on install. Keep the shell updated. Live playback needs a regular browser.

Scenes are executable HTML. Run trusted scenes only. Use a fresh export name. A successful render replaces an earlier film of its own with that name, and refuses any other file. Films from before 0.4.3 carry no mark, so they are refused too. Frames are cached locally with an 8 GB cleanup target and a grace period for current jobs. Speech and analysis caches persist until removed.

## Verify

```sh
node --test --test-concurrency=1
bash -n install.sh
```

[Scenarios](evals/scenarios.md) cover creative judgment. [0.4.0 measurements](evals/results/0.4.0.md) cover the review of painted words, light copies, the size of each route and a film made with the new guides. Rule IDs `F1`–`F10` keep their meanings across releases.

[MIT](LICENSE) · [Sources and design decisions](SOURCES.md)
