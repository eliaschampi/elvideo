---
name: elvideo
description: Make or edit short films, motion graphics, ads, reels and explainers from an idea, guion, footage, voice, photos or music. Time animation and captions to speech, mix sound and review MP4s. Lit 3D, glass, loops and optional DaVinci Resolve handoff.
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/takes.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/look.mjs *)
license: MIT
metadata:
  version: "0.4.3"
  compatibility: "Node 22+, ffmpeg, ffprobe and Chromium 157+. Native transcription, face checks and cutouts use macOS 26+."
---

# elvideo

A film is one world where something happens, and everything in it has a job.

Run `node <skill>/scripts/<name>.mjs` from the project. Honor the brief, brand and supplied files.

## Start here

| Task | First move |
| --- | --- |
| Footage, interview or captions | **F1** Run `takes.mjs footage/ --brief`. [Cut](references/cut.md) |
| Narration, music or effects | The stage mixes. [Sound](references/sound.md). Check the voice first, then F2. |
| Original film | **F2** Up to three ideas, one line each. Then three stills: opening, turn, payoff. Animate after a yes. With nobody to ask, choose. [Direction](references/direction.md) |
| A voice or text that explains | One drawn world, an action on each phrase. [Explain](references/explain.md) |
| A product to sell | Its real photos, never generated. [Photos](references/photos.md) |
| Script to scene | `start.mjs guion.txt scene.html [--voice voz.wav] [--music bed.wav]`. [Guion](references/guion.md) |
| Light, 3D letters, objects or physics | [Matter](references/matter.md) |
| App, site or glass | [Interface](references/interface.md) |
| Type, texture, weight or camera | [Motion](references/motion.md) |
| Formats or handoff | [Delivery](references/delivery.md) |
| Explicit Resolve job | [DaVinci Resolve](references/resolve.md) |

Open guides as needed: they give means, never a style. Run scripts unread.

## Verify the cut

1. **F3** Run `look.mjs scene.html --brief`. Open the sheet. Check opening, holds and payoff on mute. Watch the change with `--at 0,turn-.1,turn,turn+.3` and your cue. Fix blockers, address each lead and look yourself at what it did not check.
2. Run `render.mjs scene.html film.mp4`, `--draft` for timing.
3. **F4** Open the sheet and the light copy from `look.mjs film.mp4 --brief` (`--no-speech` if wordless), not the MP4. Repeat F3's numeric `--at` on the full export. Listen to the mix. Check narration with `voice.mjs scene.html film.mp4 --brief` in its language. Deliver file, source, measurements and what stays unverified.

## Keep

- **F5** Draw from time alone. Anchor changes to beats and words.
- **F6** Keep faces, hands and products clear.
- **F7** Preserve meaning, negations and the speaker's words.
- **F8** Verify claims, names and prices.
- **F9** Confirm rights for clips, music and likenesses. Cloning needs explicit consent.
- **F10** Protect originals. Get authorization before paying, uploading or publishing.
