---
name: elvideo
description: Make and edit short videos from raw footage, a voice, photos or only an idea. Reads takes as text, cuts by the words people say, animates in HTML with a real camera shutter, mixes sound and measures the finished film. Use for reels, shorts, ads, launch films, explainers, captions, recuts and reviews of a finished video. Skip live streaming and feature-length projects.
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/takes.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/look.mjs *)
license: MIT
compatibility: Node 22, ffmpeg and a Chromium 157 browser. Speech, faces and cutouts need macOS 26.
metadata:
  version: "0.1.0"
---

# elvideo film contract

Follow the person's decisions, then their brand, then these defaults. A film earns its seconds when one person would send it to another. Say one thing, and let the picture say it.

Rules with an ID bind. Examples and other numbers are defaults: when the film needs better, do that and say why.

## 1. Size the job

- **Touch-up.** A trim, a caption, a level. Change it, render, look once.
- **Piece.** A new film, or a recut that changes what it says. Take every step below.
- **Ask first** when it costs money, publishes something, copies a voice, or states a price, a result or a comparison nobody confirmed. Do the rest meanwhile.

## 2. Open the references

Open the file of every row that matches, usually one to three. They hold tested shapes and limits that memory gets wrong. Paths start at this folder.

| The job touches | Open |
| --- | --- |
| An idea, a hook, a script, a film that does not work | [Idea](references/idea.md) |
| Recordings, speech, captions, a recut | [Cut](references/cut.md) |
| Anything that moves: type, graphics, cutouts, lenses | [Motion](references/motion.md) |
| A voice, music, effects, loudness | [Sound](references/sound.md) |
| Other sizes, the parts apps cover, upload, another editor, results | [Delivery](references/delivery.md) |

## 3. Work in this order

1. **Read what was recorded (F1).** `node scripts/takes.mjs <files or folder>` gives the speech as phrases with cut points and everything else as one picture. Never go through a recording frame by frame. The machine mishears names, brands and prices: take those from the person or the product.
2. **Find the film in it (F2).** Write one line before any scene: who sends this to whom, and with what words. Name the version anyone would make and refuse it. The best sentence is often in the middle of the take.
3. **Write one scene.** One HTML file holds the cut, the motion and the sound, beside the person's files or where they ask. Anchor graphics to takes by name, never to seconds you added up.
4. **Rehearse (F3).** `node scripts/look.mjs scene.html` measures it before rendering. Open the picture, answer every lead and do the cold read it prints. Look closer at what changed with `--from 7 --to 9`. If the third round still fights the same problem, the idea is wrong, not the easing.
5. **Render.** `node scripts/render.mjs scene.html`. `--draft` is for timing, never for judging the look.
6. **Check the file, not the scene (F4).** `node scripts/look.mjs film.mp4` measures loudness and prints what a machine hears. Compare it with the script word by word: a cut leaves half a syllable, or swallows the *no* that carried the meaning.
7. **Hand it over.** You see frames and numbers. You do not hear, and you do not laugh. Say which seconds need the person's ears and eyes. `render.mjs scene.html --play` shows them the scene live, with sound.

## Always

- **F5. Time is the only input.** Every frame depends on `t` and nothing else: no transitions, timers or live data. Then a fix in one second leaves the others as they were.
- **F6. Faces, hands and the product stay clear.** Words get a place of their own. Text over a face loses both.
- **F7. A cut keeps the meaning.** Reorder to tell it better, never to make someone say what they did not. Captions carry the person's words, spelled right.
- **F8. Only facts.** Claims, prices, names and results come from the person or the recording. No invented reviews, numbers or urgency.
- **F9. Rights.** Music, voices, faces and other people's clips need permission that covers this use. A cloned voice belongs to the person who asked.
- **F10. Originals stay untouched.** Write new files. Publishing, uploading and paying wait for a clear yes.
- **Report** the one-line idea, the file, its length and measurements, the leads you left and why, and what nobody has checked.
