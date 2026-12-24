---
name: elvideo
description: Create or edit short videos, motion graphics, animations, ads, app promos, reels and explainers from an idea, script (guion), voice, photos or footage. Lit 3D matter and letters, glass interfaces, physics, seamless loops, cuts by speech, type synced to words, mixed and reviewed MP4s.
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/takes.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/look.mjs *)
license: MIT
metadata:
  version: "0.2.0"
  compatibility: "Node 22+, ffmpeg, ffprobe and Chromium 157+. Native transcription, face checks and cutouts use macOS 26+."
---

# elvideo

Follow the brief, brand and approved material. Run `node <skill>/scripts/<name>.mjs` from the project. Edit an existing scene in place when requested. For a trim or fix, touch only that part. For a review, go straight to the file.

## Start with one route

| Input or decision | First move |
| --- | --- |
| An idea or script to animate | Read [Direction](references/direction.md). Then `start.mjs guion.txt scene.html`, with `--voice voice.wav --language es` for a voice. [Guion](references/guion.md) |
| A thing with volume, light, 3D letters or physics | [Matter](references/matter.md) |
| An app, a website, glass | [Interface](references/interface.md) |
| Type, texture, weight or camera | [Motion](references/motion.md) |
| Footage or captions | **F1** Read `takes.mjs footage/ --brief`. Pull words or pictures only around a decision. [Cut](references/cut.md) |
| A mix or another destination | [Sound](references/sound.md) or [Delivery](references/delivery.md) |

Open another reference only for a missing decision. The scripts run without reading their code.

## Make and verify

1. **F2** For a new film, write the six lines of direction before any code. The guion is the clock, not the picture. Draw every beat, with the tension already in frame zero.
2. **F3** Run `look.mjs scene.html --brief`. Open its sheet. Check the first picture, readable holds and payoff on mute. Fix blockers and answer each lead in one pass. Check changes with `--from 2 --to 4` or `--at 2.3`. Stop repeating an unchanged check.
3. Run `render.mjs scene.html film.mp4` once ready. Use `--draft` for timing. Interactive `--play` stays open until stopped.
4. **F4** Run `look.mjs film.mp4 --brief`. Compare all the speech with the script. Use `--no-speech` for a known wordless track. Name the three worst moments, see them at real size with `--at 2.3 --part 0,420,1080,860`, fix them and export once more. Deliver the file, source, duration, measurements and unresolved moments.

## Keep

- **F5** Draw from time alone. Anchor changes to beats and words.
- **F6** Keep faces, hands and products clear.
- **F7** Preserve meaning, negations and the speaker's words.
- **F8** Use verified claims, names and prices.
- **F9** Confirm rights for clips, music and likenesses. Voice cloning needs explicit consent.
- **F10** Protect originals. Get authorization before paying, uploading or publishing.
