---
name: elvideo
description: Make or edit short films, motion graphics, ads, reels and explainers from an idea, guion, footage, voice, photos or music. Time animation and captions to speech, mix sound and review MP4s. Lit 3D, glass, loops and optional DaVinci Resolve handoff.
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/takes.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/look.mjs *)
license: MIT
metadata:
  version: "0.3.0"
  compatibility: "Node 22+, ffmpeg, ffprobe and Chromium 157+. Native transcription, face checks and cutouts use macOS 26+."
---

# elvideo

Run `node <skill>/scripts/<name>.mjs` from the project. Honor the brief, brand and supplied files. Keep fixes local.

## Start here

| Task | First move |
| --- | --- |
| Footage, interview or captions | **F1** Run `takes.mjs footage/ --brief`. [Cut](references/cut.md) |
| Narration, music, effects or a mix | [Sound](references/sound.md). For a narrated film, check the take first, then F2. |
| Original film | **F2** Choose an action specific to the subject. Plan its opening, turn and payoff before drawing. [Direction](references/direction.md) |
| Script to scene | `start.mjs guion.txt scene.html [--voice voz.wav] [--music bed.wav]`. [Guion](references/guion.md) |
| Light, 3D letters, objects or physics | [Matter](references/matter.md) |
| App, site or glass | [Interface](references/interface.md) |
| Type, texture, weight or camera | [Motion](references/motion.md) |
| Formats or handoff | [Delivery](references/delivery.md) |
| Explicit Resolve job | [DaVinci Resolve](references/resolve.md) |

Open guides as needed. Run scripts without reading them.

## Verify the cut

1. **F3** Run `look.mjs scene.html --brief`. Open the sheet. Check opening, holds and payoff on mute. Inspect before, during and after the change with `--at 0,turn-.1,turn,turn+.3` using your cue or seconds. Fix blockers and address each lead.
2. Run `render.mjs scene.html film.mp4` when ready. Use `--draft` for timing.
3. **F4** Open the sheet from `look.mjs film.mp4 --brief` (add `--no-speech` if wordless). Repeat F3's numeric `--at` on the full export. Listen to the mix. Check narration with `voice.mjs scene.html film.mp4 --brief` in its language. Recheck fixes. Deliver file, source, duration, measurements and any issues or unverified checks.

## Keep

- **F5** Draw from time alone. Anchor changes to beats and words.
- **F6** Keep faces, hands and products clear.
- **F7** Preserve meaning, negations and the speaker's words.
- **F8** Verify claims, names and prices.
- **F9** Confirm rights for clips, music and likenesses. Cloning needs explicit consent.
- **F10** Protect originals. Get authorization before paying, uploading or publishing.
