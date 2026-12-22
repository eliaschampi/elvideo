# Cut

Edit by reading. The recording is a text with times, and the cut is a list of its parts.

## Read the takes

```sh
node scripts/takes.mjs footage/                       # a folder or some files
node scripts/takes.mjs take.mp4 --from 46 --to 63     # every word with its second
```

```text
## 2. take.mp4  142.8 s, 1728x3072, 60 fps, a face in 6 of 6 looks
46.89 51.53  When I arrived this one was not in the bag we had taken,
51.79 56.93 +because it had fallen while we ran ~right~ in the middle  (said again at 63.10)
```

- The two numbers are cut points: paste them into `data-in` and `data-out`. They hold a little air and never reach the next word.
- `+` means there is no pause before the phrase. A cut there is heard unless something hides it.
- `~word~` was a guess. Names, brands and prices need a person or the label on the box, even without the mark.
- `(said again at …)` marks a repeated take. The last one is usually the best, and look at both before choosing.
- Where nobody speaks, `sounds at` lists taps and clicks. They are cut points, and [music](sound.md#the-sounds-of-the-thing-itself).

`--from` and `--to` print each word with the second it starts. A number in brackets is where a word ends before a pause. Without brackets two words touch: end the cut some 50 ms before the next one starts, or its first letter stays.

## The cut is a list

```html
<!doctype html>
<html lang="es">
<meta charset="utf-8">
<script src="stage.js"></script>
<style>
main { background: #22302a; color: #f4efe2; font: 800 92px/1.1 "Avenir Next", sans-serif }
#near { scale: 1.12 }
.said { position: absolute; left: 70px; right: 70px; top: 190px; text-wrap: balance }
.said .word { animation: arrive .16s var(--glide) calc(var(--say) * 1s) both }
.said .key { color: #ffcf4a }
@keyframes arrive { from { opacity: 0; transform: translateY(24px) } }
</style>
<main data-size="1080x1920" data-fps="30">
	<div>
		<video id="turn" src="take.mp4" data-in="1.2" data-out="2.6"></video>
		<video id="near" src="take.mp4" data-in=".2" data-out="1.4"></video>
	</div>
	<video src="detail.mp4" muted data-at="#near+.3" data-for=".6"></video>
	<p class="said" data-words="words.json" data-captions>
		it was still there
		in the middle of the *road*
	</p>
</main>
</html>
```

- Videos inside one parent follow each other. A picture that covers a cut goes in the main element, muted and anchored: `data-at="#near+.3"`.
- Cuts inside one take jump. Hide a tight one with a cutaway, or change the size by 8 to 15 % so that it looks meant.
- Moving a cut a few hundredths costs nothing: extracted frames are kept by the second.

## Shape

1. Drop the greeting. Start on the sentence with the most tension, even if it happened later, and then tell it in order.
2. Take out pauses longer than about a third of a second, false starts and what the picture already says. Leave one pause on purpose, before the turn.
3. Keep the speaker's rhythm. When every breath is gone, a person sounds like an advertisement.
4. Watch the meaning (F7). A trimmed "no" turns a sentence around. After rendering, `look.mjs film.mp4` prints what a machine hears: compare it with the script word by word.

## Captions

`data-captions` takes the text you write and the times of the voice. Each line of text is one caption, and it leaves when the next begins or when the voice stops.

- Write what is said, spelled right: the machine only supplies the clock. Two to six words that belong together make a line. With an empty element, lines of four words are made from what was heard; read them before keeping them.
- `*word*` gets the class `key`. One in a line, or none.
- Words carry `--say` and `--said`, the seconds they start and end inside their line. Animate `.word` with them.
- `data-spoken` is for a text that builds up and stays.
- Times come from every voice in the film that is not `muted` or ducked. The language is the one in `<html lang>`. Where nothing transcribes, `data-words="words.json"` on the recording supplies them as `[[start, end, "word"], …]`.
- Limit a holder with `data-at` and `data-until`, so that two of them never share a frame.

**Give the words a place.** A band, a wall, a sign, the ground: somewhere that belongs to the film, away from faces, hands and the parts [apps cover](delivery.md#the-parts-apps-cover). A film read in silence must still make sense, because most first seconds are silent.

## Many recordings

Ask what the film needs before reading everything: `takes.mjs` on a folder prints all the speech and up to 36 pictures a sheet. Choose with the text, confirm with the sheet, and open one moment large with `look.mjs take.mp4 --at 12.4` only when a decision depends on it.
