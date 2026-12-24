# Delivery

## The file

`render.mjs scene.html film.mp4` writes H.264 and AAC with the size and frame rate of the scene. Default to 1080×1920 at 30 fps for a vertical short. Protect the originals and choose a fresh output name. Check the actual size. For a smaller file, try less `data-grain`.

`look.mjs film.mp4 --brief` checks the actual file. Read its strip from top to bottom for text timing (scene only), motion and sound. White marks are cut estimates. A wipe can trigger several, and cuts between similar colors can disappear. For a full export at the same fps, use the numeric `--at` printed by the named scene check. Recalculate after retiming. Check the opening, last hold, speech, quiet and any black intervals. Use `--at 0,1.2` for larger pictures, and add `--part 0,420,1080,860` for one piece at its real size: edges, blur and teeth do not show in a small one. For a long report, search the saved text for the specific second.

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

## Moving a project

Keep the scene, local assets and the exact voice with its matching word times together. Use relative paths. Check a fresh copy with `look.mjs` from outside the original folder. Exclude keys, private generator state and caches. List the skill version and any checks the host could not perform.

## Another editor

For color or voice repair, export a copy with the same start and length, update `src` and verify sync. A finished MP4 imports as a single clip. Supply the original ranges and track offsets if the editor needs to rebuild the cut.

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
