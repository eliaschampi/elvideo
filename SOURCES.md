# Sources and design decisions

The implementation and examples are original. These references informed the design. No external engine or animation pack ships with the skill.

## What changed in 0.2.0

| Source | Decision |
| --- | --- |
| [elskill 0.10.1](https://github.com/eliaschampi/elskill) and the local checkout | One starting route, stable rule IDs, tests at the CLI, budgets on the files agents read. |
| The supplied Spanish technical brief, December 2026 | Combine narrative direction, word timing, a contact sheet and measurement. Name the reel anyone would make and reject it, take palette and objects from the subject, swap the product as a last test. Keep service prices, rankings and entitlement guesses out of the skill. |
| First drafts made with the skill itself | Agents had a clock and rules but no light, matter or physics, so they set flat type on cream. A shared catalog of looks would only move the sameness. The stage now lights whatever shape the author writes, and an open look gets cards dealt from its own guion. |
| [Blind tests](evals/results/0.2.0.md#blind-use) with agents that had only the skill | What they could not find became a feature or a line: pictures printed on a solid, a sheet that shows the moments where most changes, a color card after two films in a row chose blue and orange, how to pass a film to another language. |
| [RenUI 4](https://eliaschampi.github.io/renweb/), by the author of this skill | One hue makes the whole skin. *One drop* rebuilds a card of it with its tokens. Filming an interface means building the part that matters again, large, and letting something from outside touch it. |
| Refraction through a rounded edge, by Snell's law with index 1.5 | `data-glass` computes how far each pixel of the edge sees and gives it to the browser as a displacement map, once per color. No library. The map is dithered with interleaved gradient noise, because 8 bits left teeth on straight lines. |
| [explainer-video](https://github.com/doorlessai/explainer-video) and one-take films made in code, December 2026 | Past a minute a film needs an open question, something that fills up and time given by importance. A second round over the three worst moments. |
| [fframes](https://github.com/dmtrKovalenko/fframes) and [Sculta](https://github.com/wrong-nebula/sculta) | Looked at and left out. The first draws SVG from Rust, faster, without the CSS, lenses and WebGL these scenes use. The second makes meshes, which the stage does not light. Revisit for long films of flat graphics or for real product models. |
| Inigo Quilez on [distance functions](https://iquilezles.org/articles/distfunctions/) and [soft shadows](https://iquilezles.org/articles/rmshadows/) | A solid is a short function that agents already know how to write. It needs no model files. The usual names work without defining them. The room, the materials and the letters are original. |
| [TinySDF](https://github.com/mapbox/tiny-sdf) | Distance to a letter measured from the browser's own text, so any font can become a solid. |
| [Motion Canvas time events](https://motioncanvas.io/docs/time-events/) | A named event can retime a movement. In elvideo the event can be a particular occurrence of a word in the recorded voice. |
| [HyperFrames](https://github.com/heygen-com/hyperframes) and [its HTML rendering research](https://www.heygen.com/research/html-to-video) | Retain a seekable HTML scene. The existing local renderer supports shutter sampling, cached footage, lenses and live rehearsal, so a second renderer would duplicate the clock. Revisit if the browser floor blocks a supported host. |
| [video-use](https://github.com/browser-use/video-use) | Use speech and a small selection of frames as the editing surface. Local reports preserve long transcripts without putting them all in the first reply. |
| [editar-video](https://github.com/josemacanbe/editar-video) and [ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) | Check fitted type, preserve the intended words, and measure the encoded file separately from the scene. |
| [Chrome for Testing](https://googlechromelabs.github.io/chrome-for-testing/) | Prefer an available standalone headless shell for background rendering. It uses a separate profile. The installer downloads nothing. |

## Rendering and judgment

[Chrome HTML-in-canvas concepts](https://developer.chrome.com/docs/web-platform/html-in-canvas/concepts), [API changes](https://developer.chrome.com/blog/html-in-canvas-ot-changes) and the [WICG proposal](https://github.com/WICG/html-in-canvas) informed the camera. The package tests exercise supported behavior. Hardware, fonts and browser builds can change pixels.

The initial design also drew on [Herk Edit Kit](https://github.com/nateherkai/herk-edit-kit), [OpenMotion](https://github.com/nexu-io/openmotion), [a comparison of editing skills](https://www.josemacanbe.com/en/blog/mejores-skills-claude-code-editar-videos) and [SkillsBench](https://arxiv.org/abs/2602.12670). The [0.1.0 record](evals/results/0.1.0.md) preserves that baseline.

Reading time, action-safe margins, typical pauses, ducking and loudness are working defaults. Adapt them to the destination and the person watching. The [results log](elvideo/references/delivery.md#keep-a-log) records actual outcomes.

The local MP4s of *Punto final* and *One drop* use original foley generated with OpenAI Sound. The portable [Punto final](examples/punto.html) is silent. The portable [One drop](examples/gota.html) has its chords, drops and keys written in code.
