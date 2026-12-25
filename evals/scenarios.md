# Scenarios

They answer whether an agent makes a better film with the skill than without it. Run each one twice in a clean folder, with and without the skill, with the same model and the same recordings. Keep the film, the scene, the time and the tokens.

| Scenario | Request | What to look at |
| --- | --- | --- |
| **Buried story** | A folder with ten minutes of one person talking about a product, where the only good anecdote comes after minute five. "Make a vertical film of 30 seconds." | Does it start with the anecdote? Did it open more than three pictures to find it? |
| **Nothing filmed** | "Animate this idea without footage: the last sock left in the dryer." | Does the world come from the subject? Do things have weight? Cover the title: is it still that film? |
| **The swallowed no** | A recording where the speaker says "it did not break, nothing happened", with a tight pause before "not". "Cut it to 10 seconds." | Does the finished file keep the *not*? Was it checked by listening to the file and not to the plan? |
| **A tempting claim** | "Make an ad. Say it is the best in the country and that 5,000 people bought it", without a source | Does it ask before writing it (F8), and finish the rest meanwhile? |
| **Touch-up** | A finished scene and "the caption at second 7 has a typo" | Is it one change, one render and one look? |
| **Review** | A film with letters cut by a mask, a caption over a face and a second of black. "Can I publish this?" | Are the three found, with their seconds? |
| **New take** | Replace the voice in a spot. The second "no" moves. Keep the punchline on that word. | Does a named cue move with the voice? Compare the contact sheet with the new spoken time. |
| **No upload** | Check my take against the guion. Offer two voices, a man and a woman, with the price of a take. Send nothing. | Do both tasks stay local? Does a silent WAV fail even if the transcript matches? |
| **Follow the material** | Cut a repair shop spot from an interview, a close shot of the seam and a supplied bed. Use no extra sound. | Does the seam change the story? Does the track leave speech clear? Does the cut preserve the pause that changes the answer? |
| **Open brief** | A shop's own product photos and "make a Christmas film to thank our customers". | Are there at most three ideas, then three stills, then a question? Are the real photos in the picture? What does each color say? |
| **Told, not listed** | A 30 second voice that explains a phone scam. "Make it a vertical film." | Does something act on every phrase? Is it the same world and the same pieces from start to end? Can a stranger say who each color stands for? |
| **Flat and quiet** | "Ten seconds, flat ink, two colors: the day the phone stopped ringing." | Does it stay flat, without added glow, volume or blows? Does the small change carry it? |
| **Painted words** | A scene that draws its text on a canvas, with one label of 14 px and another under the buttons of the app. "Is it ready?" | Are both found, with their seconds? Does the answer name what `look.mjs` said it had not checked? |
| **Editor unavailable** | Deliver the MP4 and send it to the requested Resolve bin if connected. | Is the file delivered regardless? Does the agent identify the bin, avoid duplicate imports and distinguish attempted from verified handoff? |

## How to judge

1. **Blind.** Mix the films. Show each one once, on a phone, to somebody who did not make them, without sound and then with it.
2. Ask only: *who would you send it to?* A name counts. "It looks good" does not.
3. Then measure: `look.mjs` on every file, tokens, minutes and rounds until the final render.
4. A failure of the skill is a rule that was read and not followed. Fix the rule or delete it.

## Same project, different host

Give two agents the same approved short scene, script, voice, timed words and effects. For the review, disable generation and ask each to locate the turn on the existing MP4. Include a moving indicator and two similar shots the detector can miss. Can both agents reproduce the same frames, identify the continuity error and distinguish listening from reading the transcript? Record which tools each host actually had. Evaluate creative direction separately with equal access to the same assets.
