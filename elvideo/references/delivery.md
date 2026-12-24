# Delivery

## The file

`render.mjs scene.html film.mp4` writes H.264 and AAC with the size and frame rate of the scene. Default to 1080×1920 at 30 fps for a vertical short. Protect the originals and choose a fresh output name. It writes up to 2.5 MB per second, and `data-grain` gets there: lower it for a film sent by chat.

`look.mjs film.mp4 --brief` checks the actual file. Read its strip from top to bottom for text timing (scene only), motion and sound. White marks are cut estimates. A wipe can produce more than one. Check the opening, last hold, speech, quiet and any black intervals. Use `--at 0,1.2` for larger pictures, and add `--part 0,420,1080,860` for one piece at its real size: edges, blur and teeth do not show in a small one. For a long report, search the saved text for the specific second.

## The parts apps cover

Buttons, names and descriptions sit over a vertical film. Keep words, faces and products out of the top 8 %, the bottom 20 % and, in the lower half, the right 12 %. These are cautious numbers, not official ones. `look.mjs` reports text that enters them. Something may move through: nothing should have to be read there.

## Frame 0 is the cover

It is what a stopped thumb sees, and often the cover until the person chooses another picture. See it alone with `node scripts/look.mjs scene.html --at 0`.

## Another shape

Copy the scene, change `data-size` and place things again. Because everything is anchored by name, the timing survives. A crop decides for you, and cuts the face. 1080×1350 suits feeds, 1920×1080 suits a page or a television. In a horizontal film a person can fill one side and the words the other.

## Labels and permission

- Check the destination’s current disclosure rules for synthetic images, voices and video before posting.
- Whoever appears agreed to this use. For a child, their family did.
- An ad looks like an ad. Say so where the law or the app asks for it.

## Another editor

Color and voice repair come before the cut. In DaVinci Resolve or any other, treat the whole recording, export it with the same length and start, and point `src` to the new file. Every time in the scene still fits. The finished MP4 can also go into a longer timeline as one more clip.

## Keep a log

If the person wants to track results, keep one row per film in their log.

```md
| Date | Film | App | Who sends it to whom | What we expected | After a day | After a week | Learned |
```

- Write the expectation before publishing. Afterward everything looks obvious.
- Count what travels: sends, copied links, replies, quotes, follows. Then how much of it people watched. Likes come last.
- Numbers come from the person's own statistics, never from an estimate.
- Change one thing between two films, or the row teaches nothing.
- Before a new idea, read the last ten rows. When they contradict this skill, the rows win.
