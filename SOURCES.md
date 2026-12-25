# Sources and design decisions

These references and the supplied voice patch informed the design. No external engine or animation pack ships with the skill.

## What changed in 0.4.0

On 24 December 2026 four agents made a film from the same open brief, thanking the customers of a shop at Christmas. The owner compared the four, and the logs of the sessions showed where the time and the tokens went.

| Source | Decision |
| --- | --- |
| Films that paint their words on a canvas | Two of the four did, and the review said nothing about their texts: they were only dots. The page now notes each word as it is painted. Labels with one defect share a lead, and what could not be checked is named. |
| The film the owner refused as childish and too colorful | It had eight strong colors over 59 % of the picture. The others had one or two and stayed under 24 %. More than three over 30 % is now a question: what does each one say? No number is right, so the guides name none. The color card is gone. |
| An agent that sends every file it opened again at each step | A 37 MB film cost it 54 minutes of waiting. `look.mjs` and `takes.mjs` print a light copy. Eight finished films went from 270 to 5.6 MB in 12 seconds. |
| Where the tokens went | Choosing an idea and making the sound took 44 % in one session. Now there are at most three ideas, then three stills before any movement, and five cards instead of six. The stage mixes, with side and pitch on each sound, so nobody writes a mixer. |
| The only voice the guide named was in every film | The guide names none. `--voices` lists them by [gender](https://docs.cloud.google.com/text-to-speech/docs/gemini-tts) and [character](https://aistudio.google.com/docs/speech-generation), in Google's words. |
| The design the owner liked most, and generated pictures that people noticed | The first used the shop's own photos. The [photos guide](elvideo/references/photos.md) puts them first. |
| Two new agents with the same short brief, six real photos and some music | Both offered three ideas, drew three stills and stopped for a yes. The first film was photos taking turns with a slow zoom, so the photos guide now calls that slides. The second printed a receipt and tore it off. They took 4 and 5 minutes, without the wait for the yes. Notes about the owner's taste were in their view, so this says little about color. |
| Two narrated films the owner calls modern: a story drawn with simple figures and light, and a phone scam told with lines of neon | Something acts on every phrase, each color means someone, one kit of pieces lasts the whole film and the captions light up with the voice. The guides had turned cautious, with photos before drawing, two or three colors and no sound made in code. They now share one idea: everything in a film has a job. [Explain](elvideo/references/explain.md) has two scenes to start from. |
| A nine second greeting made with the new guides | Four notifications sing the first notes of a public domain carol, the phone goes off, and one dot of its clock falls and lights the tree they had been building. An outside model that saw only the light copy told the story in order, read every word and named the cause of the light. It also called the first version a template, for its even gold outlines, its glow and a loose bulb. Two lines went back to the guides: make the last frame out of what was already there, and let each movement be a note of the melody. |
| What made room for it | Lines the review already prints, pointers the start table already gives, and a ban that contradicted the stage's own sounds. The package limit went from 256 to 264 KB with the owner's permission. The other limits stay. |
| Defects found on the way | Chromium showed only the first of several canvases in separate boxes, so each one now has its own `contain: paint`. A JPEG used as a still clip failed because ffmpeg skipped its only frame. Film grain passed for movement, so the review missed stretches where nothing moves. |

## What changed in 0.4.3

- Flashes. `look.mjs` counts them in a finished film after [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html): opposite jumps of light or of saturated red over a quarter of the frame, more than three in a second. Before, a full white strobe at ten a second gave no lead. It simplifies the area rule and certifies nothing. A scene that is not rendered yet is not counted.
- Shape. An element, a text or an SVG shape that never enters the frame is named. Before, a vertical scene changed to 1920×1080 could lose its subject with no lead. What a canvas paints outside is still not seen.
- Size. 1080×1350 was recommended by the delivery guide and refused by the stage. The width has to be a multiple of four and the height only even.
- A film whose sound outlasts its picture by a few hundredths stopped the review. It now looks at the last frame there is.
- Output. A render replaced any file that had the name of its output. It now signs its films with the comment `elvideo` and replaces only those.
- Movement. Grain up to .1 is told from movement. At .2 a still film passes as moving.
- Films without a story have a place in the direction guide: first touch, fullest moment, rest.

## What changed in 0.4.2

An outside review read the guides without running them. It quoted two lines that judged a film by its force and by its light. Read again from start to end, the guides held more tastes written as rules.

| It said | Now |
| --- | --- |
| "Falls and bursts" is a film, "appears" is a slide | An action is judged by what it changes. A quiet one can hold a room. |
| Flat shapes look like clip art, and explaining needs gradients and haze | Flat is a matter like any other. Depth comes from a lamp or from overlap, size and empty space. |
| What matters is the brightest thing | It has the strongest contrast, light or dark. |
| Near black with one accent, or cream with a red word, means that nothing has a job | A look chosen before the idea is the one everybody has. The colors named there can be right. |
| Hide a jump cut | Cover it only if the jump is not the rhythm you want. |
| Animate after a yes, with the exception kept in another guide | The entry says it: if nobody can answer, choose. |

The starting cards were all light and volume. Four now lead to flat ink, one line, plain daylight and an empty frame. The review had the same bias. A flat scene with a phone that trembled was told that nothing moved, because the change was averaged over the whole picture and the scene was reduced in one step. It now looks at the eighth dot that changes most. In the scenes and films measured, grain reached 3 and the small movements 5 or more.

Not adopted: scores given without running the skill.

## Voice, recordings and handoff in 0.3.0

| Source | Decision |
| --- | --- |
| Supplied `elvideo-voz.txt` proposal | Adapt its Spanish number rules, comparison cases and single-speaker request. Use the stage parser for both readings. Select a specific recording so another download cannot become the voice. Separate approval, generation and checking so a transcript failure never costs another take. |
| [Gemini single-speaker REST](https://ai.google.dev/gemini-api/docs/generate-content/speech-generation) and [model card](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash-tts) | Pin the v1beta origin. Put style outside the reading. Require a complete unary WAV. The service limits are 8,192 input and 16,384 output tokens. |
| [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash-tts) checked 24 December 2026 | Standard USD per million input and audio tokens are 0.50 and 9 through 2026, then 1 and 18 from January 2027. At 25 audio tokens/s, budget 20 seconds plus 1.2 seconds per word up to the service limit. Recheck on price changes. The estimate cannot establish the actual tier. |
| [Gemini key guidance](https://ai.google.dev/gemini-api/docs/api-key#security) | Environment first. A scoped per-user environment file also works for agents launched without the shell. No project key lookup, base URL override, redirects or provider error bodies. |
| Installed Sound skill and DaVinci Resolve Studio 21.1.1 scripting API | Let the host provide optional tools. Separate dry speech from effects and music. Identify the project and bin before import and verify the returned paths. |
| Local `Documents/elskill` 0.10.1 | Measure the actual routes, keep rule IDs stable and exercise each CLI through its public command with isolated provider responses. |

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
