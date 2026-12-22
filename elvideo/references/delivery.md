# Delivery

## The file

`render.mjs` writes an MP4 that every app accepts: H.264 and AAC, 1080×1920, 30 fps, BT.709, −14 LUFS. A minute weighs up to 150 MB. Apps compress it again, so a clean heavy file ends up looking better than a light one.

`look.mjs film.mp4` measures the file itself. An answer to give before handing it over: is the first picture right, does it hear what was said, does any stretch stay black or silent without a reason?

Limits change. In December 2026 guides agree on 2 min 20 s and 512 MB for free accounts on X. Check the app's help page before relying on a limit.

## The parts apps cover

Buttons, names and descriptions sit over a vertical film. Keep words, faces and products out of the top 8 %, the bottom 20 % and, in the lower half, the right 12 %. These are cautious numbers, not official ones. `look.mjs` reports text that enters them. Something may move through: nothing should have to be read there.

## Frame 0 is the cover

It is what a stopped thumb sees, and often the cover until the person chooses another picture. See it alone with `node scripts/look.mjs scene.html --at 0`.

## Another shape

Copy the scene, change `data-size` and place things again. Because everything is anchored by name, the timing survives. A crop decides for you, and cuts the face. 1080×1350 suits feeds, 1920×1080 suits a page or a television. In a horizontal film a person can fill one side and the words the other.

## Labels and permission

- TikTok asks for a label on AI content with realistic images, audio or video, and Meta on photorealistic video and realistic-sounding audio. A drawn scene is neither. A synthetic voice that passes for a person is.
- Whoever appears agreed to this use. For a child, their family did.
- An ad looks like an ad. Say so where the law or the app asks for it.

## Another editor

Color and voice repair come before the cut. In DaVinci Resolve or any other, treat the whole recording, export it with the same length and start, and point `src` to the new file. Every time in the scene still fits. The finished MP4 can also go into a longer timeline as one more clip.

## Keep a log

Nobody knows beforehand which film will travel. What can be known is what happened to the last twenty. Keep `videos.md` beside them, one row for each:

```md
| Date | Film | App | Who sends it to whom | What we expected | After a day | After a week | Learned |
```

- Write the expectation before publishing. Afterward everything looks obvious.
- Count what travels: sends, copied links, replies, quotes, follows. Then how much of it people watched. Likes come last.
- Numbers come from the person's own statistics, never from an estimate.
- Change one thing between two films, or the row teaches nothing.
- Before a new idea, read the last ten rows. When they contradict this skill, the rows win.
