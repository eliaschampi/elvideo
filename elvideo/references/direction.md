# Direction

Decide these six lines before any code and leave them as a comment at the top of the scene. The brief and the brand win over every one.

1. **Who sends it to whom, with what words.** "To my sister: your cat, again." Nobody to send it to, no film yet.
2. **What anyone would make.** Near black with one accent, cream with a red word, cards, a logo at the end. Name it and leave it.
3. **The event.** One thing from the subject's own world, a verb that cannot be undone and what it leaves behind. "Appears" is a slide. "Falls" is weak. "Falls and bursts" is a film.
4. **Matter and light.** What it is made of, how light slides on it or goes through it, how it gives when something hits it. "Ice cream" guides nobody. "A matte scoop that sweats and drips shiny" does.
5. **Two colors that own the frame,** strong enough to name from across the street and taken from the subject. One takes the frame from the other at the event. A third is a small accent. Blue with orange is where everybody lands: choose it only if the subject insists.
6. **The last frame.** Draw it first. What the event left behind writes the name, the price or the answer.

Then see it as three posters: about to happen, no way back, what it left. If a stranger cannot name the thing in each one, change the drawing, not the text.

For a look the brief leaves open, `start.mjs` deals six cards. Keep the ones that surprise you and still fit, swap the rest.

## A film, not slides

| The habit | Instead |
| --- | --- |
| A new screen for each line | One place. Each line changes what is already there, and the thing crosses the cuts |
| Words in the middle that fade in | Words that are a thing: made of its matter, painted on it, pushed by it, behind it |
| Everything the same size and speed | One thing larger than the frame. A long hold, then a blow that lasts three frames |
| Things enter and stay | They arrive, do something, and something else gives way |
| Glows, particles, gradients | Light from one side, a shadow on the ground, a surface worn by use |

[Matter](matter.md) gives light, shadow, 3D letters and physics. [Motion](motion.md) gives weight, type, texture and the camera.

## Crossing a cut

- **On the gesture.** Cut inside the fastest movement. The next shot finishes it.
- **By shape.** What filled the frame turns into a part of the next thing.
- **Flood.** The second color leaves the point of contact and takes the frame: `clip-path: circle(calc(var(--flood) * 1%) at 40% 60%)` with `--flood` from `stage.move`.
- **Through it.** The camera goes into the letter, the bite, the hole, and that is the next place.
- **Hard,** on the word. Most cuts are this one.
- **No cut.** One take that ends where it began, with `data-loop` on `main`. Whatever moves by itself turns a whole number of times. `look.mjs` measures the join.

## The story

- **Opening.** Try two in words: the consequence first, or a contradiction the viewer sees before anyone says it. For a hard choice render both with `--to 2`.
- **Evidence.** Every beat adds a fact, an action or a turn. Cut the line that describes the picture.
- **An ad** shows what a buyer could check. **A tutorial** starts on the mistake. **A joke** protects the pause before the turn.
- **Quoted speech** keeps its meaning (F7).
- **The end** holds long enough to read on a phone.

## A minute or more

- One question stays open until the last beat. Each part answers a piece of it and opens the next.
- Something fills up in plain sight: a map, a shelf, a bill. If two parts could trade places, nothing does.
- One place, one lamp, one lens. Come back to it.
- Cut on the beats of one grid and render by parts with `--from` and `--to`, to remake one alone. Importance decides how long each lasts: equal parts are a slideshow.

## A series

One scene, and a guion with its voice for each episode. The place, the lamp and the last gesture repeat. The question changes.

What is anchored to a beat or a word follows a new voice by itself. For another language copy the scene, change the guion, the voice, `<html lang>` and the texts drawn on things, and rename the anchors that name a word: `look.mjs` lists the ones nobody says.

## Before you deliver

Put another product's name on it. If the film still works, go back to line 3. In the sheet, find the first picture that adds nothing and remove it before polishing any transition. No platform guarantees reach: write one guess in the [log](delivery.md#keep-a-log) and compare it with what happened.
