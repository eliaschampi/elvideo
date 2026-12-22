# elvideo

A skill that makes and edits short films with a coding agent: Claude Code, Codex, OpenCode or Gemini CLI. Give it raw footage, a voice, some photos or one sentence. It reads the recordings as text, looks for the story in them, cuts by the words people say, animates, mixes the sound and measures the finished file.

<img src="examples/mug.webp" width="270" alt="A mug survives three moves, a toddler and a divorce, until a cat pushes it off the table">

That film is [one page of HTML](examples/mug.html). No camera, no template, no recorded sound. Its sound comes with `node elvideo/scripts/render.mjs examples/mug.html --play`.

## What is different

- **The page is the film.** One HTML file holds the cut, the motion and the sound. Every frame depends on its second and on nothing else, so fixing second 7 leaves the rest as it was, and the same page gives the same film twice.
- **A real shutter.** Chromium draws the page into a canvas several times while the shutter is open, and the light adds up. What moves fast is blurred as a camera blurs it.
- **Footage is read, not watched.** A transcriber turns each take into phrases with cut points, and the whole recording into one picture. Nobody spends tokens on a thousand frames.
- **It looks before you do.** Letters cut by a mask, words over a face, text too short to read, places that apps cover, a syllable left by a cut: `look.mjs` measures them and asks for an answer.
- **It refuses the video anyone would make.** The idea comes before the first line of HTML, and it starts with who would send this to whom.

## What you need

Node 22, ffmpeg and Chromium 157 or later: Chrome, Brave, Edge, Helium. There is nothing to install with npm and no account to open. ffmpeg can be the one inside [LosslessCut](https://github.com/mifi/lossless-cut).

Speech, faces and cutouts use what macOS 26 already has, on your computer and for free. The rest also works on Linux, where the checks of this repository run: give the words of each recording in a JSON file.

## Install

```bash
git clone https://github.com/eliaschampi/elvideo.git && cd elvideo
```

```bash
./install.sh
```

| Command | Destination |
| --- | --- |
| `./install.sh` | Claude Code in `~/.claude/skills` and Codex in `$CODEX_HOME/skills`, defaulting to `~/.codex/skills`. OpenCode also reads `~/.claude/skills`. |
| `./install.sh --opencode --gemini` | The default destinations plus `${XDG_CONFIG_HOME:-~/.config}/opencode/skills` and `~/.gemini/skills`. Either flag works on its own. |
| `./install.sh --target DIR` | Only that skills directory. |

The installer links to this checkout, reuses a correct link and leaves anything else that has the same name alone. You can also copy the `elvideo` folder.

## Use

```text
Use $elvideo with the recordings in ~/Movies/shop. Find the story worth sending
and make a vertical film of 30 seconds with captions.
```

```text
Use $elvideo to animate this idea, without footage: the last sock left in the dryer.
```

```text
Use $elvideo to review film.mp4 before I publish it.
```

[SKILL.md](elvideo/SKILL.md) is the whole contract on one page. Its [routing table](elvideo/SKILL.md#2-open-the-references) opens one to three references for each job.

### Scripts

The agent runs these, and so can you.

| Script | Answers | Needs |
| --- | --- | --- |
| `node elvideo/scripts/takes.mjs <files or folder>` | What is said, when, and what is there to see? | ffmpeg, and macOS 26 for the words |
| `node elvideo/scripts/look.mjs <scene.html or film.mp4>` | What would a viewer notice, before and after rendering? | The same and Chromium |
| `node elvideo/scripts/render.mjs <scene.html> [film.mp4]` | The film. `--draft` is quick, `--from` and `--to` give a piece, `--play` opens it live | ffmpeg and Chromium |

Set `EL_FFMPEG` or `EL_BROWSER` when they live in an unusual place. Extracted frames stay in the system's cache folder, 8 GB at most. Every run clears what nobody used in three days, and the folder can be deleted at any time.

### Measured

On a Mac with an M4 and 16 GB: the words of a 143 s recording in 3 s; four recordings, 256 s in all, read in 5 s; the film above, 15 s at 1080×1920, in 26 s; a 36 s film from 3K footage at 60 fps, with a person cut out of it, in 80 s. The picture an agent reads to judge a film costs some 1,300 tokens. More in the [0.1.0 record](evals/results/0.1.0.md).

## Limits

- Nobody can promise that a film goes viral. The skill makes one worth sending, keeps a log of what happened and lets the log correct it.
- An agent sees frames and numbers. It does not hear and it does not laugh. The last judgment of sound and timing belongs to a person.
- It draws, cuts and mixes. It does not generate photographic footage and it never pays for a service without asking.
- It is made for films of seconds to a few minutes, one page each.

### Rule IDs

`F1`–`F10` name the rules of the contract. Cite them in a review. An ID keeps its meaning across releases.

## Verify the package

```bash
node --test
```

It renders real films and measures them: color, synchrony, sameness, every defect `look.mjs` knows, every example in the references, the refusals and the package itself. It takes some 40 seconds on that Mac. The [scenarios](evals/scenarios.md) compare how agents behave with the skill.

## License

[MIT](LICENSE). The [source notes](SOURCES.md) credit the projects and pages that informed it.
