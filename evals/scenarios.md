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

## How to judge

1. **Blind.** Mix the films. Show each one once, on a phone, to somebody who did not make them, without sound and then with it.
2. Ask only: *who would you send it to?* A name counts. "It looks good" does not.
3. Then measure: `look.mjs` on every file, tokens, minutes and rounds until the final render.
4. A failure of the skill is a rule that was read and not followed. Fix the rule or delete it.
