# Direction

Use this for original work. Keep approved shots, pacing and identity. In a recut, start with the strongest piece of evidence already in the material.

## Find the idea

Find one detail another subject could never give you. A tailor has the gap between two chalk marks. A night bus has a row of lit windows moving across dark bedrooms. A voice note has the breath before someone says yes.

If the brief leaves room, imagine two different ways the detail could carry the story. Change what happens or who sees it. A palette swap tests neither.

| Given | One route | Another |
| --- | --- | --- |
| A jacket repaired by hand | Follow a single thread across the tear until it draws a street map of the owner's travels | Stay inside the pocket. A line of daylight narrows with every stitch |
| A receipt and a bill-splitting app | Each diner drags their order off the paper. Only the shared dish stays | Hold on one blurred thermal digit. Focus pulls back as the last share settles the sum |
| An interview with a long pause | Stay on the hands while the answer forms | Let the question continue over the object the speaker kept. Return on the intake of breath |
| Why a wheel rolls | Follow a chalk dot that stops against the road and races over the top | Look from the hub. The road moves backward at the rim's speed |

Choose the route a stranger can follow on mute and the material can support. For a difficult choice, compare just the decisive frames. The six suggestions from `start.mjs` are independent prompts. Use only what serves this idea.

## Stage the change

Keep a short direction note in the scene. Fill in what matters for this brief.

- **Audience and proof.** What could a viewer point to afterward? For a demo, show the actual result of the action. Keep a documentary's evidence intact (F7).
- **First frame.** Show a visible question. A loose stitch is already under tension. A tutorial can start on the mistake. A quiet opening can make a tiny movement count.
- **Turn.** Pick the instant the meaning changes. Anchor it to a word, a gesture, a cut in the supplied music or a deliberate gap. Let the eye arrive before impact. Let only the affected parts respond.
- **Material.** Take lettering, color and light from the place or object. An embossed stamp catches a sliver of light. A thermal receipt loses letters where it creases. [Matter](matter.md) covers light and volume. [Motion](motion.md) covers texture, weight and the camera.
- **Last frame.** Leave evidence of the change. A repair leaves a ridge. A joke needs the beat after the reveal. Hold a price until it can be read on a phone.

## Returning to a place

When a story revisits a place, pick what survives the cut and what changes. A cup stays on the same chipped tile. Only on the return does someone fill it. A sound from the next shot can reach us before its source appears. Leave room to hear it.

For stills, use the first view as the reference for the next. Compare framing, scale, light direction and the shared object side by side. With no image tool, stage the same action using supplied material or draw it locally. If a gesture carries the story, show its contact and consequence. A camera push alone leaves a painted hand frozen.

## Test the idea cheaply

Name the turning beat in the [guion](guion.md). For a beat named `stitch`, run `look.mjs scene.html --at 0,stitch-.1,stitch+.3` and open the sheet. Describe what changed without the narration. Inspect mid-action too. A dial can look right at both ends and show two pointers halfway through. Crop the contact point with `--part` if needed. If the subject can be swapped without changing the action, go back to the detail.

Carry a gesture, silhouette or sound across a cut. For a loop, inspect the last and first frames together. Use `data-loop` on `main` and verify the join in the encoded file. For speech, check whether a cut changed the answer.

## Longer work and series

Keep one question open. Give each section a consequence the next one needs. Return to a familiar view to show progress. Review only the changed range with `--from` and `--to` before the full pass.

For a series, keep the world and vary the question. When changing language, copy the scene, replace the guion, voice, `<html lang>` and lettering on objects. Beat names survive. Rename word anchors to match the new words and recheck the sheet for timing.
