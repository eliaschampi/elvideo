# elvideo 0.2.0

Turn an idea, a script, a voice or raw footage into an editable short film with Claude Code, Codex, OpenCode or Gemini CLI. The script sets the timing. One HTML page holds the picture and the mix. A local browser renders the page at exact times, then ffmpeg writes the MP4.

<img src="examples/gota.webp" width="190" alt="A drop of violet dye falls on a glass panel and the whole interface turns violet, then green, then day, and night brings the first drop back"> <img src="examples/chispa.webp" width="190" alt="A match lights on a wafer, its flame freezes into a raspberry ice pop, blackberry glaze pours over it, someone takes a bite and the last drop dots the i of Chispa"> <img src="examples/punto.webp" width="190" alt="A red full stop bounces off the baseline and comes back as an ellipsis"> <img src="examples/mug.webp" width="190" alt="A mug survives three moves and a divorce until the cat arrives">

No footage, 3D models or stock in any of them. In [One drop](examples/gota.html), dye falls on a panel of thick glass and a whole interface takes its color. It has no cuts and no visible end: the last frame leads into the first. Its colors, radii and type are those of [RenUI 4](https://eliaschampi.github.io/renweb/). In [Chispa](examples/chispa.html), a silent ad for an ice cream shop that does not exist, a match strikes a wafer and its flame freezes into the ice pop. [The bouncing full stop](examples/punto.html) is type, two inks and one continuous ball. [The mug](examples/mug.html) is drawn by hand in SVG. They test the skill. They are not templates.

## Make a first cut

From the checkout, write one beat per line. Ordinary sentences work. A name gives a beat a stable cue. Seconds and visual notes are optional.

```sh
printf '%s\n' 'inicio | Punto *final*' 'vuelo | ¿Y si rebota?' 'fin 2 | Continuará' > guion.txt
node elvideo/scripts/start.mjs guion.txt scene.html
node elvideo/scripts/look.mjs scene.html --brief
node elvideo/scripts/render.mjs scene.html corto.mp4
node elvideo/scripts/look.mjs corto.mp4 --brief --no-speech
```

For narration, start with an existing voice recording.

```sh
node elvideo/scripts/start.mjs guion.txt voz.html --voice voz.wav --language es
```

Supply `--words tiempos.json` with rows like `[[0.2,0.6,"Punto"],[0.7,1.1,"final"]]` to use your own timestamps. Otherwise voice alignment uses local macOS transcription. A silent film follows explicit durations or estimated reading time. Add `--size 1920x1080 --fps 30` for landscape.

The page starts as a gray rehearsal: the words of each beat with its visual note in a box. It is gray on purpose, so nobody mistakes it for a look. It asks for six lines of direction, and `start.mjs` deals six cards for a brief that leaves the look open. Draw each beat in its own section. `look.mjs` lists the ones still missing. For continuous motion, place your subject outside the sections and give it stops inside a script in `main`.

```js
stage.move('#ball', [
    [0, {x: 0, y: 0}],
    ['vuelo.rebota', {x: 280, y: -160}, .4, .32],
    ['fin', {x: 640, y: 0}, .5, .45],
])
```

Change the recording and the movement follows the word. See [guion and motion cues](elvideo/references/guion.md) for repeated words, silent pauses, overrides and alignment warnings.

## Give it light

`data-solid` turns a canvas into a lit thing. Write its shape and its matter. The stage brings the lamp, soft shadows, reflections, light through ice and the page color bouncing back.

```html
<canvas data-solid id="gota" style="--wall: .6"><script type="x-shader/solid">
uniform float squash;
vec2 map(vec3 p) { return vec2(sdEllipsoid(p, vec3(.3 + squash, .3 - squash, .3)), 0); }
Matter matter(float id, vec3 p, vec3 n) { return jelly(hex(0xff1f4b)); }
</script></canvas>
```

`stage.move('#gota', …)` drives `squash`. With `data-text="Hola"` the letters of any font become balloons or blocks of the same matter. `stage.simulate` runs physics that gives the same second in any order, so a pile that is still falling can be reviewed at 2.3 s. [Matter](elvideo/references/matter.md) has the whole vocabulary on one page.

`data-glass` turns any element into a thick sheet that bends the page behind its edge, splits the colors, frosts the middle and shines toward the same lamp.

```html
<div id="card" data-glass="50" style="border-radius: 76px; --frost: 13">Nueva tienda</div>
```

`stage.move('#card', …)` shakes `bend` with a blow. [Interface](elvideo/references/interface.md) tells how to film an app or a website without pasting screenshots.

## Close the loop

`data-loop` on `main` folds what still rings at the end over the beginning, keeps the music from breathing at the join and lets `look.mjs` measure whether the last picture leads into the first. `stage.score` writes the music in code.

## Use with an agent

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

[The skill](elvideo/SKILL.md#start-with-one-route) starts with one reference. A small correction stays local. For original work the agent names the reel anyone would make and leaves it, then looks for one event in the subject's own world. It inspects the scene on mute and measures the finished export. No workflow guarantees sharing or reach.

## Tools

| Command under `elvideo/scripts/` | What it does |
| --- | --- |
| `start.mjs guion.txt [scene.html]` | Creates the gray rehearsal, with optional voice, and deals six cards for an open look. |
| `takes.mjs footage/ --brief` | Reads recordings as phrases and contact sheets. Use `--from 2 --to 5` on one take for exact word times. |
| `look.mjs scene.html --brief` | Checks layout, legibility, cuts, faces when available and sound. Asks about beats not drawn, words alone on a flat ground and pictures without color. Says whether a loop closes. Open the sheet. Use `--at 0,1.2` for close views and `--part 0,420,1080,860` for a piece at real size. |
| `render.mjs scene.html [film.mp4]` | Encodes at final resolution. `--draft` halves dimensions and skips shutter sampling. `--from` and `--to` export a range. `--play` opens a live session until Ctrl-C. |
| `look.mjs film.mp4 --brief` | Measures the actual file, including loudness, silence, estimated cuts, motion and speech. `--no-speech` skips transcription. |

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

Scenes are executable HTML. Run trusted scenes only. Use a fresh export name. A successful render replaces an existing output of that name. Frames are cached locally with an 8 GB cleanup target and a grace period for current jobs. Speech and analysis caches persist until removed.

## Verify

```sh
node --test --test-concurrency=1
bash -n install.sh
```

[Scenarios](evals/scenarios.md) cover creative judgment. [0.2.0 measurements](evals/results/0.2.0.md) separate observed results from estimates. Rule IDs `F1`–`F10` keep their meanings across releases.

[MIT](LICENSE) · [Sources and design decisions](SOURCES.md)
