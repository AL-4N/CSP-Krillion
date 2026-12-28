# CSP-Krillion (working title: rarebit)

A daily computer science trivia game for AP CSP. Every right answer scores, and the rarer it is, the more it's worth.

Live: https://csp-krillion.alan-ht-wang.workers.dev/

## How it plays

- **Daily round:** 5 prompts, one from each AP CSP Big Idea, 20 seconds each, the same for everyone that day. One try per day, and refreshing picks up where you left off.
- **Practice:** a mix of all five Big Ideas, or five prompts from just one. It counts toward your Big Idea averages, not your streak.
- **Study notes:** every answer comes with a short fact from the course and the full answer list, grouped by rarity.
- **Challenge links:** after a practice round, copy a link that gives a friend the same five prompts and your score to beat.
- **Scoring:** points depend on how many players we estimate would give that answer (`pointsFor` in `game.js`). Python ≈ 14, Haskell ≈ 97.
- **Wrong answers bounce back:** if it isn't on the list, try again until time runs out, or skip.
- **Autocorrect:** ignores case, spaces and punctuation, accepts other spellings ("JS" → JavaScript) and fixes typos ("javscript" → JavaScript). Short answers must be exact, and a word that is a right answer to another prompt is never treated as a typo ("Meta" is not "fixed" to "MEGA").
- **Stats, streaks and score history** are saved in the player's own browser.

## The look

A hacker's terminal in pixel art. The rarer your answer, the higher the view climbs: rooftops, clouds, satellites, then the moon. All the art is drawn by code in `scene.js`, where pictures are rows of letters and each letter is a color. People who turn on "reduce motion" get a still version.

## Files

```
public/        everything the website serves
  index.html   the screens and dialogs
  style.css    colors, type, layout
  prompts.js   the question bank (69 prompts, ~3,500 answers)
  scene.js     the pixel-art world and the rabbit (looks only)
  game.js      matching, scoring, rounds, stats, sound
  og.png       the picture shown when the site is shared
```

## Adding a prompt

Add an entry to the **end** of `PROMPTS` in `public/prompts.js`. Saved rounds and challenge links remember prompts by position, so don't reorder or delete old ones.

```js
{
  text: "Name a sorting algorithm",
  topic: "algorithms",                    // create, data, algorithms, systems or impact
  note: "Binary search only works on sorted data.",
  ignore: ["sort"],                       // optional: words that don't matter
  answers: [
    ["Bubble sort", 30],                  // [name, percent of players]
    ["Quicksort", 15, "quick sort, quick"], // other spellings, comma separated
  ],
},
```

Add `exact: true` for prompts with very short answers (like file extensions) so typo fixing doesn't guess wrong.

The percentages are rough estimates for now. Replace them with class-poll results or real player counts.

## Deploying

The repo is connected to Cloudflare. Every push to `main` updates the live site.

## AP CSP Create task notes

- Procedure with a parameter: `scoreAnswer(guess, prompt)` (sequencing, selection, iteration over `prompt.answers`)
- List: `PROMPTS` / `prompt.answers`
- Shorter procedure to explain: `dailyPrompts(day)`, which uses MOD to deal one prompt per Big Idea
- Input: the typed answer. Output: the reveal and results screens.
- Check the current College Board handout before submitting.

## Acknowledgment

The code and question bank were written with AI (Claude). Cite this if you submit the project, and make sure you can explain `scoreAnswer` and the list code yourself.
