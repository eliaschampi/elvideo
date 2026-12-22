# Sources and attributions

The text and the code of elvideo are its own. These projects and pages informed it. None of their code or assets is in this package.

## What informed the design

| Source | Decision in elvideo |
| --- | --- |
| [elskill](https://github.com/eliaschampi/elskill): a contract on one page, references by need, scripts that measure, rules with an ID | The same shape. SKILL.md opens one to three references, and three scripts do the looking |
| [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) and its account of [HTML to video](https://www.heygen.com/research/html-to-video): agents write plain HTML better than a framework | One page, without a bundler or packages. Here the browser paints into a canvas instead of taking screenshots, which gives an open shutter |
| [video-use](https://github.com/browser-use/video-use): the transcript is what an agent edits | `takes.mjs` gives phrases with cut points before any picture |
| [editar-video](https://github.com/josemacanbe/editar-video), [ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill), [Herk Edit Kit](https://github.com/nateherkai/herk-edit-kit), [OpenMotion](https://github.com/nexu-io/openmotion) and a [comparison of the five](https://www.josemacanbe.com/en/blog/mejores-skills-claude-code-editar-videos): none of them avoids covering faces every time, and a shared shelf of cards ends in films that look alike | Faces are measured, there are no cards, and the idea comes first |
| [SkillsBench](https://arxiv.org/abs/2602.12670): two or three compact skills help more than exhaustive ones | A budget for each file and for the largest route |

## Facts and where they come from

Checked in December 2026.

- **HTML in canvas.** [Concepts](https://developer.chrome.com/docs/web-platform/html-in-canvas/concepts), [changes during the trial](https://developer.chrome.com/blog/html-in-canvas-ot-changes), [proposal](https://github.com/WICG/html-in-canvas). What the camera does not see was measured on Chromium 159.
- **What X rewards.** The weights are those of [param.rs](https://raw.githubusercontent.com/xai-org/x-algorithm/main/home-mixer/params/param.rs), as synchronized on 17 December 2026.
- **The voices of macOS.** Apple's license allows them for personal, non-commercial use: [macOS Sierra](https://www.apple.com/legal/sla/docs/macOS1012TouchID.pdf), and earlier ones say the same. The current text was not found through search, so read it on your Mac before relying on this.
- **Synthetic voices.** [Licenses of open models](https://www.cekura.ai/blogs/open-source-tts), [plans of ElevenLabs](https://aimaster.me/articles/elevenlabs-pricing). Third parties, not the vendors.
- **Music for businesses on TikTok.** [Commercial Music Library](https://ads.tiktok.com/business/en-US/blog/audio-library-royalty-free-music).
- **Labels for AI content.** [TikTok](https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content), [Meta](https://www.meta.com/help/artificial-intelligence/1783222608822690/).
- **Limits of X for free accounts.** Guides agree on 140 s and 512 MB, for example [this one](https://superx.so/blog/twitter-video-length-limit). X's own page was not read.

## Conventions, not findings

These numbers are the author's starting points. No study behind them was verified: the parts that apps cover, the reading time of a text, seven words on the first picture, the length of a movement, 12 dB of music under a voice. The [log](elvideo/references/delivery.md#keep-a-log) exists to correct them.
