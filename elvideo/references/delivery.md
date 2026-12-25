# Delivery

## The file

`render.mjs scene.html film.mp4` writes H.264 and AAC at the size and frame rate of the scene. Default to 1080×1920 at 30 fps for a vertical short. Choose a fresh output name. For a smaller file, try less `data-grain`.

On the sheet of the film, white marks are cut estimates: a wipe can trigger several, and cuts between similar colors can disappear. `--at 1.2 --part 0,420,1080,860` shows one piece at its real size: edges, blur and teeth do not show in a small one.

## The parts apps cover

Buttons, names and descriptions sit over a vertical film. Keep words, faces and products out of the top 8 %, the bottom 20 % and, in the lower half, the right 12 %. These numbers are cautious, not official.

## Frame 0 is the cover

It is what a stopped thumb sees, and often the cover. See it alone with `look.mjs scene.html --at 0`.

## Another shape

Copy the scene, change `data-size` and place things again. Anchored by name, the timing survives. A crop decides for you, and cuts the face. 1080×1350 suits feeds, 1920×1080 suits a page or a television. In a horizontal film a person can fill one side and the words the other.

## Labels and permission

- Check the destination’s current disclosure rules for synthetic images, voices and video before posting.
- Whoever appears agreed to this use. For a child, their family did.
- An ad looks like an ad. Say so where the law or the app asks for it.

## Moving a project

Keep the scene, local assets and the exact voice with its word times together, with relative paths. Check a fresh copy with `look.mjs` from outside the original folder. Exclude keys and caches. List the skill version and any checks the host could not perform.

## Another editor

For color or voice repair, export a copy with the same start and length, update `src` and verify sync. A finished MP4 imports as a single clip: supply ranges and track offsets to rebuild the cut.

## Keep a log

If the person wants to track results, keep one row per film in their log.

```md
| Date | Film | App | Who sends it to whom | What we expected | After a day | After a week | Learned |
```

- Write the expectation before publishing. The numbers come from the person's own statistics: sends, links, replies and follows first, likes last.
- Change one thing between two films. Before a new idea read the last ten rows. When they contradict this skill, the rows win.
